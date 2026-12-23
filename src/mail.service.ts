import { readdir } from 'node:fs/promises';
import { Logger } from '@nestjs/common';
import { Eta } from 'eta';
import Mailjet from 'node-mailjet';
import type { SendEmailV3_1 } from 'node-mailjet';
import { MailjetSend, MailjetStatus, MailTemplateExtension } from './mailjet.enums';
import type { IMail, IMailContent, IMailjetOptions, IMailReceipt } from './mailjet.interfaces';

/**
 * ONE WAY TO SEND A MAIL, the same in every application: a template, its data, its recipients and their locale —
 * `send(mail)`.
 *
 * A template is three Eta files in the folder of a locale: `<locale>/<name>.subject.eta`, `<locale>/<name>.html.eta`
 * and `<locale>/<name>.text.eta`. The subject is a file of the template: written with the
 * body, it is in the same language as the body. The text part is WRITTEN, not derived from the HTML: stripping the tags
 * loses the address of a link, and Mailjet does not generate a text part when only the HTML is given (Send API v3.1
 * guide, « Required message properties »). The files are read at each send: a template edited is a template sent.
 *
 * THE LOCALE NAMES A FOLDER: its own (`fr_FR`), else the one of its language (`fr`), else the one of the default locale
 * — each fallback is logged as a warning. The fallback is on the FOLDER, never on a file: a template missing from the
 * folder of a handled locale is a translation forgotten: logged as an error, it throws instead of sending the mail in
 * another language.
 *
 * WHAT IS WRITTEN IS WHAT IS SENT. A value the data do not carry throws and names its line, where Eta writes
 * `undefined` — a confirmation mail without its code. The newline after a tag is kept, where Eta drops it: the lines of
 * a text part stay apart. The subject and the text part are not HTML-escaped: escaped, `?code=12&lang=fr` is written
 * `?code=12&amp;lang=fr`.
 *
 * The delivery goes through the official SDK (`node-mailjet`), Send API v3.1, one message by call.
 */
export class MailService {
    private readonly logger = new Logger(MailService.name);

    private readonly client: Mailjet | undefined;

    private readonly htmlEngine: Eta;

    private readonly textEngine: Eta;

    private readonly from: SendEmailV3_1.EmailAddressTo;

    private readonly templatesPath: string;

    private readonly defaultLocale: string;

    constructor(options: IMailjetOptions) {
        this.from = toAddress(options.from);
        this.templatesPath = options.templatesPath;
        this.defaultLocale = options.defaultLocale;
        this.htmlEngine = this.buildEngine(true);
        this.textEngine = this.buildEngine(false);
        this.client = options.enabled === true
            ? new Mailjet({ apiKey: options.apiKey, apiSecret: options.apiSecret })
            : undefined;
    }

    /** The mail rendered, then sent — or logged with its text part when the module is disabled. A template that does
     * not render and a mail Mailjet refuses both throw. */
    async send(mail: IMail): Promise<IMailReceipt> {
        const message = await this.buildMessage(mail);
        let receipt: IMailReceipt = { sent: false, recipients: [] };

        if (this.client === undefined) {
            const recipients = message.To.map((recipient) => recipient.Email).join(', ');
            const answers = message.ReplyTo === undefined ? '' : `, answers to ${message.ReplyTo.Email}`;

            this.logger.warn(`Mailjet disabled, "${mail.template}" not sent to ${recipients}${answers} — ${message.Subject}\n${message.TextPart}`);
        } else {
            receipt = await this.deliver(this.client, message, mail.template);
        }

        return receipt;
    }

    /** The subject and the two parts of a template in a locale with these data, nothing sent: what `send` would put in
     * the mail. No folder, a file missing, a variable the data do not carry: no mail — logged as an error, and thrown. */
    async render(locale: string, template: string, templateData: Record<string, unknown>): Promise<IMailContent> {
        let content: IMailContent;

        try {
            const folder = await this.findLocaleFolder(locale, template);

            content = {
                subject: this.textEngine.render(`${folder}/${template}${MailTemplateExtension.Subject}`, templateData).trim(),
                html: this.htmlEngine.render(`${folder}/${template}${MailTemplateExtension.Html}`, templateData),
                text: this.textEngine.render(`${folder}/${template}${MailTemplateExtension.Text}`, templateData),
            };
        } catch (error: unknown) {
            const reason = error instanceof Error ? error.message : String(error);

            this.logger.error(`No mail "${template}" for the locale "${locale}": ${reason}`);
            throw error;
        }

        return content;
    }

    /**
     * The folder a locale is read in: its own, else the one of its language, else the one of the default locale.
     *
     * The locale is COMPARED to the names of the folders, never joined to a path before it has matched one: the
     * comparison is the same on a file system that ignores the case and on one that does not, and a locale that is not
     * one (`../..`) names no folder.
     */
    private async findLocaleFolder(locale: string, template: string): Promise<string> {
        const entries = await readdir(this.templatesPath, { withFileTypes: true });
        const folders = entries
            .filter((entry) => entry.isDirectory() === true)
            .map((entry) => entry.name);
        const [language] = locale.split(LOCALE_SEPARATOR);
        const folder = [locale, language, this.defaultLocale].find((candidate) => folders.includes(candidate) === true);

        if (folder === undefined) {
            throw new Error(`No folder for the locale "${locale}" nor for the default locale "${this.defaultLocale}" in ${this.templatesPath}`);
        }
        if (folder !== locale) {
            this.logger.warn(`No folder for the locale "${locale}", "${template}" read in "${folder}"`);
        }

        return folder;
    }

    /** Eta on the templates of the application. `debug` is what names the file and the line of an error. */
    private buildEngine(escaped: boolean): Eta {
        return new Eta({
            autoEscape: escaped,
            autoFilter: true,
            autoTrim: false,
            debug: true,
            filterFunction: writeValue,
            views: this.templatesPath,
        });
    }

    private async buildMessage(mail: IMail): Promise<SendEmailV3_1.Message> {
        const to = toAddresses(mail.to);
        const cc = toAddresses(mail.cc);
        const bcc = toAddresses(mail.bcc);

        if (to.length === 0) {
            throw new Error(`No recipient for the mail "${mail.template}"`);
        }

        const content = await this.render(mail.locale, mail.template, mail.templateData);
        const message: SendEmailV3_1.Message = {
            From: this.from,
            To: to,
            Subject: content.subject,
            TextPart: content.text,
            HTMLPart: content.html,
        };

        if (cc.length > 0) {
            message.Cc = cc;
        }
        if (bcc.length > 0) {
            message.Bcc = bcc;
        }
        if (mail.replyTo !== undefined) {
            message.ReplyTo = toAddress(mail.replyTo);
        }

        return message;
    }

    private async deliver(client: Mailjet, message: SendEmailV3_1.Message, template: string): Promise<IMailReceipt> {
        let receipt: IMailReceipt;

        try {
            const answer = await client
                .post(MailjetSend.Resource, { version: MailjetSend.Version })
                .request<SendEmailV3_1.Response>({ Messages: [message] });
            const [result] = answer.body.Messages;
            const status: string = result.Status;

            if (status !== MailjetStatus.Success) {
                throw new Error(result.Errors.map((refusal) => refusal.ErrorMessage).join(', '));
            }
            receipt = {
                sent: true,
                recipients: [result.To, result.Cc, result.Bcc]
                    .flatMap((group) => group ?? [])
                    .map((recipient) => {
                        return {
                            email: recipient.Email,
                            messageId: String(recipient.MessageID),
                            messageUuid: recipient.MessageUUID,
                        };
                    }),
            };
        } catch (error: unknown) {
            const reason = error instanceof Error ? error.message : String(error);

            this.logger.error(`Mailjet did not take "${template}": ${reason}`);
            throw error;
        }

        return receipt;
    }
}

/** What stands between the language and the region of a locale: `fr_FR`, `fr-FR`. */
const LOCALE_SEPARATOR = /[_-]/;

/** `Name <address>`, the name quoted or not. Anything else is an address alone. */
const NAMED_ADDRESS = /^\s*"?([^"<]*?)"?\s*<([^<>]+)>\s*$/;

/** A recipient as Mailjet takes it: `Loto reducer <contact@example.org>` → `{ Email, Name }`, `contact@example.org` →
 * `{ Email }`. The address itself is not checked here: Mailjet refuses the ones it does not take. */
export function toAddress(value: string): SendEmailV3_1.EmailAddressTo {
    const named = NAMED_ADDRESS.exec(value);
    let address: SendEmailV3_1.EmailAddressTo = { Email: value.trim() };

    if (named !== null) {
        address = named[1] === ''
            ? { Email: named[2].trim() }
            : { Email: named[2].trim(), Name: named[1] };
    }

    return address;
}

/** A value as a template writes it: nothing for `null`, an error for a value the data do not carry. */
function writeValue(value: unknown): string {
    if (value === undefined) {
        throw new Error('The data do not carry this value');
    }

    return value === null ? '' : String(value);
}

/** One recipient, several, or none. */
function toAddresses(value: string | string[] | undefined): SendEmailV3_1.EmailAddressTo[] {
    return [value ?? []].flat().map(toAddress);
}

import type { FactoryProvider, ModuleMetadata } from '@nestjs/common';

/** What the application tells the module: its Mailjet account, its sender, the folder of its templates. */
export interface IMailjetOptions {
    /** `false`: nothing is sent. The mail is rendered — a broken template fails as it would in production — and logged
     * with its text part; the keys are not read. */
    enabled: boolean;
    apiKey: string;
    apiSecret: string;
    /** The sender of every mail of the application: `address` or `Name <address>`. */
    from: string;
    /** The folder of the templates, one sub-folder by locale (`fr`, `en`, `fr_CA`…). Absolute: a relative path would
     * depend on the working directory of the process. */
    templatesPath: string;
    /** The locale of the mails whose own locale has no folder, neither for itself nor for its language. */
    defaultLocale: string;
}

/** The options built at start-up, from the providers of the application (its configuration). */
export interface IMailjetAsyncOptions {
    imports?: ModuleMetadata['imports'];
    inject?: FactoryProvider['inject'];
    useFactory: FactoryProvider<IMailjetOptions | Promise<IMailjetOptions>>['useFactory'];
}

/** A mail to send. A recipient is `address` or `Name <address>`; the recipients of `to` and `cc` see each other. */
export interface IMail {
    to: string | string[];
    cc?: string | string[];
    bcc?: string | string[];
    /** Who the answer to the mail goes to, when it is not the sender: `address` or `Name <address>`. */
    replyTo?: string;
    /** The locale of the RECIPIENT — the one of the account, not the one of the request: `fr`, `fr_FR`, `fr-FR`. It
     * names the folder the template is read in: its own, else the one of its language (`fr`), else the one of the
     * default locale. */
    locale: string;
    /** The name of the template: `signup` renders `signup.subject.eta`, `signup.html.eta` and `signup.text.eta`. */
    template: string;
    /** What the template reads, on `it`. A value the template writes and the data do not carry is an error, not a
     * blank. */
    templateData: Record<string, unknown>;
}

/** The subject and the two parts of a mail, rendered. */
export interface IMailContent {
    subject: string;
    html: string;
    text: string;
}

/** What Mailjet answered for one recipient: the identifiers its dashboard and its events know the message by. */
export interface IMailRecipientReceipt {
    email: string;
    messageId: string;
    messageUuid: string;
}

/** What became of a mail. */
export interface IMailReceipt {
    /** `false` when the module is disabled: rendered and logged, not sent. */
    sent: boolean;
    /** One entry by recipient — `to`, `cc`, `bcc` — when sent, none otherwise. */
    recipients: IMailRecipientReceipt[];
}

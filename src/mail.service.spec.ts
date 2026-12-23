import 'reflect-metadata';
import { join } from 'node:path';
import { Inject, Injectable, Logger, type LoggerService, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MailService, toAddress } from './mail.service';
import type { IMail, IMailjetOptions } from './mailjet.interfaces';
import { MailjetModule } from './mailjet.module';

/**
 * THE MAIL SERVICE ON REAL TEMPLATES AND THE REAL MAILJET — the files of `test/templates`, one folder by locale (`en`,
 * `fr`, `fr_CA`), no mock.
 *
 * Two tests reach `api.mailjet.com`:
 * - a call with keys Mailjet does not know, which it must REFUSE: nothing is sent, no account is needed;
 * - a real send, run only when the environment carries an account (`MAILJET_API_KEY`, `MAILJET_API_SECRET`,
 *   `MAILJET_FROM`, `MAILJET_TO`) and reported as skipped otherwise.
 */

const TEMPLATES = join(__dirname, '..', 'test', 'templates');

const VERIFY_URL = 'https://app.example.org/confirm-email?code=123456&lang=fr';

const ACCOUNT = {
    apiKey: process.env.MAILJET_API_KEY,
    apiSecret: process.env.MAILJET_API_SECRET,
    from: process.env.MAILJET_FROM,
    to: process.env.MAILJET_TO,
};

const itWithAccount = Object.values(ACCOUNT).every((value) => value !== undefined && value !== '') ? it : it.skip;

function buildOptions(overrides: Partial<IMailjetOptions> = {}): IMailjetOptions {
    return {
        enabled: false,
        apiKey: '',
        apiSecret: '',
        from: 'Blackcube <sender@example.org>',
        templatesPath: TEMPLATES,
        defaultLocale: 'en',
        ...overrides,
    };
}

function buildMail(overrides: Partial<IMail> = {}): IMail {
    return {
        to: 'Ada <ada@example.org>',
        locale: 'en',
        template: 'welcome',
        templateData: { username: 'Ada', token: '123456', verifyUrl: VERIFY_URL },
        ...overrides,
    };
}

/** A real logger that keeps what it is told, in place of the console. */
class KeptLogs implements LoggerService {
    readonly lines: string[] = [];

    readonly warned: string[] = [];

    readonly errored: string[] = [];

    log(message: unknown): void {
        this.lines.push(String(message));
    }

    warn(message: unknown): void {
        this.lines.push(String(message));
        this.warned.push(String(message));
    }

    error(message: unknown): void {
        this.lines.push(String(message));
        this.errored.push(String(message));
    }
}

/** A service of another module, which does not import `MailjetModule`. */
@Injectable()
class Consumer {
    constructor(
        @Inject(MailService) readonly mailService: MailService,
    ) {
    }
}

@Module({
    providers: [
        Consumer,
    ],
})
class ConsumerModule {}

const SENDER = 'sender';

/** A module of the application that provides the sender of its mails. */
@Module({})
class SenderModule {}

describe('MailService', () => {
    let logs: KeptLogs;

    beforeEach(() => {
        logs = new KeptLogs();
        Logger.overrideLogger(logs);
    });

    describe('render', () => {
        it('renders the subject and the two parts of a template with its data', async () => {
            const body = await new MailService(buildOptions()).render('en', 'welcome', buildMail().templateData);

            expect(body.subject).toBe('Welcome Ada');
            expect(body.html).toContain('<p>Hello Ada,</p>');
            expect(body.html).toContain('<strong>123456</strong>');
            expect(body.text).toContain('Hello Ada,');
            expect(body.text).toContain('Your code: 123456');
        });

        it('escapes the HTML part and leaves the subject and the text part as written: a link stays a link', async () => {
            const body = await new MailService(buildOptions()).render('en', 'welcome', {
                username: 'Ada <script>',
                token: '123456',
                verifyUrl: VERIFY_URL,
            });

            expect(body.html).toContain('Hello Ada &lt;script&gt;,');
            expect(body.html).not.toContain('<script>');
            expect(body.text).toContain(`Confirm my address: ${VERIFY_URL}`);
            expect(body.text).toContain('Hello Ada <script>,');
            expect(body.subject).toBe('Welcome Ada <script>');
        });

        it('renders a block only when its variable is given', async () => {
            const service = new MailService(buildOptions());
            const without = await service.render('en', 'welcome', buildMail().templateData);
            const withNote = await service.render('en', 'welcome', { ...buildMail().templateData, note: 'Valid for 30 minutes.' });

            expect(without.html).not.toContain('Valid for 30 minutes.');
            expect(withNote.html).toContain('<p>Valid for 30 minutes.</p>');
            expect(withNote.text).toContain('Valid for 30 minutes.');
        });

        it('throws on a value the data do not carry, instead of a blank, and names its line', async () => {
            const service = new MailService(buildOptions());
            const rendered = service.render('en', 'welcome', { username: 'Ada', verifyUrl: VERIFY_URL });

            await expect(rendered).rejects.toThrow('The data do not carry this value');
            await expect(rendered).rejects.toThrow(/en[\\/]welcome\.html\.eta:9\n/);
            await expect(rendered).rejects.toThrow('>> 9| <p>Your code: <strong><%= it.token %></strong></p>');
        });

        it('writes nothing for null', async () => {
            const body = await new MailService(buildOptions()).render('en', 'welcome', { ...buildMail().templateData, username: null });

            expect(body.subject).toBe('Welcome');
            expect(body.html).toContain('<p>Hello ,</p>');
        });

        it('keeps the lines of the text part as the template writes them', async () => {
            const service = new MailService(buildOptions());
            const without = await service.render('en', 'welcome', buildMail().templateData);
            const withNote = await service.render('en', 'welcome', { ...buildMail().templateData, note: 'Valid for 30 minutes.' });

            expect(without.text).toBe(`Hello Ada,\n\nYour code: 123456\nConfirm my address: ${VERIFY_URL}\n`);
            expect(withNote.text).toBe(`Hello Ada,\n\nYour code: 123456\nConfirm my address: ${VERIFY_URL}\nValid for 30 minutes.\n`);
        });

        it('frames a part with a layout of the templates folder, and includes a file of the locale', async () => {
            const body = await new MailService(buildOptions()).render('fr_CA', 'welcome', buildMail().templateData);

            expect(body.text).toMatch(/\nBlackcube, Montréal\n$/);
            expect(body.html).toContain('<html lang="fr-CA">');
            expect(body.html).toContain('<body>\n<p>Bonjour Ada,</p>');
            expect(body.html).toContain('<a href="https://app.example.org/confirm-email?code=123456&amp;lang=fr">');
        });

        it('throws on a template without one of its three files, and names the file', async () => {
            const service = new MailService(buildOptions());

            await expect(service.render('en', 'orphan', { token: '123456' })).rejects.toThrow('orphan.text.eta');
            await expect(service.render('en', 'unknown', {})).rejects.toThrow('unknown.');
        });
    });

    describe('render, the locale', () => {
        it('reads the template in the folder of the locale', async () => {
            const body = await new MailService(buildOptions()).render('fr', 'welcome', buildMail().templateData);

            expect(body.subject).toBe('Bienvenue Ada');
            expect(body.html).toContain('<p>Bonjour Ada,</p>');
            expect(body.text).toContain(`Confirmer mon adresse : ${VERIFY_URL}`);
            expect(logs.lines).toHaveLength(0);
        });

        it('reads a regional locale in its own folder when it has one', async () => {
            const body = await new MailService(buildOptions()).render('fr_CA', 'welcome', buildMail().templateData);

            expect(body.subject).toBe('Bienvenue chez nous Ada');
            expect(body.text).toContain(`Confirmer mon courriel : ${VERIFY_URL}`);
            expect(logs.lines).toHaveLength(0);
        });

        it('falls back on the folder of the language when the regional locale has none, and warns', async () => {
            const service = new MailService(buildOptions());
            const underscored = await service.render('fr_FR', 'welcome', buildMail().templateData);
            const hyphenated = await service.render('fr-BE', 'welcome', buildMail().templateData);

            expect(underscored.subject).toBe('Bienvenue Ada');
            expect(underscored.text).toContain(`Confirmer mon adresse : ${VERIFY_URL}`);
            expect(hyphenated.subject).toBe('Bienvenue Ada');
            expect(logs.lines).toEqual(logs.warned);
            expect(logs.warned).toEqual([
                'No folder for the locale "fr_FR", "welcome" read in "fr"',
                'No folder for the locale "fr-BE", "welcome" read in "fr"',
            ]);
        });

        it('falls back on the default locale when the language has no folder, and warns', async () => {
            const service = new MailService(buildOptions({ defaultLocale: 'fr' }));
            const unhandled = await service.render('de', 'welcome', buildMail().templateData);
            const regional = await service.render('de_AT', 'welcome', buildMail().templateData);
            const notALocale = await service.render('../en', 'welcome', buildMail().templateData);

            expect(unhandled.subject).toBe('Bienvenue Ada');
            expect(regional.subject).toBe('Bienvenue Ada');
            expect(notALocale.subject).toBe('Bienvenue Ada');
            expect(logs.lines).toEqual(logs.warned);
            expect(logs.warned).toEqual([
                'No folder for the locale "de", "welcome" read in "fr"',
                'No folder for the locale "de_AT", "welcome" read in "fr"',
                'No folder for the locale "../en", "welcome" read in "fr"',
            ]);
        });

        it('does not confuse the case of a locale with the name of a folder', async () => {
            const body = await new MailService(buildOptions()).render('FR', 'welcome', buildMail().templateData);

            expect(body.subject).toBe('Welcome Ada');
            expect(logs.warned).toEqual(['No folder for the locale "FR", "welcome" read in "en"']);
        });

        it('throws on a template missing from the folder of a handled locale, instead of another language, and logs the error', async () => {
            const service = new MailService(buildOptions());

            await expect(service.render('fr', 'orphan', { token: '123456' })).rejects.toThrow(/fr[\\/]orphan\./);
            await expect(service.render('fr_FR', 'orphan', { token: '123456' })).rejects.toThrow(/fr[\\/]orphan\./);
            expect(logs.errored).toHaveLength(2);
            expect(logs.errored[0]).toMatch(/^No mail "orphan" for the locale "fr": .*fr[\\/]orphan\./);
            expect(logs.errored[1]).toMatch(/^No mail "orphan" for the locale "fr_FR": .*fr[\\/]orphan\./);
        });

        it('throws when neither the locale nor the default locale has a folder', async () => {
            const service = new MailService(buildOptions({ defaultLocale: 'es' }));

            await expect(service.render('de', 'welcome', buildMail().templateData)).rejects.toThrow('No folder for the locale "de" nor for the default locale "es"');
            expect(logs.lines).toEqual(logs.errored);
            expect(logs.errored).toHaveLength(1);
            expect(logs.errored[0]).toContain('No mail "welcome" for the locale "de": No folder for the locale "de" nor for the default locale "es"');
        });
    });

    describe('send, the module disabled', () => {
        it('sends nothing, without keys, and logs the mail with its text part', async () => {
            const receipt = await new MailService(buildOptions()).send(buildMail());

            expect(receipt).toEqual({ sent: false, recipients: [] });
            expect(logs.lines).toHaveLength(1);
            expect(logs.lines[0]).toContain('"welcome" not sent to ada@example.org — Welcome Ada');
            expect(logs.lines[0]).toContain(`Confirm my address: ${VERIFY_URL}`);
        });

        it('still fails on a template that does not render', async () => {
            const service = new MailService(buildOptions());

            await expect(service.send(buildMail({ templateData: {} }))).rejects.toThrow('The data do not carry this value');
            expect(logs.lines).toEqual(logs.errored);
            expect(logs.errored).toHaveLength(1);
            expect(logs.errored[0]).toContain('No mail "welcome" for the locale "en"');
        });

        it('sends the mail in the locale of its recipient', async () => {
            await new MailService(buildOptions()).send(buildMail({ locale: 'fr_FR' }));

            expect(logs.lines).toEqual(logs.warned);
            expect(logs.warned).toHaveLength(2);
            expect(logs.warned[0]).toBe('No folder for the locale "fr_FR", "welcome" read in "fr"');
            expect(logs.warned[1]).toContain('"welcome" not sent to ada@example.org — Bienvenue Ada');
            expect(logs.warned[1]).toContain(`Confirmer mon adresse : ${VERIFY_URL}`);
        });

        it('tells who the answers go to', async () => {
            await new MailService(buildOptions()).send(buildMail({ replyTo: 'Grace Hopper <grace@example.org>' }));

            expect(logs.lines[0]).toContain('"welcome" not sent to ada@example.org, answers to grace@example.org — Welcome Ada');
        });

        it('refuses a mail without a recipient', async () => {
            const service = new MailService(buildOptions());

            await expect(service.send(buildMail({ to: [] }))).rejects.toThrow('No recipient for the mail "welcome"');
        });
    });

    describe('send, through Mailjet', () => {
        it('throws what Mailjet answers to keys it does not know, and logs it', async () => {
            const service = new MailService(buildOptions({ enabled: true, apiKey: 'unknown-key', apiSecret: 'unknown-secret' }));

            await expect(service.send(buildMail())).rejects.toMatchObject({ statusCode: 401 });
            expect(logs.lines).toHaveLength(1);
            expect(logs.lines[0]).toContain('Mailjet did not take "welcome"');
        }, 30000);

        itWithAccount('sends a mail and returns what Mailjet knows it by', async () => {
            const service = new MailService(buildOptions({
                enabled: true,
                apiKey: ACCOUNT.apiKey,
                apiSecret: ACCOUNT.apiSecret,
                from: ACCOUNT.from,
            }));
            const receipt = await service.send(buildMail({ to: ACCOUNT.to }));

            expect(receipt.sent).toBe(true);
            expect(receipt.recipients).toHaveLength(1);
            expect(receipt.recipients[0].messageId).toMatch(/^\d+$/);
            expect(receipt.recipients[0].messageUuid).not.toBe('');
        }, 30000);
    });
});

describe('toAddress', () => {
    it('reads an address alone, and a name with its address', () => {
        expect(toAddress('ada@example.org')).toEqual({ Email: 'ada@example.org' });
        expect(toAddress('  ada@example.org ')).toEqual({ Email: 'ada@example.org' });
        expect(toAddress('<ada@example.org>')).toEqual({ Email: 'ada@example.org' });
        expect(toAddress('Ada Lovelace <ada@example.org>')).toEqual({ Email: 'ada@example.org', Name: 'Ada Lovelace' });
        expect(toAddress('"Lovelace, Ada" <ada@example.org>')).toEqual({ Email: 'ada@example.org', Name: 'Lovelace, Ada' });
    });
});

describe('MailjetModule', () => {
    it('builds ONE MailService, injected in a module that does not import it', async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [
                MailjetModule.forRoot(buildOptions()),
                ConsumerModule,
            ],
        }).compile();

        expect(moduleRef.get(Consumer).mailService).toBe(moduleRef.get(MailService));
        expect(await moduleRef.get(Consumer).mailService.send(buildMail())).toEqual({ sent: false, recipients: [] });
    });

    it('builds it from what its factory injects', async () => {
        const logs = new KeptLogs();
        const moduleRef = await Test.createTestingModule({
            imports: [
                MailjetModule.forRootAsync({
                    imports: [
                        { module: SenderModule, providers: [{ provide: SENDER, useValue: 'Blackcube <sender@example.org>' }], exports: [SENDER] },
                    ],
                    inject: [
                        SENDER,
                    ],
                    useFactory: (from: string): IMailjetOptions => {
                        return buildOptions({ from });
                    },
                }),
            ],
        }).compile();

        Logger.overrideLogger(logs);

        expect(await moduleRef.get(MailService).send(buildMail())).toEqual({ sent: false, recipients: [] });
        expect(logs.lines).toHaveLength(1);
    });
});

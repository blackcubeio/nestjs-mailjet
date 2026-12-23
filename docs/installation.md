# Installation

## npm

```bash
npm install @blackcube/nestjs-mailjet
```

Peer dependency: `@nestjs/common` `^12.1.3`. At run time: `eta` and `node-mailjet`, installed with the package.

```typescript
import { type IMail, type IMailContent, type IMailjetAsyncOptions, type IMailjetOptions, type IMailReceipt, type IMailRecipientReceipt, MailjetModule, MailService, MailTemplateExtension } from '@blackcube/nestjs-mailjet';
```

One entry point, the package root; ES module (`dist/index.es.js`) and CommonJS (`dist/index.cjs`), with their
declarations (`dist/types/`).

## The module

`MailjetModule` is imported once, in the root module. It is global and gives one `MailService` to the application.

`MailjetModule.forRoot(options)` when the options are known. When they come from the configuration of the application:

```typescript
@Module({
    imports: [
        MailjetModule.forRootAsync({
            imports: [
                ConfigModule,
            ],
            inject: [
                ConfigService,
            ],
            useFactory: (configService: ConfigService): IMailjetOptions => {
                return {
                    enabled: configService.get('MAILJET_ENABLED') === 'true',
                    apiKey: configService.get('MAILJET_API_KEY', ''),
                    apiSecret: configService.get('MAILJET_API_SECRET', ''),
                    from: configService.getOrThrow('MAILJET_FROM'),
                    templatesPath: join(__dirname, '..', 'views', 'emails'),
                    defaultLocale: 'en',
                };
            },
        }),
    ],
})
export class AppModule {}
```

## Options

| Option | |
|---|---|
| `enabled` | `false`: nothing is sent — the mail is rendered and logged with its text part, the keys are not read |
| `apiKey`, `apiSecret` | the Mailjet account |
| `from` | the sender of every mail of the application: `address` or `Name <address>` |
| `templatesPath` | the folder of the templates, one sub-folder by locale: an absolute path |
| `defaultLocale` | the locale of the mails whose own locale has no folder |

The log of a disabled module holds the text of the mails: disabled is for development.

## Scripts

```bash
npm run build   # dist/: CommonJS, ES module, declarations
npm test        # real templates and the real Mailjet API, no mock
```

## Tests

`npm test` reads the templates of `test/templates` and reaches `api.mailjet.com`: once with keys Mailjet does not know,
which it must refuse (nothing is sent, no account is needed); once to send a real mail, only when the environment
carries an account — `MAILJET_API_KEY`, `MAILJET_API_SECRET`, `MAILJET_FROM`, `MAILJET_TO` — and reported as skipped
otherwise.

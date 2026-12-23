# nestjs-mailjet — Module

`MailjetModule` (`src/mailjet.module.ts:11`), `@Module({})` with two static methods.

| Method | Answers |
|---|---|
| `forRoot(options: IMailjetOptions): DynamicModule` | `forRootAsync()` with a factory that answers `options` |
| `forRootAsync(options: IMailjetAsyncOptions): DynamicModule` | a global module: one provider `MailService`, exported |

`IMailjetAsyncOptions`: `imports?`, `inject?`, `useFactory` answering `IMailjetOptions` or a promise of it.

## `IMailjetOptions` (`src/mailjet.interfaces.ts:4`)

| Option | |
|---|---|
| `enabled: boolean` | `false`: mails rendered and logged, not sent; the keys are not read |
| `apiKey`, `apiSecret: string` | the Mailjet account |
| `from: string` | the sender of every mail |
| `templatesPath: string` | absolute; one sub-folder by locale |
| `defaultLocale: string` | the folder of last resort |

Nothing is checked when the module is built: a wrong `templatesPath` or `defaultLocale` shows at the first mail.

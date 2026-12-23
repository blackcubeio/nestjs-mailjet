# @blackcube/nestjs-mailjet — LLM index

**Role:** the mail of a NestJS application: `MailService.send()` renders an Eta template in the locale of the recipient and sends it through Mailjet (Send API v3.1), `MailjetModule` gives one `MailService` to the application. The application writes the templates and decides when a mail goes.

## Package card

| | |
|---|---|
| Package | `@blackcube/nestjs-mailjet` |
| Entry point | the package root only (`src/index.ts`): `MailService`, `MailjetModule`, `MailTemplateExtension`, types `IMail`, `IMailContent`, `IMailjetAsyncOptions`, `IMailjetOptions`, `IMailReceipt`, `IMailRecipientReceipt` |
| Classes | `MailService` (`src/mail.service.ts:31`), `MailjetModule` (`src/mailjet.module.ts:11`) |
| Builds | ES module `dist/index.es.js`, CommonJS `dist/index.cjs`, declarations `dist/types/` |
| Requires | peer `@nestjs/common` ^12.1.3; dependencies `eta` ^4.6.1, `node-mailjet` ^6.0.11 |
| License | BSD-3-Clause |

## Rules

- A template is THREE files: `<templatesPath>/<locale>/<name>.subject.eta`, `.html.eta`, `.text.eta` (`src/mailjet.enums.ts:3-7`). One missing → `send()` throws.
- `locale` is the one of the RECIPIENT. Folder: the locale as written, else its language (before `_` or `-`), else `defaultLocale`; a fallback logs a warning (`src/mail.service.ts:105-121`). The fallback is on the folder, never on a file.
- A value written by a template and `undefined` in the data throws `The data do not carry this value`, with the file and the line (`src/mail.service.ts:224-230`, `debug: true` at `:129`). Test an optional value: `<% if (it.note !== undefined) { -%>`. `null` writes nothing.
- `autoTrim` is `false`, unlike the default of Eta: the newline after a tag is kept. Close control tags with `-%>`.
- `<%= %>` is escaped in the HTML part only; the subject and the text part are rendered with `autoEscape: false`.
- `layout()` and `include()` take the whole file name, `.html.eta` included: `/x.html.eta` from `templatesPath`, `./x.html.eta` from the folder of the file.
- `enabled: false` renders and logs the mail (its text included), sends nothing, answers `{ sent: false, recipients: [] }`.
- Errors are logged and thrown: the caller decides what the visitor sees.

## Parts

| File | Content | Read when |
|---|---|---|
| `mail-service.md` | `MailService`: `send`, `render`, the mail, the receipt, the errors, the engines | before sending a mail or writing a template |
| `module.md` | `MailjetModule`: `forRoot`, `forRootAsync`, the options | before importing the module |
| `integration.md` | what the application writes, a contact form, the tests | before plugging the package in |

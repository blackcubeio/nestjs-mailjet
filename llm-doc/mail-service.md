# nestjs-mailjet — MailService

`MailService` (`src/mail.service.ts:31`), built from `IMailjetOptions`; injected by its class.

## Methods

| Method | Lines | Behaviour |
|---|---|---|
| `send(mail: IMail): Promise<IMailReceipt>` | `59-73` | renders, then sends one message, or logs it when the module is disabled |
| `render(locale, template, templateData): Promise<IMailContent>` | `77-96` | `{ subject, html, text }`; the subject is trimmed |

## `IMail` (`src/mailjet.interfaces.ts:27`)

| Member | |
|---|---|
| `to: string \| string[]` | required; an empty list throws `No recipient for the mail "<template>"` |
| `cc?`, `bcc?: string \| string[]` | |
| `replyTo?: string` | one address; `ReplyTo` of the Send API |
| `locale: string` | `fr`, `fr_FR`, `fr-FR` |
| `template: string` | the name, without extension |
| `templateData: Record<string, unknown>` | `it` in the templates |

An address is `address` or `Name <address>`, the name quoted or not (`toAddress()`, `src/mail.service.ts:210`). It is not checked: Mailjet refuses the ones it does not take. The sender is the option `from`.

## `IMailReceipt` (`src/mailjet.interfaces.ts:59`)

`{ sent: boolean, recipients: { email, messageId, messageUuid }[] }`: one entry by recipient of `to`, `cc` and `bcc` when sent.

## Engines (`buildEngine()`, `src/mail.service.ts:124-133`)

Two `Eta`: `autoEscape: true` for the HTML part, `false` for the subject and the text part. Both: `views: templatesPath`, `autoTrim: false`, `autoFilter: true` with `writeValue()`, `debug: true`, no cache — the files are read at each send.

## Errors

| Cause | Thrown | Log |
|---|---|---|
| no recipient | `No recipient for the mail …` | none |
| no folder for the locale nor the default one | `No folder for the locale …` | error `No mail "<template>" for the locale "<locale>": …` |
| a file missing | `Could not find template: <path>` | the same |
| a value missing | `<path>:<line>`, the lines around it, `The data do not carry this value` | the same |
| Mailjet refuses | the error of `node-mailjet`, with `statusCode` | error `Mailjet did not take "<template>": …` |

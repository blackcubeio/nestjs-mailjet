# Documentation — @blackcube/nestjs-mailjet

A mail is a template, its data, its recipients and their locale. The application writes the templates; the package
renders them and gives them to Mailjet.

```
  mailService.send({ to, locale: 'fr_FR', template: 'signup', templateData })
      → the folder of the locale: fr_FR/, else fr/, else the one of defaultLocale
      → signup.subject.eta, signup.html.eta, signup.text.eta rendered with templateData
      → Mailjet, Send API v3.1            (or the log, when the module is disabled)
      ← { sent, recipients }
```

## Contents

| File | Topic |
|---|---|
| [installation.md](installation.md) | Install, the module, the options, the tests |
| [templates.md](templates.md) | The three files, the syntax, layouts, the locale |
| [sending.md](sending.md) | `send()`, `render()`, the recipients, the errors |

## Conventions

- **The locale is the one of the recipient**, not the one of the request that triggers the mail.
- **The text part is written**, not derived from the HTML: stripping the tags loses the address of a link.
- **A mail that is not right is not sent.** A missing file, a value the data do not carry, a refusal of Mailjet: it is
  logged as an error and it throws.
- **One service for the application.** `MailjetModule` is global and builds one `MailService`.

Not in the package: the attachments, the templates stored at Mailjet (`TemplateID`), another provider.

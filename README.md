# @blackcube/nestjs-mailjet

One way to send a mail, the same in every NestJS application: a template, its data, its recipients and their locale.
The templates are [Eta](https://eta.js.org) files of the application, one folder by locale; the delivery goes through
Mailjet (Send API v3.1).

Documentation: [docs/](docs/index.md) for developers, [llm-doc/](llm-doc/index.md) for LLMs — both shipped in the
package.

## Installation

```bash
npm install @blackcube/nestjs-mailjet
```

## Usage

```typescript
@Module({
    imports: [
        MailjetModule.forRoot({
            enabled: true,
            apiKey: '…',
            apiSecret: '…',
            from: 'Blackcube <contact@example.org>',
            templatesPath: join(__dirname, '..', 'views', 'emails'),
            defaultLocale: 'en',
        }),
    ],
})
export class AppModule {}
```

```typescript
await this.mailService.send({
    to: user.email,
    locale: user.language,
    template: 'signup',
    templateData: { username: user.username, token },
});
```

`signup` is three files in the folder of the locale: `en/signup.subject.eta`, `en/signup.html.eta`,
`en/signup.text.eta`.

| Topic | | |
|---|---|---|
| Templates | the three files, the syntax, layouts, the locale and its fallbacks | [docs/templates.md](docs/templates.md) |
| Sending | the mail, its recipients, the receipt, the errors | [docs/sending.md](docs/sending.md) |

## Tests

`npm test`: real templates and the real Mailjet API, no mock. See [docs/installation.md](docs/installation.md).

## License

BSD-3-Clause, see [LICENSE.md](LICENSE.md).

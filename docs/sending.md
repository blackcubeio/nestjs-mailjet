# Sending a mail

```typescript
@Injectable()
export class UsersService {
    constructor(
        private readonly mailService: MailService,
    ) {
    }

    async sendSignupCode(user: User, token: string, verifyUrl: string): Promise<void> {
        await this.mailService.send({
            to: user.email,
            locale: user.language,
            template: 'signup',
            templateData: { username: user.username, token, verifyUrl },
        });
    }
}
```

## The mail

| `IMail` | |
|---|---|
| `to` | one recipient or several: `address` or `Name <address>` |
| `cc`, `bcc` | the same, optional |
| `replyTo` | who the answer goes to when it is not the sender, optional: the visitor of a contact form for instance |
| `locale` | the locale of the recipient: `fr`, `fr_FR`, `fr-FR` |
| `template` | the name of the template: `signup` |
| `templateData` | what the template reads |

The recipients of `to` and `cc` see each other: a mail for several people who must not is several `send()`. The sender is
the option `from` of the module: Mailjet takes the ones the account has validated.

## The methods

| Method | |
|---|---|
| `send(mail)` | the mail rendered, then sent: `{ sent: true, recipients }`, one `{ email, messageId, messageUuid }` by recipient — `{ sent: false, recipients: [] }` when the module is disabled |
| `render(locale, template, templateData)` | `{ subject, html, text }`, nothing sent |

## The errors

`send()` throws, and logs the error, when:

- a template does not render: a file is missing, the data do not carry a value it writes, no folder answers the locale;
- Mailjet refuses the mail: the error of the SDK, with its `statusCode`.

It throws, without a log, when the mail has no recipient. A disabled module renders all the same: a broken template
fails in development as it would in production.

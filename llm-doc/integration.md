# nestjs-mailjet — Integration

## Split

- Package: the rendering, the choice of the folder, the delivery.
- Application: the options, the templates, the locale of the recipient, what the visitor is told when `send()` throws.

## A contact form

The mail goes to the owner of the site, in their language; the answer goes to the visitor.

```typescript
try {
    await this.mailService.send({
        to: this.configService.getOrThrow('MAILJET_TO'),
        replyTo: contact.email,
        locale: 'fr',
        template: 'contact',
        templateData: { ...contact },
    });
} catch {
    // logged by the package
    sent = false;
}
```

## Tests

- Jest with `ts-jest`, `npm test` runs Node with `--experimental-vm-modules`. `src/mail.service.spec.ts`: 25 tests, no mock, on the templates of `test/templates`.
- One test reaches `api.mailjet.com` with unknown keys and expects its refusal; one sends a real mail, only with `MAILJET_API_KEY`, `MAILJET_API_SECRET`, `MAILJET_FROM` and `MAILJET_TO` in the environment, skipped otherwise.

```bash
npm install
npm run build
npm test
```

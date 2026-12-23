# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [1.0.0] - 2026-12-23

Initial release.

- `MailService`: `send()` renders a template and sends it through Mailjet (Send API v3.1), `render()` gives its subject
  and its two parts without sending.
- Eta templates, three files by template: the subject, the HTML part, the text part; layouts and partials shared by the
  templates. A value the data do not carry is an error that names its line.
- One folder of templates by locale, with a fallback on the language, then on the default locale.
- `to`, `cc`, `bcc`, `replyTo`, each one an address or `Name <address>`.
- `MailjetModule`: one global `MailService` for the application, `forRoot` or `forRootAsync`; disabled, it logs the
  mails in place of sending them.
- Documentation: `docs/` for developers, `llm-doc/` for LLMs, shipped in the package.

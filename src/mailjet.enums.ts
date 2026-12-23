/** The three files of a template: `signup` is `signup.subject.eta`, `signup.html.eta` and `signup.text.eta`, side by
 * side in the folder of a locale. */
export enum MailTemplateExtension {
    Subject = '.subject.eta',
    Html = '.html.eta',
    Text = '.text.eta',
}

/** What Mailjet says of a message in its answer (Send API v3.1, `Messages[].Status`). */
export enum MailjetStatus {
    Success = 'success',
    Error = 'error',
}

/** The Send API this package talks to: `POST https://api.mailjet.com/v3.1/send`. */
export enum MailjetSend {
    Resource = 'send',
    Version = 'v3.1',
}

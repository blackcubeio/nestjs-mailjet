# Templates

A template is three [Eta](https://eta.js.org) files, side by side in the folder of a locale:

```
views/emails/layout.html.eta
views/emails/en/signup.subject.eta
views/emails/en/signup.html.eta
views/emails/en/signup.text.eta
views/emails/fr/signup.subject.eta
views/emails/fr/signup.html.eta
views/emails/fr/signup.text.eta
```

The subject is a file of the template: written with the body, it is in the same language as the body, and it reads the
same data.

## Writing one

The data of the mail are on `it`.

```eta
Hello <%= it.username %>,

Your code: <%= it.token %>
Confirm my address: <%= it.verifyUrl %>
<% if (it.note !== undefined) { -%>
<%= it.note %>
<% } -%>
```

- `<%= value %>` is escaped in the HTML part, and written as it is in the subject and the text part: a link stays a
  link. `<%~ html %>` is never escaped.
- **A value the data do not carry is an error**, not a blank nor the word `undefined`: the mail is not sent, and the
  error shows the file and the line. A condition is the way to an optional value. `null` writes nothing.
- **What is written is what is sent**: the newline after a tag is kept. A tag closed by `-%>` drops the one that follows
  it: close the tags of the conditions and the loops so, and their lines leave no trace.
- The blanks around the subject are dropped.
- The files are read at each send: a template edited is a template sent.

## A layout for every mail

`layout()` frames a part with another file, which writes it with `<%~ it.body %>`:

```eta
<% layout('/layout.html.eta', { lang: 'en' }) -%>
<p>Hello <%= it.username %>,</p>
```

```eta
<!DOCTYPE html>
<html lang="<%= it.lang %>">
<body>
<%~ it.body %>
</body>
</html>
```

`include('./footer.html.eta')` writes a file inside another one. A path that starts with `/` is read from
`templatesPath`, one that starts with `./` from the folder of the file. The name is given whole, `.html.eta` included. A
layout and an included file receive the data of the mail with the ones they are given.

## The locale

The locale of a mail is the one of its **recipient** — the language of the account, not the one of the request that
triggers the mail. It names the folder the template is read in, the first that exists of:

| | `fr_FR` | |
|---|---|---|
| 1 | `fr_FR/` | its own folder |
| 2 | `fr/` | the folder of its language — logged as a warning |
| 3 | `en/` | the folder of `defaultLocale` — logged as a warning |

- `fr_FR` and `fr-FR` both have `fr` for language. The name of a folder is compared as written, case included: `FR` is
  not `fr`.
- **The fallback is on the folder, never on a file.** A template missing from the folder of a handled locale is a
  translation forgotten: it is logged as an error and it throws, the mail is not sent in another language.
- A regional folder (`fr_CA/`) is complete by itself: it does not borrow the templates it lacks from `fr/`.
- Neither the locale nor `defaultLocale` has a folder: it is logged as an error and `send()` throws.

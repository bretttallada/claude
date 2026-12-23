# Forms, Adaptive Cards and AI review

```js
LitquidGlass.form(host, { def: def, data: data, people: ['Alex Sample'], onSubmit: function (values) {} });
LitquidGlass.formBuilder(host, { def: def, onChange: function (def) {} });
var card = LitquidGlass.adaptiveCard.from(def, data);          // Adaptive Card 1.5 JSON
LitquidGlass.adaptiveCard.teams(card);                          // wrapped as a Teams message
LitquidGlass.adaptiveCard.toForm(card);                         // { def, data } from a card made elsewhere
```

**Definition:** `{ title, tabs: [{ name, sections: [{ name, columns: 1|2|3, fields: [{ key, label, type, required, options, help, wide, readOnly, default, showWhen, requiredWhen } | { type: 'divider' }] }] }] }`. Rules are `{ field, equals }`, `{ field, not }` or `{ field, filled: true }`.

**Looks:** inputs are the design system's own Select, date and time pickers, People picker, switch, checkbox and buttons. `LitquidGlass.cardView(host, { card, people, onAction })` shows any Adaptive Card with the same controls. In Teams the card is drawn by Teams, with its own styling; person fields use Teams' people search and return user ids.

**Types:** text, multiline, number, currency, email, phone, url, date, time, datetime, choice, multichoice, toggle, person, people, rating. Person fields suggest from the `people` list you pass.

## AI review and approve

```js
var ask = LitquidGlass.formAI.prompt(def, emailText);           // send to whichever model your app uses
var proposal = LitquidGlass.formAI.parse(def, reply);           // checks keys, types and choices
LitquidGlass.review(host, { def: def, current: record, proposal: proposal, onApprove: function (values, changes) { return save(changes); } });
```

Nothing is written until a person presses Approve. Low-confidence values start unticked. No model or key is built in: your app calls the model and does the saving.

## Showing cards in chats

- **Teams and Copilot Studio** render Adaptive Cards. Post `adaptiveCard.teams(card)` from a bot, a workflow webhook or Power Automate. Approve and Reject (`Action.Submit`) need a bot or flow to receive them; a plain webhook can show a card but not collect the answer.
- **Outlook actionable messages** need `Action.Http` and a registered sender. Not generated here.
- **Claude and other chats** do not render Adaptive Cards directly. The route is a hosted connector (MCP) that serves this review screen. Not built yet. Grok and Hatz are unchecked.
- Cards drop what they cannot express: tabs become headings, show-when rules apply only to the values at the time of creation, ratings become number inputs.

## Layouts and templates

- `def.layout`: `tabs` (default), `sidebar` (tabs at the side) or `steps` (Back and Next, checked a page at a time).
- `def.header: { icon: 'mail'|'calendar'|'check'|'folder'|'user', subtitle, colour }`, `def.submitText`.
- Tab `columns: 2` puts sections side by side. Section: `columns`, `span: true`, `style: 'plain'`, `collapsible`, `collapsed`.
- Field: `span`, `wide`, `style: 'title'` or `'chips'`, `rows`, `after: 'otherKey'` (must be later). Types `checklist` and `files` (file names only; your app uploads).
- `LitquidGlass.formTemplates`: contact, email, meeting, task, project. `LitquidGlass.form(host, { def: LitquidGlass.formTemplates.email.def, onSubmit, onDraft })`.

`onSubmit(values)` may return a message, or a promise of one. While the promise is pending the submit button is off; if it rejects, the form says it was not sent and keeps the entries. Invalid fields carry `aria-invalid` and point at their error.

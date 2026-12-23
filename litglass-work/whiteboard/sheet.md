# Sheet

`LitquidGlass.sheet(host, { table, tableId, source, readOnly, onChange })` is a small editable table, a subgrid, to put inside a form, a card or a whiteboard. For large work lists use DataTable.

`table` is `{ id, name, columns: [{ key, name, type, choices, total }], rows: [{ id, <key>: text }] }`. Types: text, number, date, check, choice. Up to 500 rows and 40 columns.

- Type to edit; arrows, Tab and Enter move. Paste a block copied from a spreadsheet.
- Formulas start with `=`: `+ - * / ( )`, cell references such as `B2`, and SUM, AVG, MIN, MAX, COUNT. References are by position and do not move when rows are deleted.
- Click a column heading to rename it, set its type or a total, or delete it.
- Import CSV or the first worksheet of an .xlsx file. Export CSV. Excel files are not written.

## Reuse

Every sheet is kept in `LitquidGlass.tables` (`put`, `get`, `list`, `watch`), so one table can show in several places and stay current. The store lasts for the page: save tables yourself from `onChange`.

## Sources

`source` is `{ kind, name, load(), save(changes, table) }`. `changes` is `{ upserts, deletes, ids }`; put the ids a service gives new rows in `ids[oldId]`.

```js
LitquidGlass.tableSources.sharepoint({ site, list, request })   // request is optional
LitquidGlass.tableSources.sharepointGraph({ site, list, token })   // or request
LitquidGlass.tableSources.dataverse({ url, set, idField, columns, request })
LitquidGlass.tableSources.monday({ board, request })
```

`request(method, url, body, headers)` is yours: it signs in, sends and returns parsed JSON. These have only been run against made-up replies. Columns and names belong to the service, so a sourced table cannot add or remove columns. Undo of a deleted row adds it again as a new record.

## SharePoint

On a page served by the site itself, no `request` is needed:

```js
LitquidGlass.sheet(host, {
  table: { id: 'sp-fixtures', name: 'Fixtures' },
  source: LitquidGlass.tableSources.sharepoint({ site: 'https://contoso.sharepoint.com/sites/jobs', list: 'Fixtures' })
});
```

In an SPFx web part, pass one that uses `spHttpClient`:

```js
function request(method, url, body, headers) {
  return context.spHttpClient.fetch(url, SPHttpClient.configurations.v1,
    { method, headers: { 'odata-version': '', ...headers }, body: body ? JSON.stringify(body) : undefined })
    .then(r => r.text().then(t => { if (!r.ok) throw new Error(t || r.status); return t ? JSON.parse(t) : {}; }));
}
```

To show the list on a whiteboard, give the board `source: () => yourSource`, open the sheet once, then add it with the Table tool.

- Columns: single and multiple line text, number, currency, date, yes/no and choice. Person, lookup and multi-choice columns are left out.
- Only edited cells are written. A new row is created when something is typed in it. Deleted rows go to the recycle bin.
- The last save wins: a change someone else made to the same cell is overwritten.
- Dates show in the browser's time zone, without the time.
- The first 500 items are loaded.

## SharePoint from a separate web app

`sharepointGraph` goes through Microsoft Graph, so it works on any web page, a SharePoint one included. Register the app in Microsoft Entra ID as a single-page application, add its address as a redirect URI, and give it the delegated permission `Sites.ReadWrite.All` (an admin may need to consent). With `@azure/msal-browser`:

```js
const msalApp = await msal.createStandardPublicClientApplication({ auth: {
  clientId: '<app id>', authority: 'https://login.microsoftonline.com/<tenant id>', redirectUri: location.origin } });
const scopes = ['https://graph.microsoft.com/Sites.ReadWrite.All'];
let account = msalApp.getAllAccounts()[0];
if (!account) account = (await msalApp.loginPopup({ scopes })).account;   // call from a button click
const token = async () => (await msalApp.acquireTokenSilent({ scopes, account })).accessToken;

LitquidGlass.sheet(host, { table: { id: 'sp-fixtures', name: 'Fixtures' },
  source: LitquidGlass.tableSources.sharepointGraph({ site: 'https://contoso.sharepoint.com/sites/jobs', list: 'Fixtures', token }) });
```

The column and saving rules above apply, except that how Graph handles a deleted item (recycle bin or not) has not been confirmed: try it on a test list first. `list` is the list's title or id. This has only run against made-up replies.

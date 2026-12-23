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
LitquidGlass.tableSources.sharepoint({ site, list, request })
LitquidGlass.tableSources.dataverse({ url, set, idField, columns, request })
LitquidGlass.tableSources.monday({ board, request })
```

`request(method, url, body, headers)` is yours: it signs in, sends and returns parsed JSON. These three have only been run against made-up replies. Columns and names belong to the service, so a sourced table cannot add or remove columns. Undo of a deleted row adds it again as a new record.

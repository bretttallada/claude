`LitquidGlass.whiteboard(host, { data, readOnly, save, onChange })` is a free canvas for sketching and workshops.

Tools: Select (V), Hand (H or hold Space), Pen (P), Highlighter (M), Eraser (E), Sticky note (N), Text (T), Shape (R), Connector (C), Frame (F), Image (I).

`data` is `{ diagram: { id, title }, items: [...] }`. Each item has id, type, x, y, w, h, order, text, colour (1 to 8 or #rrggbb), style, points, from, to, group and locked. Pictures are stored in `points` as embedded data URLs; remote addresses are refused.

`save(changes, data)` receives `{ upserts, deletes }` and may return a promise; a rejected save is undone. `onChange(data, changes)` reports every change.

The returned object has data(), setData(data), importText(json), fit(), select(ids), setTool(name) and svg().

One person edits at a time. Boards hold up to 2,000 objects. Table definitions for SharePoint and Dataverse are in schema/.

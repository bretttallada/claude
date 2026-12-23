`LitquidGlass.whiteboard(host, { data, readOnly, save, onChange })` is a free canvas for sketching and workshops.

Tools: Select (V), Hand (H or hold Space), Pen (P), Highlighter (M), Eraser (E), Sticky note (N), Text (T), Shape (R), Connector (C), Frame (F), Image (I).

`data` is `{ diagram: { id, title, scenes }, items: [...] }`. Each item has id, type, x, y, w, h, order, text, colour (1 to 8 or #rrggbb), style, points, from, to, group and locked. Pictures are stored in `points` as embedded data URLs; remote addresses are refused.

`save(changes, data)` receives `{ upserts, deletes }` and may return a promise; a rejected save is undone. `onChange(data, changes)` reports every change.

The returned object has data(), setData(data), importText(json), fit(), select(ids), setTool(name) and svg().

Select a note or shape and click or drag a + to add a connected one (Ctrl + arrow keys do the same). Type to edit the selected object. List makes a note from each line. Exports use the theme's colours, or white for printing.

Scenes saves named views (position and zoom) with the board: go to, rename, update or delete them. They are in `diagram.scenes`, travel in JSON export, and reach `save` as `changes.diagram`. Scene changes are not part of undo.

The Table tool (G) puts a Sheet on the board: a new one, or one the app already has in `LitquidGlass.tables`. Edits show wherever that table appears. Pass `source(descriptor)` in the options to edit tables backed by a service.

Scrolling moves the board, Shift + scroll or a thumb wheel moves it sideways, Ctrl or Cmd + scroll zooms at the pointer, and pressing the wheel drags. The mind map, flowchart and graph explorer do the same.

Shapes, sticky notes, tables and pictures have a fill opacity slider (0 to 100%). Text and outlines stay solid. It is kept in the saved board and in exports.

With Apple Pencil or another stylus, pick the pen or highlighter and write. A hand resting on the screen is ignored while the pencil is down, and after the pencil has been used one finger moves the board and two fingers zoom.

Settings for the selection or the drawing tool sit in a bar across the top. Its Colours button opens swatches or a colour wheel, with a hex field; star a colour to keep it in the bar. Favourites are kept in the browser, or pass `favourites` and `onFavourites` to keep them yourself.

One person edits at a time. Boards hold up to 2,000 objects. Table definitions for SharePoint and Dataverse are in schema/.

# BoardGrid PCF vs Lit Glass DataTable: settings and options parity

Sources: `boardgrid/SPEC.md` (v2.0.43), `boardgrid/strings.txt`, `boardgrid/src/*.ts`; `final/src/_src/data.js` / `data.css`; `final/project/components/DataTable/README.md`; `final/RELEASE.md`; `dt_parity.md` (editor checklist, already worked through).
Read-only review. **Done** = code found in data.js AND a user-reachable UI path. **Partial** = some of it, or developer-option only (no user/maker UI), or not persisted. **Missing** = not found. **In progress** = named in RELEASE.md / work notes but not shipped. **N/A** = not a BoardGrid setting (listed because it was asked about); **Extra** = DataTable has it, BoardGrid does not. N/A and Extra are not counted.

## Summary

**191 BoardGrid settings/options compared: 90 Done · 41 Partial · 60 Missing · 0 In progress** (plus 6 N/A, 13 DataTable-only extras). RELEASE.md (infinite scroll) touches none of the missing settings.

**Top 15 missing / weakest items by user impact**

1. **Saved views don't persist**: "Save as my own view…" and "Update this view" only change the in-memory `views` array (`viewsMenu`, `saveView`). There's no save callback, no system/personal split and no "Open this view by default".
2. **Personalisation is incomplete**: `prefs()` stores only hidden, order, widths, ccol, fmt, density and simple. These are lost on reload: header renames, group-by, group colours, virtual-group order and direction, collapsed groups, option-colour overrides.
3. **Option colours "just for me" vs "for everyone"**: no scope choice and no per-user override layer. `optionsDialog` always saves `{type:'options'}` through `save()`, which acts as "everyone", with no confirm.
4. **No separate light / dark colours for option values**: one colour per value. There's no status line ("The option set's color" / "Changed from…") and no per-value revert.
5. **"Edit option names and colors…" missing from the column header menu**: it can only be reached from the choice popover footer, and it's gated by the `editOptions` boolean, not by role.
6. **Due-date badge settings dialog** (admin): no UI to pick the due or completed column, set thresholds (14/7/3 are hardcoded), set badge colours or use "Default colors". Only `due:`/`done:` on columns and the `coldAfter` option exist.
7. **Date role toggles** (Due / Complete / Clear) in the date header menu: missing.
8. **Full colour picker**: no 10 hue families × 12 steps, no neutrals, no Hue/Saturation/Darkness sliders, and no light/dark preview while editing. Groups and options get only the 12-swatch PALETTE. Text format alone has hex plus the native picker.
9. **Light / Dark toggle and Scenes** (Daylight, Linen, Coastal, Night, Midnight Blue, Graphite): none in the grid toolbar.
10. **Related-table subgrids** in the expand panel: no source select, view select, "Set as my default", Hide list, ＋New <record>, admin subgrid options, subgrid header menus or "Save subgrid column widths". Only same-table sub-items exist.
11. **Copy JSON** (toolbar and selection bar): missing.
12. **Export Markdown** (zip of linked records, activities and notes): missing. Only CSV exists.
13. **Activities timeline filters and controls**: missing the scope (record + related), sort (Newest / Oldest / Due date), Status / Email direction / When / People filters, "+ New" activity forms, note title, email bodies and "Show pictures".
14. **Admin vs user model**: no role gating, and no shared per-table admin settings (link icons, due config, subgrid options, group colours for everyone).
15. **Link icon rules** (admin: emoji icon after a lookup that opens a URL column) and **"Open in new tab" / "Copy logical name"** menu items: missing.

Also open, from the user's notes and not checked here because this review was read-only: the pinned name column "is not shrinking anymore". `--lg-dt-nw` / `--lg-dt-ncut` code exists, so treat this as a possible regression. Card view: there's no card view (only the kanban **Board**). BoardGrid has no card view either, so that is a new feature, not parity.

---

## 1. PCF manifest / maker property pane / host integration

| BoardGrid setting | Where in BoardGrid | DataTable status | Evidence | Note |
|---|---|---|---|---|
| Dataset binding `boardDataSet` (the only manifest property) | PCF manifest, view picker in maker | Partial | `columns`, `rows` options | Developer passes arrays; no Dataverse dataset adapter |
| Columns come from the host view ("Edit columns"); new columns shown automatically | Power Apps view designer | Partial | `columns` option, `hidden: true` | No host-view link; the developer supplies columns |
| Column kind from Dataverse metadata (text/num/date/datetime/choice/bool/lookup/ro) | Automatic | Partial | column `type` (README Columns table) | Every type exists, but set by the developer; no metadata read |
| Option-set colours/labels from metadata | Automatic | Partial | `options: [{value,color}]` | Developer-supplied |
| Host Quick Find hidden while the control is on the page | Automatic | N/A | — | Host-specific |
| Page size 250 grouped / 150 ungrouped / 80 touch | Automatic | Partial | `groupPage` (code default 50, README says 25) | One size for all; README and code disagree |
| Group-by-group loading with server aggregate counts | Automatic | Partial | `latency`, `loadPage`, `infinite` (RELEASE.md) | Pages per group, but no true per-group totals before loading |
| Metadata cache (7 days) | Automatic | N/A | — | Host-specific |
| Table singular/plural noun in labels | Automatic (entity metadata) | Done | `noun` option, `plural()` | |

## 2. Toolbar / command bar

| BoardGrid setting | Where | DataTable status | Evidence | Note |
|---|---|---|---|---|
| Search (debounced, needs 2+ chars, OR over visible text columns) | Toolbar search | Partial | toolbar search, `search(q)` | Client side over loaded rows only; for the server, `setRows()` |
| Group button + menu (No grouping / Board groups / Due status / Group by column, ✓ current, amber when on) | Toolbar `gbtn` | Done | `tile('group')`, `groupByMenu` | Includes text columns |
| Advanced sort button (amber when on) | Toolbar `srtbtn` | Done | `tile('sort')`, `sortDialog` | |
| Save view menu: "Update system view" vs "Update this view" | Toolbar `mvbtn` | Partial | `viewsMenu`: 'Update this view (columns, sort, filters)' | No system/personal distinction; nothing persisted (see §9) |
| "Save as my own view…" (View name) | Save view menu | Partial | `viewsMenu` 'Save as my own view…' → 'Save my view' dialog | In-memory only |
| "Open this view by default for this table" Yes/No | Save my view dialog | Missing | — | |
| View list / switch views | (host view selector) | Done | `viewsMenu` radio list, 'Modified' meta | |
| Light / Dark switch (rewrites app theme) | Toolbar `themebtn` | Missing | `dark()` only reads `data-theme` | Stage-level theme only |
| Shift-click: theme for this grid only | Toolbar `themebtn` | Missing | — | |
| Scenes menu (click active mode) | Toolbar `themebtn` | Missing | no "scene" in data.js | |
| Copy JSON | Toolbar `jsonbtn` | Missing | — | |
| Export Markdown (zip) | Toolbar `mdbtn` | Missing | — | |
| 📅 Due badge settings (admin) | Toolbar `cfgbtn` | Missing | — | |
| Row counts line "Total N · Loaded N(+) · Selected K" + Clear selection | `.selinfo` | Done | `.lg-dt-info` ("840 projects · 100 loaded", "Selected") | |
| Filter chips "<Column> <desc> ✕" + "Clear all" (2+ chips) | Chips row | Done | `chipText`, `data-chip`, 'Clear all' | |
| "Only group <name>" chip | Chips row | Done | `data-chip="only"` | |
| Top block docks into a hover drop-down on scroll | `.tpgb-drop` / `.tpgb-peek` | Missing | — | Behaviour, not a setting |
| Icon-only tiles with tooltip on hover/focus | Toolbar | Done | `tile()`, `.lg-dt-tip` | |
| Export CSV | — | Extra | `tile('export')`, `exportCSV` | |
| Undo tile / Ctrl+Z | — | Extra | `tile('undo')`, `undo()` | |
| Compact rows tile | — | Extra | `tile('density')` | |
| Simple list tile | — | Extra | `tile('simple')`, `listToggle` | |
| Columns tile (column chooser) | — | Extra | `tile('columns')`, `columnsChooser` | |
| Table / Board view switch | — | Extra | `.lg-dt-views`, `grid.view()` | Kanban |

## 3. Column settings

| BoardGrid setting | Where | DataTable status | Evidence | Note |
|---|---|---|---|---|
| Resize by dragging (min 36px), live on every group | Header `.rz` | Done | resize handle; Alt+←/→ | |
| Double-click autosize | Header handle | Done | `autofit`, "Autofit width" menu item | DT also has it in the menu |
| Widths persist per view | `tpgb:w:` | Partial | `prefs().widths`, `snapshot().widths` | Prefs are per `prefsKey`, not per view; `viewDirty` ignores widths |
| Default widths (name 260, view width, 110, collapsed 10) | Automatic | Partial | column `width` | Developer-set |
| Reorder by dragging the header (dotted column box) | Header drag | Done | header drag; Alt+Shift+←/→ | |
| Order persists per view | `tpgb:o:` | Partial | `prefs().order`, `snapshot().order` | Same per-view caveat |
| Collapse column to 10px strip, click to expand | Header menu "Collapse column" | Done | `mi('collapse')`, `st.ccol` | Persisted |
| Hide column | Header menu (Activities only in BG) | Done | `mi('hide')`, `st.hidden` | DT does this for every column |
| Show a hidden column again ("Show Activities column") | Header menu → View | Done | `sm('Show hidden columns')`, chooser | |
| Rename header (per user; empty resets) | Header menu "Rename header…" | Partial | `rename` → `dialog('Rename header')` sets `c.label` | Not in `prefs()` or `snapshot()`: lost on reload |
| Copy logical name | Header menu | Missing | — | |
| Bold toggle | Header menu Format row | Done | `fmt:bold` | |
| Text colour, separate light and dark | Header menu Format row | Done | `swRow('fc'/'fcd')`, `colourDialog` | Contrast-fitted |
| Reset text format | Header menu | Done | `fmt:reset` | |
| Format applies to text, lookup, number, date | Header menu | Done | `FMT_TYPES` | |
| Text width / wrap per column | — | N/A | — | Neither has a wrap setting; DT `multiline` uses ellipsis plus a tooltip |
| Number / date display format | Metadata | N/A | `fmtDate`, number formatting | Fixed formats in both |
| Pin / freeze columns | None ("There is no sticky first column") | Extra | `--lg-dt-nw`, `--lg-dt-ncut` (README "Pinned columns") | Name column pins and shrinks; the user reports it no longer shrinks. No user pin setting |
| Link icon rules: target URL column, fallback, emoji, hover text, show/remove | Header menu "Link icon…" (admin) | Missing | — | |
| Business-unit code badges | Automatic | Done | `unit` type, `units` option | Generic |
| Job-site purple accent / Modern-Legacy badge | Automatic | Missing | generic `badge` on lookup items only | Dataverse-specific |
| Activities pseudo-column (auto, 112px, next to name) | Automatic | Partial | `activity` column type | Developer must add it |

## 4. Due-date settings

| BoardGrid setting | Where | DataTable status | Evidence | Note |
|---|---|---|---|---|
| Due date column (auto-detect by name) | Due settings dialog (admin) | Partial | column `due: true` | Developer config, no dialog, no auto-detect |
| Completed / submitted column | Due settings dialog | Partial | column `done: key` | Developer config |
| Thresholds yellow 14 / orange 7 / red 3 (clamped) | Due settings dialog | Partial | hardcoded `n <= 3 / 7 / 14` (line ~296) | Not configurable |
| Cold after 30 days | Due settings dialog | Partial | `coldAfter` option | Developer option |
| Badge colour per state + "Default colors" | Due settings dialog | Missing | — | |
| Date role toggles Due / Complete / Clear ⚙ (confirm on replace) | Date header menu (admin) | Missing | — | |
| Due column colour wheel opens badge settings | Header Format row | Missing | — | |
| Due status grouping (9 states, in order, badge colours) | Group menu | Done | `gb:due`, `DUE` | |
| Filter by due status | Header menu | Done | `due:status` → `filterDialog('__due')` | |
| Due this week / month / quarter / year | Header menu | Done | `due:week`, `due:month`, plus date `typeOps` quarter/year | |
| Due in a date range… | Header menu | Done | `due:range` | |

## 5. Option-set / choice colours and names

| BoardGrid setting | Where | DataTable status | Evidence | Note |
|---|---|---|---|---|
| "Edit option names and colors…" (admins) / "Edit option colors…" (others) | Column header menu | Missing | not in `colMenu` | Only in the choice popover footer |
| "Edit names and colours" from the choice popover | Choice popover footer | Done | line ~1191, `optionsDialog` | Gated by the `editOptions` option |
| Rename values inline (rows follow) | Options dialog | Done | `optionsDialog` (renames rows and filters) | |
| Empty-name error | Options dialog | Done | 'A name is empty: every value needs one.' | Also blocks duplicate names |
| Scope "Just for me" / "For everyone" | Options dialog | Missing | always `persist({type:'options'})` | |
| "For everyone" publishes, with Sandbox/Production confirm | Options dialog | Missing | — | Left to the host's `save()` |
| Separate light and dark colour per value | Options dialog | Missing | one `color` per option | Dark fill computed automatically |
| Status line (option-set colour / changed / own dark / softened) | Options dialog | Missing | — | |
| Revert a value to the option set's colour | Options dialog | Missing | — | |
| Names editable by admins only | Options dialog | Partial | `editOptions` boolean | No roles |
| Yes/No labels and colours | Options dialog | Done | `optionsDialog` bool branch | |
| Per-user colour overrides persisted (`tpgb` colour keys) | Settings | Missing | not in `prefs()` | |

## 6. Colour picker (shared)

| BoardGrid setting | Where | DataTable status | Evidence | Note |
|---|---|---|---|---|
| Reset swatch "Default color" | Picker | Partial | text format reset only | No reset in group or option swatches |
| 10 hue families × 12 lightness steps + 3 neutral rows | Picker | Missing | `PALETTE` (12 colours) | |
| Hue / Saturation / Darkness sliders | Picker | Missing | — | |
| Hex input + native "full color picker" | Picker | Partial | `colourDialog` (text colour only) | Not for groups, options or badges |
| Light/Dark switch previews the whole grid | Picker | Missing | — | |

## 7. Groups and group menus

| BoardGrid setting | Where | DataTable status | Evidence | Note |
|---|---|---|---|---|
| Grouping source: board groups / none / due / any column (choice, status, bool, lookup, person, owner, text) | Group button, header "Group by" | Done | `groupByMenu`, `colMenu` `groupH` | The header submenu leaves out text columns |
| Collapse / expand group, keep chevron under pointer | Chevron, group menu | Done | `toggleGroup` | |
| Expand all / Collapse all | Group menu | Done | `expandall` / `collapseall` | |
| Rename group (inline) | Group name, group menu | Done | `renameGroup` | |
| Add group (next palette colour) | Group menu | Done | `addgroup` | |
| Add item (to group) | Group menu, add row | Done | `additem`, "+ Add item" row | |
| Group colour (palette) | Group menu "Colour" | Done | `swatches()`, `color:` | 12 swatches only |
| Group colour scope "just me" / "for everyone", "Use everyone's color" | Group menu | Partial | board groups saved via `persist({type:'group'})`; virtual groups use `st.gcol` | No choice; toast always says "Colors saved for you."; `gcol` not persisted |
| Move group up / down | Group menu "Order" | Done | `up` / `down` | |
| Drag ⠿ to reorder groups | Group header | Done | README Groups | |
| Virtual group custom order persisted per user | `tpgb:go:` | Partial | `st.gorder` | In memory only |
| Delete group (confirm, rows move to No group) | Group menu | Done | `delgroup` dialog | Has Undo |
| Show only this group / Show all groups | Virtual group menu | Done | `only` | |
| Reverse group order (now asc/desc) | Virtual group menu | Done | `reverse`, `st.grev` | Not persisted |
| Group collapsed state persisted / default `tpg_collapsed` | Group record / settings | Missing | `st.collapsed` not in `prefs()` | |
| "No group" section, empty states | Automatic | Done | delete-group note, README | |
| Count "N items" with noun, "· M loaded" | Group header | Done | `plural`, loaded text | |
| Group footer summaries | — | Extra | README "Group footer", `agg`, `sumKey` | BoardGrid has none |

## 8. Rows

| BoardGrid setting | Where | DataTable status | Evidence | Note |
|---|---|---|---|---|
| Row height | Fixed 38px | Extra | `density` comfortable/compact tile, `--lg-dt-rh` | BG has no setting |
| Row colour | Group colour bar only | N/A | 6px colour bar | No row-colour setting in BG |
| Row ⋯ Open | Row menu | Done | `rowMenu` 'Open' | |
| Row ⋯ Open in new tab | Row menu | Missing | — | |
| Row ⋯ Copy link / Copy record ID | Row menu | Done | `copylink`, `copyid` | Plus "Row as text" |
| Row ⋯ Add sub-item / Move out of sub-items | Row menu | Done | `addsub` / `unsub` | |
| Row ⋯ Rename | Row menu | Done | `rename` | |
| Row ⋯ Move to ▸ (groups with colour dots, No group) | Row menu | Done | `moveItems` | |
| Row ⋯ Delete (confirm) | Row menu | Done | `confirmDelete` | Has Undo |
| Double-click row opens the record | Row | Done | `dblclick` handler, `onOpen` | |
| Drag rows within/between groups; sub-item drop | Row drag | Done | README Rows | Alt+↑/↓ too |
| Select row, group select-all (up to 500), indeterminate | Checkboxes | Done | 'Selection is limited to 500 rows.' | |
| Selection bar: Open, Copy link(s), Export, Move to, Delete, Clear | Floating bar | Done | `renderSelbar` | |
| Selection bar: JSON | Floating bar | Missing | — | |
| Selection bar Export = Markdown zip | Floating bar | Partial | `exportCSV` | CSV, not Markdown |
| Bulk move confirm > 25; bulk delete type N > 25 | Floating bar | Done | README Selection | |
| Bulk progress toast, stop after 3 failures, failed rows stay selected | Floating bar | Partial | 'Deleted …' toasts | Optimistic all-at-once; the stop-after-3 rule wasn't found |
| Expand panel: same-table sub-items | Name chevron | Done | `st.expanded`, sub-item rows | |
| Expand panel: related-table source select | Strip row | Missing | — | |
| Expand panel: view select for the related table | Strip row | Missing | — | |
| "☆ Set as my default" subgrid | Strip row | Missing | — | |
| "▾ Hide list / ▸ Show list" | Strip row | Missing | — | |
| "＋ New <record>" in a related table | Strip row | Missing | — | Only "+ Add sub-item" |
| ⚙ Subgrid options (enable, rename, order, default; admin) | Strip row | Missing | — | |
| Subgrid header sort/filter/rename menu | Sub-item header | Missing | — | |
| Save subgrid column widths to the view | Related table | Missing | — | |
| Simple list mode | — | Extra | `simple`, `view:'list'` | |

## 9. Views and personalisation persistence

| BoardGrid setting | Where | DataTable status | Evidence | Note |
|---|---|---|---|---|
| Per-user settings in localStorage | `tpgb:*` | Partial | `prefsKey` → `lg-dt:` key | Covers only hidden/order/widths/ccol/fmt/density/simple |
| Mirrored to a per-user Dataverse row | `tpg_boarduserpref` | Partial | `onPrefs(prefs)` hook | Host must store it |
| "Settings only saved in this browser" warning | Toast | Missing | — | |
| Column widths/order per view | `tpgb:w:` / `tpgb:o:` | Partial | `prefs()` (one set), `snapshot()` | |
| Collapsed columns | `tpgb:cc:` | Done | `prefs().ccol` | |
| Header renames | `tpgb:l:` | Missing | — | |
| Text formats | `tpgb:f:` | Done | `prefs().fmt` | |
| Group-by choice | `tpgb:g:` | Partial | in `snapshot()` only | Not in prefs |
| Virtual group order / direction | `tpgb:go:` / `tpgb:gd:` | Missing | — | |
| Group and option colour overrides | settings | Missing | — | |
| Activities column hidden | `tpgb:ah:` | Done | `prefs().hidden` | |
| Default subgrid source / view | `tpgb:s:` / `tpgb:rv:` | Missing | — | |
| Scene per mode | `pf-scene-*` | Missing | — | |
| Save view writes columns, order, widths, sort, filters into the Dataverse view and republishes | Save view | Partial | `saveView`, `views.push` | Nothing leaves the page; no `onViews`/save callback |
| Saved layout laid over the old view until the host catches up | Automatic | N/A | — | Host-specific |

## 10. Header menu, filtering and sorting

| BoardGrid setting | Where | DataTable status | Evidence | Note |
|---|---|---|---|---|
| Header click opens the menu at the click point | Header | Partial | ⋯ opens `colMenu` (point-anchored); a click sorts | Different interaction |
| Sort A→Z / Z→A (newer/older for dates) | Header menu | Done | `sortWords` | |
| Advanced sort… / Clear sort | Header menu | Done | `advsort`, `sort:clear` | |
| Filter… dialog (Cancel/Apply, Enter/Esc) | Header menu | Done | `filterDialog` | |
| Text operators (7) | Filter dialog | Done | `typeOps` | |
| Number operators = ≠ > ≥ < ≤ empty / not empty | Filter dialog | Done | `typeOps` | |
| Date operators (12, incl. range) | Filter dialog | Done | `typeOps` `isDay` | |
| Choice / yes-no checklist "Show rows where it is one of:" | Filter dialog | Done | `filterDialog` `asList` | Also people and units |
| Filters run on the server | Automatic | Partial | client-side `setFilter` | `loadPage` gets no filter |
| Date-range chip text | Chips | Done | `chipText` | |
| Clear filter on this column / Clear all filters | Header menu | Done | `filter:clear`, `filter:all` | |
| Group by ▸ submenu | Header menu | Done | `sm('Group by')` | |
| Save to view / Reset columns to the saved view layout | Header menu | Done | `saveview`, `resetcols` | Session only (see §9) |
| Update system view / Save as my own view in the header menu | Header menu | Partial | only "Save to view" | |
| Advanced sort: up to 5 levels, type words, ↑/↓, ✕, + Add level | Sort dialog | Done | `sortDialog` | |
| "Apply and save to view / system view" | Sort dialog | Missing | — | |
| Refuse row drag while a column sort is on (toast) | Row drag | Missing | not found | |

## 11. Activities / timeline settings

| BoardGrid setting | Where | DataTable status | Evidence | Note |
|---|---|---|---|---|
| Count chip with split tooltip ("2 emails · 1 task…") | Activities cell | Partial | count badge | No per-type split |
| Timeline window | Click count | Done | `openActivity` side panel | |
| Pop out to its own window | Timeline header | Partial | `data-a="full"` "Expand to full view" | Full stage, not a separate window |
| Scope: "This record and related" / own | Timeline header | Missing | — | |
| Search activities | Timeline header | Done | 'Search activity' | |
| Sort: Newest first / Oldest first / Due date | Timeline header | Missing | — | |
| "+ New": activity forms + Note | Timeline header | Partial | note composer only ('Post') | |
| Filter: Type with counts | Filter rail | Partial | `drawChips` (All/Notes/Emails/Calls/Meetings/Tasks/Changes) | Different set |
| Filter: Status (Open/Overdue/Completed/Canceled) | Filter rail | Missing | — | |
| Filter: Email direction | Filter rail | Missing | — | |
| Filter: When (Overdue, Last 7/30/90, Custom) | Filter rail | Missing | — | |
| Filter: People | Filter rail | Missing | — | |
| Filters toggle / Clear all | Filter rail | Missing | — | |
| Day headers | Feed | Done | feed grouped by day | |
| Status badges (Draft, Pending send, Failed…) | Cards | Missing | — | |
| Email body, "Show pictures", See more/less, Read the email | Cards | Missing | — | |
| Note title + Note text | Composer | Partial | textarea only | |
| States: skeleton, empty, error + Try again, "Showing N of M" | Timeline | Partial | empty state | No "Try again" or "Showing N of M" |

## 12. Editing options (summarised from dt_parity.md; all worked through)

| BoardGrid setting | Where | DataTable status | Evidence | Note |
|---|---|---|---|---|
| Inline text / number editor | Cell | Done | `editInline` | |
| Long text | Cell | Done | `multiline` | |
| Date picker (typed entry, Month/Year, Today/Clear) | Cell | Done | README `date` | |
| Date-time + time zone "Change" | Cell | Done | `datetime`, `timeZone`, `zones` | |
| First day of week | User locale | Partial | `weekStart` option | Developer option |
| Choice popover (search past 8, Clear, Edit names) | Cell | Done | README `choice` | |
| Yes/No popover (no Clear) | Cell | Done | README `bool` | |
| Lookup: tabs, Recent/Results, ＋ New, Clear | Cell | Done | `lookups`, `create` | |
| People: You/Suggested/People/Teams, Show disabled users, owner can't be cleared | Cell | Done | `people`, `owner`, `teams` | |
| Email / phone / URL editors | Cell | Done | README | |
| Read-only (`ro`) | Cell | Done | `readonly`, `ro` | |
| Bottom sheet under 560px | Popover | Done | README | |
| Optimistic save, revert with toast | Automatic | Done | `save()` reject | |
| Add row creates in group with a pending "saving…" row | Add row | Done | `is-pending` | |

## 13. Export / copy

| BoardGrid setting | Where | DataTable status | Evidence | Note |
|---|---|---|---|---|
| Copy JSON (selected or loaded; schema + raw + formatted; Ctrl+C fallback dialog) | Toolbar, selection bar | Missing | — | |
| Export Markdown zip (linked records, activities, notes; 500/200 limits; progress toasts) | Toolbar, selection bar | Missing | — | |
| Copy link(s) | Row menu, selection bar | Done | `copylink`, selbar `link` | |
| Copy record ID | Row menu | Done | `copyid` | |
| Copy logical name | Header menu | Missing | — | |
| CSV export (row / selected / shown) | — | Extra | `exportCSV`, row ⋯ Export ▸ | |
| Ctrl+C a cell range as TSV | — | Extra | README Keyboard | |

## 14. Accessibility options

| BoardGrid setting | Where | DataTable status | Evidence | Note |
|---|---|---|---|---|
| Reduced motion disables motion | CSS | Done | `prefers-reduced-motion` (data.css ×4) | |
| Reduced transparency disables blur | CSS | Missing | no `prefers-reduced-transparency` in data.css | Might be handled by the shared glass engine (not checked) |
| Forced-colors mode | CSS | Missing | no `forced-colors` in data.css | |
| Coarse pointer disables hover effects | CSS | Done | `(hover: hover) and (pointer: fine)` (README Touch) | |
| Menu keyboard (↑/↓, →/←, Esc, typeahead) | Menus | Done | `openMenu`, README | |
| Tooltip on keyboard focus for icon tiles | Toolbar | Done | `.lg-dt-tip` | |
| Arrow-key cell navigation, Ctrl+Z, etc. | (not in BG) | Extra | README Keyboard | |

## 15. Admin vs user

| BoardGrid setting | Where | DataTable status | Evidence | Note |
|---|---|---|---|---|
| Admin features gated by System Customizer / Administrator role or privilege | Automatic | Missing | only the `editOptions` boolean | |
| Per-table admin settings row (link icons, due config, subgrid options, group colours) | `tpg_boardsetting` | Missing | — | |
| Write/delete privilege hides Move to / Delete | Selection bar | Missing | Move shown when `groupField()`; Delete always | No privilege options |
| "Could not save: you need customizer or admin rights" handling | Toasts | Partial | generic `save()` rejection toast | |

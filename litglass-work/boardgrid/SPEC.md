# "Friday" board grid (tpg_TPG.BoardGrid v2.0.43): feature and UX spec

Source: the deployed web resources (bundle.js, a webpack dev build with readable TypeScript modules, plus BoardGrid.css, friday.css, icons.css and tokens.css). Decoded copies are in this folder, and the per-module sources are in `src/`. Every statement below comes from that code. Names in `code` are the original class names or keys, so you can look them up.

Modules: `index.ts` (the grid, about 9k lines), `core/loader.ts` (group-by-group loading), `features/` (activities, timeline, selbar, spotlight, scenes, mdexport), `ui/` (popover, celledit, datetime, lookup, people, icons, menuicons).

---

## 1. Mental model

- It is a monday.com-style board over one Dataverse table (the host view's dataset). Rows are split into **groups**, and each group is drawn as its own titled table.
- The grouping source can be switched at runtime:
  - **Board groups** (default): a `tpg_group` lookup on the row, pointing to a `tpg_group` table (name, color, colorDark, sortorder, collapsed, appliesto = table name). Row order inside a group comes from a `tpg_boardorder` number (spaced 10, 20, 30…).
  - **No grouping**: one virtual group, "All items".
  - **Due status**: virtual groups made from due-date badge states (see section 5.4).
  - **Any column**: choice, status, yes/no, lookup, person, owner or text. There is one virtual group per distinct value plus "(blank)".
  - A table without `tpg_group` falls back to a plain list. Grouping by board groups then shows the empty state "This table has no Group column yet…".
- Everything is optimistic: the UI updates first, the write runs behind it, and on failure the old value comes back with a toast.
- Settings are per user and live in localStorage (`tpgb:*` keys). They are mirrored to a per-user Dataverse row (`tpg_boarduserpref.tpg_settings`, JSON) so they follow the user across browsers. Admin settings that apply to everyone sit in a `tpg_boardsetting` row per table (link icons, due-date config, subgrid options, group colors).
- Admin features show only for users with the System Customizer or System Administrator role, or when they have the matching privilege.

## 2. Overall layout (top to bottom)

```
[ toolbar: search | Group | Advanced sort | Save view | Light/Dark | Copy JSON | Export Markdown ]  (📅 due settings, admin only)
[ row counts: "Total N · Loaded N(+) · Selected N"  [Clear selection] ]
[ filter chips: "<Column> <text> ✕" … "Clear all" ]
-- sticky strip ----------------------------------------------------------------
[ group title (sticky):  ▼  ⠿  Group name  ⋯   12 items ]
[ column header (sticky under the title):  | bar | ☐ | Name ⌄ | Status ⌄ | Owner ⌄ | … ]
[ rows … ]
[ + Add item   [Add] ]
(next group…)
```

- **Top block** (`.tpgb-top`): toolbar, then row counts, then chips. It scrolls away with the page.
  - Once scrolled past, it is **docked** into a drop-down (`.tpgb-drop`) above the sticky header. A thin grip (`.tpgb-peek`) shows there.
  - Hovering the top 18px of the sticky strip, or the grip, slides the drop-down open, and the header and groups are pushed down.
  - It closes 350ms after the mouse leaves, unless the search input has focus.
- The top block stays pinned left (`position:sticky;left:0`) while the columns scroll sideways.
- **Sticky layers**: the group title sticks at `top: var(--stk)`, the bottom of the sticky strip. The group's column header sticks directly under it (`top: stk + 40px`). Rows slide under both, which have a frosted or opaque surface.
- **There is no sticky first column.** The grid scrolls horizontally as a whole.
- **Columns are fixed-width** (`<colgroup>`). The table width is the sum of all columns: 26px (row menu, in the left margin) + 6px (group colour bar) + 34px (checkbox) + the data columns.
- **Default column widths**:
  - The primary name column is 260px.
  - Other columns use the view's own width when it is 40px or more and not exactly 100. Otherwise they are 110px.
  - A collapsed column is 10px.
  - The minimum width while resizing is 36px.
- The page has 80px of bottom padding, so the floating selection bar never covers the last row.

## 3. Toolbar (`.tpgb-search`)

In the Friday 2.0 look, every button is an icon-only 38×38 glass tile with a drop shadow. The label shows as a tooltip on hover or keyboard focus, and the word stays in the DOM for screen readers. The tiles hover up 1px and press down 1px.

| Control | Behaviour |
|---|---|
| Search input (placeholder "Search", search icon inside, 34px tall, about 300px wide or full width on narrow screens) | Debounced 300ms; needs at least 2 characters. It becomes a server filter: OR of `like %q%` over every visible text column, ANDed with the column filters. |
| **Group** button (`gbtn`) | Opens the group-by menu. Its label reads "Group", or "Grouped by board groups / due status / <column>". When on, the icon becomes a list icon and the button takes the amber "light" tint. Menu: "No grouping", "Board groups", "Due status" (only if a due column is configured and visible), a header "Group by column", then every groupable visible column. The current choice is marked "✓ ". |
| **Advanced sort** (`srtbtn`) | Multi-level sort dialog (section 7.2). Shown "on" (amber) while a user sort is active. |
| **Save view** (`mvbtn`) | If the user can edit the current system view or personal view, a menu offers "Update system view (columns, sort, filters)" / "Update this view (columns, sort, filters)" and "Save as my own view…". Otherwise it goes straight to Save my view (fields: "View name", "Open this view by default for this table" Yes/No). |
| **Light / Dark** (`themebtn`) | A two-segment switch (sun and moon). Clicking the other mode switches the whole app theme (it rewrites the app URL flag). Shift-click switches only this grid until reload. Clicking the mode already active opens the **Scenes** menu (section 10.3). |
| **Copy JSON** (`jsonbtn`) | Copies the selected rows (or all loaded rows) as JSON: a column schema plus raw and formatted values. If the clipboard is blocked, a dialog says "Press Ctrl+C to copy the JSON". |
| **Export Markdown** (`mdbtn`) | Builds a zip with one .md file per record, linked to each other: the chosen rows, the records their lookups point to, related tables, activities and notes. Limits: 500 selected rows, or the first 200 rows when nothing is selected. Progress toasts: "Collecting rows and sub rows…", "Reading linked records…", "Reading activities and notes…", "Writing Markdown…". |
| 📅 (`cfgbtn`, admins only, when the table has date columns) | Opens the due date badge settings dialog. |

- The **row counts line** (`.selinfo`) reads `Total N · Loaded N · Selected K`.
  - "Total" appears only when the true total is known.
  - "Loaded N+" means more pages exist.
  - When K > 0, a "Clear selection" button follows.
- The **filter chips row** shows only when filters exist. Each chip reads `<Column label> <description> ✕` (for example "Status is Done, Stuck ✕"), in blue-tint pills. With 2 or more chips, a grey "Clear all" chip is added.
- The host's own Quick Find box is hidden while the control is on the page.

## 4. Groups

### 4.1 Group header (`.gh`, 40px tall, sticky)

- **Collapse chevron** (▼, rotates when collapsed). Clicking toggles collapse and keeps the chevron under the pointer (no jump).
- **Drag handle** ⠿ (`.gdrag`). It sits in the left margin outside the group (left −20px) and is visible on hover only. It is shown for every group except "All items". Dragging reorders groups (section 8.2).
- **Group name** in the group colour, 19px semibold.
  - For board groups it is `contenteditable`: click to edit, Enter or blur saves (writes `tpg_name`), and an empty value reverts.
  - Hover shows a soft well background. Focus shows a 1.5px blue inset ring plus a 3px tint ring.
- **⋯ menu button** (`.burger`), visible on header hover.
- **Count**: "N items", "1 item" or "No items", using the table's own singular and plural display names (for example "12 Leads").
  - While rows are still streaming in: "· M loaded".
  - Muted 14px with tabular numbers.
- **Collapsed group** = a card. It has a surface background, a 1px rule border, a **6px left border in the group colour** and an 8px radius. It is laid out on a grid: chevron, name and ⋯ on line 1, count on line 2. Only the header is drawn.
- There is **no group footer or summary row** (no sums and no status-distribution bar). Monday's summary row does not exist in this control.

### 4.2 Group table

- A header row whose first cells are: an empty row-menu cell, then the **6px colour bar cell** (group colour, top-left radius 8), then a **"select all in group" checkbox**.
  - The checkbox tooltip: "Select all in this group (up to 500). Click again to clear."
  - It shows an indeterminate state for a partial selection.
- Every row repeats the **6px colour bar** in the group colour. Sub-item rows use the bar at 50% opacity, or the purple `--fr-sub`. The bar is what makes a group read as a single coloured block.
- **Add row** (`tr.addrow`, last row, board groups only):
  - An input with placeholder "+ Add item" (uses the table noun, for example "+ Add lead"), 30px tall and borderless.
  - Hover shows a well background. Focus shows a blue ring.
  - An **Add** button appears only once text is typed.
  - Enter or Add creates the record in that group at the end. A greyed **pending row** with "saving…" shows at once and is replaced when saved.
- The **"No group"** section (rows whose `tpg_group` is empty) is drawn last, in grey #c4c4c4. It is shown when it has rows, or when no groups exist. With zero groups the empty state reads: "No groups yet. Use the ⋯ menu on “No group” to add the first one."

### 4.3 Group menus (⋯)

- **Board group** (header "Group"):
  - "Add group"
  - "Rename group"
  - "Collapse group" / "Expand group"
  - "Expand all groups", "Collapse all groups"
  - "Add item" (asks for "Name")
  - — Colour —: Group color row (section 10.2), plus "just me" or "for everyone" options
  - — Order —: "Move group up", "Move group down"
  - — "Delete group" (red). Confirm text: “Delete group “X”? Its N item(s) stay and move to “No group”.”
- **"No group"**: "Add group", "Collapse" / "Expand", expand/collapse all, "Add item".
- **Virtual group** (grouped by a column or due status):
  - "Collapse" / "Expand", expand/collapse all
  - "Show only this group" / "Show all groups" (adds a chip "Only group <name>")
  - "Reverse group order (now ascending / now descending)"
  - Group colour row, plus colour scope items. Colours for column-value groups are stored per `column|value`.
- New groups get the next colour from the 12-colour **PALETTE**: `#0073ea #00c875 #fdab3d #e2445c #a25ddc #579bfc #ff642e #037f4c #9d99ff #7f5347 #c4c4c4 #ff158a`. Their sort order is (n+1)×10.
- Column-value groups are ordered as follows:
  - Choices follow option-set order. Other values are alphabetical. "(blank)" is last.
  - The user can drag groups (custom order saved per group-by key) or reverse the order.
  - The colour is the user override, then the option's colour, then the palette.

## 5. Columns: types, cell renderers, editors

Cells are drawn from the column's data type (`kind()`):

| kind | Data types | Display | Editor |
|---|---|---|---|
| `text` | SingleLine.*, Multiple | Plain text (15px). Email, phone and URL formats get a link cell (5.2). | Inline `<input>` in the cell |
| `num` | Whole, Decimal, FP, Currency | Formatted value | Inline `<input type=number step=any>` |
| `date` | DateAndTime.DateOnly | Formatted date, or a due badge (5.4) | Date picker popover (5.3) |
| `datetime` | DateAndTime.* | Formatted date and time | Date-time picker popover with time zone |
| `choice` | OptionSet, Status | Coloured **pill** | Choice popover (5.1) |
| `bool` | TwoOptions | Coloured pill (true and false colours from metadata) | Choice popover (no Clear) |
| `lookup` | Lookup, Customer, Owner | Blue link, plus an avatar for users | Lookup or people picker (5.5) |
| `ro` | anything else, `statecode`, `owningbusinessunit/user/team`, fields not valid for update | Plain text | none |

- **Cells you can edit** show a hover affordance: a 1.5px inset ring in 45% blue, with a 7px radius.
  - Text, number and plain cells open on click.
  - For a lookup that has a value, or a link-format cell, the value itself is a link. A **pencil ✎** slides in on cell hover (its width animates 0 to 20px) and opens the editor.
- **Name (primary) column**, the first column:
  - A blue bold link (`.nmt`) that opens the record form.
  - ✎ "Edit name" on hover.
  - When sub-items or related rows exist: an expand chevron (▸ / ▾, "Expand or collapse sub-items") before the name, and a small **count badge** (`.subcnt`, grey well that turns purple on hover) after it.
  - Sub-item rows show "↳" before the name.
  - The name cell is never inline-edited by click (only via ✎ or Rename).
- **Double-click a row** (outside inputs and menus) opens the record form.
- **Per-column text format** (header menu): **Bold** toggle and **Text color** (separate light and dark colours). These apply to text, lookup, number and date cells and are stored per user.
- **Business unit lookups** show as a small coloured code badge instead of the name (black text, `title` = full name): Group to "TPG" #f97b8b, Systems to "PSI" #f4bc8b, Electric to "PEI" #fefcaf, Solar to "PSO" #abfcb8, Service to "PSC" #a4a5f9. Clicking it opens the record's Record Info tab.
- **Job-site lookups** get a purple accent.
- **Link icon rules** (admin, per target table):
  - An emoji icon (default 🗂) after a lookup or name opens a URL column of the target record, for example a SharePoint folder, with an optional fallback column.
  - Its tooltip is configurable.
  - Set up via the header menu "Link icon…" dialog: "Open this column of the X record", "If that is empty, use", "Icon (an emoji)", "Hover text", "Show the icon for this table" Yes or "No, remove it".
- **Activities pseudo-column** ("Activities", 112px):
  - It sits next to the name by default, and only on tables with activities or notes.
  - The cell shows a pulse icon plus a count chip (`.actb`): blue tint when there is a count, faded while loading.
  - Its tooltip splits the count: "2 emails · 1 task on this record. Click to open the timeline."
  - Clicking opens the timeline window (section 9).
  - Header menu: "Collapse column", "Hide column". It can be shown again via "Show Activities column".

### 5.1 Choice pills and choice editor

- Pill style:
  - Block, centred in the cell (`td.c`), min-width about 88–96px, min-height 30px, padding 7×14.
  - **Radius 8px**, weight 800, 13px, ellipsis.
  - Background = choice colour. Text is black, or white when the colour's luminance is below 0.28.
  - Hovering the cell scales the pill to 1.05 (not with reduced motion).
- Colour precedence: the user's own override for that value (light or dark set), then the Dataverse option colour, then `PALETTE[value % 12]`.
- **Dark mode** never shows the raw neon colour. `softDark()` keeps the hue, caps saturation at 0.85×, and moves lightness into a band around 0.76 (blues and purples are lifted +0.02). Pastel badges therefore keep black text.
- **Choice editor** (popover `frp-choice`):
  - A list of full-width coloured option pills. The current one carries a ✓ and is marked `.on`.
  - A search box ("Search", aria "Search options") appears when there are more than 8 options.
  - Footer: "Clear" (choices only, when a value is set) and "Edit names and colours" (opens the option dialog).
  - A click saves immediately.
  - ↑ / ↓ / Enter move through the list. Esc or a click outside closes it.

### 5.2 Email, phone and URL cells

- Display:
  - Email: a link with tooltip "Write to <x>" (mailto).
  - Phone: a link "Call <x>", shown as `(310) 555-0142` or `+1 (310) 555-0142 x12`.
  - URL: "Open <x>", shown as host plus the start of the path, cut at 28 characters with "…".
- Editor popover: a label ("Email address" / "Phone number" / "Link address"), an input with a hint (`name@company.com`, `(310) 555-0142`, `https://`), and an inline error line.
  - Buttons: "Write email" / "Call" / "Open link", "Copy" (becomes "Copied"), and "Save".
  - Validation messages: "That does not look like an email address." / "…a phone number." / "…a web address."
  - Phone numbers are normalised on save.

### 5.3 Date and date-time picker

- Typed entry with placeholder `m/d/yyyy` (or `d/m/yyyy` for that locale), plus ` h:mm am` for date-time.
  - It understands "3/14", "3/14/27", "2027-03-14", "today" and "tomorrow", optionally followed by a time such as "2pm", "2:30 pm" or "14:30".
- Month navigation: ‹ and › buttons ("Previous month" / "Next month"), plus Month and Year selects.
- A weekday header that starts on the user's first day of the week, then a day grid.
- Date-time columns add:
  - A "Time" row with hour and minute inputs and an AM/PM segmented control.
  - A time zone line ("Your Dynamics time zone" / "My time zone") with a "Change" link and a time zone select.
- Footer: "Today", "Clear", and "Save" (date-time only).
- Behaviour:
  - Date-only: clicking a day saves at once.
  - Date-time: needs Save. Errors read "Enter a time such as 2:30." and "Pick a day first, or use Clear to empty the date."
- The cell also has a ✕ "Clear date" button on hover when it has a value.
- Values that are UTC midnight are read as calendar dates, so US time zones do not show the previous day.

### 5.4 Due-date badges (a key visual feature)

- An admin picks a **Due** column and a **Completed / submitted** column per table. They are auto-detected by name (`due`, `submit|complete`). The thresholds are:
  - yellow ≤ 14 days
  - orange ≤ 7 days
  - red ≤ 3 days
  - cold > 30 days past due
- The due cell renders as a badge `.dg` (radius 7):

| State | Style | Default colour | Tooltip |
|---|---|---|---|
| far | outline | #323338 (#d6d6d6 in dark) | Due in N day(s) |
| yellow | outline | #f2d94e | Due in N day(s) |
| orange | outline | #ee9b52 | Due in N day(s) |
| red | outline | #f97b8b | Due in N day(s) |
| over (past due, or completed late) | solid | #f97b8b | N day(s) past due / Completed N day(s) late |
| ok (completed on time) | solid | #abfcb8 | Completed on time |
| cold (past due by more than the cold limit, not completed) | solid | #5b9bff | Went cold: N days past due |

- **Due status** is a grouping and a filter with these values, in order: No Due Date, Due Later, Due Soon, Deadline Approaching, Due Today, Past Due, Went Cold, Completed On Time, Completed Late. Each group uses its badge colour.
- **Due date badge settings dialog** ("Due date badge settings for this table"; note "Applies to everyone…"):
  - Fields: "Due date column", "Completed / submitted column", and numeric thresholds ("Yellow when due within", "Orange when due within", "Red outline when due within", "Blue (went cold) after").
  - "Badge colors": one row per state with a colour dot. Clicking a row opens the colour picker. "Default colors" resets them.
  - Buttons: Cancel and Save. The thresholds are clamped so that red ≤ orange ≤ yellow.
- **Date role toggles** in the date column header menu: "Date role [Due] [Complete] [Clear] ⚙". The toggle buttons show the current role in amber. A column can only hold one role, and replacing a role asks for confirmation.

### 5.5 Lookup and people picker

- **Lookup**:
  - Searches the target table's own Quick Find columns.
  - Shows "Recent" picks first, then "Results" as two-line rows, under sticky uppercase section headers.
  - Footer: "＋ New" (opens a quick-create form with the typed text) and "Clear".
  - Tabs appear when the column has several target tables.
  - Job sites also show their business unit badge and a "Modern" / "Legacy" badge.
  - Empty and error states: "Searching…", "Nothing to show yet.", "This column has no table to choose from.", "The search did not work: …".
- **People** (systemuser, owner or team columns):
  - Placeholder "Search names, roles or teams" (or "Search names or roles"). The search covers name, job title, email, security roles and teams.
  - With nothing typed, the list shows "You", recent picks, and up to 8 people already used in this column, as "Suggested", "People" and "Teams" sections.
  - Footer switch: "Show disabled users". Disabled users are badged "Disabled".
  - Avatars are 30px in the picker and 24px in cells (white ring plus a 1px line). The photo comes from Dataverse or the SharePoint profile. The fallback is initials on a hashed HSL background (45% saturation, 82% lightness, or 38% in dark mode).
- Owner cannot be cleared.
- All editors open in **one shared popover** (`ui/popover.ts`):
  - It sits below the cell (or above when there is no room) and is clamped 8px from the viewport.
  - Esc or a click outside closes it. Tooltips inside come from `data-tip`.
  - **Below 560px wide it becomes a bottom sheet.**

## 6. Column header

- Cell content: label (13.5px semibold, centred), a sort arrow ▲ / ▼ (with a superscript level number for multi-sort), a ⌄ menu caret (opacity 0.7 on hover), and a **resize handle** at the right edge (`.rz`).
- Hover or open: well background. A sorted column gets a **2px amber underline** (`inset 0 -2px 0 var(--pf-light)`).
- A click anywhere on the header opens the **column menu** (anchored at the click point).
- Collapsed columns:
  - The column is 10px wide with a ▸ glyph and well background.
  - Hovering shows a tooltip "<Label> ▸ click to expand". A click expands it.
  - Its cells are hidden.
- **Resize**: drag the handle (minimum 36px). Widths apply live to every group's table and persist per view. Double-click autosizes (in subgrids).
- **Reorder**: drag a header (6px threshold).
  - A **dotted outline box** (`.tpgb-colbox`) covering the whole column follows the pointer.
  - The drop target shows an inset left or right line (`cover-l` / `cover-r`).
  - The order persists per view.

**Column menu** (`headerMenu`). Item icons are chosen from the label.

- **Sort**:
  - "Sort A to Z" / "Sort Z to A", or "Sort newer to older" / "Sort older to newer" for dates
  - "Advanced sort…"
  - "Clear sort" (when a user sort is active)
- **Filter and format**:
  - "Link icon…" (admins; lookup and name columns)
  - Due column only: "Due this week / this month / this quarter / this year", "Due in a date range…", "Filter by due status…"
  - "Filter…"
  - Choice columns: "Edit option names and colors…" (admins) or "Edit option colors…" (everyone else)
  - Format row: **B** toggle, text-colour swatch dot, Light/Dark mode switch, reset. On the due column, the colour wheel opens the badge settings instead.
  - Date role toggles (admins, date columns)
  - "Clear filter on this column", "Clear all filters"
- **Column**:
  - "Rename header…": a per-user header label. Empty resets it. The prompt reads "Header name (the column's own Display Name is not changed; empty resets)".
  - "Copy logical name"
  - "Collapse column" (not for the name column)
  - "Group by" ▸ submenu: this column, Due status, Board groups, No grouping
- **View**:
  - "Show Activities column" (when hidden)
  - The view-save items
  - "Reset columns to the saved view layout"

There is no "add column" in the grid. Columns come from the host view (Power Apps "Edit columns"). A newly added column is shown automatically.

## 7. Filtering and sorting

### 7.1 Filter dialog ("Filter <Column>"; Cancel / Apply; Enter applies, Esc cancels)

- Text and lookup operators: contains, begins with, ends with, equals, does not contain, is empty, is not empty.
- Number operators: = ≠ > ≥ < ≤, is empty, is not empty.
- Date operators: is this week / this month / this quarter / this year, is in a date range…, is on, is before, is after, is on or before, is on or after, is empty, is not empty.
- Choice and yes/no: a checkbox list, "Show rows where it is one of:".
- Filters run on the server (dataset filter), ANDed together. Due-status and "only this group" filters run in the browser.
- Date ranges show as chip text such as "This month (Dec 1, 2026 to Dec 31, 2026)".

### 7.2 Advanced sort dialog

- Title "Advanced sort", with the note: "Rows are sorted by the first level; ties are broken by the next one…"
- Up to 5 levels. Each level row has:
  - "Sort by" / "Then by" plus a column select (each column can be used once)
  - A segmented direction control whose words depend on the type: "A to Z | Z to A", "Low to high | High to low", or "Oldest first | Newest first"
  - ↑ / ↓ move buttons and ✕ remove
- "+ Add level" (disabled when there are no columns left).
- Footer: "Clear sort", "Apply and save to view" / "Apply and save to system view" (when allowed), "Cancel", and **Apply** (primary).
- While a column sort is active, dragging rows inside a group is refused with the toast "Clear the column sort to reorder rows inside a group."

## 8. Drag and drop (pointer events; mouse and pen only, because touch is reserved for scrolling)

- Common behaviour:
  - A drag starts after 6px of movement.
  - A **ghost label** follows the cursor at (+12, +8): a surface card with a blue border, a 3px tint ring, a deep shadow and −1.2° rotation. It reads `"<item name>  →  <what the drop will do>"`.
  - The page auto-scrolls 14px per move when the pointer is within 50px of the top or bottom edge.
  - The source row or group fades to opacity 0.35. Text selection is disabled and the cursor is `grabbing`.

### 8.1 Rows (only when grouped by board groups)

- Drop targets and their indicators:
  - Above or below a row: a 2px line in the group colour (`over-top` / `over-bot`). The ghost reads “Place next to “X”, above/below”.
  - On a group header or an empty group: a 2px dashed outline of the group in its colour plus a tint (`dropgrp`). The ghost reads "Move to this group".
- **Sub-items** (when the table has the self-lookup `tpg_primarylead`):
  - Pointer more than 90px right of the name start: "Make sub-item of “X”" (purple highlight `over-sub`).
  - Other labels: “First sub-item of “X””, “Sub-item above/below “X””, "Place below its parent", "Move out: place next to the parent".
  - A row that has sub-items cannot become a sub-item.
- On drop, `tpg_group` and `tpg_boardorder` (10, 20…) are rewritten for the target group, and for the source group when it changes. The view updates optimistically.
- Moving is also available from the row ⋯ menu ("Move to ▸" with group colour dots) and the bulk bar.

### 8.2 Groups

Drag the ⠿ handle. The insertion point shows as `gover-top` / `gover-bot`, and the ghost uses the group colour. For board groups this rewrites `tpg_sortorder`. For virtual groups the order is saved per user.

### 8.3 Columns

See section 6. The same works inside related subgrids, and the rows of related subgrids can also be reordered.

## 9. Rows: selection, row menu, sub-items, related tables, activities

- **Row structure**: ⋯ menu in the left margin (outside the table, 26px), then the colour bar, then a checkbox (squircle style), then the cells. Body cells are **38px tall** (row pitch about 40px, measured at runtime), with 1px rules on the bottom and right.
- **Hover**: a whole-row wash `color-mix(ink 6.5%, surface)`.
- **Selection** has no fill. A selected row gets a **"lit" amber outline** (`<fr-lit>` layers: bloom, mid, base, heart, flare, hot). A **Spotlight** effect lets a warm "flame" hot spot ease after the cursor along the lit outlines (easing 0.24 per frame; disabled for reduced motion). Dark mode uses an indigo glow instead of amber.
- **Selection rules**:
  - Group checkbox selects or clears the group.
  - Selection is capped at **500** with the toast "Selection is limited to 500 rows."
  - Selection syncs with the host dataset.
- **Floating selection bar** (`.tpgb-selbar`):
  - Fixed and centred under the grid (bottom 14px or more), in a glass pill with radius 16 and a 2px glowing gradient border that brightens near the cursor.
  - Count chip: a 36px outlined amber square with the number, then the word "selected".
  - Actions (icon over a 11px label, 58×48 each):
    - Open (only when 1 row is selected)
    - Copy link / Copy links
    - JSON
    - Export
    - Move to ▸ (needs write privilege)
    - Delete (red, needs delete privilege)
  - Then a divider and ✕ "Clear selection".
  - The labels hide on narrow screens.
  - Bulk move confirms above 25 rows. Bulk delete confirms, warns about rows hidden by filters, and above 25 rows asks the user to type the number.
  - Bulk actions run sequentially with a progress toast ("Deleted 3 of 40…") and stop after 3 consecutive failures. Rows that failed stay selected.
- **Row ⋯ menu**:
  - "Open", "Open in new tab", "Copy link", "Copy record ID"
  - "Add sub-item" or "Move out of sub-items"
  - "Rename"
  - "Move to ▸" (groups with colour dots, plus "No group")
  - "Delete" (red; confirms "Delete this item? This cannot be undone.")
- **Expandable row panel** (chevron on the name, a monday-style subitems area):
  - A strip row offers:
    - A source select: "Related leads" (sub-items of the same table) or any 1:N related `tpg_*` table
    - A view select for that table
    - "☆ Set as my default"
    - "▾ Hide list" / "▸ Show list"
    - "＋ New sub-item" / "＋ New <record>"
    - ⚙ (admin: the "Subgrid options for this table" dialog, which enables, renames, orders and sets the default source)
  - Sub-items render as indented rows ("↳", half-opacity bar) under their own mini header (`subhead`). That header has its own sort and filter menu: Sort A to Z / Z to A (or newer/older), Filter…, Clear sort, Clear filter, Rename header….
  - Related-table rows render in a nested card table (`.rtable`). It has its own checkboxes, ⋯ row menu (Open, Delete), editable cells, choice pills, resizable and reorderable columns, and "Save subgrid column widths to the view".
  - Empty states:
    - "No related leads yet. Drag a lead onto this row (pointer to the right) or use ⋯ then Add sub-item."
    - "No sub-items match the filter"
    - "No <records> in this view yet. Use ＋ New above to add one."
    - "Loading <Table>…"
- **Activities timeline** (a modal of about 70%×85%, or popped out into its own window):
  - Header: pulse tile, "Activities", "<Table> · <Record>", a scope segment ("This record and related" / own record, with counts), "Search activities", a sort select (Newest first / Oldest first / Due date), "+ New" (menu of activity forms plus Note), Pop out, Filters toggle, and Close.
  - Left filter rail with chip filters and counts:
    - Type (Emails / Appointments / Phone calls / Tasks / Notes / Other)
    - Status (Open, Overdue, Completed, Canceled)
    - Email direction (Received, Sent)
    - When (Overdue, Last 7 / 30 / 90 days, Custom)
    - People
    - "Clear all"
  - Feed of cards grouped by day headers (Today / Yesterday / Tomorrow / date, or "No due date" when sorted by due date).
  - Each card has a verb ("sent an email", "set an appointment", "logged a phone call", "created a task", "added a note / file") and status badges (Draft, Pending send, Failed, Received, Overdue, Completed, Canceled).
  - Email bodies are sanitised, and remote pictures are blocked behind a "Show pictures" button. Long text has "See more" / "See less" and "Read the email".
  - A note composer: "Note title", "Note text", "Save note".
  - States: skeleton cards while loading, "No activities yet", "Nothing matches these filters", "The activities could not be read" plus "Try again", and a footer "Showing N of M" or "N activities".

## 10. Colour customisation

### 10.1 Option names and colours dialog

- Opened from the column menu or the choice popover. It shows the list of values on the left and an always-open picker on the right.
- Scope: "Just for me" (saved to the user's settings) or "For everyone" (customizers only).
  - "For everyone" rewrites the option set's labels and colours in Dataverse and publishes. It confirms first, warning about Sandbox and Production.
- Each value has a "Light mode" / "Dark mode" colour. The status line reads one of: "The option set's color.", "Changed from the option set's color.", "Your own dark-mode color.", or "No dark-mode color set: the light color is used, softened."
- Admins can edit names inline. The error "A name is empty: every value needs one." blocks saving.

### 10.2 Colour picker (shared by groups, formats, badges and options)

- A swatch grid ("wheel"):
  - A reset swatch ("Default color").
  - 10 hue families (Red 0, Orange 22, Amber 42, Yellow 58, Green 130, Teal 170, Blue 215, Indigo 245, Purple 280, Pink 330). Each row has 12 lightness steps (95→11%) at 82% saturation (70% at the extremes).
  - 3 neutral rows of 12: Greys, Warm neutrals, Cool neutrals.
  - 11px rounded squares.
- Sliders: "Hue", "Saturation", "Darkness" ("Left is black, right is white"), a hex input, and a native "full color picker".
- The Light/Dark mode switch **previews the whole grid** in the other mode while editing.
- Group colour scope: "Use everyone's color" / "Save this color for everyone" (admin), with toasts "Colors saved for you." and "Group color saved for everyone."

### 10.3 Scenes (backgrounds)

- Light: **Daylight** (pearl and lilac, default), **Linen** (warm cream), **Coastal** (blue-grey).
- Dark: **Night** (near black with an ember glow, default), **Midnight Blue**, **Graphite**.
- Each scene is a mesh of radial gradients, fixed behind the sticky strip and group titles. Cells become a 58% surface veil so the mesh shows through.

## 11. Loading, virtualization, empty and error states

- Host paging: page size **250** when grouped, 150 ungrouped, 80 on touch devices. Infinite scroll calls the next page when near the end.
- **Group-by-group loading** (`core/loader.ts`), used when the view has more rows than are loaded and the grouping is server-countable:
  1. One aggregate FetchXML query counts every group, so true counts show at once. Meanwhile the body shows a **skeleton of 6 pulsing bars** (46px, radius 10) instead of a half-grouped list.
  2. Rows are fetched group by group in display order. Groups on screen jump the queue. Collapsed groups wait until opened.
  3. Large groups (more than 500 rows) load in pages of 500, several at a time, and are shown in order.
  4. Small neighbouring groups share one request (up to 500 rows, 50 values, 2400 characters).
  5. There are at most 3 requests in flight.
  6. Space for unloaded rows is reserved as a spacer, so the scrollbar is right. The count reads "· M loaded" while filling.
  7. If the server count disagrees with the dataset (a filter it can't see), or there are too many records, it falls back to grouping the loaded rows.
- **Row virtualization** above 300 rows in total: only rows near the viewport (roughly 60 at first per group) exist in the DOM, with spacer rows above and below. Row heights are measured.
- **Group windowing**: more than 60 groups means only the groups near the screen are drawn, with spacers elsewhere. More than 1000 groups start collapsed.
- **Scroll anchoring**: redraws keep the row the user is looking at in place. Redraws are deferred while the mouse button is down, or while a cell editor or drag is active.
- **Morphing redraw**: only cells whose HTML changed are replaced, so hover state survives background updates.
- Optimistic overlays: a just-saved value shows for up to 20s (or 2 minutes for text) until Dataverse returns it. Pending new rows show for up to 30s.
- Empty and error states:
  - "Loading…" (initial)
  - The no-Group-column message (section 1) and the no-groups message (section 4.2)
  - Toasts: top centre, dark glass, 3px amber left bar, 4 seconds. Examples: "Could not read table metadata: …", "Filter failed: …", "Sub-items unavailable: …", "Could not load some rows: …", "Your grid settings are only saved in this browser: your security role cannot save them. Ask an admin."
- Metadata is cached in localStorage for 7 days, so the grid draws at once and refreshes behind.
- Counts for activities, related rows, user photos and link URLs load lazily, only for rows on screen, in batches of 40, after a 250ms scroll pause.

## 12. Keyboard

- **Inline text/number editor**: Enter saves, Esc cancels and restores, blur saves. Opening another editor commits the current one first.
- **Menus**: ↑/↓ move a highlight (`.kb`), Enter activates, → opens a submenu, ← closes it, Esc closes the submenu and then the menu. Typing a letter jumps to the next item starting with it. A second click on the same anchor closes the menu.
- **Popovers and lists**: ↑/↓/Enter over options, Esc closes, the search box gets focus.
- **Dialogs**: Enter submits (except in selects), Esc cancels, a click on the backdrop cancels.
- Group name: Enter commits. Add row: Enter adds.
- **Not present**: arrow-key cell navigation, Tab between cells, copy and paste of cells, undo/redo, row keyboard shortcuts. A rebuild may want to add these.

## 13. Persisted per-user settings (localStorage, synced to Dataverse)

Column widths and order per view (`tpgb:w:` / `tpgb:o:`), collapsed columns (`tpgb:cc:`), header renames (`tpgb:l:`), formats (`tpgb:f:`), group-by choice (`tpgb:g:`), virtual group order and direction (`tpgb:go:` / `tpgb:gd:`), group and option colour overrides, Activities column hidden (`tpgb:ah:`), default subgrid source and view (`tpgb:s:` / `tpgb:rv:`), and scene per mode (`pf-scene-light/dark`). Collapsed state is per group (the board group record has a default `tpg_collapsed`).

"Save view" writes columns, order, widths, sort and column filters into the Dataverse view itself (system or personal), and republishes the app so other people see it. Until the host catches up, the saved layout is laid over the old view (dropped after one hour).

## 14. Visual design tokens (Friday 2.0 "Lit Glass")

The design principles come from comments in the CSS:

- "Glass is the material" for the toolbar, header, menus and dialogs.
- Rows stay flat and opaque, so scrolling stays cheap.
- **Blue acts**: buttons, links, focus and drop lines.
- **Amber lights**: selected rows, the sorted column, and switched-on toggles.
- Badge and group colours are data and are never restyled.

Token values:

- Font: "Segoe UI", system-ui. Cell text 15px. Header 13.5px/600. Group title 19px/600. Menu section headers 11px/700, uppercase, 0.07em tracking. Numbers use tabular figures.
- Radii: controls 7px, buttons 10px, cards 12px, hero (selection bar) 16px. Choice pills and the group header corner are 8px.
- Spacing scale: 4/8/12/16/20/24.
- Motion: `--pf-warm: 180ms cubic-bezier(.2,.7,.2,1)`. All motion and blur are disabled for `prefers-reduced-motion`, `prefers-reduced-transparency` and coarse pointers. There is a forced-colors mode.
- Light colours:
  - Canvas #f3f2f0 with a mesh gradient; surface #fdfcfa
  - Ink #1f1b16, ink-2 #4a443a, mute #6a6254
  - Lines rgba(80,64,36,.13); strong lines rgba(90,70,35,.30)
  - Rules: `color-mix(ink 16%, surface)`
  - Action #1160b7, action text #255cd9, action tint rgba(37,92,217,.10)
  - Amber light #ecc37c to #f4b552
  - Good #0b7a43, warn #8c5e00, serious #b5481a, critical #c8283f
- Dark colours: canvas #0a0a0c, surface #1a1a1e, ink #f8f1e6, mute #d2c4ae, action #2f7fd6, action text #b0d0ff. The selection glow is indigo (rgb 84,74,240).
- Sizes: group title band 40px, column header 36px, body row 38px, add-row input 30px, toolbar tiles 38px, search input 34px, avatar 24px.
- Groups have 28px between them. The table starts 26px left of the group edge, because the row menu sits in the margin.
- Hover affordances: the row wash, the edit-cell inset ring, the ✎ slide-in, the pill scale to 1.05, and the ⋯ / ⠿ appearing on group hover.
- Icons: a single 24px stroke icon set (2px stroke, round caps), drawn as CSS masks so they take `currentColor`. Names: search, group, list, moon, sun, bookmark, braces, download, open, pencil, trash, plus, filter, arrowUp/Down/Right, x, eyeOff, collapse, expand, palette, link, reset, columns, cornerDownRight, check, calendar, swap, users, chevDown/Right, dots, grip, folder, markdown, copy, mail, phone, task, note, clip, pulse, clock, image, sort, popout.
  - Menu items get icons automatically from their label (for example "Delete…" gets trash, "Sort A to Z" gets arrowUp, "Copy link" gets link). Items without a match keep an empty slot, so labels align.
- Menus: a glass pane, 34px items with radius 7, hover and keyboard highlight in action tint, danger items in red, uppercase section headers, `hr` separators, submenus that open on hover to the right (or left when there is no room).
- Tooltip: dark #1a1a1e with cream text, radius 7.

## 15. Visible UI strings (condensed)

- **Toolbar**: Search · Group / Grouped by … · Advanced sort · Save view · Light (click again for scenes) · Dark (click again for scenes) · Copy JSON · Export Markdown · Total N · Loaded N · Selected N · Clear selection · Clear all
- **Group**: N items / No items · · M loaded · No group · All items · + Add item · Add · Drag to reorder group · Select all in this group (up to 500). Click again to clear.
- **Group menu**: Add group · Rename group · Expand group / Collapse group · Expand all groups · Collapse all groups · Add item · Colour · Group color · Order · Move group up · Move group down · Delete group · Show only this group / Show all groups · Reverse group order (now ascending/descending)
- **Group-by menu**: No grouping · Board groups · Due status · Group by column
- **Row**: Row options · Open record · Edit name · Open this record · Change · Click to choose · Clear date · Expand or collapse sub-items · Show sub-items · Open · Open in new tab · Copy link · Copy record ID · Add sub-item · Move out of sub-items · Rename · Move to · Delete
- **Column menu**: Sort · Sort A to Z · Sort Z to A · Sort newer to older · Sort older to newer · Advanced sort… · Clear sort · Filter and format · Link icon… · Due this week/month/quarter/year · Due in a date range… · Filter by due status… · Filter… · Edit option names and colors… / Edit option colors… · Bold · Text color · Reset text format · Date role: Due / Complete / Clear · Clear filter on this column · Clear all filters · Column · Rename header… · Copy logical name · Collapse column · Hide column · Group by · View · Show Activities column · Update system view (columns, sort, filters) · Update this view (columns, sort, filters) · Save as my own view… · Reset columns to the saved view layout
- **Filters**: Show rows where … · Show rows where it is one of: · contains · begins with · ends with · equals · does not contain · is empty · is not empty · is this week/month/quarter/year · is in a date range… · is on · is before · is after · is on or before · is on or after · From · To · Custom range · Apply · Cancel · Only group · Due status
- **Sort dialog**: Advanced sort · Sort by · Then by · A to Z / Z to A · Low to high / High to low · Oldest first / Newest first · Move up · Move down · Remove this level · + Add level · Clear sort · Apply and save to view / to system view · Apply
- **Due**: No Due Date · Due Later · Due Soon · Deadline Approaching · Due Today · Past Due · Went Cold · Completed On Time · Completed Late · Due in N day(s) · N day(s) past due · Completed on time · Completed N day(s) late · Went cold: N days past due · Due date badge settings for this table · Due date column · Completed / submitted column · Yellow when due within · Orange when due within · Red outline when due within · Blue (went cold) after · Badge colors · Default colors · Save
- **Selection bar**: N selected · Open · Copy link(s) · JSON · Export · Move to · Delete · Clear selection
- **Editors**: Search · Search options · Clear · Edit names and colours · No options match · Email address / Phone number / Link address · Write email · Call · Open link · Copy · Copied · Save · Type a date · Previous month · Next month · Month · Year · Time · Hour · Minutes · AM · PM · Today · My time zone · Your Dynamics time zone · Change · Searching… · Recent · Results · New · Show disabled users · Search names, roles or teams · Suggested · People · Teams · You · Disabled · Modern · Legacy
- **Subgrids**: Related leads · ☆ Set as my default · ▾ Hide list / ▸ Show list · ＋ New sub-item · ＋ New <record> · Subgrid options for this table · default · Save subgrid column widths to the view · Loading <Table>…
- **Activities and timeline**: Activities · This record and related · Search activities · Newest first · Oldest first · Due date · New · Pop out · Filters · Close · Type · Status · Open · Overdue · Completed · Canceled · Email direction · Received · Sent · When · Last 7/30/90 days · Custom · People · Show pictures · See more · See less · Read the email · Note title · Note text · Save note · No activities yet · Nothing matches these filters · The activities could not be read · Try again · Showing N of M · N activities
- **Colour picker**: Default color · Hue · Saturation · Darkness · Left is black, right is white · Hex color · Full color picker · Light mode · Dark mode · Just for me · For everyone · Use everyone's color · Save this color for everyone · Reset
- **Scenes**: Light scenes / Dark scenes (showing now) · Daylight · Linen · Coastal · Night · Midnight Blue · Graphite
- **Confirmations**: Delete this item? This cannot be undone. · Delete group “X”? Its N item(s) stay and move to “No group”. · Delete N rows? This cannot be undone. · Type N to delete N rows · Move N rows to “X”?

## 16. Gaps versus monday.com (decide whether the rebuild adds these)

- No group summary or footer row: no status distribution bar, no number sums or averages, no date range rollup.
- No timeline or Gantt column, no progress or battery column, no tags, rating or files column types.
- No add-column "+" in the header, and no column type picker (columns come from the host view).
- No keyboard cell navigation, no clipboard paste into cells, no undo.
- No item detail side panel. Opening a row goes to the full record form. The activity timeline is the closest thing to "Updates".
- The person filter, view tabs and kanban/other views are absent. Search and column filters cover filtering.

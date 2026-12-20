# Release: data features + polish (DataTable, DataList, DataBoard)

Base: /tmp/claude-0/s/792485659336/scratchpad/snap3/project (the live content: the Features step, already published as snap3).
Source: /tmp/claude-0/s/792485659336/scratchpad/final/project.
Upload exactly these files (paths relative to the project root). Nothing is removed, and no preview changes.

- components/bundle.js
- components/bundle.css
- components/DataTable/README.md
- components/Tooltip/README.md

## Already live in snap3 (the Features step)
- Infinite scroll for DataTable, DataList and DataBoard lanes (`infinite`, `loadPage({ group, groupBy, groupName, page, pageSize, cursor })`, with sentinel, busy, end and error rows).
- Pinned columns, and the first column narrowing as the grid scrolls sideways.
- A move menu (Move to top / up / down / bottom / Move to group) from the drag handle and from the row and group "…" menus, plus drag-to-reorder.
- Due-date columns paired with a Complete date column.
- A full email view (Reply / Reply all / Forward) and Comments activity.
- The selection bar is a real toolbar.

## New in this release (polish)
1. **Rendering performance and flicker (whole app).**
   - The glass engine now draws on demand. It used to redraw the full-stage WebGL pass every frame, even on a still page, and on every page with a preview. That kept the GPU and compositor busy and starved the host page.
   - The engine now skips frames whose inputs are unchanged. It stops its frame loop about 0.5s after the last change, and wakes on input, scrolling, transitions, DOM or class changes and resizes inside the stage.
   - The DataTable / DataBoard spring loop runs only while something moves. Before, it ran forever and rewrote `data-lit-*` attributes 60 times a second.
   - Header cells and board cards no longer use one `backdrop-filter` each (86 blur layers became 6 in the DataTable, and 22 became 2 in the board; the dragged card keeps its blur). Rows sliding under the stuck header row are clipped at its edge instead.
   - Windowed rows redraw only near the window's edge (24 rows of slack), not on every row scrolled.
   - Measured on four previews open together: host-page frame time went from p50 324ms to 16.7ms, and idle CPU from 110% to 0.1%.
2. **Horizontal scroll left edge.** No scrolled cell content shows left of, under or beside the frozen columns, at any width, in any group, or after any number of loaded pages. The column sliding under the pinned edge is clipped exactly at that edge, and columns wholly under the pins stop painting. This no longer depends on the compositor's paint order for sticky cells, which was the cause of the reported strip with a date column left of the checkboxes. The one-pixel sliver at the rounded bottom-left corner is gone too.
3. **First column shrink at every width.** The name column stays pinned and narrows toward 100px below 560px too (452 / 360px cards, phones, side panels). Before, it unpinned there. Only the bottom-sheet editors stay tied to 560px.
4. **Group headers never move.**
   - Collapsed and expanded headers share one layout: the same height, padding, arrow, name and count line. Before, a collapsed group became a two-line card with a different margin.
   - The header's on-screen place is kept across the re-render.
   - Collapsing a group whose header is stuck at the top keeps it at the top, with the next group directly below.
   - Rows fade in beneath the header (160ms; none with reduced motion).
   - This works by chevron, header menu and keyboard, after infinite-scroll loads, and in DataList grouping.
5. **Sub-items.**
   - No arrow before a sub-item's title. Its checkbox sits in the name cell, indented and aligned under the parent's title. "+ Add sub-item" lines up with the sub-item titles.
   - Selecting a parent selects its sub-items, including collapsed or not-rendered ones. A partly selected parent is mixed (indeterminate).
   - Group select-all includes every sub-item and also selects rows that load later while it is on.
   - Counts and bulk actions include sub-items.
6. **Tooltips vs menus.**
   - While any menu, submenu, picker, select list or DataTable popover is open, no tooltip shows: toolbar tips, `LitGlass.tooltip`, and native `title` tips (these are parked).
   - Opening a menu hides a visible tip at once and cancels pending ones.
   - After a menu closes, a tip needs a fresh hover.
   - Menus stack above tips (`.lg-menu` / `.lg-nav-panel` z 6 > `.lg-tooltip` z 5; `.lg-dt-pop` 25 > `.lg-dt-tip` 24).
   - New API: `LitGlass.menuState(el, on)` and `LitGlass.menuOpen()`.
7. **Copy JSON.**
   - The selection bar has a split **Copy JSON** button: one tap copies the visible columns, and the chevron offers visible columns or all fields.
   - It copies the selected rows, sub-items included, in display order, as a pretty-printed array.
   - Keys are column ids. Values are raw: ISO dates, lookups as `{ id, name }`, options as `{ label, value }`.
   - It copies with `navigator.clipboard`, falling back to a textarea, and confirms with the toast "Copied N projects as JSON".
   - API: `copySelectionJSON({ fields })`, `selectionJSON({ fields })`. The `copyJSON: false` option hides the button.

## Checks
- `bundle.js` / `bundle.css` contain no `</script` or `<!--`, `bundle.js` parses, and the CSS braces balance.
- Test results:
  - `dt_quick`: 63/63.
  - Features-step pinned + shrink: 22/22.
  - New targeted tests: expand 84/84, sub-items 30/30, tooltip vs menu 48/48, Copy JSON 35/35, shrink widths 70/72 (the two misses: the DataList at 1280px has nothing to scroll), horizontal-scroll strip 144/144 + 32/32 + rapid wheel 24/24.
- Contrast audit, DataTable light / dark: min 4.89 / 4.65, identical to snap3.
- Crisp: DataTable, DataBoard and DataList are crisp.
- Tap test: unchanged from snap3. The name ✎ opens an inline editor that the tap signature doesn't detect.

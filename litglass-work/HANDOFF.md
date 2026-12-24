# Litquid Glass handoff (2026-12-24)

## Read first: the owner is disappointed, everything looks flat
After the latest builds (artifact 1798087582-aaa3, commit 9ee4088) the owner says everything looks much flatter. Restore depth before anything else. Not diagnosed; likely suspects, all recent:
- Glow cut to 62% (the block at the end of `patch.py` that rewrites `tokens.css`). The owner likes the glow and had only said it "could maybe be more subtle". Undo this first: publish the previous `tokens.css` (the original, without that block).
- `shape.css` forces dropdowns, pickers and menus to a 98% solid fill with `!important`, which hides their glass.
- Form sections are flat grey fills (`form.css`), not glass.
- `is-calm` stages lower the lighting on the graph and chart previews.
Compare against artifact version 1798016896-c110 or earlier, side by side in dark theme, and show the owner before and after.
Build version is now 1798087582-aaa3 (supersedes the one listed below).

## Then: consistency pass
In dark theme, compare every component with the core glass controls (container, corners, opacity, lighting), list the differences, then fix them in one pass.

Seen in the owner's screenshot of the Projects data table and Graph explorer:
- Graph explorer "Find a node" box is a flat pale grey slab; the Projects search is a dark outlined pill.
- Mixed control styles: Force/Radial and Circle/Icon are flat grey, the Overview dropdown is a purple outline, filter chips are solid colour, table toolbar icons have no container.
- The settings (gear/sliders) button overlaps the "..." button at the top right of the Projects table.
- The table has a bright white bottom edge and pale scrollbars.

- On mobile the galaxy (dark) background gradient seems to shine through the components, and they look different from desktop. Surfaces should stay readable and match desktop. Check at phone width in the dark theme, and confirm on a real phone, not only emulation.

Causes are not yet diagnosed.

Done since (2026-12-26 build): whiteboard settings ribbon is hidden until something is selected and the page scrolls so the drawing stays put; no tap flash, sticky hover or focus ring after touch; glow about a third softer (owner likes the glow); scrollbars dimmed.
Still open from a later screenshot: a square-cornered "Sample data" badge above the Equipment table, and the owner says that panel looks very different from others (warm orange rim against purple elsewhere).
Owner also says the whiteboard needs a lot more revision; ask what.

## Where things are
- Repo bretttallada/claude, branch `claude/lucid-franklin-uphehi`, sources in `litglass-work/whiteboard/`.
- Artifact "Litquid Glass": https://claude.ai/artifact/BKJpte9pPiSPgjGaPxU7qD (private). Version at handoff: 1798065067-70e8. Say "updated", not "published".
- Last code commit: 0b146ac. No pull request; none unless asked.

## Build warning
`patch.py` rebuilds a local copy of the artifact (`wb/`) from that copy's own git baseline (`HEAD~6`). The baseline lived in a temporary folder and is not committed. Do not run `patch.py` against a fresh download: it appends to the bundle and would add everything twice. Download the current `components/bundle.js` and `bundle.css` and edit them, keeping the matching source file in step. Raise the `?v=` stamp in `index.html`, run `node --check`, publish only changed files.

## Rules
- Squircle corners (`corner-shape`) that follow the Shape setting.
- Dropdowns and pickers solid enough to read (`--lg-pop-opacity`, on the settings page).
- Opacity settings affect fill only, never text or outlines.
- No coloured glow or drop shadow outside the glass. Text never blurs or scales.
- Use the system's own controls (`data-lit`, `lg-btn`, `LG.segmented`, `LG.select`, pickers), not look-alikes.
- Look-and-feel settings live on the settings page, with a developer flag for user visibility.
- Sample data is made up. Never call Dataverse.

## State
- Recently done: glass forms, activity templates, Adaptive Card view, AI review, settings entries for boards and charts.
- Tested only in emulated Chromium here; not on a real iPad, phone, Safari or in Teams.
- A stage paints at most 16 glass shapes, so busy forms may have some unpainted.

## Later
- Chat connector (planned only): show a form or card, receive the submission, write nothing until approved; check what each chat app can display; hosting is the owner's decision.

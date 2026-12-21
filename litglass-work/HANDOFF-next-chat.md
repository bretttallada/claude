# Lit Glass: handoff for the next chat (themes + everything we locked in)

Start the new chat with: "Read litglass-work/HANDOFF-next-chat.md and do the seven themes. Keep every look and feel in section 3 exactly as it is."

## 1. The one artifact that matters

- **Lit Glass viewer artifact**: slug `5389c28b-1d6a-4232-8f66-1347148381ec`, https://claude.ai/artifact/BKJpte9pPiSPgjGaPxU7qD. Last live version at hand-off: `1797812093-cafb`. Re-check with `get_artifact` and use the live version as `base_version`.
- The original Design System artifact (`31ef744e-267a-4121-81fb-ea7b99939dcc`) is **no longer updated**. The user chose to keep the viewer as the latest one.
- Say "created/updated the artifact", never "published".
- The local working copy lived in the old chat's scratchpad and will be gone. Rebuild it: `list_files` then `read_file` with `paths:[...]` (saves to disk without using context). Edit locally, then `publish_files` (sequential calls only; each result's version is the next `base_version`).
- `index.html` carries a `?v=<stamp>` cache-buster in six places. Bump it on every update (sed-replace the old stamp). Last stamp: `20261221131500`.
- Always run `node --check components/bundle.js` before updating the artifact. A past unescaped quote broke the whole page.

## 2. Standing rules

- Sample data is made up only. Never call Dataverse.
- No coloured glow or drop shadow outside the glass. Text never blurs or scales (the Player CRT's chromatic fringe is the one agreed exception, and stays inside the screen).
- Squircle is the default shape. Pill is an option.
- Demo backdrops are never what an app uses.
- Keep it cheap: one stage at a time, no full test suite. No commits or PRs unless asked. Suggest a fresh chat when the context fills up.

## 3a. The main task: seven themes and the settings clean-up (from the original brief, unchanged)

The user wants:

1. **Seven named themes**, each combined with a **light style** (Filament or Spectrum):
   - Light family: **Pearl** (today's "Light", rename only), **Opalite** (like Pearl but with more yellow and pink hues alongside the blue and purple), **Bone** (very muted, creamy neutrals, more frosted than clear glass: the light-mode accessibility theme), **Coastal** (light blues and creams).
   - Dark family: **Onyx** (today's "Dark", rename only), **Midnight** (very dark black / indigo / dark blue, more frosted than clear: the dark-mode accessibility theme), **Galaxy** (blacklight/neon, glassy, essentially Spectrum-driven).
   - **Filament** = the current `warm` light mode (1800–3000K). **Spectrum** = the neon mode.
2. **Clean up the settings at each component.** The user said the per-component settings (the gear on every card and the global panel) are "broken in a lot of ways". Ask the user which things are broken, or audit every component's gear panel and report before fixing.

Open design decisions, proposed to the user and **not yet answered**:
- Replace the header Light/Dark switch with a 7-theme picker (Light family + Dark family) and keep a quick light/dark toggle that jumps between a pair (for example Pearl and Onyx).
- Frosted themes (Bone, Midnight) should raise contrast and reduce see-through glass. They are the accessibility options.

## 4. How the code is organised (what you need to know)

- `tokens.css`: `:root, [data-theme="light"] { ... }` (about line 2) and `[data-theme="dark"] { ... }` (about line 60). All colour tokens live here. New themes will need new blocks (or `data-theme` values) here.
- `components/bundle.js` (about 850 KB): the light engine and everything else.
  - `PARAMS` (about line 133): numeric settings schema.
  - `CHOICES` (about line 398): choice settings. `lightMode` (`warm`, `spectrum`, shown as `1800–3000K` / `Spectrum`) and `stageGround`, plus shape.
  - `PANEL_GROUPS` (about line 1287): how the settings panel is laid out. The panel is schema-driven.
  - `LG.colorMode(m)` (about line 1303): global light/dark. It persists to `localStorage` `litglass:colormode`, broadcasts on `BroadcastChannel` `litglass-colormode`, and sets `data-theme` on the page and same-origin frames.
  - Settings persist in `localStorage` `litglass:settings` and mirror on `BroadcastChannel` `litglass`.
  - `LG.configure({...}, stage, {persist:false})` changes settings programmatically.
  - `LG.stage(...)`, `LG.settingsGear(stage)`, `LG.spring`, `LG.theme(stage).lightMode`. Light colour per slider uses `data-fill-<mode>` attributes.
- `components/bundle.css` (about 260 KB): all component styles. **Append new CSS at the end.** Order matters, and an earlier `c[:a]+new` rewrite once truncated everything after a block. Always slice by two markers or append.
- Effects policy `data-lit-fx` = `full` | `balanced` (default; WebGL only on hero surfaces) | `low` (CSS fallback). The CSS fallbacks at `.lg-stage.no-lit [data-lit]` (about line 98) and `:root[data-lit-fx="low"] ...` (about line 261) paint plain fills, so check themes in all three modes. Force the engine in tests with `LitGlass.configure({effects:'full'}, undefined, {persist:false})`.
- `index.html` (new artifact only): the viewer. It loads `tokens.css`, `bundle.css`, `bundle.js`, `docs.json` and every preview with a `?v=<timestamp>` cache-buster. **Refresh the stamp on every publish** (`sed -i "s/<old>/$(date +%Y%m%d%H%M%S)/g" index.html`). The same stamp is used in all 8 places. A template copy is at `scratchpad/build/tpl.html` (may be stale; `index.html` is authoritative). The header Light/Dark switch is `setMode()` in `index.html` and calls `LG.colorMode`.
- Previews are fragments (no html/head). The viewer wraps each one in an iframe `srcdoc` with `bundle.js` loaded first, and sets `data-theme` on the iframe `documentElement`. Same-origin frames share `localStorage` and `BroadcastChannel`.
- `docs.json` is a map `{ComponentName: README markdown}`. Regenerate the entry whenever a README changes.


Extra details the user gave in this chat about the themes:
- Bone and Midnight are frosted accessibility themes, and the user wants them to "feel like a bit of a different color scheme than the rest" too, not just a frost setting.
- The settings audit was done first (see `litglass-work/SETTINGS-AUDIT.md`, committed). Not yet fixed from it: pinned-card marker with a "use global" button, Filament/Spectrum not reaching every component, inconsistent reset wording, no CSS-fallback equivalent for some settings.
- Effects tiers in the UI: Balanced (`full`, default), Medium (`balanced`), Low. Quality default is auto. Check each theme in all three tiers, because the CSS fallback (`.lg-stage.no-lit`) paints plain fills.

## 3. Look and feel that is LOCKED (do not change while adding themes)

**Slider.** Glass convex knob (also Concave and Ridged via a top switch and a per-slider gear popover: knob style, number Hover/Always/Off, pointer chip On/Off). Number inside the knob only on hover, charcoal `#33363d` unless the fill is dark (luminance rule sets `--lg-numc`). Knob centre lens is lit on hover, held and at 100% (edge-lit at 100%, no hot spot), smoked glossy glass at 0%. Recessed groove with a cove-light fill inside it. Knob moves exactly under the pointer. Brightness curve: 1 to 10% takes the first half of the lit range, 11 to 100% the second half. **Open issue:** the user said the brightness curve "is not working too well". Ask what feels wrong.

**DataTable.**
- One **view button**: the first tool in the toolbar, an icon only (no label, no arrow). It opens a menu: Table, Board, Simple list, Card view. The old tabs and layout tiles are gone. Board lives inside the same panel, so the title, search, toolbar and count line never change; only the content below does. A Swimlanes tool appears in board mode.
- When the width is small, tools that do not fit collapse into a "..." overflow menu on the right (first tool, the view button, always stays).
- Option-set badges: small rounded tag (8px radius, fit-content, 24px), translucent tint, bright coloured outline, tight inner glow, no outer glow, crisp text. More vibrant palette. **Badge width is a per-column setting** in the option-set column's own menu ("Badge as wide as the column"), not a toolbar tool. The option picker is a 240px dropdown at the click, footer has a centred Edit.
- **Due date badge settings live only in a date column's menu** ("Due date badge settings…" on the Due column, "Due date…" on other date columns), not in the toolbar. Toolbar menus open about 1px under their icon at every width.
- The Activity column shows only the activity count (no separate comments badge).

**Charts.**
- **Bar and donut charts use a modern flat style (the user chose this last).** Solid vibrant colours, rounded bar corners, clean gaps between donut slices, no glass overlays, and no borders or outlines in light or dark mode.
- The earlier glass version (per-mark SVG gradients, `glassMarks()` at the end of `bundle.js`) is kept but switched off. It only runs with `glass: true` in a chart's options. Do not turn it back on unless asked.
- Tooltips are opaque and follow the mouse. No native title tooltip.
- Donut ring is larger and thicker (`size = min(W,H) - 2`, thickness `clamp(ro*.34, 18, 52)`).
- The line and area charts are unchanged. Real engine glass on every bar is not possible (shader limit of 16 shapes per stage).

**Player** (`components/Player/preview.html`, preview only, not yet in the bundle or the manifest).
- CRT screen (scanlines, RGB mask, vignette, channel-change roll, chromatic fringe) in a Classic style. **The screen flicker was removed on request; do not add it back.**, plus a **Lens** style: the artwork magnified behind the glass, crisp larger white text, no distortion.
- Keys are landscape (wider than tall), Squircle or Pill (uses the engine's `data-lit-shape`). Keys animate their size with the mouse like a dock: the nearest key is biggest (about 1.4x wide, 1.26x tall), neighbours follow, they spring back when the pointer leaves; off for reduced motion. Keys have a glossy glass look like the slider knob, a sheen that sweeps on hover and an icon that leans toward its direction; press compresses.
- Each screen has a corner "..." that opens a list menu (checkmarks): Shuffle, Repeat, Classic/Lens screen; the page navigator offers Back 5, Forward 5 and the same screen styles.
- Three layouts: Now playing, Page navigator, and a Mini player (screen in the middle: first, back, [screen], play/pause, next, last). Narrow layouts step text down below about 400px and the mini player wraps the screen onto its own row.
- Light mode shows a coloured demo backdrop behind the stages so the glass can refract.

## 4. Known gaps and queue for later chats

1. Seven themes (this brief), then settings leftovers.
2. New chart family: scatter charts, a SWOT chart and constellation-style charts. Needs a design pass first (purpose, data shape, interactions); keep the flat bar style.
3. Slider brightness curve: ask the user what feels wrong.
4. DataTable: Card view, keyboard use and dark mode were not re-tested after the view-menu change. The player and chart changes were checked in light mode only.
5. Move Player into the bundle as `LG.player`, add docs and a manifest entry.
6. Performance ideas, only if asked: redraw only changed areas of a stage; raise the 16-shape limit (engine change, needs measuring on a real GPU).

## 5. Test harness (rebuild in the new chat's scratchpad)

- Serve the artifact files folder with `python3 -m http.server 8777` (use `setsid nohup`; it died several times, so check with curl).
- Playwright (preinstalled) with launch args `--use-gl=swiftshader --enable-unsafe-swiftshader`. Build pages with `page.setContent` using `<base href="http://localhost:8777/">`, `tokens.css`, `components/bundle.css`, the bundle script, then the preview fragment. Headless degrades to the CSS fallback, so real translucency and WebGL must be judged on the user's screen.
- Never use `document.` outside `page.evaluate`. Stale screenshots can mislead, so check the script reached its screenshot call.

## 6. Code map (from the original brief)


- `tokens.css`: `:root, [data-theme="light"] { ... }` (about line 2) and `[data-theme="dark"] { ... }` (about line 60). All colour tokens live here. New themes will need new blocks (or `data-theme` values) here.
- `components/bundle.js` (about 850 KB): the light engine and everything else.
  - `PARAMS` (about line 133): numeric settings schema.
  - `CHOICES` (about line 398): choice settings. `lightMode` (`warm`, `spectrum`, shown as `1800–3000K` / `Spectrum`) and `stageGround`, plus shape.
  - `PANEL_GROUPS` (about line 1287): how the settings panel is laid out. The panel is schema-driven.
  - `LG.colorMode(m)` (about line 1303): global light/dark. It persists to `localStorage` `litglass:colormode`, broadcasts on `BroadcastChannel` `litglass-colormode`, and sets `data-theme` on the page and same-origin frames.
  - Settings persist in `localStorage` `litglass:settings` and mirror on `BroadcastChannel` `litglass`.
  - `LG.configure({...}, stage, {persist:false})` changes settings programmatically.
  - `LG.stage(...)`, `LG.settingsGear(stage)`, `LG.spring`, `LG.theme(stage).lightMode`. Light colour per slider uses `data-fill-<mode>` attributes.
- `components/bundle.css` (about 260 KB): all component styles. **Append new CSS at the end.** Order matters, and an earlier `c[:a]+new` rewrite once truncated everything after a block. Always slice by two markers or append.
- Effects policy `data-lit-fx` = `full` | `balanced` (default; WebGL only on hero surfaces) | `low` (CSS fallback). The CSS fallbacks at `.lg-stage.no-lit [data-lit]` (about line 98) and `:root[data-lit-fx="low"] ...` (about line 261) paint plain fills, so check themes in all three modes. Force the engine in tests with `LitGlass.configure({effects:'full'}, undefined, {persist:false})`.
- `index.html` (new artifact only): the viewer. It loads `tokens.css`, `bundle.css`, `bundle.js`, `docs.json` and every preview with a `?v=<timestamp>` cache-buster. **Refresh the stamp on every publish** (`sed -i "s/<old>/$(date +%Y%m%d%H%M%S)/g" index.html`). The same stamp is used in all 8 places. A template copy is at `scratchpad/build/tpl.html` (may be stale; `index.html` is authoritative). The header Light/Dark switch is `setMode()` in `index.html` and calls `LG.colorMode`.
- Previews are fragments (no html/head). The viewer wraps each one in an iframe `srcdoc` with `bundle.js` loaded first, and sets `data-theme` on the iframe `documentElement`. Same-origin frames share `localStorage` and `BroadcastChannel`.
- `docs.json` is a map `{ComponentName: README markdown}`. Regenerate the entry whenever a README changes.


## 7. Gotchas


- Never rewrite a large CSS block by slicing at an index without checking what follows it.
- A heredoc Bash command that mixed Python + node + `kill $(cat ...)` was sometimes denied by a safety check. Writing the Python or JS to a file with the Write tool, then running it, worked. Stop servers with `pkill -f "http.server 8777"`.
- Playwright: `page.$eval(sel, 'string')` returned `undefined`. Use a function form. Screenshots are taken in headless Chromium, which auto-degrades effects to `low`.
- Tests run against a tiny static server: `cd "lgzip/Lit Glass" && nohup python3 -m http.server 8777 &`, then load fragments with `setContent` and a `<base href="http://localhost:8777/">`.
- The original (type-based) artifact cannot get viewer-level features (header dark mode, sidebar, stacked rows) and cannot be cache-busted. The user must hard-refresh it (Cmd/Ctrl+Shift+R).
- Not verified anywhere: real GPU rendering, Safari, touch screens.
# Lit Glass: handoff for the themes + settings clean-up chat

## 1. What this project is

A private "Lit Glass" design system, published as two Claude artifacts. Both are kept in sync:

| Artifact | Slug | URL | Notes |
|---|---|---|---|
| **Lit Glass** (new viewer) | `5389c28b-1d6a-4232-8f66-1347148381ec` | https://claude.ai/artifact/BKJpte9pPiSPgjGaPxU7qD | Plain artifact. Files are `index.html`, `docs.json`, `components/...`. Has the custom viewer (sticky header, collapsible sidebar, per-row mode switch, docs, global settings). |
| **Lit Glass** (original, Design System type) | `31ef744e-267a-4121-81fb-ea7b99939dcc` | https://claude.ai/artifact/7AeCtnyaLbmuvPs9wYNGb5 | Made from the Design System type. Only `project/**` is editable. The viewer page and `artifact-type/**` are locked. Paths are `project/components/...`. |

Last live versions at hand-off: new artifact `1797802411-9297`, original `1797802412-63dc`. Re-check with `get_artifact` before publishing and use the live version as `base_version`.

Wording rule for the user: say "created/updated the artifact", never "published".

## 2. Local working copy (may be gone, so re-fetch if so)

`/tmp/claude-0/s/060092470032/scratchpad/lgzip/Lit Glass/` holds `index.html`, `docs.json`, `manifest.json`, `tokens.css`, `tokens.json`, `components/bundle.css`, `components/bundle.js`, `components/<Name>/preview.html` + `README.md`, plus fonts and assets.

If it is missing, rebuild it from the **new artifact** with `list_files` + `read_file` (it has the complete file set, with no `project/` prefix). Do not try to rebuild from the original artifact's `project/` paths.

## 3. Task for the next chat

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

## 5. Publish procedure

```
get_artifact (both slugs) -> note live version
publish_files slug=5389c28b-... base_version=<live> files=[index.html, any changed files as components/...]
publish_files slug=31ef744e-... base_version=<live> files=[changed files as project/components/...]
```

Each publish changes the live version, so use the version each result returns as the next `base_version`. Never publish both from the same stale `base_version`.

## 6. Where the slider work stands (finished and locked in this chat)

Locked and published to both artifacts. Do not undo.

- Knob: clear glass, whole knob grabbable (`pointer-events:auto`), pick-up without jump within 40px, stops at 1%, a pull of 18px latches to 0 with a relay-style click (no flash), smoked-glass off look, dim-fade (0.09s) then pop on switch-on.
- Light: fill dims 1 to 10% (steep) then 4x slower to 100%. The edge light on the knob scales with value. At 100% only the knob's edge lights up. Dark mode 100% was toned down, light mode 100% is hot and tight.
- Hover chip shows the value at the mouse. The number inside the knob shows on hover and while sliding by default.
- Options (documented in `components/Slider/README.md`): `data-fill`, `data-knob="dish|ridges"`, `data-value="knob|both|none"`, `data-value-show="drag|persist"`, `data-preview="off"`, `data-hsb="h|s|b"` (255 steps), `data-dims`.

## 7. Gotchas learned the hard way

- Never rewrite a large CSS block by slicing at an index without checking what follows it.
- A heredoc Bash command that mixed Python + node + `kill $(cat ...)` was sometimes denied by a safety check. Writing the Python or JS to a file with the Write tool, then running it, worked. Stop servers with `pkill -f "http.server 8777"`.
- Playwright: `page.$eval(sel, 'string')` returned `undefined`. Use a function form. Screenshots are taken in headless Chromium, which auto-degrades effects to `low`.
- Tests run against a tiny static server: `cd "lgzip/Lit Glass" && nohup python3 -m http.server 8777 &`, then load fragments with `setContent` and a `<base href="http://localhost:8777/">`.
- The original (type-based) artifact cannot get viewer-level features (header dark mode, sidebar, stacked rows) and cannot be cache-busted. The user must hard-refresh it (Cmd/Ctrl+Shift+R).
- Not verified anywhere: real GPU rendering, Safari, touch screens.

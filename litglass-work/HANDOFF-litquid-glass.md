# Litquid Glass: design system handoff

Dec 22, 2026 · @Brett

This pass turns the Lit Glass design system into **Litquid Glass**: one shared set of glass and light controls across every component, themes that users can build themselves, stronger charts, and new views over the same table data. Nothing that works today gets lost.

## Prompt for the new chat

Paste this as the first message of a new chat on the Opus 5.6 model.

```text
You are taking over my design system and moving it to the next level. It is now called Litquid Glass (that spelling is intended).

Read first, in this order:
1. The handoff: https://claude.ai/artifact/W47dNLKtDLuorH2fw6JXj5
2. The live design system: https://claude.ai/artifact/BKJpte9pPiSPgjGaPxU7qD (its files are the source of truth, not the repo)

What I want from this pass:
- Liquid glass that looks lit from behind and edge-lit, clean and modern, with motion kept restrained.
- One consistent set of glass, tint, light and motion controls on every component that suits them, settable globally, per theme and per component.
- One main glass setting that runs from very glassy to very opaque.
- Themes users can build: their own colours, gradient background, glass tint, opacity, frost, and Filament and Spectrum light scenes, saved as personal presets with YAML export and import.
- Better versions of my seven themes: refine their iridescence using the same colour palettes.
- Enough range to make themes that are extremely fun and gaudy, classy, or basic and accessible, including for colour blindness.
- Slider light that looks like indirect cove lighting inside a channel etched into the glass, with no glow spilling out.
- Stronger charts, and new components: activity viewer, calendar, Gantt, file viewer, flowchart and mind map. The views share the DataTable's data. Flowchart and mind map are editable and come with a SharePoint and Dataverse schema plus CSV and JSON templates.

Hard limits:
- Do not lose or change any existing feature, effect or behaviour, above all in the Slider and the DataTable. The handoff lists what to keep. The slider's cove light is approved; ask me before changing anything else on that list.
- No app uses this code yet, so code names can change with the rename.
- Made-up sample data only. Never call Dataverse or SharePoint; the schemas are files only.
- Follow the "Rules that always apply" section exactly.
- Do not commit or open a pull request unless I ask.

How to work:
- Do one stage at a time, in the handoff's order. Start with Stage 0 only.
- Before any code in Stages 1, 2 and 4, show me a short plan or sample images and wait for my OK.
- After each stage, update the same design system artifact, run that stage's checks, add what changed to the handoff, and stop.
- Keep it cheap: test only what the stage touched, and tell me to start a fresh chat when this one gets long.

Begin now: read both links, tell me in a few lines what you understood and anything in the handoff that no longer matches the live files, then do Stage 0. The Decisions section is settled, so do not ask those again.
```

## Vision

Litquid Glass is the liquid glass motif made by lighting people. The “Lit” comes from the company’s history as electrical and lighting experts, so light is the subject: glass that is lit, bends that light, and splits it at the edges.

- **Edge-lit, from behind.** Tinted glass should read like an edge-lit acrylic panel. Colour enters at the rim, collects along the bevel and falls off inside the body.
- **Refraction with a little colour split.** Chromatic aberration is part of the look, strongest at the rim and never on text.
- **Light you can specify.** Colour, colour temperature in Kelvin, intensity and style are real controls.
- **Clean and modern.** Quiet grounds, crisp type, few effects at once.
- **Restrained motion.** Glass can swell, travel and settle when touched. Nothing moves for show, and `prefers-reduced-motion` is respected.

**Filament** and **Spectrum** are lighting scenes. Every theme carries one of each, tuned to it: Filament is warm white light with a colour temperature, and Spectrum is the theme’s own set of coloured lights. Theme plus scene is the finished look.

## Rules that always apply

1. No coloured glow or drop shadow outside the glass. All light stays inside the shape.
2. Text never blurs and never scales. The one exception is the colour fringe inside the Player’s CRT screen.
3. Squircle is the default shape. Pill is an option.
4. Switching Filament and Spectrum changes the light on components. It never changes the background.
5. Demo backdrops are never what an app uses.
6. Sample data is made up. Never call Dataverse.
7. Slider effects and logic stay exactly as they are. The one approved change is how the light in the bar is drawn (see “Cove light”).
8. All charts keep working at the narrowest width they support today (240px).
9. Text over glass keeps at least 4.5:1 contrast.

### Taste learned so far

These came from direct feedback. Repeating one of the left-hand choices will be rejected.

| Rejected | Wanted |
| --- | --- |
| Round hot-spot gradients in backgrounds | Wide, wavy, very subtle bands |
| Bright dark-mode backgrounds | Onyx, Midnight and Galaxy gradients almost black |
| Pink in Pearl’s Spectrum | Icy purple with the slightest magenta |
| Orange or brown accents in dark mode | Onyx: a cream-gold 2400K light. Galaxy Filament: mint green |
| Widely feathered glow on sliders and badges | Tight light, like indirect light washing a recessed, rounded cove |
| Filament and Spectrum that look alike in light mode | A clear difference at a glance |
| An iridescent edge treatment on all fields | The first try was reverted. Refined iridescence is wanted now, in each theme’s own palette, approved from sample images first |

Character of each theme:

- **Pearl:** clean, bright default.
- **Opalite:** Spectrum as iridescent as possible.
- **Bone:** frosted, higher contrast, muted cream.
- **Coastal:** light blue ground with cream accents, warm linen feel, airy but not glaring.
- **Onyx:** off-black with almost no gradient, for people who love very dark mode.
- **Midnight:** very dark blue and indigo, frosted, higher contrast, with a very warm 1800K Filament.
- **Galaxy:** dark, with the most playful colours and a faint nebula.

Dark-theme Filament stays between 1800K and 2000K.

## Where everything lives

The live [design system artifact](https://claude.ai/artifact/BKJpte9pPiSPgjGaPxU7qD) is the source of truth. This handoff describes version 117, id `1797844976-4ed2`. Another session has edited it before, so list its files and check the version before every update.

The repo folder `litglass-work/` (branch `claude/inspiring-darwin-41daru`) holds older notes. Its `src/` is out of date. `HANDOFF-next-chat.md` section 3 there is still useful for the finer look-and-feel detail.

| File | What it holds |
| --- | --- |
| `index.html` | The viewer: theme picker, one iframe per component, lazy loading |
| `tokens.css`, `tokens.json` | Theme colours, ground, light and glass tokens |
| `components/bundle.js` | 9,043 lines: the WebGL2 glass engine, then every component |
| `components/bundle.css` | 2,955 lines with 122 `!important` rules, built up as override layers |
| `components/<Name>/preview.html` | One demo per component, 43 in all |
| `docs.json`, `manifest.json` | Component docs and catalogue, partly out of date |

In `bundle.js`, start with `PARAMS` (about line 137), `CHOICES` (398), `PRESETS` (1154), `PANEL_GROUPS` (1297), `LG.dataGrid` (3664), the DataTable scenes (5974), the activity panel (7090) and charts (from 7960).

### Rebuild a working copy

1. List the artifact’s files, then read them with `paths` into a scratch folder that keeps the same layout.
2. Serve it: `setsid nohup python3 -m http.server 8778`.
3. Test in Playwright with `--use-gl=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`. Load `tokens.css`, `bundle.css`, `bundle.js`, then one preview fragment.
4. Force full effects first: `LitGlass.configure({effects:'full'}, undefined, {persist:false})`. Otherwise auto-degrade can switch to the CSS fallback and hide your change.
5. Before each update, run `node --check components/bundle.js` and raise the `?v=` stamp in `index.html`.
6. Send only the changed files.

### Engine facts that cause surprises

- The engine takes at most 16 shapes and 16 light bars per stage. The docs budget 8 shapes. At most 3 WebGL stages run per page.
- Dark output is tone-mapped, then gamma-corrected, so a tiny amount of added light looks very bright on near-black.
- A setting resolves in this order: attribute on the stage, CSS variable, saved global choice, token default. A card’s own override therefore hides later global changes.
- Some settings do nothing in the CSS fallback (Medium and Low effects). Users read this as “the slider is broken”.
- `LitGlass` settings are stored under `litglass:settings` and `litglass:colormode`, and sync between frames over a BroadcastChannel.
- Add CSS at the end of `bundle.css`. Consolidating it is a job of its own, with before-and-after screenshots.
- Font errors in the test console come from the test setup only.

## Theme model

Today a theme is a block of CSS variables spread across `tokens.css`. The goal is one theme object that built-in and user themes both use, so anything a built-in theme can do, a user can do. This shape is a proposal; confirm it in Stage 1.

```json
{
  "id": "my-theme", "name": "My theme", "base": "midnight", "mode": "dark",
  "colors": { "surface": "#0a0f33", "text": "#f2f4ff", "textMuted": "#cfd4f0", "success": "", "warning": "", "danger": "" },
  "ground": { "type": "solid | linear | radial | waves", "angle": 180, "strength": 0.15,
              "stops": [{ "color": "#02031a", "at": 0 }, { "color": "#000105", "at": 100 }] },
  "scenes": {
    "filament": { "kelvin": [1800, 2000], "intensity": 1, "accent": "#ffae5a" },
    "spectrum": { "colors": ["#5fd0ff", "#4f6bff", "#7a5cff", "#b04fff", "#ff6aa0"], "intensity": 1, "accent": "#6f86ff" }
  },
  "glass": { "tintColor": "#4f6bff", "tintAmount": 0.2, "glassiness": 50, "iridescence": 0.3, "opacity": 0.6, "frost": 14, "edgeLight": 0.5, "dispersion": 0.1 },
  "shape": "squircle", "motion": "calm",
  "charts": { "series": [] }
}
```

- A user theme starts from a base and stores only what it changes.
- `ground` and `scenes` stay separate, so changing the light cannot touch the background.
- Generate the existing CSS variables from this object (`--ground-glow`, `--nebula-1..5`, `--filament-k-lo/-hi`, `--spectrum-*`, `--fil-*`, `--spec-*`, `--lg-s1..8`, `--glass-*`). Every component already reads them. They may be renamed, since no app depends on them.
- The DataTable has its own scenes menu (Daylight, Linen, Coastal; Night, Midnight Blue, Graphite) that sets `lightMode` and `stageGround`. Map it onto the new model and keep the menu and its per-mode memory.

### Glassy to opaque

One main control, proposed as `glassiness` from 0 to 100, sets the whole feel. It moves opacity, frost, refraction, colour split and iridescence together. Each of those can still be set by hand afterwards.

- **100, very glassy:** clear, strong bend, bright edge, visible colour split.
- **50, balanced:** soft frost, gentle bend, light held at the rim.
- **0, very opaque:** a solid surface with a clean edge, no refraction and no colour split. It must look finished, because this is the accessible end.

Every component has to look right at 0, 50 and 100, and text keeps its contrast at each.

### Iridescence

Refine each existing theme’s iridescence using the palette it already has. Do not add new hues.

- It is a thin shift of the theme’s own light colours along the edge and bevel, not a rainbow wash over the surface.
- Give it its own amount control, from none to strong, inside `glass`.
- Opalite carries the most and Onyx and Bone the least.
- It stays inside the glass and never touches text or the background.

### Range of styles

The same controls must reach all three of these. Ship one starter preset for each, beside the existing themes.

| Style | Glass | Colour and light | Motion |
| --- | --- | --- | --- |
| Fun, even gaudy | Very glassy, strong iridescence and colour split | Saturated Spectrum, several colours, bold gradient | Lively |
| Classy | Balanced, soft frost, thin lit edge | One restrained accent, Filament or a muted Spectrum | Calm |
| Basic, accessible | Fully opaque, no iridescence or colour split | High contrast, colour-blind-safe palette | Off |

The basic style has its own requirements:

- Text at 7:1 contrast where possible and never under 4.5:1. Control edges and focus rings at 3:1 or more.
- Status, selection and chart series never rely on colour alone. Add an icon, label, pattern or shape.
- Chart and status colours stay distinct under protanopia, deuteranopia and tritanopia. The theme studio can preview all three.
- It follows the system settings for reduced motion, reduced transparency, more contrast and forced colours.

The “keep it subtle” limit on gradients can be switched off, so a gaudy theme is possible without making the built-in themes louder.

### Theme studio

One panel, reached from the settings panel, with a live preview of real components (button, field, slider, card, table row, chart).

- **Start:** pick a base theme or a glass preset (Studio, Crystal, Frosted, Smoked).
- **Background:** gradient generator with type, angle, draggable colour stops, strength, and a “keep it subtle” limit that is on by default.
- **Light:** Filament Kelvin range; Spectrum colours; intensity; accent.
- **Glass:** tint colour and amount, opacity, frost, edge light, refraction, colour split.
- **Buttons:** clear, tinted, frosted and edge-lit types that a user can save by name.
- **Save:** name, duplicate, rename, delete, reset, export and import as a YAML config file, copy as CSS. Themes are personal to the user.

Reuse what exists. The DataTable’s colour picker already has hue families, sliders, hex entry and light/dark previews, and it corrects text colours to at least 4.6:1. Any theme a user builds should get the same contrast check, with a visible note when a colour is adjusted.

The YAML file has the same fields as the theme object above, plus a `version`. Treat an imported file as data only: check every field, ignore unknown ones, clamp numbers to their range, and name any line that was wrong. Exporting a theme and importing it again must give the same theme.

## Controls

### What exists

All of these are global. Those marked “yes” can also be set on a single element.

| Control | Default | Range | Per element |
| --- | --- | --- | --- |
| `ior` (index of refraction) | 1.5 | 1.05 to 2.4 | yes |
| `refract` (bevel height, px) | 16 | 0 to 48 | yes |
| `bevel` (width) | 0.92 | 0.2 to 1 | yes |
| `thickness` (px) | 2.5 | 0 to 24 | yes |
| `magnify` | 0.06 | 0 to 0.3 | yes |
| `dispersion` (colour split) | 0.32 | 0 to 1 | yes |
| `frost` (px) | 7 | 0 to 24 | yes |
| `tint` (lightness only, not a colour) | 0 | -0.4 to 0.4 | yes |
| `caustics` | 0.6 | `0 to 1.5` | yes |
| `rim` | 1 | 0 to 2 | `no` |
| `sculpt` | 1.5 | 1 to 3 | no |
| `lightIntensity` | 1 | 0 to 1.1 | no |
| `lightCount` | 5 | 0 to 6 | no |

`PARAMS` also holds `dispersionWarm`, `dispersionLight`, `absorption`, `depth`, `fresnel`, `specular`, `shininess`, `causticMax`, `edgeLine`, `edgeShade`, `labelGuard`, `shadow`, `lightHeight`, `pointerLight`, `squircleExponent`, `squircleRadius` and `quality`.

The choices are light (Filament, Spectrum), ground (solid, gradient), shape (squircle, pill) and effects (Balanced, Medium, Low).

### What is missing

- Glass tint as a colour. `data-lit-color` exists per element, but nothing sets it globally.
- Glass opacity, iridescence amount, and one main control from very glassy to very opaque.
- Edge light: how far light travels in from the rim, its colour and strength.
- User control of background colours and stops, Kelvin range, Spectrum colours, accents and the chart palette.
- A motion level. Proposed values: Off, Calm (default) and Lively.
- A visible sign that a card has its own override, with “Use global”.
- CSS fallbacks for the settings that only the WebGL glass reads today.

### Same controls, where they fit

Every component should read the same names from the same three levels: global, theme, component.

| Component family | Tint and opacity | Frost | Edge light | Refraction | Motion |
| --- | --- | --- | --- | --- | --- |
| Buttons, tabs, segmented, select lens | yes | yes | yes | yes | yes |
| Slider, switch | through their own light settings | yes | already value-driven | already value-driven | keep as is |
| Checkbox, radio, stepper, progress | yes | no | yes | light | yes |
| Fields, pickers | yes | yes | focus only | light | no |
| Cards, dialogs, nav bar, KPI | yes | yes | yes | yes | light |
| DataTable, boards, lists, new views | panel only | panel only | lens only | lens only | keep as is |
| Charts | panel only | panel only | only when asked | no | light |
| Menus, tooltips, toasts | yes, kept near opaque | yes | subtle | no | light |

Two gaps get in the way of consistency:

- Slider and Switch have no public function; most of their logic sits in their previews.
- Player, GraphExplorer, ScatterChart, ConstellationChart and SwotChart also live only in their previews.

Move each into the bundle as `LG.slider`, `LG.switch` and so on, carrying the logic across unchanged.

## Features to keep

Stage 0 turns this section into a checklist, tested on the live version before any change. Every later stage re-runs the rows it touched. A row that fails is a bug, not a trade-off.

### Slider

| Setting | Attribute | Values |
| --- | --- | --- |
| Knob | `data-knob` | glass (default), `dish` (Concave), `ridges` (Ridged) |
| Number position | `data-value` | header (default), `knob`, `both`, `none` |
| Number shown | `data-value-show` | on hover (default), `drag`, `persist` |
| Pointer value chip | `data-preview` | on (default), `off` |
| Light colour | `data-fill`, `data-fill-warm`, `data-fill-spectrum` | one colour always, or one per light scene |
| Colour channel | `data-hsb` | `h`, `s`, `b`; 0 to 255, one shared picked colour, no 0% latch |
| Track size | `is-sm`, default, `is-lg` | 8, 12, 18px |

Each slider also has a small gear with Knob, Number and Pointer value.

Behaviour to carry across unchanged:

- It stops at 1%. Pulling 18px past the end latches it to 0%: the light cuts out and the knob turns to smoked glass.
- Leaving 0% gives a dim ramp for 90ms, then a snap to full with a small pop.
- At 100% only the knob lights up.
- Brightness curve: 1 to 10% covers the first half of the light range, 10 to 100% the second half.
- Springs (speed, damping): travel 14, 0.75; dragging 40, 0.999; swell 16, 0.4; light 26, 0.55; full 18, 0.7.
- The knob stretches up to 25% with speed. Its tint and refraction follow the slider’s own level.
- The pointer chip follows the mouse and hides within 36px of the knob.
- Keys: arrows 5, Page 10, Home and End. On colour channels: arrows 1, Page 16.
- Slider accents are pinned to the Spectrum accents in `tokens.css`, whatever the light scene.

#### Cove light: the one change to the slider

In dark mode the bar’s feathering glows too much. The bar should look like a channel etched into the glass, with light shining into it. Picture a hallway with an arched ceiling, where hidden cove lights wash the curve, then set that shape into the slider.

- **Inset, not raised.** The bar is a rounded channel cut into the container’s own material. Its lip and inner shadow show the depth.
- **Indirect light.** The source is hidden under the lip. You see light washing the curved wall, never a bright line or tube.
- **Shaded by the curve.** Light is brightest near the hidden source and falls off smoothly around the arch, so the surface reads as round.
- **No spill.** Nothing glows past the channel’s edge onto the container, in any theme or at any value. Remove the outer feathering; do not just reduce it.
- **Value still drives it.** The lit length, the brightness curve, the light colour and the knob keep working as listed above. The unlit part is the same channel in shadow.

Show samples at 10, 50 and 100% in Onyx, Midnight, Galaxy and Pearl, in both light scenes, before applying it. Check for spill by comparing pixels just outside the channel with the slider at 0% and at 100%, away from the knob; they should match.

### DataTable

`docs.json` holds the full reference (48,000 characters). Read it before touching `LG.dataGrid`. These areas need a row each in the checklist:

- **Views:** one view button for Table, Board, Simple list and Cards; swimlanes; saved system and personal views; a default view.
- **Columns:** 15 cell types plus activity, with their editors; show, hide, reorder, resize, pin and collapse; bold and text colour per mode; header rename; option-set badges with a width setting.
- **Grouping and order:** sticky coloured groups with the neon edge; group menu; drag rows and groups; sub-items; five sort levels.
- **Filters:** typed filters per column, search, filter chips, server-side `query`.
- **Option editor:** 240px picker with a centred Edit; colours “just for me” or “for everyone”; full colour picker.
- **Dates:** due badges, due-date pairing, “went cold”, completed on time or late.
- **Activity:** the column shows a count only and opens the timeline panel.
- **Related tables:** subgrids with source, view, default, options and saved widths.
- **Data:** optimistic save with undo, infinite scroll, paging, `save`, `query`, `loadPage`, `store`, roles and permissions.
- **Export:** CSV, Markdown zip, Copy JSON.
- **Feel:** calm row hover with no movement, submenus with a safe triangle, one tap on touch, bottom sheets under 560px, full keyboard and ARIA support.

### Others

- **Charts:** flat bar and donut style, glass only when asked for, opaque tooltip that follows the mouse, large donut ring, `colors` override, table view, loading, empty and error states. SWOT shows four buttons that each open a list.
- **Player:** CRT Classic and Lens with no flicker, dock keys whose container size stays constant on hover, three layouts.
- **GraphExplorer:** filter badges, force and radial layouts, movable and pinned nodes, circle or icon nodes, find, focus, saved scenes, zoom and fit.
- **Select:** the glass lens glides over options on hover and carries the light scene’s colours. Menus stay near opaque.
- **Switch:** the demo changes light and dark mode, never Filament and Spectrum.

## New components and charts

### One data model, many views

The new views show the same records as the DataTable. Take the shared parts out of `LG.dataGrid` (rows, columns, filters, sort, search, selection, undo, `save`, saved views) into one store that each view reads. Editing a date in the calendar then updates the table, and a saved view can open as a Gantt chart. Names in code may change, but the DataTable must not lose any option or feature.

Each view works alone and also appears in the DataTable’s view button when the columns it needs are present.

| View | Reads | First version does |
| --- | --- | --- |
| Calendar | A date, or start and end; a colour column | Month, week, day and agenda; drag to move or resize; all-day row; “+N more” |
| Gantt | Start, end, progress, depends-on, group | Zoom from day to quarter; drag and resize bars; dependency lines; milestones; today line; the table’s groups on the left |
| File viewer | Name, type, size, modified, owner, folder | Folder tree and breadcrumbs; list and tile layouts; preview and details pane; multi-select; upload, rename, move, copy, share and version actions as callbacks |
| Flowchart | Nodes, and links with labels | Auto layout, drag, connect, step types, zoom and fit, edit a label in place |
| Mind map | Parent and child | Left and right branches, collapse, add with Enter and Tab, drag to a new parent |

- The file viewer should feel like SharePoint’s explorer and build on the current table view, with file-specific columns and actions.
- Flowchart and mind map should share pan, zoom, node and selection code with GraphExplorer.

### Flowchart and mind map data

Both are editable and share one schema, so a diagram can live in SharePoint lists, Dataverse tables or a local file.

| Table | Columns |
| --- | --- |
| Diagram | id, title, type (flowchart or mind map), layout, owner, modified |
| Node | id, diagram, parent (mind map), label, type, shape or icon, colour, notes, x, y, collapsed, order, linked record |
| Link (flowchart) | id, diagram, from, to, label, type |

- **Back-end schema:** ship one neutral definition, and generate from it a SharePoint list definition and a Dataverse table definition, with column types, choices, lookups and required fields. These are files to hand to whoever creates the tables. This pass never connects to either system.
- **Local viewer:** upload a CSV or JSON file and it opens in the component, entirely in the browser. Edit it, then export it again.
- **Templates:** downloadable CSV and JSON examples with made-up data. JSON holds a whole diagram in one file. CSV uses a nodes file and a links file; a mind map needs only nodes.
- **Import check:** preview the rows, map columns whose names differ, and list problems such as missing ids, links to nowhere and loops in a mind map.
- **Same callbacks:** edits go through the shared store’s `save`, so an app can write to its own back end.

Use the same pattern for Calendar, Gantt and the file viewer if it costs little.

### Activity viewer

This is the DataTable’s activity timeline as a component of its own. It should work standalone, as a subgrid under a row, and in the side panel.

- **Channels:** email, chat, text message, call, meeting, comment, note and task, each with its own icon and card. Email, call, meeting, task, note and comment exist already; chat and text message are new.
- **Two groupings:** conversations (one card per thread, with people, count and latest message) or individual items.
- **Layout:** one merged timeline, or a lane per channel.
- **Expand and collapse:** one item, one day, or everything. The state is remembered.
- **Act in place:** reply, reply all, forward, add a note, complete a task, reschedule a meeting. Each one calls back to the app, as `onActivity` and `sendEmail` do now.
- **Keep:** scope (this record or related), filters, sort, search, pictures hidden until asked for, pop out, retry, “Showing N of M”.

### Charts

`LG.chart` draws bar, line, area and donut. Improve it in this order:

1. Bring Scatter, Constellation and SWOT into `LG.chart`, with the same options, states, table view and `colors` override.
2. Add what dashboards use most: combo bar and line, waterfall, funnel, heatmap, gauge, treemap and sparkline.
3. Add shared interaction: legend toggle, linked highlighting across a dashboard, range zoom, drill-down, reference lines and annotations.
4. Give every theme a categorical, a sequential and a diverging palette, checked for contrast and colour-blind separation.

Marks stay flat and readable. The glass belongs to the frame, the tooltip lens or a highlighted mark. When a mark is lit, light it from its edge.

## Order of work

One stage per chat is a sensible default. Each stage ends with the design system updated, its checks run and this doc brought up to date.

| Stage | Work | Done when |
| --- | --- | --- |
| 0. Baseline | Feature checklist for every component, reference screenshots, then the rename in both the visible name and the code | Each checklist row has a result on the live version; after the rename the same rows still pass and no old name is left |
| 1. Theme model | One theme object; built-in themes rewritten in it with no visual change | Screenshots match the baseline in every theme and both light scenes |
| 2. Controls | Missing controls added, including glassy to opaque; Slider, Switch and the preview-only components moved into the bundle; override badge; CSS fallbacks; the slider’s cove light | Each global control visibly changes each component marked for it; Slider checklist passes in full; no light spills outside the slider channel |
| 3. Theme studio | Gradient generator, light editor, glass and button types, save, import and export | A theme built from scratch survives reload and a YAML export and import, and passes contrast |
| 4. Themes, second look | Edge-lit tint, refined iridescence in each theme’s own palette, refined light scenes and grounds; Fun, Classy and Basic starter presets | You approve sample images of each theme and preset in both scenes before they go in; Basic passes the contrast and colour-blind checks |
| 5. Charts | The four steps under Charts | All types work at 240px, in every theme, with table view |
| 6. Activity viewer | Standalone, subgrid and side panel | The DataTable’s activity checklist still passes |
| 7. Shared data and views | Shared store, then Calendar, Gantt, File viewer, Flowchart, Mind map | An edit in one view shows in the others; the CSV and JSON templates open, edit and export cleanly; DataTable checklist passes in full |

Check on a real GPU, in Safari and on a touch device before calling Stages 2, 4 and 7 finished. The test browser here cannot show those.

## Decisions

These are settled. Do not ask about them again.

- **Themes:** keep all seven: Pearl, Opalite, Bone, Coastal, Onyx, Midnight and Galaxy.
- **Rename:** change the code as well as the visible name. No app uses the system directly, so no old aliases are needed. Proposed: `LitGlass` becomes `LitquidGlass` and the `litglass:` storage keys become `litquid:`. The `lg-`, `data-lit-` and `--glass-` prefixes still fit the new name and can stay.
- **Slider light:** the light in the bar changes to a recessed cove, described under Slider. Everything else about the slider stays.
- **User themes:** personal, with a YAML config file to export and import.
- **Flowchart and mind map:** editable from the first version, with a schema for SharePoint or Dataverse and CSV or JSON templates for local use.

## Known problems

- `docs.json` and `manifest.json` leave out Player, GraphExplorer, ScatterChart, ConstellationChart and SwotChart, and the `colors` chart option. Slider and Switch text is partly out of date.
- Scatter, Constellation and SWOT take colours from CSS variables only.
- A saved DataTable scene can still change the light scene when its light/dark button is used.
- The “Light style” label is cut off in the narrow settings panel. One SWOT button label is cut off at 240px.
- The Select lens ring is drawn in CSS, so it does not follow the WebGL glass settings.
- Not yet tested: a real GPU, Safari, touch, and Onyx in Filament on selects, radios and buttons.

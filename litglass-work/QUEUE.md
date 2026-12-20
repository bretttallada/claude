# Queued DataTable requests (user, Dec 19)
1. Column colour: Bold + Text colour per column (light/dark), header menu, per user.
2. Show/hide columns: toolbar "Columns" chooser (checkbox list, drag reorder, Show all, Reset); hidden cols restorable.
3. Simple list view toggle: read-only plain table (sort, search, show/hide, sticky header); option view:'list' / simple:true; own preview card.
4. Group header inset+rounded, neon tube instead of left bar  -> IN PROGRESS (workflow wf_ac2668ae-cf7, vis/).
5. First column not frozen at full width: shrinks while scrolling right to min 100px, text wraps (2 lines) and steps 15px->12px (real font size), tooltip full name.
6. Search fields (toolbar, filters, editor searches) follow pill/squircle and are lit glass.
7. Remove the Warm/Spectrum, Pill/Squircle, Solid/Gradient switches from all cards; make them tokens (glass-shape, new light-mode, stage-ground) + Theme group in settings panel; cards keep a small gear only.
8. Option sets (choice editor AND choice/bool lists): NO checkbox/checkmark. Selected value = highlighted, outlined pill. (Editor-build brief said "✓ on current" -> override when merging.)
   8a. Hover/keyboard highlight is transient: hovering a non-selected option shows the hover highlight on it, but when the pointer leaves the option list (or the popover) the highlight returns to the SELECTED option, shown as the outlined pill. Keyboard focus ring follows arrow keys; on mouse-leave, the active/outlined state snaps back to the saved selection. Never leave a non-selected option looking selected.
9. Calmer row hover (user: "a bit too much animation on hover of the rows"): row highlight fades in quickly (~120ms, no movement); remove pill scale-up on cell hover, remove ✎ slide-in animation (just fade/appear), no glass lean/swell triggered by row hover. Respect reduced motion. Do right after neon fade (neon/ copy, appended block), then merge into vis + editor build.
DONE+LIVE: 4 (group header + neon, rev3.1 neon/BLOCK.css), 9 (calm hover: neon/HOVER.md, neon/hov/BLOCK.css + bundle.js.diff). Live = neon/project bundle.{js,css} (v 1797671573-6310).
MERGE NOTE: theme work (vis/) and editor build (ds/_src) must re-apply neon/BLOCK.css + calm-hover block + lensTick diff.

## 10. Single-tap on touch (requested 2026-12-19) — TODO after wf_e3a67dd4-e35, before publish
- Problem: iOS/Android treat the first tap as hover when :hover or pointerenter changes what's shown, so buttons/expand chevrons need two taps.
- Fix in final/project: wrap all 49 :hover rules in bundle.css (and _src css) in `@media (hover:hover) and (pointer:fine)`; the 8 pointerenter listeners in bundle.js skip `e.pointerType!=='mouse'`; hover submenus also open on click/tap; `touch-action: manipulation` on buttons, chevrons, chips, cells, menu items (removes the 300ms delay); :active press state instead.
- Verify: Playwright mobile emulation (iPhone, hasTouch) — one tap on group chevron, row expander, ✎, menu/submenu items, select/choice pills, date picker, buttons, tabs, settings gear; each must act on the first tap. Plus the usual audit 116/116 + crisp.

## 11. Default shape = squircle (requested 2026-12-19) — TODO with item 10
- tokens.json `glass-shape` value pill → squircle; update docs/subtitles/README that say pill is default; verify every card opens squircle (data-glass-shape="squircle"), search fields follow; audit + crisp.

## 12. Glass hero pieces + dashboard family + data source dialog (requested 2026-12-19) — after current workflow; research + options plan FIRST, user chooses
- Material-level glass as a headline/text component and KPI card (not on every button).
- Charts: best-in-class bar, pie/donut; scatter, constellation/relationship graphs, other useful dashboard visuals; easy to read.
- "Data source" dialog per chart/KPI: pick Dataverse table, columns, filters (demo = made-up data; never write to Dataverse).

## 13. App surface (done in m/ build): .lg-stage.is-app (app background, no sample lights), pointer light param --light-pointer default 0, README "Building an app" note. Carry into final.

## 12 → ON HOLD (user: wait until DataTable run completes; then resume wf_36134345-616 via Workflow scriptPath+resumeFromRunId): chart family plan C, KPI default Slab — workflow wf_36134345-616 (charts/ dir). Release after DataTable workflow ships; re-append chart sources onto newest base bundle per charts/RELEASE.md.

14. DataTable card view (user): view switch next to "simple list" showing each row as a glass card; same selection (incl. sub-items), grouping, menus, Copy JSON, infinite scroll; follows squircle/pill; responsive columns. Run after Polish, ship when tested. Design: borrow from the Material component (glass-material.md) — refraction/edge light, depth and specular rim of the Material surface, used subtly; text stays crisp, no outer glow, legibility ≥4.5:1; in .is-app it sits on the app background.

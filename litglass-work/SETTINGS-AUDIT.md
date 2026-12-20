# Settings audit: findings so far (read from artifact v1797802411-9297, bundle.js / bundle.css)

User symptoms: (1) switching Light 1800-3000K (now "Filament") <-> Spectrum does not change everything; (2) sliders in the per-card gear
seem to do nothing; (3) the global (header) settings don't visibly change the objects; (4) clicking presets (Frosted etc.) shows no difference.

## Suspected causes (code-read only, NOT yet verified in a browser)
1. **CSS-fallback glass ignores the glass settings.** bundle.css ~line 98: `.lg-stage.no-lit [data-lit] { background: var(--glass-fill); backdrop-filter: blur(var(--blur-glass)) ... }`
   uses fixed tokens, not frost / tint / absorption / ior / etc. WebGL is used only on "hero" surfaces in Balanced mode (max 3 live), and not at all in Low
   or when auto-degrade fires. So most components render through this fallback, and the PARAMS sliders and presets (Crystal/Frosted/Smoked/Prism) only change uniforms
   the fallback never reads -> "no difference".
2. **Low mode** (`:root[data-lit-fx="low"]`, ~line 261) strips all backdrop-filter and paints a 90% opaque fill, so frost can't show at all. Auto-degrade turns it on silently.
3. **Per-stage overrides shadow global ones.** Stage resolution order is author attr > CSS var on stage/ancestor > root > token. A card gear writes inline vars on that stage, so
   a later header/global change never reaches a stage that has its own override (and nothing in the UI shows that the card is "pinned").
4. **Light mode switch**: `data-light-mode` is resolved per stage, but only some CSS rules key off it (e.g. `[data-light-mode="spectrum"]` appears for danger text only);
   components with their own colours don't follow it.
5. Wording: "Reset" (keeps theme) vs "Reset appearance" (app defaults) differ; users may not realise what is kept.

## Next step
Open each component's preview in Playwright (static server, see HANDOFF notes), set `effects:'full'` and `'balanced'`, change each PARAM and each preset, and measure whether
rendered pixels change. Then fix: bind the fallback CSS to the params (blur from frost, fill from tint/absorption, edge from edgeLine), show a "pinned" badge + "use global" on cards
with overrides, and make Filament/Spectrum drive shared tokens.

## Theme decisions (from user)
7 themes (Pearl, Opalite, Bone, Coastal; Onyx, Midnight, Galaxy) x light style (Filament | Spectrum); header = 7-theme picker + quick light/dark toggle;
Bone and Midnight = frosted, higher contrast, AND a noticeably different colour scheme from the rest. Settings audit/fix goes first.

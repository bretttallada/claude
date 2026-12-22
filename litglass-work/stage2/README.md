# Stage 2 build (published as version 121, 1797980733-4273)

Built against version 1797932079-3313 (v120). These patches are already in v121; do not run them again on it.

    python3 patch_slider.py <copy> slider.css
    python3 patch_squircle.py <copy>
    python3 patch_edge.py <copy>
    python3 patch_controls.py <copy>
    python3 patch_checks.py <copy>
    node <copy>/qa/themes.js

Done: slider groove and knob; one squircle curve and radius; glass edge and tilt; KPI glass; rows drag
without a grip; coloured main button; glassiness, edge light, iridescence, tint colour and motion.

Set them from code: LitquidGlass.configure({...}) for everything, LitquidGlass.set(element, {...}) for one
component, or data-lit-glassiness / -edge / -iridescence / -tint-color / -tint-amount in markup.

Not done: KPI four sizes (look not confirmed), Slider and Switch and the preview-only components moved into
the bundle, override badge, full CSS fallbacks, main-button states, docs, real GPU, Safari, touch.

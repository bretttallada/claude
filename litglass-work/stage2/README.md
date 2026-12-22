# Stage 2, step 1: slider groove and clear knob

Built against design system version 1797932079-3313 (v120). Not published.

    python3 patch_slider.py <copy-of-artifact> slider.css

Apply once to a fresh copy. It stops if the expected text is missing.

Checked (Chromium, software rendering): Slider rows 24/24; no pixel change just outside the groove
between minimum and maximum in Onyx, Midnight, Galaxy and Pearl, both light scenes.
Not done: CSS fallback for Medium and Low effects, real GPU, Safari, touch, publish.

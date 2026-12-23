# Stage 3: theme builder

Built against live design system version 122 (1797984008-f309). Published to the live design system as version 1797992914-f754.

- `builder.js`, `builder.css`: appended to `components/bundle.js` and `bundle.css`
- `patch.py <artifact-root>`: applies both, adds custom gradients to the glass shader, replaces the Playground preview, bumps `?v=`
- `test.js`, `run.sh <artifact-root> <workdir>`: builder checks (software rendering)


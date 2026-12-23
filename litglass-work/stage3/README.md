# Stage 3: theme builder

Built against live design system version 122 (1797984008-f309). Not published yet.

- `builder.js`, `builder.css`: appended to `components/bundle.js` and `bundle.css`
- `patch.py <artifact-root>`: applies both, adds custom gradients to the glass shader, replaces the Playground preview, bumps `?v=`
- `test.js`, `run.sh <artifact-root> <workdir>`: builder checks (software rendering)

After publishing, add `themeBuilder` and `builder` to docs.json.

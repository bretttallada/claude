# Component settings

One page for how the components look, so the components themselves stay free of settings.

```js
LitquidGlass.componentSettings.load({ listWidget: { colour: '#0d9488', userSettings: true } });   // the developer's file
LitquidGlass.settingsPage(host, { sample: function (name, el) { /* mount a preview */ } });       // developer
LitquidGlass.settingsPage(host, { forUser: true });                                              // app users: only what you opened up
```

- Components read their settings when they mount. Options passed in code win over saved ones.
- `userSettings: true` on a component shows it on the app user's settings page.
- The file is JSON (also valid YAML). Settings are saved in this browser; load your file at start-up to share them.
- Covers: slider, list widget, DXF viewer, 3D viewer, photo album, PDF, tasks, Office viewer.

Also here: `LitquidGlass.slider(host, { label, value, min, max, step, size, colour, showValue, onChange })`.

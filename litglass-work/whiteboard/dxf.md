# DxfViewer

Look at AutoCAD drawings saved as `.dxf`. View only; `.dwg` is not supported. The file stays in the browser.

```js
LitquidGlass.dxfViewer(host, { src: '/drawings/plan.dxf', name: 'plan.dxf' });   // or data: text | ArrayBuffer, or use Open
```

- Scroll moves the drawing, Ctrl+scroll zooms, wheel click or drag pans, pinch on touch. F fits.
- **Layers:** show or hide each one. Layers that are off or frozen in the file start hidden.
- **Measure:** two clicks, snapping to line ends, in the drawing's units.
- **Download:** a PNG of what is on screen.

Look options (for the settings page): `look: { background: 'light' | 'dark', layers: false }`.

Shown: model space lines, polylines, arcs, circles, ellipses, splines, text, blocks, dimensions drawn as saved, leaders, solids and hatch outlines and solid fills. Not shown: paper-space layouts, hatch patterns, line types and weights, custom fonts, images, xrefs and 3D solids; unsupported items are counted below the drawing. ASCII DXF in UTF-8 only; binary DXF is not read.

# ModelViewer

Look at 3D models: `.glb` / `.gltf`, `.stl` and `.obj`. The file stays in the browser.

```js
LitquidGlass.modelViewer(host, { src: '/models/fitting.glb' });   // or use Open, or drop a file on the view
```

**Blender:** a `.blend` file cannot be read in a browser. Use File → Export → glTF 2.0 (`.glb`) with compression off. Y is up in glTF; STL files open with "Z up" on.

- Drag to turn, scroll or wheel-click drag to move, Ctrl+scroll to zoom. F fits.
- Views (front, back, left, right, top, corner), wireframe, grid, dark background, parts list with show and hide, animations, PNG download.
- For `.gltf` with separate files, select them all together.

Look options (for the settings page): `look: { background: 'light' | 'dark', grid: true, parts: true }`.

Not supported: compressed glTF (Draco, meshopt, KTX2), OBJ materials (`.mtl`), measuring, editing. Uses three.js 0.170 (MIT), in `components/vendor/three`.

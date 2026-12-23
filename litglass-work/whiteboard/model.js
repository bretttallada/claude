
/* ================= ModelViewer: 3D files (glTF/GLB, STL, OBJ) with three.js ================= */
(function () {
  var LG = window.LitquidGlass;
  var BASE = (document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/[^\/]*(\?.*)?$/, '') : 'components/') + 'vendor/three/';
  var libs = null;
  function load(base) {
    return libs || (libs = Promise.all(['three.min.js', 'OrbitControls.js', 'GLTFLoader.js', 'STLLoader.js', 'OBJLoader.js'].map(function (f) { return import(base + f); })).then(function (a) {
      return { THREE: a[0], OrbitControls: a[1].OrbitControls, GLTFLoader: a[2].GLTFLoader, STLLoader: a[3].STLLoader, OBJLoader: a[4].OBJLoader };
    }).catch(function (e) { libs = null; throw e; }));
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* opts: src (url), name, height, base; look: { background: 'light'|'dark', grid: true, parts: true } */
  LG.modelViewer = function (host, opts) {
    if (host.__lgModel) return host.__lgModel;
    opts = opts || {};
    var look = opts.look || {}, L, T, renderer, scene, camera, controls, grid, model = null, mixer = null, clips = [], playing = false, clock = 0, dark = look.background === 'dark', wire = false, showGrid = look.grid !== false, zUp = false, name = opts.name || 'model', raf = 0, size = 1;
    var cmd = LG.commandBar('3D tools'), box = el('section', 'lg-3d'), body = el('div', 'lg-3d-body'), panel = el('aside', 'lg-3d-parts'), tab = el('button', 'lg-dxf-tab', '\u203A Parts'), wrap = el('div', 'lg-3d-view'), status = el('div', 'lg-mm-status'), file = el('input');
    file.type = 'file'; file.accept = '.glb,.gltf,.stl,.obj,.bin,.png,.jpg,.jpeg,.blend'; file.multiple = true; file.hidden = true; status.setAttribute('role', 'status'); wrap.tabIndex = 0; wrap.setAttribute('aria-label', '3D view. Drag to turn, arrows turn, plus and minus zoom, F fits.'); panel.setAttribute('aria-label', 'Parts'); tab.type = 'button'; tab.setAttribute('aria-label', 'Show the parts pane');
    if (opts.height) body.style.height = opts.height + 'px';
    body.append(panel, tab, wrap); box.append(cmd.el, body, status, file); host.textContent = ''; host.append(box);
    function say(t) { status.textContent = t || ''; }
    function setPanel(open) { panel.hidden = !open; tab.hidden = open; bParts.setAttribute('aria-pressed', String(open)); size_(); }
    tab.addEventListener('click', function () { setPanel(true); });
    function toggle(label, text, get, set) { var b = cmd.button(label, null, function () { set(!get()); b.setAttribute('aria-pressed', String(get())); paint(); }, text); b.setAttribute('aria-pressed', String(get())); return b; }
    var bParts = cmd.button('Parts', 'pages', function () { setPanel(panel.hidden); }, 'Parts');
    var bPlay = cmd.button('Play animation', null, function () { playing = !playing; bPlay.setAttribute('aria-pressed', String(playing)); clock = 0; paint(); }, '\u25B6 Animate'); bPlay.hidden = true;
    cmd.group([cmd.button('Open a 3D file', 'open', function () { file.value = ''; file.click(); }, 'Open'), cmd.button('Download a picture', 'download', save)]);
    cmd.group([bParts, cmd.menu('View from', 'select', [['Front', [0, 0, 1]], ['Back', [0, 0, -1]], ['Left', [-1, 0, 0]], ['Right', [1, 0, 0]], ['Top', [0, 1, 0.0001]], ['Corner', [1, 0.7, 1]]].map(function (v) { return cmd.button(v[0] + ' view', null, function () { fit(v[1]); }, v[0]); }), 'View')]);
    cmd.group([toggle('Wireframe', 'Wire', function () { return wire; }, function (v) { wire = v; materials(function (m) { m.wireframe = v; }); }), toggle('Grid', 'Grid', function () { return showGrid; }, function (v) { showGrid = v; if (grid) grid.visible = v; }),
      toggle('Dark background', 'Dark', function () { return dark; }, function (v) { dark = v; background(); }), toggle('Z is up', 'Z up', function () { return zUp; }, function (v) { zUp = v; if (model) { model.rotation.x = v ? -Math.PI / 2 : 0; ground(); fit(); } }), bPlay]);
    cmd.group([cmd.button('Zoom out', 'minus', function () { zoom(1 / 1.25); }), cmd.button('Zoom in', 'plus', function () { zoom(1.25); }), cmd.button('Fit model', 'fit', function () { fit(); })]).classList.add('is-end');
    setPanel(look.parts === undefined ? (host.clientWidth || window.innerWidth) > 640 : look.parts);

    var ready = load(opts.base || BASE).then(function (l) {
      L = l; T = l.THREE;
      renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); wrap.append(renderer.domElement);
      scene = new T.Scene(); camera = new T.PerspectiveCamera(40, 1, 0.01, 1000);
      scene.add(new T.HemisphereLight(0xffffff, 0x667080, 2.2)); var sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 5, 4); camera.add(sun); scene.add(camera);
      controls = new l.OrbitControls(camera, renderer.domElement); controls.enableZoom = false; controls.mouseButtons = { LEFT: T.MOUSE.ROTATE, MIDDLE: T.MOUSE.PAN, RIGHT: T.MOUSE.PAN }; controls.addEventListener('change', paint);
      background(); size_(); say('Open a .glb, .gltf, .stl or .obj file.');
      return l;
    }).catch(function (e) { say('The 3D view could not start: ' + e.message); throw e; });

    function background() { if (renderer) { renderer.setClearColor(dark ? 0x1b1d22 : 0xf4f5f7); paint(); } }
    function size_() { if (!renderer || !wrap.clientWidth) return; renderer.setSize(wrap.clientWidth, wrap.clientHeight); camera.aspect = wrap.clientWidth / wrap.clientHeight; camera.updateProjectionMatrix(); paint(); }
    function paint() { if (!raf && renderer) raf = requestAnimationFrame(frame); }
    function frame(now) { raf = 0; if (playing && mixer && box.isConnected) { mixer.update(clock ? (now - clock) / 1000 : 0); clock = now; paint(); } renderer.render(scene, camera); }
    function materials(fn) { if (model) model.traverse(function (o) { if (o.material) [].concat(o.material).forEach(fn); }); }
    function bounds() { model.updateWorldMatrix(true, true); return new T.Box3().setFromObject(model); }
    function ground() {
      if (grid) { scene.remove(grid); grid.geometry.dispose(); }
      var b = bounds(), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()); size = Math.max(s.x, s.y, s.z) || 1;
      var cell = Math.pow(10, Math.floor(Math.log10(size))), n = Math.ceil(size * 2 / cell);
      grid = new T.GridHelper(cell * n, n, 0x8b93a1, 0xb9bfc9); grid.position.set(c.x, b.min.y, c.z); grid.visible = showGrid; scene.add(grid);
      return s;
    }
    function fit(from) {
      if (!model) return;
      var b = bounds(), c = b.getCenter(new T.Vector3()), r = b.getSize(new T.Vector3()).length() / 2 || 1, d = r / Math.sin(camera.fov * Math.PI / 360) / Math.min(1, camera.aspect) * 1.05;
      var dir = from ? new T.Vector3().fromArray(from) : camera.position.clone().sub(controls.target); if (!dir.lengthSq()) dir.set(1, 0.7, 1);
      camera.position.copy(c).add(dir.normalize().multiplyScalar(d)); camera.near = d / 1000; camera.far = d * 100; camera.updateProjectionMatrix(); controls.target.copy(c); controls.update(); paint();
    }
    function zoom(f) { if (!controls) return; camera.position.sub(controls.target).multiplyScalar(1 / f).add(controls.target); controls.update(); paint(); }
    function pan(dx, dy) { if (!controls) return; var k = 2 * camera.position.distanceTo(controls.target) * Math.tan(camera.fov * Math.PI / 360) / (wrap.clientHeight || 1), right = new T.Vector3().setFromMatrixColumn(camera.matrix, 0).multiplyScalar(dx * k), up = new T.Vector3().setFromMatrixColumn(camera.matrix, 1).multiplyScalar(-dy * k), move = right.add(up); camera.position.add(move); controls.target.add(move); controls.update(); paint(); }
    function turn(a, b) { if (!controls) return; var v = camera.position.clone().sub(controls.target), s = new T.Spherical().setFromVector3(v); s.theta += a; s.phi = Math.max(0.01, Math.min(Math.PI - 0.01, s.phi + b)); camera.position.setFromSpherical(s).add(controls.target); controls.update(); paint(); }
    function parts() {
      panel.textContent = '';
      var top = el('div', 'lg-dxf-ph'), shut = el('button', 'lg-dxf-shut', '\u2039'); shut.type = 'button'; shut.setAttribute('aria-label', 'Collapse the parts pane'); shut.addEventListener('click', function () { setPanel(false); }); top.append(el('b', null, 'Parts'), shut); panel.append(top);
      var list = []; model.traverse(function (o) { if (o.isMesh && list.length < 500) list.push(o); });
      list.forEach(function (o, i) { var row = el('label'), c = el('input'); c.type = 'checkbox'; c.checked = o.visible; c.addEventListener('change', function () { o.visible = c.checked; paint(); }); row.append(c, el('span', null, o.name || 'Part ' + (i + 1))); panel.append(row); });
    }
    function show(object, label, animations) {
      if (model) { scene.remove(model); model.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); }
      model = new T.Group(); model.add(object); name = label || name; scene.add(model);
      model.rotation.x = zUp ? -Math.PI / 2 : 0; materials(function (m) { m.wireframe = wire; });
      clips = animations || []; mixer = null; playing = false; bPlay.hidden = !clips.length; bPlay.setAttribute('aria-pressed', 'false');
      if (clips.length) { mixer = new T.AnimationMixer(object); clips.forEach(function (c) { mixer.clipAction(c).play(); }); }
      var s = ground(), tris = 0; model.traverse(function (o) { if (o.isMesh) { var g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
      parts(); size_(); fit([1, 0.7, 1]);
      say(name + ' \u00B7 ' + Math.round(tris).toLocaleString() + ' triangles \u00B7 ' + [s.x, s.y, s.z].map(function (v) { return +v.toPrecision(4); }).join(' \u00D7 ') + ' units (wide \u00D7 high \u00D7 deep)');
    }
    /* files: [File] — the model plus anything it points to */
    function open(files) {
      var list = Array.from(files), main = list.filter(function (f) { return /\.(glb|gltf|stl|obj)$/i.test(f.name); })[0];
      if (!main) return say(list.some(function (f) { return /\.blend\d?$/i.test(f.name); }) ? 'A .blend file cannot be read in a browser. In Blender use File \u2192 Export \u2192 glTF 2.0 (.glb), then open that.' : 'Choose a .glb, .gltf, .stl or .obj file.');
      if (main.size > 150e6) return say(main.name + ' is over 150 MB.');
      say('Opening\u2026');
      return ready.then(function () {
        var urls = new Map(list.map(function (f) { return [f.name.toLowerCase(), URL.createObjectURL(f)]; }));
        var manager = new T.LoadingManager(); manager.setURLModifier(function (u) { var k = decodeURIComponent(u.split('/').pop()).toLowerCase(); return urls.get(k) || u; });
        var done = function () { setTimeout(function () { urls.forEach(function (u) { URL.revokeObjectURL(u); }); }, 10000); };
        return read(manager, urls.get(main.name.toLowerCase()), main.name).then(done);
      }).catch(function (e) { say('Could not open ' + main.name + ': ' + (/draco|meshopt|KTX2/i.test(e.message) ? 'it is compressed. Export it again with compression off.' : e.message)); });
    }
    function read(manager, url, label) {
      var ext = label.split('.').pop().toLowerCase();
      return new Promise(function (ok, no) {
        if (ext === 'stl') { zUp = true; syncZ(); return new L.STLLoader(manager).load(url, function (g) { g.computeVertexNormals(); var m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.65, vertexColors: !!g.hasColors })); m.name = label; show(m, label); ok(); }, undefined, no); }
        zUp = false; syncZ();
        if (ext === 'obj') return new L.OBJLoader(manager).load(url, function (o) { o.traverse(function (m) { if (m.isMesh) m.material = new T.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.65 }); }); show(o, label); ok(); }, undefined, no);
        new L.GLTFLoader(manager).load(url, function (g) { show(g.scene, label, g.animations); ok(); }, undefined, no);
      });
    }
    function syncZ() { var b = cmd.el.querySelector('[aria-label="Z is up"]'); if (b) b.setAttribute('aria-pressed', String(zUp)); }
    function save() { if (!model) return; renderer.render(scene, camera); renderer.domElement.toBlob(function (b) { var u = URL.createObjectURL(b), a = el('a'); a.href = u; a.download = name.replace(/\.[a-z]+$/i, '') + '.png'; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); }); }
    file.addEventListener('change', function () { if (file.files.length) open(file.files); });
    wrap.addEventListener('dragover', function (e) { e.preventDefault(); });
    wrap.addEventListener('drop', function (e) { e.preventDefault(); if (e.dataTransfer.files.length) open(e.dataTransfer.files); });
    LG.wheel(wrap, { pan: pan, zoom: function (f) { zoom(f); } });
    wrap.addEventListener('keydown', function (e) {
      var k = e.key; if (k === 'ArrowLeft') turn(-0.15, 0); else if (k === 'ArrowRight') turn(0.15, 0); else if (k === 'ArrowUp') turn(0, -0.15); else if (k === 'ArrowDown') turn(0, 0.15); else if (k === '+' || k === '=') zoom(1.2); else if (k === '-') zoom(1 / 1.2); else if (k === 'f' || k === 'F') fit(); else return;
      e.preventDefault();
    });
    if (window.ResizeObserver) new ResizeObserver(size_).observe(wrap);
    if (opts.src) ready.then(function () { return read(new T.LoadingManager(), opts.src, opts.name || opts.src.split('?')[0].split('/').pop()); }).catch(function (e) { say('Could not open the model: ' + e.message); });
    var api = { el: box, ready: ready, open: open, show: show, fit: fit, libraries: function () { return ready; }, info: function () { var parts = 0; if (model) model.traverse(function (o) { if (o.isMesh) parts++; }); return { parts: parts, name: name, zUp: zUp, distance: camera && controls ? camera.position.distanceTo(controls.target) : 0 }; } };
    return (host.__lgModel = api);
  };
})();

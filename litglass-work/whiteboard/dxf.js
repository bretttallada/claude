
/* ================= DxfViewer: look at AutoCAD drawings (ASCII .dxf, model space) ================= */
(function () {
  var LG = window.LitquidGlass, D2R = Math.PI / 180, MAX = 400000;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* ----- reading the file: pairs of (group code, value) ----- */
  function read(text) {
    if (text.indexOf('AutoCAD Binary DXF') === 0) throw new Error('This is a binary DXF. Save it as ASCII DXF and open it again.');
    var lines = text.split(/\r\n|\r|\n/), pairs = [];
    for (var i = 0; i + 1 < lines.length; i += 2) { var c = parseInt(lines[i], 10); if (isNaN(c)) throw new Error('This does not look like a DXF file.'); pairs.push([c, lines[i + 1]]); }
    var doc = { layers: {}, blocks: {}, entities: [], units: 0 }, section = '', list = null, block = null, cur = null, owner = null, variable = '';
    function flush() {
      if (!cur) return;
      var t = cur.type;
      if (section === 'TABLES') { if (t === 'LAYER') { var col = num(cur, 62, 7); doc.layers[str(cur, 2)] = { name: str(cur, 2), colour: Math.abs(col), rgb: num(cur, 420, -1), on: col >= 0 && !(num(cur, 70, 0) & 1) }; } }
      else if (section === 'BLOCKS' && t === 'BLOCK') { block = doc.blocks[str(cur, 2)] = { x: num(cur, 10, 0), y: num(cur, 20, 0), entities: [] }; list = block.entities; }
      else if (t === 'ENDBLK') { list = null; }
      else if (t === 'SEQEND') owner = null;
      else if ((t === 'VERTEX' || t === 'ATTRIB') && owner) owner.children.push(cur);
      else if (list) { list.push(cur); if (t === 'POLYLINE' || (t === 'INSERT' && num(cur, 66, 0))) { cur.children = []; owner = cur; } }
      cur = null;
    }
    pairs.forEach(function (p) {
      var c = p[0], v = p[1];
      if (c === 0) {
        flush(); v = v.trim();
        if (v === 'ENDSEC') { section = ''; list = null; owner = null; }
        else if (v !== 'SECTION' && v !== 'EOF') cur = { type: v, g: [] };
        else if (v === 'SECTION') section = '?';
        return;
      }
      if (section === '?' && c === 2) { section = v.trim(); if (section === 'ENTITIES') list = doc.entities; return; }
      if (section === 'HEADER') { if (c === 9) variable = v.trim(); else if (variable === '$INSUNITS' && c === 70) doc.units = parseInt(v, 10); return; }
      if (cur) cur.g.push([c, v]);
    });
    flush();
    return doc;
  }
  function str(e, code, d) { for (var i = 0; i < e.g.length; i++) if (e.g[i][0] === code) return e.g[i][1].trim(); return d === undefined ? '' : d; }
  function num(e, code, d) { var v = parseFloat(str(e, code, '')); return isNaN(v) ? d : v; }
  function all(e, code) { return e.g.filter(function (p) { return p[0] === code; }).map(function (p) { return parseFloat(p[1]); }); }

  /* ----- geometry ----- */
  function mul(m, n) { return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]; }
  function apply(m, p) { return [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]]; }
  function arc(cx, cy, r, a0, a1) { var sweep = a1 - a0; while (sweep <= 0) sweep += 360; var n = Math.max(2, Math.ceil(sweep / 5)), out = []; for (var i = 0; i <= n; i++) { var a = (a0 + sweep * i / n) * D2R; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return out; }
  /* a polyline segment with a bulge is an arc: bulge = tan(angle / 4) */
  function bulge(a, b, k) {
    if (!k) return [b];
    var th = 4 * Math.atan(k), dx = b[0] - a[0], dy = b[1] - a[1], h = 1 / (2 * Math.tan(th / 2)), cx = (a[0] + b[0]) / 2 - dy * h, cy = (a[1] + b[1]) / 2 + dx * h, r = Math.hypot(a[0] - cx, a[1] - cy), s = Math.atan2(a[1] - cy, a[0] - cx), n = Math.max(2, Math.ceil(Math.abs(th) / (5 * D2R))), out = [];
    for (var i = 1; i <= n; i++) { var t = s + th * i / n; out.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
    return out;
  }
  function chain(v, closed) { var out = v.length ? [v[0].p] : []; for (var i = 1; i < v.length; i++) out.push.apply(out, bulge(v[i - 1].p, v[i].p, v[i - 1].b)); if (closed && v.length > 1) out.push.apply(out, bulge(v[v.length - 1].p, v[0].p, v[v.length - 1].b)); return out; }
  function spline(e) {
    var deg = num(e, 71, 3), knots = all(e, 40), xs = all(e, 10), ys = all(e, 20), ws = all(e, 41);
    if (xs.length <= deg || knots.length < xs.length + deg + 1) { var fx = all(e, 11), fy = all(e, 21); return (fx.length ? fx : xs).map(function (x, i) { return [x, (fx.length ? fy : ys)[i]]; }); }
    var lo = knots[deg], hi = knots[xs.length], steps = Math.min(600, Math.max(16, xs.length * 8)), out = [];
    for (var s = 0; s <= steps; s++) {
      var u = lo + (hi - lo) * s / steps, k = deg; while (k < xs.length - 1 && u >= knots[k + 1]) k++;
      var d = []; for (var j = 0; j <= deg; j++) { var i = k - deg + j, w = ws[i] || 1; d.push([xs[i] * w, ys[i] * w, w]); }
      for (var r = 1; r <= deg; r++) for (var q = deg; q >= r; q--) { var id = k - deg + q, span = knots[id + deg - r + 1] - knots[id], t = span ? (u - knots[id]) / span : 0; d[q] = [0, 1, 2].map(function (n) { return d[q - 1][n] * (1 - t) + d[q][n] * t; }); }
      out.push([d[deg][0] / d[deg][2], d[deg][1] / d[deg][2]]);
    }
    return out;
  }
  function ellipse(cx, cy, ax, ay, ratio, t0, t1) { var sweep = t1 - t0; while (sweep <= 1e-9) sweep += Math.PI * 2; var n = Math.max(8, Math.ceil(sweep / (5 * D2R))), out = []; for (var i = 0; i <= n; i++) { var t = t0 + sweep * i / n; out.push([cx + ax * Math.cos(t) - ay * ratio * Math.sin(t), cy + ay * Math.cos(t) + ax * ratio * Math.sin(t)]); } return out; }
  /* hatch boundaries come as a stream of codes that has to be read in order */
  function hatch(e) {
    var g = e.g, i = 0, loops = [];
    while (i < g.length && g[i][0] !== 91) i++;
    if (i === g.length) return loops;
    var count = parseInt(g[i++][1], 10);
    function take(code) { while (i < g.length && g[i][0] !== code) i++; return i < g.length ? parseFloat(g[i++][1]) : 0; }
    for (var p = 0; p < count && i < g.length; p++) {
      var flags = take(92), loop = [], n, k;
      if (flags & 2) {
        var hasB = take(72), closed = take(73); n = take(93); var v = [];
        for (k = 0; k < n; k++) { var x = take(10), y = take(20), b = hasB && g[i] && g[i][0] === 42 ? take(42) : 0; v.push({ p: [x, y], b: b }); }
        loop = chain(v, true);
      } else {
        n = take(93);
        for (k = 0; k < n; k++) {
          var type = take(72);
          if (type === 1) loop.push([take(10), take(20)], [take(11), take(21)]);
          else if (type === 2) { var cx = take(10), cy = take(20), r = take(40), a0 = take(50), a1 = take(51), ccw = take(73), pts = ccw ? arc(cx, cy, r, a0, a1) : arc(cx, cy, r, -a1, -a0).reverse(); loop.push.apply(loop, pts); }
          else if (type === 3) { var ex = take(10), ey = take(20), mx = take(11), my = take(21), ra = take(40), s0 = take(50) * D2R, s1 = take(51) * D2R, cw = !take(73), el2 = cw ? ellipse(ex, ey, mx, my, ra, -s1, -s0).reverse() : ellipse(ex, ey, mx, my, ra, s0, s1); loop.push.apply(loop, el2); }
          else return loops;
        }
      }
      if (loop.length > 1) loops.push(loop);
    }
    return loops;
  }
  function clean(s) { return s.replace(/%%[cC]/g, '\u2300').replace(/%%[dD]/g, '\u00B0').replace(/%%[pP]/g, '\u00B1').replace(/%%[uUoO]/g, ''); }
  function mclean(s) { return clean(s.replace(/\\P/g, '\n').replace(/\\S([^;^#/]*)[\^#/]([^;]*);/g, '$1/$2').replace(/\\[ACcFfHQTWp][^;]*;/g, '').replace(/\\[LlOoKk]/g, '').replace(/\\~/g, ' ').replace(/(^|[^\\])[{}]/g, '$1').replace(/\\([\\{}])/g, '$1')).replace(/\\U\+([0-9A-Fa-f]{4})/g, function (a, h) { return String.fromCharCode(parseInt(h, 16)); }); }

  /* ----- turning entities (and the blocks they insert) into lines and text ----- */
  function flatten(doc) {
    var out = [], skipped = {}, count = 0;
    function path(c, pts, fill) { if (pts.length < 2 || count > MAX) return; count += pts.length; out.push({ layer: c.layer, colour: c.colour, pts: pts.map(function (p) { return apply(c.m, p); }), fill: !!fill }); }
    function text(c, x, y, h, rot, s, ax, ay) {
      if (!s || !h || count > MAX) return; count++;
      var a = rot * D2R, p = apply(c.m, [x, y]), ux = apply(c.m, [x + Math.cos(a), y + Math.sin(a)]), up = apply(c.m, [x - Math.sin(a), y + Math.cos(a)]);
      out.push({ layer: c.layer, colour: c.colour, text: s, x: p[0], y: p[1], h: h * Math.hypot(up[0] - p[0], up[1] - p[1]), rot: Math.atan2(ux[1] - p[1], ux[0] - p[0]), ax: ax, ay: ay });
    }
    function walk(list, m, parent, depth) {
      list.forEach(function (e) {
        if (num(e, 67, 0) || num(e, 60, 0)) return;
        var layer = str(e, 8, '0'), col = num(e, 62, 256), rgb = num(e, 420, -1);
        if (parent && layer === '0') layer = parent.layer;
        var colour = rgb >= 0 ? { rgb: rgb } : col === 0 ? (parent ? parent.colour : 7) : col === 256 ? null : Math.abs(col);
        var mm = num(e, 230, 1) < 0 && /^(CIRCLE|ARC|LWPOLYLINE|POLYLINE|INSERT|TEXT|ATTRIB|SOLID|HATCH)$/.test(e.type) ? mul(m, [-1, 0, 0, 1, 0, 0]) : m;
        var c = { m: mm, layer: layer, colour: colour }, t = e.type, x = num(e, 10, 0), y = num(e, 20, 0);
        if (t === 'LINE') path(c, [[x, y], [num(e, 11, 0), num(e, 21, 0)]]);
        else if (t === 'LWPOLYLINE') { var v = []; e.g.forEach(function (p) { if (p[0] === 10) v.push({ p: [parseFloat(p[1]), 0], b: 0 }); else if (p[0] === 20 && v.length) v[v.length - 1].p[1] = parseFloat(p[1]); else if (p[0] === 42 && v.length) v[v.length - 1].b = parseFloat(p[1]); }); path(c, chain(v, num(e, 70, 0) & 1)); }
        else if (t === 'POLYLINE') { var flags = num(e, 70, 0); if (flags & 80) { skipped['3D mesh'] = (skipped['3D mesh'] || 0) + 1; return; } path(c, chain((e.children || []).filter(function (q) { return !(num(q, 70, 0) & 16); }).map(function (q) { return { p: [num(q, 10, 0), num(q, 20, 0)], b: num(q, 42, 0) }; }), flags & 1)); }
        else if (t === 'CIRCLE') path(c, arc(x, y, num(e, 40, 0), 0, 360));
        else if (t === 'ARC') path(c, arc(x, y, num(e, 40, 0), num(e, 50, 0), num(e, 51, 360)));
        else if (t === 'ELLIPSE') path(c, ellipse(x, y, num(e, 11, 0), num(e, 21, 0), num(e, 40, 1), num(e, 41, 0), num(e, 42, Math.PI * 2)));
        else if (t === 'SPLINE') path(c, spline(e));
        else if (t === 'LEADER') { var lx = all(e, 10), ly = all(e, 20); path(c, lx.map(function (q, i) { return [q, ly[i]]; })); }
        else if (t === 'SOLID' || t === 'TRACE' || t === '3DFACE') { var q = [0, 1, t === '3DFACE' ? 2 : 3, t === '3DFACE' ? 3 : 2].map(function (i) { return [num(e, 10 + i, num(e, 12, 0)), num(e, 20 + i, num(e, 22, 0))]; }); q.push(q[0]); path(c, q, t !== '3DFACE'); }
        else if (t === 'HATCH') { var solid = num(e, 70, 0) === 1; hatch(e).forEach(function (loop) { path(c, loop.concat([loop[0]]), solid); }); }
        else if (t === 'POINT') path(c, [[x, y], [x, y]]);
        else if (t === 'TEXT' || t === 'ATTRIB' || t === 'ATTDEF') {
          if (t === 'ATTDEF' && !(num(e, 70, 0) & 2)) return;
          if (t === 'ATTRIB' && (num(e, 70, 0) & 1)) return;
          var h = num(e, 72, 0), va = num(e, t === 'TEXT' ? 73 : 74, 0), moved = (h || va) && h !== 3 && h !== 5;
          text(c, moved ? num(e, 11, x) : x, moved ? num(e, 21, y) : y, num(e, 40, 1), num(e, 50, 0), clean(str(e, 1)), h === 1 || h === 4 ? 0.5 : h === 2 ? 1 : 0, h === 4 || va === 2 ? 0.5 : va === 3 ? 1 : 0);
        } else if (t === 'MTEXT') {
          var body = e.g.filter(function (p) { return p[0] === 3 || p[0] === 1; }).sort(function (a, b) { return b[0] - a[0]; }).map(function (p) { return p[1]; }).join(''), at = num(e, 71, 1) - 1;
          var rot = str(e, 11, '') !== '' ? Math.atan2(num(e, 21, 0), num(e, 11, 1)) / D2R : num(e, 50, 0);
          text(c, x, y, num(e, 40, 1), rot, mclean(body), at % 3 / 2, at < 3 ? 1 : at < 6 ? 0.5 : 0);
        } else if (t === 'INSERT' || t === 'DIMENSION') {
          var b = doc.blocks[str(e, 2)]; if (!b || depth > 12) return;
          if (t === 'DIMENSION') return walk(b.entities, m, c, depth + 1);
          var cos = Math.cos(num(e, 50, 0) * D2R), sin = Math.sin(num(e, 50, 0) * D2R), sx = num(e, 41, 1), sy = num(e, 42, 1), cols = Math.min(200, Math.max(1, num(e, 70, 1))), rows = Math.min(200, Math.max(1, num(e, 71, 1)));
          for (var i = 0; i < cols; i++) for (var j = 0; j < rows && count <= MAX; j++) {
            var dx = i * num(e, 44, 0), dy = j * num(e, 45, 0), place = mul(mm, [cos, sin, -sin, cos, x + dx * cos - dy * sin, y + dx * sin + dy * cos]);
            walk(b.entities, mul(mul(place, [sx, 0, 0, sy, 0, 0]), [1, 0, 0, 1, -b.x, -b.y]), c, depth + 1);
          }
          if (e.children) walk(e.children, m, c, depth + 1);
        } else skipped[t] = (skipped[t] || 0) + 1;
      });
    }
    walk(doc.entities, [1, 0, 0, 1, 0, 0], null, 0);
    return { items: out, skipped: skipped, cut: count > MAX };
  }

  /* AutoCAD colour index to CSS; 7 is black on light paper and white on dark */
  function css(c, dark) {
    if (c && c.rgb !== undefined) return '#' + ('00000' + c.rgb.toString(16)).slice(-6);
    var base = ['#000000', '#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff', null, '#808080', '#c0c0c0'];
    if (c === 7 || c === 0 || c > 255) return dark ? '#f2f2f2' : '#111111';
    if (c < 10) return c === 2 && !dark ? '#b59b00' : base[c];
    if (c >= 250) { var g = [51, 91, 132, 173, 214, 255][c - 250]; if (!dark && g > 200) g = 120; return 'rgb(' + g + ',' + g + ',' + g + ')'; }
    var hue = Math.floor((c - 10) / 10) * 15, v = [1, 0.65, 0.5, 0.3, 0.15][Math.floor(c % 10 / 2)], s = c % 2 ? 0.5 : 1;
    function f(n) { var k = (n + hue / 60) % 6; return Math.round(255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)))); }
    return 'rgb(' + f(5) + ',' + f(3) + ',' + f(1) + ')';
  }
  var UNITS = { 1: 'in', 2: 'ft', 4: 'mm', 5: 'cm', 6: 'm' };
  function length(d, u) { if (u === 1 || u === 2) { var inches = u === 2 ? d * 12 : d, ft = Math.floor(inches / 12); return ft + '\u2032 ' + (inches - ft * 12).toFixed(2) + '\u2033'; } return d.toFixed(u === 6 ? 3 : 1) + (UNITS[u] ? ' ' + UNITS[u] : ' units'); }
  LG.parseDxf = function (text) { var doc = read(text), f = flatten(doc); f.layers = doc.layers; f.units = doc.units; return f; };

  /* opts: src (url), data (text or ArrayBuffer), name, height; look: { background: 'light'|'dark', layers: false } */
  LG.dxfViewer = function (host, opts) {
    if (host.__lgDxf) return host.__lgDxf;
    opts = opts || {};
    var look = opts.look || {}, draw0 = null, groups = [], texts = [], hidden = new Set(), dark = look.background === 'dark', tool = 'pan', marks = [], hover = null, view = { k: 1, x: 0, y: 0 }, box0 = null, origin = [0, 0], name = opts.name || 'drawing.dxf', raf = 0;
    var cmd = LG.commandBar('Drawing tools'), box = el('section', 'lg-dxf'), body = el('div', 'lg-dxf-body'), panel = el('aside', 'lg-dxf-layers'), wrap = el('div', 'lg-dxf-view'), cv = el('canvas'), status = el('div', 'lg-mm-status'), file = el('input'), ctx = cv.getContext('2d');
    file.type = 'file'; file.accept = '.dxf'; file.hidden = true; status.setAttribute('role', 'status'); panel.setAttribute('aria-label', 'Layers'); wrap.tabIndex = 0; wrap.setAttribute('aria-label', 'Drawing. Arrows pan, plus and minus zoom, F fits.');
    if (opts.height) body.style.height = opts.height + 'px';
    wrap.append(cv); body.append(panel, wrap); box.append(cmd.el, body, status, file); host.textContent = ''; host.append(box); panel.hidden = look.layers === false;
    var tab = el('button', 'lg-dxf-tab', '\u203A Layers'); tab.type = 'button'; tab.setAttribute('aria-label', 'Show the layer pane'); tab.hidden = !panel.hidden; body.insertBefore(tab, wrap);
    function setPanel(open) { panel.hidden = !open; tab.hidden = open; bLayers.setAttribute('aria-pressed', String(open)); resize(); }
    tab.addEventListener('click', function () { setPanel(true); });
    function say(t) { status.textContent = t || ''; }
    var bPan = cmd.button('Pan', 'select', function () { setTool('pan'); }), bMeasure = cmd.button('Measure', null, function () { setTool('measure'); }, 'Measure');
    var bLayers = cmd.button('Layers', 'pages', function () { setPanel(panel.hidden); }, 'Layers'), bDark = cmd.button('Dark background', null, function () { dark = !dark; bDark.setAttribute('aria-pressed', String(dark)); layers(); paint(); }, 'Dark');
    if (look.layers === undefined && host.clientWidth && host.clientWidth <= 640) setPanel(false);
    cmd.group([cmd.button('Open a DXF', 'open', function () { file.value = ''; file.click(); }, 'Open'), cmd.button('Download a picture', 'download', save)]);
    cmd.group([bPan, bMeasure]); cmd.group([bLayers, bDark]);
    cmd.group([cmd.button('Zoom out', 'minus', function () { zoom(1 / 1.3); }), cmd.button('Zoom in', 'plus', function () { zoom(1.3); }), cmd.button('Fit drawing', 'fit', fit)]).classList.add('is-end');
    bLayers.setAttribute('aria-pressed', String(!panel.hidden)); bDark.setAttribute('aria-pressed', String(dark));
    function setTool(t) { tool = t; marks = []; hover = null; bPan.setAttribute('aria-pressed', String(t === 'pan')); bMeasure.setAttribute('aria-pressed', String(t === 'measure')); box.dataset.tool = t; if (t === 'measure') say('Click two points. Ends of lines snap.'); paint(); }

    function load(data, label) {
      try {
        var text = typeof data === 'string' ? data : new TextDecoder('utf-8').decode(data);
        var d = LG.parseDxf(text); if (!d.items.length) throw new Error('No drawing was found in model space.');
        draw0 = d; name = label || name; hidden = new Set(Object.keys(d.layers).filter(function (n) { return !d.layers[n].on; })); marks = [];
        build(); layers(); fit();
        var miss = Object.keys(d.skipped).map(function (k) { return d.skipped[k] + ' ' + k; });
        say(name + ' \u00B7 ' + d.items.length.toLocaleString() + ' items' + (miss.length ? ' \u00B7 not shown: ' + miss.join(', ') : '') + (d.cut ? ' \u00B7 too large, only part is shown' : ''));
      } catch (e) { say('Could not open this drawing: ' + e.message); }
    }
    function layerColour(n) { var l = draw0.layers[n]; return !l ? 7 : l.rgb >= 0 ? { rgb: l.rgb } : l.colour; }
    /* one path per layer and colour, measured from the middle of the drawing so survey coordinates stay sharp */
    function build() {
      var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      function grow(p) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
      draw0.items.forEach(function (it) { if (it.pts) it.pts.forEach(grow); else { grow([it.x, it.y]); grow([it.x + it.h * it.text.length * 0.6 * (1 - it.ax), it.y + it.h]); } });
      box0 = [x0, y0, x1, y1]; origin = [(x0 + x1) / 2, (y0 + y1) / 2];
      var map = new Map(); texts = [];
      draw0.items.forEach(function (it) {
        if (!it.pts) return texts.push(it);
        var key = it.layer + '|' + JSON.stringify(it.colour) + '|' + it.fill, g = map.get(key);
        if (!g) map.set(key, g = { layer: it.layer, colour: it.colour, fill: it.fill, path: new Path2D() });
        it.pts.forEach(function (p, i) { g.path[i ? 'lineTo' : 'moveTo'](p[0] - origin[0], p[1] - origin[1]); });
      });
      groups = Array.from(map.values());
    }
    function layers() {
      panel.textContent = ''; if (!draw0) return;
      var names = Array.from(new Set(Object.keys(draw0.layers).concat(draw0.items.map(function (i) { return i.layer; })))).sort();
      var top = el('div', 'lg-dxf-ph'), shut = el('button', 'lg-dxf-shut', '\u2039'); shut.type = 'button'; shut.setAttribute('aria-label', 'Collapse the layer pane'); shut.title = 'Collapse'; shut.addEventListener('click', function () { setPanel(false); }); top.append(el('b', null, 'Layers'), shut); panel.append(top);
      var head = el('div', 'lg-dxf-all');
      [['Show all', function () { hidden.clear(); }], ['Hide all', function () { hidden = new Set(names); }]].forEach(function (a) { var b = el('button', 'lg-mm-btn', a[0]); b.type = 'button'; b.addEventListener('click', function () { a[1](); layers(); paint(); }); head.append(b); });
      panel.append(head);
      names.forEach(function (n) {
        var row = el('label'), c = el('input'), sw = el('i'); c.type = 'checkbox'; c.checked = !hidden.has(n); sw.style.background = css(layerColour(n), dark);
        c.addEventListener('change', function () { if (c.checked) hidden.delete(n); else hidden.add(n); paint(); });
        row.append(c, sw, el('span', null, n)); panel.append(row);
      });
    }
    function toScreen(p) { return [(p[0] - origin[0]) * view.k + view.x, -(p[1] - origin[1]) * view.k + view.y]; }
    function toWorld(s) { return [(s[0] - view.x) / view.k + origin[0], -(s[1] - view.y) / view.k + origin[1]]; }
    function fit() { if (!box0) return; var W = wrap.clientWidth, H = wrap.clientHeight, w = box0[2] - box0[0] || 1, h = box0[3] - box0[1] || 1; view.k = 0.92 * Math.min(W / w, H / h); view.x = W / 2; view.y = H / 2; paint(); }
    function zoom(f, sx, sy) { if (sx === undefined) { sx = wrap.clientWidth / 2; sy = wrap.clientHeight / 2; } var k = Math.max(1e-7, Math.min(1e7, view.k * f)), r = k / view.k; view.x = sx - (sx - view.x) * r; view.y = sy - (sy - view.y) * r; view.k = k; paint(); }
    function pan(dx, dy) { view.x -= dx; view.y -= dy; paint(); }
    function paint() { if (!raf) raf = requestAnimationFrame(render); }
    function render() {
      raf = 0;
      var W = wrap.clientWidth, H = wrap.clientHeight, r = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = dark ? '#1b1d22' : '#ffffff'; ctx.fillRect(0, 0, cv.width, cv.height);
      if (!draw0) return;
      ctx.setTransform(view.k * r, 0, 0, -view.k * r, view.x * r, view.y * r); ctx.lineWidth = 1.1 / view.k; ctx.lineCap = ctx.lineJoin = 'round';
      groups.forEach(function (g) {
        if (hidden.has(g.layer)) return;
        var c = css(g.colour === null ? layerColour(g.layer) : g.colour, dark); ctx.strokeStyle = ctx.fillStyle = c;
        if (g.fill) { ctx.globalAlpha = 0.35; ctx.fill(g.path, 'evenodd'); ctx.globalAlpha = 1; }
        ctx.stroke(g.path);
      });
      texts.forEach(function (t) {
        if (hidden.has(t.layer) || t.h * view.k < 3) return;
        var s = toScreen([t.x, t.y]); if (s[0] < -W || s[0] > 2 * W || s[1] < -H || s[1] > 2 * H) return;
        var px = t.h * view.k * 1.35, lines = t.text.split('\n'), step = px * 1.15, total = step * (lines.length - 1) + t.h * view.k;
        ctx.setTransform(r, 0, 0, r, s[0] * r, s[1] * r); ctx.rotate(-t.rot); ctx.fillStyle = css(t.colour === null ? layerColour(t.layer) : t.colour, dark); ctx.font = px + 'px Arial, sans-serif'; ctx.textAlign = t.ax === 0.5 ? 'center' : t.ax === 1 ? 'right' : 'left';
        /* a single line sits on its baseline; a block hangs from the chosen anchor */
        var first = t.ay === 1 ? t.h * view.k : t.ay === 0.5 ? t.h * view.k - total / 2 : t.h * view.k - total;
        lines.forEach(function (l, i) { ctx.fillText(l, 0, first + i * step); });
      });
      ctx.setTransform(r, 0, 0, r, 0, 0);
      var pts = marks.concat(marks.length === 1 && hover ? [hover] : []).map(toScreen);
      if (tool === 'measure') {
        ctx.strokeStyle = ctx.fillStyle = '#e8590c'; ctx.lineWidth = 2;
        if (pts.length === 2) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.stroke(); }
        pts.concat(hover ? [toScreen(hover)] : []).forEach(function (p) { ctx.strokeRect(p[0] - 4, p[1] - 4, 8, 8); });
      }
    }
    function snap(s) {
      var best = null, d = 100;
      draw0.items.forEach(function (it) { if (!it.pts || hidden.has(it.layer)) return; for (var i = 0; i < it.pts.length; i++) { var q = toScreen(it.pts[i]), e = (q[0] - s[0]) * (q[0] - s[0]) + (q[1] - s[1]) * (q[1] - s[1]); if (e < d) { d = e; best = it.pts[i]; } } });
      return best || toWorld(s);
    }
    function local(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    var touches = new Map(), moved = 0;
    cv.addEventListener('pointerdown', function (e) { if (e.button === 2) return; e.preventDefault(); wrap.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch (x) {} if (!touches.size) moved = 0; touches.set(e.pointerId, local(e)); });
    cv.addEventListener('pointermove', function (e) {
      var p = local(e), was = touches.get(e.pointerId);
      if (!was) { if (tool === 'measure' && draw0) { hover = snap(p); paint(); } return; }
      var others = Array.from(touches.entries()).filter(function (t) { return t[0] !== e.pointerId; });
      moved += Math.abs(p[0] - was[0]) + Math.abs(p[1] - was[1]);
      if (others.length) { var o = others[0][1], a = Math.hypot(was[0] - o[0], was[1] - o[1]), b = Math.hypot(p[0] - o[0], p[1] - o[1]); if (a) zoom(b / a, (p[0] + o[0]) / 2, (p[1] + o[1]) / 2); pan((was[0] - p[0]) / 2, (was[1] - p[1]) / 2); }
      else pan(was[0] - p[0], was[1] - p[1]);
      touches.set(e.pointerId, p);
    });
    function lift(e) {
      if (!touches.delete(e.pointerId) || e.type !== 'pointerup' || tool !== 'measure' || !draw0 || moved > 6 || e.button !== 0) return;
      if (marks.length === 2) marks = [];
      marks.push(snap(local(e))); paint();
      if (marks.length === 2) { var dx = marks[1][0] - marks[0][0], dy = marks[1][1] - marks[0][1]; say('Distance ' + length(Math.hypot(dx, dy), draw0.units) + ' \u00B7 across ' + length(Math.abs(dx), draw0.units) + ' \u00B7 up ' + length(Math.abs(dy), draw0.units)); }
    }
    cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
    LG.wheel(wrap, { pan: pan, zoom: function (f, cx, cy) { var r = cv.getBoundingClientRect(); zoom(f, cx - r.left, cy - r.top); } });
    wrap.addEventListener('keydown', function (e) {
      var k = e.key, step = 60;
      if (k === '+' || k === '=') zoom(1.25); else if (k === '-') zoom(0.8); else if (k === 'f' || k === 'F') fit(); else if (k === 'Escape') { marks = []; paint(); }
      else if (k === 'ArrowLeft') pan(-step, 0); else if (k === 'ArrowRight') pan(step, 0); else if (k === 'ArrowUp') pan(0, -step); else if (k === 'ArrowDown') pan(0, step); else return;
      e.preventDefault();
    });
    file.addEventListener('change', function () { var f = file.files[0]; if (!f) return; if (f.size > 40e6) return say(f.name + ' is over 40 MB.'); say('Opening\u2026'); f.arrayBuffer().then(function (b) { load(b, f.name); }); });
    function save() { if (!draw0) return; cancelAnimationFrame(raf); render(); cv.toBlob(function (b) { var u = URL.createObjectURL(b), a = el('a'); a.href = u; a.download = name.replace(/\.dxf$/i, '') + '.png'; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); }); }
    var sized = false;
    function resize() { if (draw0 && !sized && wrap.clientWidth) { sized = true; fit(); } else paint(); }
    if (window.ResizeObserver) new ResizeObserver(resize).observe(wrap);
    setTool('pan'); say('Open a DXF drawing to start.');
    var api = { el: box, open: load, fit: fit, zoom: zoom, setTool: setTool, toScreen: toScreen, view: view, info: function () { return draw0 && { items: draw0.items.length, units: draw0.units, skipped: draw0.skipped, hidden: Array.from(hidden) }; } };
    host.__lgDxf = api;
    if (opts.data) load(opts.data, name); else if (opts.src) fetch(opts.src).then(function (r) { if (!r.ok) throw new Error('The file could not be fetched (' + r.status + ')'); return r.arrayBuffer(); }).then(function (b) { load(b, name); }).catch(function (e) { say(e.message); });
    return api;
  };
})();

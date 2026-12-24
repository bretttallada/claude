
/* ================= Whiteboard =================
   LG.whiteboard(host, { data: { diagram, items }, readOnly, save(changes, data), onChange(data, changes) })
   Positions and sizes are board units. Zoom changes --k, so text is laid out again and never scaled. */
(function () {
  var LG = window.LitquidGlass, NS = 'http://www.w3.org/2000/svg';
  var MAX = 2000, MAXPTS = 2000, MIN_K = 0.25, MAX_K = 4;
  var FIELDS = ['id', 'diagram', 'type', 'x', 'y', 'w', 'h', 'order', 'text', 'colour', 'style', 'points', 'from', 'to', 'group', 'locked'];
  var TOOLS = [['select', 'Select and move', 'V', 'M5 3l14 8-6 1.5-2.5 6z'], ['hand', 'Hand (pan)', 'H', 'M8 12V5.5a1.5 1.5 0 013 0V11 4.500a1.500 1.500 0 013 0V11 6a1.500 1.500 0 013 0v8a7 7 0 01-7 7c-3 0-4-1.500-7-7a1.500 1.500 0 012.500-1.500z'],
    ['pen', 'Pen', 'P', 'M4 20l1-4L16 5l3 3L8 19z M14 7l3 3'], ['highlight', 'Highlighter', 'M', 'M9 15l-3 3v2h5l2-2 M9 15l8-11 4 3-8 11z M3 22h18'],
    ['eraser', 'Eraser', 'E', 'M8 20l-5-5L14 4l7 7-9 9z M8 9l7 7 M12 20h9'], ['note', 'Sticky note', 'N', 'M4 4h16v10l-6 6H4z M14 20v-6h6'],
    ['text', 'Text', 'T', 'M5 7V5h14v2 M12 5v14 M9 19h6'], ['shape', 'Shape', 'R', 'M3 4h11v10H3z M15 21a5 5 0 110-10 5 5 0 010 10z'],
    ['connector', 'Connector', 'C', 'M5 19L19 5 M10 5h9v9'], ['frame', 'Frame', 'F', 'M7 2v20 M17 2v20 M2 7h20 M2 17h20'], ['image', 'Image', 'I', 'M3 5h18v14H3z M3 17l5-5 4 4 3-3 6 5 M16 9h.01'], ['table', 'Table', 'G', 'M3 4h18v16H3z M3 10h18 M3 15h18 M10 4v16']];
  var SHAPES = [['rect', 'Rectangle'], ['ellipse', 'Ellipse'], ['diamond', 'Diamond'], ['triangle', 'Triangle']];
  var TYPES = ['pen', 'highlight', 'note', 'text', 'rect', 'ellipse', 'diamond', 'triangle', 'connector', 'frame', 'image', 'table'];
  var STYLE = { op: [0, 1], sw: [1, 40], size: [8, 96], bold: [0, 1], align: ['left', 'center', 'right'], fill: [0, 1], path: ['straight', 'elbow'], arrows: ['end', 'both', 'none'] };
  var IMG = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/;
  var DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
  var HEX = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function svg(tag, a) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); return e; }
  function icon(d) { var s = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); s.append(svg('path', { d: d })); return s; }
  function str(v, n) { return v == null ? '' : String(v).slice(0, n || 200); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function num(v, lo, hi, d) { v = Number(v); return isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v * 10) / 10)) : d; }
  var seq = 0;
  function newId(p) { return p + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5); }
  function colour(v) { v = str(v, 32).trim(); return /^(#[0-9a-f]{6}|[1-8])$/i.test(v) ? v : ''; }
  function css(c, d) { return !c ? d : c.length === 1 ? 'var(--lg-s' + c + ')' : c; }
  function download(name, blob) { var u = URL.createObjectURL(blob), a = el('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); }
  function style(v) {
    var out = {};
    if (typeof v === 'string') try { v = JSON.parse(v || '{}'); } catch (e) { v = {}; }
    for (var k in STYLE) if (v && v[k] != null) {
      if (typeof STYLE[k][0] === 'string') { if (STYLE[k].indexOf(v[k]) >= 0) out[k] = v[k]; }
      else out[k] = num(v[k], STYLE[k][0], STYLE[k][1], STYLE[k][0]);
    }
    return out;
  }
  function parsePts(s) { var a = String(s || '').split(/[ ,]+/).map(Number), p = []; for (var i = 0; i + 1 < a.length && p.length < MAXPTS; i += 2) if (isFinite(a[i]) && isFinite(a[i + 1])) p.push([a[i], a[i + 1]]); return p; }
  function writePts(p) { return p.map(function (q) { return Math.round(q[0] * 10) / 10 + ',' + Math.round(q[1] * 10) / 10; }).join(' '); }
  /* Ramer-Douglas-Peucker */
  function thin(p, tol) {
    if (p.length < 3) return p;
    var a = p[0], b = p[p.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), far = 0, at = 0;
    for (var i = 1; i < p.length - 1; i++) { var d = len ? Math.abs((p[i][0] - a[0]) * dy - (p[i][1] - a[1]) * dx) / len : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]); if (d > far) { far = d; at = i; } }
    return far <= tol ? [a, b] : thin(p.slice(0, at + 1), tol).slice(0, -1).concat(thin(p.slice(at), tol));
  }
  function stroke(p) {
    if (!p.length) return '';
    var d = 'M' + p[0][0] + ' ' + p[0][1];
    if (p.length < 3) return d + 'L' + p[p.length - 1][0] + ' ' + p[p.length - 1][1];
    for (var i = 1; i < p.length - 1; i++) d += 'Q' + p[i][0] + ' ' + p[i][1] + ' ' + (p[i][0] + p[i + 1][0]) / 2 + ' ' + (p[i][1] + p[i + 1][1]) / 2;
    return d + 'L' + p[p.length - 1][0] + ' ' + p[p.length - 1][1];
  }
  function outline(t, w, h) {
    if (t === 'ellipse') return 'M0 ' + h / 2 + 'A' + w / 2 + ' ' + h / 2 + ' 0 1 1 ' + w + ' ' + h / 2 + 'A' + w / 2 + ' ' + h / 2 + ' 0 1 1 0 ' + h / 2 + 'Z';
    if (t === 'diamond') return 'M' + w / 2 + ' 0L' + w + ' ' + h / 2 + 'L' + w / 2 + ' ' + h + 'L0 ' + h / 2 + 'Z';
    if (t === 'triangle') return 'M' + w / 2 + ' 0L' + w + ' ' + h + 'L0 ' + h + 'Z';
    return 'M0 0H' + w + 'V' + h + 'H0Z';
  }
  /* Where the line from an object's centre towards q leaves its box. */
  function edge(n, q) {
    var cx = n.x + n.w / 2, cy = n.y + n.h / 2, dx = q[0] - cx, dy = q[1] - cy;
    if (!dx && !dy) return [cx, cy];
    var ax = Math.abs(dx) / (n.w / 2 || 1), ay = Math.abs(dy) / (n.h / 2 || 1);
    var t = n.type === 'ellipse' ? 1 / Math.hypot(ax, ay) : n.type === 'diamond' ? 1 / (ax + ay) : 1 / Math.max(ax, ay);
    return [cx + dx * Math.min(1, t), cy + dy * Math.min(1, t)];
  }
  /* The points a connector passes through. */
  function route(c, map) {
    var p = parsePts(c.points), a = map.get(c.from), b = map.get(c.to);
    var s = a ? [a.x + a.w / 2, a.y + a.h / 2] : p[0] || [c.x, c.y], e = b ? [b.x + b.w / 2, b.y + b.h / 2] : p[1] || p[0] || [c.x, c.y];
    if (style(c.style).path !== 'elbow') return [a ? edge(a, e) : s, b ? edge(b, s) : e];
    if (Math.abs(e[0] - s[0]) >= Math.abs(e[1] - s[1])) {
      var mx = (s[0] + e[0]) / 2, p0 = a ? edge(a, [e[0], s[1]]) : s, p1 = b ? edge(b, [s[0], e[1]]) : e;
      return [p0, [mx, p0[1]], [mx, p1[1]], p1];
    }
    var my = (s[1] + e[1]) / 2, q0 = a ? edge(a, [s[0], e[1]]) : s, q1 = b ? edge(b, [e[0], s[1]]) : e;
    return [q0, [q0[0], my], [q1[0], my], q1];
  }
  function line(p) { return p.map(function (q, i) { return (i ? 'L' : 'M') + q[0] + ' ' + q[1]; }).join(''); }
  function head(tip, from, sw) {
    var a = Math.atan2(tip[1] - from[1], tip[0] - from[0]), l = 7 + sw * 2;
    function at(da) { return (tip[0] - Math.cos(a + da) * l) + ' ' + (tip[1] - Math.sin(a + da) * l); }
    return 'M' + at(0.45) + 'L' + tip[0] + ' ' + tip[1] + 'L' + at(-0.45);
  }
  function heads(c, p, sw) {
    var a = style(c.style).arrows || 'end';
    return a === 'none' ? '' : head(p[p.length - 1], p[p.length - 2], sw) + (a === 'both' ? head(p[0], p[1], sw) : '');
  }
  function middle(p) { var i = Math.floor((p.length - 1) / 2); return [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2]; }

  /* A scene is a saved view: the board point in the middle and the zoom. */
  function cleanScenes(list) {
    var seen = new Set();
    return (Array.isArray(list) ? list : []).slice(0, 50).map(function (v, i) {
      v = v || {};
      var id = str(v.id).trim() || 'v' + i; while (seen.has(id)) id += '_'; seen.add(id);
      var k = Number(v.k);
      return { id: id, name: str(v.name, 80).trim() || 'Scene ' + (i + 1), x: num(v.x, -1e5, 1e5, 0), y: num(v.y, -1e5, 1e5, 0), k: isFinite(k) ? Math.max(MIN_K, Math.min(MAX_K, k)) : 1 };
    });
  }
  function parseScenes(v) { if (typeof v === 'string') try { v = JSON.parse(v); } catch (e) { v = []; } return cleanScenes(v); }

  /* Imported data is data only: every field is checked, unknown ones dropped. */
  function clean(rows) {
    var problems = [], items = [], by = new Map();
    if (!Array.isArray(rows)) return { items: items, problems: ['The JSON needs an "items" list.'] };
    if (rows.length > MAX) problems.push('Only the first ' + MAX + ' objects are used.');
    rows.slice(0, MAX).forEach(function (r, i) {
      r = r || {};
      var id = str(r.id).trim(), t = str(r.type, 20), at = 'Object ' + (i + 1) + ': ';
      if (!id || by.has(id)) { problems.push(at + 'missing or repeated id, skipped.'); return; }
      if (TYPES.indexOf(t) < 0) { problems.push(at + 'unknown type "' + t + '", skipped.'); return; }
      var st = style(r.style);
      var n = { id: id, diagram: '', type: t, x: num(r.x, -1e5, 1e5, 0), y: num(r.y, -1e5, 1e5, 0), w: num(r.w, 0, 2e4, 100), h: num(r.h, 0, 2e4, 100), order: num(r.order, -1e6, 1e6, i), text: str(r.text, 4000), colour: colour(r.colour), style: Object.keys(st).length ? JSON.stringify(st) : '', points: writePts(parsePts(r.points)), from: str(r.from), to: str(r.to), group: str(r.group), locked: r.locked === true || r.locked === 'true' };
      if (t === 'image') { var src = str(r.src || (/^data:/.test(n.points) ? n.points : ''), 3e6); if (!IMG.test(src)) { src = str(r.points, 3e6); } if (!IMG.test(src)) { problems.push(at + 'the picture is not an embedded PNG, JPEG, WebP or GIF, skipped.'); return; } n.points = src; }
      if (t === 'table') { var data; try { data = JSON.parse(String(r.points)); } catch (e) { problems.push(at + 'the table could not be read, skipped.'); return; } n.points = JSON.stringify(LG.tables.clean(data)); }
      by.set(id, n); items.push(n);
    });
    items.forEach(function (n) {
      ['from', 'to'].forEach(function (k) { if (!n[k]) return; var o = by.get(n[k]); if (n.type !== 'connector' || !o || o.type === 'connector') { problems.push('A connector end "' + n[k] + '" goes nowhere.'); n[k] = ''; } });
    });
    return { items: items, problems: problems };
  }

  function bounds(list, map) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    list.forEach(function (n) {
      var p = n.type === 'connector' ? route(n, map) : [[n.x, n.y], [n.x + n.w, n.y + n.h]];
      p.forEach(function (q) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
    });
    return list.length ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: 400, h: 300 };
  }

  var PAPER = { bg: '#ffffff', surface: '#ffffff', fg: '#111111', muted: '#44444c', series: HEX };
  /* A standalone SVG of the objects given, in the theme's colours or, for printing, on white. */
  function toSVG(list, map, T) {
    T = T || PAPER;
    var b = bounds(list, map), pad = 24, ctx = document.createElement('canvas').getContext('2d');
    function x(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function mix(c, t, under) { var v = parseInt(c.slice(1), 16), u = parseInt(under.slice(1), 16); return '#' + [16, 8, 0].map(function (s) { return ('0' + Math.round(((v >> s) & 255) * t + ((u >> s) & 255) * (1 - t)).toString(16)).slice(-2); }).join(''); }
    function hex(c, d) { return !c ? d : c.length === 1 ? T.series[c - 1] : c; }
    function text(n, size, align, fill, top, bold) {
      if (!n.text) return '';
      ctx.font = (bold ? '700 ' : '400 ') + size + 'px sans-serif';
      var max = Math.max(20, n.w - 20), lines = [];
      n.text.split('\n').forEach(function (par) {
        var cur = '';
        par.split(' ').forEach(function (word) {
          var next = cur ? cur + ' ' + word : word;
          if (ctx.measureText(next).width <= max) { cur = next; return; }
          if (cur) lines.push(cur);
          cur = '';
          Array.from(word).forEach(function (ch) { if (cur && ctx.measureText(cur + ch).width > max) { lines.push(cur); cur = ''; } cur += ch; });
        });
        lines.push(cur);
      });
      var lh = size * 1.3, y = top ? n.y + 10 : n.y + (n.h - lines.length * lh) / 2, tx = align === 'left' ? n.x + 10 : align === 'right' ? n.x + n.w - 10 : n.x + n.w / 2;
      return lines.map(function (l, i) { return '<text x="' + tx + '" y="' + (y + lh * i + size) + '" font-family="sans-serif" font-size="' + size + '"' + (bold ? ' font-weight="700"' : '') + ' fill="' + fill + '" text-anchor="' + (align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle') + '">' + x(l) + '</text>'; }).join('');
    }
    function rank(n) { return n.type === 'frame' ? 0 : n.type === 'connector' ? 1 : 2; }
    var sorted = list.slice().sort(function (a, c) { return rank(a) - rank(c) || a.order - c.order; });
    var body = sorted.map(function (n) {
      var s = style(n.style), c = hex(n.colour, n.type === 'pen' ? T.fg : T.muted), sw = s.sw || (n.type === 'highlight' ? 16 : n.type === 'pen' ? 3 : 2);
      function path(d, extra) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '/>'; }
      if (n.type === 'pen' || n.type === 'highlight') return '<g transform="translate(' + n.x + ' ' + n.y + ')">' + path(stroke(parsePts(n.points)), n.type === 'highlight' ? ' opacity="0.4"' : '') + '</g>';
      if (n.type === 'connector') {
        var p = route(n, map), m = middle(p);
        return path(line(p) + heads(n, p, sw)) + (n.text ? '<text x="' + m[0] + '" y="' + (m[1] - 6) + '" font-family="sans-serif" font-size="13" text-anchor="middle" fill="' + T.fg + '" stroke="' + T.bg + '" stroke-width="4" paint-order="stroke">' + x(n.text) + '</text>' : '');
      }
      if (n.type === 'table') {
        var tb = JSON.parse(n.points), cells = LG.tables.shown(tb), cw = n.w / (tb.columns.length || 1), rows = [tb.columns.map(function (c) { return c.name; })].concat(cells).slice(0, Math.max(1, Math.floor((n.h - 28) / 22)));
        return '<rect x="' + n.x + '" y="' + n.y + '" width="' + n.w + '" height="' + n.h + '" rx="6" fill="' + T.surface + '" stroke="' + T.muted + '"/><text x="' + (n.x + 8) + '" y="' + (n.y + 18) + '" font-family="sans-serif" font-size="13" font-weight="700" fill="' + T.fg + '">' + x(tb.name) + '</text>' +
          rows.map(function (row, i) { var y = n.y + 28 + i * 22; return '<path d="M' + n.x + ' ' + y + 'h' + n.w + '" stroke="' + T.muted + '" stroke-width="0.5"/>' + row.map(function (v, j) { return '<text x="' + (n.x + 8 + j * cw) + '" y="' + (y + 15) + '" font-family="sans-serif" font-size="12"' + (i ? '' : ' font-weight="700"') + ' fill="' + T.fg + '">' + x(String(v).length > (cw - 12) / 7 ? String(v).slice(0, Math.max(1, Math.floor((cw - 12) / 7) - 1)) + '\u2026' : String(v)) + '</text>'; }).join(''); }).join('');
      }
      if (n.type === 'image') return '<image x="' + n.x + '" y="' + n.y + '" width="' + n.w + '" height="' + n.h + '" preserveAspectRatio="none" href="' + n.points + '"/>';
      var rect = 'x="' + n.x + '" y="' + n.y + '" width="' + n.w + '" height="' + n.h + '"';
      if (n.type === 'frame') return '<rect ' + rect + ' rx="10" fill="none" stroke="' + T.muted + '"/><text x="' + n.x + '" y="' + (n.y - 6) + '" font-family="sans-serif" font-size="13" font-weight="700" fill="' + T.fg + '">' + x(n.text) + '</text>';
      if (n.type === 'note') return '<rect ' + rect + ' rx="6" fill="' + mix(hex(n.colour, T.series[3]), 0.35, '#ffffff') + '"/>' + text(n, s.size || 15, s.align || 'left', '#111111', true, s.bold);
      if (n.type === 'text') return text(n, s.size || 18, s.align || 'left', n.colour ? mix(c, 0.45, T.fg) : T.fg, true, s.bold);
      return '<path transform="translate(' + n.x + ' ' + n.y + ')" d="' + outline(n.type, n.w, n.h) + '" fill="' + (s.fill === 0 ? 'none' : mix(c, 0.16, T.surface)) + '" stroke="' + c + '" stroke-width="' + sw + '" stroke-linejoin="round"/>' + text(n, s.size || 14, s.align || 'center', T.fg, false, s.bold);
    }).map(function (h, i) {
      /* only the fill fades: the first shape drawn for the object is its background */
      var n = sorted[i], op = style(n.style).op;
      if (op == null || op >= 1) return h;
      if (n.type === 'image') return h.replace('<image ', '<image opacity="' + op + '" ');
      if (n.type === 'note' && op < 0.55) h = h.split('fill="#111111"').join('fill="' + T.fg + '"');
      return h.replace(/<(rect|path)( [^>]*?fill="(?!none))/, '<$1 fill-opacity="' + op + '"$2');
    }).join('');
    var W = Math.ceil(b.w + pad * 2), H = Math.ceil(b.h + pad * 2);
    return { w: W, h: H, text: '<svg xmlns="' + NS + '" width="' + W + '" height="' + H + '" viewBox="' + (b.x - pad) + ' ' + (b.y - pad) + ' ' + W + ' ' + H + '"><rect x="' + (b.x - pad) + '" y="' + (b.y - pad) + '" width="' + W + '" height="' + H + '" fill="' + T.bg + '"/>' + body + '</svg>' };
  }

  LG.whiteboard = function (host, opts) {
    if (host.__lgWhiteboard) return host.__lgWhiteboard;
    opts = opts || {};
    var data, map = new Map(), els = new Map(), sel = new Set(), tool = 'select', shapeKind = 'rect', snapOn = true, space = false;
    var defaults = { pen: { sw: 3 }, highlight: { sw: 16 }, note: { colour: '4', size: 15 }, text: { size: 18 }, shape: { fill: 1, sw: 2 }, connector: { path: 'straight', arrows: 'end', sw: 2 }, frame: {} };
    var undo = [], redo = [], clip = [], readOnly = !!opts.readOnly, editing = null, epoch = 0, op = null, lastK = 0, touches = new Map(), pinch = null, pencil = false, penDown = null;

    var picker2 = el('div', 'lg-wb-picker');
    var rootEl = el('div', 'lg-mm lg-wb'); rootEl.setAttribute('data-lit', 'card'); rootEl.setAttribute('data-lit-frost', '16');
    var bar = el('div', 'lg-mm-bar'), title = el('h3', 'lg-mm-title'), tools = el('div', 'lg-mm-tools');
    tools.setAttribute('role', 'toolbar'); tools.setAttribute('aria-label', 'Whiteboard');
    var main = el('div', 'lg-wb-main'), rail = el('div', 'lg-wb-rail'), cv = el('div', 'lg-mm-cv'), layer = el('div', 'lg-wb-layer'), wires = svg('svg', { 'class': 'lg-wb-wires' });
    rail.setAttribute('role', 'toolbar'); rail.setAttribute('aria-label', 'Tools'); rail.setAttribute('aria-orientation', 'vertical');
    cv.tabIndex = 0; cv.setAttribute('role', 'application'); cv.setAttribute('aria-label', 'Board. Press a tool letter, then Enter to place it in the middle.');
    var ctx = el('div', 'lg-wb-ctx'), zoomBox = el('div', 'lg-mm-zoom'), marquee = el('div', 'lg-fc-marquee'), guides = el('div', 'lg-fc-guides'), handles = el('div', 'lg-wb-handles');
    ctx.setAttribute('role', 'toolbar'); ctx.setAttribute('aria-label', 'Options'); marquee.hidden = true;
    var panel = el('div', 'lg-mm-panel'), status = el('span', 'lg-mm-status'); panel.hidden = true; status.setAttribute('role', 'status');
    var help = el('p', 'lg-mm-help', 'Double-click for a sticky note, then click + to add the next one. Type to edit. Scroll to move, Ctrl + scroll to zoom. Tab moves between objects, Escape returns to the board.');
    var file = el('input'); file.type = 'file'; file.hidden = true;
    var picker = el('input'); picker.type = 'file'; picker.accept = 'image/png,image/jpeg,image/webp,image/gif'; picker.hidden = true;
    var frames = el('select', 'lg-mm-btn lg-fc-kind'); frames.setAttribute('aria-label', 'Go to frame');

    function button(label, content, fn, cls) {
      var b = el('button', cls || 'lg-mm-btn'); b.type = 'button'; b.setAttribute('aria-label', label); b.title = label;
      if (typeof content === 'string') b.textContent = content; else if (content) b.append(content);
      b.addEventListener('click', fn); return b;
    }
    var toolButtons = {};
    TOOLS.forEach(function (t) {
      var b = button(t[1] + ' (' + t[2] + ')', icon(t[3]), function (e) {
        setTool(t[0]);
        if (t[0] === 'table') tableMenu(); else if (t[0] === 'image') { picker.value = ''; picker.click(); } else if (e.detail === 0) placeAtCentre();
      }, 'lg-wb-tool');
      b.dataset.tool = t[0]; toolButtons[t[0]] = b;
      if (readOnly && t[0] !== 'select' && t[0] !== 'hand') b.hidden = true;
      rail.append(b);
    });
    var bUndo = button('Undo', '\u21B6', function () { step(undo, redo); }), bRedo = button('Redo', '\u21B7', function () { step(redo, undo); });
    var bSnap = button('Snap to grid and edges', 'Snap', function () { snapOn = !snapOn; bSnap.setAttribute('aria-pressed', String(snapOn)); }); bSnap.setAttribute('aria-pressed', 'true');
    var bImport = button('Import JSON', 'Import', function () { file.value = ''; file.accept = '.json,application/json'; file.click(); });
    var bExport = button('Export', 'Export', exportPanel);
    var bList = button('Make notes from a list', 'List', listPanel);
    var bScenes = button('Saved scenes', 'Scenes', scenePanel);
    tools.append(frames, bScenes, bList, bUndo, bRedo, bSnap, bImport, bExport);
    zoomBox.append(button('Zoom in', '+', function () { view.zoom(1.2); }), button('Zoom out', '\u2212', function () { view.zoom(1 / 1.2); }), button('Fit all', '\u26F6', function () { fit(); }));
    layer.append(wires);
    cv.append(layer, guides, handles, marquee, zoomBox);
    main.append(rail, cv); bar.append(title, tools);
    rootEl.append(bar, ctx, main, picker2, panel, help, status, file, picker); host.textContent = ''; host.append(rootEl);
    if (readOnly) { bList.hidden = bUndo.hidden = bRedo.hidden = bSnap.hidden = bImport.hidden = true; }

    var view = LG.canvasView(cv, { min: MIN_K, max: MAX_K, ignore: '.lg-mm-zoom, .lg-wb-ctx', paint: paint });
    function say(t) { status.textContent = t || ''; }
    function local(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    function world(p) { var v = view.view; return [(p[0] - cv.clientWidth / 2 - v.x) / v.k, (p[1] - cv.clientHeight / 2 - v.y) / v.k]; }
    function screen(q) { var v = view.view; return [cv.clientWidth / 2 + v.x + q[0] * v.k, cv.clientHeight / 2 + v.y + q[1] * v.k]; }
    function paint(v) {
      layer.style.translate = Math.round(cv.clientWidth / 2 + v.x) + 'px ' + Math.round(cv.clientHeight / 2 + v.y) + 'px';
      if (v.k !== lastK) { lastK = v.k; layer.style.setProperty('--k', v.k); wires.style.transform = 'scale(' + v.k + ')'; }
      var g = 24 * v.k; while (g < 16) g *= 2;
      cv.style.backgroundSize = g + 'px ' + g + 'px'; cv.style.backgroundPosition = (cv.clientWidth / 2 + v.x) + 'px ' + (cv.clientHeight / 2 + v.y) + 'px';
      overlay();
    }

    /* ----- saving and history ----- */
    function index() { map = new Map(data.items.map(function (n) { return [n.id, n]; })); sel.forEach(function (i) { if (!map.has(i)) sel.delete(i); }); }
    function snap() { return copy(data.items); }
    function commit(before, what) {
      data.items.forEach(function (n) { n.diagram = data.diagram.id; });
      var old = new Map(before.map(function (n) { return [n.id, n]; })), now = new Set(data.items.map(function (n) { return n.id; }));
      var changes = { upserts: data.items.filter(function (n) { var o = old.get(n.id); return !o || FIELDS.some(function (f) { return f !== 'diagram' && o[f] !== n[f]; }); }).map(copy), deletes: before.filter(function (n) { return !now.has(n.id); }).map(function (n) { return n.id; }) };
      index(); render();
      if (!changes.upserts.length && !changes.deletes.length) return false;
      undo.push(before); if (undo.length > 50) undo.shift();
      redo.length = 0; send(before, changes, what); return true;
    }
    function send(before, changes, what) {
      if (opts.onChange) opts.onChange(copy(data), changes);
      if (!opts.save) { say(what); return; }
      var mine = epoch; say('Saving\u2026');
      Promise.resolve().then(function () { return opts.save(changes, copy(data)); }).then(function () { if (mine === epoch) say(what); }, function () {
        if (mine !== epoch) return;
        epoch++; data.items = before; undo.length = redo.length = 0; index(); render(); say('Could not save. The change was undone.');
      });
    }
    function change(what, fn) { if (readOnly) return false; var before = snap(); fn(); return commit(before, what); }
    function step(from, to) {
      if (!from.length || readOnly || editing) return;
      var before = snap(), next = from.pop(); to.push(before);
      var old = new Map(before.map(function (n) { return [n.id, n]; })), now = new Set(next.map(function (n) { return n.id; }));
      next.forEach(function (n) { var t = n.type === 'table' && LG.tables.get(JSON.parse(n.points).id); if (t) n.points = JSON.stringify(t); }); /* undo does not rewind a table's contents */
      data.items = next; index(); render();
      send(before, { upserts: next.filter(function (n) { var o = old.get(n.id); return !o || FIELDS.some(function (f) { return o[f] !== n[f]; }); }).map(copy), deletes: before.filter(function (n) { return !now.has(n.id); }).map(function (n) { return n.id; }) }, from === undo ? 'Undone' : 'Redone');
    }

    /* ----- drawing ----- */
    function sig(n) {
      var c = n.type === 'connector';
      return FIELDS.map(function (f) { return f === 'points' && n.type === 'image' ? n.points.length : n[f]; }).join('|') + (c ? JSON.stringify(route(n, map)) : '');
    }
    function name(n) { var t = n.type === 'rect' ? 'Rectangle' : n.type === 'pen' ? 'Pen stroke' : n.type === 'highlight' ? 'Highlight' : n.type === 'note' ? 'Sticky note' : n.type.charAt(0).toUpperCase() + n.type.slice(1); return t + (n.text ? ': ' + n.text.slice(0, 80) : '') + (n.locked ? ', locked' : ''); }
    function draw(n, e) {
      var s = style(n.style), t = n.type;
      e.g.textContent = '';
      var d = e.g; d.className = 'lg-wb-item is-' + t + (n.locked ? ' is-locked' : ''); d.setAttribute('aria-label', name(n));
      var st = d.style; st.cssText = ''; st.zIndex = t === 'frame' ? 0 : t === 'connector' ? 1 : 10 + e.z;
      if (n.colour) { st.setProperty('--c', css(n.colour)); d.classList.add('has-c'); }
      st.setProperty('--sw', s.sw || (t === 'highlight' ? 16 : t === 'pen' ? 3 : 2));
      if (s.op != null) { st.setProperty('--fo', s.op); d.classList.toggle('is-faint', s.op < 0.55); }
      e.wire.textContent = '';
      if (t === 'connector') {
        var p = route(n, map), m = middle(p), sw = s.sw || 2;
        e.wire.setAttribute('class', 'lg-wb-wire' + (sel.has(n.id) ? ' is-sel' : ''));
        e.wire.style.cssText = n.colour ? '--c:' + css(n.colour) : '';
        e.wire.append(svg('path', { 'class': 'is-line', d: line(p) + heads(n, p, sw), 'stroke-width': sw }), svg('path', { 'class': 'is-hit', d: line(p), 'data-id': n.id }));
        st.setProperty('--x', m[0]); st.setProperty('--y', m[1]);
        d.append(el('span', 'lg-wb-text', n.text)); return;
      }
      st.setProperty('--x', n.x); st.setProperty('--y', n.y); st.setProperty('--w', n.w); st.setProperty('--h', n.h);
      st.setProperty('--fs', s.size || (t === 'note' ? 15 : t === 'text' ? 18 : 14));
      st.textAlign = s.align || (t === 'note' || t === 'text' ? 'left' : 'center');
      if (s.bold) st.fontWeight = 700;
      if (t === 'image') { var im = el('img'); im.alt = n.text || 'Picture'; im.draggable = false; im.src = n.points; d.append(im); return; }
      if (t === 'table') { d.append(tableView(JSON.parse(n.points))); return; }
      if (t === 'pen' || t === 'highlight') {
        var g = svg('svg', { viewBox: '0 0 ' + (n.w || 1) + ' ' + (n.h || 1), preserveAspectRatio: 'none' }), path = stroke(parsePts(n.points));
        g.append(svg('path', { 'class': 'is-line', d: path }), svg('path', { 'class': 'is-hit', d: path })); d.append(g); return;
      }
      if (t === 'rect' || t === 'ellipse' || t === 'diamond' || t === 'triangle') {
        var o = svg('svg', { viewBox: '0 0 ' + (n.w || 1) + ' ' + (n.h || 1), preserveAspectRatio: 'none' });
        o.append(svg('path', { d: outline(t, n.w, n.h), 'class': s.fill === 0 ? 'is-shape is-open' : 'is-shape' })); d.append(o);
      }
      d.append(el('span', 'lg-wb-text', n.text));
    }
    function tableView(t) {
      var box = el('div', 'lg-wb-table'), tb = el('table'), head = el('tr'), cells = LG.tables.shown(t), tot = LG.tables.totals(t, cells);
      box.append(el('b', null, t.name));
      t.columns.forEach(function (c) { head.append(el('th', null, c.name)); }); tb.append(head);
      cells.slice(0, 40).forEach(function (row) { var tr = el('tr'); row.forEach(function (v) { tr.append(el('td', null, v)); }); tb.append(tr); });
      if (tot.some(Boolean)) { var f = el('tr', 'is-total'); tot.forEach(function (v) { f.append(el('td', null, v)); }); tb.append(f); }
      box.append(tb);
      if (cells.length > 40) box.append(el('small', null, (cells.length - 40) + ' more rows'));
      return box;
    }
    /* A table object follows the table of the same id wherever it is edited. */
    var follows = new Map();
    function follow() {
      var want = new Set();
      data.items.forEach(function (n) {
        if (n.type !== 'table') return;
        var id = JSON.parse(n.points).id; want.add(id);
        if (follows.has(id)) return;
        var live = LG.tables.get(id);
        if (!live) LG.tables.put(JSON.parse(n.points));
        else if (JSON.stringify(live) !== n.points) { n.points = JSON.stringify(live); if (els.has(n.id)) els.get(n.id).sig = ''; }
        follows.set(id, LG.tables.watch(id, function (t) {
          if (!rootEl.isConnected) { follows.get(id)(); follows.delete(id); return; }
          var next = JSON.stringify(t), hits = data.items.filter(function (m) { return m.type === 'table' && JSON.parse(m.points).id === id && m.points !== next; });
          if (!hits.length) return;
          hits.forEach(function (m) { m.points = next; m.text = t.name; });
          render();
          if (!readOnly) send(snap(), { upserts: hits.map(copy), deletes: [] }, 'Table updated');
        }));
      });
      follows.forEach(function (off, id) { if (!want.has(id)) { off(); follows.delete(id); } });
    }
    function tableSize(t) { return [Math.min(640, Math.max(240, t.columns.length * 100)), Math.min(440, 62 + Math.min(12, t.rows.length) * 24 + (t.columns.some(function (c) { return c.total; }) ? 24 : 0))]; }
    function addTable(t) {
      var z = tableSize(t), c = world([cv.clientWidth / 2, cv.clientHeight / 2]);
      var n = blank('table', { x: grid(c[0] - z[0] / 2), y: grid(c[1] - z[1] / 2), w: z[0], h: z[1], text: t.name, points: JSON.stringify(t) });
      if (add(n, 'Table added')) { setTool('select'); select([n.id]); els.get(n.id).g.focus({ preventScroll: true }); }
      return n.id;
    }
    function newTable() {
      return LG.tables.clean({ name: 'Table', columns: [{ key: 'a', name: 'Item' }, { key: 'b', name: 'Qty', type: 'number' }, { key: 'c', name: 'Price', type: 'number' }], rows: [{}, {}, {}] });
    }
    function tableMenu() {
      var p = open('Add a table');
      p.append(button('New table', 'New table', function () { panel.hidden = true; var id = addTable(newTable()); openTable(id); }));
      var used = LG.tables.list();
      if (used.length) p.append(el('p', null, 'Or show a table this app already has:'));
      used.forEach(function (u) { p.append(button('Add ' + u.name, u.name, function () { panel.hidden = true; addTable(LG.tables.get(u.id)); })); });
      p.querySelector('.lg-mm-btn:not([aria-label="Close"])').focus();
    }
    /* The full editor, over the board. A table from a service needs opts.source(descriptor) to be editable. */
    function openTable(itemId) {
      var n = map.get(itemId); if (!n || n.type !== 'table') return;
      var t = LG.tables.get(JSON.parse(n.points).id) || JSON.parse(n.points);
      var p = open('Table'), box = el('div'), src = t.source && opts.source ? opts.source(t.source) : null;
      p.classList.add('is-wide'); p.append(box);
      LG.sheet(box, { table: t, source: src, readOnly: readOnly || n.locked || !!(t.source && !src) });
      box.__lgSheet.ready.then(function () { if (box.isConnected) box.__lgSheet.focus(); });
    }
    function render() {
      var order = data.items.slice().sort(function (a, b) { return a.order - b.order; });
      order.forEach(function (n, z) {
        var e = els.get(n.id);
        if (!e) {
          e = { g: el('div'), wire: svg('g', {}), sig: '' }; e.g.dataset.id = n.id; e.g.tabIndex = -1; e.g.setAttribute('role', 'button');
          els.set(n.id, e); layer.append(e.g); wires.append(e.wire);
        }
        var s = sig(n) + '|' + z;
        if (s !== e.sig && editing !== n.id) { e.z = z; draw(n, e); e.sig = s; }
      });
      els.forEach(function (e, id) { if (!map.has(id)) { e.g.remove(); e.wire.remove(); els.delete(id); } });
      var list = order.filter(function (n) { return n.type === 'frame'; });
      frames.textContent = ''; var o = el('option', null, 'Frames (' + list.length + ')'); o.value = ''; frames.append(o);
      list.forEach(function (f) { var p = el('option', null, f.text || 'Frame'); p.value = f.id; frames.append(p); });
      frames.hidden = !list.length;
      title.textContent = data.diagram.title;
      follow();
      mark(); bUndo.disabled = !undo.length; bRedo.disabled = !redo.length;
    }
    function chosen() { return data.items.filter(function (n) { return sel.has(n.id); }); }
    function mark() {
      var first = sel.values().next().value || (data.items[0] && data.items[0].id);
      els.forEach(function (e, id) { var on = sel.has(id); e.g.classList.toggle('is-sel', on); e.g.setAttribute('aria-pressed', String(on)); e.g.tabIndex = id === first ? 0 : -1; if (e.wire.firstChild) e.wire.setAttribute('class', 'lg-wb-wire' + (on ? ' is-sel' : '')); });
      options(); overlay();
    }
    function select(ids) { sel = new Set(ids); mark(); }
    function withGroup(id) { var n = map.get(id); return n && n.group ? data.items.filter(function (o) { return o.group === n.group; }).map(function (o) { return o.id; }) : [id]; }
    function overlay() {
      if (!data) return;
      handles.textContent = '';
      var list = chosen();
      var one = list.length === 1 && list[0];
      if (one && !readOnly && !one.locked && one.type !== 'connector' && tool === 'select' && !editing) {
        [['nw', 0, 0], ['ne', 1, 0], ['sw', 0, 1], ['se', 1, 1]].forEach(function (c) {
          var h = el('span', 'lg-wb-handle is-' + c[0]), p = screen([one.x + one.w * c[1], one.y + one.h * c[2]]);
          h.style.left = p[0] + 'px'; h.style.top = p[1] + 'px'; h.dataset.corner = c[0]; handles.append(h);
        });
        if (canGrow(one)) Object.keys(DIRS).forEach(function (dir) {
          var d = DIRS[dir], h = el('span', 'lg-wb-plus is-' + dir, '+'), p = screen([one.x + one.w * (0.5 + d[0] / 2), one.y + one.h * (0.5 + d[1] / 2)]);
          h.style.left = p[0] + d[0] * 20 + 'px'; h.style.top = p[1] + d[1] * 20 + 'px'; h.dataset.dir = dir; h.title = 'Add the next one (Ctrl + arrow key)'; handles.append(h);
        });
      }
      place();
    }
    function place() {} /* the settings bar is docked above the board */

    /* ----- context palette: only what applies to the tool or selection ----- */
    /* The palette is rebuilt after each change, so keyboard focus is put back where it was. */
    /* ----- colour picker: swatches or wheel, with favourites ----- */
    var colourFor = null, pickTab = 'swatches', draft = '#3b82f6', favourites = readFavourites();
    picker2.hidden = true; picker2.setAttribute('role', 'dialog'); picker2.setAttribute('aria-label', 'Colours');
    function isHex(c) { return /^#[0-9a-f]{6}$/i.test(c); }
    function readFavourites() { var a = opts.favourites; if (!a) try { a = JSON.parse(localStorage.getItem('lg-wb-favourites')); } catch (e) {} return (Array.isArray(a) ? a : []).filter(function (c) { return /^#[0-9a-f]{6}$/i.test(c); }).slice(0, 16); }
    function keepFavourites() { try { localStorage.setItem('lg-wb-favourites', JSON.stringify(favourites)); } catch (e) {} if (opts.onFavourites) opts.onFavourites(favourites.slice()); }
    function hsl(h, sat, l) { var a = sat * Math.min(l, 1 - l); function f(n) { var k = (n + h / 30) % 12, v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return ('0' + Math.round(v * 255).toString(16)).slice(-2); } return '#' + f(0) + f(8) + f(4); }
    function toHsl(c) { var v = [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16) / 255; }), mx = Math.max.apply(null, v), mn = Math.min.apply(null, v), d = mx - mn, l = (mx + mn) / 2, h = 0;
      if (d) h = mx === v[0] ? ((v[1] - v[2]) / d + 6) % 6 : mx === v[1] ? (v[2] - v[0]) / d + 2 : (v[0] - v[1]) / d + 4;
      return [h * 60, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; }
    function choose(c) { draft = c.toLowerCase(); if (colourFor) colourFor.set(draft); paintPicker(); }
    function swatch(c, label) { var b = button(label || 'Colour ' + c, '', function () { choose(c); }, 'lg-fc-swatch'); b.style.background = c; b.setAttribute('aria-pressed', String(colourFor && colourFor.get() === c)); return b; }
    function paintPicker() {
      if (!colourFor) return;
      var now = colourFor.get(); if (isHex(now)) draft = now.toLowerCase();
      var focus = picker2.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
      picker2.textContent = ''; picker2.style.top = ctx.offsetTop + ctx.offsetHeight + 4 + 'px';
      var tabs = el('div', 'lg-wb-group'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Picker view');
      [['swatches', 'Swatches'], ['wheel', 'Wheel']].forEach(function (t) { var b = button(t[1] + ' view', t[1], function () { pickTab = t[0]; paintPicker(); }); b.setAttribute('aria-pressed', String(pickTab === t[0])); tabs.append(b); });
      var close = button('Close colours', '\u2715', function () { picker2.hidden = true; });
      var top = el('div', 'lg-wb-picker-row'); top.append(tabs, close); picker2.append(top);
      if (pickTab === 'swatches') {
        var grid = el('div', 'lg-wb-grid');
        [0.82, 0.68, 0.55, 0.43, 0.3].forEach(function (l) { [0, 28, 48, 100, 165, 200, 225, 265, 325].forEach(function (h) { grid.append(swatch(hsl(h, 0.72, l))); }); });
        [1, 0.85, 0.7, 0.55, 0.4, 0.28, 0.18, 0.08, 0].forEach(function (l) { grid.append(swatch(hsl(0, 0, l))); });
        picker2.append(grid);
      } else {
        var v = toHsl(draft), h = v[0], sat = v[1], light = Math.min(0.85, Math.max(0.15, v[2]));
        var wheel = el('div', 'lg-wb-wheel'), dot = el('span', 'lg-wb-dot'), range = el('input', 'lg-wb-light'), live = draft;
        wheel.tabIndex = 0; wheel.setAttribute('role', 'slider'); wheel.setAttribute('aria-label', 'Colour wheel: left and right change hue, up and down change strength'); wheel.setAttribute('aria-valuetext', draft);
        function show() { dot.style.left = 50 + Math.sin(h * Math.PI / 180) * sat * 50 + '%'; dot.style.top = 50 - Math.cos(h * Math.PI / 180) * sat * 50 + '%'; live = hsl(h, sat, light); dot.style.background = live; preview.style.background = live; hexIn.value = live; }
        function at(e) { var b = wheel.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; h = (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360; sat = Math.min(1, Math.hypot(x, y) / (b.width / 2)); show(); }
        wheel.addEventListener('pointerdown', function (e) { e.preventDefault(); wheel.focus(); try { wheel.setPointerCapture(e.pointerId); } catch (x) {} at(e); wheel.onpointermove = at; });
        wheel.addEventListener('pointerup', function (e) { if (!wheel.onpointermove) return; wheel.onpointermove = null; at(e); choose(live); });
        wheel.addEventListener('keydown', function (e) { var k = e.key; if (k === 'ArrowLeft') h = (h + 355) % 360; else if (k === 'ArrowRight') h = (h + 5) % 360; else if (k === 'ArrowUp') sat = Math.min(1, sat + 0.05); else if (k === 'ArrowDown') sat = Math.max(0, sat - 0.05); else return; e.preventDefault(); show(); choose(live); });
        range.type = 'range'; range.min = 15; range.max = 85; range.value = Math.round(light * 100); range.setAttribute('aria-label', 'Lightness');
        range.addEventListener('input', function () { light = range.value / 100; show(); }); range.addEventListener('change', function () { choose(live); });
        wheel.append(dot); picker2.append(wheel, range);
      }
      var row = el('div', 'lg-wb-picker-row'), preview = el('span', 'lg-wb-preview'), hexIn = el('input', 'lg-wb-name'), saved = favourites.indexOf(draft) >= 0;
      preview.style.background = draft; hexIn.value = draft; hexIn.maxLength = 7; hexIn.setAttribute('aria-label', 'Hex colour');
      hexIn.addEventListener('change', function () { var c = hexIn.value.trim(); if (c.charAt(0) !== '#') c = '#' + c; if (isHex(c)) choose(c); else hexIn.value = draft; });
      var fav = button(saved ? 'Remove from favourites' : 'Add to favourites', saved ? '\u2605 Saved' : '\u2606 Favourite', function () {
        var c = hexIn.value.toLowerCase(), i = favourites.indexOf(c);
        if (i >= 0) favourites.splice(i, 1); else if (isHex(c)) { favourites.push(c); if (favourites.length > 16) favourites.shift(); }
        keepFavourites(); options(); paintPicker();
      });
      row.append(preview, hexIn, fav); picker2.append(row);
      var favs = el('div', 'lg-wb-grid'); favs.setAttribute('role', 'group'); favs.setAttribute('aria-label', 'Favourites');
      favourites.forEach(function (c) { favs.append(swatch(c, 'Saved colour ' + c)); });
      picker2.append(el('small', null, favourites.length ? 'Favourites' : 'No favourites yet'), favs);
      if (pickTab === 'wheel') show();
      if (focus) { var again = picker2.querySelector('[aria-label="' + CSS.escape(focus) + '"]'); if (again) again.focus({ preventScroll: true }); }
    }
    picker2.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') { picker2.hidden = true; cv.focus({ preventScroll: true }); } });
    cv.addEventListener('pointerdown', function () { picker2.hidden = true; }, true);
    /* gathers the settings into labelled ribbon sections */
    function ribbon() {
      var secs = new Map();
      Array.from(ctx.children).forEach(function (k) {
        var label = k.getAttribute('aria-label') || '';
        var name = k.classList.contains('lg-fc-swatches') ? 'Colour' : /^(Width|Smoothing)/.test(label) ? 'Line' : label === 'Size of note' ? 'Note' : /^(Text size|Weight)/.test(label) ? 'Text' :
          k.classList.contains('lg-wb-op') ? 'Fill opacity' : k.tagName === 'SELECT' || label === 'Fill' ? 'Shape' : 'Arrange';
        if (!secs.has(name)) secs.set(name, []); secs.get(name).push(k);
      });
      var last = secs.get('Arrange'); if (last) { secs.delete('Arrange'); secs.set('Arrange', last); }
      secs.forEach(function (kids, name) { var sec = el('div', 'lg-rb-sec'), tools = el('div', 'lg-rb-tools'); kids.forEach(function (k) { tools.append(k); }); sec.append(tools, el('small', null, name)); ctx.append(sec); });
    }
    /* the ribbon comes and goes without moving the drawing: the page scrolls by its height, so the board stays where it is and everything above moves up. It waits for a finger or mouse to lift, so nothing shifts mid-drag. */
    var held = false, late = false;
    function lift() { if (!held) return; held = false; if (late) { late = false; options(); } }
    cv.addEventListener('pointerdown', function () { held = true; }, true);
    window.addEventListener('pointerup', function () { setTimeout(lift, 0); }, true); window.addEventListener('pointercancel', function () { setTimeout(lift, 0); }, true);
    function still(fn) {
      var shown = cv.getClientRects().length, top = cv.getBoundingClientRect().top;
      fn();
      var d = shown ? cv.getBoundingClientRect().top - top : 0; if (!d) return;
      var sc = rootEl.parentElement; while (sc && !(sc.scrollHeight > sc.clientHeight && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
      var page = !sc; sc = sc || document.scrollingElement; /* on a page too short to scroll, make just enough room */
      var room = page ? document.documentElement : sc.lastElementChild;
      if (d > 0 && page) room.style.minHeight = (sc.scrollTop + sc.clientHeight + d) + 'px';
      sc.scrollBy({ top: d, behavior: 'instant' });
      if (d < 0 && page) room.style.minHeight = '';
    }
    function options() {
      if (held && ctx.hidden) { late = true; return; }
      var f = ctx.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
      still(build);
      if (f == null || ctx.contains(document.activeElement)) return;
      var again = !ctx.hidden && ctx.querySelector('[aria-label="' + CSS.escape(f) + '"]');
      (again || cv).focus({ preventScroll: true });
    }
    function build() {
      ctx.textContent = '';
      var list = chosen(), has = list.length > 0;
      var kind = has ? null : tool;
      ctx.hidden = readOnly; colourFor = null;
      if (readOnly || editing || (!has && !defaults[kind])) { picker2.hidden = true; ctx.hidden = true; return; }
      var types = has ? list.map(function (n) { return n.type === 'rect' || n.type === 'ellipse' || n.type === 'diamond' || n.type === 'triangle' ? 'shape' : n.type; }) : [kind];
      function some() { var a = arguments; return types.some(function (t) { return [].indexOf.call(a, t) >= 0; }); }
      function value(k) { if (!has) return k === 'colour' ? defaults[kind].colour || '' : defaults[kind][k]; return k === 'colour' ? list[0].colour : style(list[0].style)[k]; }
      function set(k, v) {
        if (!has) { defaults[kind][k] = v; options(); return; }
        change('Changed', function () {
          list.forEach(function (n) { var m = map.get(n.id); if (m.locked) return; if (k === 'colour') m.colour = v; else { var s = style(m.style); s[k] = v; m.style = JSON.stringify(style(s)); } });
        });
      }
      function group(label, k, values) {
        var g = el('span', 'lg-wb-group'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
        values.forEach(function (v) { var b = button(label + ': ' + v[1], v[0], function () { set(k, v[2]); }); b.setAttribute('aria-pressed', String((value(k) == null ? v[3] : value(k)) === v[2])); g.append(b); });
        ctx.append(g);
      }
      if (some('pen', 'highlight', 'note', 'text', 'shape', 'connector', 'frame')) {
        var sw = el('span', 'lg-fc-swatches');
        ['', '1', '2', '3', '4', '5', '6', '7', '8'].forEach(function (c) {
          var b = button(c ? 'Colour ' + c : 'Default colour', c ? '' : 'A', function () { set('colour', c); }, 'lg-fc-swatch'); b.dataset.c = c; if (c) b.style.background = 'var(--lg-s' + c + ')'; b.setAttribute('aria-pressed', String(value('colour') === c)); sw.append(b);
        });
        favourites.forEach(function (c) { var f = button('Favourite colour ' + c, '', function () { set('colour', c); }, 'lg-fc-swatch is-fav'); f.style.background = c; f.setAttribute('aria-pressed', String(value('colour') === c)); sw.append(f); });
        var moreC = button('More colours', 'Colours\u2026', function () { picker2.hidden = !picker2.hidden; if (!picker2.hidden) paintPicker(); });
        colourFor = { set: function (c) { set('colour', c); }, get: function () { return value('colour') || ''; } };
        sw.append(moreC); ctx.append(sw);
      }
      if (some('pen')) group('Width', 'sw', [['S', 'thin', 2], ['M', 'medium', 3, 1], ['L', 'thick', 8]]);
      if (some('highlight')) group('Width', 'sw', [['S', 'thin', 10], ['M', 'medium', 16], ['L', 'thick', 26]]);
      if (some('pen') && !has) { var sm = button('Smoothing', 'Smooth', function () { defaults.pen.rough = !defaults.pen.rough; options(); }); sm.setAttribute('aria-pressed', String(!defaults.pen.rough)); ctx.append(sm); }
      if (some('note') && !has) group('Size of note', 'box', [['S', 'small', 100], ['M', 'medium', 150, 150], ['L', 'large', 220]]);
      if (some('note', 'text', 'shape')) {
        group('Text size', 'size', [['A\u2212', 'small', 12], ['A', 'medium', types[0] === 'text' ? 18 : types[0] === 'note' ? 15 : 14], ['A+', 'large', 28]]);
        group('Weight', 'bold', [['B', 'bold', value('bold') ? 0 : 1]]);
        group('Align', 'align', [['\u21E4', 'left', 'left'], ['\u2194', 'centre', 'center'], ['\u21E5', 'right', 'right']]);
      }
      if (some('shape')) {
        var sel2 = el('select', 'lg-mm-btn lg-fc-kind'); sel2.setAttribute('aria-label', 'Shape');
        SHAPES.forEach(function (s) { var o = el('option', null, s[1]); o.value = s[0]; sel2.append(o); });
        var firstShape = has && list.filter(function (n) { return SHAPES.some(function (s) { return s[0] === n.type; }); })[0];
        sel2.value = firstShape ? firstShape.type : shapeKind;
        sel2.addEventListener('change', function () {
          if (!has) { shapeKind = sel2.value; return; }
          change('Shape changed', function () { list.forEach(function (n) { if (!n.locked && SHAPES.some(function (s) { return s[0] === n.type; })) map.get(n.id).type = sel2.value; }); });
        });
        ctx.append(sel2); group('Fill', 'fill', [['Fill', 'filled', 1, 1], ['Line', 'outline only', 0]]);
      }
      if (some('connector')) {
        group('Path', 'path', [['\u2571', 'straight', 'straight', 'straight'], ['\u2514', 'elbow', 'elbow']]);
        group('Arrows', 'arrows', [['\u2192', 'at the end', 'end', 'end'], ['\u2194', 'both ends', 'both'], ['\u2014', 'none', 'none']]);
      }
      if (has) {
        var more = el('span', 'lg-wb-group');
        if (list.length > 1) {
          var al = el('select', 'lg-mm-btn lg-fc-kind'); al.setAttribute('aria-label', 'Align objects');
          [['', 'Align'], ['l', 'Left'], ['c', 'Centre'], ['r', 'Right'], ['t', 'Top'], ['m', 'Middle'], ['b', 'Bottom'], ['dx', 'Space across'], ['dy', 'Space down']].forEach(function (a) { var o = el('option', null, a[1]); o.value = a[0]; al.append(o); });
          al.addEventListener('change', function () { align(al.value); });
          var grouped = list.every(function (n) { return n.group && n.group === list[0].group; });
          more.append(al, button(grouped ? 'Ungroup' : 'Group', grouped ? 'Ungroup' : 'Group', function () { regroup(!grouped); }));
        }
        var locked = list.every(function (n) { return n.locked; });
        more.append(button(locked ? 'Unlock' : 'Lock', locked ? 'Unlock' : 'Lock', function () { change(locked ? 'Unlocked' : 'Locked', function () { list.forEach(function (n) { map.get(n.id).locked = !locked; }); }); }),
          button('Bring to front', '\u2912', function () { reorder(true); }), button('Send to back', '\u2913', function () { reorder(false); }),
          button('Duplicate', '\u29C9', function () { copySel(); paste(); }), button('Delete', 'Delete', function () { remove(); }));
        if (list.length === 1 && /note|text|frame|connector|rect|ellipse|diamond|triangle/.test(list[0].type)) more.prepend(button('Edit text', 'Edit', function () { edit(list[0].id); }));
        if (list.length === 1 && list[0].type === 'table') more.prepend(button('Open table', 'Open', function () { openTable(list[0].id); }));
        if (list.length === 1 && list[0].type === 'frame') more.append(button('Export this frame', 'Export', function () { exportPanel(null, list[0]); }));
        ctx.append(more);
      }
      var filled = list.filter(function (n) { return /^(note|image|table)$/.test(n.type) || (/^(rect|ellipse|diamond|triangle)$/.test(n.type) && style(n.style).fill !== 0); });
      if (filled.length) {
        var op = el('input', 'lg-wb-op'), now = style(filled[0].style).op; op.type = 'range'; op.min = 0; op.max = 100; op.step = 5; op.value = Math.round((now == null ? 1 : now) * 100);
        op.setAttribute('aria-label', 'Fill opacity'); op.title = 'Fill opacity ' + op.value + '%';
        op.addEventListener('input', function () { filled.forEach(function (n) { var e = els.get(n.id); if (e && !n.locked) { e.g.style.setProperty('--fo', op.value / 100); e.g.classList.toggle('is-faint', op.value < 55); } }); });
        op.addEventListener('change', function () { set('op', op.value / 100); });
        ctx.append(op);
      }
      ribbon();
      if (!colourFor) picker2.hidden = true; else if (!picker2.hidden) paintPicker();
    }

    /* ----- making and changing objects ----- */
    function top() { return data.items.reduce(function (m, n) { return Math.max(m, n.order); }, 0) + 1; }
    function blank(type, o) {
      var n = { id: newId('i'), diagram: data.diagram.id, type: type, x: 0, y: 0, w: 0, h: 0, order: top(), text: '', colour: '', style: '', points: '', from: '', to: '', group: '', locked: false };
      for (var k in o) n[k] = o[k];
      if (n.style) n.style = JSON.stringify(style(n.style));
      return n;
    }
    function full() { if (data.items.length < MAX) return false; say('The board holds ' + MAX + ' objects at most.'); return true; }
    function add(n, what) {
      if (readOnly || full()) return null;
      change(what, function () { data.items.push(n); }); return n;
    }
    function grid(v) { return snapOn ? Math.round(v / 8) * 8 : Math.round(v); }
    function make(type, p, w, h) {
      var d = defaults[type === 'note' || type === 'text' || type === 'frame' ? type : 'shape'], s = {};
      ['sw', 'size', 'bold', 'align', 'fill'].forEach(function (k) { if (d[k] != null) s[k] = d[k]; });
      var count = data.items.filter(function (n) { return n.type === 'frame'; }).length;
      return blank(type, { x: grid(p[0]), y: grid(p[1]), w: w, h: h, colour: d.colour || '', style: JSON.stringify(s), text: type === 'frame' ? 'Frame ' + (count + 1) : '' });
    }
    function sizeOf(type) { var b = defaults.note.box || 150; return type === 'note' ? [b, b] : type === 'text' ? [200, 40] : type === 'frame' ? [480, 320] : [140, 100]; }
    function placeAtCentre() {
      var type = tool === 'shape' ? shapeKind : tool;
      if (['note', 'text', 'frame'].indexOf(type) < 0 && tool !== 'shape' && tool !== 'connector') return;
      var c = world([cv.clientWidth / 2, cv.clientHeight / 2]), n;
      if (tool === 'connector') {
        var two = chosen().filter(function (m) { return m.type !== 'connector'; });
        n = connector(two.length > 1 ? two[0].id : '', two.length > 1 ? two[1].id : '', [[c[0] - 70, c[1]], [c[0] + 70, c[1]]]);
      } else { var z = sizeOf(type); n = make(type, [c[0] - z[0] / 2, c[1] - z[1] / 2], z[0], z[1]); }
      if (!add(n, 'Added')) return;
      setTool('select'); select([n.id]); els.get(n.id).g.focus({ preventScroll: true });
      if (type === 'note' || type === 'text') edit(n.id, true);
    }
    function connector(from, to, pts) {
      var d = defaults.connector;
      return blank('connector', { from: from, to: to, points: writePts(pts), x: Math.round(pts[0][0]), y: Math.round(pts[0][1]), colour: d.colour || '', style: JSON.stringify({ path: d.path, arrows: d.arrows, sw: d.sw }) });
    }
    function edit(id, fresh) {
      var n = map.get(id);
      if (!n || readOnly || n.locked || editing || n.type === 'pen' || n.type === 'highlight' || n.type === 'image') return;
      var e = els.get(id), box = e.g.querySelector('.lg-wb-text'), a = el('textarea', 'lg-wb-input');
      editing = id; a.value = typeof fresh === 'string' ? fresh : n.text; a.maxLength = 4000; a.setAttribute('aria-label', 'Text');
      box.textContent = ''; box.append(a); e.g.classList.add('is-editing'); options(); overlay(); a.focus({ preventScroll: true }); if (!fresh) a.select();
      var done = false;
      function end(keep) {
        if (done) return; done = true; editing = null; e.sig = '';
        var v = a.value.replace(/\s+$/, '');
        if (keep && map.has(id) && v !== n.text) change('Text saved', function () { map.get(id).text = v; });
        else render();
      }
      a.addEventListener('keydown', function (ev) {
        ev.stopPropagation(); if (ev.isComposing) return;
        if (ev.key === 'Escape') { ev.preventDefault(); end(true); e.g.focus({ preventScroll: true }); }
        else if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); end(true); e.g.focus({ preventScroll: true }); }
      });
      a.addEventListener('blur', function () { end(true); });
      a.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    }
    function movable(ids) { return ids.map(function (i) { return map.get(i); }).filter(function (n) { return n && !n.locked; }); }
    function shift(n, dx, dy) {
      n.x = Math.round((n.x + dx) * 10) / 10; n.y = Math.round((n.y + dy) * 10) / 10;
      if (n.type === 'connector') n.points = writePts(parsePts(n.points).map(function (p) { return [p[0] + dx, p[1] + dy]; }));
    }
    function remove(ids) {
      var gone = new Set(movable(ids || Array.from(sel)).map(function (n) { return n.id; }));
      if (!gone.size) return;
      change('Deleted. Undo brings it back.', function () {
        data.items.forEach(function (c) {
          if (c.type !== 'connector' || gone.has(c.id) || (!gone.has(c.from) && !gone.has(c.to))) return;
          var p = route(c, map); c.points = writePts([p[0], p[p.length - 1]]);
          if (gone.has(c.from)) c.from = '';
          if (gone.has(c.to)) c.to = '';
        });
        data.items = data.items.filter(function (n) { return !gone.has(n.id); });
      });
    }
    function copySel() {
      clip = chosen().map(function (n) { var m = copy(n); if (m.type === 'connector') { var p = route(n, map); m.points = writePts([p[0], p[p.length - 1]]); } return m; });
    }
    function paste() {
      if (!clip.length || readOnly || data.items.length + clip.length > MAX) return;
      var ids = new Map(), groups = new Map(), order = top();
      var made = clip.map(function (n) { var m = copy(n); ids.set(n.id, m.id = newId('i')); return m; });
      made.forEach(function (m, i) {
        m.from = ids.get(m.from) || ''; m.to = ids.get(m.to) || ''; m.locked = false; m.order = order + i;
        if (m.group) { if (!groups.has(m.group)) groups.set(m.group, newId('g')); m.group = groups.get(m.group); }
        shift(m, 24, 24);
      });
      change('Pasted', function () { data.items.push.apply(data.items, made); });
      clip = made.map(copy); select(made.map(function (m) { return m.id; }));
      if (made[0]) els.get(made[0].id).g.focus({ preventScroll: true });
    }
    function regroup(on) { var id = on ? newId('g') : ''; change(on ? 'Grouped' : 'Ungrouped', function () { chosen().forEach(function (n) { n.group = id; }); }); }
    function reorder(front) {
      var list = chosen().sort(function (a, b) { return a.order - b.order; });
      var edgeOrder = data.items.reduce(function (m, n) { return front ? Math.max(m, n.order) : Math.min(m, n.order); }, 0);
      change(front ? 'Brought to front' : 'Sent to back', function () { list.forEach(function (n, i) { n.order = front ? edgeOrder + 1 + i : edgeOrder - list.length + i; }); });
    }
    function align(how) {
      var list = movable(Array.from(sel)).filter(function (n) { return n.type !== 'connector'; });
      if (!how || list.length < 2) return;
      var b = bounds(list, map);
      change('Aligned', function () {
        if (how === 'dx' || how === 'dy') {
          var x = how === 'dx' ? 'x' : 'y', w = how === 'dx' ? 'w' : 'h';
          list.sort(function (p, q) { return p[x] - q[x]; });
          var gap = (b[w] - list.reduce(function (s, n) { return s + n[w]; }, 0)) / (list.length - 1), at = b[x];
          list.forEach(function (n) { n[x] = Math.round(at); at += n[w] + gap; });
          return;
        }
        list.forEach(function (n) {
          if (how === 'l') n.x = b.x; else if (how === 'c') n.x = Math.round(b.x + (b.w - n.w) / 2); else if (how === 'r') n.x = b.x + b.w - n.w;
          else if (how === 't') n.y = b.y; else if (how === 'm') n.y = Math.round(b.y + (b.h - n.h) / 2); else n.y = b.y + b.h - n.h;
        });
      });
    }
    function setTool(t) {
      if (readOnly && t !== 'hand') t = 'select';
      tool = t; cv.dataset.tool = t;
      for (var k in toolButtons) toolButtons[k].setAttribute('aria-pressed', String(k === t));
      if (t !== 'select') sel.clear();
      mark();
    }

    function canGrow(n) { return !!n && !n.locked && /^(note|rect|ellipse|diamond|triangle)$/.test(n.type); }
    /* A new object like this one, joined to it: beside it, or centred where the pointer let go. */
    function grow(n, dir, at) {
      if (readOnly || !canGrow(n) || data.items.length + 2 > MAX) return;
      var d = DIRS[dir], x = at ? at[0] - n.w / 2 : n.x + d[0] * (n.w + 64), y = at ? at[1] - n.h / 2 : n.y + d[1] * (n.h + 64);
      function taken() { return data.items.some(function (o) { return o.type !== 'connector' && o.type !== 'frame' && x < o.x + o.w && x + n.w > o.x && y < o.y + o.h && y + n.h > o.y; }); }
      if (!at) for (var i = 0; i < 50 && taken(); i++) { if (d[0]) y += n.h + 24; else x += n.w + 24; }
      var m = blank(n.type, { x: grid(x), y: grid(y), w: n.w, h: n.h, colour: n.colour, style: n.style }), c = connector(n.id, m.id, [[n.x, n.y], [m.x, m.y]]);
      c.order = m.order + 1;
      change('Added and connected', function () { data.items.push(m, c); });
      setTool('select'); select([m.id]); reveal(m); edit(m.id, true);
    }

    /* ----- pointer ----- */
    function hit(target) { var h = target && target.closest ? target.closest('[data-id]') : null; return h && cv.contains(h) && map.has(h.dataset.id) ? h.dataset.id : ''; }
    function ghost(cls) { var g = svg('path', { 'class': cls }); wires.append(g); return g; }
    function snapEdges(b, ids) {
      /* nearest edge or centre of another object, else the 8px grid */
      var out = { dx: 0, dy: 0, x: null, y: null };
      if (!snapOn) return out;
      [['x', 'w', 'dx'], ['y', 'h', 'dy']].forEach(function (a) {
        var best = 6 / view.view.k, found = null, at = null, mine = [b[a[0]], b[a[0]] + b[a[1]] / 2, b[a[0]] + b[a[1]]];
        data.items.forEach(function (o) {
          if (ids.has(o.id) || o.type === 'connector' || o.type === 'pen' || o.type === 'highlight') return;
          [o[a[0]], o[a[0]] + o[a[1]] / 2, o[a[0]] + o[a[1]]].forEach(function (t) { mine.forEach(function (m) { if (Math.abs(t - m) < best) { best = Math.abs(t - m); found = t - m; at = t; } }); });
        });
        out[a[2]] = found != null ? found : Math.round(b[a[0]] / 8) * 8 - b[a[0]]; out[a[0]] = at;
      });
      return out;
    }
    function guide(axis, at) { var p = screen([at, at]), g = el('span', 'lg-fc-guide is-' + axis); g.style[axis === 'x' ? 'left' : 'top'] = (axis === 'x' ? p[0] : p[1]) + 'px'; guides.append(g); }

    function begin(e) {
      var at = local(e), p = world(at), id = hit(e.target), corner = e.target.dataset && e.target.dataset.corner, before = snap();
      var dir = e.target.dataset && e.target.dataset.dir;
      if (dir && sel.size === 1) {
        var src = chosen()[0], pull = ghost('lg-wb-ghost'), over = '', moved = false, last = p;
        return {
          move: function (q, ev) {
            var a = local(ev); if (!moved && Math.hypot(a[0] - at[0], a[1] - at[1]) < 5) return;
            moved = true; last = q;
            var i = hit(document.elementFromPoint(ev.clientX, ev.clientY));
            if (over && els.has(over)) els.get(over).g.classList.remove('is-drop');
            over = i && i !== src.id && map.get(i).type !== 'connector' && map.get(i).type !== 'frame' ? i : '';
            if (over) els.get(over).g.classList.add('is-drop');
            pull.setAttribute('d', line([p, q]));
          },
          end: function () {
            pull.remove();
            if (over) { els.get(over).g.classList.remove('is-drop'); add(connector(src.id, over, [p, last]), 'Connected'); }
            else grow(src, dir, moved ? last : null);
            mark();
          },
          cancel: function () { pull.remove(); mark(); }
        };
      }
      if (corner && sel.size === 1) {
        var n = chosen()[0], o = copy(n), pts = parsePts(o.points);
        return {
          move: function (q, ev) {
            var west = corner[1] === 'w', north = corner[0] === 'n';
            var fx = west ? o.x + o.w : o.x, fy = north ? o.y + o.h : o.y;
            var w = Math.max(16, grid(Math.abs(q[0] - fx))), h = Math.max(16, grid(Math.abs(q[1] - fy)));
            if ((n.type === 'image') !== ev.shiftKey && o.w && o.h) h = Math.round(w * o.h / o.w);
            n.w = w; n.h = h; n.x = west ? fx - w : fx; n.y = north ? fy - h : fy;
            if (n.type === 'pen' || n.type === 'highlight') n.points = writePts(pts.map(function (t) { return [t[0] * w / (o.w || 1), t[1] * h / (o.h || 1)]; }));
            render();
          },
          end: function () { commit(before, 'Resized'); }, cancel: function () { data.items = before; index(); render(); }
        };
      }
      if (tool === 'pen' || tool === 'highlight') {
        if (full()) return null;
        var d = defaults[tool], raw = [p], g = ghost('lg-wb-ghost is-' + tool), kind = tool;
        g.style.cssText = 'stroke-width:' + d.sw + 'px;' + (d.colour ? 'stroke:' + css(d.colour) : '');
        return {
          move: function (q, ev) {
            (ev.getCoalescedEvents && ev.getCoalescedEvents().length ? ev.getCoalescedEvents() : [ev]).forEach(function (c) { if (raw.length < 8000) raw.push(world(local(c))); });
            g.setAttribute('d', stroke(raw));
          },
          end: function () {
            g.remove();
            if (raw.length === 1) raw.push([raw[0][0] + 0.1, raw[0][1]]);
            var tol = (d.rough ? 0.3 : 1.2) / view.view.k, out = thin(raw, tol);
            while (out.length > MAXPTS) out = thin(raw, tol *= 2);
            var x0 = Math.min.apply(null, out.map(function (t) { return t[0]; })), y0 = Math.min.apply(null, out.map(function (t) { return t[1]; }));
            var x1 = Math.max.apply(null, out.map(function (t) { return t[0]; })), y1 = Math.max.apply(null, out.map(function (t) { return t[1]; }));
            add(blank(kind, { x: Math.round(x0 * 10) / 10, y: Math.round(y0 * 10) / 10, w: Math.max(1, Math.round((x1 - x0) * 10) / 10), h: Math.max(1, Math.round((y1 - y0) * 10) / 10), colour: d.colour || (kind === 'highlight' ? '4' : ''), style: JSON.stringify({ sw: d.sw }), points: writePts(out.map(function (t) { return [t[0] - x0, t[1] - y0]; })) }), 'Drawn');
          },
          cancel: function () { g.remove(); }
        };
      }
      if (tool === 'eraser') {
        var gone = new Set();
        function rub(ev) { var i = hit(document.elementFromPoint(ev.clientX, ev.clientY)); if (i && !map.get(i).locked) { gone.add(i); els.get(i).g.classList.add('is-erasing'); els.get(i).wire.classList.add('is-erasing'); } }
        rub(e);
        return {
          move: function (q, ev) { rub(ev); },
          end: function () { remove(Array.from(gone)); },
          cancel: function () { els.forEach(function (x) { x.g.classList.remove('is-erasing'); x.wire.classList.remove('is-erasing'); }); }
        };
      }
      if (tool === 'note' || tool === 'text' || tool === 'frame' || tool === 'shape') {
        var type = tool === 'shape' ? shapeKind : tool, end = p, box = ghost('lg-wb-ghost');
        return {
          move: function (q) { end = q; box.setAttribute('d', 'M' + p[0] + ' ' + p[1] + 'H' + q[0] + 'V' + q[1] + 'H' + p[0] + 'Z'); },
          end: function () {
            box.remove();
            var w = Math.abs(end[0] - p[0]), h = Math.abs(end[1] - p[1]), z = sizeOf(type), m;
            if (w * view.view.k < 8 && h * view.view.k < 8) m = make(type, type === 'note' || type === 'shape' ? [p[0] - z[0] / 2, p[1] - z[1] / 2] : p, z[0], z[1]);
            else m = make(type, [Math.min(p[0], end[0]), Math.min(p[1], end[1])], Math.max(24, grid(w)), Math.max(24, grid(h)));
            if (!add(m, 'Added')) return;
            setTool('select'); select([m.id]);
            if (type === 'note' || type === 'text') edit(m.id, true); else els.get(m.id).g.focus({ preventScroll: true });
          },
          cancel: function () { box.remove(); }
        };
      }
      if (tool === 'connector') {
        var from = id && map.get(id).type !== 'connector' && map.get(id).type !== 'frame' ? id : '', to = '', last = p, wire = ghost('lg-wb-ghost');
        return {
          move: function (q, ev) {
            last = q; var i = hit(document.elementFromPoint(ev.clientX, ev.clientY));
            if (to && els.has(to)) els.get(to).g.classList.remove('is-drop');
            to = i && i !== from && map.get(i).type !== 'connector' && map.get(i).type !== 'frame' ? i : '';
            if (to) els.get(to).g.classList.add('is-drop');
            wire.setAttribute('d', line([p, q]));
          },
          end: function () {
            wire.remove(); if (to) els.get(to).g.classList.remove('is-drop');
            if (!to && Math.hypot(last[0] - p[0], last[1] - p[1]) * view.view.k < 12) return;
            var c = connector(from, to, [p, last]);
            if (add(c, 'Connected')) { setTool('select'); select([c.id]); }
          },
          cancel: function () { wire.remove(); }
        };
      }
      if (tool === 'table') { setTool('select'); tableMenu(); return null; }
      /* select */
      if (id) {
        var ids = withGroup(id);
        if (e.shiftKey) {
          var had = sel.has(id); ids.forEach(function (i) { if (had) sel.delete(i); else sel.add(i); }); mark(); return null;
        }
        if (!sel.has(id)) select(ids);
        els.get(id).g.focus({ preventScroll: true });
        if (readOnly) return null;
        var move = new Set(movable(Array.from(sel)).map(function (m) { return m.id; }));
        data.items.forEach(function (f) {
          if (f.type !== 'frame' || !move.has(f.id)) return;
          data.items.forEach(function (m) { if (!m.locked && m.type !== 'frame' && m.x >= f.x && m.y >= f.y && m.x + m.w <= f.x + f.w && m.y + m.h <= f.y + f.h) move.add(m.id); });
        });
        var start = bounds(Array.from(move).map(function (i) { return map.get(i); }), map), applied = [0, 0], moved = false;
        return {
          move: function (q, ev) {
            var dx = q[0] - p[0], dy = q[1] - p[1];
            if (!moved && Math.hypot(dx, dy) * view.view.k < 4) return;
            moved = true; guides.textContent = '';
            var s = ev.altKey ? { dx: 0, dy: 0, x: null, y: null } : snapEdges({ x: start.x + dx, y: start.y + dy, w: start.w, h: start.h }, move);
            dx += s.dx; dy += s.dy;
            move.forEach(function (i) { shift(map.get(i), dx - applied[0], dy - applied[1]); });
            applied = [dx, dy]; render();
            if (s.x != null) guide('x', s.x); if (s.y != null) guide('y', s.y);
          },
          end: function () { guides.textContent = ''; if (moved) commit(before, 'Moved'); else { select(ids); } },
          cancel: function () { guides.textContent = ''; data.items = before; index(); render(); }
        };
      }
      var keep = new Set(e.shiftKey ? sel : []); select(Array.from(keep)); cv.focus({ preventScroll: true });
      return {
        move: function (q, ev) {
          var a = local(ev), x0 = Math.min(at[0], a[0]), y0 = Math.min(at[1], a[1]), x1 = Math.max(at[0], a[0]), y1 = Math.max(at[1], a[1]);
          marquee.hidden = false; marquee.style.cssText = 'left:' + x0 + 'px;top:' + y0 + 'px;width:' + (x1 - x0) + 'px;height:' + (y1 - y0) + 'px';
          var w0 = world([x0, y0]), w1 = world([x1, y1]), got = new Set(keep);
          data.items.forEach(function (m) { var b = bounds([m], map); if (b.x >= w0[0] && b.y >= w0[1] && b.x + b.w <= w1[0] && b.y + b.h <= w1[1]) withGroup(m.id).forEach(function (i) { got.add(i); }); });
          select(Array.from(got));
        },
        end: function () { marquee.hidden = true; }, cancel: function () { marquee.hidden = true; }
      };
    }
    cv.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.lg-mm-zoom, .lg-wb-ctx, .lg-wb-input, .lg-step')) return;
      /* Apple Pencil and other styluses: the pen always wins over a hand on the screen */
      if (e.pointerType === 'pen') {
        pencil = true; penDown = e.pointerId;
        if (op && op.touch) { op.cancel(); op = null; }
        touches.clear(); pinch = null;
      } else if (e.pointerType === 'touch' && penDown != null) { e.stopImmediatePropagation(); e.preventDefault(); return; }
      if (editing) { var a = layer.querySelector('.lg-wb-input'); if (a) a.blur(); }
      if (e.pointerType === 'touch') {
        touches.set(e.pointerId, [e.clientX, e.clientY]);
        if (touches.size === 2) { if (op) { op.cancel(); op = null; } pinch = gesture(); e.stopImmediatePropagation(); e.preventDefault(); return; }
      }
      /* once a pencil has been used, a finger moves the board instead of drawing */
      if (pencil && e.pointerType === 'touch' && (tool === 'pen' || tool === 'highlight')) return;
      if (tool === 'hand' || space || e.button === 1) { if (e.button === 1) e.preventDefault(); return; }
      /* a finger on empty board, or inside a frame that is not picked, moves the board; a tap there picks or clears */
      if (e.pointerType === 'touch' && tool === 'select' && !(e.target.dataset && (e.target.dataset.corner || e.target.dataset.dir))) {
        var under = hit(e.target);
        if (!under || (map.get(under).type === 'frame' && !sel.has(under))) {
          var x0 = e.clientX, y0 = e.clientY, id0 = e.pointerId;
          var up = function (u) { if (u.pointerId !== id0) return; cv.removeEventListener('pointerup', up, true); if (Math.hypot(u.clientX - x0, u.clientY - y0) < 8 && !pinch) select(under ? [under] : []); };
          cv.addEventListener('pointerup', up, true); panel.hidden = true; return;
        }
      }
      e.stopImmediatePropagation();
      if (e.button || op) return;
      e.preventDefault(); panel.hidden = true;
      if (!cv.contains(document.activeElement)) cv.focus({ preventScroll: true });
      op = begin(e); if (op) { op.id = e.pointerId; op.touch = e.pointerType === 'touch'; try { cv.setPointerCapture(e.pointerId); } catch (x) {} }
    }, true);
    function gesture() { var a = Array.from(touches.values()); return { x: (a[0][0] + a[1][0]) / 2, y: (a[0][1] + a[1][1]) / 2, d: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) }; }
    cv.addEventListener('pointermove', function (e) {
      if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch) {
        e.stopImmediatePropagation();
        if (touches.size < 2) return;
        var g = gesture(), v = view.view;
        view.set({ x: v.x + g.x - pinch.x, y: v.y + g.y - pinch.y, k: v.k });
        if (g.d && pinch.d) view.zoom(g.d / pinch.d, g.x, g.y);
        pinch = g; return;
      }
      if (op && e.pointerId === op.id) op.move(world(local(e)), e);
    }, true);
    function release(e) {
      touches.delete(e.pointerId);
      if (e.pointerId === penDown) penDown = null;
      if (pinch) { if (!touches.size) pinch = null; return; }
      if (!op || e.pointerId !== op.id) return;
      var o = op; op = null;
      if (e.type === 'pointerup') o.end(); else o.cancel();
    }
    cv.addEventListener('pointerup', release, true); cv.addEventListener('pointercancel', release, true);
    cv.addEventListener('dblclick', function (e) {
      if (readOnly || editing || tool !== 'select' || e.target.closest('.lg-mm-zoom, .lg-wb-ctx')) return;
      /* the capture above retargets the event, so look at what is under the pointer */
      var id = hit(document.elementFromPoint(e.clientX, e.clientY));
      if (id && map.get(id).type === 'table') { openTable(id); return; }
      if (id && map.get(id).type === 'frame') { fit([map.get(id)]); return; }
      if (id) { edit(id); return; }
      var p = world(local(e)), z = sizeOf('note'), n = make('note', [p[0] - z[0] / 2, p[1] - z[1] / 2], z[0], z[1]);
      if (add(n, 'Added')) { select([n.id]); edit(n.id, true); }
    });

    /* ----- keyboard ----- */
    function reading() { return data.items.slice().sort(function (a, b) { return a.y - b.y || a.x - b.x; }); }
    function focusItem(id) { select(withGroup(id)); els.get(id).g.focus({ preventScroll: true }); reveal(map.get(id)); }
    function reveal(n) {
      var b = bounds([n], map), v = view.view, c = screen([b.x + b.w / 2, b.y + b.h / 2]);
      if (c[0] < 0 || c[1] < 0 || c[0] > cv.clientWidth || c[1] > cv.clientHeight) view.set({ k: v.k, x: -(b.x + b.w / 2) * v.k, y: -(b.y + b.h / 2) * v.k });
    }
    rootEl.addEventListener('keydown', function (e) {
      if (editing || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || panel.contains(e.target)) return;
      var k = e.key, low = k.toLowerCase(), mod = e.ctrlKey || e.metaKey, id = hit(e.target), onBoard = e.target === cv || !!id, used = true;
      if (k === ' ' && onBoard) { space = true; cv.classList.add('is-hand'); }
      else if (mod && low === 'z') { step(e.shiftKey ? redo : undo, e.shiftKey ? undo : redo); cv.focus({ preventScroll: true }); }
      else if (mod && low === 'y') step(redo, undo);
      else if (mod && low === 'a') select(data.items.map(function (n) { return n.id; }));
      else if (mod && low === 'c') copySel();
      else if (mod && low === 'x') { copySel(); remove(); cv.focus({ preventScroll: true }); }
      else if (mod && low === 'v') paste();
      else if (mod && low === 'd') { copySel(); paste(); }
      else if (mod && low === 'g') regroup(!e.shiftKey);
      else if (mod && /^Arrow/.test(k) && id && sel.size === 1) grow(map.get(id), k.slice(5).toLowerCase());
      else if (mod || e.altKey) return;
      else if (k.length === 1 && k !== ' ' && id && sel.size === 1 && !readOnly && !map.get(id).locked && !/^(pen|highlight|image|table)$/.test(map.get(id).type)) edit(id, k);
      else if (k === 'Tab' && id) {
        var all = reading(), i = all.findIndex(function (n) { return n.id === id; }) + (e.shiftKey ? -1 : 1);
        if (i < 0 || i >= all.length) return;
        focusItem(all[i].id);
      }
      else if (/^Arrow/.test(k) && onBoard) {
        var d = e.shiftKey ? 40 : 8, dx = k === 'ArrowLeft' ? -d : k === 'ArrowRight' ? d : 0, dy = k === 'ArrowUp' ? -d : k === 'ArrowDown' ? d : 0;
        if (sel.size) { change('Moved', function () { movable(Array.from(sel)).forEach(function (n) { shift(n, dx, dy); }); }); if (id) els.get(id).g.focus({ preventScroll: true }); }
        else view.set({ k: view.view.k, x: view.view.x - dx * 4, y: view.view.y - dy * 4 });
      }
      else if (k === 'Enter' && e.target === cv) { if (tool === 'select' && data.items.length) focusItem(reading()[0].id); else placeAtCentre(); }
      else if ((k === 'Enter' || k === 'F2') && id) { select([id]); if (map.get(id).type === 'table') openTable(id); else edit(id); }
      else if ((k === 'Delete' || k === 'Backspace') && onBoard) { remove(); cv.focus({ preventScroll: true }); }
      else if (k === 'Escape') { if (!panel.hidden) panel.hidden = true; setTool('select'); select([]); cv.focus({ preventScroll: true }); }
      else {
        var t = k.length === 1 && TOOLS.filter(function (x) { return x[2].toLowerCase() === low; })[0];
        if (!t || toolButtons[t[0]].hidden) return;
        setTool(t[0]); cv.focus({ preventScroll: true }); if (t[0] === 'table') tableMenu(); else if (t[0] === 'image') { picker.value = ''; picker.click(); }
      }
      if (used) e.preventDefault();
    });
    function letGo() { space = false; cv.classList.remove('is-hand'); }
    rootEl.addEventListener('keyup', function (e) { if (e.key === ' ') letGo(); });
    cv.addEventListener('focusout', function (e) { if (!cv.contains(e.relatedTarget)) letGo(); });
    frames.addEventListener('change', function () { var f = map.get(frames.value); if (f) fit([f]); frames.value = ''; });
    ctx.addEventListener('keydown', function (e) { if (e.key === 'Escape') { setTool('select'); cv.focus({ preventScroll: true }); } });

    function fit(list) {
      if (!cv.clientWidth) return;
      list = list || data.items;
      var b = bounds(list, map), k = Math.max(MIN_K, Math.min(1, (cv.clientWidth - 48) / (b.w || 1), (cv.clientHeight - 48) / (b.h || 1)));
      view.set(list.length ? { k: k, x: -(b.x + b.w / 2) * k, y: -(b.y + b.h / 2) * k } : { k: 1, x: 0, y: 0 });
    }

    /* step through what is on the board, in reading order */
    function tour() {
      var list = data.items.filter(function (n) { return n.type !== 'connector' && n.type !== 'pen' && n.type !== 'highlight'; }).map(function (n) { var b = bounds([n], map); return { id: n.id, n: n, x: b.x, y: b.y, name: String(n.text || n.type).split('\n')[0] }; });
      list.sort(function (a, b) { return (a.n.type === 'frame' ? 0 : 1) - (b.n.type === 'frame' ? 0 : 1) || Math.round(a.y / 90) - Math.round(b.y / 90) || a.x - b.x; });
      return list;
    }
    function zoomTo(n) {
      var b = bounds([n], map), k = Math.max(MIN_K, Math.min(MAX_K, 1.8, (cv.clientWidth - 40) / (b.w || 1), (cv.clientHeight - 130) / (b.h || 1)));
      view.set({ k: k, x: -(b.x + b.w / 2) * k, y: -(b.y + b.h / 2) * k });
    }
    LG.boardStepper(rootEl, cv, { list: tour, show: function (it) { zoomTo(it.n); }, all: function () { fit(); } });

    /* ----- pictures, import and export ----- */
    function addImage(f) {
      if (!f || readOnly || full()) return;
      if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type) || f.size > 10e6) { say('Pick a PNG, JPEG, WebP or GIF up to 10 MB.'); return; }
      var url = URL.createObjectURL(f), im = new Image();
      im.onload = function () {
        var s = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * s)); c.height = Math.max(1, Math.round(im.height * s));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        var src = c.toDataURL(f.type === 'image/jpeg' ? 'image/jpeg' : 'image/png'), w = Math.min(320, c.width), h = Math.round(w * c.height / c.width), m = world([cv.clientWidth / 2, cv.clientHeight / 2]);
        var n = blank('image', { x: grid(m[0] - w / 2), y: grid(m[1] - h / 2), w: w, h: h, points: src, text: str(f.name, 120) });
        if (add(n, 'Picture added')) { setTool('select'); select([n.id]); }
      };
      im.onerror = function () { URL.revokeObjectURL(url); say('That picture could not be read.'); };
      im.src = url;
    }
    picker.addEventListener('change', function () { setTool('select'); addImage(picker.files[0]); });
    cv.addEventListener('dragover', function (e) { if (!readOnly) e.preventDefault(); });
    cv.addEventListener('drop', function (e) { e.preventDefault(); addImage(e.dataTransfer.files[0]); });
    function open(heading) {
      panel.textContent = ''; panel.classList.remove('is-wide'); panel.hidden = false; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', heading);
      var h = el('div', 'lg-mm-row'); h.append(el('b', null, heading), button('Close', '\u2715', function () { panel.hidden = true; bExport.focus(); })); panel.append(h); return panel;
    }
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { panel.hidden = true; bExport.focus(); } });
    /* Any CSS colour as #rrggbb, laid over the colour under it. */
    function themeColours() {
      var probe = el('span'), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 1; rootEl.append(probe);
      function read(v, under) {
        probe.style.color = under; probe.style.color = 'var(' + v + ', ' + under + ')';
        g.fillStyle = under; g.fillRect(0, 0, 1, 1); g.fillStyle = getComputedStyle(probe).color; g.fillRect(0, 0, 1, 1);
        return '#' + Array.from(g.getImageData(0, 0, 1, 1).data.slice(0, 3)).map(function (n) { return ('0' + n.toString(16)).slice(-2); }).join('');
      }
      var dark = getComputedStyle(probe).colorScheme.indexOf('dark') >= 0 || !!rootEl.closest('[data-theme="dark"], .is-night');
      var bg = read('--surface', dark ? '#111114' : '#ffffff');
      var T = { bg: bg, surface: bg, fg: read('--foreground', dark ? '#f4f4f6' : '#111111'), muted: read('--muted-foreground', dark ? '#b4b4bc' : '#55555e'), series: HEX.map(function (h, i) { return read('--lg-s' + (i + 1), h); }) };
      probe.remove(); return T;
    }
    function within(frame) { return data.items.filter(function (n) { if (n === frame) return true; var b = bounds([n], map); return b.x >= frame.x && b.y >= frame.y && b.x + b.w <= frame.x + frame.w && b.y + b.h <= frame.y + frame.h; }); }
    function png(list, filename, T) {
      var s = toSVG(list, map, T), im = new Image(), url = URL.createObjectURL(new Blob([s.text], { type: 'image/svg+xml' }));
      im.onload = function () {
        var k = Math.min(2, 8000 / Math.max(s.w, s.h)), c = document.createElement('canvas'); c.width = Math.round(s.w * k); c.height = Math.round(s.h * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(function (b) { if (b) download(filename + '.png', b); else say('The picture is too large to save as PNG.'); });
      };
      im.onerror = function () { URL.revokeObjectURL(url); say('PNG export failed. Try SVG.'); };
      im.src = url;
    }
    function fromList(text) {
      var rows = String(text || '').split('\n').map(function (t) { return t.replace(/^\s*([-*\u2022]|\d+[.)])\s+/, '').trim().slice(0, 4000); }).filter(Boolean);
      if (!rows.length || readOnly || data.items.length + rows.length > MAX) return;
      var box = defaults.note.box || 150, gap = 16, cols = Math.min(5, rows.length), b = bounds(data.items, map);
      var at = data.items.length ? [b.x + b.w + 48, b.y] : [-(cols * (box + gap) - gap) / 2, -box / 2], order = top();
      var made = rows.map(function (t, i) { var n = make('note', [at[0] + (i % cols) * (box + gap), at[1] + Math.floor(i / cols) * (box + gap)], box, box); n.text = t; n.order = order + i; return n; });
      setTool('select'); change(made.length + ' notes added', function () { data.items.push.apply(data.items, made); });
      select(made.map(function (m) { return m.id; })); fit(made);
    }
    function listPanel() {
      var p = open('Notes from a list'), a = el('textarea', 'lg-fc-ta'); a.rows = 6; a.placeholder = 'One note per line'; a.setAttribute('aria-label', 'One note per line');
      p.append(a, button('Add these notes', 'Add notes', function () { panel.hidden = true; fromList(a.value); cv.focus({ preventScroll: true }); })); a.focus();
    }
    /* ----- scenes ----- */
    function here() { var v = view.view; return { x: Math.round(-v.x / v.k * 10) / 10 || 0, y: Math.round(-v.y / v.k * 10) / 10 || 0, k: v.k }; }
    function goScene(id) {
      var c = data.diagram.scenes.filter(function (o) { return o.id === id; })[0];
      if (!c) return false;
      view.set({ k: c.k, x: -c.x * c.k, y: -c.y * c.k }); say('Showing ' + c.name); return true;
    }
    /* Scenes are saved with the board but are not part of undo. */
    function setScenes(next, what) {
      if (readOnly) return;
      var before = data.diagram.scenes; data.diagram.scenes = next;
      var changes = { upserts: [], deletes: [], diagram: copy(data.diagram) };
      if (opts.onChange) opts.onChange(copy(data), changes);
      if (!opts.save) { say(what); return; }
      var mine = epoch; say('Saving\u2026');
      Promise.resolve().then(function () { return opts.save(changes, copy(data)); }).then(function () { if (mine === epoch) say(what); }, function () {
        if (mine !== epoch) return;
        data.diagram.scenes = before; if (!panel.hidden && panel.getAttribute('aria-label') === 'Scenes') scenePanel(); say('Could not save. The change was undone.');
      });
    }
    function saveScene(name) {
      var list = data.diagram.scenes; if (readOnly || list.length >= 50) return;
      var c = here(); c.id = newId('v'); c.name = str(name, 80).trim() || 'Scene ' + (list.length + 1);
      setScenes(list.concat(c), 'Scene saved'); return c.id;
    }
    function scenePanel() {
      var p = open('Scenes'), list = data.diagram.scenes;
      if (!readOnly) {
        var row = el('div', 'lg-wb-scene'), name = el('input', 'lg-wb-name'); name.maxLength = 80; name.placeholder = 'Scene ' + (list.length + 1); name.setAttribute('aria-label', 'Name for this view');
        function keep() { saveScene(name.value); scenePanel(); }
        name.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); keep(); } });
        var add = button('Save this view', 'Save this view', keep); add.disabled = list.length >= 50;
        row.append(name, add); p.append(row);
      }
      if (!list.length) p.append(el('p', null, 'No scenes yet. Pan and zoom to a part of the board, then save it.'));
      list.forEach(function (c) {
        var row = el('div', 'lg-wb-scene');
        if (readOnly) row.append(el('span', 'lg-wb-name', c.name));
        else {
          var name = el('input', 'lg-wb-name'); name.value = c.name; name.maxLength = 80; name.setAttribute('aria-label', 'Rename ' + c.name);
          name.addEventListener('change', function () { var v = name.value.trim(); if (v) setScenes(data.diagram.scenes.map(function (o) { return o.id === c.id ? { id: o.id, name: v, x: o.x, y: o.y, k: o.k } : o; }), 'Scene renamed'); scenePanel(); });
          row.append(name);
        }
        row.append(button('Go to ' + c.name, 'Go', function () { panel.hidden = true; goScene(c.id); cv.focus({ preventScroll: true }); }));
        if (!readOnly) {
          var sure = false, del = button('Delete ' + c.name, 'Delete', function () {
            if (!sure) { sure = true; del.textContent = 'Sure?'; return; }
            setScenes(data.diagram.scenes.filter(function (o) { return o.id !== c.id; }), 'Scene deleted'); scenePanel();
          });
          row.append(button('Set ' + c.name + ' to this view', 'Update', function () { var v = here(); setScenes(data.diagram.scenes.map(function (o) { return o.id === c.id ? { id: o.id, name: o.name, x: v.x, y: v.y, k: v.k } : o; }), 'Scene updated'); }), del);
        }
        p.append(row);
      });
      var first = p.querySelector('input, .lg-wb-scene button'); if (first) first.focus();
    }
    function exportPanel(e, frame) {
      var p = open(frame ? 'Export ' + (frame.text || 'frame') : 'Export'), slug = ((frame ? frame.text : data.diagram.title) || 'whiteboard').toLowerCase().replace(/[^a-z0-9]+/g, '-'), row = el('div', 'lg-mm-row');
      function list() { return frame ? within(frame) : data.items; }
      var white = el('input'), lab = el('label', 'lg-wb-check'); white.type = 'checkbox'; lab.append(white, ' White background, for printing');
      function colours() { return white.checked ? PAPER : themeColours(); }
      row.append(button('Download PNG', 'PNG', function () { png(list(), slug, colours()); }),
        button('Download SVG', 'SVG', function () { download(slug + '.svg', new Blob([toSVG(list(), map, colours()).text], { type: 'image/svg+xml' })); }),
        button('Download JSON', 'JSON', function () { download(slug + '.json', new Blob([JSON.stringify({ diagram: data.diagram, items: list() }, null, 2)], { type: 'application/json' })); }));
      p.append(row, lab); row.firstChild.focus();
    }
    function importText(text) {
      var j, res;
      try { j = JSON.parse(text); res = clean(j && j.items); } catch (x) { open('Import').append(el('p', 'lg-mm-err', 'This could not be read: ' + x.message)); return; }
      var p = open('Import');
      p.append(el('p', null, res.items.length + ' objects.'));
      if (res.problems.length) { var ul = el('ul', 'lg-mm-err'); res.problems.slice(0, 20).forEach(function (t) { ul.append(el('li', null, t)); }); p.append(ul); }
      var go = button('Replace this board', 'Replace this board', function () {
        change('Imported ' + res.items.length + ' objects. Undo restores the old board.', function () { data.items = res.items; if (j.diagram && j.diagram.title) data.diagram.title = str(j.diagram.title); });
        if (j.diagram && j.diagram.scenes) setScenes(parseScenes(j.diagram.scenes), 'Imported ' + res.items.length + ' objects and the scenes.');
        panel.hidden = true; fit(); cv.focus({ preventScroll: true });
      });
      go.disabled = !res.items.length; p.append(go);
    }
    file.addEventListener('change', function () {
      var f = file.files[0]; if (!f) return;
      if (f.size > 20e6) { open('Import').append(el('p', 'lg-mm-err', 'The file is over 20 MB.')); return; }
      f.text().then(importText);
    });

    function setData(d) {
      var res = clean((d && d.items) || []), dg = (d && d.diagram) || {};
      data = { diagram: { id: str(dg.id) || newId('d'), title: str(dg.title) || 'Whiteboard', type: 'whiteboard', owner: str(dg.owner), modified: str(dg.modified), scenes: parseScenes(dg.scenes) }, items: res.items };
      data.items.forEach(function (n) { n.diagram = data.diagram.id; });
      epoch++; undo.length = redo.length = 0; sel.clear(); editing = null; op = null;
      els.forEach(function (e) { e.g.remove(); e.wire.remove(); }); els.clear();
      index(); render(); fit();
    }
    var wasW = 0;
    if (window.ResizeObserver) new ResizeObserver(function () { if (cv.clientWidth === wasW) return; var first = !wasW; wasW = cv.clientWidth; if (editing) paint(view.view); else fit(); }).observe(cv);
    setData(opts.data); setTool('select'); paint(view.view);

    return (host.__lgWhiteboard = { el: rootEl, data: function () { return copy(data); }, setData: setData, importText: importText, fit: function () { fit(); }, select: select, setTool: setTool, svg: function (white) { return toSVG(data.items, map, white ? PAPER : themeColours()).text; }, fromList: fromList, addTable: addTable, openTable: openTable, saveScene: saveScene, goScene: goScene, scenes: function () { return copy(data.diagram.scenes); } });
  };
})();

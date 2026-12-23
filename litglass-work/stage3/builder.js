
/* ---------- theme builder (Stage 3) ---------- */
(function () {
  'use strict';
  var LG = window.LitquidGlass; if (!LG || !LG.themes) return;
  var KEY = 'litquid:themes', DRAFT = 'u-draft', gn = 0;
  var GROUNDS = LG.__grounds = LG.__grounds || {};
  var SPEC = {}; LG.params.forEach(function (p) { SPEC[p.name] = p; });
  var GLASS = ['glassiness', 'edgeStrength', 'iridescence', 'tintAmount', 'frost', 'refract', 'dispersion', 'ior', 'thickness', 'bevel', 'magnify', 'caustics', 'rim', 'sculpt', 'tint', 'lightIntensity', 'lightCount', 'pointerLight'];
  var PART = { buttons: '.lg-btn', cards: '[data-lit="card"]', fields: '.lg-field', tabs: '.lg-seg, .lg-tabs' };
  var CHOICE = { shape: ['squircle', 'pill'], motion: ['off', 'calm', 'lively'], highlight: ['off', 'hover', 'on'] };
  var TYPES = ['solid', 'linear', 'radial', 'waves', 'nebula'];
  var HEX = /^#[0-9a-f]{6}$/i;
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* colour */
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function hex(c) { return '#' + c.map(function (v) { return ('0' + Math.round(clamp(v, 0, 255)).toString(16)).slice(-2); }).join(''); }
  function mix(a, b, t) { var x = rgb(a), y = rgb(b); return hex(x.map(function (v, i) { return v + (y[i] - v) * t; })); }
  function lum(h) { var c = rgb(h).map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
  function isDark(t) { return LG.themes.get(t.base).base === 'dark'; }
  function baseGround(t) { var B = LG.themes.get(t.base), s = B.ground && B.ground.solid; return HEX.test(s || '') ? s.toLowerCase() : (B.base === 'dark' ? '#06070b' : '#f4f5f8'); }

  /* The stops as they will be drawn: strength mixes them into the base theme's ground, "keep it subtle" limits how far
     they may move from it, and any stop that would drop body text under 4.5:1 is pulled back until it passes. */
  function effective(t) {
    var g = t.ground, base = baseGround(t), dark = isDark(t), B = LG.themes.get(t.base), adjusted = 0;
    var text = (B.ground && B.ground.mutedText) || (dark ? '#c3c7d4' : '#44474f'); if (!HEX.test(text)) text = dark ? '#c3c7d4' : '#44474f';
    var stops = g.stops.slice().sort(function (a, b) { return a.at - b.at; }).map(function (s) {
      var c = mix(base, s.color, g.strength / 100);
      if (g.subtle) { var x = rgb(base), y = rgb(c), far = Math.max.apply(null, y.map(function (v, i) { return Math.abs(v - x[i]); })), lim = dark ? 28 : 40; if (far > lim) c = mix(base, c, lim / far); }
      var n = 0; while (ratio(text, c) < 4.5 && n < 20) { c = mix(c, dark ? '#000000' : '#ffffff', .1); n++; }
      if (n) adjusted++;
      return { color: c, at: s.at };
    });
    return { stops: stops, adjusted: adjusted, text: text, worst: Math.min.apply(null, stops.map(function (s) { return ratio(text, s.color); })) };
  }

  /* one picture of the background, used by the glass shader and (as an image) by the CSS fallback */
  function paint(type, angle, stops) {
    var N = 384, cv = document.createElement('canvas'); cv.width = cv.height = N; var x = cv.getContext('2d');
    function lin(a, list) { var r = a * Math.PI / 180, dx = Math.sin(r), dy = -Math.cos(r), L = (Math.abs(dx) + Math.abs(dy)) * N / 2, g = x.createLinearGradient(N / 2 - dx * L, N / 2 - dy * L, N / 2 + dx * L, N / 2 + dy * L); list.forEach(function (s) { g.addColorStop(clamp(s.at / 100, 0, 1), s.color); }); return g; }
    function rgba(h, a) { return 'rgba(' + rgb(h).join(',') + ',' + a + ')'; }
    if (type === 'radial') { var a = angle * Math.PI / 180, cx = N / 2 + Math.sin(a) * N * .5, cy = N / 2 - Math.cos(a) * N * .5, rg = x.createRadialGradient(cx, cy, 0, cx, cy, N * 1.3); stops.forEach(function (s) { rg.addColorStop(clamp(s.at / 100, 0, 1), s.color); }); x.fillStyle = rg; x.fillRect(0, 0, N, N); return cv; }
    if (type === 'linear') { x.fillStyle = lin(angle, stops); x.fillRect(0, 0, N, N); return cv; }
    x.fillStyle = stops[0].color; x.fillRect(0, 0, N, N);
    var others = stops.length > 1 ? stops.slice(1) : stops;
    if (type === 'waves') { // wide, wavy, very subtle bands
      x.save(); x.translate(N / 2, N / 2); x.rotate((angle - 90) * Math.PI / 180); x.translate(-N, -N);
      others.concat(others).forEach(function (s, i, all) {
        var y = N * .45 + (N * 1.1) * (i + .5) / all.length, h = N * .22;
        for (var k = 5; k > 0; k--) { x.beginPath(); for (var px = 0; px <= 2 * N; px += 8) x[px ? 'lineTo' : 'moveTo'](px, y + Math.sin(px / (N * .28) + i * 2.1) * N * .06 - h * k / 6); for (px = 2 * N; px >= 0; px -= 8) x.lineTo(px, y + Math.sin(px / (N * .33) + i * 1.3) * N * .05 + h * k / 6); x.closePath(); x.fillStyle = rgba(s.color, .16); x.fill(); }
      }); x.restore(); return cv;
    }
    others.concat(others).forEach(function (s, i) { // nebula: stretched soft clouds, no round spots
      var h = function (n) { var v = Math.sin((i + 1) * 91.7 + n * 47.3) * 43758.5; return v - Math.floor(v); };
      x.save(); x.translate(h(1) * N, h(2) * N); x.rotate((angle + h(3) * 60) * Math.PI / 180); x.scale(1.8, .55);
      var r = N * (.25 + h(4) * .25), g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, rgba(s.color, .7)); g.addColorStop(.55, rgba(s.color, .32)); g.addColorStop(1, rgba(s.color, 0));
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.restore();
    });
    return cv;
  }

  /* theme objects */
  function hex6(v, d) { return HEX.test(v || '') ? v.toLowerCase() : d; }
  function fresh(base) {
    var B = LG.themes.get(base) || LG.themes.get('pearl'), g = Object.assign({}, (LG.themes.get(B.base) || {}).ground, B.ground), solid = hex6(g.solid, B.base === 'dark' ? '#06070b' : '#f4f5f8');
    var st = (g.stops || [solid, solid]).map(function (c, i) { return { color: hex6(c, solid), at: i * 100 }; });
    return { version: 1, name: 'My theme', base: base, scene: 'filament', ground: { type: 'solid', angle: 180, strength: 100, subtle: true, stops: st }, glass: {}, parts: {}, buttons: [], shape: 'squircle', motion: 'calm', highlight: 'off' };
  }
  function themeVars(t, id) {
    var T = LG.themes.get(t.base); T.id = id; T.name = t.name; delete T.order;
    var e = effective(t); T.ground = T.ground || {}; T.ground.stops = [e.stops[0].color, e.stops[e.stops.length - 1].color];
    var sc = T.scenes = T.scenes || {}, f = sc.filament = sc.filament || {}, s = sc.spectrum = sc.spectrum || {};
    if (t.warmth) f.kelvin = [Math.max(1800, t.warmth - 300), Math.min(6800, t.warmth + 300)];
    if (t.spectrum) s.colors = t.spectrum.slice();
    if (t.accent) { var w = ratio('#ffffff', t.accent) >= 4.5 ? '#ffffff' : '#101114'; [f, s].forEach(function (o) { o.accent = { color: t.accent, strong: t.accent, ring: t.accent, ink: isDark(t) ? mix(t.accent, '#ffffff', .35) : mix(t.accent, '#000000', .25), on: w }; o.key = { color: t.accent, ink: w }; }); }
    return T;
  }
  function decl(o) { return Object.keys(o).filter(function (k) { return SPEC[k] && o[k] != null; }).map(function (k) { return SPEC[k].css + ':' + o[k] + ';'; }).join(''); }
  function extraCss(t, id, key, url) {
    var p = '[data-palette="' + id + '"]', out = [];
    if (t.ground.type !== 'solid') {
      out.push(p + '{--lit-ground-custom:' + key + ';}');
      out.push(p + ' .lg-stage[data-stage-ground="gradient"]:not(.is-night):not(.is-mist), ' + p + '.lg-stage[data-stage-ground="gradient"]{background:url(' + url + ') center/100% 100% !important;}');
    } else out.push(p + '{--lit-ground-custom:none;}');
    Object.keys(t.parts || {}).forEach(function (k) { var d = decl(t.parts[k]); if (d && PART[k]) out.push(PART[k].split(', ').map(function (s) { return p + ' ' + s; }).join(', ') + '{' + d + '}'); });
    (t.buttons || []).forEach(function (b) { var d = decl(b.glass || {}); if (d) out.push('[data-lit-type="' + String(b.name).replace(/["\\\n]/g, '') + '"]{' + d + '}'); });
    return out.join('\n');
  }
  function styleFor(id) { var n = 'litquid-x-' + id, s = document.getElementById(n); if (!s) { s = document.createElement('style'); s.id = n; document.head.appendChild(s); } return s; }
  function install(t, id, key) {
    var url = '';
    if (t.ground.type !== 'solid') { var e = effective(t); GROUNDS[key] = { canvas: paint(t.ground.type, t.ground.angle, e.stops), v: ++gn }; url = GROUNDS[key].canvas.toDataURL(); }
    LG.themes.define(themeVars(t, id));
    styleFor(id).textContent = extraCss(t, id, key, url);
  }
  function settings(t) {
    var v = {}; Object.keys(t.glass).forEach(function (k) { v[k] = t.glass[k]; });
    v.lightMode = t.scene === 'spectrum' ? 'spectrum' : 'warm'; v.stageGround = t.ground.type === 'solid' ? 'solid' : 'gradient';
    v.shape = t.shape; v.motion = t.motion; v.highlight = t.highlight; return v;
  }

  /* saved themes: personal, in this browser */
  function read() { try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && j.themes) return j; } catch (e) { } return { themes: {} }; }
  var mem = read();
  function write() { try { localStorage.setItem(KEY, JSON.stringify(mem)); return true; } catch (e) { return false; } }
  function loadAll() { Object.keys(mem.themes).forEach(function (id) { try { var r = validate(mem.themes[id]); if (r.theme) install(r.theme, id, id); } catch (e) { /* skip a broken entry */ } }); }
  function reapply() { try { var m = localStorage.getItem('litquid:colormode'); if (m && mem.themes[m]) LG.colorMode(m); } catch (e) { } }
  function idFor(name, keep) { var s = 'u-' + (String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'theme'), id = s, n = 2; while (id === DRAFT || (mem.themes[id] && id !== keep)) id = s + '-' + n++; return id; }
  function save(t, keep) { var id = idFor(t.name, keep); if (keep && keep !== id) delete mem.themes[keep]; mem.themes[id] = copy(t); var ok = write(); install(t, id, id); return { id: id, stored: ok }; }
  function remove(id) { delete mem.themes[id]; write(); }
  function use(id) { var t = mem.themes[id]; if (!t) return; LG.colorMode(id); var v = settings(t); LG.configure(v, undefined, { replace: true }); }

  /* checking a theme that came from a file: data only, every field checked, unknown ones named */
  function validate(raw, lines) {
    var msg = [], L = function (path) { return lines && lines[path] ? lines[path] : null; };
    function say(path, text) { msg.push({ line: L(path), text: text }); }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { theme: null, messages: [{ line: null, text: 'This is not a theme file.' }] };
    var base = String(raw.base || 'pearl').toLowerCase(), B = LG.themes.get(base);
    if (!B || /^u-/.test(base)) { say('base', 'base "' + base + '" is not a built-in theme, Pearl is used'); base = 'pearl'; }
    var t = fresh(base);
    function num(path, v, lo, hi) { var n = typeof v === 'number' ? v : parseFloat(v); if (!isFinite(n)) { say(path, path + ' is not a number, it is ignored'); return null; } if (n < lo || n > hi) { var c = clamp(n, lo, hi); say(path, path + ' ' + n + ' is outside ' + lo + ' to ' + hi + ', it is set to ' + c); return c; } return n; }
    function col(path, v) { v = String(v).toLowerCase(); if (HEX.test(v)) return v; say(path, path + ' "' + v + '" is not a #rrggbb colour, it is ignored'); return null; }
    function pick(path, v, list) { v = v === false ? 'off' : v === true ? 'on' : String(v).toLowerCase(); if (list.indexOf(v) >= 0) return v; say(path, path + ' must be one of ' + list.join(', ')); return null; }
    function glass(path, o, into) { if (!o || typeof o !== 'object') { say(path, path + ' is not a list of settings'); return; } Object.keys(o).forEach(function (k) { var p = path + '.' + k; if (k === 'tintColor') { var c = col(p, o[k]); if (c) into[k] = c; } else if (GLASS.indexOf(k) < 0) say(p, '"' + k + '" is not a glass setting, it is ignored'); else { var n = num(p, o[k], SPEC[k].min, SPEC[k].max); if (n != null) into[k] = n; } }); }
    Object.keys(raw).forEach(function (k) {
      var v = raw[k];
      if (k === 'version') { if (+v !== 1) say(k, 'version ' + v + ' is newer than this builder, known fields are read'); }
      else if (k === 'base') { /* read above */ }
      else if (k === 'name') t.name = String(v).slice(0, 60) || t.name;
      else if (k === 'scene') t.scene = pick(k, v, ['filament', 'spectrum']) || t.scene;
      else if (CHOICE[k]) t[k] = pick(k, v, CHOICE[k]) || t[k];
      else if (k === 'warmth') { var w = num(k, v, 1800, 6500); if (w != null) t.warmth = w; }
      else if (k === 'accent') { var a = col(k, v); if (a) t.accent = a; }
      else if (k === 'spectrum') { var cs = Array.isArray(v) ? v.map(function (c) { return col(k, c); }) : []; if (cs.length === 5 && cs.every(Boolean)) t.spectrum = cs; else say(k, 'spectrum needs five #rrggbb colours, it is ignored'); }
      else if (k === 'glass') glass(k, v, t.glass);
      else if (k === 'parts') Object.keys(v || {}).forEach(function (p) { if (!PART[p]) say('parts.' + p, '"' + p + '" is not a component group, it is ignored'); else { t.parts[p] = {}; glass('parts.' + p, v[p], t.parts[p]); } });
      else if (k === 'buttons') (Array.isArray(v) ? v : []).forEach(function (b, i) { if (!b || !b.name) { say(k, 'button type ' + (i + 1) + ' has no name, it is ignored'); return; } var o = { name: String(b.name).replace(/["\\\n]/g, '').slice(0, 40), glass: {} }; glass('buttons', b.glass || {}, o.glass); t.buttons.push(o); });
      else if (k === 'ground') Object.keys(v || {}).forEach(function (f) {
        var x = v[f], p = 'ground.' + f;
        if (f === 'type') t.ground.type = pick(p, x, TYPES) || t.ground.type;
        else if (f === 'angle') { var n = num(p, x, 0, 360); if (n != null) t.ground.angle = n; }
        else if (f === 'strength') { n = num(p, x, 0, 100); if (n != null) t.ground.strength = n; }
        else if (f === 'subtle') t.ground.subtle = !(x === false || x === 'false' || x === 'off');
        else if (f === 'stops') {
          var list = (Array.isArray(x) ? x : []).slice(0, 6).map(function (s, i, all) { var o = typeof s === 'string' ? { color: s, at: Math.round(i * 100 / Math.max(1, all.length - 1)) } : (s || {}); var c = col(p, o.color), at = num(p, o.at == null ? 0 : o.at, 0, 100); return c ? { color: c, at: at == null ? 0 : at } : null; }).filter(Boolean);
          if (Array.isArray(x) && x.length > 6) say(p, 'only the first six stops are kept');
          if (list.length >= 2) t.ground.stops = list; else say(p, 'a gradient needs two good stops, the base theme\u2019s are used');
        } else say(p, '"' + f + '" is not a background field, it is ignored');
      });
      else say(k, '"' + k + '" is not a theme field, it is ignored');
    });
    return { theme: t, messages: msg };
  }

  /* the YAML this writes, plus block maps, "- " lists and inline [] {} typed by hand */
  function yv(v) { if (Array.isArray(v)) return '[' + v.map(yv).join(', ') + ']'; if (v && typeof v === 'object') return '{ ' + Object.keys(v).map(function (k) { return k + ': ' + yv(v[k]); }).join(', ') + ' }'; if (typeof v === 'string') return /^[A-Za-z][\w -]*$/.test(v) && !/^(true|false|null)$/i.test(v) && !/\s$/.test(v) ? v : JSON.stringify(v); return String(v); }
  function toYaml(t) {
    var out = [];
    ['version', 'name', 'base', 'scene', 'warmth', 'accent', 'spectrum', 'shape', 'motion', 'highlight'].forEach(function (k) { if (t[k] != null) out.push(k + ': ' + yv(t[k])); });
    out.push('ground:'); ['type', 'angle', 'strength', 'subtle'].forEach(function (k) { out.push('  ' + k + ': ' + yv(t.ground[k])); }); out.push('  stops:'); t.ground.stops.forEach(function (s) { out.push('    - ' + yv(s)); });
    if (Object.keys(t.glass).length) { out.push('glass:'); Object.keys(t.glass).forEach(function (k) { out.push('  ' + k + ': ' + yv(t.glass[k])); }); }
    var parts = Object.keys(t.parts).filter(function (k) { return Object.keys(t.parts[k]).length; });
    if (parts.length) { out.push('parts:'); parts.forEach(function (k) { out.push('  ' + k + ': ' + yv(t.parts[k])); }); }
    if (t.buttons.length) { out.push('buttons:'); t.buttons.forEach(function (b) { out.push('  - ' + yv(b)); }); }
    return out.join('\n') + '\n';
  }
  function fromYaml(src) {
    var rows = [], lines = {};
    String(src).slice(0, 20000).split(/\r?\n/).forEach(function (l, i) { var q = null, k, c; for (k = 0; k < l.length; k++) { c = l[k]; if (q) { if (c === '\\') k++; else if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '#' && (k === 0 || /\s/.test(l[k - 1]))) break; } l = l.slice(0, k).replace(/\s+$/, ''); if (l.trim() && l.trim() !== '---') rows.push({ n: i + 1, ind: l.length - l.replace(/^ +/, '').length, s: l.trim() }); });
    function fail(n, why) { var e = new Error(why); e.line = n; throw e; }
    function flow(s, n) {
      var i = 0;
      function ws() { while (s[i] === ' ') i++; }
      function val(depth) {
        ws(); var c = s[i]; if (depth > 6) fail(n, 'too deeply nested');
        if (c === '[' || c === '{') { var map = c === '{', end = map ? '}' : ']', o = map ? {} : []; i++; ws(); while (s[i] !== end) { if (i >= s.length) fail(n, 'missing ' + end); if (map) { var m = /^["']?([\w.-]+)["']?\s*:/.exec(s.slice(i)); if (!m) fail(n, 'expected "name: value"'); i += m[0].length; safe(m[1], n); o[m[1]] = val(depth + 1); } else o.push(val(depth + 1)); ws(); if (s[i] === ',') { i++; ws(); } else if (s[i] !== end) fail(n, 'missing , or ' + end); } i++; return o; }
        if (c === '"' || c === "'") { var j = i + 1; while (j < s.length && s[j] !== c) j += s[j] === '\\' ? 2 : 1; if (j >= s.length) fail(n, 'missing closing quote'); var raw = s.slice(i, j + 1); i = j + 1; if (c === '"') { try { return JSON.parse(raw); } catch (e) { fail(n, 'bad quoted text'); } } return raw.slice(1, -1); }
        var st = i; while (i < s.length && (depth === 0 || !/[,\]}]/.test(s[i]))) i++; var w = s.slice(st, i).trim();
        return w === 'true' ? true : w === 'false' ? false : /^-?\d+(\.\d+)?$/.test(w) ? +w : w;
      }
      var v = val(0); ws(); if (i < s.length) fail(n, 'unexpected "' + s.slice(i) + '"'); return v;
    }
    function safe(k, n) { if (k === '__proto__' || k === 'constructor' || k === 'prototype') fail(n, '"' + k + '" cannot be used'); }
    var p = 0;
    function block(ind, path) {
      var list = /^- /.test(rows[p].s), o = list ? [] : {};
      while (p < rows.length && rows[p].ind >= ind) {
        var r = rows[p]; if (r.ind > ind) fail(r.n, 'the indent does not match');
        if (list) { if (!/^- /.test(r.s)) break; o.push(flow(r.s.slice(2).trim(), r.n)); p++; continue; }
        var m = /^([\w.-]+)\s*:(.*)$/.exec(r.s); if (!m) fail(r.n, 'expected "name: value"'); safe(m[1], r.n);
        var key = m[1], rest = m[2].trim(), full = path ? path + '.' + key : key; lines[full] = r.n; p++;
        if (rest) { o[key] = flow(rest, r.n); if (o[key] && typeof o[key] === 'object') Object.keys(o[key]).forEach(function (k) { lines[full + '.' + k] = r.n; }); }
        else if (p < rows.length && (rows[p].ind > ind || (rows[p].ind === ind && /^- /.test(rows[p].s)))) o[key] = block(rows[p].ind, full);
        else o[key] = {};
      }
      return o;
    }
    try { if (!rows.length) return { theme: null, messages: [{ line: null, text: 'The file is empty.' }] }; var raw = block(rows[0].ind, ''); if (p < rows.length) fail(rows[p].n, 'the indent does not match'); return validate(raw, lines); }
    catch (e) { return { theme: null, messages: [{ line: e.line || null, text: e.line ? e.message : 'The file could not be read.' }] }; }
  }
  function cssOf(t, keep) { var id = keep || idFor(t.name), key = id, url = t.ground.type === 'solid' ? '' : paint(t.ground.type, t.ground.angle, effective(t).stops).toDataURL(); install(t, DRAFT, DRAFT); var c = LG.themes.css(DRAFT) + '\n' + extraCss(t, DRAFT, key, url); return c.split('"' + DRAFT + '"').join('"' + id + '"'); }

  LG.builder = { list: function () { return Object.keys(mem.themes).map(function (id) { return { id: id, name: mem.themes[id].name }; }); }, get: function (id) { return mem.themes[id] ? copy(mem.themes[id]) : null; },
    fresh: fresh, save: save, remove: remove, use: use, toYaml: toYaml, fromYaml: fromYaml, css: cssOf, effective: effective };
  loadAll(); reapply();
  window.addEventListener('storage', function (e) { if (e.key === KEY) { mem = read(); loadAll(); reapply(); LG.refresh(); } });

  /* ---------- the page: LitquidGlass.themeBuilder(element) ---------- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(text, fn, cls) { var b = el('button', cls || 'tb-b', text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  LG.themeBuilder = function (host) {
    var cur = null, curId = null, part = 'all', hist = [], last, open = {}, stopI = 0, pend = 0, note = '', armed = false;
    var showing = LG.palette();
    if (mem.themes[showing]) { curId = showing; cur = validate(mem.themes[showing]).theme; }
    else { cur = fresh(showing); var th = LG.theme(); cur.scene = th.lightMode === 'spectrum' ? 'spectrum' : 'filament'; }
    last = JSON.stringify(cur);
    host.classList.add('tb'); host.textContent = '';
    var top = el('div', 'tb-top'), body = el('div', 'tb-body'), panel = el('div', 'tb-panel'), main = el('div', 'tb-main'), bar = el('div', 'tb-bar'), view = el('div', 'tb-view'), pv = el('div', 'tb-pv'), dlg = el('div', 'tb-scrim'), status = el('span', 'tb-status'); status.setAttribute('role', 'status');
    host.append(top, body, dlg); body.append(panel, main); main.append(bar, view); view.append(pv); dlg.hidden = true;

    function dirty() { return !curId || JSON.stringify(cur) !== JSON.stringify(validate(mem.themes[curId] || {}).theme); }
    function change(fn, quiet) { fn(cur); var now = JSON.stringify(cur); if (now === last) return; if (!quiet) { hist.push(last); if (hist.length > 60) hist.shift(); last = now; } apply(); }
    function commit() { var now = JSON.stringify(cur); if (now !== last) { hist.push(last); last = now; } render(); }
    function set(fn) { change(fn); render(); }
    function load(t, id) { cur = copy(t); curId = id; hist = []; last = JSON.stringify(cur); part = 'all'; stopI = 0; apply(); render(); }

    /* preview: the draft is scoped to this wrapper, so nothing outside changes until Save */
    var applied = [];
    function apply() { if (pend) return; pend = requestAnimationFrame(function () { pend = 0;
      install(cur, DRAFT, DRAFT);
      pv.setAttribute('data-palette', DRAFT); pv.setAttribute('data-theme', isDark(cur) ? 'dark' : 'light');
      var st = pv.querySelector('.lg-stage');
      if (st) {
        var v = settings(cur), gone = {}; applied.forEach(function (k) { if (v[k] == null) gone[k] = null; }); applied = Object.keys(v);
        var hl = v.highlight; delete v.highlight; LG.set(st, Object.assign(gone, v)); st.setAttribute('data-light', v.lightMode); st.setAttribute('data-glass-highlight', hl);
        st.classList.toggle('is-gradient', v.stageGround === 'gradient'); st.classList.toggle('is-solid', v.stageGround === 'solid');
        LG.refresh();
      }
      contrast();
    }); }

    var chip = el('span', 'tb-chip');
    function contrast() { var e = effective(cur), bg = cur.ground.type === 'solid' ? baseGround(cur) : null, n = bg ? 0 : e.adjusted, ok = (bg ? ratio(e.text, bg) : e.worst) >= 4.5;
      chip.textContent = (ok ? '\u2713 Background text contrast passes' : '\u26A0 Background text contrast is under 4.5:1') + (n ? ' \u00B7 ' + n + (n > 1 ? ' colours' : ' colour') + ' adjusted' : ''); }

    function seg(options, value, fn, label) { var s = el('div', 'tb-seg'); s.setAttribute('role', 'group'); if (label) s.setAttribute('aria-label', label); options.forEach(function (o) { var b = btn(o[1], function () { fn(o[0]); }, ''); b.setAttribute('aria-pressed', String(o[0] === value)); s.append(b); }); return s; }
    function sec(title, extra) { var s = el('div', 'tb-sec'), h = el('div', 'tb-sh'); h.append(el('span', null, title)); if (extra) h.append(extra); s.append(h); panel.append(s); return s; }
    function row(label, ctl, changed, reset) { var r = el('div', 'tb-row'), l = el('span', 'tb-l', label); if (changed) { var x = btn('\u21BA', reset, 'tb-reset'); x.setAttribute('aria-label', 'Reset ' + label); x.title = 'Changed. Reset'; l.append(x); } r.append(l, ctl); return r; }
    function slider(into, label, value, min, max, step, unit, onInput, changed, reset) {
      var w = el('div', 'tb-sl'), i = el('input'), out = el('output', null, value + unit); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = value; i.setAttribute('aria-label', label);
      var fill = function () { i.style.setProperty('--f', ((i.value - min) / (max - min) * 100) + '%'); }; fill();
      i.addEventListener('input', function () { out.textContent = i.value + unit; fill(); change(function () { onInput(+i.value); }, true); });
      i.addEventListener('change', commit); w.append(i, out); into.append(row(label, w, changed, reset));
    }
    function target() { return part === 'all' ? cur.glass : (cur.parts[part] = cur.parts[part] || {}); }
    var NAMES = { glassiness: 'Glassiness', lightIntensity: 'Light', tintAmount: 'Tint', iridescence: 'Iridescence', edgeStrength: 'Edge light', frost: 'Frost', refract: 'Refraction', dispersion: 'Colour split', ior: 'Bend (IOR)', thickness: 'Thickness', bevel: 'Bevel', magnify: 'Magnify', caustics: 'Caustics', rim: 'Rim', sculpt: 'Sculpt', tint: 'Lightness', lightCount: 'Lights', pointerLight: 'Pointer light' };
    function param(into, k) { var p = SPEC[k], g = target(), has = g[k] != null;
      slider(into, NAMES[k], has ? g[k] : (part !== 'all' && cur.glass[k] != null ? cur.glass[k] : p.default), p.min, p.max, p.step, '', function (v) { target()[k] = v; }, has, function () { set(function () { delete target()[k]; }); }); }
    function colour(into, label, value, onInput, changed, reset) { var i = el('input', 'tb-col'); i.type = 'color'; i.value = value; i.setAttribute('aria-label', label); var code = el('code', null, value.toUpperCase()), w = el('div', 'tb-cw'); i.addEventListener('input', function () { code.textContent = i.value.toUpperCase(); change(function () { onInput(i.value); }, true); }); i.addEventListener('change', commit); w.append(i, code); into.append(row(label, w, changed, reset)); }
    function details(into, name, fill) { var d = el('details', 'tb-acc'), s = el('summary', null, name); d.append(s); d.open = !!open[name]; d.addEventListener('toggle', function () { open[name] = d.open; }); fill(d); into.append(d); }

    function renderTop() {
      top.textContent = '';
      var name = el('input', 'tb-name'); name.value = cur.name; name.maxLength = 60; name.setAttribute('aria-label', 'Theme name'); name.addEventListener('change', function () { set(function (t) { t.name = name.value.trim() || 'My theme'; }); });
      var undo = btn('Undo', function () { if (!hist.length) return; last = hist.pop(); cur = JSON.parse(last); apply(); render(); }); undo.disabled = !hist.length;
      var del = btn(armed ? 'Confirm delete' : 'Delete', function () { if (!armed) { armed = true; render(); setTimeout(function () { if (armed) { armed = false; render(); } }, 3000); return; } armed = false; var b = cur.base; remove(curId); if (LG.palette() === curId) { LG.colorMode(b); LG.configure(settings(fresh(b)), undefined, { replace: true }); } note = 'Theme deleted'; load(fresh(b), null); });
      top.append(el('h1', 'tb-h', 'Theme builder'), name, el('span', 'tb-muted', 'from ' + (LG.themes.get(cur.base).name || cur.base) + (dirty() ? ' \u00B7 unsaved' : ' \u00B7 saved')), status, el('span', 'tb-sp'), undo,
        btn('Duplicate', function () { var t = copy(cur); t.name = (t.name + ' copy').slice(0, 60); note = 'Copy made. Save to keep it'; load(t, null); }));
      if (curId) top.append(del);
      top.append(btn('Import', importDialog), btn('Export', exportDialog), btn('Save theme', function () { var r = save(cur, curId); curId = r.id; use(r.id); note = r.stored ? 'Saved and applied' : 'Applied, but this browser blocks saving'; apply(); render(); }, 'tb-b tb-pri'));
      status.textContent = note; note = '';
    }

    function renderPanel() {
      var y = panel.scrollTop; panel.textContent = '';
      var base = fresh(cur.base), all = part === 'all';
      var s = sec('Apply to'); s.append(seg([['all', 'Everything'], ['buttons', 'Buttons'], ['cards', 'Cards'], ['fields', 'Fields'], ['tabs', 'Tabs']], part, function (v) { part = v; render(); }, 'Apply to'));
      if (all) {
        s = sec('Theme', btn('+ New', function () { load(fresh(cur.base), null); }, 'tb-link'));
        var grid = el('div', 'tb-themes');
        LG.themes.list().filter(function (T) { return T.builtIn; }).forEach(function (T) { var c;
          var fg = fresh(T.id).ground.stops; c = [fg[0].color, fg[1].color];
          var b = btn('', function () { var n = fresh(T.id); n.name = cur.name; n.scene = cur.scene; n.glass = cur.glass; n.parts = cur.parts; n.buttons = cur.buttons; n.shape = cur.shape; n.motion = cur.motion; n.highlight = cur.highlight; set(function () { cur = n; }); apply(); render(); }, 'tb-th');
          var u = el('u'); u.style.background = 'linear-gradient(135deg,' + c[0] + ',' + c[1] + ')'; b.append(u, el('span', null, T.name)); b.setAttribute('aria-pressed', String(cur.base === T.id)); grid.append(b); });
        s.append(grid);
        var mine = LG.builder.list(); if (mine.length) { s.append(el('div', 'tb-muted tb-gap', 'My themes')); var c = el('div', 'tb-chips'); mine.forEach(function (m) { var b = btn(m.name, function () { load(validate(mem.themes[m.id]).theme, m.id); }, 'tb-chipb'); b.setAttribute('aria-pressed', String(m.id === curId)); c.append(b); }); s.append(c); }
        s = sec('Style'); var chips = el('div', 'tb-chips');
        var PR = LG.presets || {};
        ['studio', 'crystal', 'frosted', 'smoked'].forEach(function (k) { if (!PR[k]) return; var vals = {}; Object.keys(PR[k].values).forEach(function (n) { if (GLASS.indexOf(n) >= 0) vals[n] = PR[k].values[n]; });
          var b = btn(PR[k].label, function () { set(function (t) { GLASS.forEach(function (n) { if (!/^(light|pointer)/.test(n)) delete t.glass[n]; }); Object.assign(t.glass, vals); }); }, 'tb-chipb'); b.setAttribute('aria-pressed', String(Object.keys(vals).every(function (n) { return cur.glass[n] === vals[n]; }))); chips.append(b); });
        s.append(chips);
      }
      var n = all ? Object.keys(cur.glass).length : Object.keys(cur.parts[part] || {}).length;
      var rs = n ? btn(n + (n > 1 ? ' changes' : ' change') + ' \u00B7 Reset all', function () { set(function (t) { if (all) t.glass = {}; else delete t.parts[part]; }); }, 'tb-link') : null;
      s = sec(all ? 'Adjust' : 'Adjust ' + part, rs);
      if (all) {
        var two = el('div', 'tb-two');
        two.append(seg([['filament', 'Filament'], ['spectrum', 'Spectrum']], cur.scene, function (v) { set(function (t) { t.scene = v; }); }, 'Light scene'),
          seg([[false, 'Light'], [true, 'Dark']], isDark(cur), function (d) { if (d === isDark(cur)) return; set(function (t) { var b = d ? 'onyx' : 'pearl'; t.base = b; t.ground.stops = fresh(b).ground.stops; }); }, 'Light or dark'));
        s.append(two);
      }
      param(s, 'glassiness'); if (all) param(s, 'lightIntensity');
      if (all) slider(s, 'Warmth', cur.warmth || 2400, 1800, 6500, 100, 'K', function (v) { cur.warmth = v; }, !!cur.warmth, function () { set(function (t) { delete t.warmth; }); });
      param(s, 'tintAmount'); var g = target(); colour(s, 'Tint colour', g.tintColor || '#7c8cf0', function (v) { target().tintColor = v; }, !!g.tintColor, function () { set(function () { delete target().tintColor; }); });
      param(s, 'iridescence');
      if (all) {
        [['shape', 'Shape', ['Squircle', 'Pill']], ['motion', 'Motion', ['Off', 'Calm', 'Lively']], ['highlight', 'Highlight', ['Off', 'Hover', 'On']]].forEach(function (c) {
          s.append(row(c[1], seg(CHOICE[c[0]].map(function (v, i) { return [v, c[2][i]]; }), cur[c[0]], function (v) { set(function (t) { t[c[0]] = v; }); }, c[1]), cur[c[0]] !== base[c[0]], function () { set(function (t) { t[c[0]] = base[c[0]]; }); })); });
        background(s, base);
      }
      var copyB = btn('Copy code', function () { copyOut('LitquidGlass.configure(' + JSON.stringify(settings(cur), null, 2) + ');'); }, 'tb-link');
      s = sec('Advanced', copyB);
      details(s, 'Glass and edge', function (d) { ['frost', 'edgeStrength', 'refract', 'dispersion', 'ior', 'thickness', 'bevel', 'magnify', 'caustics', 'tint'].forEach(function (k) { param(d, k); }); if (all) ['rim', 'sculpt'].forEach(function (k) { param(d, k); }); });
      if (all) {
        details(s, 'Light', function (d) { ['lightCount', 'pointerLight'].forEach(function (k) { param(d, k); }); });
        details(s, 'Colours', function (d) {
          var B = LG.themes.get(cur.base), bs = (B.scenes || {}), acc = (bs.filament && bs.filament.accent && bs.filament.accent.color);
          colour(d, 'Accent', cur.accent || hex6(acc, '#2563eb'), function (v) { cur.accent = v; }, !!cur.accent, function () { set(function (t) { delete t.accent; }); });
          var sp = cur.spectrum || (bs.spectrum && bs.spectrum.colors) || ['#22d3ee', '#3b82f6', '#8b5cf6', '#e879f9', '#fb7185'];
          sp.forEach(function (c, i) { colour(d, 'Spectrum ' + (i + 1), hex6(c, '#8888ff'), function (v) { if (!cur.spectrum) cur.spectrum = sp.map(function (x) { return hex6(x, '#8888ff'); }); cur.spectrum[i] = v; }, !!cur.spectrum, function () { set(function (t) { delete t.spectrum; }); }); });
        });
        details(s, 'Buttons', function (d) {
          cur.buttons.forEach(function (b, i) { var r = el('div', 'tb-cw tb-gap'); r.append(el('span', null, b.name), el('span', 'tb-sp'), btn('Remove', function () { set(function (t) { t.buttons.splice(i, 1); }); })); d.append(r); });
          var nm = el('input', 'tb-name'); nm.placeholder = 'Name this button type'; nm.setAttribute('aria-label', 'Button type name'); nm.maxLength = 40;
          var r = el('div', 'tb-cw tb-gap'); r.append(nm, btn('Save type', function () { var v = nm.value.trim().replace(/["\\]/g, ''); if (!v) { nm.focus(); return; } set(function (t) { var glass = Object.assign({}, t.glass, t.parts.buttons || {}); t.buttons = t.buttons.filter(function (b) { return b.name !== v; }).concat([{ name: v, glass: glass }]); }); }));
          d.append(r, el('p', 'tb-muted', 'Saves the current button glass. An app uses it with data-lit-type="name".'));
        });
      }
      panel.scrollTop = y;
    }

    function background(s, base) {
      var G = cur.ground, changed = JSON.stringify(G) !== JSON.stringify(base.ground);
      s.append(row('Background', seg([[true, 'Solid'], [false, 'Gradient']], G.type === 'solid', function (solid) { set(function (t) { t.ground.type = solid ? 'solid' : 'linear'; }); }, 'Background'), changed, function () { set(function (t) { t.ground = fresh(t.base).ground; }); }));
      if (G.type === 'solid') return;
      var box = el('div', 'tb-box'); s.append(box);
      box.append(seg([['linear', 'Linear'], ['radial', 'Radial'], ['waves', 'Waves'], ['nebula', 'Nebula']], G.type, function (v) { set(function (t) { t.ground.type = v; }); }, 'Gradient type'));
      stopI = Math.min(stopI, G.stops.length - 1);
      var pic = el('canvas', 'tb-grad'), bar2 = el('div', 'tb-gbar'); pic.width = 384; pic.height = 384; box.append(pic, bar2);
      function draw() { pic.getContext('2d').drawImage(paint(cur.ground.type, cur.ground.angle, effective(cur).stops), 0, 0);
        bar2.style.background = 'linear-gradient(90deg,' + cur.ground.stops.slice().sort(function (a, b) { return a.at - b.at; }).map(function (x) { return x.color + ' ' + x.at + '%'; }).join(',') + ')'; }
      G.stops.forEach(function (st, i) {
        var h = btn('', function () { }, 'tb-stop'); h.style.left = st.at + '%'; h.style.background = st.color; h.setAttribute('aria-label', 'Stop ' + (i + 1) + ' at ' + st.at + '%. Arrow keys move it'); h.setAttribute('aria-pressed', String(i === stopI));
        var move = function (at) { st = cur.ground.stops[i]; st.at = clamp(Math.round(at), 0, 100); h.style.left = st.at + '%'; change(function () { }, true); apply(); draw(); };
        h.addEventListener('pointerdown', function (e) { e.preventDefault(); h.setPointerCapture(e.pointerId); var moved = false, x0 = e.clientX;
          var mv = function (ev) { if (!moved && Math.abs(ev.clientX - x0) < 3) return; moved = true; var r = bar2.getBoundingClientRect(); move((ev.clientX - r.left) / r.width * 100); };
          var up = function () { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); stopI = i; commit(); };
          h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up); });
        h.addEventListener('keydown', function (e) { var d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { e.preventDefault(); stopI = i; move(cur.ground.stops[i].at + d * (e.shiftKey ? 10 : 1)); commit(); var again = panel.querySelectorAll('.tb-stop')[i]; if (again) again.focus(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stopI = i; render(); } });
        bar2.append(h);
      });
      draw();
      var st = G.stops[stopI];
      colour(box, 'Stop colour', st.color, function (v) { cur.ground.stops[stopI].color = v; apply(); draw(); });
      var add = btn('+ Stop', function () { set(function (t) { var a = t.ground.stops[stopI], sorted = t.ground.stops.slice().sort(function (p, q) { return p.at - q.at; }), k = sorted.indexOf(a), b = sorted[k + 1] || sorted[k - 1]; t.ground.stops.push({ color: mix(a.color, b.color, .5), at: Math.round((a.at + b.at) / 2) }); stopI = t.ground.stops.length - 1; }); });
      var rem = btn('\u2212 Stop', function () { set(function (t) { t.ground.stops.splice(stopI, 1); stopI = 0; }); });
      add.disabled = G.stops.length >= 6; rem.disabled = G.stops.length <= 2;
      var br = el('div', 'tb-cw'); br.append(add, rem); box.append(br);
      slider(box, G.type === 'radial' ? 'Centre' : 'Angle', G.angle, 0, 360, 5, '\u00B0', function (v) { cur.ground.angle = v; draw(); });
      slider(box, 'Strength', G.strength, 0, 100, 5, '%', function (v) { cur.ground.strength = v; draw(); });
      var lab = el('label', 'tb-chk'), cb = el('input'); cb.type = 'checkbox'; cb.checked = G.subtle; cb.addEventListener('change', function () { set(function (t) { t.ground.subtle = cb.checked; }); }); lab.append(cb, el('span', null, 'Keep it subtle')); box.append(lab);
    }

    function renderBar() {
      if (bar.firstChild) return;
      var vw = 'full', cb = 'none';
      function redraw() {
        bar.textContent = '';
        bar.append(el('b', null, 'Live preview'), chip, el('span', 'tb-sp'), seg([['full', 'Full'], ['240', '240px']], vw, function (v) { vw = v; pv.style.width = v === '240' ? '272px' : ''; redraw(); }, 'Preview width'));
        var sel = el('select', 'tb-sel'); sel.setAttribute('aria-label', 'Colour vision'); [['none', 'Normal vision'], ['protan', 'Protanopia'], ['deutan', 'Deuteranopia'], ['tritan', 'Tritanopia']].forEach(function (o) { var op = el('option', null, o[1]); op.value = o[0]; sel.append(op); }); sel.value = cb;
        sel.addEventListener('change', function () { cb = sel.value; view.style.filter = cb === 'none' ? '' : 'url(#tb-' + cb + ')'; }); bar.append(sel);
      }
      redraw();
      var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute';
      [['protan', '.152 1.053 -.205 0 0 .115 .786 .099 0 0 -.004 -.048 1.052 0 0 0 0 0 1 0'], ['deutan', '.367 .861 -.228 0 0 .280 .673 .047 0 0 -.012 .043 .969 0 0 0 0 0 1 0'], ['tritan', '1.256 -.077 -.179 0 0 -.078 .931 .148 0 0 .005 .691 .304 0 0 0 0 0 1 0']].forEach(function (f) { var fl = document.createElementNS(NS, 'filter'); fl.id = 'tb-' + f[0]; var m = document.createElementNS(NS, 'feColorMatrix'); m.setAttribute('type', 'matrix'); m.setAttribute('values', f[1]); fl.append(m); svg.append(fl); });
      host.append(svg);
    }

    function preview() {
      var st = el('div', 'lg-stage tb-stage'); st.setAttribute('data-light', 'warm'); pv.append(st);
      var grid = el('div', 'tb-grid'); st.append(grid);
      grid.innerHTML = '<div class="tb-card" data-lit="card"><h3>Controls</h3><div class="lg-field" data-lit="track"><input value="Harbour office" aria-label="Site"></div>' +
        '<div class="lg-seg" data-lit="track" aria-label="Range"><span class="lg-seg-lens" data-lit="lens" aria-hidden="true"></span><button type="button" aria-checked="true">Day</button><button type="button" aria-checked="false">Week</button><button type="button" aria-checked="false">Month</button></div>' +
        '<div class="tb-cw"><button type="button" class="lg-btn" data-lit="button">Cancel</button><button type="button" class="lg-btn primary" data-lit="button">Save</button></div></div>' +
        '<div class="tb-kpi"></div><div class="tb-card" data-lit="card"><h3>Revenue by region</h3><div class="tb-chart"></div></div>' +
        '<div class="tb-card" data-lit="card"><h3>Buttons</h3><div class="tb-cw tb-types"><button type="button" class="lg-btn" data-lit="button">Standard</button></div></div>' +
        '<div class="tb-card tb-wide" data-lit="card"><div class="lg-dt"></div></div>';
      var seg1 = LG.segmented(grid.querySelector('.lg-seg'));
      LG.stage(st, { seed: 9, onFrame: function (dt) { if (seg1) seg1.step(dt); } });
      LG.kpi(grid.querySelector('.tb-kpi'), { label: 'Open pipeline', value: 1284000, format: 'currency', currency: 'USD', compare: { value: 1142000, label: 'vs last month' }, series: [41, 44, 43, 48, 52, 50, 57, 61, 59, 66, 70, 74], asOf: '09:30' });
      LG.chart(grid.querySelector('.tb-chart'), { type: 'bar', height: 200, format: 'currency', currency: 'USD', data: [{ label: 'West', value: 482000 }, { label: 'North', value: 391000 }, { label: 'East', value: 356000 }, { label: 'South', value: 168000 }] });
      LG.dataGrid(grid.querySelector('.lg-dt'), { title: 'Equipment', noun: ['item', 'items'], simple: true, listToggle: false, today: '2026-12-12', columns: [{ key: 'name', label: 'Item', type: 'text', primary: true, width: 200 }, { key: 'site', label: 'Site', type: 'text', width: 140 }, { key: 'condition', label: 'Condition', type: 'choice', width: 130, options: [{ value: 'Good', color: '#00c875' }, { value: 'Fair', color: '#fdab3d' }] }], rows: [{ id: 1, name: 'Laptop \u00B7 Aurora 14', site: 'Harbour office', condition: 'Good' }, { id: 2, name: 'Monitor \u00B7 Clearview 27', site: 'North lab', condition: 'Fair' }] });
      var sel = grid.querySelector('.lg-dt'); if (sel) sel.addEventListener('click', function (e) { if (e.target.closest('[aria-label*="Light"],[aria-label*="Dark"]')) e.stopPropagation(); }, true);
    }
    var typeSig = '';
    function types() { var box = pv.querySelector('.tb-types'), sig = JSON.stringify(cur.buttons); if (!box || sig === typeSig) return; typeSig = sig; [].slice.call(box.children, 1).forEach(function (n) { n.remove(); }); cur.buttons.forEach(function (b) { var x = el('button', 'lg-btn', b.name); x.type = 'button'; x.setAttribute('data-lit', 'button'); x.setAttribute('data-lit-type', b.name); box.append(x); }); }

    function modal(title) { dlg.textContent = ''; dlg.hidden = false; var d = el('div', 'tb-dlg'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', title); var h = el('div', 'tb-cw'), x = btn('\u2715', close); x.setAttribute('aria-label', 'Close'); h.append(el('b', null, title), el('span', 'tb-sp'), x); d.append(h); dlg.append(d); setTimeout(function () { x.focus(); }, 0); return d; }
    function close() { dlg.hidden = true; }
    dlg.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    function copyOut(text) { var ok = function () { status.textContent = 'Copied'; }, no = function () { var d = modal('Copy this'), a = el('textarea', 'tb-ta'); a.value = text; d.append(a); a.select(); }; try { navigator.clipboard.writeText(text).then(ok, no); } catch (e) { no(); } }
    function exportDialog() {
      var d = modal('Export theme'), yaml = toYaml(cur), a = el('textarea', 'tb-ta'); a.value = yaml; a.readOnly = true; a.setAttribute('aria-label', 'Theme as YAML'); d.append(a);
      var r = el('div', 'tb-cw'); r.append(btn('Copy CSS', function () { copyOut(cssOf(cur, curId)); apply(); }), btn('Copy YAML', function () { a.select(); copyOut(yaml); }), el('span', 'tb-sp'), btn('Download .yaml', function () { var u = URL.createObjectURL(new Blob([yaml], { type: 'text/yaml' })), l = el('a'); l.href = u; l.download = idFor(cur.name).slice(2) + '.yaml'; document.body.append(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); }, 'tb-b tb-pri')); d.append(r);
    }
    function importDialog() {
      var d = modal('Import theme'), f = el('input'), a = el('textarea', 'tb-ta'), out = el('div'), result = null; f.type = 'file'; f.accept = '.yaml,.yml,text/yaml'; f.setAttribute('aria-label', 'Theme file'); a.placeholder = 'Or paste YAML here'; a.setAttribute('aria-label', 'Theme YAML');
      var go = btn('Import', function () { if (!result || !result.theme) return; var r = save(result.theme, null); close(); note = r.stored ? 'Imported' : 'Imported, but this browser blocks saving'; load(result.theme, r.id); }, 'tb-b tb-pri'); go.disabled = true;
      function check() { out.textContent = ''; if (!a.value.trim()) { go.disabled = true; return; } result = fromYaml(a.value); go.disabled = !result.theme; result.messages.forEach(function (m) { var p = el('div', 'tb-err'); if (m.line) p.append(el('b', null, 'Line ' + m.line + ' \u00B7 ')); p.append(m.text); out.append(p); }); if (result.theme && !result.messages.length) out.append(el('div', 'tb-muted', 'Every field was read.')); }
      a.addEventListener('input', check); f.addEventListener('change', function () { var file = f.files[0]; if (!file) return; if (file.size > 20000) { out.textContent = 'That file is too large for a theme.'; return; } var rd = new FileReader(); rd.onload = function () { a.value = rd.result; check(); }; rd.readAsText(file); });
      var r = el('div', 'tb-cw'); r.append(el('span', 'tb-muted', 'Nothing changes until you import.'), el('span', 'tb-sp'), btn('Cancel', close), go); d.append(f, a, out, r);
    }

    function render() { renderTop(); renderPanel(); renderBar(); types(); contrast(); }
    preview(); render(); apply();
    return { el: host, theme: function () { return copy(cur); } };
  };
})();

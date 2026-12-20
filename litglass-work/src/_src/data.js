/* Lit Glass: data. DataTable (a grouped board grid) and DataBoard (a kanban) over one record model.
   Classic script, load after bundle.js. Adds LitGlass.dataGrid(el, opts) to window.LitGlass.
   One frosted panel (data-lit="card") holds the grid; a lens of clear glass (data-lit="lens") rides the row
   under the pointer or keys. The board makes each lane a frosted glass body; cards are plain frosted DOM. */
(function () {
  'use strict';
  var LG = window.LitGlass = window.LitGlass || {};
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DEF = { press: [16, 0.6], hoverX: [17, 0.42], hoverY: [12, 0.34], slide: [14, 0.75], drag: [40, 0.999], open: [16, 0.4] };

  /* ---------- springs and one shared ticker ---------- */
  function mk(o, z, x) {
    var s = { x: x || 0, v: 0, t: x || 0, o: o, z: z };
    s.step = function (dt) {
      if (reduce) { s.x = s.t; s.v = 0; return; }
      var n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
      for (var i = 0; i < n; i++) { var a = -s.o * s.o * (s.x - s.t) - 2 * s.z * s.o * s.v; s.v += a * h; s.x += s.v * h; }
      if (Math.abs(s.x - s.t) < 0.002 && Math.abs(s.v) < 0.02) { s.x = s.t; s.v = 0; } // perf: settle exactly (no endless sub-pixel creep that keeps redrawing)
    };
    s.snap = function (v) { s.x = s.t = v; s.v = 0; };
    return s;
  }
  function S(k, x) { var c = (LG.springs && LG.springs[k]) || DEF[k]; return mk(c[0], c[1], x || 0); }
  function still(s) { return Math.abs(s.x - s.t) < 0.05 && Math.abs(s.v) < 0.5; }
  var jobs = [], raf = 0, last = 0;
  function loop(now) {
    raf = 0; var dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
    var list = jobs; jobs = [];
    for (var i = 0; i < list.length; i++) { if (list[i](dt) !== false) jobs.push(list[i]); else list[i].__on = false; }
    if (jobs.length) raf = requestAnimationFrame(loop); else last = 0;
  }
  function run(fn) { if (!fn.__on) { fn.__on = true; jobs.push(fn); } if (!raf) raf = requestAnimationFrame(loop); }

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function assign(t) { for (var i = 1; i < arguments.length; i++) { var s = arguments[i]; if (s) for (var k in s) t[k] = s[k]; } return t; }
  function initials(n) { var p = String(n || '').trim().split(/\s+/); return ((p[0] || '')[0] || '').toUpperCase() + ((p.length > 1 ? p[p.length - 1][0] : '') || '').toUpperCase(); }
  function hash(s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function plural(n, w) { return (n === 0 ? 'No' : n.toLocaleString('en-US')) + ' ' + (n === 1 ? w[0] : w[1]); }
  var N = 0;

  /* ---------- colour: data colours stay data, but every label on them reaches 4.5:1 ---------- */
  var PALETTE = ['#0073ea', '#00c875', '#fdab3d', '#e2445c', '#a25ddc', '#579bfc', '#ff642e', '#037f4c', '#9d99ff', '#7f5347', '#c4c4c4', '#ff158a'];
  function rgb(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h.slice(0, 6), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function hex(c) { return '#' + c.map(function (v) { return ('0' + Math.round(clamp(v, 0, 255)).toString(16)).slice(-2); }).join(''); }
  function lum(c) { var f = function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function hsl(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
    return [h, s, l];
  }
  function fromHsl(h, s, l) {
    var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, r = [0, 0, 0];
    r = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [(r[0] + m) * 255, (r[1] + m) * 255, (r[2] + m) * 255];
  }
  // Dark mode never shows the raw colour: keep the hue, cap saturation, move lightness into a band near 0.76.
  function softDark(c) { var q = hsl(c); return fromHsl(q[0], Math.min(q[1], 0.85) * 0.85, 0.76 + (q[0] > 200 && q[0] < 300 ? 0.02 : 0)); }
  var INK = [11, 11, 12], WHITE = [255, 255, 255];
  // A filled pill: black or white text, whichever reads; nudge the fill until it reaches 4.6:1.
  function pill(h, dark) {
    var bg = rgb(h); if (dark) bg = softDark(bg);
    var black = ratio(bg, INK) >= ratio(bg, WHITE), fg = black ? INK : WHITE;
    for (var i = 0; i < 20 && ratio(bg, fg) < 4.6; i++) bg = mix(bg, black ? WHITE : INK, 0.06);
    return { bg: hex(bg), fg: hex(fg) };
  }
  // Coloured text on the frosted panel (group names): move toward ink until it holds 6:1 against a bright (or dark) glass.
  function inkOf(h, dark) {
    var c = rgb(h), ref = dark ? [44, 46, 56] : [232, 234, 240], to = dark ? WHITE : INK;
    for (var i = 0; i < 30 && ratio(c, ref) < 6; i++) c = mix(c, to, 0.06);
    return hex(c);
  }
  // Column text colour: every colour is checked against the cell ground (a conservative one: row wash and selection
  // included) and moved toward ink (light) or white (dark) until it holds 4.6:1. adjusted says whether it moved.
  var GROUND = { light: [224, 226, 232], dark: [52, 54, 64] };
  function fitInk(h, dark) { var c = rgb(h), ref = dark ? GROUND.dark : GROUND.light, to = dark ? WHITE : INK, n = 0;
    while (n < 40 && ratio(c, ref) < 4.6) { c = mix(c, to, 0.05); n++; } return { hex: hex(c), adjusted: n > 0, ratio: ratio(rgb(h), ref) }; }
  function darkTwin(h) { return hex(softDark(rgb(h))); }
  function validHex(h) { return /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(h || '').trim()) ? '#' + String(h).trim().replace('#', '').toLowerCase() : null; }
  function avatarBg(name, dark) { var hh = hash(name) % 360; return hex(fromHsl(hh, 0.45, dark ? 0.34 : 0.84)); }

  /* ---------- icons: 24 grid, 1.5 stroke, round caps, currentColor ---------- */
  function ic(d, extra) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + d + '</svg>'; }
  var I = {
    down: ic('<path d="m7 10 5 5 5-5"/>'), right: ic('<path d="m10 7 5 5-5 5"/>'), left: ic('<path d="m14 7-5 5 5 5"/>'),
    up: ic('<path d="m7 14 5-5 5 5"/>'),
    totop: ic('<path d="M6 4.5h12M12 19.5V9M7.5 13.5 12 9l4.5 4.5"/>'), tobot: ic('<path d="M6 19.5h12M12 4.5V15M7.5 10.5 12 15l4.5-4.5"/>'),
    aup: ic('<path d="M12 19V5.5M6.5 11 12 5.5l5.5 5.5"/>'), adown: ic('<path d="M12 5v13.5M6.5 13l5.5 5.5 5.5-5.5"/>'),
    search: ic('<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>'),
    dots: ic('<circle cx="6" cy="12" r=".9" fill="currentColor"/><circle cx="12" cy="12" r=".9" fill="currentColor"/><circle cx="18" cy="12" r=".9" fill="currentColor"/>'),
    grip: ic('<circle cx="9" cy="6.5" r=".9" fill="currentColor"/><circle cx="15" cy="6.5" r=".9" fill="currentColor"/><circle cx="9" cy="12" r=".9" fill="currentColor"/><circle cx="15" cy="12" r=".9" fill="currentColor"/><circle cx="9" cy="17.5" r=".9" fill="currentColor"/><circle cx="15" cy="17.5" r=".9" fill="currentColor"/>'),
    group: ic('<rect x="4" y="4.5" width="16" height="5" rx="1.5"/><rect x="4" y="14.5" width="16" height="5" rx="1.5"/>'),
    list: ic('<path d="M9 6.5h10.5M9 12h10.5M9 17.5h10.5M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/>'),
    sort: ic('<path d="M7.5 4.5v15M4 8l3.5-3.5L11 8M16.5 19.5v-15M13 16l3.5 3.5L20 16"/>'),
    columns: ic('<rect x="4" y="4.5" width="16" height="15" rx="2"/><path d="M9.5 4.5v15M14.5 4.5v15"/>'),
    density: ic('<path d="M4.5 6h15M4.5 10h15M4.5 14h15M4.5 18h15"/>'),
    bookmark: ic('<path d="M7 4.5h10v15l-5-3.5-5 3.5z"/>'),
    download: ic('<path d="M12 4.5v10M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>'),
    undo: ic('<path d="M9 14 4.5 9.5 9 5"/><path d="M4.5 9.5H15a4.5 4.5 0 0 1 0 9h-3"/>'),
    x: ic('<path d="m7 7 10 10M17 7 7 17"/>'),
    plus: ic('<path d="M12 5v14M5 12h14"/>'),
    pen: ic('<path d="M4.5 19.5h4l10-10a2.83 2.83 0 0 0-4-4l-10 10z"/><path d="m13 7 4 4"/>'),
    check: ic('<path d="m5.5 12.5 4 4 9-9"/>'),
    open: ic('<path d="M13.5 4.5h6v6M19.5 4.5 11 13M17.5 14v4a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V8A1.5 1.5 0 0 1 6 6.5h4"/>'),
    link: ic('<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/>'),
    copy: ic('<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>'),
    trash: ic('<path d="M4.5 7h15M9.5 7V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v2M6.5 7l.8 11.6A2 2 0 0 0 9.3 20.5h5.4a2 2 0 0 0 2-1.9L17.5 7"/>'),
    move: ic('<path d="M4.5 12h15M14 6.5l5.5 5.5-5.5 5.5"/>'),
    filter: ic('<path d="M4.5 6h15l-6 7v5l-3 1.5V13z"/>'),
    eyeOff: ic('<path d="M4 4l16 16M10.6 6.1A9.7 9.7 0 0 1 12 6c5 0 8.5 6 8.5 6a15 15 0 0 1-2.4 3M6.6 7.7A14.6 14.6 0 0 0 3.5 12s3.5 6 8.5 6a8.6 8.6 0 0 0 4-1"/>'),
    collapse: ic('<path d="M9 5v14M15 5v14M4.5 9.5 7 12l-2.5 2.5M19.5 9.5 17 12l2.5 2.5"/>'),
    sub: ic('<path d="M6 5v8a3 3 0 0 0 3 3h9M14.5 12.5 18 16l-3.5 3.5"/>'),
    board: ic('<rect x="4" y="4.5" width="4.5" height="15" rx="1.5"/><rect x="9.75" y="4.5" width="4.5" height="10" rx="1.5"/><rect x="15.5" y="4.5" width="4.5" height="12.5" rx="1.5"/>'),
    table: ic('<rect x="4" y="4.5" width="16" height="15" rx="2"/><path d="M4 9.5h16M4 14.5h16M10 9.5v10"/>'),
    lanes: ic('<path d="M4.5 8h15M4.5 16h15"/><rect x="4" y="4" width="16" height="16" rx="2"/>'),
    cal: ic('<rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>'),
    mail: ic('<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>'),
    phone: ic('<path d="M6.5 4.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15.5 15.5 0 0 1 4.5 6.5a2 2 0 0 1 2-2"/>'),
    globe: ic('<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4a12.5 12.5 0 0 1 0 16M12 4a12.5 12.5 0 0 0 0 16"/>'),
    note: ic('<path d="M6.5 4.5h8l4 4v9.5a1.5 1.5 0 0 1-1.5 1.5H6.5A1.5 1.5 0 0 1 5 18V6a1.5 1.5 0 0 1 1.5-1.5"/><path d="M14 4.5V9h4.5M8.5 13h7M8.5 16h4.5"/>'),
    meet: ic('<circle cx="9" cy="9" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="16.5" cy="8.5" r="2.5"/><path d="M15.5 13.6A4.5 4.5 0 0 1 20.5 18"/>'),
    task: ic('<rect x="4.5" y="4.5" width="15" height="15" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'),
    change: ic('<path d="M5 9h12.5M14 5.5 17.5 9 14 12.5M19 15H6.5M10 11.5 6.5 15l3.5 3.5"/>'),
    pulse: ic('<path d="M3.5 12h4l2-5 4 10 2-5h5"/>'),
    expand: ic('<path d="M14 4.5h5.5V10M10 19.5H4.5V14M19.5 4.5 13.5 10.5M4.5 19.5l6-6"/>'),
    shrink: ic('<path d="M19.5 10H14V4.5M4.5 14H10v5.5M14 10l5.5-5.5M10 14l-5.5 5.5"/>'),
    send: ic('<path d="M5 12h12M12.5 6.5 18 12l-5.5 5.5"/>'),
    comment: ic('<path d="M5.5 5.5h13a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H11l-4 3v-3H5.5A1.5 1.5 0 0 1 4 15V7a1.5 1.5 0 0 1 1.5-1.5"/>'),
    reply: ic('<path d="M10 7 5 12l5 5M5.5 12H14a5 5 0 0 1 5 5v1"/>'), replyall: ic('<path d="M11 7l-5 5 5 5M7 7l-5 5 5 5M6.5 12H14a5 5 0 0 1 5 5v1"/>'),
    fwd: ic('<path d="M14 7l5 5-5 5M18.5 12H10a5 5 0 0 0-5 5v1"/>'), clip: ic('<path d="m19 11.5-6.6 6.6a4.2 4.2 0 0 1-6-6L13 5.5a2.8 2.8 0 0 1 4 4l-6.6 6.6a1.4 1.4 0 0 1-2-2l6-6"/>'),
    rows: ic('<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>'),
    lock: ic('<rect x="5.5" y="10.5" width="13" height="9" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>')
  };

  /* ======================================================================
     LitGlass.dataGrid(el, opts)
     ====================================================================== */
  var DUE = [ // state, label, style, colour
    ['none', 'No Due Date', 'none', '#c4c4c4'], ['far', 'Due Later', 'outline', '#8e8f98'], ['yellow', 'Due Soon', 'outline', '#f2d94e'],
    ['orange', 'Deadline Approaching', 'outline', '#ee9b52'], ['red', 'Due Today', 'outline', '#f97b8b'], ['over', 'Past Due', 'solid', '#f97b8b'],
    ['cold', 'Went Cold', 'solid', '#5b9bff'], ['ok', 'Completed On Time', 'solid', '#abfcb8'], ['late', 'Completed Late', 'solid', '#f97b8b']
  ];
  var DUEBY = {}; DUE.forEach(function (d, i) { DUEBY[d[0]] = { i: i, label: d[1], style: d[2], color: d[3] }; });
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function pd(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; }
  function isoOf(d) { return d.toISOString().slice(0, 10); }
  function addDays(s, n) { var d = pd(s); d.setUTCDate(d.getUTCDate() + n); return isoOf(d); }
  function diffDays(a, b) { return Math.round((pd(a) - pd(b)) / 864e5); }
  var money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  var num1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
  // (310) 555-0142 for ten digits, +1 (310) 555-0142 with a leading 1, an extension as " x12"; anything else stays as typed
  function fmtPhone(v) {
    var t = String(v == null ? '' : v).trim(), ext = /(?:\s*(?:x|ext\.?)\s*)(\d+)$/i.exec(t), main = ext ? t.slice(0, ext.index) : t, d = main.replace(/\D/g, '');
    if (/[a-z]/i.test(main) || (main.charAt(0) === '+' && d.charAt(0) !== '1')) return t;
    var ten = d.length === 10 ? d : d.length === 11 && d.charAt(0) === '1' ? d.slice(1) : '';
    if (!ten) return t;
    return (d.length === 11 ? '+1 ' : '') + '(' + ten.slice(0, 3) + ') ' + ten.slice(3, 6) + '-' + ten.slice(6) + (ext ? ' x' + ext[1] : '');
  }
  // the address a link cell opens; '' when the value is not usable (BoardGrid hrefFor)
  function hrefFor(type, v) {
    var t = String(v == null ? '' : v).trim(); if (!t) return '';
    if (type === 'email') return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(t) ? 'mailto:' + t : '';
    if (type === 'phone') { var main = t.replace(/(?:x|ext\.?)\s*\d+$/i, ''); if (/[a-z]/i.test(main)) return ''; var d = main.replace(/[^\d+]/g, ''); return d.replace(/\D/g, '').length >= 7 ? 'tel:' + d : ''; }
    var u = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : 'https://' + t;
    try { var p = new URL(u); return (p.protocol === 'https:' || p.protocol === 'http:') && /\./.test(p.hostname) ? p.href : ''; } catch (e) { return ''; }
  }
  /* wall-clock dates and times: { y, m (1-12), d, h, mi } */
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function validYMD(y, m, d) { var t = new Date(Date.UTC(y, m - 1, d)); return y > 1752 && y < 9999 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; }
  function wallISO(w, withTime) { return w.y + '-' + p2(w.m) + '-' + p2(w.d) + (withTime ? 'T' + p2(w.h) + ':' + p2(w.mi) : ''); }
  function hm12(h, mi) { return (h % 12 || 12) + ':' + p2(mi) + (h < 12 ? ' AM' : ' PM'); }
  function zoneParts(t, zone) { // the clock in a time zone (or the browser's) at instant t
    var f = new Intl.DateTimeFormat('en-US', { timeZone: zone || undefined, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }), q = {};
    f.formatToParts(new Date(t)).forEach(function (p) { q[p.type] = +p.value; });
    return { y: q.year, m: q.month, d: q.day, h: q.hour % 24, mi: q.minute };
  }
  function wallToUTC(w, zone) { var base = Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi), g = base; for (var i = 0; i < 2; i++) { var z = zoneParts(g, zone); g = base - (Date.UTC(z.y, z.m - 1, z.d, z.h, z.mi) - g); } return g; }
  function moveZone(w, from, to) { if ((from || '') === (to || '')) return w; try { return zoneParts(wallToUTC(w, from), to); } catch (e) { return w; } }
  // a stored value as a wall clock: plain 'YYYY-MM-DD[THH:MM]' is read as written; an instant (Z or offset) is read on the zone's clock,
  // except UTC midnight, which is a calendar date (so US time zones do not show the day before)
  function wallOf(v, zone) {
    if (v == null || v === '') return null;
    if (v instanceof Date) v = v.toISOString();
    var s = String(v), m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/.exec(s);
    if (!m) return null;
    var w = { y: +m[1], m: +m[2], d: +m[3], h: m[4] ? +m[4] : 0, mi: m[5] ? +m[5] : 0 };
    if (m[7] && !(!w.h && !w.mi && !+(m[6] || 0) && /^(Z|[+-]00:?00)$/.test(m[7]))) { try { return zoneParts(Date.parse(s), zone); } catch (e) { } }
    return w;
  }
  // typed dates: "3/14", "3/14/27", "2027-03-14", "Mar 14", "today", "tomorrow", "yesterday", each optionally followed by "2pm", "2:30 pm" or "14:30".
  // null when empty, undefined when not understood
  function parseWall(text, base, today) {
    var s = String(text || '').trim().toLowerCase(), y, m, d, rest, mm, ty = +today.slice(0, 4);
    if (!s) return null;
    if ((mm = /^(today|tomorrow|yesterday)\b/.exec(s))) { var t = pd(addDays(today, mm[1] === 'tomorrow' ? 1 : mm[1] === 'yesterday' ? -1 : 0)); y = t.getUTCFullYear(); m = t.getUTCMonth() + 1; d = t.getUTCDate(); }
    else if ((mm = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) { y = +mm[1]; m = +mm[2]; d = +mm[3]; }
    else if ((mm = /^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{4}|\d{2})(?!\d))?/.exec(s))) { m = +mm[1]; d = +mm[2]; y = mm[3] ? +mm[3] : ty; if (y < 100) y += 2000; }
    else if ((mm = /^([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:(?:,\s*|\s+)(\d{4}))?(?![\d:])/.exec(s))) { m = MON.map(function (x) { return x.toLowerCase(); }).indexOf(mm[1]) + 1; d = +mm[2]; y = mm[3] ? +mm[3] : ty; }
    else return undefined;
    if (!m || !validYMD(y, m, d)) return undefined;
    var h = base ? base.h : 0, mi = base ? base.mi : 0, timed = false;
    rest = s.slice(mm[0].length).replace(/^[\s,t]+/, '').replace(/^at\s+/, '');
    if (rest) {
      var tm = /^(\d{1,2})(?::(\d{2}))?\s*(?:(a|p)\.?m?\.?)?$/.exec(rest); if (!tm) return undefined;
      h = +tm[1]; mi = tm[2] ? +tm[2] : 0;
      if (tm[3]) { if (h < 1 || h > 12) return undefined; h = h % 12 + (tm[3] === 'p' ? 12 : 0); }
      if (h > 23 || mi > 59) return undefined; timed = true;
    }
    return { y: y, m: m, d: d, h: h, mi: mi, timed: timed };
  }
  var ZONES = [['America/Los_Angeles', 'Pacific Time (Los Angeles)'], ['America/Denver', 'Mountain Time (Denver)'], ['America/Chicago', 'Central Time (Chicago)'], ['America/New_York', 'Eastern Time (New York)'],
    ['UTC', 'Coordinated Universal Time'], ['Europe/London', 'London'], ['Europe/Berlin', 'Central Europe (Berlin)'], ['Asia/Tokyo', 'Tokyo'], ['Australia/Sydney', 'Sydney']];
  function normUrl(s) { s = String(s || '').trim(); if (!s) return null; if (!/^[a-z]+:\/\//i.test(s)) s = 'https://' + s; try { var u = new URL(s); return /\./.test(u.hostname) ? u.href : null; } catch (e) { return null; } }
  function shortUrl(s) { try { var u = new URL(s), t = u.hostname.replace(/^www\./, '') + (u.pathname === '/' ? '' : u.pathname); return t.length > 28 ? t.slice(0, 27) + '…' : t; } catch (e) { return s; } }

  LG.dataGrid = function (root, o) {
    if (root.__dt) return root.__dt;
    o = o || {};
    var stage = root.closest('.lg-stage');
    var TODAY = o.today || isoOf(new Date()), TY = +TODAY.slice(0, 4);
    var noun = o.noun || ['item', 'items'], title = o.title || 'Items', me = o.me || '';
    var groups = (o.groups || []).map(function (g, i) { return { id: g.id, name: g.name, color: g.color || PALETTE[i % 12] }; });
    var rows = (o.rows || []).slice(), people = o.people || [], lookups = o.lookups || {}, units = o.units || [];
    var personBy = {}; people.forEach(function (p) { personBy[p.name] = p; });
    var C = o.columns.map(function (c) { return assign({ width: c.primary ? 220 : 110, label0: c.label }, c); });
    var K = {}; C.forEach(function (c) { K[c.key] = c; });
    var P = C.filter(function (c) { return c.primary; })[0] || C[0]; P.primary = true;
    var dueCol = C.filter(function (c) { return c.due; })[0];
    if (dueCol && !dueCol.done && dueCol.due && dueCol.due.complete) dueCol.done = dueCol.due.complete;
    function dueDefaults() { var d = {}; C.forEach(function (c) { if (c.due && typeof c.due === 'object' && isDay(c)) d[c.key] = { complete: c.due.complete || null }; }); return d; }
    var boardKey = o.boardBy || (C.filter(function (c) { return c.type === 'choice'; })[0] || {}).key;
    var sumKey = o.sumKey || (C.filter(function (c) { return c.type === 'currency'; })[0] || {}).key;
    var id = 'lgdt' + (++N), nextId = rows.reduce(function (m, r) { return Math.max(m, +r.id || 0); }, 0) + 1;
    var latency = o.latency == null ? 0 : o.latency, PAGE = o.groupPage || 50;
    /* infinite scroll (default on): the next page loads as a group's end nears. o.loadPage({ group, groupName, page, pageSize, cursor })
       may return a Promise of { rows, cursor, done } to fetch past the rows you passed (Dataverse paging cookie, @odata.nextLink) */
    var INF = o.infinite !== false, pager = typeof o.loadPage === 'function' ? o.loadPage : null, pg = { cursor: {}, done: {}, err: {}, page: {} };
    var unitBy = {}; units.forEach(function (u) { unitBy[u.name] = u; });
    var recents = {}; // lookup / people recents per column

    var simple0 = !!(o.simple || o.view === 'list');
    function defGroup() { return st.simple ? 'none' : groups.length ? 'group' : 'none'; }
    function defHidden() { var h = {}; C.forEach(function (c) { if (c.hidden && !c.primary) h[c.key] = 1; }); return h; }
    var st = {
      view: o.view === 'list' ? 'table' : o.view || 'table', simple: simple0, q: '', filters: [], sort: [], groupBy: o.groupBy || (simple0 ? 'none' : groups.length ? 'group' : 'none'),
      collapsed: {}, only: null, gorder: {}, grev: {}, gcol: {}, density: o.density || 'comfortable',
      sel: {}, nsel: 0, expanded: {}, hidden: defHidden(), ccol: {}, order: C.map(function (c) { return c.key; }), widths: {},
      loaded: {}, busy: {}, boot: latency > 0, active: null, anchor: null, swim: !!o.swimlanes, undo: [], pending: {},
      viewName: null, boardLimit: {}, fmt: {}, manual: false, dueCfg: null
    };
    st.dueCfg = dueDefaults();
    var views = (o.views || [{ name: 'All ' + noun[1], state: {} }]).map(function (v) { return { name: v.name, state: v.state || {} }; });
    function snapshot() { return { filters: JSON.parse(JSON.stringify(st.filters)), sort: st.sort.slice(), groupBy: st.groupBy, hidden: assign({}, st.hidden), order: st.order.slice(), widths: assign({}, st.widths), ccol: assign({}, st.ccol), fmt: JSON.parse(JSON.stringify(st.fmt)), due: JSON.parse(JSON.stringify(st.dueCfg)), rowOrder: st.manual ? rows.filter(function (r) { return r.parent == null; }).map(function (r) { return r.id; }) : null }; }
    function applyRowOrder(ids) { // a saved manual order: listed rows first in that order, the rest keep their place after them
      var at = {}; ids.forEach(function (x, i) { at[x] = i; }); var idx = rows.map(function (r, i) { return { r: r, k: r.parent == null && at[r.id] != null ? at[r.id] : 1e9, i: i }; });
      idx.sort(function (a, b) { return a.k - b.k || a.i - b.i; }); rows = idx.map(function (x) { return x.r; }); st.manual = true;
    }
    function applyView(v) {
      var s = v.state; st.viewName = v.name;
      st.filters = JSON.parse(JSON.stringify(s.filters || [])); st.sort = (s.sort || []).slice(); st.groupBy = s.groupBy || defGroup();
      st.hidden = s.hidden ? assign({}, s.hidden) : defHidden(); st.ccol = assign({}, s.ccol); st.widths = assign({}, s.widths); st.fmt = JSON.parse(JSON.stringify(s.fmt || {}));
      if (s.order) st.order = mergeOrder(s.order);
      if (s.rowOrder && s.rowOrder.length) applyRowOrder(s.rowOrder);
      st.dueCfg = s.due ? JSON.parse(JSON.stringify(s.due)) : dueDefaults();
      st.loaded = {}; st.only = null;
    }
    function viewDirty() { var v = views.filter(function (x) { return x.name === st.viewName; })[0]; if (!v) return false; var a = snapshot(), b = v.state;
      return JSON.stringify([a.filters, a.sort, a.groupBy]) !== JSON.stringify([b.filters || [], b.sort || [], b.groupBy || defGroup()]) ||
        JSON.stringify(a.hidden) !== JSON.stringify(b.hidden || defHidden()) || JSON.stringify(a.fmt) !== JSON.stringify(b.fmt || {}) || JSON.stringify(a.due) !== JSON.stringify(b.due || dueDefaults()) ||
        a.order.join() !== (b.order ? mergeOrder(b.order) : C.map(function (c) { return c.key; })).join(); }
    function mergeOrder(o2) { var out = o2.filter(function (k, i) { return K[k] && o2.indexOf(k) === i; }); C.forEach(function (c) { if (out.indexOf(c.key) < 0) out.push(c.key); }); return out; }
    /* per-user column prefs (visibility, order, widths, text format, density, simple list): o.prefs seeds them, o.prefsKey keeps
       them in localStorage, o.onPrefs(prefs) hears every change (store them per user on your server) */
    var lastPrefs = null;
    function prefs() { return { hidden: assign({}, st.hidden), order: st.order.slice(), widths: assign({}, st.widths), ccol: assign({}, st.ccol), fmt: JSON.parse(JSON.stringify(st.fmt)), density: st.density, simple: st.simple }; }
    function loadPrefs(p) {
      if (!p || typeof p !== 'object') return;
      if (p.hidden) { st.hidden = assign({}, p.hidden); delete st.hidden[P.key]; } if (p.order) st.order = mergeOrder(p.order); if (p.widths) st.widths = assign({}, p.widths);
      if (p.ccol) st.ccol = assign({}, p.ccol); if (p.fmt) st.fmt = JSON.parse(JSON.stringify(p.fmt)); if (p.density) st.density = p.density; if (p.simple != null) st.simple = !!p.simple;
    }
    function savePrefs() {
      var p = prefs(), js = JSON.stringify(p); if (js === lastPrefs) return; var first = lastPrefs == null; lastPrefs = js; if (first) return;
      if (o.prefsKey) try { localStorage.setItem('lg-dt:' + o.prefsKey, js); } catch (e) { /* storage off: prefs live for this page */ }
      if (o.onPrefs) o.onPrefs(p);
    }

    /* ---------- theme ---------- */
    function dark() { return document.documentElement.getAttribute('data-theme') === 'dark' || (stage && stage.classList.contains('is-night')); }

    /* ---------- values ---------- */
    function fmtDate(s) { var d = pd(s); if (!d) return ''; var t = MON[d.getUTCMonth()] + ' ' + d.getUTCDate(); return d.getUTCFullYear() === TY ? t : t + ', ' + d.getUTCFullYear(); }
    function fmtLong(s) { var d = pd(s); return d ? MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear() : ''; }
    function parseTyped(s) { var w = parseWall(s, null, TODAY); return w ? wallISO(w) : w; } // ISO date; null when empty, undefined when not understood
    function isDay(c) { return c.type === 'date' || c.type === 'datetime'; }
    function zoneOf(c) { return c.zone || o.timeZone || null; }
    function zoneName(z) { if (!z) return 'My time zone'; var l = (o.zones || ZONES).filter(function (x) { return (x.id || x[0]) === z; })[0]; return l ? (l.name || l[1]) : z.replace(/_/g, ' '); }
    function dayOf(c, v) { if (c.type !== 'datetime') return v; var w = wallOf(v, zoneOf(c)); return w ? wallISO(w) : null; }
    function fmtDT(c, v, long) { var w = wallOf(v, zoneOf(c)); if (!w) return ''; var s0 = wallISO(w); return (long ? fmtLong(s0) : fmtDate(s0)) + ', ' + hm12(w.h, w.mi); }
    function dueOf(r) {
      if (!dueCol) return null;
      var due = r[dueCol.key], done = dueCol.done ? r[dueCol.done] : null;
      if (done && due) return diffDays(done, due) <= 0 ? { s: 'ok', tip: 'Completed on time' } : { s: 'late', tip: 'Completed ' + plural(diffDays(done, due), ['day', 'days']).toLowerCase() + ' late' };
      if (!due) return { s: 'none', tip: 'No due date' };
      var n = diffDays(due, TODAY), cold = o.coldAfter || 30;
      if (n < 0) return -n > cold ? { s: 'cold', tip: 'Went cold: ' + (-n) + ' days past due' } : { s: 'over', tip: plural(-n, ['day', 'days']) + ' past due' };
      var tip = n === 0 ? 'Due today' : 'Due in ' + plural(n, ['day', 'days']).toLowerCase();
      return { s: n === 0 ? 'red' : n <= 3 ? 'red' : n <= 7 ? 'orange' : n <= 14 ? 'yellow' : 'far', tip: tip };
    }
    /* ---------- due-date columns: a date column paired with a "complete" date column shows a calm delta chip ----------
       st.dueCfg[key] = { complete: otherDateKey } (view state; columns may seed it with due: { complete }). With the
       complete date set: early / on time / late (complete − due); without: due in / today / overdue (due − today, today in
       the user's time zone). Hiding or removing the complete column keeps the setting but shows plain dates. */
    var DD = { early: 'Completed early', ontime: 'Completed on time', late: 'Completed late', over: 'Overdue', today: 'Due today', soon: 'Due within 7 days', later: 'Due later' };
    function dueCfgOf(c) { var x = st.dueCfg && st.dueCfg[c.key]; if (!x || !x.complete) return null; var cc = K[x.complete]; return cc && isDay(cc) && !st.hidden[cc.key] && cc !== c ? cc : null; }
    function deltaOf(r, c) {
      var cc = dueCfgOf(c); if (!cc) return null;
      var due = dayOf(c, r[c.key]); if (!due) return null;
      var comp = r[cc.key] ? dayOf(cc, r[cc.key]) : null, d, s, label, long;
      if (comp) { d = diffDays(comp, due); s = d < 0 ? 'early' : d === 0 ? 'ontime' : 'late'; label = d < 0 ? (-d) + 'd early' : d === 0 ? 'On time' : d + 'd late'; long = d < 0 ? plural(-d, ['day', 'days']).toLowerCase() + ' early' : d === 0 ? 'on time' : plural(d, ['day', 'days']).toLowerCase() + ' late'; }
      else { var n = diffDays(due, TODAY); d = -n; s = n < 0 ? 'over' : n === 0 ? 'today' : n <= 7 ? 'soon' : 'later'; label = n < 0 ? (-n) + 'd overdue' : n === 0 ? 'Due today' : 'Due in ' + n + 'd'; long = n < 0 ? plural(-n, ['day', 'days']).toLowerCase() + ' overdue' : n === 0 ? 'due today' : 'due in ' + plural(n, ['day', 'days']).toLowerCase(); }
      var tip = c.label + ' ' + fmtLong(due) + ' · ' + cc.label + ' ' + (comp ? fmtLong(comp) : 'not set') + ' · ' + long.charAt(0).toUpperCase() + long.slice(1) + (zoneOf(c) || zoneOf(cc) ? '' : ' (your time zone)');
      return { d: d, s: s, label: label, long: long, tip: tip, comp: comp, due: due };
    }
    function deltaHTML(r, c) {
      var v = r[c.key], x = deltaOf(r, c); if (!v) return '';
      var dateT = c.type === 'datetime' ? fmtDT(c, v) : fmtDate(v);
      if (!x) return '<span class="lg-dt-ell">' + esc(dateT) + '</span>';
      return '<span class="lg-dt-dd" title="' + esc(x.tip) + '"><span class="lg-dt-ddv">' + esc(dateT) + '</span><span class="lg-dt-ddc is-' + x.s + '" aria-hidden="true">' + esc(x.label) + '</span><span class="lg-dt-vh">, ' + esc(x.long) + '</span></span>';
    }
    function dueSetting(c, key) { // "Due date…": pair a date column with its complete date (null turns it off)
      if (key) st.dueCfg[c.key] = { complete: key }; else delete st.dueCfg[c.key];
      refresh(); say(key ? c.label + ' is a due date, completed by ' + K[key].label : c.label + ' is a plain date again');
      if (o.onPrefs) o.onPrefs(assign(prefs(), { due: JSON.parse(JSON.stringify(st.dueCfg)) }));
    }
    function dueMenu(c, anchor) {
      var others = C.filter(function (x) { return x !== c && isDay(x); }), cur = st.dueCfg[c.key] && st.dueCfg[c.key].complete;
      var h = mh('Due date · completed by') + '<div class="lg-dt-mnote" role="presentation">Pick the date that marks ' + esc(c.label) + ' as complete. Cells then show how early or late it is.</div>' +
        others.map(function (x) { return mi('dc:' + x.key, x.label + (st.hidden[x.key] ? ' (hidden)' : ''), { role: 'menuitemradio', checked: cur === x.key, icon: I.cal }); }).join('') + SEP + mi('dc:', 'None (plain date)', { role: 'menuitemradio', checked: !cur });
      if (!others.length) h = mh('Due date') + '<div class="lg-dt-mnote" role="presentation">This table has no other date column to pair with ' + esc(c.label) + '.</div>';
      openMenu(anchor, h, 'Due date for ' + c.label, function (a) { if (a.indexOf('dc:') === 0) dueSetting(c, a.slice(3) || null); }, { ret: anchor });
    }
    function dueGroup(r) { var d = dueOf(r); return d.s === 'red' && d.tip !== 'Due today' ? 'orange' : d.s; }
    function optOf(c, v) { var os = c.options || []; for (var i = 0; i < os.length; i++) if (os[i].value === v) return os[i]; return null; }
    function optColor(c, v, i) { var op = optOf(c, v); return (op && op.color) || PALETTE[(i == null ? hash(v) : i) % 12]; }
    function boolText(c, v) { var os = c.options || [{ value: true, label: 'Yes' }, { value: false, label: 'No' }]; return v == null ? '' : (os.filter(function (x) { return x.value === v; })[0] || {}).label || (v ? 'Yes' : 'No'); }
    function text(r, c) { // plain text of a value, for search, copy and export
      var v = r[c.key];
      if (v == null || v === '') return '';
      switch (c.type) {
        case 'currency': return money.format(v);
        case 'number': return num1.format(v);
        case 'date': return fmtLong(v);
        case 'datetime': return fmtDT(c, v, true);
        case 'phone': return fmtPhone(v);
        case 'bool': return boolText(c, v);
        case 'unit': return v;
        default: return String(v);
      }
    }
    function editable(c) { return !st.simple && !c.readonly && c.type !== 'ro' && c.type !== 'activity'; }

    /* ---------- filtering, sorting, grouping ---------- */
    function weekStart(s) { var d = pd(s), w = d.getUTCDay(); return addDays(s, -w); }
    function range(kind) {
      var d = pd(TODAY), y = d.getUTCFullYear(), m = d.getUTCMonth();
      if (kind === 'week') { var a = weekStart(TODAY); return [a, addDays(a, 6)]; }
      if (kind === 'month') return [isoOf(new Date(Date.UTC(y, m, 1))), isoOf(new Date(Date.UTC(y, m + 1, 0)))];
      if (kind === 'quarter') { var q = Math.floor(m / 3) * 3; return [isoOf(new Date(Date.UTC(y, q, 1))), isoOf(new Date(Date.UTC(y, q + 3, 0)))]; }
      return [y + '-01-01', y + '-12-31'];
    }
    function matchFilter(r, f) {
      var c = K[f.key], v = f.key === '__due' ? null : r[f.key];
      if (f.kind === 'due') return f.values.indexOf(dueGroup(r)) >= 0;
      if (f.kind === 'delta') { var dx = deltaOf(r, c); return !!dx && f.values.indexOf(dx.s) >= 0; }
      if (f.kind === 'in') return f.values.indexOf(v == null || v === '' ? '' : (c.type === 'bool' ? String(v) : v)) >= 0;
      if (f.op === 'empty') return v == null || v === '';
      if (f.op === 'notempty') return !(v == null || v === '');
      if (v == null || v === '') return false;
      if (c.type === 'number' || c.type === 'currency' || c.type === 'activity') {
        var a = +f.a; return { eq: v === a, ne: v !== a, gt: v > a, ge: v >= a, lt: v < a, le: v <= a }[f.op];
      }
      if (isDay(c)) {
        v = dayOf(c, v); if (!v) return false;
        if (/^(week|month|quarter|year)$/.test(f.op)) { var rg = range(f.op); return v >= rg[0] && v <= rg[1]; }
        if (f.op === 'range') return (!f.a || v >= f.a) && (!f.b || v <= f.b);
        return { on: v === f.a, before: v < f.a, after: v > f.a, onbefore: v <= f.a, onafter: v >= f.a }[f.op];
      }
      var t = String(v).toLowerCase(), q = String(f.a || '').toLowerCase();
      return { contains: t.indexOf(q) >= 0, begins: t.indexOf(q) === 0, ends: t.slice(-q.length) === q, equals: t === q, notcontains: t.indexOf(q) < 0 }[f.op];
    }
    function match(r) {
      for (var i = 0; i < st.filters.length; i++) if (!matchFilter(r, st.filters[i])) return false;
      if (st.q.length >= 2) {
        var q = st.q.toLowerCase(), hit = false;
        for (var j = 0; j < C.length && !hit; j++) if (!st.hidden[C[j].key] && text(r, C[j]).toLowerCase().indexOf(q) >= 0) hit = true;
        if (!hit) return false;
      }
      if (st.only && st.only.by === st.groupBy && gkey(r) !== st.only.key) return false;
      return true;
    }
    function cmpVal(c, a, b) {
      var x = a[c.key], y = b[c.key], ex = x == null || x === '', ey = y == null || y === '';
      if (ex || ey) return ex && ey ? 0 : ex ? 1 : -1; // blanks last, either way
      if (c.type === 'choice') { var os = (c.options || []).map(function (q) { return q.value; }); return os.indexOf(x) - os.indexOf(y); }
      if (c.type === 'datetime') { var wx = wallOf(x, zoneOf(c)), wy = wallOf(y, zoneOf(c)); return wx && wy ? (wallISO(wx, 1) < wallISO(wy, 1) ? -1 : wallISO(wx, 1) > wallISO(wy, 1) ? 1 : 0) : 0; }
      if (typeof x === 'number' || typeof x === 'boolean') return (+x) - (+y);
      return String(x).localeCompare(String(y), 'en', { numeric: true, sensitivity: 'base' });
    }
    function sorter(a, b) {
      for (var i = 0; i < st.sort.length; i++) {
        var s = st.sort[i], c = K[s.key];
        if (s.by === 'delta') { var da = deltaOf(a, c), db = deltaOf(b, c); if (!da || !db) { if (da || db) return da ? -1 : 1; continue; } if (da.d !== db.d) return s.dir === 'desc' ? db.d - da.d : da.d - db.d; continue; }
        var x = cmpVal(c, a, b);
        if (x) { var ex = a[c.key] == null || a[c.key] === '', ey = b[c.key] == null || b[c.key] === ''; return (ex || ey) ? x : (s.dir === 'desc' ? -x : x); }
      }
      return a.__i - b.__i;
    }
    function gkey(r) {
      var g = st.groupBy;
      if (g === 'group') return r.group || '';
      if (g === 'none') return 'all';
      if (g === 'due') return dueGroup(r);
      var v = r[g]; return v == null || v === '' ? '' : String(v);
    }
    function groupDefs() {
      var g = st.groupBy, defs = [], seen = {};
      function add(key, name, color, extra) { if (seen[key]) return; seen[key] = 1; defs.push(assign({ key: key, name: name, color: color }, extra)); }
      if (g === 'group') { groups.forEach(function (x) { add(x.id, x.name, x.color, { board: x }); }); }
      else if (g === 'none') add('all', 'All ' + noun[1], '#579bfc');
      else if (g === 'due') DUE.forEach(function (d) { add(d[0], d[1], d[3]); });
      else {
        var c = K[g];
        if (c.type === 'choice') (c.options || []).forEach(function (op, i) { add(op.value, op.value, op.color || PALETTE[i % 12]); });
        else if (c.type === 'bool') (c.options || [{ value: true }, { value: false }]).forEach(function (op, i) { add(String(op.value), boolText(c, op.value), op.color || PALETTE[i % 12]); });
        else {
          var vals = {}; rows.forEach(function (r) { var v = r[g]; if (v != null && v !== '') vals[v] = 1; });
          Object.keys(vals).sort(function (a, b) { return a.localeCompare(b); }).forEach(function (v, i) { add(v, v, (unitBy[v] && c.type === 'unit') ? unitBy[v].color : PALETTE[i % 12]); });
        }
      }
      return defs;
    }
    var model = { groups: [], total: 0, shown: 0 };
    function compute() {
      var top = [], subs = {};
      rows.forEach(function (r, i) { r.__i = i; if (r.parent != null) (subs[r.parent] = subs[r.parent] || []).push(r); });
      var all = rows.filter(function (r) { return r.parent == null; });
      top = all.filter(match);
      if (st.sort.length) top.sort(sorter);
      var defs = groupDefs(), by = {};
      defs.forEach(function (d) { by[d.key] = d; d.rows = []; });
      var blankName = st.groupBy === 'group' ? 'No group' : '(blank)';
      top.forEach(function (r) { var k = gkey(r); if (!by[k]) { by[k] = { key: k, name: k === '' ? blankName : k, color: '#c4c4c4', rows: [] }; defs.push(by[k]); } by[k].rows.push(r); });
      if (st.groupBy === 'group' && !groups.length && !by['']) { by[''] = { key: '', name: 'No group', color: '#c4c4c4', rows: [] }; defs.push(by['']); }
      var filtering = st.filters.length || st.q.length >= 2 || st.only;
      defs = defs.filter(function (d) { return d.rows.length || (st.groupBy === 'group' && d.board && !filtering) || (st.groupBy === 'group' && d.key === '' && !groups.length); });
      // custom (dragged) order, then reverse
      var ord = st.gorder[st.groupBy];
      if (ord) defs.sort(function (a, b) { var x = ord.indexOf(a.key), y = ord.indexOf(b.key); return (x < 0 ? 1e6 : x) - (y < 0 ? 1e6 : y); });
      if (st.groupBy !== 'group') { var bl = defs.filter(function (d) { return d.key === ''; }); defs = defs.filter(function (d) { return d.key !== ''; }); if (st.grev[st.groupBy]) defs.reverse(); defs = defs.concat(bl); }
      else { var ng = defs.filter(function (d) { return d.key === ''; }); defs = defs.filter(function (d) { return d.key !== ''; }).concat(ng); }
      defs.forEach(function (d) { var ov = st.gcol[st.groupBy + '|' + d.key]; if (ov) d.color = ov; d.ck = st.groupBy + '|' + d.key; });
      model = { groups: defs, subs: subs, total: all.length, shown: top.length };
    }
    function flatRows() { var out = []; model.groups.forEach(function (g) { out = out.concat(g.rows); }); return out; }

    /* ---------- DOM skeleton ---------- */
    root.classList.add('lg-dt');
    function tile(k, icon, label, extra) { return '<button type="button" class="lg-dt-tile" data-tool="' + k + '"' + (extra || '') + '>' + icon + '<span class="lg-dt-tip">' + label + '</span></button>'; }
    root.innerHTML =
      '<div class="lg-dt-top">' +
        '<div class="lg-tabs lg-dt-views" role="tablist" aria-label="View" data-lit="track">' +
          '<span class="lg-tabs-lens" data-lit="lens" aria-hidden="true"></span>' +
          '<button type="button" role="tab" id="' + id + '-tt" aria-controls="' + id + '-table" data-v="table">' + I.table + 'Table</button>' +
          '<button type="button" role="tab" id="' + id + '-tb" aria-controls="' + id + '-board" data-v="board">' + I.board + 'Board</button>' +
        '</div>' +
      '</div>' +
      '<section class="lg-dt-panel" data-lit="card" data-lit-frost="16" id="' + id + '-table" role="tabpanel" aria-labelledby="' + id + '-tt">' +
        '<div class="lg-dt-tools">' +
          '<h3 class="lg-dt-title" id="' + id + '-title">' + esc(title) + '</h3>' +
          '<label class="lg-dt-search" data-lit="track" data-lit-frost="4">' + I.search + '<input type="search" placeholder="Search" aria-label="Search ' + esc(noun[1]) + '" autocomplete="off"></label>' +
          '<div class="lg-dt-tiles" role="toolbar" aria-label="Table tools">' +
            tile('group', I.group, 'Group', ' aria-haspopup="menu" aria-expanded="false"') + tile('sort', I.sort, 'Advanced sort', ' aria-haspopup="dialog"') +
            tile('columns', I.columns, 'Columns', ' aria-haspopup="menu" aria-expanded="false"') + tile('density', I.density, 'Compact rows', ' aria-pressed="false"') + (o.listToggle === false ? '' : tile('simple', I.rows, 'Simple list', ' aria-pressed="false"')) +
            tile('views', I.bookmark, 'Save view', ' aria-haspopup="menu" aria-expanded="false"') + tile('export', I.download, 'Export CSV') + tile('undo', I.undo, 'Undo') +
          '</div>' +
        '</div>' +
        '<div class="lg-dt-info"><span class="lg-dt-counts"></span><div class="lg-dt-chips" role="list" aria-label="Filters"></div></div>' +
        '<div class="lg-dt-scroll" data-lit-quiet><div class="lg-dt-groups"></div></div>' +
        '<span class="lg-dt-lens" data-lit="lens" data-lit-tint="0.5" aria-hidden="true"></span>' +
        '<div class="lg-dt-selbar" role="toolbar" aria-label="Selected ' + esc(noun[1]) + '" hidden></div>' +
      '</section>' +
      '<aside class="lg-dt-act" hidden></aside>' +
      '<section class="lg-dt-board" id="' + id + '-board" role="tabpanel" aria-labelledby="' + id + '-tb" hidden></section>' +
      '<div class="lg-dt-layer"></div>' +
      '<div class="lg-dt-vh" role="status" aria-live="polite" data-lit-quiet></div>';
    var $ = function (s, el) { return (el || root).querySelector(s); };
    var $$ = function (s, el) { return [].slice.call((el || root).querySelectorAll(s)); };
    var panel = $('.lg-dt-panel'), scroller = $('.lg-dt-scroll'), gwrap = $('.lg-dt-groups'), lens = $('.lg-dt-lens'), layer = $('.lg-dt-layer'),
      live = $('[role="status"]'), selbar = $('.lg-dt-selbar'), boardEl = $('.lg-dt-board'), searchIn = $('.lg-dt-search input'), tabs = $('.lg-dt-views');
    function say(t) { live.textContent = ''; setTimeout(function () { live.textContent = t; }, 30); }

    /* ---------- columns ---------- */
    var SYS = [{ key: '__m', sys: 'm', w: 26 }, { key: '__b', sys: 'b', w: 6 }, { key: '__s', sys: 's', w: 34 }];
    var SYS_S = { m: 12, b: 0, s: 0 }; // simple list: a 12px gutter, no bar, no checkbox
    function wOf(c) { return c.sys ? (st.simple ? SYS_S[c.sys] : c.w) : st.ccol[c.key] ? 10 : (st.widths[c.key] || c.width); }
    function visCols() {
      var data = st.order.map(function (k) { return K[k]; }).filter(function (c) { return c && !st.hidden[c.key] && !c.primary; });
      return SYS.concat([P]).concat(data);
    }
    var VC = [];
    function rowH() { return st.simple ? (st.density === 'compact' ? 30 : 36) : st.density === 'compact' ? 32 : 40; }
    function stickyLeft(i) { return i <= 3 ? (st.simple ? [0, 12, 12, 12] : [0, 26, 32, 66])[i] : null; }
    function flat() { return st.simple && st.groupBy === 'none'; } // a plain list: no group header, the column header sticks at the top

    /* ---------- toolbar, counts, chips ---------- */
    function renderTools() {
      var gb = $('[data-tool="group"]'), on = st.groupBy !== 'none';
      gb.classList.toggle('is-on', st.groupBy !== 'group' && on);
      gb.querySelector('.lg-dt-tip').textContent = st.groupBy === 'group' ? 'Grouped by board groups' : st.groupBy === 'none' ? 'Group' : 'Grouped by ' + (st.groupBy === 'due' ? 'due status' : K[st.groupBy].label);
      gb.querySelector('svg').outerHTML = on ? I.list : I.group;
      $('[data-tool="sort"]').classList.toggle('is-on', !!st.sort.length);
      var dn = $('[data-tool="density"]'); dn.setAttribute('aria-pressed', String(st.density === 'compact'));
      var sl = $('[data-tool="simple"]'); if (sl) sl.setAttribute('aria-pressed', String(st.simple));
      $('[data-tool="columns"]').classList.toggle('is-on', Object.keys(st.hidden).length > 0);
      var u = $('[data-tool="undo"]'); u.disabled = !st.undo.length; u.hidden = st.simple;
      u.querySelector('.lg-dt-tip').textContent = st.undo.length ? 'Undo ' + st.undo[st.undo.length - 1].what : 'Undo';
      var vb = $('[data-tool="views"]'); vb.classList.toggle('is-on', viewDirty());
    }
    function loadedCount() { var n = 0, more = false; model.groups.forEach(function (g) { var l = loadedOf(g); n += Math.min(l, g.rows.length); if (l < g.rows.length) more = true; }); return [n, more]; }
    function chipText(f) {
      var c = K[f.key], L = f.key === '__due' ? 'Due status' : (c.label);
      if (f.kind === 'due') return L + ' is ' + f.values.map(function (v) { return DUEBY[v].label; }).join(', ');
      if (f.kind === 'delta') return L + ': ' + f.values.map(function (v) { return DD[v]; }).join(', ');
      if (f.kind === 'in') return L + ' is ' + f.values.map(function (v) { return v === '' ? '(blank)' : c.type === 'bool' ? boolText(c, v === 'true') : v; }).join(', ');
      var OPS = { empty: 'is empty', notempty: 'is not empty', contains: 'contains', begins: 'begins with', ends: 'ends with', equals: 'equals', notcontains: 'does not contain',
        eq: '=', ne: '≠', gt: '>', ge: '≥', lt: '<', le: '≤', on: 'is on', before: 'is before', after: 'is after', onbefore: 'is on or before', onafter: 'is on or after' };
      if (/^(week|month|quarter|year)$/.test(f.op)) { var rg = range(f.op); return L + ' is this ' + f.op + ' (' + fmtLong(rg[0]) + ' to ' + fmtLong(rg[1]) + ')'; }
      if (f.op === 'range') return L + ' is ' + (f.a ? fmtLong(f.a) : '…') + ' to ' + (f.b ? fmtLong(f.b) : '…');
      if (f.op === 'empty' || f.op === 'notempty') return L + ' ' + OPS[f.op];
      var val = isDay(c) ? fmtLong(f.a) : c.type === 'currency' ? money.format(+f.a) : c.type === 'number' ? num1.format(+f.a) : '“' + f.a + '”';
      return L + ' ' + OPS[f.op] + ' ' + val;
    }
    function renderInfo() {
      var lc = loadedCount(), parts = [];
      parts.push(model.shown !== model.total ? model.shown.toLocaleString('en-US') + ' of ' + plural(model.total, noun) : plural(model.total, noun));
      if (lc[1]) parts.push(lc[0].toLocaleString('en-US') + ' loaded');
      if (st.nsel) parts.push(st.nsel.toLocaleString('en-US') + ' selected');
      $('.lg-dt-counts').innerHTML = esc(parts.join(' · ')) + (st.manual && !st.sort.length && !st.simple ? ' · <span class="lg-dt-manual" title="Rows are in the order you set (drag a row\'s handle, or use Move)">Manual order</span>' : '') + (st.nsel ? ' <button type="button" class="lg-dt-link-btn" data-act="clearsel">Clear selection</button>' : '');
      var ch = st.filters.map(function (f, i) { return '<span class="lg-dt-chip" role="listitem">' + esc(chipText(f)) + '<button type="button" data-chip="' + i + '" aria-label="Remove this filter">' + I.x + '</button></span>'; });
      if (st.only) ch.push('<span class="lg-dt-chip" role="listitem">Only group ' + esc(st.only.name) + '<button type="button" data-chip="only" aria-label="Show all groups">' + I.x + '</button></span>');
      if (ch.length >= 2) ch.push('<span role="listitem"><button type="button" class="lg-dt-chip is-clear" data-chip="all">Clear all</button></span>');
      $('.lg-dt-chips').innerHTML = ch.join('');
    }

    /* ---------- loading: group by group ---------- */
    function loadedOf(g) { if (!latency) return st.loaded[g.ck] == null ? PAGE : st.loaded[g.ck]; return st.loaded[g.ck] || 0; }
    var queue = [], loading = false;
    function schedule() {
      if (!latency || st.boot) return;
      model.groups.forEach(function (g) { if (st.loaded[g.ck] == null && !st.collapsed[g.ck] && queue.indexOf(g.ck) < 0) { queue.push(g.ck); } });
      pump();
    }
    function pump() {
      if (loading || !queue.length) return;
      var ck = queue.shift(); if (st.loaded[ck] != null || st.busy[ck]) return pump();
      loading = true; st.busy[ck] = 1; renderGrid(ck);
      setTimeout(function () { loading = false; delete st.busy[ck]; st.loaded[ck] = (st.loaded[ck] || 0) + PAGE; keepGall(ck); renderGrid(ck); renderInfo(); pump(); }, latency / 2);
    }
    function moreLeft(g) { return Math.max(0, g.rows.length - Math.min(loadedOf(g), g.rows.length)); }
    function hasMore(g) { return moreLeft(g) > 0 || !!(pager && !pg.done[g.ck]); }
    function loadMore(g) {
      var ck = g.ck; if (st.busy[ck]) return; // one request per group at a time
      var have = Math.min(loadedOf(g), g.rows.length), name = g.name, flatList = flat();
      delete pg.err[ck];
      function finish(n) {
        if (editing || (pop && pop.el && pop.el.isConnected)) { setTimeout(function () { finish(n); }, 250); return; } // never redraw under an open editor or menu
        delete st.busy[ck]; st.loaded[ck] = have + n; keepGall(ck);
        var a = activeRC(), onMore = a && NAV[a.r] && NAV[a.r].t === 'more' && NAV[a.r].g.ck === ck;
        renderGrid(ck); renderInfo();
        var ng = model.groups.filter(function (x) { return x.ck === ck; })[0], msg = n.toLocaleString('en-US') + ' more ' + (n === 1 ? noun[0] : noun[1]) + ' loaded' + (flatList ? '' : ' in ' + name);
        if (ng && !hasMore(ng)) msg += '. All ' + plural(ng.rows.length, noun) + ' loaded';
        say(msg + '.');
        if (onMore && ng && ng.items[have]) { var i = navIndex(navKey(ng.items[have])); if (i >= 0) go(i, 3); }
      }
      if (have < g.rows.length) {
        var n = Math.min(PAGE, g.rows.length - have);
        if (!latency) return finish(n);
        st.busy[ck] = 1; renderGrid(ck); setTimeout(function () { finish(n); }, latency / 2); return;
      }
      if (!pager || pg.done[ck]) return;
      st.busy[ck] = 1; renderGrid(ck);
      var page = (pg.page[ck] || 1) + 1, gkey = g.key;
      Promise.resolve().then(function () { return pager({ group: st.groupBy === 'none' ? null : gkey, groupBy: st.groupBy, groupName: name, page: page, pageSize: PAGE, cursor: pg.cursor[ck] }); }).then(function (res) {
        res = res || {}; var got = res.rows || [], add = got.filter(function (r) { return r && !rows.some(function (x) { return x.id === r.id; }); }); // never the same record twice
        add.forEach(function (r) { if (r.id == null) r.id = nextId++; if (st.groupBy === 'group' && r.group === undefined) r.group = gkey; rows.push(r); });
        pg.cursor[ck] = res.cursor; pg.page[ck] = page; if (res.done || !got.length) pg.done[ck] = 1;
        compute(); finish(add.length);
      }, function (err) {
        delete st.busy[ck]; pg.err[ck] = (err && err.message) || 'The next page did not load.'; renderGrid(ck);
        say('Could not load more ' + noun[1] + (flatList ? '' : ' in ' + name) + '. Retry is available.');
      });
    }
    /* auto-load: the quiet "more" row is a sentinel watched one viewport ahead of the scroll */
    var autoIO = null;
    function watchMore() {
      if (!INF || typeof IntersectionObserver !== 'function') return;
      if (!autoIO) autoIO = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting || st.view !== 'table') return;
          var sec = e.target.closest('.lg-dt-grp'), g = sec && model.groups[+sec.getAttribute('data-gi')];
          if (!g || st.busy[g.ck] || pg.err[g.ck] || st.collapsed[g.ck] || (latency && st.loaded[g.ck] == null)) return; // a group's first page comes from the queue
          if (editing || (pop && pop.el && pop.el.isConnected)) { clearTimeout(watchMore.t); watchMore.t = setTimeout(watchMore, 400); return; } // wait until the editor or menu closes
          loadMore(g);
        });
      }, { root: scroller, rootMargin: '0px 0px 100% 0px' });
      autoIO.disconnect(); $$('tr.lg-dt-morer', gwrap).forEach(function (n) { autoIO.observe(n); });
    }

    /* ---------- cells ---------- */
    function avatar(name, size) { if (!name) return ''; var d = dark(); if (personBy[name] && personBy[name].type === 'team') return '<span class="lg-dt-av is-team' + (size ? ' is-' + size : '') + '" aria-hidden="true">' + I.meet + '</span>'; return '<span class="lg-dt-av' + (size ? ' is-' + size : '') + '" style="background:' + avatarBg(name, d) + '" aria-hidden="true">' + esc(initials(name)) + '</span>'; }
    function pillHTML(label, color, extra) { var p = pill(color, dark()); return '<span class="lg-badge lg-dt-pill"' + (extra || '') + ' style="background:' + p.bg + ';color:' + p.fg + '">' + esc(label) + '</span>'; }
    function dueHTML(r, c) {
      var v = r[c.key]; if (!v) return '';
      if (st.dueCfg[c.key] && deltaOf(r, c)) { var dx = deltaOf(r, c); return '<span class="lg-dt-dd is-card" title="' + esc(dx.tip) + '"><span class="lg-dt-ddv">' + esc(fmtDate(dayOf(c, v))) + '</span><span class="lg-dt-ddc is-' + dx.s + '" aria-hidden="true">' + esc(dx.label) + '</span></span>'; }
      var d = dueOf(r), D = DUEBY[d.s], style = '';
      if (D.style === 'solid') { var p = pill(D.color, dark()); style = 'background:' + p.bg + ';color:' + p.fg + ';border-color:' + p.bg; }
      else if (d.s !== 'far') style = 'border-color:' + D.color;
      return '<span class="lg-dt-due is-' + D.style + '" style="' + style + '" title="' + esc(d.tip) + '">' + esc(fmtDate(v)) + '<span class="lg-dt-vh">, ' + esc(d.tip) + '</span></span>';
    }
    function dotHTML(label, color) { var d = dark(); return '<span class="lg-dt-dv"><span class="lg-dt-dot" style="background:' + (d ? hex(softDark(rgb(color))) : color) + '" aria-hidden="true"></span><span class="lg-dt-ell">' + esc(label) + '</span></span>'; }
    function cellInner(r, c) {
      var v = r[c.key], blank = v == null || v === '';
      if (st.simple && !blank) { // simple list: plain text, a small colour dot instead of a pill
        if (c.type === 'choice') return dotHTML(v, optColor(c, v));
        if (c.type === 'bool') { var ob = (c.options || []).filter(function (x) { return x.value === v; })[0]; return dotHTML(boolText(c, v), (ob && ob.color) || (v ? '#00c875' : '#c4c4c4')); }
        if (c.type === 'unit') return dotHTML(v, (unitBy[v] || { color: '#c4c4c4' }).color);
        if (isDay(c) && st.dueCfg[c.key]) return deltaHTML(r, c);
        if (c.type === 'date' && c.due) return '<span class="lg-dt-ell" title="' + esc(dueOf(r).tip) + '">' + esc(fmtDate(v)) + '</span>';
        if (c.type === 'activity') return '<span class="lg-dt-ell">' + (v || 0) + '</span>';
        if (c.type === 'lookup') return '<span class="lg-dt-ell">' + esc(v) + '</span>';
      }
      switch (c.type) {
        case 'currency': return blank ? '' : esc(money.format(v));
        case 'number': return blank ? '' : esc(num1.format(v));
        case 'activity': var ncm = commentCount(r); return '<button type="button" class="lg-dt-actb' + (v ? '' : ' is-zero') + '" tabindex="-1" aria-label="' + plural(v || 0, ['activity', 'activities']) + (ncm ? ', ' + plural(ncm, ['comment', 'comments']).toLowerCase() : '') + '. Open the timeline">' + I.pulse + '<span>' + (v || 0) + '</span>' + (ncm ? '<span class="lg-dt-actcm" title="' + plural(ncm, ['comment', 'comments']) + '">' + I.comment + ncm + '</span>' : '') + '</button>';
        case 'date': return blank ? '' : st.dueCfg[c.key] ? deltaHTML(r, c) : c.due ? dueHTML(r, c) : esc(fmtDate(v));
        case 'datetime': return blank ? '' : st.dueCfg[c.key] ? deltaHTML(r, c) : '<span class="lg-dt-ell">' + esc(fmtDT(c, v)) + '</span>';
        case 'multiline': if (blank) return ''; var ls = String(v).split(/\r?\n/), l1 = ls[0] || ls.filter(Boolean)[0] || '';
          return '<span class="lg-dt-ell" title="' + esc(v) + '">' + esc(l1) + (ls.length > 1 && l1 !== String(v).trim() ? '<span aria-hidden="true"> …</span><span class="lg-dt-vh"> ' + esc(ls.slice(1).join(' ')) + '</span>' : '') + '</span>';
        case 'choice': return blank ? '' : pillHTML(v, optColor(c, v));
        case 'bool': if (blank) return ''; var op = (c.options || []).filter(function (x) { return x.value === v; })[0]; return pillHTML(boolText(c, v), (op && op.color) || (v ? '#00c875' : '#c4c4c4'));
        case 'person': return blank ? '' : avatar(v) + '<span class="lg-dt-ell">' + esc(v) + '</span>' + (personBy[v] && personBy[v].disabled ? '<span class="lg-dt-tag">Disabled</span>' : '');
        case 'lookup': return blank ? '' : '<a class="lg-dt-lk" href="#" tabindex="-1">' + esc(v) + '</a>';
        case 'unit': if (blank) return ''; var u = unitBy[v] || { code: v.slice(0, 3).toUpperCase(), color: '#c4c4c4' }, up = pill(u.color, dark());
          return '<span class="lg-dt-unit" title="' + esc(v) + '" style="background:' + up.bg + ';color:' + up.fg + '">' + esc(u.code) + '<span class="lg-dt-vh"> ' + esc(v) + '</span></span>';
        case 'email': return blank ? '' : '<a class="lg-dt-lk is-ext" href="mailto:' + esc(v) + '" tabindex="-1" title="Write to ' + esc(v) + '">' + esc(v) + '</a>';
        case 'phone': if (blank) return ''; var ph = fmtPhone(v), th = hrefFor('phone', v); return th ? '<a class="lg-dt-lk is-ext" href="' + esc(th) + '" tabindex="-1" title="Call ' + esc(ph) + '">' + esc(ph) + '</a>' : '<span class="lg-dt-ell">' + esc(v) + '</span>';
        case 'url': return blank ? '' : '<a class="lg-dt-lk is-ext" href="' + esc(v) + '" target="_blank" rel="noopener" tabindex="-1" title="Open ' + esc(v) + '">' + esc(shortUrl(v)) + '</a>';
        default: return '<span class="lg-dt-ell">' + esc(v) + '</span>';
      }
    }
    var PEN_TYPES = { lookup: 1, email: 1, phone: 1, url: 1 };
    function fmtInk(fm) { // the column's text colour for the current theme, always at 4.6:1 or better on the cell ground
      if (!fm || (!fm.color && !fm.colorDark)) return null; var d = dark();
      if (d) return fitInk(fm.colorDark || darkTwin(fm.color), true).hex;
      return fm.color ? fitInk(fm.color, false).hex : null;
    }
    var FMT_TYPES = { text: 1, multiline: 1, number: 1, currency: 1, date: 1, datetime: 1, lookup: 1, person: 1, email: 1, phone: 1, url: 1, ro: 1 };
    function nameHTML(r, it) {
      if (st.simple) return '<div class="lg-dt-nmw"><a class="lg-dt-nm" href="#" tabindex="-1" title="' + esc(r[P.key] || 'Untitled') + '">' + esc(r[P.key] || 'Untitled') + '</a></div>';
      var subs = model.subs[r.id] || [], open = !!st.expanded[r.id];
      return '<div class="lg-dt-nmw">' + (it.sub ? '<input type="checkbox" class="lg-dt-check lg-dt-subchk" tabindex="-1" aria-label="Select ' + esc(r[P.key] || 'Untitled') + '"' + (st.sel[r.id] ? ' checked' : '') + '>' : '') +
        (subs.length && !it.sub ? '<button type="button" class="lg-dt-exp" tabindex="-1" aria-expanded="' + open + '" aria-label="Expand or collapse sub-items">' + (open ? I.down : I.right) + '</button>' : '') +
        '<a class="lg-dt-nm" href="#" tabindex="-1" title="' + esc(r[P.key] || 'Untitled') + '">' + esc(r[P.key] || 'Untitled') + '</a>' +
        (subs.length && !it.sub ? '<button type="button" class="lg-dt-subcnt" tabindex="-1" aria-label="' + subs.length + ' sub-items">' + subs.length + '</button>' : '') +
        '<button type="button" class="lg-dt-pen" tabindex="-1" aria-label="Edit name">' + I.pen + '</button></div>';
    }
    function tdOpen(cls, r, ci, extra, sty) {
      var left = stickyLeft(ci), css = (left != null ? 'left:' + left + 'px;' : '') + (sty || '');
      return '<td role="gridcell" class="' + cls + (left != null ? ' is-stk' : '') + '"' + (css ? ' style="' + css + '"' : '') + ' data-r="' + r + '" data-c="' + ci + '" tabindex="-1"' + (extra || '') + '>';
    }
    function sysCells(r, it, ci0) {
      var row = it.row;
      if (st.simple) return '<td class="lg-dt-cm is-stk" style="left:0" aria-hidden="true"></td><td class="lg-dt-cbar is-stk" style="left:12px" aria-hidden="true"></td><td class="lg-dt-cs is-stk" style="left:12px" aria-hidden="true"></td>';
      return tdOpen('lg-dt-cm', r, 0) + (row ? '<button type="button" class="lg-dt-rmenu" tabindex="-1" aria-haspopup="menu" aria-label="Row options">' + I.dots + '</button>' : '') + '</td>' +
        '<td class="lg-dt-cbar is-stk" style="left:26px" aria-hidden="true"></td>' +
        tdOpen('lg-dt-cs', r, 2) + (row ? '<button type="button" class="lg-dt-rgrip" tabindex="-1" aria-haspopup="menu" aria-label="Move ' + esc(row[P.key]) + '" title="Drag to move, or click for move options">' + I.grip + '</button>' : '') + (row && !it.sub ? '<input type="checkbox" class="lg-dt-check" tabindex="-1" aria-label="Select ' + esc(row[P.key]) + '"' + (st.sel[row.id] ? ' checked' : '') + (subMixed(row) ? ' data-mixed="1"' : '') + '>' : '') + '</td>';
    }
    function rowHTML(it, r) {
      var row = it.row, h = '<tr role="row" class="lg-dt-row' + (it.sub ? ' is-sub' : '') + (st.sel[row.id] ? ' is-sel' : '') + (row.__pending ? ' is-pending' : '') + '" data-id="' + row.id + '" aria-rowindex="' + (it.ri + 2) + '"' + (st.simple ? '' : ' aria-selected="' + !!st.sel[row.id] + '"') + (it.sub ? ' aria-level="2"' : '') + '>';
      h += sysCells(r, it);
      for (var i = 3; i < VC.length; i++) {
        var c = VC[i];
        if (st.ccol[c.key]) { h += '<td class="lg-dt-c is-ccol" aria-hidden="true"></td>'; continue; }
        var ed = editable(c), fm = st.fmt[c.key], cls = 'lg-dt-c t-' + c.type + (c.primary ? ' lg-dt-name' : '') + (ed ? ' is-edit' : ' is-ro') + (st.pending[row.id + '|' + c.key] ? ' is-saving' : '') + (fm && fm.bold ? ' is-bold' : '');
        h += tdOpen(cls, r, i, ed ? '' : ' aria-readonly="true"', fmtInk(fm) ? '--lg-dt-fc:' + fmtInk(fm) : '') + (c.primary ? nameHTML(row, it) : '<div class="lg-dt-cv">' + cellInner(row, c) + (PEN_TYPES[c.type] && ed ? '<button type="button" class="lg-dt-pen" tabindex="-1" aria-label="Change ' + esc(c.label) + '">' + I.pen + '</button>' : '') +
          (isDay(c) && row[c.key] && ed && !c.required ? '<button type="button" class="lg-dt-dx" tabindex="-1" aria-label="Clear date" title="Clear date">' + I.x + '</button>' : '') + '</div>') + '</td>';
      }
      return h + '</tr>';
    }
    function lineRow(cls, r, it, inner, ciMain) {
      var h = '<tr role="row" class="' + cls + '">' + sysCells(r, it);
      for (var i = 3; i < VC.length; i++) h += i === ciMain ? tdOpen('lg-dt-c lg-dt-name', r, i) + inner + '</td>' : '<td class="lg-dt-c' + (stickyLeft(i) != null ? ' is-stk' : '') + '"' + (stickyLeft(i) != null ? ' style="left:' + stickyLeft(i) + 'px"' : '') + '></td>';
      return h + '</tr>';
    }
    function sumHTML(g, r) {
      var rs = g.rows, d = dark(), h = '<tr role="row" class="lg-dt-sum">' + sysCells(r, {});
      for (var i = 3; i < VC.length; i++) {
        var c = VC[i], inner = '';
        if (st.ccol[c.key]) { h += '<td class="lg-dt-c is-ccol" aria-hidden="true"></td>'; continue; }
        if (c.type === 'choice' && rs.length) {
          var cnt = {}, lab = []; rs.forEach(function (x) { var v = x[c.key] || ''; cnt[v] = (cnt[v] || 0) + 1; });
          var segs = (c.options || []).map(function (op) { return op.value; }).concat(['']).filter(function (v) { return cnt[v]; }).map(function (v) {
            lab.push((v || 'Blank') + ' ' + cnt[v]); return '<span style="flex:' + cnt[v] + ';background:' + (v ? pill(optColor(c, v), d).bg : 'var(--border-strong)') + '"></span>'; });
          inner = '<div class="lg-dt-dist" role="img" aria-label="' + esc(c.label + ': ' + lab.join(', ')) + '" title="' + esc(lab.join(' · ')) + '">' + segs.join('') + '</div>';
        } else if ((c.type === 'currency' || c.type === 'number' || c.type === 'activity') && rs.length) {
          var vals = rs.map(function (x) { return x[c.key]; }).filter(function (x) { return typeof x === 'number'; }), s = vals.reduce(function (a, b) { return a + b; }, 0);
          if (c.agg === 'avg') inner = '<span class="lg-dt-agg"><small>avg</small> ' + esc(vals.length ? num1.format(s / vals.length) : '–') + '</span>';
          else inner = '<span class="lg-dt-agg"><small>sum</small> ' + esc(c.type === 'currency' ? money.format(s) : num1.format(s)) + '</span>';
        } else if (isDay(c) && rs.length) {
          var ds = rs.map(function (x) { return dayOf(c, x[c.key]); }).filter(Boolean).sort();
          if (ds.length) inner = '<span class="lg-dt-agg">' + esc(fmtDate(ds[0]) + (ds.length > 1 ? ' – ' + fmtDate(ds[ds.length - 1]) : '')) + '</span>';
        } else if (c.type === 'person' && rs.length) {
          var ppl = {}; rs.forEach(function (x) { if (x[c.key]) ppl[x[c.key]] = 1; }); var ks = Object.keys(ppl);
          inner = '<span class="lg-dt-stack" title="' + esc(ks.join(', ')) + '">' + ks.slice(0, 3).map(function (n) { return avatar(n, 'sm'); }).join('') + (ks.length > 3 ? '<small>+' + (ks.length - 3) + '</small>' : '') + '<span class="lg-dt-vh">' + esc(ks.join(', ')) + '</span></span>';
        } else if (c.primary) inner = '<span class="lg-dt-agg is-label">' + esc(plural(rs.length, noun)) + '</span>';
        h += tdOpen('lg-dt-c t-' + c.type + (c.primary ? ' lg-dt-name' : ''), r, i) + '<div class="lg-dt-cv">' + inner + '</div></td>';
      }
      return h + '</tr>';
    }

    /* ---------- the grouped grid ---------- */
    var NAV = [];
    function navKey(it) { return it.t + ':' + (it.row ? it.row.id : it.parent ? it.parent.id : it.g ? it.g.ck : ''); }
    function sectionTitle(g, r, coll) {
      var loaded = Math.min(loadedOf(g), g.rows.length), board = st.groupBy === 'group' && g.board;
      var cnt = plural(g.rows.length, noun) + (loaded < g.rows.length && !coll ? ' · ' + loaded.toLocaleString('en-US') + ' loaded' : '');
      return '<div class="lg-dt-gh">' +
        (st.groupBy !== 'none' ? '<button type="button" class="lg-dt-gdrag" tabindex="-1" aria-haspopup="menu" aria-label="Move group ' + esc(g.name) + '" title="Drag to reorder, or click for move options">' + I.grip + '</button>' : '') +
        '<button type="button" class="lg-dt-gchev" data-r="' + r + '" data-c="0" tabindex="-1" aria-expanded="' + !coll + '" aria-label="' + (coll ? 'Expand' : 'Collapse') + ' group ' + esc(g.name) + '">' + (coll ? I.right : I.down) + '</button>' +
        '<button type="button" class="lg-dt-gname" id="' + id + '-g' + g.gi + '" data-r="' + r + '" data-c="1" tabindex="-1"' + (board ? ' title="Rename group"' : '') + '>' + esc(g.name) + '</button>' +
        '<button type="button" class="lg-dt-gmenu" data-r="' + r + '" data-c="2" tabindex="-1" aria-haspopup="menu" aria-label="' + esc(g.name) + ' group options">' + I.dots + '</button>' +
        '<span class="lg-dt-gcount">' + esc(cnt) + '</span></div>';
    }
    function headHTML(g, r) {
      var h = '<tr role="row" aria-rowindex="1">', inGroup = withSubs(g.rows.slice(0, loadedOf(g))), nOn = inGroup.filter(function (x) { return st.sel[x.id]; }).length;
      if (st.simple) h += '<th class="lg-dt-hm is-stk" style="left:0" aria-hidden="true"></th><th class="lg-dt-hbar is-stk" style="left:12px" aria-hidden="true"></th><th class="lg-dt-hs is-stk" style="left:12px" aria-hidden="true"></th>';
      else {
      h += '<th class="lg-dt-hm is-stk" style="left:0" aria-hidden="true"></th><th class="lg-dt-hbar is-stk" style="left:26px" aria-hidden="true"></th>';
      h += '<th role="columnheader" class="lg-dt-hs is-stk" style="left:32px" data-r="' + r + '" data-c="2" tabindex="-1"><input type="checkbox" class="lg-dt-check" tabindex="-1" aria-label="Select all in ' + esc(g.name) + '" title="Select all in this group (up to 500). Click again to clear."' +
        (nOn && nOn === inGroup.length ? ' checked' : '') + (nOn && nOn < inGroup.length ? ' data-mixed="1"' : '') + '></th>';
      }
      for (var i = 3; i < VC.length; i++) {
        var c = VC[i], si = -1; st.sort.forEach(function (s, k) { if (s.key === c.key) si = k; });
        var left = stickyLeft(i), stk = left != null ? ' is-stk" style="left:' + left + 'px' : '';
        var lab = esc(c.label);
        if (st.ccol[c.key]) { h += '<th role="columnheader" class="lg-dt-th is-ccol' + stk + '" data-r="' + r + '" data-c="' + i + '" data-k="' + c.key + '" tabindex="-1" title="' + lab + ' ▸ click to expand" aria-label="' + lab + ', collapsed. Press Enter to expand."><span aria-hidden="true">▸</span></th>'; continue; }
        var srt = si >= 0 ? st.sort[si].dir : null, num = c.type === 'currency' || c.type === 'number';
        h += '<th role="columnheader" class="lg-dt-th' + (srt ? ' is-sorted' : '') + (num ? ' is-num' : '') + (c.primary ? ' lg-dt-name' : '') + stk + '" data-r="' + r + '" data-c="' + i + '" data-k="' + c.key + '" tabindex="-1"' +
          (si === 0 ? ' aria-sort="' + (srt === 'asc' ? 'ascending' : 'descending') + '"' : '') + '>' +
          '<div class="lg-dt-thw"><span class="lg-dt-thl">' + lab + '</span>' + (dueCfgOf(c) ? '<span class="lg-dt-duem" title="Due date · completed by ' + esc(dueCfgOf(c).label) + '">due<span class="lg-dt-vh">, completed by ' + esc(dueCfgOf(c).label) + '</span></span>' : '') +
          (srt ? '<span class="lg-dt-sorti" aria-hidden="true">' + (srt === 'asc' ? I.up : I.down) + (st.sort.length > 1 ? '<sup>' + (si + 1) + '</sup>' : '') + '</span>' + (si > 0 ? '<span class="lg-dt-vh">, sort level ' + (si + 1) + ' ' + (srt === 'asc' ? 'ascending' : 'descending') + '</span>' : '') : '') +
          '<button type="button" class="lg-dt-thm" tabindex="-1" aria-haspopup="menu" aria-label="' + lab + ' column menu">' + I.down + '</button></div>' +
          '<span class="lg-dt-rz" aria-hidden="true"></span></th>';
      }
      return h + '</tr>';
    }
    function bodyHTML(g) {
      var rh = rowH(), h = '', it = g.items, s = g.win[0], e = g.win[1], cs = VC.length;
      if (s > 0) h += '<tr class="lg-dt-spacer" aria-hidden="true"><td colspan="' + cs + '" style="height:' + (s * rh) + 'px"></td></tr>';
      for (var k = s; k < e; k++) {
        var x = it[k];
        if (x.t === 'r') h += rowHTML(x, x.r);
        else h += lineRow('lg-dt-addr is-sub', x.r, x, '<div class="lg-dt-addw is-sub"><input class="lg-dt-add" tabindex="-1" placeholder="+ Add sub-item" aria-label="Add a sub-item to ' + esc(x.parent[P.key]) + '"><button type="button" class="lg-dt-addbtn" tabindex="-1" hidden>Add</button></div>', 3);
      }
      if (e < it.length) h += '<tr class="lg-dt-spacer" aria-hidden="true"><td colspan="' + cs + '" style="height:' + ((it.length - e) * rh) + 'px"></td></tr>';
      if (st.busy[g.ck]) for (var b = 0; b < Math.min(3, Math.max(1, g.rows.length - loadedOf(g))); b++) h += '<tr class="lg-dt-skr" aria-hidden="true"><td colspan="' + cs + '"><span class="lg-dt-sk" style="width:' + [62, 48, 55][b] + '%"></span></td></tr>';
      g.tail.forEach(function (x) {
        if (x.t === 'more') h += lineRow('lg-dt-morer' + (INF ? ' is-auto' : ''), x.r, x, moreHTML(x), 3);
        else if (x.t === 'end') h += lineRow('lg-dt-endr', x.r, x, '<span class="lg-dt-endt">All ' + esc(plural(x.g.rows.length, noun)) + ' loaded</span>', 3);
        else if (x.t === 'add') h += lineRow('lg-dt-addr', x.r, x, '<div class="lg-dt-addw"><input class="lg-dt-add" tabindex="-1" placeholder="+ Add ' + esc(noun[0]) + '" aria-label="Add ' + esc(noun[0]) + ' to ' + esc(x.g.name) + '"><button type="button" class="lg-dt-addbtn" tabindex="-1" hidden>Add</button></div>', 3);
        else h += sumHTML(x.g, x.r);
      });
      return h;
    }
    function moreHTML(x) {
      var ck = x.g.ck, left = x.left, n = left ? Math.min(PAGE, left) : PAGE, lt = left ? ' · ' + left.toLocaleString('en-US') + ' left' : '';
      if (pg.err[ck]) return '<span class="lg-dt-moreerr">Couldn’t load more ' + esc(noun[1]) + '.</span><button type="button" class="lg-dt-more is-retry" tabindex="-1">Retry</button>';
      if (st.busy[ck]) return '<button type="button" class="lg-dt-more is-busy" tabindex="-1" aria-disabled="true">Loading ' + (left ? n + ' ' : '') + 'more…</button>';
      if (!INF) return '<button type="button" class="lg-dt-more" tabindex="-1">Load ' + n + ' more' + lt + '</button>';
      return '<button type="button" class="lg-dt-more is-auto" tabindex="-1" title="More load as you scroll">Load ' + (left ? n + ' ' : '') + 'more' + lt + '</button>';
    }
    function tableWidth() { return VC.reduce(function (a, c) { return a + wOf(c); }, 0); }
    function buildItems(g, virt) {
      var loaded = Math.min(loadedOf(g), g.rows.length);
      g.rows.slice(0, loaded).forEach(function (row) {
        g.items.push({ t: 'r', row: row, g: g });
        if (st.expanded[row.id] && !st.simple) { (model.subs[row.id] || []).forEach(function (s) { g.items.push({ t: 'r', row: s, g: g, sub: true, parent: row }); }); g.items.push({ t: 'subadd', parent: row, g: g }); }
      });
      g.items.forEach(function (x, k) { x.ri = k; x.r = NAV.length; NAV.push(x); });
      if (hasMore(g) && (INF || !st.busy[g.ck])) g.tail.push({ t: 'more', g: g, left: g.rows.length - loaded });
      else if (INF && (g.rows.length > PAGE || pg.page[g.ck]) && !st.busy[g.ck]) g.tail.push({ t: 'end', g: g });
      if ((st.groupBy === 'group' || st.groupBy === 'none') && !st.busy[g.ck] && !st.simple) g.tail.push({ t: 'add', g: g });
      if (g.rows.length && loaded && !st.simple) g.tail.push({ t: 'sum', g: g });
      g.tail.forEach(function (x) { x.r = NAV.length; NAV.push(x); });
      g.virt = virt && g.items.length > 60;
      var wc = winCache[g.ck];
      g.win = g.virt ? (wc ? [Math.min(wc[0], g.items.length), Math.min(wc[1], g.items.length)] : [0, Math.min(40, g.items.length)]) : [0, g.items.length];
    }
    var winCache = {}, lastGrid = null;
    /* renderGrid(ck): with a group key, only that group's section is rebuilt when the rest of the grid is unchanged
       (same columns, widths, row height, groups): infinite-scroll loads and the loading skeleton no longer redraw every
       group (a full redraw is a long task and repaints the whole grid). Later groups keep their DOM; their row indices
       (data-r) are shifted by the change in the rebuilt group's size. */
    function renderGrid(only) {
      if (st.view !== 'table') return;
      var hadFocus = gwrap.contains(document.activeElement) && !document.activeElement.matches('input.lg-dt-add,input.lg-dt-in');
      VC = visCols();
      root.style.setProperty('--lg-dt-rh', rowH() + 'px');
      scroller.style.setProperty('--lg-dt-vw', scroller.clientWidth + 'px');
      if (st.boot) { NAV = []; lastGrid = null; gwrap.innerHTML = '<div class="lg-dt-boot" aria-busy="true" aria-label="Loading ' + esc(noun[1]) + '">' + [70, 92, 84, 96, 78, 88].map(function (w) { return '<span class="lg-dt-sk is-bar" style="width:' + w + '%"></span>'; }).join('') + '</div>'; return; }
      NAV = [];
      var virt = model.shown > 300, W = tableWidth(), html = '';
      if (!model.groups.length) {
        html = '<div class="lg-dt-empty"><p>' + (st.filters.length || st.q.length >= 2 || st.only ? 'Nothing matches these filters' : 'Nothing to show yet.') + '</p>' +
          (st.filters.length || st.q || st.only ? '<button type="button" class="lg-dt-btn" data-act="clearall">Clear all filters</button>' : '') + '</div>';
      }
      var cols = '<colgroup>' + VC.map(function (c) { return '<col style="width:' + wOf(c) + 'px">'; }).join('') + '</colgroup>';
      var sig = VC.map(function (c) { return c.key + ':' + wOf(c) + ':' + (st.ccol[c.key] ? 1 : 0); }).join(',') + '|' + W + '|' + rowH() + '|' + flat() + '|' + st.simple + '|' + dark() + '|' + st.groupBy;
      var L = lastGrid, part = only != null && L && L.sig === sig && L.cks.length === model.groups.length && gwrap.children.length === model.groups.length &&
        model.groups.every(function (g, i) { return L.cks[i] === g.ck; }) && model.groups.some(function (g) { return g.ck === only; });
      var parts = [], head = html; html = '';
      model.groups.forEach(function (g, gi) {
        g.gi = gi;
        var fl = flat(), coll = !fl && !!st.collapsed[g.ck], rT = NAV.length, ink = inkOf(g.color, dark());
        g.r0 = rT; html = '';
        if (!fl) NAV.push({ t: 'title', g: g });
        if (part && g.ck !== only) { // model only: rows, tail and NAV entries, no markup
          g.items = []; g.tail = []; parts.push(null);
          if (coll) return;
          NAV.push({ t: 'head', g: g }); buildItems(g, virt); return;
        }
        html += '<section class="lg-dt-grp' + (coll ? ' is-collapsed' : '') + (fl ? ' is-flat' : '') + '" data-gi="' + gi + '" style="--gc:' + g.color + ';--gink:' + ink + ';width:' + W + 'px">' + (fl ? '' : sectionTitle(g, rT, coll));
        g.items = []; g.tail = [];
        if (coll) { html += '</section>'; parts.push(html); return; }
        var rH = NAV.length; NAV.push({ t: 'head', g: g });
        buildItems(g, virt);
        html += '<table class="lg-dt-t" role="grid" aria-labelledby="' + id + '-g' + gi + '" aria-rowcount="' + (g.items.length + g.tail.length + 1) + '" aria-colcount="' + (VC.length - 2) + '" aria-multiselectable="' + !st.simple + '"' + (st.simple ? ' aria-readonly="true"' : '') + ' style="width:' + W + 'px">' +
          cols + '<thead>' + headHTML(g, rH) + '</thead><tbody>' + bodyHTML(g) + '</tbody></table></section>';
        parts.push(html);
      });
      if (part) {
        model.groups.forEach(function (g, gi) {
          var sec = gwrap.children[gi];
          if (parts[gi] != null) { var t = document.createElement('template'); t.innerHTML = parts[gi]; sec.replaceWith(t.content); return; }
          var d = g.r0 - L.r0[gi]; if (!d) return;
          $$('[data-r]', sec).forEach(function (n) { n.setAttribute('data-r', +n.getAttribute('data-r') + d); });
        });
      } else gwrap.innerHTML = head + parts.join('');
      lastGrid = model.groups.length ? { sig: sig, cks: model.groups.map(function (g) { return g.ck; }), r0: model.groups.map(function (g) { return g.r0; }) } : null;
      model.groups.forEach(function (g) { var s = gwrap.querySelector('.lg-dt-grp[data-gi="' + g.gi + '"]'); g.sec = s; g.tb = s && s.querySelector('tbody'); });
      shrinkName();
      post(hadFocus);
      updateWindows();
    }
    function post(hadFocus) {
      $$('input[data-mixed]', gwrap).forEach(function (n) { n.indeterminate = true; });
      roving();
      markRange();
      if (hadFocus) focusActive(true);
      watchMore();
    }
    function updateWindows() {
      if (st.view !== 'table') return;
      var top = scroller.scrollTop, vh = scroller.clientHeight, rh = rowH(), sr = scroller.getBoundingClientRect();
      model.groups.forEach(function (g) {
        if (!g.virt || !g.tb) return;
        var y0 = g.tb.getBoundingClientRect().top - sr.top + top;
        // perf: the rendered window has slack (24 rows each side) and is only redrawn when the view comes within 4 rows
        // of its edge, instead of on every row scrolled (a full tbody redraw per frame while scrolling)
        var vs = Math.floor((top - y0) / rh), ve = Math.ceil((top + vh - y0) / rh), n = g.items.length, w0 = g.win || [0, 0];
        var fits = (w0[0] <= 0 || vs - 4 >= w0[0]) && (w0[1] >= n || ve + 4 <= w0[1]) && w0[1] > w0[0] && !(vs >= n || ve <= 0);
        var s = clamp(vs - 24, 0, n), e = clamp(ve + 24, s, n);
        if (vs >= n || ve <= 0) { s = clamp(vs - 12, 0, n); e = clamp(ve + 12, s, n); } // far away: keep it small
        if (fits) { s = w0[0]; e = w0[1]; }
        if (s !== g.win[0] || e !== g.win[1]) {
          if (editing && g.tb.contains(editing.td)) return; // never redraw under an open editor
          var hadFocus = g.tb.contains(document.activeElement);
          g.win = [s, e]; winCache[g.ck] = g.win; g.tb.innerHTML = bodyHTML(g); post(hadFocus);
        }
      });
      cull();
    }
    /* rows and columns wholly out of view (or under the pinned headers) stop painting, so no text shows through the
       translucent sticky headers and nothing paints past the panel's edges */
    var cullCss = null, rowClipped = [];
    function cull() {
      if (st.view !== 'table' || st.boot) return;
      var sr = scroller.getBoundingClientRect(), top = sr.top + (flat() ? 45 : 89), bot = sr.top + scroller.clientHeight - 11, trs = gwrap.querySelectorAll('tbody > tr'), off = [];
      var rects = [];
      for (var i = 0; i < trs.length; i++) { var r = trs[i].getBoundingClientRect(); rects.push(r); off.push(r.bottom <= top || r.top >= bot); }
      for (var j = 0; j < trs.length; j++) if (trs[j].classList.contains('is-off') !== off[j]) trs[j].classList.toggle('is-off', off[j]);
      // a row sliding under the stuck header row is clipped at the header's bottom edge (the header has no blur behind it)
      var hb = top - 11, rc = [];
      for (var q = 0; q < trs.length; q++) { var rq = rects[q]; if (!off[q] && rq.top < hb - 0.5 && rq.bottom > hb) { var v = 'inset(' + Math.ceil(hb - rq.top) + 'px 0 0 0)'; if (trs[q].style.clipPath !== v) trs[q].style.clipPath = v; rc.push(trs[q]); } }
      for (q = 0; q < rowClipped.length; q++) if (rc.indexOf(rowClipped[q]) < 0) rowClipped[q].style.clipPath = '';
      rowClipped = rc;
      // Columns wholly under the pinned columns stop painting; the one sliding under the pinned edge is clipped exactly
      // at that edge, so no scrolled cell content ever sits beneath (or shows beside) the frozen columns, whatever the
      // compositor does with the sticky cells' paint order.
      var sl = scroller.scrollLeft, cw = scroller.clientWidth, pin = pinW(), edge = sl + pin, x = 0, hide = [], cut = {};
      VC.forEach(function (c, k) { var w = wOf(c); if (k > 3) { if (x + w <= edge + 0.5 || x >= sl + cw - 44) hide.push(k + 1); else if (x < edge && sl > 0) cut[k + 1] = Math.ceil(edge - x); } x += w; });
      clipCols(cut);
      if (!cullCss) { cullCss = document.createElement('style'); root.setAttribute('data-dt', id); root.appendChild(cullCss); }
      var css = hide.map(function (n) { return '[data-dt="' + id + '"] .lg-dt-t tr:not(.lg-dt-spacer):not(.lg-dt-skr) > :nth-child(' + n + ')'; }).join(',');
      css = css ? css + '{visibility:hidden}' : '';
      if (cullCss.textContent !== css) cullCss.textContent = css;
      var ae = document.activeElement; uncull(ae && gwrap.contains(ae) ? ae : null);
    }
    var clipped = [];
    function clipCols(cut) {
      var keep = [];
      Object.keys(cut).forEach(function (n) {
        var v = 'inset(0 0 0 ' + cut[n] + 'px)';
        $$('.lg-dt-t tr:not(.lg-dt-spacer):not(.lg-dt-skr) > :nth-child(' + n + ')', gwrap).forEach(function (td) { if (td.style.clipPath !== v) td.style.clipPath = v; keep.push(td); });
      });
      for (var i = 0; i < clipped.length; i++) if (keep.indexOf(clipped[i]) < 0) clipped[i].style.clipPath = '';
      clipped = keep;
    }
    var kept = null; // the focused cell always paints, wherever it is
    function uncull(el) {
      var cell = el && el.closest ? el.closest('td,th') : null;
      if (kept && kept !== cell) { kept.style.visibility = ''; kept = null; }
      if (!cell) return;
      var tr = cell.closest('tr'); if (tr) tr.classList.remove('is-off');
      cell.style.visibility = 'visible'; kept = cell;
    }

    /* ---------- active cell, roving tabindex, ranges ---------- */
    function navIndex(key) { for (var i = 0; i < NAV.length; i++) if (navKey(NAV[i]) === key) return i; return -1; }
    function cellsOf(it) {
      if (!it) return [];
      if (it.t === 'title') return [0, 1, 2];
      var out = [], i;
      if (it.t === 'head') { if (!st.simple) out.push(2); for (i = 3; i < VC.length; i++) out.push(i); return out; }
      if (it.t === 'r') { if (!st.simple) out.push(0, 2); for (i = 3; i < VC.length; i++) if (!st.ccol[VC[i].key]) out.push(i); return out; }
      if (it.t === 'sum') { for (i = 3; i < VC.length; i++) if (!st.ccol[VC[i].key]) out.push(i); return out; }
      return [3];
    }
    function elAt(r, c) { return gwrap.querySelector('[data-r="' + r + '"][data-c="' + c + '"]'); }
    function activeRC() { if (!st.active) return null; var r = navIndex(st.active.key); return r < 0 ? null : { r: r, c: st.active.c }; }
    function roving() {
      $$('[tabindex="0"]', gwrap).forEach(function (n) { n.tabIndex = -1; });
      var a = activeRC(), el = a && elAt(a.r, a.c);
      if (!el) el = gwrap.querySelector('[data-r][data-c]');
      if (el) el.tabIndex = 0;
    }
    function setActive(r, c, keepRange) {
      st.active = { key: navKey(NAV[r]), c: c };
      if (!keepRange) st.anchor = null;
      roving(); markRange();
    }
    function scrollToNav(r) {
      var it = NAV[r]; if (!it) return;
      var g = it.g, sr = scroller.getBoundingClientRect(), rh = rowH();
      if (it.t === 'r' || it.t === 'subadd') {
        if (!g.tb) return;
        var y0 = g.tb.getBoundingClientRect().top - sr.top + scroller.scrollTop, y = y0 + it.ri * rh, stick = flat() ? 34 : 76;
        if (y - stick < scroller.scrollTop) scroller.scrollTop = y - stick;
        else if (y + rh > scroller.scrollTop + scroller.clientHeight) scroller.scrollTop = y + rh - scroller.clientHeight;
        updateWindows();
      }
    }
    function pinW() { return (st.simple ? 12 : 66) + nameW(); } // the name column stays pinned at every width (it narrows as the grid scrolls)
    /* the name column is not frozen at full width: while the grid scrolls sideways it narrows with the scroll, down to
       100px, and its text steps down in real font size (15px to 12px) and wraps to two lines. Layout keeps the column's
       full width (nothing jumps); the pinned cell is clipped to the narrower width (clip-path, so hits pass through too).
       Text is never scaled. */
    var NMIN = 100, nfLast = null;
    function nameW() { return P.__w == null ? wOf(P) : P.__w; }
    function shrinkName() {
      var W0 = wOf(P), lo = Math.min(NMIN, W0), pinned = st.view === 'table';
      var w = Math.round(clamp(W0 - (pinned ? scroller.scrollLeft : 0), lo, W0)), k = W0 > lo ? (W0 - w) / (W0 - lo) : 0, f = Math.round((15 - 3 * k) * 2) / 2;
      /* the row height never changes: the line height is a whole pixel count picked from the font size, and the name may
         wrap to a second line only when two lines fit inside the row (else one line with an ellipsis). Everything is
         decided here, before layout, in the same frame as the scroll (no font-size transition that could lag behind). */
      var rh = rowH(), lh = Math.ceil(f * 1.12), wrap = 2 * lh <= rh - 4, key = w + '|' + f + '|' + rh + '|' + W0;
      if (key === nfLast) return;
      P.__w = w; nfLast = key;
      root.style.setProperty('--lg-dt-n0', W0 + 'px'); root.style.setProperty('--lg-dt-nw', w + 'px'); root.style.setProperty('--lg-dt-ncut', (W0 - w) + 'px'); root.style.setProperty('--lg-dt-nf', f + 'px'); root.style.setProperty('--lg-dt-nlh', lh + 'px');
      root.classList.toggle('is-nshrink', w < W0); root.classList.toggle('is-nnarrow', w < 150); root.classList.toggle('is-nwrap', w < W0 && wrap);
    }
    function scrollCellX(el) {
      if (!el || el.classList.contains('is-stk') || el.closest('.lg-dt-gh')) return;
      var sr = scroller.getBoundingClientRect(), r = el.getBoundingClientRect(), pin = pinW();
      if (r.left < sr.left + pin) scroller.scrollLeft -= (sr.left + pin - r.left);
      else if (r.right > sr.right) scroller.scrollLeft += r.right - sr.right + 2;
    }
    function focusActive(noScroll) {
      var a = activeRC(); if (!a) return;
      if (!noScroll) scrollToNav(a.r);
      var el = elAt(a.r, a.c);
      if (!el) { var cs = cellsOf(NAV[a.r]); if (cs.length) el = elAt(a.r, cs[0]); }
      if (el) { roving(); el.tabIndex = 0; if (!noScroll) scrollCellX(el); cull(); uncull(el); el.focus({ preventScroll: true }); if (!noScroll) { scrollCellX(el); var r = el.getBoundingClientRect(), sr = scroller.getBoundingClientRect(); if (r.top < sr.top) scroller.scrollTop -= sr.top - r.top; else if (r.bottom > sr.bottom) scroller.scrollTop += r.bottom - sr.bottom; } }
    }
    function go(r, c, opts) {
      opts = opts || {};
      if (r < 0 || r >= NAV.length) return;
      var cs = cellsOf(NAV[r]); if (!cs.length) return;
      var want = opts.exact ? c : cs.reduce(function (b, x) { return Math.abs(x - c) < Math.abs(b - c) ? x : b; }, cs[0]);
      if (opts.extend) { if (!st.anchor) { var a = activeRC(); st.anchor = a ? { key: st.active.key, c: a.c } : null; } }
      st.active = { key: navKey(NAV[r]), c: want, want: opts.keepWant && st.active ? st.active.want : c };
      if (!opts.extend) st.anchor = null;
      markRange(); focusActive();
      if (INF && NAV[r].t === 'more' && !pg.err[NAV[r].g.ck] && !st.busy[NAV[r].g.ck]) loadMore(NAV[r].g); // arrowing past the last row loads the next page
    }
    function rangeBox() {
      if (!st.anchor || !st.active) return null;
      var a = navIndex(st.anchor.key), b = navIndex(st.active.key); if (a < 0 || b < 0) return null;
      return { r0: Math.min(a, b), r1: Math.max(a, b), c0: Math.max(3, Math.min(st.anchor.c, st.active.c)), c1: Math.max(st.anchor.c, st.active.c) };
    }
    function markRange() {
      $$('.is-range', gwrap).forEach(function (n) { n.classList.remove('is-range', 'rt', 'rb', 'rl', 'rr'); });
      var b = rangeBox(); if (!b) return;
      for (var r = b.r0; r <= b.r1; r++) { if (NAV[r].t !== 'r') continue;
        for (var c = b.c0; c <= b.c1; c++) { var el = elAt(r, c); if (el) { el.classList.add('is-range'); if (r === b.r0) el.classList.add('rt'); if (r === b.r1) el.classList.add('rb'); if (c === b.c0) el.classList.add('rl'); if (c === b.c1) el.classList.add('rr'); } } }
    }
    function copyRange() {
      var b = rangeBox(), a = activeRC(), lines = [];
      if (!b && a && NAV[a.r].t === 'r' && a.c >= 3) b = { r0: a.r, r1: a.r, c0: a.c, c1: a.c };
      if (!b) return;
      for (var r = b.r0; r <= b.r1; r++) { if (NAV[r].t !== 'r') continue; var cells = [];
        for (var c = b.c0; c <= b.c1; c++) { var col = VC[c]; if (col && !col.sys && !st.ccol[col.key]) cells.push(text(NAV[r].row, col).replace(/[\t\n]/g, ' ')); }
        lines.push(cells.join('\t')); }
      var tsv = lines.join('\n'), n = lines.length * (b.c1 - b.c0 + 1);
      clip(tsv, function () { toast('Copied ' + (n === 1 ? '1 cell' : n + ' cells')); });
    }
    function clip(s, done) {
      function fallback() { var ta = document.createElement('textarea'); ta.value = s; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { } ta.remove(); done && done(); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(function () { done && done(); }, fallback); else fallback();
    }

    /* ---------- saving: optimistic, reverts with a toast; one undo stack ---------- */
    function pushUndo(what, fn) { st.undo.push({ what: what, fn: fn }); if (st.undo.length > 50) st.undo.shift(); }
    function doUndo() { var u = st.undo.pop(); if (!u) return; u.fn(); refresh(); say('Undid ' + u.what); toast('Undid ' + u.what); }
    function persist(change, revert) {
      var p = o.save ? Promise.resolve().then(function () { return o.save(change); }) : Promise.resolve();
      return p.then(null, function (err) { revert(); toast('Could not save: ' + ((err && err.message) || err) + ' The old value is back.', { warn: true }); refresh(); });
    }
    function setValue(row, key, v, quiet) {
      var old = row[key]; if (old === v || ((old == null || old === '') && (v == null || v === ''))) return;
      row[key] = v;
      var pk = row.id + '|' + key; st.pending[pk] = 1;
      var logged = quiet ? null : logChange(row, key, old, v);
      if (!quiet) pushUndo('edit to ' + K[key].label, function () { setValue(row, key, old, true); unlog(row, logged); });
      refresh();
      persist({ type: 'edit', row: row, key: key, value: v, old: old }, function () { if (row[key] === v) row[key] = old; st.undo = st.undo.slice(0, -1); unlog(row, logged); })
        .then(function () { delete st.pending[pk]; var n = gwrap.querySelectorAll('tr[data-id="' + row.id + '"] .is-saving'); [].forEach.call(n, function (x) { x.classList.remove('is-saving'); }); });
    }

    /* ---------- inline editor (text, long text, number, name) ---------- */
    var editing = null;
    function editInline(r, c, seed) {
      var it = NAV[r], col = VC[c], row = it && it.row, td = elAt(r, c); if (!row || !td) return;
      if (editing) commitInline();
      var num = col.type === 'number' || col.type === 'currency', multi = col.type === 'multiline', v = row[col.key];
      var wrap = document.createElement('div'); wrap.className = 'lg-dt-inw' + (num ? ' is-num' : '') + (multi ? ' is-multi' : '');
      var eid = id + '-err', aria = 'aria-label="' + esc(col.label) + '" aria-describedby="' + eid + '" autocomplete="off"';
      wrap.innerHTML = (multi ? '<textarea class="lg-dt-in" rows="4" ' + aria + '></textarea><span class="lg-dt-hint" aria-hidden="true">Enter saves · Shift+Enter adds a line</span>'
        : '<input class="lg-dt-in" ' + (num ? 'type="number" step="any" inputmode="decimal"' + (col.min != null ? ' min="' + col.min + '"' : '') + (col.max != null ? ' max="' + col.max + '"' : '') + ' ' : '') + aria + '>') +
        '<span class="lg-dt-err" id="' + eid + '" role="alert" hidden></span>';
      td.classList.add('is-editing'); td.appendChild(wrap);
      var inp = wrap.firstChild; inp.value = seed != null ? seed : v == null ? '' : String(v);
      editing = { td: td, wrap: wrap, inp: inp, row: row, col: col, key: navKey(it), c: c };
      inp.focus(); if (seed == null) inp.select(); else if (!num) inp.setSelectionRange(inp.value.length, inp.value.length);
      if (multi) { // the box is taller than the row: keep it clear of the frozen columns and inside the scroll area
        var sc = td.closest('.lg-dt-scroll'), fz = 0; [].forEach.call(td.parentNode.children, function (n) { if (n !== td && getComputedStyle(n).position === 'sticky') fz = Math.max(fz, n.getBoundingClientRect().right); });
        if (sc) { var wl = wrap.getBoundingClientRect().left; if (fz && wl < fz + 2) sc.scrollLeft -= fz + 2 - wl;
          var wr = wrap.getBoundingClientRect(), sr = sc.getBoundingClientRect(); if (wr.bottom > sr.bottom - 4 && td.getBoundingClientRect().bottom - sr.top > wr.height) wrap.classList.add('is-up'); }
      }
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !(multi && e.shiftKey)) { e.preventDefault(); if (commitInline()) { var a = activeRC(); a && go(a.r + 1, a.c); } }
        else if (e.key === 'Escape') { e.preventDefault(); cancelInline(); }
        else if (e.key === 'Tab') { e.preventDefault(); if (commitInline()) { var b = activeRC(); b && go(b.r, b.c + (e.shiftKey ? -1 : 1)); } }
        e.stopPropagation();
      });
      inp.addEventListener('input', function () { if (editing && editing.inp === inp && td.classList.contains('is-invalid')) { td.classList.remove('is-invalid'); wrap.querySelector('.lg-dt-err').hidden = true; inp.removeAttribute('aria-invalid'); } });
      inp.addEventListener('blur', function () { setTimeout(function () { if (editing && editing.inp === inp && document.activeElement !== inp) { if (!commitInline()) cancelInline(true); } }, 0); });
    }
    function invalid(msg) { var ed = editing, er = ed.wrap.querySelector('.lg-dt-err'); er.textContent = msg; er.hidden = false; ed.td.classList.add('is-invalid'); ed.inp.setAttribute('aria-invalid', 'true'); return false; }
    function closeInline() { var ed = editing; editing = null; ed.td.classList.remove('is-editing', 'is-invalid'); ed.wrap.remove(); }
    function cancelInline(blurred) { if (!editing) return; var msg = editing.td.classList.contains('is-invalid') ? editing.wrap.querySelector('.lg-dt-err').textContent : ''; closeInline(); if (blurred && msg) toast('Not saved. ' + msg); if (!blurred) focusActive(true); }
    function commitInline() {
      var ed = editing; if (!ed) return true;
      var col = ed.col, multi = col.type === 'multiline', raw = multi ? ed.inp.value.replace(/\s+$/, '').replace(/^\s*\n/, '') : ed.inp.value.trim(), v = raw;
      if (col.type === 'number' || col.type === 'currency') {
        if (ed.inp.validity && ed.inp.validity.badInput) return invalid('Enter a number, such as 1200.');
        if (raw === '') v = null;
        else {
          v = Number(raw.replace(/[$,\s]/g, '')); if (!isFinite(v)) return invalid('Enter a number, such as 1200.');
          if (col.min != null && v < col.min) return invalid(col.label + ' cannot be below ' + col.min + '.');
          if (col.max != null && v > col.max) return invalid(col.label + ' cannot be above ' + col.max + '.');
        }
      }
      if ((col.required || col.primary) && !raw) return invalid(col.label + ' cannot be empty.');
      closeInline(); setValue(ed.row, col.key, v === '' ? null : v);
      focusActive(true); return true;
    }

    /* ---------- one shared popover ---------- */
    var pop = null, popClosedAt = 0, popClosedBy = null;
    function place(el, a) {
      var rr = root.getBoundingClientRect();
      if (rr.width < 560) { el.classList.add('is-sheet'); el.style.left = '0px'; el.style.right = '0px'; el.style.top = 'auto'; el.style.bottom = '0px'; return; }
      // the room is the stage and the viewport together; below the cell, or above when it does not fit; 8px from every edge
      var x0 = Math.max(0, -rr.left) + 8, y0 = Math.max(0, -rr.top) + 8, x1 = Math.min(rr.width, window.innerWidth - rr.left) - 8, y1 = Math.min(rr.height, window.innerHeight - rr.top) - 8;
      el.style.maxHeight = Math.max(160, y1 - y0) + 'px'; // taller content scrolls; the footer stays pinned (data.css)
      var w = el.offsetWidth, h = el.offsetHeight, x = a.left - rr.left, y = a.bottom - rr.top + 6;
      if (y + h > y1 && a.top - rr.top - 6 - h >= y0) y = a.top - rr.top - 6 - h;
      el.style.left = clamp(x, x0, Math.max(x0, x1 - w)) + 'px'; el.style.top = clamp(y, y0, Math.max(y0, y1 - h)) + 'px';
    }
    function closePop(refocus) {
      if (!pop) return; var p = pop; if (p.onClose) p.onClose(); p.onClose = null; pop = null; popClosedAt = Date.now(); popClosedBy = p.btn;
      if (p.sub) p.sub.el.remove(); p.el.remove(); if (p.btn) p.btn.setAttribute('aria-expanded', 'false');
      if (refocus !== false) { if (p.ret && p.ret.isConnected) p.ret.focus({ preventScroll: true }); else focusActive(true); }
      if (LG.menuState) { if (p.sub) LG.menuState(p.sub.el, false); LG.menuState(p.el, false); }
    }
    function openPop(anchor, html, q) {
      q = q || {};
      if (pop) closePop(false);
      var el = document.createElement('div'); el.className = 'lg-dt-pop ' + (q.cls || ''); el.setAttribute('role', q.role || 'dialog');
      if (q.label) el.setAttribute('aria-label', q.label);
      el.innerHTML = html; layer.appendChild(el); if (LG.menuState) LG.menuState(el, true);
      pop = { el: el, ret: q.ret || (anchor && anchor.focus ? anchor : document.activeElement), onClose: q.onClose, btn: q.btn, place: function () { if (!el.classList.contains('is-sheet') && anchor && anchor.isConnected) place(el, q.rect || anchor.getBoundingClientRect()); } };
      if (q.btn) q.btn.setAttribute('aria-expanded', 'true');
      place(el, q.rect || anchor.getBoundingClientRect());
      if (q.init) q.init(el);
      if (pop && pop.el === el) pop.place(); // init filled the calendar or the list: place again at the real height
      var f = el.querySelector(q.focus || 'input,[role^="menuitem"]:not([aria-disabled="true"]),[role="option"],button,select'); if (f) f.focus({ preventScroll: true });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePop(); }
        else if (e.key === 'Tab') { // keep focus inside
          var fs = [].filter.call(el.querySelectorAll('input,button,select,textarea,[tabindex="0"]'), function (n) { return !n.disabled && !n.hidden && n.offsetParent; });
          if (!fs.length) return; var i = fs.indexOf(document.activeElement);
          if (q.role === 'menu') { e.preventDefault(); closePop(); return; }
          if (e.shiftKey && i <= 0) { e.preventDefault(); fs[fs.length - 1].focus(); } else if (!e.shiftKey && i === fs.length - 1) { e.preventDefault(); fs[0].focus(); }
        }
      });
      return el;
    }
    document.addEventListener('pointerdown', function (e) { if (pop && !pop.el.contains(e.target) && !(pop.sub && pop.sub.el.contains(e.target))) closePop(false); }, true);
    function reopened(btn) { return popClosedBy === btn && Date.now() - popClosedAt < 300; }

    /* menus */
    function mi(act, label, q) {
      q = q || {};
      return '<div role="' + (q.role || 'menuitem') + '" tabindex="-1" class="lg-dt-mi' + (q.danger ? ' is-danger' : '') + '" data-act="' + esc(act) + '"' +
        (q.checked != null && q.role ? ' aria-checked="' + !!q.checked + '"' : '') + (q.disabled ? ' aria-disabled="true"' : '') + '>' +
        '<span class="lg-dt-mii">' + (q.icon || '') + '</span><span class="lg-dt-mil">' + esc(label) + '</span>' + (q.meta ? '<span class="lg-dt-mim">' + q.meta + '</span>' : '') +
        (q.checked ? '<span class="lg-dt-mick">' + I.check + '</span>' : '') + '</div>';
    }
    function mh(label) { return '<div class="lg-dt-mh" role="presentation">' + esc(label) + '</div>'; }
    var SEP = '<div class="lg-dt-msep" role="separator"></div>';
    /* submenus: sm() registers the inner html; openMenu() picks the registry up */
    var subReg = {}, subN = 0;
    function sm(label, inner, q) {
      q = q || {}; var k = 's' + (++subN); subReg[k] = { html: inner, label: label };
      return '<div role="menuitem" tabindex="-1" class="lg-dt-mi has-sub" aria-haspopup="menu" aria-expanded="false" data-sub="' + k + '"' + (q.disabled ? ' aria-disabled="true"' : '') + '>' +
        '<span class="lg-dt-mii">' + (q.icon || '') + '</span><span class="lg-dt-mil">' + esc(label) + '</span>' + (q.meta ? '<span class="lg-dt-mim">' + q.meta + '</span>' : '') +
        '<span class="lg-dt-mich" aria-hidden="true">' + I.right + '</span></div>';
    }
    function menuKeys(el, e) { // arrows, Home/End, typeahead over one menu's own items
      var its = [].slice.call(el.querySelectorAll(':scope > [role^="menuitem"]:not([aria-disabled="true"])')), i = its.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); var n = its[(i + (e.key === 'ArrowDown' ? 1 : -1) + its.length) % its.length]; n && n.focus(); return true; }
      if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); (e.key === 'Home' ? its[0] : its[its.length - 1]).focus(); return true; }
      if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey) { var k = e.key.toLowerCase(); for (var j = 1; j <= its.length; j++) { var m = its[(i + j) % its.length]; if (m.textContent.trim().toLowerCase()[0] === k) { m.focus(); break; } } return true; }
      return false;
    }
    function openMenu(anchor, html, label, onAct, q) {
      q = q || {};
      var reg = subReg; subReg = {};
      var subT = 0, aimT = 0, last = null, main;
      function act(it, e) {
        if (!it || it.getAttribute('aria-disabled') === 'true' || it.tagName === 'INPUT') return;
        if (!onAct(it.getAttribute('data-act'), it, e)) closePop();
      }
      function closeSub(focusTrigger) {
        clearTimeout(subT); if (!pop || !pop.sub) return;
        var s = pop.sub; pop.sub = null; s.el.remove(); s.item.setAttribute('aria-expanded', 'false'); s.item.classList.remove('is-open'); if (LG.menuState) LG.menuState(s.el, false);
        if (focusTrigger) s.item.focus({ preventScroll: true });
      }
      function openSub(item, focusFirst) {
        if (!pop || !reg[item.getAttribute('data-sub')] || item.getAttribute('aria-disabled') === 'true') return;
        if (pop.sub && pop.sub.item === item) { if (focusFirst) { var f0 = pop.sub.el.querySelector('[role^="menuitem"]:not([aria-disabled="true"])'); f0 && f0.focus({ preventScroll: true }); } return; }
        closeSub(false);
        var R = reg[item.getAttribute('data-sub')], el = document.createElement('div'), rr = root.getBoundingClientRect(), sheet = rr.width < 560;
        el.className = 'lg-dt-pop is-menu is-submenu'; el.setAttribute('role', 'menu'); el.setAttribute('aria-label', R.label);
        el.innerHTML = (sheet ? '<div role="menuitem" tabindex="-1" class="lg-dt-mi is-back" data-back="1"><span class="lg-dt-mii">' + I.left + '</span><span class="lg-dt-mil">' + esc(R.label) + '</span></div>' + SEP : '') + R.html;
        layer.appendChild(el);
        pop.sub = { el: el, item: item }; item.setAttribute('aria-expanded', 'true'); item.classList.add('is-open'); if (LG.menuState) LG.menuState(el, true);
        if (sheet) { el.classList.add('is-sheet'); el.style.left = '0px'; el.style.right = '0px'; el.style.bottom = '0px'; el.style.top = 'auto'; }
        else { // beside the item, flipped left at the right edge, kept inside the stage
          var pr = main.getBoundingClientRect(), ir = item.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
          var x = pr.right - rr.left - 4; if (x + w > rr.width - 8) { x = pr.left - rr.left - w + 4; el.classList.add('is-flip'); }
          x = clamp(x, 8, Math.max(8, rr.width - w - 8));
          el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(clamp(ir.top - rr.top - 7, 8, Math.max(8, rr.height - h - 8))) + 'px';
        }
        el.addEventListener('click', function (e) { if (e.target.closest('[data-back]')) { closeSub(true); return; } act(e.target.closest('[data-act]'), e); });
        el.addEventListener('pointermove', function () { clearTimeout(subT); clearTimeout(aimT); });
        el.addEventListener('keydown', function (e) {
          e.stopPropagation();
          if (e.key === 'Escape' || e.key === 'ArrowLeft') { e.preventDefault(); closeSub(true); return; }
          if (e.key === 'Tab') { e.preventDefault(); closePop(); return; }
          if (e.key === 'Enter' || e.key === ' ') { var cur = document.activeElement; if (el.contains(cur)) { e.preventDefault(); if (cur.hasAttribute('data-back')) closeSub(true); else act(cur, e); } return; }
          menuKeys(el, e);
        });
        if (focusFirst || sheet) { var f = el.querySelector('[role^="menuitem"]:not([aria-disabled="true"]):not([data-back])'); f && f.focus({ preventScroll: true }); }
      }
      // pointer aim: moving toward an open submenu keeps it open (the "safe triangle")
      function inTri(p, a, b, c) {
        function sg(p1, p2, p3) { return (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y); }
        var d1 = sg(p, a, b), d2 = sg(p, b, c), d3 = sg(p, c, a);
        return !(((d1 < 0) || (d2 < 0) || (d3 < 0)) && ((d1 > 0) || (d2 > 0) || (d3 > 0)));
      }
      function aiming(pt) {
        if (!pop || !pop.sub || !last || Math.abs(pt.x - last.x) + Math.abs(pt.y - last.y) < 1) return false;
        var r = pop.sub.el.getBoundingClientRect(), left = pop.sub.el.classList.contains('is-flip'), ex = left ? r.right : r.left;
        return inTri(pt, last, { x: ex, y: r.top - 8 }, { x: ex, y: r.bottom + 8 });
      }
      function hover(item, pt) {
        clearTimeout(subT); clearTimeout(aimT);
        var cur = pop && pop.sub ? pop.sub.item : null;
        if (item && item === cur) return;
        if (cur && aiming(pt)) { aimT = setTimeout(function () { hover(item, pt); }, 160); return; } // still heading there: check again when the pointer rests
        subT = setTimeout(function () {
          if (!pop) return;
          if (item && item.classList.contains('has-sub')) openSub(item, false); else closeSub(false);
        }, 120);
      }
      return openPop(anchor, html, assign({ role: 'menu', label: label, cls: 'is-menu', onClose: function () { clearTimeout(subT); clearTimeout(aimT); if (pop && pop.sub) closeSub(false); }, init: function (el) {
        main = el;
        el.addEventListener('click', function (e) {
          var s = e.target.closest('.has-sub'); if (s) { clearTimeout(subT); if (pop && pop.sub && pop.sub.item === s) closeSub(false); else openSub(s, e.detail === 0); return; }
          act(e.target.closest('[data-act]'), e);
        });
        el.addEventListener('pointermove', function (e) {
          var pt = { x: e.clientX, y: e.clientY }, it = e.target.closest('[role^="menuitem"]');
          if (e.pointerType !== 'touch') hover(it, pt);
          last = pt;
        });
        el.addEventListener('pointerleave', function () { clearTimeout(aimT); });
        el.addEventListener('keydown', function (e) {
          var cur = document.activeElement;
          if (e.target.tagName === 'INPUT') { if (e.key === 'ArrowDown') { e.preventDefault(); var f = el.querySelector('[role^="menuitem"]:not([aria-disabled="true"])'); f && f.focus(); } return; }
          if (cur && cur.classList.contains('has-sub') && (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openSub(cur, true); return; }
          if (e.key === 'Enter' || e.key === ' ') { if (el.contains(cur) && cur.matches('[role^="menuitem"]')) { e.preventDefault(); cur.click(); } return; }
          if (menuKeys(el, e) && pop && pop.sub) closeSub(false);
        });
      } }, q));
    }

    /* listbox helper: aria-activedescendant on the input (or list) that has focus */
    var oid = 0;
    function listbox(list, focusEl, pick) {
      var act = -1, rest = -1; // rest: the highlight set by code or keys, which a pointer only borrows
      function items() { return [].slice.call(list.querySelectorAll('[role="option"]:not([hidden])')); }
      function set(i, ptr) { var its = items(); its.forEach(function (n) { n.classList.remove('is-kb'); }); if (!its.length) { act = rest = -1; focusEl.removeAttribute('aria-activedescendant'); return; }
        act = clamp(i, 0, its.length - 1); if (!ptr) rest = act; its[act].classList.add('is-kb'); focusEl.setAttribute('aria-activedescendant', its[act].id); if (!ptr) its[act].scrollIntoView({ block: 'nearest' }); }
      function back() { // the pointer left: the highlight returns to the saved value (or to where the keys left it)
        var its = items(), on = its.filter(function (n) { return n.getAttribute('aria-selected') === 'true'; })[0], i = on ? its.indexOf(on) : rest;
        if (i < 0) { its.forEach(function (n) { n.classList.remove('is-kb'); }); act = -1; focusEl.removeAttribute('aria-activedescendant'); return; }
        act = i; rest = i; its.forEach(function (n, k) { n.classList.toggle('is-kb', k === i); }); focusEl.setAttribute('aria-activedescendant', its[i].id);
      }
      focusEl.addEventListener('keydown', function (e) {
        if (/^Arrow|^Home$|^End$/.test(e.key)) list.classList.add('is-keys');
        if (e.key === 'ArrowDown') { e.preventDefault(); set(act + 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); set(act - 1); }
        else if (e.key === 'Enter') { var it = items()[act]; if (it) { e.preventDefault(); pick(it); } }
        else if (focusEl.tagName !== 'INPUT' && (e.key === 'Home' || e.key === 'End')) { e.preventDefault(); set(e.key === 'Home' ? 0 : 1e6); }
      });
      list.addEventListener('click', function (e) { var it = e.target.closest('[role="option"]'); if (it) pick(it); });
      list.addEventListener('pointermove', function (e) { list.classList.remove('is-keys'); var it = e.target.closest('[role="option"]'); if (it) { if (!it.classList.contains('is-kb')) set(items().indexOf(it), true); } else back(); });
      list.addEventListener('pointerleave', back);
      return { set: set, items: items, back: back };
    }
    function opt(label, inner, q) { return '<div role="option" id="' + id + '-o' + (++oid) + '" class="lg-dt-opt' + (q && q.cls ? ' ' + q.cls : '') + '" aria-selected="' + !!(q && q.on) + '" data-v="' + esc(q && q.v != null ? q.v : label) + '">' + inner + '</div>'; } // no check mark: the saved value is drawn as an outlined pill (data.css)

    /* choice and yes/no */
    function boolOps(col) { return col.options || [{ value: true, label: 'Yes', color: '#00c875' }, { value: false, label: 'No', color: '#c4c4c4' }]; }
    function editChoice(row, col, td) {
      var bool = col.type === 'bool', ops = bool ? boolOps(col) : col.options || [];
      var cur = row[col.key], canEdit = o.editOptions !== false && col.editOptions !== false;
      var html = (ops.length > 8 ? '<label class="lg-dt-psearch">' + I.search + '<input type="search" placeholder="Search" aria-label="Search options"></label>' : '') +
        '<div class="lg-dt-olist" role="listbox" tabindex="0" aria-label="' + esc(col.label) + '">' +
        ops.map(function (op, i) { var lab = bool ? op.label || (op.value ? 'Yes' : 'No') : op.value; return opt(lab, pillHTML(lab, op.color || (bool ? (op.value ? '#00c875' : '#c4c4c4') : PALETTE[i % 12])), { on: cur === op.value, v: i }); }).join('') +
        '<p class="lg-dt-none" hidden>No options match</p></div>' +
        '<div class="lg-dt-pfoot">' + (!bool && cur != null && cur !== '' && !col.required ? '<button type="button" class="lg-dt-btn is-quiet" data-x="clear">Clear</button>' : '') + '<span class="lg-dt-sp"></span>' +
        (canEdit ? '<button type="button" class="lg-dt-link-btn" data-x="names">Edit names and colours</button>' : '') + '</div>';
      openPop(td, html, { label: col.label, cls: 'is-choice', ret: td, focus: ops.length > 8 ? 'input' : '.lg-dt-olist', init: function (el) {
        var inp = el.querySelector('input'), list = el.querySelector('[role="listbox"]');
        var lb = listbox(list, inp || list, function (it) { var op = ops[+it.getAttribute('data-v')]; closePop(); if (op.value !== cur) setValue(row, col.key, op.value); });
        if (inp) inp.addEventListener('input', function () { var q = inp.value.toLowerCase(), any = false;
          [].forEach.call(list.querySelectorAll('[role="option"]'), function (n) { var h = n.textContent.toLowerCase().indexOf(q) < 0; n.hidden = h; if (!h) any = true; });
          list.querySelector('.lg-dt-none').hidden = any; lb.set(0); });
        var on = [].indexOf.call(list.querySelectorAll('[role="option"]'), list.querySelector('[aria-selected="true"]'));
        lb.set(on < 0 ? 0 : on);
        el.addEventListener('click', function (e) {
          if (e.target.closest('[data-x="clear"]')) { closePop(); setValue(row, col.key, null); }
          else if (e.target.closest('[data-x="names"]')) { closePop(false); setTimeout(function () { optionsDialog(col, td); }); }
        });
      } });
    }
    /* "Edit names and colours": rename values (rows follow) and pick each pill's colour */
    function optionsDialog(col, ret) {
      var bool = col.type === 'bool', src = bool ? boolOps(col) : col.options || [];
      var ops = src.map(function (op, i) { return { value: op.value, label: bool ? op.label || (op.value ? 'Yes' : 'No') : op.value, color: op.color || (bool ? (op.value ? '#00c875' : '#c4c4c4') : PALETTE[i % 12]) }; });
      function sw(i) { return '<div class="lg-dt-sw is-dlg" role="radiogroup" aria-label="Colour for ' + esc(ops[i].label) + '" data-swg="' + i + '" hidden>' + PALETTE.map(function (c, k) { return '<button type="button" role="radio" class="lg-dt-swi" data-i="' + i + '" data-c="' + c + '" aria-checked="' + (c.toLowerCase() === String(ops[i].color).toLowerCase()) + '" aria-label="' + SWN[k] + '" title="' + SWN[k] + '" style="--sw:' + c + '"></button>'; }).join('') + '</div>'; }
      var body = '<p class="lg-dt-note">' + (bool ? 'Change what the two values are called and their colours.' : 'A new name changes the value on every ' + esc(noun[0]) + ' that uses it.') + '</p><div class="lg-dt-oplist">' +
        ops.map(function (op, i) { return '<div class="lg-dt-oprow"><button type="button" class="lg-dt-opsw" data-sw="' + i + '" aria-expanded="false" aria-label="Colour for ' + esc(op.label) + '" style="--sw:' + op.color + '"></button><input class="lg-dt-in" data-n="' + i + '" value="' + esc(op.label) + '" aria-label="Name ' + (i + 1) + '"></div>' + sw(i); }).join('') +
        '</div><p class="lg-dt-err is-static" role="alert" hidden></p>';
      dialog('Names and colours: ' + col.label, body, [{ label: 'Cancel', act: 'cancel', quiet: true }, { label: 'Save', act: 'ok', primary: true }], function (a, el) {
        var names = [].map.call(el.querySelectorAll('input[data-n]'), function (n) { return n.value.trim(); }), er = el.querySelector('.lg-dt-err');
        function bad(m) { er.textContent = m; er.hidden = false; return false; }
        var empty = names.indexOf('');
        if (empty >= 0) { el.querySelectorAll('input[data-n]')[empty].setAttribute('aria-invalid', 'true'); el.querySelectorAll('input[data-n]')[empty].focus(); return bad('A name is empty: every value needs one.'); }
        if (names.some(function (n, i) { return names.indexOf(n) !== i; })) return bad('Two values have the same name: every name must be different.');
        var before = JSON.parse(JSON.stringify(src)), map = {}, changed = [];
        var next = ops.map(function (op, i) { if (bool) return { value: op.value, label: names[i], color: op.color }; if (names[i] !== op.value) map[op.value] = names[i]; return { value: names[i], color: op.color }; });
        function apply(list, m) {
          col.options = list;
          if (m) { rows.forEach(function (r) { if (Object.prototype.hasOwnProperty.call(m, r[col.key])) { changed.push(r); r[col.key] = m[r[col.key]]; } });
            st.filters.forEach(function (f) { if (f.key === col.key && f.values) f.values = f.values.map(function (v) { return Object.prototype.hasOwnProperty.call(m, v) ? m[v] : v; }); }); }
          refresh();
        }
        var inv = {}; Object.keys(map).forEach(function (k) { inv[map[k]] = k; });
        apply(next, map);
        pushUndo('names and colours of ' + col.label, function () { apply(before, inv); });
        persist({ type: 'options', key: col.key, options: next, old: before, renamed: map }, function () { apply(before, inv); st.undo = st.undo.slice(0, -1); });
        say('Saved the names and colours of ' + col.label);
      }, { cls: 'is-opts', ret: ret, init: function (el) {
        el.addEventListener('click', function (e) {
          var b = e.target.closest('[data-sw]'), s = e.target.closest('.lg-dt-swi');
          if (b) { var g = el.querySelector('[data-swg="' + b.getAttribute('data-sw') + '"]'), open = g.hidden; [].forEach.call(el.querySelectorAll('[data-swg]'), function (n) { n.hidden = true; }); [].forEach.call(el.querySelectorAll('[data-sw]'), function (n) { n.setAttribute('aria-expanded', 'false'); });
            g.hidden = !open; b.setAttribute('aria-expanded', String(open)); if (open) (g.querySelector('[aria-checked="true"]') || g.firstChild).focus(); }
          if (s) { var i = +s.getAttribute('data-i'), c = s.getAttribute('data-c'); ops[i].color = c; [].forEach.call(s.parentNode.children, function (n) { n.setAttribute('aria-checked', String(n === s)); });
            var ob = el.querySelector('[data-sw="' + i + '"]'); ob.style.setProperty('--sw', c); s.parentNode.hidden = true; ob.setAttribute('aria-expanded', 'false'); ob.focus(); }
        });
        el.addEventListener('input', function (e) { if (e.target.hasAttribute('data-n')) { e.target.removeAttribute('aria-invalid'); el.querySelector('.lg-dt-err').hidden = true; } });
        el.addEventListener('keydown', function (e) { var s = e.target.closest('.lg-dt-swi'); if (!s) return; var st2 = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!st2) return; e.preventDefault(); var all = [].slice.call(s.parentNode.children), n = all[(all.indexOf(s) + st2 + all.length) % all.length]; n.focus(); });
      } });
    }

    /* date and date-time: typed entry, month grid, first day of the week, time with AM / PM, time zone */
    function editDate(row, col, td) {
      var dt = col.type === 'datetime', cur = row[col.key], zone = zoneOf(col), ws = (o.weekStart || 0) % 7, pick = null; // pick: a zone the typed time is in, when changed
      var w0 = dt ? wallOf(cur, zone) : (pd(cur) ? wallOf(String(cur).slice(0, 10)) : null), today = wallOf(TODAY);
      var sel = w0 ? { y: w0.y, m: w0.m, d: w0.d } : null, h = w0 && dt ? w0.h : 9, mi = w0 && dt ? w0.mi : 0;
      var y = (sel || today).y, m = (sel || today).m - 1;
      var DOW = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'], DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      function selISO() { return sel ? wallISO({ y: sel.y, m: sel.m, d: sel.d }) : null; }
      function grid() {
        var first = new Date(Date.UTC(y, m, 1)), start = -((first.getUTCDay() - ws + 7) % 7), on = selISO();
        var hh = '<thead><tr>' + DOW.map(function (d, i) { var k = (i + ws) % 7; return '<th scope="col" abbr="' + DOWL[k] + '">' + DOW[k] + '</th>'; }).join('') + '</tr></thead><tbody>';
        for (var wk = 0; wk < 6; wk++) { hh += '<tr>'; for (var d = 0; d < 7; d++) { var t = new Date(Date.UTC(y, m, 1 + start + wk * 7 + d)), s = isoOf(t), out = t.getUTCMonth() !== m;
          hh += '<td><button type="button" class="lg-dt-day' + (out ? ' is-out' : '') + (s === TODAY ? ' is-today' : '') + (s === on ? ' is-on' : '') + '" data-d="' + s + '" tabindex="-1" aria-label="' + DOWL[t.getUTCDay()] + ', ' + fmtLong(s) + '"' + (s === on ? ' aria-pressed="true"' : '') + '>' + t.getUTCDate() + '</button></td>'; } hh += '</tr>'; }
        return hh + '</tbody>';
      }
      function typedText() { return sel ? sel.m + '/' + sel.d + '/' + sel.y + (dt ? ' ' + hm12(h, mi) : '') : ''; }
      var html = '<label class="lg-dt-fl">Type a date<input class="lg-dt-in" data-x="typed" autocomplete="off" placeholder="m/d/yyyy' + (dt ? ' h:mm am' : '') + '" value="' + esc(typedText()) + '" aria-describedby="' + id + '-derr"></label>' +
        '<div class="lg-dt-calnav"><button type="button" class="lg-dt-ib" data-x="prev" aria-label="Previous month" title="Previous month">' + I.left + '</button>' +
        '<select aria-label="Month" data-x="m">' + MONL.map(function (n, i) { return '<option value="' + i + '">' + n + '</option>'; }).join('') + '</select>' +
        '<select aria-label="Year" data-x="y"></select><button type="button" class="lg-dt-ib" data-x="next" aria-label="Next month" title="Next month">' + I.right + '</button></div>' +
        '<table class="lg-dt-cal" role="grid" aria-label="' + esc(col.label) + '"></table>' +
        (dt ? '<div class="lg-dt-time" role="group" aria-label="Time"><span class="lg-dt-tlab" aria-hidden="true">Time</span><input class="lg-dt-in lg-dt-tin" data-x="h" inputmode="numeric" maxlength="2" aria-label="Hour"><b aria-hidden="true">:</b>' +
          '<input class="lg-dt-in lg-dt-tin" data-x="mi" inputmode="numeric" maxlength="2" aria-label="Minutes"><span class="lg-dt-seg" role="group" aria-label="AM or PM"><button type="button" data-x="am">AM</button><button type="button" data-x="pm">PM</button></span></div>' +
          '<div class="lg-dt-zone">' + I.globe + '<span class="lg-dt-zn">' + esc(zoneName(zone)) + '</span><button type="button" class="lg-dt-link-btn" data-x="zone">Change</button></div>' : '') +
        '<p class="lg-dt-err is-static" id="' + id + '-derr" role="alert" hidden></p>' +
        '<div class="lg-dt-pfoot"><button type="button" class="lg-dt-btn is-quiet" data-x="today">Today</button>' + (col.required ? '' : '<button type="button" class="lg-dt-btn is-quiet" data-x="clear">Clear</button>') + '<span class="lg-dt-sp"></span>' +
        (dt ? '<button type="button" class="lg-dt-btn is-primary" data-x="save">Save</button>' : '') + '</div>';
      openPop(td, html, { label: col.label, cls: 'is-date' + (dt ? ' is-dt' : ''), ret: td, init: function (el) {
        var q = function (s) { return el.querySelector(s); };
        var tb = q('.lg-dt-cal'), ms = q('[data-x="m"]'), ys = q('[data-x="y"]'), inp = q('[data-x="typed"]'), er = q('.lg-dt-err'), hIn = q('[data-x="h"]'), mIn = q('[data-x="mi"]');
        function err(msg) { er.textContent = msg || ''; er.hidden = !msg; if (msg) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid'); }
        function drawTime() { if (!dt) return; hIn.value = String(h % 12 || 12); mIn.value = p2(mi); [].forEach.call(el.querySelectorAll('.lg-dt-seg button'), function (b) { b.setAttribute('aria-pressed', String((b.getAttribute('data-x') === 'pm') === (h >= 12))); }); }
        function draw(focusD) {
          var yy = ''; for (var k = y - 12; k <= y + 12; k++) yy += '<option value="' + k + '">' + k + '</option>';
          ys.innerHTML = yy; tb.innerHTML = grid(); ms.value = m; ys.value = y;
          var f = focusD && tb.querySelector('[data-d="' + focusD + '"]') || tb.querySelector('.is-on:not(.is-out)') || tb.querySelector('.is-today:not(.is-out)') || tb.querySelector('.lg-dt-day:not(.is-out)'); f.tabIndex = 0; if (focusD) f.focus();
          if (document.activeElement !== inp) inp.value = typedText();
          drawTime();
        }
        function out(v) { // the value to store: the column's own zone, whatever zone the time was typed in; undefined when it is the saved value
          if (!dt) return w0 && w0.y === v.y && w0.m === v.m && w0.d === v.d ? undefined : wallISO(v);
          var w = moveZone({ y: v.y, m: v.m, d: v.d, h: v.h, mi: v.mi }, pick || zone, zone);
          if (w0 && w0.y === w.y && w0.m === w.m && w0.d === w.d && w0.h === w.h && w0.mi === w.mi) return undefined;
          // an instant stays an instant (Z), a wall-clock value stays wall-clock
          if (/(Z|[+-]\d{2}:?\d{2})$/.test(String(cur || ''))) { try { return new Date(wallToUTC(w, zone)).toISOString().replace(/\.000Z$/, 'Z'); } catch (e) { } }
          return wallISO(w, true);
        }
        function save(v) {
          if (!v && col.required) { err(col.label + ' cannot be empty.'); return; }
          closePop(); var nv = v ? out(v) : null; if (nv !== undefined && nv !== (cur == null ? null : cur)) setValue(row, col.key, nv);
        }
        function readTime() {
          if (!dt) return true;
          var hs = hIn.value.trim(), ns = mIn.value.trim(), hv = +hs, nv = +(ns || 0), pm = h >= 12;
          if (!/^\d{1,2}$/.test(hs) || hv < 1 || hv > 12 || !/^\d{0,2}$/.test(ns) || nv > 59) { err('Enter a time such as 2:30.'); return false; }
          h = hv % 12 + (pm ? 12 : 0); mi = nv; return true;
        }
        function commit() { err(''); if (inp.value.trim() && inp.value.trim() !== typedText() && !typed(false)) return; if (!readTime()) return; if (!sel) { err('Pick a day first, or use Clear to empty the date.'); return; } save({ y: sel.y, m: sel.m, d: sel.d, h: h, mi: mi }); }
        function typed(andSave) {
          var t = inp.value.trim(); err('');
          if (!t) { if (andSave) save(null); return true; }
          var w = parseWall(t, { h: h, mi: mi }, TODAY);
          if (!w) { err('That date was not understood. Try 3/14/2027' + (dt ? ' 2:30 pm.' : '.')); return false; }
          if (!dt && w.timed) { err(col.label + ' holds a date only. Remove the time, such as 3/14/2027.'); return false; }
          sel = { y: w.y, m: w.m, d: w.d }; y = w.y; m = w.m - 1; if (dt) { h = w.h; mi = w.mi; }
          if (andSave) save(w); else draw();
          return true;
        }
        draw();
        el.addEventListener('click', function (e) {
          var d = e.target.closest('[data-d]'), x = e.target.closest('[data-x]');
          if (d) { var w = wallOf(d.getAttribute('data-d')); sel = { y: w.y, m: w.m, d: w.d }; err(''); if (!dt) return save(w); y = w.y; m = w.m - 1; draw(d.getAttribute('data-d')); return; }
          if (!x) return; var k = x.getAttribute('data-x');
          if (k === 'prev' || k === 'next') { m += k === 'prev' ? -1 : 1; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(); }
          else if (k === 'today') { sel = { y: today.y, m: today.m, d: today.d }; err(''); if (!dt) return save(today); y = today.y; m = today.m - 1; draw(TODAY); }
          else if (k === 'clear') save(null);
          else if (k === 'save') commit();
          else if (k === 'am' || k === 'pm') { if (!readTime()) return; h = h % 12 + (k === 'pm' ? 12 : 0); err(''); drawTime(); if (sel) inp.value = typedText(); }
          else if (k === 'zone') {
            var box = q('.lg-dt-zone'), zs = o.zones ? o.zones.map(function (z) { return [z.id, z.name]; }) : ZONES;
            box.innerHTML = I.globe + '<select aria-label="Time zone" data-x="zs"><option value="">' + esc(zone ? 'Column time zone: ' + zoneName(zone) : 'My time zone') + '</option>' +
              zs.filter(function (z) { return z[0] !== zone; }).map(function (z) { return '<option value="' + esc(z[0]) + '">' + esc(z[1]) + '</option>'; }).join('') + '</select>';
            var s = box.querySelector('select'); s.addEventListener('change', function () {
              // the time on screen is the same moment shown in the new zone, so Save without typing keeps the value
              var prev = pick; pick = s.value || null;
              if (sel && readTime()) { var mv = moveZone({ y: sel.y, m: sel.m, d: sel.d, h: h, mi: mi }, prev || zone, pick || zone); sel = { y: mv.y, m: mv.m, d: mv.d }; h = mv.h; mi = mv.mi; y = mv.y; m = mv.m - 1; inp.value = typedText(); draw(); }
              say(s.value ? 'Times typed here are in ' + zoneName(s.value) : 'Times typed here are in ' + zoneName(zone)); }); s.focus();
          }
        });
        ms.addEventListener('change', function () { m = +ms.value; draw(); }); ys.addEventListener('change', function () { y = +ys.value; draw(); });
        tb.addEventListener('keydown', function (e) {
          var d = e.target.getAttribute('data-d'); if (!d) return;
          var step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
          if (step) { e.preventDefault(); var nd = pd(addDays(d, step)); y = nd.getUTCFullYear(); m = nd.getUTCMonth(); draw(isoOf(nd)); }
          else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); var pq = pd(d); pq.setUTCMonth(pq.getUTCMonth() + (e.key === 'PageUp' ? -1 : 1)); y = pq.getUTCFullYear(); m = pq.getUTCMonth(); draw(isoOf(pq)); }
        });
        inp.addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; e.preventDefault(); if (!inp.value.trim()) return save(null); if (dt) { if (typed(false) && sel) commit(); } else typed(true); });
        inp.addEventListener('input', function () { err(''); var w = parseWall(inp.value, null, TODAY); if (w) { y = w.y; m = w.m - 1; draw(); var b = tb.querySelector('[data-d="' + wallISO(w) + '"]'); b && b.classList.add('is-kb'); } });
        var pdown = 0; el.addEventListener('pointerdown', function () { pdown = Date.now(); }, true); // a click on a day or Save reads the typed text itself
        inp.addEventListener('blur', function () { if (Date.now() - pdown > 400 && pop && pop.el === el && inp.value.trim() && inp.value.trim() !== typedText()) typed(false); });
        [hIn, mIn].forEach(function (x) { if (!x) return;
          x.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
          x.addEventListener('focus', function () { x.select(); });
          x.addEventListener('blur', function () { if (pop && pop.el === el && readTime()) { err(''); drawTime(); if (sel) inp.value = typedText(); } });
        });
      } });
    }

    /* people: You, Suggested (recent picks), People (used in this column first), Teams; search names, roles, email, teams */
    function editPeople(row, col, td) {
      var cur = row[col.key], teamsOK = !!col.teams, showDis = false;
      var pool = people.filter(function (p) { return teamsOK || p.type !== 'team'; });
      var html = '<label class="lg-dt-psearch">' + I.search + '<input type="search" placeholder="' + (teamsOK ? 'Search names, roles or teams' : 'Search names or roles') + '" aria-label="Search people" autocomplete="off"></label>' +
        '<div class="lg-dt-olist is-pick" role="listbox" aria-label="' + esc(col.label) + '"></div>' +
        '<div class="lg-dt-pfoot"><label class="lg-dt-pswitch"><input type="checkbox" role="switch" data-x="dis"><span>Show disabled users</span></label><span class="lg-dt-sp"></span>' +
        (cur && !col.required && !col.owner ? '<button type="button" class="lg-dt-btn is-quiet" data-x="clear">Clear</button>' : '') + '</div>';
      openPop(td, html, { label: col.label, cls: 'is-pick is-people', ret: td, init: function (el) {
        var inp = el.querySelector('input[type="search"]'), list = el.querySelector('[role="listbox"]');
        function ok(p) { return showDis || !p.disabled || p.name === cur; }
        function item(p, note) {
          var team = p.type === 'team', l2 = note || (team ? 'Team' + (p.sub ? ' · ' + p.sub : '') : [p.role, p.email].filter(Boolean).join(' · '));
          return opt(p.name, avatar(p.name, 'lg') + '<span class="lg-dt-two"><b>' + esc(p.name) + '</b>' + (l2 ? '<small>' + esc(l2) + '</small>' : '') + '</span>' +
            (p.name === me ? '<span class="lg-dt-tag is-you">You</span>' : '') + (p.disabled ? '<span class="lg-dt-tag">Disabled</span>' : ''), { on: p.name === cur });
        }
        function sec(t, list2) { return list2.length ? '<div class="lg-dt-mh" role="presentation">' + t + '</div>' + list2.join('') : ''; }
        function draw() {
          var q = inp.value.trim().toLowerCase(), h = '', seen = {};
          var users = pool.filter(function (p) { return p.type !== 'team' && ok(p); }), teams = pool.filter(function (p) { return p.type === 'team'; });
          if (!q) {
            var you = users.filter(function (p) { return p.name === me; }); you.forEach(function (p) { seen[p.name] = 1; });
            var rec = (recents.__people || []).map(function (n) { return personBy[n]; }).filter(function (p) { return p && ok(p) && !seen[p.name] && (teamsOK || p.type !== 'team'); }); rec.forEach(function (p) { seen[p.name] = 1; });
            var cnt = {}; rows.forEach(function (r) { var v = r[col.key]; if (v && personBy[v] && personBy[v].type !== 'team') cnt[v] = (cnt[v] || 0) + 1; });
            var used = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || a.localeCompare(b); }).map(function (n) { return personBy[n]; }).filter(function (p) { return ok(p) && !seen[p.name]; }).slice(0, 8);
            used.forEach(function (p) { seen[p.name] = 1; });
            var rest = users.filter(function (p) { return !seen[p.name]; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
            h = sec('You', you.map(function (p) { return item(p); })) + sec('Suggested', rec.map(function (p) { return item(p); })) + sec('People', used.concat(rest).slice(0, 40).map(function (p) { return item(p); })) + sec('Teams', teams.map(function (p) { return item(p); }));
          } else {
            var hits = [];
            users.forEach(function (p) {
              var has = function (v) { return String(v || '').toLowerCase().indexOf(q) >= 0; };
              if (has(p.name) || has(p.email)) hits.push(item(p)); else if (has(p.team)) hits.push(item(p, 'Team: ' + p.team)); else if (has(p.role)) hits.push(item(p, 'Role: ' + p.role));
            });
            h = sec('People', hits.slice(0, 40)) + sec('Teams', teams.filter(function (p) { return p.name.toLowerCase().indexOf(q) >= 0; }).map(function (p) { return item(p); }));
            if (!h) h = '<p class="lg-dt-none">Nothing matches “' + esc(inp.value.trim()) + '”.</p>';
          }
          if (!h) h = '<p class="lg-dt-none">Nothing to show yet.</p>';
          list.innerHTML = h; var on = lb.items().map(function (n) { return n.getAttribute('aria-selected'); }).indexOf('true'); lb.set(q || on < 0 ? 0 : on);
          if (pop && pop.el === el) pop.place();
        }
        var lb = listbox(list, inp, function (it) { var n = it.getAttribute('data-v'); recents.__people = [n].concat((recents.__people || []).filter(function (x) { return x !== n; })).slice(0, 6); closePop(); if (n !== cur) setValue(row, col.key, n); });
        inp.addEventListener('input', draw); draw();
        el.addEventListener('change', function (e) { if (e.target.getAttribute('data-x') === 'dis') { showDis = e.target.checked; draw(); } });
        el.addEventListener('click', function (e) { if (e.target.closest('[data-x="clear"]')) { closePop(); setValue(row, col.key, null); } });
      } });
    }

    /* lookups: one or more tables (tabs), Recent then Results, "+ New" quick-create, Clear; a table can be a list or a search function */
    var lkExtra = {};
    function lkTable(k, col) {
      var t = lookups[k]; if (t == null) return null;
      if (Array.isArray(t) || typeof t === 'function') t = { items: t };
      var label = t.label || (K[k] && K[k].label) || (col && [].concat(col.lookup || []).length < 2 ? col.label : k);
      return { key: k, label: label, one: t.one || label.toLowerCase().replace(/ies$/, 'y').replace(/s$/, ''), items: t.items || [] };
    }
    function lkNorm(x) { return typeof x === 'string' ? { name: x } : x; }
    function editLookup(row, col, td) {
      var cur = row[col.key], tables = [].concat(col.lookup || col.key).map(function (k) { return lkTable(k, col); }).filter(Boolean);
      var tab = tables.filter(function (t) { return Array.isArray(t.items) && t.items.concat(lkExtra[t.key] || []).some(function (x) { return lkNorm(x).name === cur; }); })[0] || tables[0];
      var html = (tables.length > 1 ? '<div class="lg-dt-seg lg-dt-ltabs" role="tablist" aria-label="Tables">' + tables.map(function (t) { return '<button type="button" role="tab" data-t="' + esc(t.key) + '" aria-selected="' + (t === tab) + '" tabindex="' + (t === tab ? 0 : -1) + '">' + esc(t.label) + '</button>'; }).join('') + '</div>' : '') +
        '<label class="lg-dt-psearch">' + I.search + '<input type="search" placeholder="Search" aria-label="Search ' + esc(tab ? tab.label : col.label) + '" autocomplete="off"></label>' +
        '<div class="lg-dt-olist is-pick" role="listbox" aria-label="' + esc(col.label) + '" aria-busy="false"></div>' +
        '<div class="lg-dt-pfoot">' + (tab ? '<button type="button" class="lg-dt-btn is-quiet" data-x="new">' + I.plus + '<span>New ' + esc(tab.one) + '</span></button>' : '') + '<span class="lg-dt-sp"></span>' +
        (cur && !col.required ? '<button type="button" class="lg-dt-btn is-quiet" data-x="clear">Clear</button>' : '') + '</div>';
      openPop(td, html, { label: col.label, cls: 'is-pick is-lookup', ret: td, init: function (el) {
        var inp = el.querySelector('input[type="search"]'), list = el.querySelector('[role="listbox"]'), seq = 0, timer = 0, byName = {};
        function none(t) { list.innerHTML = '<p class="lg-dt-none">' + esc(t) + '</p>'; lb.set(0); pop && pop.el === el && pop.place(); }
        function item(p) { byName[p.name] = p; return opt(p.name, '<span class="lg-dt-two"><b>' + esc(p.name) + '</b>' + (p.sub ? '<small>' + esc(p.sub) + '</small>' : '') + '</span>' + (p.badge ? '<span class="lg-dt-tag">' + esc(p.badge) + '</span>' : ''), { on: p.name === cur }); }
        function render(found, term) {
          var h = '', seen = {}, t = tab;
          if (!term) {
            var rec = (recents['lk:' + t.key] || []).map(function (n) { return found.filter(function (x) { return x.name === n; })[0] || { name: n }; });
            rec.forEach(function (p) { seen[p.name] = 1; });
            if (rec.length) h += '<div class="lg-dt-mh" role="presentation">Recent</div>' + rec.map(item).join('');
          }
          var res = found.filter(function (p) { return !seen[p.name]; });
          if (res.length) h += '<div class="lg-dt-mh" role="presentation">Results</div>' + res.slice(0, 40).map(item).join('');
          if (!h) return none(term ? 'Nothing matches “' + term + '”.' : 'Nothing to show yet.');
          list.innerHTML = h; var on = lb.items().map(function (n) { return n.getAttribute('aria-selected'); }).indexOf('true'); lb.set(term || on < 0 ? 0 : on); pop && pop.el === el && pop.place();
        }
        function run() {
          var me2 = ++seq, term = inp.value.trim(), t = tab; byName = {};
          if (!t) return none('This column has no table to choose from.');
          var extra = (lkExtra[t.key] || []).map(lkNorm), lq = term.toLowerCase();
          function filt(xs) { return xs.map(lkNorm).filter(function (p) { return !lq || (p.name + ' ' + (p.sub || '')).toLowerCase().indexOf(lq) >= 0; }); }
          if (typeof t.items !== 'function') { list.setAttribute('aria-busy', 'false'); return render(filt(extra.concat(t.items)), term); }
          list.setAttribute('aria-busy', 'true'); none('Searching…');
          Promise.resolve().then(function () { return t.items(term); }).then(function (xs) {
            if (me2 !== seq || !pop || pop.el !== el) return; list.setAttribute('aria-busy', 'false'); render(filt(extra).concat((xs || []).map(lkNorm)), term);
          }, function (e) { if (me2 !== seq || !pop || pop.el !== el) return; list.setAttribute('aria-busy', 'false'); none('The search did not work: ' + ((e && e.message) || e)); });
        }
        var lb = listbox(list, inp, function (it) { var n = it.getAttribute('data-v'); choose(n); });
        function choose(n) { var rk = 'lk:' + tab.key; recents[rk] = [n].concat((recents[rk] || []).filter(function (x) { return x !== n; })).slice(0, 4); closePop(); if (n !== cur) setValue(row, col.key, n); }
        function setTab(b) {
          tab = tables.filter(function (t) { return t.key === b.getAttribute('data-t'); })[0];
          [].forEach.call(el.querySelectorAll('[role="tab"]'), function (n) { n.setAttribute('aria-selected', String(n === b)); n.tabIndex = n === b ? 0 : -1; });
          inp.setAttribute('aria-label', 'Search ' + tab.label); var nb = el.querySelector('[data-x="new"] span'); if (nb) nb.textContent = 'New ' + tab.one;
          run();
        }
        inp.addEventListener('input', function () { clearTimeout(timer); if (tab && typeof tab.items === 'function') timer = setTimeout(run, 220); else run(); });
        run();
        el.addEventListener('keydown', function (e) { var b = e.target.closest('[role="tab"]'); if (!b || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return; e.preventDefault(); var all = [].slice.call(el.querySelectorAll('[role="tab"]')), n = all[(all.indexOf(b) + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length]; n.focus(); setTab(n); });
        el.addEventListener('click', function (e) {
          var b = e.target.closest('[role="tab"]'), x = e.target.closest('[data-x]');
          if (b) { setTab(b); inp.focus(); return; }
          if (!x) return;
          if (x.getAttribute('data-x') === 'clear') { closePop(); setValue(row, col.key, null); }
          if (x.getAttribute('data-x') === 'new') { var t = tab, typed = inp.value.trim(); closePop(false); setTimeout(function () { quickCreate(t, typed, function (n) {
            var rk = 'lk:' + t.key, was = recents[rk], before = row[col.key], n0 = st.undo.length; recents[rk] = [n].concat((recents[rk] || []).filter(function (z) { return z !== n; })).slice(0, 4); setValue(row, col.key, n);
            var mine = st.undo.length > n0 ? st.undo[st.undo.length - 1] : null;
            return function () { recents[rk] = was; if (row[col.key] !== n) return; if (mine && st.undo[st.undo.length - 1] === mine) { st.undo.pop(); mine.fn(); } else setValue(row, col.key, before, true); };
          }, td); }); }
        });
      } });
    }
    function quickCreate(t, typed, done, ret) {
      dialog('New ' + t.one, '<label class="lg-dt-fl">Name<input class="lg-dt-in" data-q="name" value="' + esc(typed) + '" autocomplete="off"></label><label class="lg-dt-fl">Detail (optional)<input class="lg-dt-in" data-q="sub" autocomplete="off" placeholder="A second line, such as a city"></label><p class="lg-dt-err is-static" role="alert" hidden></p>',
        [{ label: 'Cancel', act: 'cancel', quiet: true }, { label: 'Save', act: 'ok', primary: true }], function (a, el) {
          var n = el.querySelector('[data-q="name"]'), sub = el.querySelector('[data-q="sub"]').value.trim(), er = el.querySelector('.lg-dt-err');
          function bad(m) { er.textContent = m; er.hidden = false; n.setAttribute('aria-invalid', 'true'); n.focus(); return false; }
          var nm = n.value.trim(); if (!nm) return bad('Name cannot be empty.');
          var have = (Array.isArray(t.items) ? t.items : []).concat(lkExtra[t.key] || []).map(lkNorm).filter(function (x) { return x.name.toLowerCase() === nm.toLowerCase(); })[0];
          if (have) return bad(have.name + ' is already in ' + t.label + '. Close this and pick it from the list.');
          var it = { name: nm }; if (sub) it.sub = sub;
          var extra = (lkExtra[t.key] = lkExtra[t.key] || []); extra.unshift(it);
          var undo = done(it.name);
          if (o.create) Promise.resolve().then(function () { return o.create({ table: t.key, item: it }); }).then(null, function (e) {
            var i = extra.indexOf(it); if (i >= 0) extra.splice(i, 1); if (typeof undo === 'function') undo(); // nothing was added: take the new value back out
            toast('Could not add ' + it.name + ': ' + ((e && e.message) || e) + '. The cell was not changed.', { warn: true });
          });
          toast('Added ' + it.name + ' to ' + t.label);
        }, { ret: ret, focus: typed ? '[data-q="sub"]' : '[data-q="name"]' });
    }

    /* business units: the same picker by name or code */
    function editPick(row, col, td) {
      var cur = row[col.key], rec = recents[col.key] || [];
      var all = units.map(function (u) { return { name: u.name, sub: u.code }; });
      var html = '<label class="lg-dt-psearch">' + I.search + '<input type="search" placeholder="Search" aria-label="Search ' + esc(col.label) + '" autocomplete="off"></label>' +
        '<div class="lg-dt-olist is-pick" role="listbox" aria-label="' + esc(col.label) + '"></div>' +
        '<div class="lg-dt-pfoot">' + (cur && !col.required ? '<button type="button" class="lg-dt-btn is-quiet" data-x="clear">Clear</button>' : '') + '</div>';
      openPop(td, html, { label: col.label, cls: 'is-pick', ret: td, init: function (el) {
        var inp = el.querySelector('input'), list = el.querySelector('[role="listbox"]');
        function item(p) { return opt(p.name, '<span class="lg-dt-two"><b>' + esc(p.name) + '</b><small>' + esc(p.sub) + '</small></span>', { on: p.name === cur }); }
        function draw() {
          var q = inp.value.trim().toLowerCase(), hit = all.filter(function (p) { return !q || (p.name + ' ' + p.sub).toLowerCase().indexOf(q) >= 0; });
          list.innerHTML = hit.length ? '<div class="lg-dt-mh" role="presentation">Results</div>' + hit.map(item).join('') : '<p class="lg-dt-none">Nothing matches “' + esc(inp.value.trim()) + '”.</p>'; lb.set(0);
        }
        var lb = listbox(list, inp, function (it) { var n = it.getAttribute('data-v'); recents[col.key] = [n].concat(rec.filter(function (x) { return x !== n; })).slice(0, 4); closePop(); if (n !== cur) setValue(row, col.key, n); });
        inp.addEventListener('input', draw); draw();
        el.addEventListener('click', function (e) { if (e.target.closest('[data-x="clear"]')) { closePop(); setValue(row, col.key, null); } });
      } });
    }

    /* email, phone, url */
    function editLink(row, col, td) {
      var L = { email: ['Email address', 'name@company.com', 'Write email', 'That does not look like an email address.', 'email', 'email'], phone: ['Phone number', '(310) 555-0142', 'Call', 'That does not look like a phone number.', 'tel', 'tel'], url: ['Link address', 'https://', 'Open link', 'That does not look like a web address.', 'url', 'url'] }[col.type];
      var cur = row[col.key] || '';
      var html = '<label class="lg-dt-fl">' + L[0] + '<input class="lg-dt-in" type="' + L[4] + '" inputmode="' + L[5] + '" autocomplete="off" placeholder="' + L[1] + '" value="' + esc(col.type === 'phone' ? fmtPhone(cur) : cur) + '" aria-describedby="' + id + '-lerr"></label>' +
        '<p class="lg-dt-err is-static" id="' + id + '-lerr" role="alert" hidden></p>' +
        '<div class="lg-dt-pfoot"><button type="button" class="lg-dt-btn is-quiet" data-x="open">' + (col.type === 'email' ? I.mail : col.type === 'phone' ? I.phone : I.open) + L[2] + '</button><button type="button" class="lg-dt-btn is-quiet" data-x="copy">' + I.copy + '<span>Copy</span></button><span class="lg-dt-sp"></span>' +
        '<button type="button" class="lg-dt-btn is-primary" data-x="save">Save</button></div>';
      openPop(td, html, { label: L[0], cls: 'is-link', ret: td, init: function (el) {
        var inp = el.querySelector('input'), er = el.querySelector('.lg-dt-err'), bo = el.querySelector('[data-x="open"]'), bc = el.querySelector('[data-x="copy"]');
        function sync() { bo.disabled = !hrefFor(col.type, inp.value); bc.disabled = !inp.value.trim(); }
        function bad(m) { er.textContent = m; er.hidden = false; inp.setAttribute('aria-invalid', 'true'); inp.focus(); }
        function save() {
          var v = inp.value.trim();
          if (v && !hrefFor(col.type, v)) return bad(L[3]);
          if (v && col.type === 'phone') v = fmtPhone(v);
          if (v && col.type === 'url' && !/^[a-z][a-z0-9+.-]*:/i.test(v)) v = hrefFor('url', v);
          closePop(); if (v !== cur) setValue(row, col.key, v || null);
        }
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); save(); } });
        inp.addEventListener('input', function () { er.hidden = true; inp.removeAttribute('aria-invalid'); var cs = bc.querySelector('span'); if (cs.textContent !== 'Copy') cs.textContent = 'Copy'; sync(); });
        el.addEventListener('click', function (e) { var x = e.target.closest('[data-x]'); if (!x || x.disabled) return;
          var k = x.getAttribute('data-x');
          if (k === 'save') save();
          else if (k === 'copy') clip(inp.value.trim(), function () { x.querySelector('span').textContent = 'Copied'; say('Copied'); });
          else if (k === 'open') { var hf = hrefFor(col.type, inp.value); if (!hf) return; if (col.type === 'url') window.open(hf, '_blank', 'noopener'); else { var a = document.createElement('a'); a.href = hf; a.click(); } }
        });
        sync(); inp.select();
      } });
    }
    function openEditor(r, c, seed) {
      var it = NAV[r], col = VC[c]; if (it && it.t === 'r' && col && col.type === 'activity' && seed == null) { openActivity(it.row, elAt(r, c)); return true; }
      if (it && it.t === 'r' && col && !col.sys && !editable(col)) { if (seed == null) say(col.label + ' is read-only.'); return false; }
      if (!it || it.t !== 'r' || !col || col.sys || !editable(col)) return false;
      var td = elAt(r, c); if (!td) return false;
      setActive(r, c);
      if (editing && editing.td !== td) commitInline(); // opening another editor commits the current one first
      if (col.primary || col.type === 'text' || col.type === 'multiline' || col.type === 'number' || col.type === 'currency') editInline(r, c, seed);
      else if (seed != null) return false;
      else if (col.type === 'choice' || col.type === 'bool') editChoice(it.row, col, td);
      else if (isDay(col)) editDate(it.row, col, td);
      else if (col.type === 'person') editPeople(it.row, col, td);
      else if (col.type === 'lookup') editLookup(it.row, col, td);
      else if (col.type === 'unit') editPick(it.row, col, td);
      else if (col.type === 'email' || col.type === 'phone' || col.type === 'url') editLink(it.row, col, td);
      return true;
    }

    /* ---------- toasts and dialogs ---------- */
    var toastEl = null, toastT = 0;
    function toast(msg, q) {
      q = q || {};
      if (toastEl) toastEl.remove(); clearTimeout(toastT);
      var t = toastEl = document.createElement('div'); t.className = 'lg-dt-toast' + (q.warn ? ' is-warn' : '');
      t.innerHTML = '<span>' + esc(msg) + '</span>' + (q.action ? '<button type="button" class="lg-dt-link-btn">' + esc(q.action) + '</button>' : '');
      layer.appendChild(t); say(msg + (q.action ? '. ' + q.action + ' is available in the toolbar.' : ''));
      if (q.action) t.querySelector('button').addEventListener('click', function () { t.remove(); toastEl = null; q.onAction(); });
      toastT = setTimeout(function () { if (toastEl === t) { t.remove(); toastEl = null; } }, q.action ? 6000 : 4000);
    }
    var dlg = null;
    function closeDialog() { if (!dlg) return; var d = dlg; dlg = null; d.scrim.remove(); if (d.ret && d.ret.isConnected) d.ret.focus({ preventScroll: true }); else focusActive(true); }
    function dialog(titleText, body, buttons, onAct, q) {
      q = q || {}; closePop(false); if (dlg) closeDialog();
      var scrim = document.createElement('div'); scrim.className = 'lg-dt-scrim';
      var tid = id + '-dlg' + (++oid);
      scrim.innerHTML = '<div class="lg-dt-dialog' + (q.cls ? ' ' + q.cls : '') + '" role="dialog" aria-modal="true" aria-labelledby="' + tid + '"><h4 id="' + tid + '">' + esc(titleText) + '</h4><div class="lg-dt-dbody">' + body + '</div>' +
        '<div class="lg-dt-dfoot">' + buttons.map(function (b) { return '<button type="button" class="lg-dt-btn' + (b.primary ? ' is-primary' : '') + (b.danger ? ' is-danger' : '') + (b.quiet ? ' is-quiet' : '') + '" data-d="' + b.act + '"' + (b.disabled ? ' disabled' : '') + '>' + esc(b.label) + '</button>'; }).join('') + '</div></div>';
      layer.appendChild(scrim);
      var el = scrim.firstChild; dlg = { scrim: scrim, el: el, ret: q.ret || document.activeElement };
      if (q.init) q.init(el);
      var f = el.querySelector(q.focus || 'input:not([type="checkbox"]),select,input,.is-primary'); f && f.focus();
      function act(a) { if (a === 'cancel') return closeDialog(); if (onAct(a, el) !== false) closeDialog(); }
      scrim.addEventListener('pointerdown', function (e) { if (e.target === scrim) act('cancel'); });
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-d]'); if (b && !b.disabled) act(b.getAttribute('data-d')); });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); act('cancel'); }
        else if (e.key === 'Enter' && e.target.tagName !== 'SELECT' && e.target.tagName !== 'BUTTON' && !(e.target.type === 'checkbox')) { e.preventDefault(); var p = el.querySelector('.lg-dt-dfoot .is-primary:not([disabled]),.lg-dt-dfoot .is-danger:not([disabled])'); p && act(p.getAttribute('data-d')); }
        else if (e.key === 'Tab') { var fs = [].filter.call(el.querySelectorAll('input,button,select'), function (n) { return !n.disabled && n.offsetParent; }), i = fs.indexOf(document.activeElement);
          if (e.shiftKey && i <= 0) { e.preventDefault(); fs[fs.length - 1].focus(); } else if (!e.shiftKey && i === fs.length - 1) { e.preventDefault(); fs[0].focus(); } }
      });
      return el;
    }

    /* ---------- filters ---------- */
    function typeOps(c) {
      if (c.type === 'number' || c.type === 'currency' || c.type === 'activity') return [['eq', '='], ['ne', '≠'], ['gt', '>'], ['ge', '≥'], ['lt', '<'], ['le', '≤'], ['empty', 'is empty'], ['notempty', 'is not empty']];
      if (isDay(c)) return [['week', 'is this week'], ['month', 'is this month'], ['quarter', 'is this quarter'], ['year', 'is this year'], ['range', 'is in a date range…'], ['on', 'is on'], ['before', 'is before'], ['after', 'is after'], ['onbefore', 'is on or before'], ['onafter', 'is on or after'], ['empty', 'is empty'], ['notempty', 'is not empty']];
      return [['contains', 'contains'], ['begins', 'begins with'], ['ends', 'ends with'], ['equals', 'equals'], ['notcontains', 'does not contain'], ['empty', 'is empty'], ['notempty', 'is not empty']];
    }
    function listValues(c) {
      if (c.type === 'choice') return (c.options || []).map(function (op) { return [op.value, op.value]; }).concat([['', '(blank)']]);
      if (c.type === 'bool') return [['true', boolText(c, true)], ['false', boolText(c, false)], ['', '(blank)']];
      var v = {}; rows.forEach(function (r) { if (r[c.key]) v[r[c.key]] = 1; });
      return Object.keys(v).sort().map(function (x) { return [x, x]; }).concat([['', '(blank)']]);
    }
    function setFilter(f) { st.filters = st.filters.filter(function (x) { return x.key !== f.key; }); if (f.kind) st.filters.push(f); st.loaded = latency ? st.loaded : {}; refresh(); say(f.kind ? 'Filter applied. ' + model.shown + ' ' + noun[1] + ' shown.' : 'Filter cleared.'); }
    function filterDialog(key, preset) {
      var due = key === '__due', c = due ? { key: '__due', label: 'Due status' } : K[key], cur = assign({}, st.filters.filter(function (x) { return x.key === key; })[0] || {}, preset || {});
      var asList = due || c.type === 'choice' || c.type === 'bool' || c.type === 'person' || c.type === 'unit', body;
      if (asList) {
        var vals = due ? DUE.map(function (d) { return [d[0], d[1]]; }) : listValues(c), on = cur.values || [];
        body = '<p class="lg-dt-note">Show rows where it is one of:</p><div class="lg-dt-checks">' + vals.map(function (v) { return '<label class="lg-dt-chk"><input type="checkbox" class="lg-dt-check" value="' + esc(v[0]) + '"' + (on.indexOf(v[0]) >= 0 ? ' checked' : '') + '>' + esc(v[1]) + '</label>'; }).join('') + '</div>';
      } else {
        var ops = typeOps(c), date = isDay(c);
        body = '<p class="lg-dt-note">Show rows where ' + esc(c.label) + '</p><div class="lg-dt-frow"><select aria-label="Operator">' + ops.map(function (op) { return '<option value="' + op[0] + '"' + (cur.op === op[0] ? ' selected' : '') + '>' + esc(op[1]) + '</option>'; }).join('') + '</select>' +
          '<input class="lg-dt-in" data-f="a" aria-label="' + (date ? 'From' : 'Value') + '" placeholder="' + (date ? 'm/d/yyyy' : c.type === 'number' || c.type === 'currency' ? '0' : 'Text') + '" value="' + esc(cur.a ? (date ? fmtLong(cur.a) : cur.a) : '') + '">' +
          (date ? '<input class="lg-dt-in" data-f="b" aria-label="To" placeholder="m/d/yyyy" value="' + esc(cur.b ? fmtLong(cur.b) : '') + '">' : '') + '</div><span class="lg-dt-err is-static" role="alert" hidden></span>';
      }
      dialog('Filter ' + c.label, body, [{ label: 'Cancel', act: 'cancel', quiet: true }, { label: 'Apply', act: 'apply', primary: true }], function (a, el) {
        if (asList) { var vs = [].filter.call(el.querySelectorAll('input:checked'), function () { return true; }).map(function (n) { return n.value; }); setFilter(vs.length ? { key: key, kind: due ? 'due' : 'in', values: vs } : { key: key }); return; }
        var op = el.querySelector('select').value, A = el.querySelector('[data-f="a"]').value.trim(), B = el.querySelector('[data-f="b"]'), er = el.querySelector('.lg-dt-err');
        var f = { key: key, kind: 'op', op: op };
        if (/^(empty|notempty|week|month|quarter|year)$/.test(op)) return setFilter(f);
        if (isDay(c)) { f.a = A ? parseTyped(A) : null; f.b = B && B.value.trim() ? parseTyped(B.value) : null;
          if (f.a === undefined || f.b === undefined || (!f.a && (op !== 'range' || !f.b))) { er.textContent = 'Type a date such as 3/14/2027.'; er.hidden = false; return false; } }
        else if (c.type === 'number' || c.type === 'currency') { f.a = Number(A.replace(/[$,\s]/g, '')); if (A === '' || !isFinite(f.a)) { er.textContent = 'Enter a number.'; er.hidden = false; return false; } }
        else { if (!A) { er.textContent = 'Type something to look for.'; er.hidden = false; return false; } f.a = A; }
        setFilter(f);
      }, { init: function (el) { var s = el.querySelector('select'), b = el.querySelector('[data-f="b"]'), a = el.querySelector('[data-f="a"]');
        function sync() { if (!s) return; var op = s.value, none = /^(empty|notempty|week|month|quarter|year)$/.test(op); a.hidden = none; if (b) b.hidden = op !== 'range'; }
        if (s) { s.addEventListener('change', sync); sync(); } }, focus: asList ? 'input' : 'select' });
    }

    /* ---------- sort ---------- */
    function sortWords(c) { return isDay(c) ? ['Sort older to newer', 'Sort newer to older'] : c.type === 'number' || c.type === 'currency' ? ['Sort low to high', 'Sort high to low'] : ['Sort A to Z', 'Sort Z to A']; }
    function sortBy(key, dir, add) {
      var i = -1; st.sort.forEach(function (s, k) { if (s.key === key) i = k; });
      if (add) { if (i >= 0) { if (dir) st.sort[i].dir = dir; else if (st.sort[i].dir === 'asc') st.sort[i].dir = 'desc'; else st.sort.splice(i, 1); } else if (st.sort.length < 5) st.sort.push({ key: key, dir: dir || 'asc' }); }
      else { var cur = i >= 0 ? st.sort[i].dir : null; var nd = dir || (cur === 'asc' ? 'desc' : cur === 'desc' && st.sort.length === 1 ? null : 'asc'); st.sort = nd ? [{ key: key, dir: nd }] : []; }
      refresh();
      say(st.sort.length ? 'Sorted by ' + st.sort.map(function (s) { return K[s.key].label + (s.dir === 'asc' ? ' ascending' : ' descending'); }).join(', then ') : 'Sort cleared');
    }
    function sortDialog() {
      var lv = st.sort.map(function (s) { return { key: s.key, dir: s.dir }; }), sortable = C.filter(function (c) { return !st.hidden[c.key]; });
      function words(c) { return isDay(c) ? ['Oldest first', 'Newest first'] : c.type === 'number' || c.type === 'currency' ? ['Low to high', 'High to low'] : ['A to Z', 'Z to A']; }
      function draw(el) {
        var box = el.querySelector('.lg-dt-levels');
        box.innerHTML = lv.map(function (l, i) { var c = K[l.key], w = words(c);
          return '<div class="lg-dt-level" data-i="' + i + '"><span class="lg-dt-lvl">' + (i ? 'Then by' : 'Sort by') + '</span><select aria-label="' + (i ? 'Then by' : 'Sort by') + '">' +
            sortable.filter(function (x) { return x.key === l.key || !lv.some(function (y) { return y.key === x.key; }); }).map(function (x) { return '<option value="' + x.key + '"' + (x.key === l.key ? ' selected' : '') + '>' + esc(x.label) + '</option>'; }).join('') + '</select>' +
            '<div class="lg-dt-seg" role="group" aria-label="Direction"><button type="button" data-dir="asc" aria-pressed="' + (l.dir === 'asc') + '">' + w[0] + '</button><button type="button" data-dir="desc" aria-pressed="' + (l.dir === 'desc') + '">' + w[1] + '</button></div>' +
            '<button type="button" class="lg-dt-ib" data-mv="-1" aria-label="Move up"' + (i ? '' : ' disabled') + '>' + I.up + '</button><button type="button" class="lg-dt-ib" data-mv="1" aria-label="Move down"' + (i < lv.length - 1 ? '' : ' disabled') + '>' + I.down + '</button>' +
            '<button type="button" class="lg-dt-ib" data-rm aria-label="Remove this level">' + I.x + '</button></div>'; }).join('') || '<p class="lg-dt-note">No sort yet. Rows keep their ' + (st.manual ? 'manual' : 'board') + ' order.</p>';
        el.querySelector('[data-add]').disabled = lv.length >= 5 || lv.length >= sortable.length;
      }
      dialog('Advanced sort', '<p class="lg-dt-note">Rows are sorted by the first level; ties are broken by the next one.</p><div class="lg-dt-levels"></div><button type="button" class="lg-dt-btn is-quiet" data-add>' + I.plus + 'Add level</button>',
        [{ label: 'Clear sort', act: 'clear', quiet: true }, { label: 'Cancel', act: 'cancel', quiet: true }, { label: 'Apply', act: 'apply', primary: true }],
        function (a) { st.sort = a === 'clear' ? [] : lv.slice(); refresh(); say(st.sort.length ? 'Sort applied' : 'Sort cleared'); },
        { cls: 'is-wide', ret: $('[data-tool="sort"]'), init: function (el) {
          draw(el);
          el.addEventListener('click', function (e) {
            var L = e.target.closest('.lg-dt-level'), i = L ? +L.getAttribute('data-i') : -1, t = e.target.closest('button');
            if (!t) return;
            if (t.hasAttribute('data-add')) { var free = sortable.filter(function (x) { return !lv.some(function (y) { return y.key === x.key; }); })[0]; if (free) lv.push({ key: free.key, dir: 'asc' }); }
            else if (t.hasAttribute('data-dir')) lv[i].dir = t.getAttribute('data-dir');
            else if (t.hasAttribute('data-mv')) { var j = i + +t.getAttribute('data-mv'), x = lv[i]; lv[i] = lv[j]; lv[j] = x; }
            else if (t.hasAttribute('data-rm')) lv.splice(i, 1);
            else return;
            draw(el); var f = el.querySelector('.lg-dt-level:last-child select'); if (t.hasAttribute('data-add') && f) f.focus();
          });
          el.addEventListener('change', function (e) { var L = e.target.closest('.lg-dt-level'); if (L) { lv[+L.getAttribute('data-i')].key = e.target.value; draw(el); } });
        } });
    }

    /* ---------- column operations ---------- */
    var mctx = document.createElement('canvas').getContext('2d');
    function autofit(c) {
      var cell = gwrap.querySelector('td.lg-dt-c'), f = cell ? getComputedStyle(cell) : null; mctx.font = f ? f.fontWeight + ' ' + f.fontSize + ' ' + f.fontFamily : '400 14px sans-serif';
      var w = mctx.measureText(c.label).width + 56;
      flatRows().forEach(function (r) { var t = c.type === 'url' ? shortUrl(r[c.key] || '') : c.type === 'unit' ? 'XXX' : text(r, c); w = Math.max(w, mctx.measureText(t).width + (c.type === 'person' ? 64 : c.type === 'choice' || c.type === 'bool' ? 44 : c.primary ? 90 : 32)); });
      st.widths[c.key] = Math.round(clamp(w, 60, 420)); renderGrid(); say(c.label + ' width fitted');
    }
    function colMenu(c, anchor, point) {
      var w = sortWords(c), fOn = st.filters.some(function (f) { return f.key === c.key; }), inSort = st.sort.some(function (x) { return x.key === c.key; });
      var isList = /^(choice|bool|person|unit|lookup)$/.test(c.type), cur = st.filters.filter(function (f) { return f.key === c.key && f.kind === 'in'; })[0];
      var sortH = mi('sort:asc', w[0], { icon: I.up }) + mi('sort:desc', w[1], { icon: I.down }) + (st.sort.length && !inSort && st.sort.length < 5 ? mi('sort:add', 'Add as a sort level', { icon: I.plus }) : '') +
        (dueCfgOf(c) ? mh('By due status') + mi('sort:dlate', 'Most overdue / late first', { icon: I.down }) + mi('sort:dearly', 'Most ahead / early first', { icon: I.up }) : '') +
        SEP + mi('advsort', 'Advanced sort…', { icon: I.sort }) + (st.sort.length ? mi('sort:clear', 'Clear sort', { icon: I.x }) : '');
      var filtH = '';
      if (dueCfgOf(c)) { var dcur = st.filters.filter(function (f) { return f.key === c.key && f.kind === 'delta'; })[0]; filtH += mh('Due status') + Object.keys(DD).map(function (k) { return mi('fdd:' + k, DD[k], { role: 'menuitemcheckbox', checked: !!dcur && dcur.values.indexOf(k) >= 0 }); }).join('') + SEP; }
      if (c.due) filtH += mi('due:week', 'Due this week', { icon: I.cal }) + mi('due:month', 'Due this month', { icon: I.cal }) + mi('due:range', 'Due in a date range…', { icon: I.cal }) + mi('due:status', 'By due status…', { icon: I.filter }) + SEP;
      if (isList) filtH += listValues(c).slice(0, 14).map(function (v) { var on = !!cur && cur.values.indexOf(v[0]) >= 0; return mi('fv:' + v[0], v[1], { role: 'menuitemcheckbox', checked: on }); }).join('') + SEP + mi('filter', 'More options…', { icon: I.filter });
      else filtH += typeOps(c).map(function (o2) { var direct = /^(empty|notempty|week|month|quarter|year)$/.test(o2[0]); return mi((direct ? 'fop:' : 'fdl:') + o2[0], o2[1].charAt(0).toUpperCase() + o2[1].slice(1) + (direct || /…$/.test(o2[1]) ? '' : '…')); }).join('');
      var gcols = C.filter(function (x) { return !x.primary && /^(choice|bool|person|lookup|unit)$/.test(x.type); });
      var groupH = (groups.length ? mi('gb:group', 'Board groups', { role: 'menuitemradio', checked: st.groupBy === 'group' }) : '') +
        gcols.map(function (x) { return mi('gb:' + x.key, x.label, { role: 'menuitemradio', checked: st.groupBy === x.key }); }).join('') +
        (dueCol ? mi('gb:due', 'Due status', { role: 'menuitemradio', checked: st.groupBy === 'due' }) : '') + SEP + mi('gb:none', 'No grouping', { role: 'menuitemradio', checked: st.groupBy === 'none' });
      var fm = st.fmt[c.key] || {}, fmtH = mi('fmt:bold', 'Bold', { role: 'menuitemcheckbox', checked: !!fm.bold }) +
        mh('Text colour · light') + swRow('fc', fm.color, false) + mh('Text colour · dark') + swRow('fcd', fm.colorDark || (fm.color ? fitInk(darkTwin(fm.color), true).hex : null), true) +
        SEP + mi('fmt:custom', 'Custom colours…', { icon: I.pen }) + mi('fmt:reset', 'Reset text format', { icon: I.undo, disabled: !st.fmt[c.key] });
      var hid = C.filter(function (x) { return st.hidden[x.key]; });
      var hidH = hid.map(function (x) { return mi('show:' + x.key, x.label, { icon: I.plus }); }).join('') + SEP + mi('show:all', 'Show all columns', { icon: I.columns });
      var h = sm('Sort', sortH, { icon: I.sort, meta: inSort ? (st.sort.filter(function (x) { return x.key === c.key; })[0].dir === 'asc' ? '↑' : '↓') : '' }) +
        sm('Filter', filtH, { icon: I.filter, meta: fOn ? 'On' : '' }) +
        (fOn ? mi('filter:clear', 'Clear filter on this column', { icon: I.x }) : '') + (st.filters.length > (fOn ? 1 : 0) ? mi('filter:all', 'Clear all filters', { icon: I.x }) : '') +
        sm('Group by', groupH, { icon: I.group }) +
        (FMT_TYPES[c.type] ? sm('Text format', fmtH, { icon: I.pen, meta: st.fmt[c.key] ? 'On' : '' }) : '') +
        (isDay(c) && !st.simple ? mi('duedate', 'Due date…', { icon: I.cal, meta: st.dueCfg[c.key] && K[st.dueCfg[c.key].complete] ? esc(K[st.dueCfg[c.key].complete].label) : '' }) : '') +
        SEP + mi('rename', 'Rename header…', { icon: I.pen }) + (!c.primary ? mi('collapse', 'Collapse column', { icon: I.collapse }) + mi('hide', 'Hide column', { icon: I.eyeOff }) : '') +
        (hid.length ? sm('Show hidden columns', hidH, { icon: I.plus, meta: String(hid.length) }) : '') + mi('chooser', 'Choose columns…', { icon: I.columns }) + mi('fit', 'Autofit width', { icon: I.columns }) +
        SEP + mi('saveview', 'Save to view', { icon: I.bookmark, disabled: !viewDirty() }) + mi('resetcols', 'Reset columns to the view', { icon: I.undo });
      openMenu(anchor, h, c.label + ' column', function (a, it) {
        if (a === 'sort:dlate' || a === 'sort:dearly') { st.sort = [{ key: c.key, dir: a === 'sort:dlate' ? 'desc' : 'asc', by: 'delta' }]; refresh(); say('Sorted by ' + c.label + ', ' + (a === 'sort:dlate' ? 'most overdue first' : 'most ahead first')); }
        else if (a.indexOf('fdd:') === 0) { var dv = a.slice(4), d0 = st.filters.filter(function (f) { return f.key === c.key && f.kind === 'delta'; })[0], dvals = d0 ? d0.values.slice() : [], don = dvals.indexOf(dv) < 0;
          if (don) dvals.push(dv); else dvals.splice(dvals.indexOf(dv), 1);
          st.filters = st.filters.filter(function (f) { return !(f.key === c.key && f.kind === 'delta'); }); if (dvals.length) st.filters.push({ key: c.key, kind: 'delta', values: dvals }); st.loaded = latency ? st.loaded : {}; refresh();
          it.setAttribute('aria-checked', String(don)); var dck = it.querySelector('.lg-dt-mick'); if (don && !dck) it.insertAdjacentHTML('beforeend', '<span class="lg-dt-mick">' + I.check + '</span>'); if (!don && dck) dck.remove(); return true; }
        else if (a === 'duedate') setTimeout(function () { dueMenu(c, anchor.closest('th') || anchor); });
        else if (a.indexOf('sort:') === 0) { if (a === 'sort:clear') { st.sort = []; refresh(); } else if (a === 'sort:add') sortBy(c.key, 'asc', true); else sortBy(c.key, a.slice(5)); }
        else if (a.indexOf('fv:') === 0) { // toggle one value; the submenu stays open
          var v = a.slice(3), f0 = st.filters.filter(function (f) { return f.key === c.key && f.kind === 'in'; })[0], vals = f0 ? f0.values.slice() : [], on = vals.indexOf(v) < 0;
          if (on) vals.push(v); else vals.splice(vals.indexOf(v), 1);
          setFilter(vals.length ? { key: c.key, kind: 'in', values: vals } : { key: c.key });
          it.setAttribute('aria-checked', String(on)); var ck = it.querySelector('.lg-dt-mick'); if (on && !ck) it.insertAdjacentHTML('beforeend', '<span class="lg-dt-mick">' + I.check + '</span>'); if (!on && ck) ck.remove();
          return true;
        }
        else if (a.indexOf('fop:') === 0) setFilter({ key: c.key, kind: 'op', op: a.slice(4) });
        else if (a.indexOf('fdl:') === 0) { var op = a.slice(4); setTimeout(function () { filterDialog(c.key, { op: op }); }); }
        else if (a === 'advsort') setTimeout(sortDialog);
        else if (a === 'filter') setTimeout(function () { filterDialog(c.key); });
        else if (a === 'filter:clear') setFilter({ key: c.key });
        else if (a === 'filter:all') { st.filters = []; st.only = null; refresh(); }
        else if (a === 'due:week' || a === 'due:month') setFilter({ key: c.key, kind: 'op', op: a.slice(4) });
        else if (a === 'due:range') setTimeout(function () { filterDialog(c.key, { op: 'range' }); });
        else if (a === 'due:status') setTimeout(function () { filterDialog('__due'); });
        else if (a === 'rename') setTimeout(function () { dialog('Rename header', '<label class="lg-dt-fl">Header name<input class="lg-dt-in" value="' + esc(c.label) + '"></label><p class="lg-dt-note">The column’s own name (' + esc(c.label0) + ') is not changed. Leave it empty to reset.</p>',
          [{ label: 'Cancel', act: 'cancel', quiet: true }, { label: 'Save', act: 'ok', primary: true }], function (x, el) { var v = el.querySelector('input').value.trim(); c.label = v || c.label0; refresh(); }); });
        else if (a === 'collapse') { st.ccol[c.key] = 1; refresh(); say(c.label + ' collapsed'); }
        else if (a === 'hide') { st.hidden[c.key] = 1; refresh(); say(c.label + ' hidden'); }
        else if (a === 'fit') autofit(c);
        else if (a === 'fmt:bold') { setFmt(c, { bold: !fm.bold }); say(c.label + (!fm.bold ? ' is bold' : ' is not bold')); }
        else if (a.indexOf('fc:') === 0 || a.indexOf('fcd:') === 0) { // a swatch: the submenu stays open, so light and dark can both be set
          var dk = a.indexOf('fcd:') === 0; setFmt(c, dk ? { colorDark: a.slice(4) } : { color: a.slice(3) });
          [].forEach.call(it.parentNode.children, function (n) { n.setAttribute('aria-checked', String(n === it)); });
          if (!dk && st.fmt[c.key].darkAuto) { var drow = it.parentNode.parentNode.querySelector('.lg-dt-sw.is-dk'); if (drow) [].forEach.call(drow.children, function (n) { n.setAttribute('aria-checked', String(n.getAttribute('data-act') === 'fcd:' + st.fmt[c.key].colorDark)); }); }
          say(c.label + ' text colour changed for ' + (dk ? 'dark' : 'light') + ' mode'); return true; }
        else if (a === 'fmt:custom') setTimeout(function () { colourDialog(c); });
        else if (a.indexOf('show:') === 0) { if (a === 'show:all') { st.hidden = {}; say('All columns shown'); } else { delete st.hidden[a.slice(5)]; say(K[a.slice(5)].label + ' shown'); } refresh(); }
        else if (a === 'chooser') setTimeout(function () { columnsChooser($('[data-tool="columns"]'), anchor.closest('th') || anchor); });
        else if (a === 'fmt:reset') { delete st.fmt[c.key]; refresh(); say(c.label + ' text format reset'); }
        else if (a.indexOf('gb:') === 0) regroup(a.slice(3));
        else if (a === 'saveview') saveView();
        else if (a === 'resetcols') resetCols();
      }, { rect: point ? { left: point.x, right: point.x, top: point.y, bottom: point.y } : null, ret: anchor.closest('th') || anchor });
    }
    function resetCols() { var v = views.filter(function (x) { return x.name === st.viewName; })[0] || { state: {} }; st.hidden = v.state.hidden ? assign({}, v.state.hidden) : defHidden(); st.ccol = assign({}, v.state.ccol); st.widths = assign({}, v.state.widths); st.order = v.state.order ? mergeOrder(v.state.order) : C.map(function (c) { return c.key; }); st.fmt = JSON.parse(JSON.stringify(v.state.fmt || {})); C.forEach(function (c) { c.label = c.label0; }); refresh(); say('Columns reset to the view'); }
    function swRow(pre, cur, dk) { // text colour swatches, drawn as a letter on the cell ground of that mode; each is already fitted to 4.6:1
      return '<div class="lg-dt-sw is-txt' + (dk ? ' is-dk' : '') + '" role="group" aria-label="Text colour in ' + (dk ? 'dark' : 'light') + ' mode">' + PALETTE.map(function (x, i) {
        var f = fitInk(dk ? darkTwin(x) : x, dk);
        return '<div role="menuitemradio" tabindex="-1" class="lg-dt-swi" data-act="' + pre + ':' + f.hex + '" aria-checked="' + (f.hex === cur) + '" aria-label="' + SWN[i] + (f.adjusted ? (dk ? ', lightened' : ', darkened') + ' to read' : '') + '" title="' + SWN[i] + '" style="--sw:' + f.hex + '">A</div>'; }).join('') + '</div>';
    }
    function setFmt(c, ch) { // ch: { bold, color, colorDark } — colours are fitted to the cell ground (4.6:1) before they are stored
      var fm = assign({}, st.fmt[c.key]);
      if ('bold' in ch) fm.bold = !!ch.bold;
      if ('color' in ch) { fm.color = ch.color ? fitInk(validHex(ch.color) || '#000000', false).hex : null; if (!('colorDark' in ch) && (fm.darkAuto || !fm.colorDark)) { fm.colorDark = fm.color ? fitInk(darkTwin(fm.color), true).hex : null; fm.darkAuto = true; } }
      if ('colorDark' in ch) { fm.colorDark = ch.colorDark ? fitInk(validHex(ch.colorDark) || '#ffffff', true).hex : null; fm.darkAuto = false; }
      if (!fm.color) delete fm.color; if (!fm.colorDark) { delete fm.colorDark; delete fm.darkAuto; } if (!fm.bold) delete fm.bold;
      if (fm.bold || fm.color || fm.colorDark) st.fmt[c.key] = fm; else delete st.fmt[c.key];
      refresh();
    }
    function colourDialog(c) {
      var fm = st.fmt[c.key] || {}, L = fm.color || '#1b5bcc', D = fm.colorDark || fitInk(darkTwin(L), true).hex;
      function row(m, v, lab) { return '<div class="lg-dt-crow" data-m="' + m + '"><span class="lg-dt-crl">' + lab + '</span><input type="color" class="lg-dt-cpick" value="' + v + '" aria-label="' + lab + ' colour">' +
        '<input class="lg-dt-in" value="' + v + '" aria-label="' + lab + ' colour as hex" spellcheck="false"><span class="lg-dt-cprev' + (m === 'd' ? ' is-dk' : '') + '" style="color:' + v + '">Aa</span></div><p class="lg-dt-cnote" data-n="' + m + '" aria-live="polite"></p>'; }
      dialog('Text colour: ' + c.label, row('l', L, 'Light mode') + row('d', D, 'Dark mode') + '<p class="lg-dt-note">Colours under 4.5:1 on the cell background are darkened (light) or lightened (dark) until they read.</p>',
        [{ label: 'Cancel', act: 'cancel', quiet: true }, { label: 'Save', act: 'ok', primary: true }], function (x, el) {
          var l = validHex(el.querySelector('[data-m="l"] .lg-dt-in').value), d = validHex(el.querySelector('[data-m="d"] .lg-dt-in').value);
          if (!l || !d) { (l ? el.querySelector('[data-m="d"] .lg-dt-in') : el.querySelector('[data-m="l"] .lg-dt-in')).setAttribute('aria-invalid', 'true'); return false; }
          setFmt(c, { color: l, colorDark: d }); say(c.label + ' text colours saved');
        }, { init: function (el) {
          function upd(m) { var r = el.querySelector('[data-m="' + m + '"]'), v = validHex(r.querySelector('.lg-dt-in').value), n = el.querySelector('[data-n="' + m + '"]'), pv = r.querySelector('.lg-dt-cprev');
            r.querySelector('.lg-dt-in').setAttribute('aria-invalid', String(!v)); if (!v) { n.textContent = 'Type a colour such as #1b5bcc.'; return; }
            var f = fitInk(v, m === 'd'); pv.style.color = f.hex; n.textContent = f.adjusted ? f.ratio.toFixed(1) + ':1 is too faint; it will show as ' + f.hex + ' (4.5:1 or more).' : f.ratio.toFixed(1) + ':1 on the cell background.'; }
          ['l', 'd'].forEach(function (m) { var r = el.querySelector('[data-m="' + m + '"]'), pk = r.querySelector('.lg-dt-cpick'), tx = r.querySelector('.lg-dt-in');
            pk.addEventListener('input', function () { tx.value = pk.value; upd(m); }); tx.addEventListener('input', function () { var v = validHex(tx.value); if (v && v.length === 7) pk.value = v; upd(m); }); upd(m); });
        }, focus: '.lg-dt-in' });
    }
    /* the column chooser: a frosted popover with every column, a switch each, drag (or arrow keys on the grip) to reorder */
    function columnsChooser(btn, ret) {
      var many = C.length > 8;
      function item(c) {
        var on = c.primary || !st.hidden[c.key], lid = id + '-cc-' + c.key;
        return '<li class="lg-dt-cci' + (c.primary ? ' is-primary' : '') + '" data-k="' + esc(c.key) + '">' +
          (c.primary ? '<span class="lg-dt-ccg is-lock" title="Always first" aria-hidden="true">' + I.lock + '</span>' : '<button type="button" class="lg-dt-ccg" aria-label="Reorder ' + esc(c.label) + '" aria-describedby="' + id + '-cch" title="Drag to reorder">' + I.grip + '</button>') +
          '<span class="lg-dt-ccl" id="' + lid + '">' + esc(c.label) + (c.primary ? '<small>Always shown</small>' : '') + '</span>' +
          '<button type="button" class="lg-switch lg-dt-ccs" role="switch" aria-checked="' + on + '" aria-labelledby="' + lid + '"' + (c.primary ? ' disabled' : '') + '><span class="knob lg-glass"></span></button></li>';
      }
      function list() { return [P].concat(st.order.map(function (k) { return K[k]; }).filter(function (c) { return c && !c.primary; })).map(item).join(''); }
      var html = '<div class="lg-dt-cch"><b>Columns</b><span class="lg-dt-ccn"></span></div>' +
        (many ? '<label class="lg-dt-psearch">' + I.search + '<input type="search" placeholder="Search columns" aria-label="Search columns" autocomplete="off"></label>' : '') +
        '<p class="lg-dt-vh" id="' + id + '-cch">Up and down arrows move the column.</p>' +
        '<ul class="lg-dt-ccls" aria-label="Columns">' + list() + '</ul><p class="lg-dt-none" hidden>No columns match.</p>' +
        '<div class="lg-dt-pfoot"><button type="button" class="lg-dt-btn is-quiet" data-cc="all">Show all</button><span class="lg-dt-sp"></span><button type="button" class="lg-dt-btn is-quiet" data-cc="reset">Reset to default</button></div>';
      openPop(btn, html, { cls: 'is-cols', label: 'Columns', btn: btn, ret: ret || btn, focus: many ? 'input' : '.lg-dt-ccs:not([disabled])', init: function (el) {
        var ul = el.querySelector('.lg-dt-ccls'), q = el.querySelector('input[type="search"]'), dragLi = null;
        function count() { var n = C.filter(function (c) { return c.primary || !st.hidden[c.key]; }).length; el.querySelector('.lg-dt-ccn').textContent = n + ' of ' + C.length + ' shown'; }
        function redraw(focusK, sel) { ul.innerHTML = list(); filter(); count(); if (focusK) { var f = ul.querySelector('[data-k="' + focusK + '"] ' + (sel || '.lg-dt-ccg')); f && f.focus({ preventScroll: true }); } }
        function filter() { var t = q ? q.value.trim().toLowerCase() : '', n = 0;
          [].forEach.call(ul.children, function (li) { var hit = !t || K[li.getAttribute('data-k')].label.toLowerCase().indexOf(t) >= 0; li.hidden = !hit; if (hit) n++; var g = li.querySelector('button.lg-dt-ccg'); if (g) g.disabled = !!t; });
          el.querySelector('.lg-dt-none').hidden = n > 0; }
        function commit(keys, k) { st.order = [P.key].concat(keys); refresh(); var i = keys.indexOf(k); if (k) say(K[k].label + ' moved to position ' + (i + 2) + ' of ' + C.length); }
        function keysNow() { return [].map.call(ul.querySelectorAll('.lg-dt-cci:not(.is-primary)'), function (li) { return li.getAttribute('data-k'); }); }
        count();
        if (q) q.addEventListener('input', filter);
        el.addEventListener('click', function (e) {
          var sw = e.target.closest('.lg-dt-ccs'); if (sw && !sw.disabled) { var k = sw.closest('li').getAttribute('data-k'); if (st.hidden[k]) delete st.hidden[k]; else st.hidden[k] = 1; delete st.ccol[k];
            sw.setAttribute('aria-checked', String(!st.hidden[k])); count(); refresh(); say(K[k].label + (st.hidden[k] ? ' hidden' : ' shown')); return; }
          var b = e.target.closest('[data-cc]'); if (!b) return;
          if (b.getAttribute('data-cc') === 'all') { st.hidden = {}; st.ccol = {}; refresh(); redraw(); say('All columns shown'); }
          else { st.hidden = defHidden(); st.ccol = {}; st.order = C.map(function (c) { return c.key; }); refresh(); redraw(); say('Columns reset to the default'); }
        });
        el.addEventListener('keydown', function (e) {
          var g = e.target.closest && e.target.closest('button.lg-dt-ccg'); if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown' && e.key !== 'Home' && e.key !== 'End')) return;
          e.preventDefault(); var keys = keysNow(), k = g.closest('li').getAttribute('data-k'), i = keys.indexOf(k), j = e.key === 'Home' ? 0 : e.key === 'End' ? keys.length - 1 : i + (e.key === 'ArrowUp' ? -1 : 1);
          if (j < 0 || j >= keys.length || j === i) return; keys.splice(i, 1); keys.splice(j, 0, k); commit(keys, k); redraw(k);
        });
        ul.addEventListener('pointerdown', function (e) {
          var g = e.target.closest('button.lg-dt-ccg'); if (!g || g.disabled || e.button !== 0) return;
          e.preventDefault(); dragLi = g.closest('li'); dragLi.classList.add('is-drag'); ul.setPointerCapture(e.pointerId); g.focus({ preventScroll: true }); // capture on the list: moving the row must not drop it
        });
        ul.addEventListener('pointermove', function (e) {
          if (!dragLi) return; var lis = [].slice.call(ul.querySelectorAll('.lg-dt-cci:not(.is-primary)'));
          for (var i = 0; i < lis.length; i++) { var li = lis[i]; if (li === dragLi) continue; var r = li.getBoundingClientRect();
            if (e.clientY > r.top && e.clientY < r.bottom) { var before = e.clientY < r.top + r.height / 2; if (before && li.previousSibling !== dragLi) ul.insertBefore(dragLi, li); else if (!before && li.nextSibling !== dragLi) ul.insertBefore(dragLi, li.nextSibling); break; } }
          var ur = ul.getBoundingClientRect(); if (e.clientY < ur.top + 16) ul.scrollTop -= 8; else if (e.clientY > ur.bottom - 16) ul.scrollTop += 8;
        });
        function drop() { if (!dragLi) return; var k = dragLi.getAttribute('data-k'); dragLi.classList.remove('is-drag'); dragLi = null; var keys = keysNow(); if (keys.join() !== st.order.filter(function (x) { return x !== P.key; }).join()) commit(keys, k); }
        ul.addEventListener('pointerup', drop); ul.addEventListener('pointercancel', drop); ul.addEventListener('lostpointercapture', drop);
      } });
    }
    var prevGroup = null;
    function setSimple(on) { // the simple list: a calm read-only table (sort, search, columns, optional grouping; a row click opens the record)
      on = !!on; if (on === st.simple) return;
      if (on && st.view !== 'table') setView('table');
      if (pop) closePop(false); if (editing) cancelInline(); if (A) closeActivity(false);
      st.simple = on; root.classList.toggle('is-simple', on); $('.lg-dt-top').hidden = on;
      if (on) { prevGroup = st.groupBy; st.groupBy = o.listGroupBy || 'none'; st.sel = {}; st.gall = {}; st.nsel = 0; st.expanded = {}; st.anchor = null; }
      else if (prevGroup) { st.groupBy = prevGroup; prevGroup = null; }
      st.loaded = latency ? st.loaded : {}; st.active = null; refresh(); schedule(); say(on ? 'Simple list' : 'Full table');
    }
    function regroup(g) { st.groupBy = g; st.loaded = {}; st.only = null; queue = []; refresh(); schedule(); say(g === 'none' ? 'Grouping off' : 'Grouped by ' + (g === 'group' ? 'board groups' : g === 'due' ? 'due status' : K[g].label)); }
    function saveView() { var v = views.filter(function (x) { return x.name === st.viewName; })[0]; if (!v) return; v.state = snapshot(); refresh(); toast('Saved the view “' + v.name + '”'); }

    /* ---------- rows: add, move, delete, sub-items ---------- */
    function groupField() { return st.groupBy === 'group' ? 'group' : (st.groupBy !== 'none' && st.groupBy !== 'due' && K[st.groupBy] && K[st.groupBy].type !== 'text') ? st.groupBy : null; }
    function gval(g) { var f = groupField(); if (!f) return undefined; if (f === 'group') return g.key || null; var c = K[f]; if (c.type === 'bool') return g.key === '' ? null : g.key === 'true'; return g.key === '' ? null : g.key; }
    function lastIndexIn(g) { var idx = -1; rows.forEach(function (r, i) { if (r.parent == null && gkey(r) === g.key) idx = i; }); return idx; }
    function addItem(g, name, parent) {
      var r = assign({}, o.newRow ? o.newRow() : {}, { id: nextId++ }); r[P.key] = name;
      if (parent) { r.parent = parent.id; r.group = parent.group; var subs = model.subs[parent.id] || [], at = subs.length ? rows.indexOf(subs[subs.length - 1]) : rows.indexOf(parent); rows.splice(at + 1, 0, r); st.expanded[parent.id] = 1; }
      else { var f = groupField(); if (f) r[f] = gval(g); var li = lastIndexIn(g); rows.splice(li < 0 ? rows.length : li + 1, 0, r); if (latency || st.loaded[g.ck] != null) st.loaded[g.ck] = loadedOf(g) + 1; }
      r.__pending = 1; refresh();
      var p = o.save ? Promise.resolve().then(function () { return o.save({ type: 'add', row: r }); }) : new Promise(function (res) { setTimeout(res, 350); });
      p.then(function () { delete r.__pending; refresh(); pushUndo('add ' + name, function () { var i = rows.indexOf(r); if (i >= 0) rows.splice(i, 1); }); say('Added ' + name); },
        function (e) { var i = rows.indexOf(r); if (i >= 0) rows.splice(i, 1); refresh(); toast('Could not add ' + name + ': ' + ((e && e.message) || e), { warn: true }); });
    }
    function moveRows(list, g, q) {
      q = q || {};
      var f = groupField(), before = list.map(function (r) { return { r: r, i: rows.indexOf(r), f: f ? r[f] : null, p: r.parent, g: r.group }; });
      list.forEach(function (r) {
        rows.splice(rows.indexOf(r), 1);
        if (f) r[f] = gval(g);
        r.parent = q.sub ? q.sub.id : null;
        (model.subs[r.id] || []).forEach(function (s) { s.group = r.group; });
      });
      var at;
      if (q.sub) { var ss = (model.subs[q.sub.id] || []).filter(function (s) { return list.indexOf(s) < 0; }); at = ss.length ? rows.indexOf(ss[ss.length - 1]) + 1 : rows.indexOf(q.sub) + 1; st.expanded[q.sub.id] = 1; if (f) list.forEach(function (r) { r[f] = q.sub[f]; }); }
      else if (q.before) at = rows.indexOf(q.before);
      else if (q.after) { var sa = model.subs[q.after.id] || []; at = (sa.length ? rows.indexOf(sa[sa.length - 1]) : rows.indexOf(q.after)) + 1; }
      else { var li = lastIndexIn(g); at = li < 0 ? rows.length : li + 1; }
      Array.prototype.splice.apply(rows, [at, 0].concat(list));
      pushUndo('move', function () { before.slice().reverse().forEach(function (b) { rows.splice(rows.indexOf(b.r), 1); rows.splice(Math.min(b.i, rows.length), 0, b.r); if (f) b.r[f] = b.f; b.r.parent = b.p; b.r.group = b.g; }); });
      st.manual = true; refresh();
      persist({ type: 'move', rows: list, group: g && g.key, before: q.before ? q.before.id : null, after: q.after ? q.after.id : null, parent: q.sub ? q.sub.id : null }, function () { st.undo.length && st.undo.pop().fn(); refresh(); });
    }
    function deleteRows(list) {
      var gone = []; list.forEach(function (r) { gone.push(r); (model.subs[r.id] || []).forEach(function (s) { if (gone.indexOf(s) < 0) gone.push(s); }); });
      var saved = gone.map(function (r) { return { r: r, i: rows.indexOf(r) }; }).sort(function (a, b) { return a.i - b.i; });
      saved.slice().reverse().forEach(function (s) { rows.splice(s.i, 1); delete st.sel[s.r.id]; });
      st.nsel = Object.keys(st.sel).length;
      function restore() { saved.forEach(function (s) { rows.splice(s.i, 0, s.r); }); refresh(); }
      pushUndo('delete', restore);
      refresh();
      toast('Deleted ' + plural(list.length, noun).toLowerCase(), { action: 'Undo', onAction: function () { st.undo.pop(); restore(); say('Restored'); } });
      persist({ type: 'delete', rows: gone }, restore);
    }
    function confirmDelete(list) {
      var n = list.length, big = n > 25, hidden = list.filter(function (r) { return !match(r); }).length;
      dialog(n === 1 ? 'Delete this ' + noun[0] + '?' : 'Delete ' + n + ' ' + noun[1] + '?', '<p class="lg-dt-note">' + (n === 1 ? '“' + esc(list[0][P.key]) + '” and its sub-items will be removed.' : 'Their sub-items go too.') + ' You can undo this right after.</p>' +
        (hidden ? '<p class="lg-dt-note is-warn">' + hidden + ' of them are hidden by filters.</p>' : '') + (big ? '<label class="lg-dt-fl">Type ' + n + ' to delete ' + n + ' rows<input class="lg-dt-in" inputmode="numeric"></label>' : ''),
        [{ label: 'Cancel', act: 'cancel', quiet: true }, { label: 'Delete', act: 'del', danger: true, disabled: big }], function () { deleteRows(list); },
        { focus: big ? 'input' : '.is-danger', init: function (el) { var i = el.querySelector('input'), b = el.querySelector('.is-danger'); if (i) i.addEventListener('input', function () { b.disabled = i.value.trim() !== String(n); }); } });
    }
    function selected() { return rows.filter(function (r) { return st.sel[r.id]; }); }
    // Sub-items follow their parent: selecting (or clearing) a parent selects (or clears) its sub-items, wherever they
    // are (collapsed, not rendered). A parent with only some sub-items selected shows a mixed checkbox; selecting its last
    // sub-item selects it, clearing one clears it.
    function withSubs(list) { var out = []; list.forEach(function (r) { if (out.indexOf(r) < 0) out.push(r); if (r.parent == null) (model.subs[r.id] || []).forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); }); }); return out; }
    function subMixed(r) { var ss = model.subs[r.id] || []; if (!ss.length || st.sel[r.id]) return false; return ss.some(function (x) { return st.sel[x.id]; }); }
    function select(list, on, quiet) {
      var all = withSubs(list);
      all.forEach(function (r) { if (on) { if (!st.sel[r.id] && Object.keys(st.sel).length >= 500) { if (!quiet) toast('Selection is limited to 500 rows.'); on = false; return; } st.sel[r.id] = 1; } else delete st.sel[r.id]; });
      var ps = []; all.forEach(function (r) { if (r.parent != null && list.indexOf(r) >= 0) { var p = byId(r.parent); if (p && ps.indexOf(p) < 0) ps.push(p); } });
      ps.forEach(function (p) { var ss = model.subs[p.id] || []; if (ss.length && ss.every(function (x) { return st.sel[x.id]; })) st.sel[p.id] = 1; else delete st.sel[p.id]; });
      if (!on) model.groups.forEach(function (g) { if (st.gall && st.gall[g.ck] && list.some(function (r) { return g.rows.indexOf(r) >= 0 || (r.parent != null && g.rows.some(function (x) { return x.id === r.parent; })); })) delete st.gall[g.ck]; });
      st.nsel = Object.keys(st.sel).length; refreshSel();
    }
    function byId(id) { for (var i = 0; i < rows.length; i++) if (String(rows[i].id) === String(id)) return rows[i]; return null; }
    // a group's select-all stays on for rows loaded later (infinite scroll) until something in the group is cleared
    function keepGall(ck) { if (!st.gall || !st.gall[ck]) return; var g = model.groups.filter(function (x) { return x.ck === ck; })[0]; if (g) select(g.rows.slice(0, loadedOf(g)), true, true); }
    function refreshSel() {
      $$('tr.lg-dt-row', gwrap).forEach(function (tr) { var id = tr.getAttribute('data-id'), on = !!st.sel[id]; tr.classList.toggle('is-sel', on); tr.setAttribute('aria-selected', String(on)); var cb = tr.querySelector('.lg-dt-check'); if (cb) { cb.checked = on; var pr = !tr.classList.contains('is-sub') && byId(id); cb.indeterminate = !!(pr && subMixed(pr)); } });
      model.groups.forEach(function (g) { if (!g.sec) return; var cb = g.sec.querySelector('thead .lg-dt-check'); if (!cb) return; var ins = withSubs(g.rows.slice(0, loadedOf(g))), n = ins.filter(function (x) { return st.sel[x.id]; }).length; cb.checked = !!n && n === ins.length; cb.indeterminate = !!n && n < ins.length; });
      renderInfo(); renderSelbar();
    }
    function link(r) { return (o.linkBase || 'https://app.example.com/records/') + r.id; }
    function openRow(r) { if (o.onOpen) o.onOpen(r); else toast('Open “' + r[P.key] + '”'); }
    /* Copy JSON: the selected rows (sub-items included, in display order) as a pretty-printed array. Keys are column ids;
       values are raw: dates as ISO strings, lookups as { id, name }, choice / yes-no options as { label, value }.
       fields 'visible' (default): the visible columns; 'all': every column plus id (and parent for sub-items). */
    function jsonVal(c, v) {
      if (v == null || v === '') return null;
      if (c.type === 'lookup') { var nm = typeof v === 'object' ? v.name : v, hit = null; [].concat(c.lookup || []).some(function (k) { var t = lkTable(k, c); if (t && Array.isArray(t.items)) hit = t.items.map(lkNorm).filter(function (x) { return x.name === nm; })[0]; return !!hit; });
        return { id: hit && hit.id != null ? hit.id : (typeof v === 'object' && v.id != null ? v.id : nm), name: nm }; }
      if (c.type === 'choice') { var op = optOf(c, v); return { label: op ? (op.label || op.value) : String(v), value: v }; }
      if (c.type === 'bool') return { label: boolText(c, v), value: v };
      if (v instanceof Date) return v.toISOString();
      return v;
    }
    function displayOrder(list) {
      var on = {}, out = []; list.forEach(function (r) { on[r.id] = r; });
      model.groups.forEach(function (g) { g.rows.forEach(function (r) { if (on[r.id]) { out.push(r); delete on[r.id]; } (model.subs[r.id] || []).forEach(function (x) { if (on[x.id]) { out.push(x); delete on[x.id]; } }); }); });
      list.forEach(function (r) { if (on[r.id]) { out.push(r); delete on[r.id]; } });
      return out;
    }
    function selectionJSON(q) {
      var all = q && q.fields === 'all', cols = (all ? C : visCols()).filter(function (c) { return !c.sys; });
      return displayOrder(selected()).map(function (r) {
        var x = {}; if (all) { x.id = r.id; if (r.parent != null) x.parent = r.parent; }
        cols.forEach(function (c) { x[c.key] = jsonVal(c, r[c.key]); }); return x;
      });
    }
    function copySelectionJSON(q) {
      var data = selectionJSON(q || {}), n = data.length; if (!n) return Promise.resolve(data);
      return new Promise(function (res) { clip(JSON.stringify(data, null, 2), function () { toast('Copied ' + plural(n, noun).toLowerCase() + ' as JSON'); res(data); }); });
    }
    function exportCSV(list, label) {
      var cols = visCols().filter(function (c) { return !c.sys; }), q = function (s) { s = String(s == null ? '' : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      var head = (st.groupBy !== 'none' ? ['Group'] : []).concat(cols.map(function (c) { return c.label; }));
      var lines = [head.map(q).join(',')].concat(list.map(function (r) { var g = st.groupBy !== 'none' ? [model.groups.filter(function (x) { return x.key === gkey(r); }).map(function (x) { return x.name; })[0] || ''] : []; return g.concat(cols.map(function (c) { return c.type === 'currency' || c.type === 'number' ? r[c.key] : text(r, c); })).map(q).join(','); }));
      var blob = new Blob([lines.join('\n')], { type: 'text/csv' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = (label || title).toLowerCase().replace(/\W+/g, '-') + '.csv'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      toast('Exported ' + plural(list.length, ['row', 'rows']).toLowerCase() + ' as CSV');
    }
    function moveTargets() {
      var gs = model.groups.filter(function (g) { return g.key !== 'all'; });
      return (st.groupBy === 'group' ? groups.map(function (g) { return { key: g.id, name: g.name, color: g.color }; }).concat([{ key: '', name: 'No group', color: '#c4c4c4' }]) : gs);
    }
    function moveItems(list) {
      var cur = list.length === 1 ? gkey(list[0]) : null;
      return moveTargets().map(function (g) { return mi('mv:' + g.key, g.name, { icon: '<i class="lg-dt-dot" style="background:' + g.color + '"></i>', disabled: cur != null && cur === g.key }); }).join('');
    }
    function moveTo(list, k) {
      var g = model.groups.filter(function (x) { return x.key === k; })[0] || { key: k, name: k === '' ? 'No group' : (groups.filter(function (x) { return x.id === k; })[0] || {}).name, ck: st.groupBy + '|' + k };
      function go2() { moveRows(list, g); toast('Moved ' + plural(list.length, noun).toLowerCase() + ' to “' + g.name + '”', { action: 'Undo', onAction: doUndo }); }
      if (list.length > 25) setTimeout(function () { dialog('Move ' + list.length + ' rows to “' + g.name + '”?', '', [{ label: 'Cancel', act: 'cancel', quiet: true }, { label: 'Move', act: 'ok', primary: true }], go2); }); else go2();
    }
    function moveMenu(anchor, list, ret) {
      if (!groupField()) { toast('Group by board groups or a choice column to move ' + noun[1] + '.'); return; }
      openMenu(anchor, mh('Move to') + moveItems(list), 'Move to', function (a) { moveTo(list, a.slice(3)); }, { ret: ret });
    }
    /* ---------- Move to top / up / down / bottom, Move to group: the handle's tap menu, the row and group menus, Alt+keys.
       Rows move within their group (sub-items stay with their parent; a sub-item moves among its siblings), groups
       reorder groups. One undo step each, announced, saved through persist(). A column sort owns the order: the menus
       offer "Clear sort to reorder" instead. Not in the simple list. */
    function sortWords() { return st.sort.map(function (x) { return K[x.key] ? K[x.key].label : x.key; }).join(', '); }
    function rowGroup(row) { var top = row.parent != null ? rows.filter(function (x) { return x.id === row.parent; })[0] : row, k = top ? gkey(top) : null; return model.groups.filter(function (g) { return g.key === k; })[0] || null; }
    function siblings(row, g) { return row.parent != null ? (model.subs[row.parent] || []).slice() : g ? g.rows.slice() : []; }
    function whereText(w, j, n) { return w === 'top' ? 'to the top' : w === 'bottom' ? 'to the bottom' : w + ', now ' + (j + 1) + ' of ' + n; }
    function moveRowTo(row, where, q) {
      q = q || {};
      if (st.simple) return false;
      if (st.sort.length) { sortAsk(q.anchor || null); return false; }
      var g = rowGroup(row), sib = siblings(row, g), i = sib.indexOf(row), n = sib.length;
      var j = where === 'top' ? 0 : where === 'up' ? i - 1 : where === 'down' ? i + 1 : n - 1;
      if (i < 0 || j < 0 || j >= n || j === i) return false;
      if (row.parent != null) moveSub(row, sib[j], j > i);
      else moveRows([row], g, j < i ? { before: sib[j] } : { after: sib[j] });
      say(row[P.key] + ' moved ' + whereText(where, j, n) + (g && st.groupBy !== 'none' ? ' in ' + g.name : '') + '. Undo with Control Z.');
      if (q.focus !== false) setTimeout(function () { var k = navIndex('r:' + row.id); if (k >= 0) go(k, q.c != null ? q.c : 2, { exact: true }); });
      return true;
    }
    function moveSub(row, target, after) {
      var i0 = rows.indexOf(row);
      rows.splice(i0, 1); rows.splice(rows.indexOf(target) + (after ? 1 : 0), 0, row);
      pushUndo('move', function () { rows.splice(rows.indexOf(row), 1); rows.splice(Math.min(i0, rows.length), 0, row); });
      st.manual = true; refresh();
      persist({ type: 'move', rows: [row], parent: row.parent, before: after ? null : target.id, after: after ? target.id : null }, function () { st.undo.length && st.undo.pop().fn(); refresh(); });
    }
    function placeGroup(g, tg, before) {
      var oldG = groups.slice(), had = Object.prototype.hasOwnProperty.call(st.gorder, st.groupBy), oldO = had ? (st.gorder[st.groupBy] || []).slice() : null, by = st.groupBy;
      if (by === 'group' && g.board && tg.board) { groups.splice(groups.indexOf(g.board), 1); groups.splice(groups.indexOf(tg.board) + (before ? 0 : 1), 0, g.board); delete st.gorder.group; }
      else { var ks = model.groups.map(function (x) { return x.key; }).filter(function (k) { return k !== g.key; }); ks.splice(ks.indexOf(tg.key) + (before ? 0 : 1), 0, g.key); st.gorder[by] = ks; }
      function back() { groups.splice.apply(groups, [0, groups.length].concat(oldG)); if (had) st.gorder[by] = oldO; else delete st.gorder[by]; }
      pushUndo('group move', back);
      refresh();
      persist({ type: 'groupOrder', groupBy: by, order: model.groups.map(function (x) { return x.key; }) }, function () { st.undo.length && st.undo.pop().fn(); refresh(); });
    }
    function moveGroupTo(g, where) {
      if (st.simple) return false;
      var gs2 = model.groups, i = gs2.indexOf(g), n = gs2.length, j = where === 'top' ? 0 : where === 'up' ? i - 1 : where === 'down' ? i + 1 : n - 1;
      if (i < 0 || j < 0 || j >= n || j === i) return false;
      placeGroup(g, gs2[j], j < i);
      say(g.name + ' moved ' + whereText(where, j, n) + '. Undo with Control Z.');
      setTimeout(function () { var k = navIndex('title:' + g.ck); if (k >= 0) go(k, 1, { exact: true }); });
      return true;
    }
    function otherGroups(row) { var cur = gkey(row); return moveTargets().filter(function (g) { return g.key !== cur; }).map(function (g) { return mi('mv:' + g.key, g.name, { icon: '<i class="lg-dt-dot" style="background:' + g.color + '"></i>' }); }).join(''); }
    function moveSection(row, g) {
      if (st.simple) return '';
      if (row && st.sort.length) return mh('Move') + '<div class="lg-dt-mnote" role="presentation">Sorted by ' + esc(sortWords()) + '. The sort sets the order.</div>' + mi('mv-clearsort', 'Clear sort to reorder', { icon: I.sort });
      var i, n;
      if (row) { var sib = siblings(row, rowGroup(row)); i = sib.indexOf(row); n = sib.length; } else { i = model.groups.indexOf(g); n = model.groups.length; }
      var h = mh('Move') + mi('mv-top', 'Move to top', { icon: I.totop, disabled: i <= 0 }) + mi('mv-up', 'Move up', { icon: I.aup, disabled: i <= 0 }) +
        mi('mv-down', 'Move down', { icon: I.adown, disabled: i < 0 || i >= n - 1 }) + mi('mv-bottom', 'Move to bottom', { icon: I.tobot, disabled: i < 0 || i >= n - 1 });
      if (row && row.parent == null && groupField()) { var og = otherGroups(row); if (og) h += sm('Move to group', og, { icon: I.move }); }
      return h;
    }
    function moveAct(a, row, g, anchor) {
      if (!a) return false;
      if (a === 'mv-clearsort') { st.sort = []; refresh(); say('Sort cleared. Rows are in manual order.'); toast('Sort cleared. Drag a row or use Move to set the order.'); return true; }
      if (a.indexOf('mv-') === 0) { var w = a.slice(3); setTimeout(function () { if (row) moveRowTo(row, w, { anchor: anchor }); else moveGroupTo(g, w); }); return true; }
      if (a.indexOf('mv:') === 0 && row) { moveTo([row], a.slice(3)); return true; }
      return false;
    }
    function handleMenu(anchor, row, g) {
      if (st.simple) return;
      if (row && st.sort.length) { sortAsk(anchor); return; }
      var h = moveSection(row, g); if (!h) return;
      openMenu(anchor, h + '<div class="lg-dt-mhint" role="presentation">or drag to move</div>', row ? 'Move ' + row[P.key] : 'Move group ' + g.name, function (a) { moveAct(a, row, g, anchor); }, { ret: anchor, btn: anchor });
      anchor.setAttribute('aria-expanded', 'true');
    }
    function sortAsk(anchor) { // a column sort owns the order: ask before reordering
      var a = anchor && anchor.isConnected ? anchor : (st.active && elAt(navIndex(st.active.key), st.active.c)) || $('[data-tool="sort"]');
      openMenu(a, mh('Clear sort to reorder?') + '<div class="lg-dt-mnote" role="presentation">Rows are sorted by ' + esc(sortWords()) + '. Clearing the sort keeps the rows where they are now and lets you move them.</div>' +
        mi('mv-clearsort', 'Clear sort', { icon: I.sort }) + mi('mv-keep', 'Keep the sort', { icon: I.x }), 'Clear sort to reorder?', function (x) {
          if (x === 'mv-clearsort') { var order = flatRows().map(function (r) { return r.id; }); st.sort = []; applyRowOrder(order); refresh(); say('Sort cleared. Rows are in manual order.'); }
        }, { ret: a });
    }
    function rowMenu(r, anchor) {
      var actCol = C.filter(function (c) { return c.type === 'activity'; })[0], nsel = selected().length;
      var copyH = mi('copylink', 'Link', { icon: I.link }) + mi('copyid', 'Record ID', { icon: I.copy }) + mi('copytsv', 'Row as text', { icon: I.list });
      var expH = mi('exp:row', 'This ' + noun[0] + ' (CSV)', { icon: I.download }) + (nsel ? mi('exp:sel', 'Selected ' + noun[1] + ' (' + nsel + ')', { icon: I.download }) : '') + mi('exp:all', 'All shown ' + noun[1] + ' (' + model.shown + ')', { icon: I.download });
      var h = mi('open', 'Open', { icon: I.open }) + (actCol ? mi('activity', 'Activity', { icon: I.pulse, meta: String(actsOf(r).length) }) : '') +
        sm('Copy', copyH, { icon: I.copy }) +
        (r.parent != null ? mi('unsub', 'Move out of sub-items', { icon: I.sub }) : mi('addsub', 'Add sub-item', { icon: I.sub })) + mi('rename', 'Rename', { icon: I.pen }) +
        sm('Export', expH, { icon: I.download }) + (st.simple ? '' : SEP + moveSection(r)) + SEP + mi('del', 'Delete', { icon: I.trash, danger: true });
      openMenu(anchor, h, 'Row options for ' + r[P.key], function (a) {
        if (a === 'open') openRow(r);
        if (a === 'activity') setTimeout(function () { openActivity(r, anchor.closest('td')); });
        if (a === 'copylink') clip(link(r), function () { toast('Link copied.'); });
        if (a === 'copyid') clip(String(r.id), function () { toast('Record ID copied.'); });
        if (a === 'copytsv') clip(VC.filter(function (c) { return !c.sys; }).map(function (c) { return text(r, c); }).join('\t'), function () { toast('Row copied.'); });
        if (a === 'exp:row') exportCSV([r], String(r[P.key]));
        if (a === 'exp:sel') exportCSV(selected(), title + ' selection');
        if (a === 'exp:all') exportCSV(flatRows());
        if (a.indexOf('mv:') === 0 || a.indexOf('mv-') === 0) moveAct(a, r, null, anchor);
        if (a === 'addsub') { st.expanded[r.id] = 1; refresh(); setTimeout(function () { var i = navIndex('subadd:' + r.id); if (i >= 0) { go(i, 3); var inp = elAt(i, 3); inp && inp.querySelector('input').focus(); } }); }
        if (a === 'unsub') { var par = rows.filter(function (x) { return x.id === r.parent; })[0]; moveRows([r], model.groups.filter(function (g) { return g.key === gkey(par); })[0], { after: par }); }
        if (a === 'rename') setTimeout(function () { var i = navIndex('r:' + r.id); if (i >= 0) { focusActive(true); editInline(i, 3); } });
        if (a === 'del') setTimeout(function () { confirmDelete([r]); });
      }, { ret: anchor.closest('td') || anchor });
    }

    /* ---------- groups ---------- */
    // Expanding or collapsing never moves the group's header: its on-screen top is measured before the re-render and
    // restored after it (a header stuck at the top while scrolled inside the group stays at the top once collapsed, with
    // the next group right below it). The rows appear beneath it with a short fade (none with reduced motion).
    function headTop(ck) { var s = gwrap.querySelector('.lg-dt-grp[data-gi="' + gIndex(ck) + '"] > .lg-dt-gh'); return s ? s.getBoundingClientRect().top : null; }
    function gIndex(ck) { for (var i = 0; i < model.groups.length; i++) if (model.groups[i].ck === ck) return i; return -1; }
    function keepHead(ck, y0) {
      if (y0 == null || st.view !== 'table') return;
      var s = gwrap.querySelector('.lg-dt-grp[data-gi="' + gIndex(ck) + '"]'); if (!s) return;
      var y1 = s.getBoundingClientRect().top; // the header's natural (unstuck) place: the top of its section
      if (Math.abs(y1 - y0) > 0.5) { scroller.scrollTop += y1 - y0; updateWindows(); }
    }
    function toggleGroup(g, on) {
      var ck = g.ck, y0 = headTop(ck);
      st.collapsed[ck] = on == null ? !st.collapsed[ck] : on; if (!st.collapsed[ck]) delete st.collapsed[ck];
      var open = !st.collapsed[ck];
      refresh(); keepHead(ck, y0);
      if (open && !reduce) { var s = gwrap.querySelector('.lg-dt-grp[data-gi="' + gIndex(ck) + '"]'); if (s) { s.classList.add('is-reveal'); setTimeout(function () { s.classList.remove('is-reveal'); }, 220); } }
      schedule(); say(g.name + (st.collapsed[ck] ? ' collapsed' : ' expanded'));
    }
    function allGroups(coll) { model.groups.forEach(function (g) { if (coll) st.collapsed[g.ck] = true; else delete st.collapsed[g.ck]; }); refresh(); schedule(); }
    function renameGroup(g) {
      if (!g.board) return;
      var btn = g.sec && g.sec.querySelector('.lg-dt-gname'); if (!btn) return;
      var inp = document.createElement('input'); inp.className = 'lg-dt-gname is-input'; inp.value = g.name; inp.setAttribute('aria-label', 'Group name');
      btn.replaceWith(inp); inp.focus(); inp.select();
      var done = false;
      function fin(save) { if (done) return; done = true; var v = inp.value.trim(); if (save && v && v !== g.board.name) { var old = g.board.name; g.board.name = v; pushUndo('group rename', function () { g.board.name = old; }); persist({ type: 'group', group: g.board }, function () { g.board.name = old; }); } refresh(); var i = navIndex('title:' + g.ck); if (i >= 0) go(i, 1); }
      inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); fin(true); } if (e.key === 'Escape') { e.preventDefault(); fin(false); } });
      inp.addEventListener('blur', function () { fin(true); });
    }
    var SWN = ['Blue', 'Green', 'Amber', 'Red', 'Purple', 'Sky', 'Orange', 'Forest', 'Lavender', 'Brown', 'Grey', 'Pink'];
    function swatches(cur) { return mh('Group color') + '<div class="lg-dt-sw" role="group" aria-label="Group color">' + PALETTE.map(function (c, i) { return '<div role="menuitemradio" tabindex="-1" class="lg-dt-swi" data-act="color:' + c + '" aria-checked="' + (c === cur) + '" aria-label="' + SWN[i] + '" title="' + SWN[i] + '" style="--sw:' + c + '"></div>'; }).join('') + '</div>'; }
    function groupMenu(g, anchor) {
      var coll = !!st.collapsed[g.ck], board = st.groupBy === 'group' && g.board, nog = st.groupBy === 'group' && !g.board, virt = st.groupBy !== 'group' && st.groupBy !== 'none';
      var h = mh('Group');
      if (st.groupBy === 'group') h += mi('addgroup', 'Add group', { icon: I.plus });
      if (board) h += mi('rename', 'Rename group', { icon: I.pen });
      h += mi('toggle', coll ? 'Expand group' : 'Collapse group', { icon: coll ? I.right : I.down }) + mi('expandall', 'Expand all groups', { icon: I.down }) + mi('collapseall', 'Collapse all groups', { icon: I.right });
      if (board || nog || st.groupBy === 'none') h += mi('additem', 'Add item', { icon: I.plus });
      if (virt) h += mi('only', st.only ? 'Show all groups' : 'Show only this group', { icon: I.filter }) + mi('reverse', 'Reverse group order (now ' + (st.grev[st.groupBy] ? 'descending' : 'ascending') + ')', { icon: I.sort });
      if (board || virt) h += SEP + swatches(g.color);
      if (model.groups.length > 1 && !st.simple) h += SEP + moveSection(null, g);
      if (board) h += SEP + mi('delgroup', 'Delete group', { icon: I.trash, danger: true });
      openMenu(anchor, h, g.name + ' group options', function (a) {
        if (a === 'toggle') toggleGroup(g);
        if (a === 'expandall') allGroups(false);
        if (a === 'collapseall') allGroups(true);
        if (a === 'rename') setTimeout(function () { renameGroup(g); });
        if (a === 'additem') { if (st.collapsed[g.ck]) toggleGroup(g, false); setTimeout(function () { var i = navIndex('add:' + g.ck); if (i >= 0) { go(i, 3); var c = elAt(i, 3); c && c.querySelector('input').focus(); } }); }
        if (a === 'addgroup') { var ng = { id: 'g' + Date.now().toString(36), name: 'New group', color: PALETTE[groups.length % 12] }; groups.push(ng); delete st.gorder.group; refresh(); setTimeout(function () { var gg = model.groups.filter(function (x) { return x.board === ng; })[0]; gg && renameGroup(gg); }); }
        if (a === 'only') { st.only = st.only ? null : { by: st.groupBy, key: g.key, name: g.name }; refresh(); }
        if (a === 'reverse') { st.grev[st.groupBy] = !st.grev[st.groupBy]; delete st.gorder[st.groupBy]; refresh(); }
        if (a.indexOf('color:') === 0) { var col = a.slice(6); if (board) { var old = g.board.color; g.board.color = col; persist({ type: 'group', group: g.board }, function () { g.board.color = old; }); } else st.gcol[g.ck] = col; refresh(); toast('Colors saved for you.'); }
        if (a.indexOf('mv-') === 0) moveAct(a, null, g, anchor);
        if (a === 'delgroup') setTimeout(function () { dialog('Delete group “' + g.name + '”?', '<p class="lg-dt-note">Its ' + plural(g.rows.length, noun).toLowerCase() + ' stay and move to “No group”.</p>', [{ label: 'Cancel', act: 'cancel', quiet: true }, { label: 'Delete group', act: 'del', danger: true }], function () {
          var gi = groups.indexOf(g.board), moved = rows.filter(function (r) { return r.group === g.key; }); moved.forEach(function (r) { r.group = null; }); groups.splice(gi, 1);
          pushUndo('delete group', function () { groups.splice(gi, 0, g.board); moved.forEach(function (r) { r.group = g.key; }); }); refresh(); toast('Deleted group “' + g.name + '”', { action: 'Undo', onAction: doUndo }); }); });
      }, { ret: anchor });
    }

    /* ---------- toolbar menus ---------- */
    function groupByMenu(btn) {
      var h = mi('gb:none', 'No grouping', { role: 'menuitemradio', checked: st.groupBy === 'none', icon: I.list }) + (groups.length ? mi('gb:group', 'Board groups', { role: 'menuitemradio', checked: st.groupBy === 'group', icon: I.group }) : '') +
        (dueCol && !st.hidden[dueCol.key] ? mi('gb:due', 'Due status', { role: 'menuitemradio', checked: st.groupBy === 'due', icon: I.cal }) : '') + mh('Group by column') +
        visCols().filter(function (c) { return !c.sys && !c.primary && /^(choice|bool|person|lookup|unit|text)$/.test(c.type); }).map(function (c) { return mi('gb:' + c.key, c.label, { role: 'menuitemradio', checked: st.groupBy === c.key, icon: I.group }); }).join('');
      openMenu(btn, h, 'Group by', function (a) { regroup(a.slice(3)); }, { btn: btn });
    }
    function viewsMenu(btn) {
      var dirty = viewDirty();
      var h = mh('Views') + views.map(function (v, i) { return mi('view:' + i, v.name, { role: 'menuitemradio', checked: v.name === st.viewName, meta: v.name === st.viewName && dirty ? 'Modified' : '' }); }).join('') + SEP +
        mi('update', 'Update this view (columns, sort, filters)', { icon: I.bookmark, disabled: !dirty }) + mi('saveas', 'Save as my own view…', { icon: I.plus });
      openMenu(btn, h, 'Views', function (a) {
        if (a.indexOf('view:') === 0) { applyView(views[+a.slice(5)]); refresh(); schedule(); say('View ' + st.viewName); }
        if (a === 'update') saveView();
        if (a === 'saveas') setTimeout(function () { dialog('Save my view', '<label class="lg-dt-fl">View name<input class="lg-dt-in" placeholder="My view"></label>', [{ label: 'Cancel', act: 'cancel', quiet: true }, { label: 'Save', act: 'ok', primary: true }], function (x, el) {
          var n = el.querySelector('input').value.trim(); if (!n) { el.querySelector('input').setAttribute('aria-invalid', 'true'); return false; } views.push({ name: n, state: snapshot() }); st.viewName = n; refresh(); toast('Saved the view “' + n + '”'); }, { ret: btn }); });
      }, { btn: btn });
    }

    /* ---------- floating selection bar ---------- */
    function sbtn(act, icon, label, q) { return '<button type="button" class="lg-dt-sb' + (q && q.danger ? ' is-danger' : '') + '" data-sb="' + act + '"' + (q && q.menu ? ' aria-haspopup="menu" aria-expanded="false"' : '') + '>' + icon + '<span>' + label + '</span></button>'; }
    function renderSelbar() {
      if (!st.nsel || st.view !== 'table') { selbar.hidden = true; return; }
      selbar.hidden = false;
      var one = st.nsel === 1;
      selbar.innerHTML = '<span class="lg-dt-selc" aria-hidden="true">' + st.nsel + '</span><span class="lg-dt-sell">' + st.nsel + ' selected</span>' +
        (one ? sbtn('open', I.open, 'Open') : '') + sbtn('link', I.link, one ? 'Copy link' : 'Copy links') +
        (o.copyJSON === false ? '' : '<span class="lg-dt-sbsplit">' + sbtn('json', I.copy, 'Copy JSON') + '<button type="button" class="lg-dt-sbx" data-sb="jsonmenu" aria-haspopup="menu" aria-expanded="false" aria-label="Copy JSON options">' + I.down + '</button></span>') +
        sbtn('export', I.download, 'Export') +
        (groupField() ? sbtn('move', I.move, 'Move to', { menu: true }) : '') + sbtn('delete', I.trash, 'Delete', { danger: true }) +
        '<span class="lg-dt-sbsep" aria-hidden="true"></span><button type="button" class="lg-dt-ib" data-sb="clear" aria-label="Clear selection">' + I.x + '</button>';
    }
    selbar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sb]'); if (!b) return; var a = b.getAttribute('data-sb'), list = selected();
      if (a === 'open') openRow(list[0]);
      if (a === 'link') clip(list.map(link).join('\n'), function () { toast(list.length === 1 ? 'Link copied.' : list.length + ' links copied.'); });
      if (a === 'json') copySelectionJSON({ fields: 'visible' });
      if (a === 'jsonmenu') { if (reopened(b)) return; openMenu(b, mi('visible', 'Copy JSON (visible columns)') + mi('all', 'Copy JSON (all fields)'), 'Copy JSON', function (k) { copySelectionJSON({ fields: k }); }, { btn: b, ret: b }); }
      if (a === 'export') exportCSV(list, title + ' selection');
      if (a === 'move') { if (reopened(b)) return; moveMenu(b, list, b); }
      if (a === 'delete') confirmDelete(list);
      if (a === 'clear') { st.sel = {}; st.gall = {}; st.nsel = 0; refreshSel(); focusActive(true); say('Selection cleared'); }
    });

    /* ---------- grid: pointer ---------- */
    var suppress = 0, anchorSel = null;
    function itOf(el) { var n = el.closest('[data-r]'); return n ? NAV[+n.getAttribute('data-r')] : null; }
    function gOf(el) { var s = el.closest('.lg-dt-grp'); return s ? model.groups[+s.getAttribute('data-gi')] : null; }
    gwrap.addEventListener('click', function (e) {
      if (suppress > Date.now()) { e.preventDefault(); return; }
      if (e.target.closest('.lg-dt-rgrip,.lg-dt-gdrag')) { if (e.detail === 0) { var hb = e.target.closest('.lg-dt-rgrip,.lg-dt-gdrag'), hi = hb.classList.contains('lg-dt-rgrip') ? itOf(hb) : null; handleMenu(hb, hi ? hi.row : null, hi ? null : gOf(hb)); } return; } // keyboard click (Enter/Space on a focused handle)
      var t = e.target, it, g, cell = t.closest('[data-r][data-c]');
      if (t.closest('.lg-dt-inw') || t.classList.contains('is-input')) return;
      if (cell && !t.closest('input.lg-dt-add')) setActive(+cell.getAttribute('data-r'), +cell.getAttribute('data-c'), e.shiftKey);
      if ((g = gOf(t)) && t.closest('.lg-dt-gh')) {
        if (t.closest('.lg-dt-gchev')) return toggleGroup(g);
        if (t.closest('.lg-dt-gmenu')) { if (!reopened(t.closest('.lg-dt-gmenu'))) groupMenu(g, t.closest('.lg-dt-gmenu')); return; }
        if (t.closest('.lg-dt-gname')) { if (g.board) renameGroup(g); else toggleGroup(g); return; }
        if (st.collapsed[g.ck]) return toggleGroup(g);
        return;
      }
      if (t.closest('[data-act="clearall"]')) { st.filters = []; st.only = null; st.q = ''; searchIn.value = ''; refresh(); return; }
      var th = t.closest('th');
      if (th) {
        it = itOf(th); g = it && it.g;
        if (th.classList.contains('lg-dt-hs')) { var ins = g.rows.slice(0, loadedOf(g)), all = withSubs(ins).every(function (x) { return st.sel[x.id]; }); st.gall = st.gall || {}; select(ins, !all); if (!all) st.gall[g.ck] = 1; else delete st.gall[g.ck]; return; }
        var c = K[th.getAttribute('data-k')]; if (!c) return;
        if (th.classList.contains('is-ccol')) { delete st.ccol[c.key]; refresh(); return; }
        if (t.closest('.lg-dt-thm')) { var mb = t.closest('.lg-dt-thm'); if (!reopened(mb)) colMenu(c, mb); return; }
        if (!t.closest('.lg-dt-rz')) sortBy(c.key, null, e.shiftKey);
        return;
      }
      var tr = t.closest('tr'); if (!tr) return;
      it = itOf(t.closest('[data-r]') || tr.querySelector('[data-r]'));
      if (t.closest('.lg-dt-more')) return loadMore(it.g);
      if (t.closest('.lg-dt-addbtn')) { var ai = tr.querySelector('.lg-dt-add'); if (ai.value.trim()) { addItem(it.g, ai.value.trim(), it.parent); ai.value = ''; } return; }
      if (!it || it.t !== 'r') return;
      var row = it.row;
      if (st.simple) { if (t.closest('a.is-ext')) return; e.preventDefault(); if (!e.shiftKey) openRow(row); return; } // a read-only list: a row click opens it
      if (t.classList.contains('lg-dt-check')) {
        if (e.shiftKey && anchorSel) { var fr = flatVisible(), a = fr.indexOf(anchorSel), b = fr.indexOf(row); if (a >= 0 && b >= 0) select(fr.slice(Math.min(a, b), Math.max(a, b) + 1), true); else select([row], t.checked); }
        else select([row], t.checked);
        anchorSel = row; return;
      }
      if (t.closest('.lg-dt-rmenu')) { var rb = t.closest('.lg-dt-rmenu'); if (!reopened(rb)) rowMenu(row, rb); return; }
      if (t.closest('.lg-dt-exp') || t.closest('.lg-dt-subcnt')) { st.expanded[row.id] = !st.expanded[row.id]; if (!st.expanded[row.id]) delete st.expanded[row.id]; refresh(); return; }
      if (t.closest('.lg-dt-nm')) { e.preventDefault(); openRow(row); return; }
      if (t.closest('.lg-dt-lk:not(.is-ext)')) { e.preventDefault(); toast('Open ' + K[t.closest('td').getAttribute('data-c') && VC[+t.closest('td').getAttribute('data-c')].key].label + ' “' + t.textContent + '”'); return; }
      if (t.closest('.lg-dt-dx')) { var dc = VC[+t.closest('td').getAttribute('data-c')]; setValue(row, dc.key, null); return; }
      if (t.closest('a')) return;
      if (e.shiftKey) return;
      var td = t.closest('td[data-c]'); if (!td) return;
      var ci = +td.getAttribute('data-c'), col = VC[ci];
      if (col && col.type === 'activity') { openActivity(row, td); return; }
      if (t.closest('.lg-dt-pen')) { openEditor(+td.getAttribute('data-r'), ci); return; }
      if (col && !col.sys && !col.primary && !PEN_TYPES[col.type]) openEditor(+td.getAttribute('data-r'), ci);
      else if (col && PEN_TYPES[col.type] && !row[col.key]) openEditor(+td.getAttribute('data-r'), ci);
    });
    gwrap.addEventListener('dblclick', function (e) { var tr = e.target.closest('tr.lg-dt-row'); if (!tr || e.target.closest('input,button,a,.lg-dt-inw,.lg-dt-is-edit')) return; var it = itOf(tr.querySelector('[data-r]')); if (it && it.row && e.target.closest('.lg-dt-name,.lg-dt-cs,.lg-dt-cm')) openRow(it.row); });
    function flatVisible() { var out = []; model.groups.forEach(function (g) { (g.items || []).forEach(function (x) { if (x.t === 'r') out.push(x.row); }); }); return out; }
    gwrap.addEventListener('input', function (e) { if (e.target.classList.contains('lg-dt-add')) { var b = e.target.parentNode.querySelector('.lg-dt-addbtn'); b.hidden = !e.target.value.trim(); } });
    gwrap.addEventListener('contextmenu', function (e) {
      var th = e.target.closest('th[data-k]'); if (th && !th.classList.contains('is-ccol')) { e.preventDefault(); colMenu(K[th.getAttribute('data-k')], th, { x: e.clientX, y: e.clientY }); return; }
      var tr = e.target.closest('tr.lg-dt-row'); if (tr && !st.simple && !e.target.closest('a,input')) { e.preventDefault(); var it = itOf(tr.querySelector('[data-r]')); rowMenu(it.row, tr.querySelector('.lg-dt-rmenu')); }
    });

    /* ---------- grid: keyboard ---------- */
    function navMenu(it, cell) {
      if (it.t === 'head' && cell.getAttribute('data-k')) colMenu(K[cell.getAttribute('data-k')], cell);
      else if (it.t === 'r' && !st.simple) rowMenu(it.row, cell.closest('tr').querySelector('.lg-dt-rmenu'));
      else if (it.t === 'title') groupMenu(it.g, cell.parentNode.querySelector('.lg-dt-gmenu'));
    }
    function moveByKey(it, d) {
      var row = it.row, g = it.g; if (row.parent != null) { moveRowTo(row, d < 0 ? 'up' : 'down', { c: st.active ? st.active.c : 3 }); return; }
      var vis = g.rows, i = vis.indexOf(row), gi = model.groups.indexOf(g);
      if (st.sort.length && ((d < 0 && i > 0) || (d > 0 && i < vis.length - 1))) { toast('Clear the column sort to reorder rows inside a group.'); return; }
      if (d < 0 && i > 0) { moveRows([row], g, { before: vis[i - 1] }); say(row[P.key] + ' moved up, now ' + i + ' of ' + vis.length); }
      else if (d > 0 && i < vis.length - 1) { moveRows([row], g, { after: vis[i + 1] }); say(row[P.key] + ' moved down, now ' + (i + 2) + ' of ' + vis.length); }
      else { var ng = model.groups[gi + d]; if (!ng || !groupField()) return; if (d > 0 && ng.rows.length) moveRows([row], ng, { before: ng.rows[0] }); else moveRows([row], ng); say('Moved to ' + ng.name); }
      var k = navIndex('r:' + row.id); if (k >= 0) go(k, st.active.c);
    }
    function moveCol(c, d) {
      var keys = st.order.filter(function (k) { return k !== P.key && !st.hidden[k]; }), i = keys.indexOf(c.key), j = i + d; if (j < 0 || j >= keys.length) return;
      var o2 = st.order.filter(function (k) { return k !== c.key; }); o2.splice(o2.indexOf(keys[j]) + (d > 0 ? 1 : 0), 0, c.key); st.order = o2; refresh();
      var k = navIndex(st.active.key), ci = VC.indexOf(c); go(k, ci, { exact: true }); say(c.label + ' moved ' + (d < 0 ? 'left' : 'right'));
    }
    gwrap.addEventListener('keydown', function (e) {
      var t = e.target; if (t.closest('.lg-dt-inw') || t.classList.contains('is-input')) return;
      var cell = t.closest('[data-r][data-c]'); if (!cell) return;
      var r = +cell.getAttribute('data-r'), c = +cell.getAttribute('data-c'), it = NAV[r], k = e.key, mod = e.ctrlKey || e.metaKey, done = true;
      if (!it) return;
      if (t.classList.contains('lg-dt-add')) {
        if (k === 'Enter') { e.preventDefault(); if (t.value.trim()) { addItem(it.g, t.value.trim(), it.parent); t.value = ''; t.parentNode.querySelector('.lg-dt-addbtn').hidden = true; } }
        else if (k === 'Escape') { t.value = ''; t.parentNode.querySelector('.lg-dt-addbtn').hidden = true; cell.focus(); }
        else if ((k === 'ArrowUp' || k === 'ArrowDown') && !t.value) { e.preventDefault(); go(r + (k === 'ArrowUp' ? -1 : 1), c, { keepWant: true }); }
        return;
      }
      if (!st.active || st.active.key !== navKey(it) || st.active.c !== c) st.active = { key: navKey(it), c: c, want: c };
      var want = st.active.want == null ? c : st.active.want, cs = cellsOf(it), ext = e.shiftKey && it.t === 'r', col = VC[c];
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        if (e.altKey && it.t === 'r') { if (!st.simple) { if (st.sort.length) sortAsk(cell); else moveByKey(it, k === 'ArrowUp' ? -1 : 1); } }
        else if (e.altKey && it.t === 'title') moveGroupTo(it.g, k === 'ArrowUp' ? 'up' : 'down');
        else if (e.altKey && k === 'ArrowDown') navMenu(it, cell);
        else { var n = r + (k === 'ArrowDown' ? 1 : -1); if (n >= 0 && n < NAV.length) { st.active.want = want; go(n, want, { extend: ext && NAV[n].t === 'r', keepWant: true }); } }
      } else if (k === 'ArrowRight' || k === 'ArrowLeft') {
        var d = k === 'ArrowRight' ? 1 : -1;
        if (e.altKey && it.t === 'head' && col && !col.sys && !col.primary) { if (e.shiftKey) moveCol(col, d); else { st.widths[col.key] = Math.max(36, wOf(col) + d * 16); renderGrid(); say(col.label + ' ' + wOf(col) + ' pixels wide'); } }
        else { var j = cs.indexOf(c) + d; if (j >= 0 && j < cs.length) go(r, cs[j], { extend: ext, exact: true }); }
      } else if ((k === 'Home' || k === 'End') && e.altKey && (it.t === 'r' || it.t === 'title')) {
        if (it.t === 'r') moveRowTo(it.row, k === 'Home' ? 'top' : 'bottom', { anchor: cell, c: c }); else moveGroupTo(it.g, k === 'Home' ? 'top' : 'bottom');
      } else if (k === 'Home' || k === 'End') {
        if (mod) { var first = NAV.findIndex ? NAV.findIndex(function (x) { return x.t === 'r'; }) : 0; if (k === 'Home') go(first < 0 ? 0 : first, 3, { extend: ext }); else { var lr = NAV.length - 1; while (lr > 0 && NAV[lr].t !== 'r') lr--; go(lr, cellsOf(NAV[lr]).slice(-1)[0], { extend: ext }); } }
        else go(r, k === 'Home' ? cs[0] : cs[cs.length - 1], { exact: true, extend: ext });
      } else if (k === 'PageDown' || k === 'PageUp') {
        var p = Math.max(1, Math.floor((scroller.clientHeight - 80) / rowH())); go(clamp(r + (k === 'PageDown' ? p : -p), 0, NAV.length - 1), want, { keepWant: true, extend: ext });
      } else if (k === 'Enter' || k === 'F2') {
        if (it.t === 'title') { if (c === 0) toggleGroup(it.g); else if (c === 1) { if (it.g.board) renameGroup(it.g); else toggleGroup(it.g); } else navMenu(it, cell); }
        else if (it.t === 'head') { if (c === 2) cell.querySelector('input').click(); else if (st.ccol[col.key]) { delete st.ccol[col.key]; refresh(); } else if (k === 'Enter') sortBy(col.key, null, e.shiftKey); }
        else if (it.t === 'r' && st.simple) openRow(it.row);
        else if (it.t === 'r') { if (c === 0) navMenu(it, cell); else if (c === 2) { var hg = cell.querySelector('.lg-dt-rgrip'); if (hg) handleMenu(hg, it.row); else cell.querySelector('input').click(); } else if (mod && k === 'Enter') openRow(it.row); else if (!openEditor(r, c) && col.primary) openRow(it.row); }
        else if (it.t === 'more') loadMore(it.g);
        else if (it.t === 'add' || it.t === 'subadd') { var ai = cell.querySelector('input'); ai && ai.focus(); }
        else done = false;
      } else if (k === ' ') {
        if (it.t === 'r' && st.simple) done = false;
        else if (it.t === 'r') { select([it.row], !st.sel[it.row.id]); anchorSel = it.row; say(st.sel[it.row.id] ? 'Selected' : 'Not selected'); }
        else if (it.t === 'head' && c === 2) cell.querySelector('input').click();
        else if (it.t === 'title') toggleGroup(it.g);
        else if (it.t === 'more') loadMore(it.g);
        else done = false;
      } else if (k === 'Escape') { if (st.anchor) { st.anchor = null; markRange(); } else done = false; }
      else if ((k === 'Delete' || k === 'Backspace') && it.t === 'r' && col && !col.sys && editable(col) && !col.primary && !col.required && !col.owner && col.type !== 'bool') setValue(it.row, col.key, null);
      else if (k === 'ContextMenu' || (k === 'F10' && e.shiftKey)) navMenu(it, cell);
      else if (mod && (k === 'c' || k === 'C')) copyRange();
      else if (mod && (k === 'z' || k === 'Z') && !st.simple) doUndo();
      else if (mod && (k === 'a' || k === 'A') && !st.simple) { select(flatVisible(), true); say(st.nsel + ' selected'); }
      else if (k.length === 1 && !mod && !e.altKey && it.t === 'r' && col && !col.sys && editable(col) && (col.primary || /^(text|multiline|number|currency)$/.test(col.type))) { openEditor(r, c, k); }
      else done = false;
      if (done) e.preventDefault();
    });

    /* ---------- grid: drag (rows, groups, columns) and resize ---------- */
    var drag = null, ghost = null, pt = { x: 0, y: 0 };
    function clearMarks() { $$('.is-over-top,.is-over-bot,.is-over-sub,.is-drop,.is-gover-top,.is-gover-bot,.is-cover-l,.is-cover-r', gwrap).forEach(function (n) { n.classList.remove('is-over-top', 'is-over-bot', 'is-over-sub', 'is-drop', 'is-gover-top', 'is-gover-bot', 'is-cover-l', 'is-cover-r'); }); }
    gwrap.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      var t = e.target, rz = t.closest('.lg-dt-rz');
      if (rz) { e.preventDefault(); var th = rz.closest('th'), c = K[th.getAttribute('data-k')]; drag = { kind: 'rz', c: c, x0: e.clientX, w0: wOf(c), ci: VC.indexOf(c) }; root.classList.add('is-resizing'); return; }
      var hd = !st.simple && t.closest('.lg-dt-gdrag,.lg-dt-rgrip');
      if (hd) { // a drag handle: a tap opens its move menu, a real drag moves (touch: after a short press; the handle never scrolls)
        e.preventDefault(); var touch = e.pointerType !== 'mouse', it0 = hd.classList.contains('lg-dt-rgrip') ? itOf(hd) : null;
        if (it0 && !it0.row) return;
        drag = it0 ? { kind: 'row', row: it0.row, it: it0 } : { kind: 'group', g: gOf(hd) };
        assign(drag, { x0: e.clientX, y0: e.clientY, handle: hd, touch: touch, t0: Date.now(), menuOpen: reopened(hd) || (pop && pop.btn === hd) });
        return;
      }
      if (e.pointerType === 'touch' || st.simple) return; // touch scrolls; the simple list only resizes
      var gd = t.closest('.lg-dt-gdrag');
      if (gd) { e.preventDefault(); drag = { kind: 'group', g: gOf(gd), x0: e.clientX, y0: e.clientY }; return; }
      var th2 = t.closest('th.lg-dt-th');
      if (th2 && !t.closest('button') && !th2.classList.contains('is-ccol') && K[th2.getAttribute('data-k')] && !K[th2.getAttribute('data-k')].primary) { drag = { kind: 'col', c: K[th2.getAttribute('data-k')], th: th2, x0: e.clientX, y0: e.clientY }; return; }
      var tr = t.closest('tr.lg-dt-row');
      if (tr && !t.closest('a,button,input,.lg-dt-inw') && st.groupBy !== 'due' && (groupField() || st.groupBy === 'none')) { var it = itOf(tr.querySelector('[data-r]')); drag = { kind: 'row', row: it.row, it: it, x0: e.clientX, y0: e.clientY }; }
    });
    window.addEventListener('pointermove', function (e) {
      pt.x = e.clientX; pt.y = e.clientY;
      if (!drag) return;
      if (drag.kind === 'rz') { var w = Math.max(36, Math.round(drag.w0 + e.clientX - drag.x0)); st.widths[drag.c.key] = w; var W = tableWidth();
        $$('.lg-dt-t', gwrap).forEach(function (tb) { tb.style.width = W + 'px'; tb.parentNode.style.width = W + 'px'; var col = tb.querySelectorAll('col')[drag.ci]; if (col) col.style.width = w + 'px'; }); if (drag.c === P) shrinkName(); return; }
      if (!drag.on) { if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
        if (drag.touch && Date.now() - drag.t0 < 140) { drag = null; return; } // a quick swipe over a handle is not a drag
        startDrag(); if (!drag) return; }
      moveDrag(e);
    });
    function startDrag() {
      if (drag.kind === 'row' && st.sort.length) { var an = drag.handle || (gwrap.querySelector('tr[data-id="' + drag.row.id + '"] .lg-dt-rgrip')); drag = null; suppress = Date.now() + 250; sortAsk(an); return; }
      if (drag.kind === 'row') { // selected rows travel together (sub-items of a selected parent go with it anyway)
        var sl = st.sel[drag.row.id] && st.nsel > 1 ? selected().filter(function (r) { return !(r.parent != null && st.sel[r.parent]); }) : [drag.row];
        drag.list = sl.length ? sl : [drag.row];
      }
      drag.on = true; root.classList.add('is-dragging'); closePop(false);
      ghost = document.createElement('div'); ghost.className = 'lg-dt-ghost'; layer.appendChild(ghost);
      if (drag.kind === 'row') { drag.list.forEach(function (r) { $$('tr[data-id="' + r.id + '"]', gwrap).forEach(function (n) { n.classList.add('is-lifted'); }); }); ghost.style.setProperty('--gc', drag.it.g.color); say((drag.list.length > 1 ? plural(drag.list.length, noun) : drag.row[P.key]) + ' picked up. Move to a place and release, or press Escape to cancel.'); }
      if (drag.kind === 'group') { drag.g.sec.classList.add('is-lifted'); ghost.style.setProperty('--gc', drag.g.color); ghost.classList.add('is-group'); ghost.textContent = drag.g.name; }
      if (drag.kind === 'col') { ghost.className = 'lg-dt-colbox'; var r = drag.th.getBoundingClientRect(), tb = drag.th.closest('table').getBoundingClientRect(), sr = scroller.getBoundingClientRect(), rr = root.getBoundingClientRect();
        drag.dx = drag.x0 - r.left; ghost.style.width = r.width + 'px'; ghost.style.top = (r.top - rr.top) + 'px'; ghost.style.height = (Math.min(tb.bottom, sr.bottom) - r.top) + 'px'; ghost.innerHTML = '<span>' + esc(drag.c.label) + '</span>'; }
      gs.x.snap(pt.x); gs.y.snap(pt.y);
    }
    var gs = { x: S('drag'), y: S('drag') };
    function moveDrag(e) {
      clearMarks(); drag.tgt = null;
      var el = document.elementFromPoint(e.clientX, e.clientY), sec, g;
      if (!el || !gwrap.contains(el)) { if (drag.kind === 'row') ghost.textContent = drag.row[P.key]; return; }
      if (drag.kind === 'col') {
        var th = el.closest('th.lg-dt-th') || (function () { var tbl = el.closest('table'); if (!tbl) return null; var best = null; [].forEach.call(tbl.querySelectorAll('th.lg-dt-th'), function (h) { var r = h.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX < r.right) best = h; }); return best; })();
        if (!th) return; var tk = K[th.getAttribute('data-k')]; if (!tk || tk === drag.c) return;
        var r = th.getBoundingClientRect(), left = e.clientX < r.left + r.width / 2 && !tk.primary;
        $$('th[data-k="' + tk.key + '"]', gwrap).forEach(function (h) { h.classList.add(left ? 'is-cover-l' : 'is-cover-r'); });
        drag.tgt = { key: tk.key, left: left }; return;
      }
      sec = el.closest('.lg-dt-grp'); g = sec && model.groups[+sec.getAttribute('data-gi')];
      if (drag.kind === 'group') {
        if (!g || g === drag.g) return; var sr2 = sec.getBoundingClientRect(), top = e.clientY < sr2.top + Math.min(sr2.height / 2, 40);
        sec.classList.add(top ? 'is-gover-top' : 'is-gover-bot'); drag.tgt = { g: g, before: top }; return;
      }
      // rows
      var row = drag.row, multi = drag.list && drag.list.length > 1, label = multi ? plural(drag.list.length, noun) : row[P.key], tr = el.closest('tr.lg-dt-row'), act;
      var mine = tr && drag.list && drag.list.some(function (x) { return String(x.id) === tr.getAttribute('data-id'); });
      if (tr && !mine && !groupField() && itOf(tr.querySelector('[data-r]')).g !== drag.it.g) { ghost.innerHTML = '<b>' + esc(label) + '</b>'; return; }
      if (tr && !mine && multi && itOf(tr.querySelector('[data-r]')).row.parent != null) { ghost.innerHTML = '<b>' + esc(label) + '</b>'; return; }
      if (tr && !mine && multi) { var itm = itOf(tr.querySelector('[data-r]')), rrm = tr.getBoundingClientRect(), abm = e.clientY < rrm.top + rrm.height / 2; tr.classList.add(abm ? 'is-over-top' : 'is-over-bot');
        drag.tgt = abm ? { g: itm.g, before: itm.row } : { g: itm.g, after: itm.row }; act = 'Place ' + (abm ? 'above' : 'below') + ' “' + itm.row[P.key] + '”'; }
      else if (tr && !mine) {
        var it = itOf(tr.querySelector('[data-r]')), tg = it.row, nm = tr.querySelector('.lg-dt-nm') || tr.querySelector('.lg-dt-name'), nr = nm.getBoundingClientRect(), rr2 = tr.getBoundingClientRect();
        var ownSub = tg.parent === row.id, hasSubs = (model.subs[row.id] || []).length;
        if (ownSub) { ghost.textContent = label; return; }
        if (tg.parent != null) { var par = rows.filter(function (x) { return x.id === tg.parent; })[0]; if (hasSubs || !par) return; tr.classList.add('is-over-sub'); drag.tgt = { g: it.g, sub: par }; act = 'Sub-item of “' + par[P.key] + '”'; }
        else if (e.clientX - nr.left > 90 && !hasSubs) { tr.classList.add('is-over-sub'); drag.tgt = { g: it.g, sub: tg }; act = 'Make sub-item of “' + tg[P.key] + '”'; }
        else { var above = e.clientY < rr2.top + rr2.height / 2; tr.classList.add(above ? 'is-over-top' : 'is-over-bot');
          if (st.sort.length && it.g === drag.it.g && row.parent == null) { drag.tgt = { refused: true }; act = 'Clear the column sort to reorder rows'; }
          else { drag.tgt = above ? { g: it.g, before: tg } : { g: it.g, after: tg }; act = row.parent != null ? 'Move out: place next to “' + tg[P.key] + '”' : 'Place next to “' + tg[P.key] + '”, ' + (above ? 'above' : 'below'); } }
      } else if (g && (!tr) && groupField() && g !== drag.it.g || (g && el.closest('.lg-dt-gh') && groupField())) {
        sec.classList.add('is-drop'); drag.tgt = { g: g }; act = g === drag.it.g ? 'Place at the end of “' + g.name + '”' : 'Move to “' + g.name + '”';
      }
      ghost.innerHTML = '<b>' + esc(label) + '</b>' + (act ? '<span aria-hidden="true">→</span>' + esc(act) : '');
    }
    window.addEventListener('pointerup', function () {
      if (!drag) return; var d = drag; drag = null;
      root.classList.remove('is-resizing', 'is-dragging');
      if (d.kind === 'rz') { renderGrid(); suppress = Date.now() + 250; return; }
      if (!d.on) { if (d.handle && d.handle.isConnected) { suppress = Date.now() + 250; if (!d.menuOpen) { var hc = d.handle.closest('[data-r][data-c]'); if (hc) setActive(+hc.getAttribute('data-r'), +hc.getAttribute('data-c')); handleMenu(d.handle, d.kind === 'row' ? d.row : null, d.kind === 'group' ? d.g : null); } } return; }
      suppress = Date.now() + 250; clearMarks(); if (ghost) { ghost.remove(); ghost = null; }
      $$('.is-lifted', gwrap).forEach(function (n) { n.classList.remove('is-lifted'); });
      var t = d.tgt; if (!t) return;
      if (d.kind === 'col') { var o2 = st.order.filter(function (k) { return k !== d.c.key; }); o2.splice(o2.indexOf(t.key) + (t.left ? 0 : 1), 0, d.c.key); st.order = o2; refresh(); say(d.c.label + ' moved'); return; }
      if (d.kind === 'group') { placeGroup(d.g, t.g, t.before); say(d.g.name + ' moved. Undo with Control Z.'); return; }
      if (t.refused) { toast('Clear the column sort to reorder rows inside a group.'); return; }
      var ml = d.list || [d.row]; moveRows(ml, t.g, t);
      say((ml.length > 1 ? plural(ml.length, noun) : d.row[P.key]) + (t.sub ? ' is now a sub-item of ' + t.sub[P.key] : ' moved' + (t.before ? ' above ' + t.before[P.key] : t.after ? ' below ' + t.after[P.key] : ' to ' + t.g.name)) + '. Undo with Control Z.');
    });
    window.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !drag || !drag.on) return;
      e.preventDefault(); e.stopPropagation(); var d = drag; drag = null; root.classList.remove('is-dragging'); clearMarks(); if (ghost) { ghost.remove(); ghost = null; }
      $$('.is-lifted', gwrap).forEach(function (n) { n.classList.remove('is-lifted'); }); suppress = Date.now() + 250; say('Move cancelled'); void d;
    }, true);
    function ghostTick(dt) {
      if (!drag || !drag.on || !ghost) return false;
      var rr = root.getBoundingClientRect();
      gs.x.t = pt.x; gs.y.t = pt.y; gs.x.step(dt); gs.y.step(dt);
      if (drag.kind === 'col') ghost.style.left = Math.round(gs.x.x - drag.dx - rr.left) + 'px';
      else { ghost.style.left = Math.round(gs.x.x - rr.left + 12) + 'px'; ghost.style.top = Math.round(gs.y.x - rr.top + 8) + 'px'; }
      var sr = scroller.getBoundingClientRect();
      if (drag.kind !== 'col') { if (pt.y < sr.top + 50) scroller.scrollTop -= 10; else if (pt.y > sr.bottom - 50) scroller.scrollTop += 10; }
      return true;
    }

    /* ---------- the board (kanban) ---------- */
    var BC = K[boardKey], bdrag = null, lifted = null, flips = [];
    function boardRows() { var out = rows.filter(function (r) { return r.parent == null && match(r); }); if (st.sort.length) out.sort(sorter); return out; }
    function bands() {
      if (!st.swim) return [{ key: null, name: '', color: '' }];
      var b = groups.map(function (g) { return { key: g.id, name: g.name, color: g.color }; });
      if (rows.some(function (r) { return r.parent == null && !r.group; })) b.push({ key: '', name: 'No group', color: '#c4c4c4' });
      return b;
    }
    function cardHTML(r) {
      var d = dueCol ? dueOf(r) : null, owner = o.ownerKey ? r[o.ownerKey] : (C.filter(function (c) { return c.type === 'person'; })[0] ? r[C.filter(function (c) { return c.type === 'person'; })[0].key] : '');
      var g = groups.filter(function (x) { return x.id === r.group; })[0], amt = sumKey && r[sumKey] != null ? money.format(r[sumKey]) : '';
      var lab = [r[P.key], owner, amt, dueCol && r[dueCol.key] ? 'due ' + fmtLong(r[dueCol.key]) + ' (' + d.tip.toLowerCase() + ')' : '', !st.swim && g ? 'group ' + g.name : ''].filter(Boolean).join(', ');
      return '<div class="lg-dt-card" role="listitem" tabindex="-1" data-id="' + r.id + '" aria-roledescription="draggable card" aria-label="' + esc(lab) + '" aria-describedby="' + id + '-bhelp">' +
        '<div class="lg-dt-ct">' + esc(r[P.key]) + '</div>' +
        (!st.swim && g ? '<div class="lg-dt-cgrp" title="' + esc(g.name) + '"><i style="background:' + g.color + '"></i><span>' + esc(g.name) + '</span></div>' : '') +
        '<div class="lg-dt-cmeta">' + (owner ? avatar(owner, 'sm') : '') + '<span class="lg-dt-camt">' + esc(amt) + '</span>' + (dueCol && r[dueCol.key] ? dueHTML(r, dueCol) : '') + '</div></div>';
    }
    function renderBoard() {
      if (st.view !== 'board') return;
      var foc = boardEl.contains(document.activeElement) ? document.activeElement : null, focId = foc && foc.getAttribute('data-id'), focSearch = foc && foc.type === 'search';
      var list = boardRows(), lanes = BC.options || [], bs = bands(), d = dark(), byCell = {};
      list.forEach(function (r) { var li = lanes.map(function (x) { return x.value; }).indexOf(r[boardKey]); if (li < 0) return; var k = li + '|' + (st.swim ? (r.group || '') : ''); (byCell[k] = byCell[k] || []).push(r); });
      var head = lanes.map(function (op, i) {
        var n = 0, s = 0; bs.forEach(function (b) { (byCell[i + '|' + (b.key == null ? '' : b.key)] || []).forEach(function (r) { n++; s += +(r[sumKey] || 0); }); });
        return '<div class="lg-dt-lh" id="' + id + '-l' + i + '"><span class="lg-dt-ldot" style="background:' + pill(op.color || PALETTE[i % 12], d).bg + '" aria-hidden="true"></span><span class="lg-dt-lname">' + esc(op.value) + '</span><span class="lg-dt-lcount">' + n + '</span>' +
          (sumKey ? '<span class="lg-dt-lsum"><span class="lg-dt-vh">' + esc(K[sumKey].label) + ' sum </span>' + esc(money.format(s)) + '</span>' : '') + '</div>';
      }).join('');
      var grid = '';
      bs.forEach(function (b, bi) {
        if (st.swim) { var cnt = list.filter(function (r) { return (r.group || '') === b.key; }).length; grid += '<div class="lg-dt-band" style="--gc:' + b.color + ';--gink:' + inkOf(b.color, d) + '"><i aria-hidden="true"></i>' + esc(b.name) + '<span>' + plural(cnt, noun) + '</span></div>'; }
        lanes.forEach(function (op, i) {
          var key = i + '|' + (st.swim ? b.key : ''), cs = byCell[key] || [], lim = st.boardLimit[key] || (st.swim ? 6 : 30);
          grid += '<div class="lg-dt-lcell" role="list" data-lane="' + i + '" data-band="' + (b.key == null ? '' : esc(b.key)) + '" aria-label="' + esc(op.value + (st.swim ? ', ' + b.name : '')) + ', ' + plural(cs.length, noun).toLowerCase() + '">' +
            cs.slice(0, lim).map(cardHTML).join('') + (cs.length > lim ? '<button type="button" class="lg-dt-bmore" data-cell="' + esc(key) + '">Show ' + Math.min(cs.length - lim, 30) + ' more</button>' : '') + '</div>';
        });
      });
      var bc = '<div class="lg-dt-btools" data-lit="card" data-lit-frost="16" data-lit-tint="' + (d ? '-0.8' : '0.5') + '"><h3 class="lg-dt-title">' + esc(title) + '</h3><span class="lg-dt-bcount">' + (list.length === model.total ? plural(list.length, noun) : list.length + ' of ' + plural(model.total, noun)) + '</span>' +
        '<label class="lg-dt-search">' + I.search + '<input type="search" placeholder="Search" aria-label="Search ' + esc(noun[1]) + '" value="' + esc(st.q) + '" autocomplete="off"></label>' +
        (groups.length ? '<button type="button" class="lg-dt-tog" aria-pressed="' + st.swim + '">' + I.lanes + 'Swimlanes</button>' : '') + '</div>' +
        '<p class="lg-dt-vh" id="' + id + '-bhelp">Press Space to pick up the card. Arrow keys move it, Space drops it, Escape cancels.</p>' +
        '<div class="lg-dt-lanes" style="--n:' + lanes.length + '"><div class="lg-dt-lanebgs" aria-hidden="true">' + lanes.map(function (x, i) { return '<div class="lg-dt-lanebg" data-lit="card" data-lit-frost="16" data-i="' + i + '"' + (d ? ' data-lit-tint="-0.7"' : '') + '></div>'; }).join('') + '</div>' +
        '<div class="lg-dt-lhead">' + head + '</div><div class="lg-dt-lscroll" data-lit-quiet><div class="lg-dt-lgrid' + (st.swim ? ' is-swim' : '') + '">' + grid + '</div></div></div>';
      var sc = boardEl.querySelector('.lg-dt-lscroll'), keep = sc ? sc.scrollTop : 0;
      boardEl.innerHTML = bc;
      sc = boardEl.querySelector('.lg-dt-lscroll'); sc.scrollTop = keep;
      watchLanes(sc);
      boardEl.querySelector('.lg-dt-lanes').style.setProperty('--sbw', (sc.offsetWidth - sc.clientWidth) + 'px');
      var cards = $$('.lg-dt-card', boardEl), f = focId && boardEl.querySelector('.lg-dt-card[data-id="' + focId + '"]');
      (f || cards[0]) && ((f || cards[0]).tabIndex = 0);
      if (f) f.focus({ preventScroll: true });
      if (focSearch) { var si = boardEl.querySelector('input[type="search"]'); si.focus(); si.setSelectionRange(si.value.length, si.value.length); }
    }
    /* lanes load their next cards as their end nears (infinite scroll); the "Show more" button stays for keys and assistive tech */
    var laneIO = null;
    function moreCards(key, btn) {
      var lim0 = st.boardLimit[key] || (st.swim ? 6 : 30), cell = btn && btn.closest('.lg-dt-lcell'), lab = cell ? (cell.getAttribute('aria-label') || '').split(',')[0] : '';
      var had = btn && document.activeElement === btn, nBefore = cell ? cell.querySelectorAll('.lg-dt-card').length : 0;
      st.boardLimit[key] = lim0 + 30; renderBoard();
      var c2 = boardEl.querySelector('.lg-dt-lcell[data-lane="' + key.split('|')[0] + '"][data-band="' + esc(key.split('|').slice(1).join('|')) + '"]'), n = c2 ? c2.querySelectorAll('.lg-dt-card').length - nBefore : 0;
      if (had && c2) { var f = c2.querySelectorAll('.lg-dt-card')[nBefore]; if (f) { $$('.lg-dt-card[tabindex="0"]', boardEl).forEach(function (x) { x.tabIndex = -1; }); f.tabIndex = 0; f.focus({ preventScroll: true }); } }
      if (n > 0) say(n + ' more ' + (n === 1 ? noun[0] : noun[1]) + ' loaded' + (lab ? ' in ' + lab : '') + '.');
    }
    function watchLanes(sc) {
      if (laneIO) { laneIO.disconnect(); laneIO = null; }
      if (!INF || typeof IntersectionObserver !== 'function') return;
      laneIO = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting && !bdrag && st.view === 'board' && e.target.isConnected) moreCards(e.target.getAttribute('data-cell'), e.target); });
      }, { root: sc, rootMargin: '0px 0px 100% 0px' });
      if (!st.swim) $$('.lg-dt-bmore', boardEl).forEach(function (b) { laneIO.observe(b); }); // swimlanes keep their short cells until asked
    }
    function cellOf(card) { return card.closest('.lg-dt-lcell'); }
    function cellAt(lane, band) { return boardEl.querySelector('.lg-dt-lcell[data-lane="' + lane + '"][data-band="' + (band == null ? '' : band) + '"]'); }
    function cardsIn(cell, but) { return [].filter.call(cell.querySelectorAll('.lg-dt-card'), function (c) { return c !== but; }); }
    function flip(mutate) {
      var all = $$('.lg-dt-card', boardEl), before = all.map(function (c) { return c.getBoundingClientRect(); });
      mutate();
      all.forEach(function (c, i) { if (c.classList.contains('is-placeholder') && bdrag) return; var a = c.getBoundingClientRect(), dx = before[i].left - a.left, dy = before[i].top - a.top;
        if (Math.abs(dx) + Math.abs(dy) < 1) return; c.__fx = c.__fx || S('slide'); c.__fy = c.__fy || S('slide'); c.__fx.snap(dx + c.__fx.x); c.__fy.snap(dy + c.__fy.x); c.__fx.t = 0; c.__fy.t = 0; if (flips.indexOf(c) < 0) flips.push(c); wakeTick(); });
    }
    function flipTick(dt) {
      flips = flips.filter(function (c) { c.__fx.step(dt); c.__fy.step(dt); var done = still(c.__fx) && still(c.__fy); c.style.transform = done || (!Math.round(c.__fx.x) && !Math.round(c.__fy.x)) ? '' : 'translate(' + Math.round(c.__fx.x) + 'px,' + Math.round(c.__fy.x) + 'px)'; if (done) { c.__fx.snap(0); c.__fy.snap(0); } return !done && c.isConnected; });
    }
    function laneGlow(i) { $$('.lg-dt-lanebg', boardEl).forEach(function (n) { var on = +n.getAttribute('data-i') === i; if (on) { n.setAttribute('data-lit-rim', '1.7'); n.setAttribute('data-lit-refract', '18'); } else { n.removeAttribute('data-lit-rim'); n.removeAttribute('data-lit-refract'); } });
      $$('.lg-dt-lh', boardEl).forEach(function (n, k) { n.classList.toggle('is-target', k === i); }); }
    function placeAt(card, cell, idx) {
      flip(function () { var cs = cardsIn(cell, card), ref = cs[idx] || cell.querySelector('.lg-dt-bmore'); cell.insertBefore(card, ref || null); });
    }
    function commitBoard(card, revert) {
      var cell = cellOf(card), lane = +cell.getAttribute('data-lane'), band = cell.getAttribute('data-band'), row = rows.filter(function (r) { return String(r.id) === card.getAttribute('data-id'); })[0];
      var cs = cardsIn(cell, card), i = cs.length ? [].indexOf.call(cell.children, card) : 0, next = cell.children[i + 1], prev = cell.children[i - 1];
      var nextRow = next && next.classList.contains('lg-dt-card') ? rows.filter(function (r) { return String(r.id) === next.getAttribute('data-id'); })[0] : null;
      var prevRow = prev && prev.classList.contains('lg-dt-card') ? rows.filter(function (r) { return String(r.id) === prev.getAttribute('data-id'); })[0] : null;
      var val = BC.options[lane].value, oldV = row[boardKey], oldG = row.group, oldI = rows.indexOf(row);
      if (revert) return renderBoard();
      rows.splice(oldI, 1); row[boardKey] = val; if (st.swim) row.group = band || null;
      var at = nextRow ? rows.indexOf(nextRow) : prevRow ? rows.indexOf(prevRow) + 1 : rows.length; rows.splice(at, 0, row);
      function undo() { rows.splice(rows.indexOf(row), 1); row[boardKey] = oldV; row.group = oldG; rows.splice(oldI, 0, row); }
      pushUndo('move of ' + row[P.key], undo); refresh();
      persist({ type: 'move', rows: [row], key: boardKey, value: val }, undo);
      var c2 = boardEl.querySelector('.lg-dt-card[data-id="' + row.id + '"]'); if (c2) { $$('.lg-dt-card[tabindex="0"]', boardEl).forEach(function (n) { n.tabIndex = -1; }); c2.tabIndex = 0; c2.focus({ preventScroll: true }); }
      say(row[P.key] + ' dropped in ' + val + (st.swim ? ', ' + (groups.filter(function (g) { return g.id === row.group; })[0] || { name: 'No group' }).name : '') + '.');
    }
    function where(card) { var cell = cellOf(card), cs = cardsIn(cell); return cell.getAttribute('aria-label').split(',').slice(0, st.swim ? 2 : 1).join(',') + ', position ' + (cs.indexOf(card) + 1) + ' of ' + cs.length; }
    boardEl.addEventListener('keydown', function (e) {
      var card = e.target.closest('.lg-dt-card'); if (!card) return;
      var cell = cellOf(card), lane = +cell.getAttribute('data-lane'), band = cell.getAttribute('data-band'), bs = bands().map(function (b) { return b.key == null ? '' : b.key; }), bi = bs.indexOf(band), cs = cardsIn(cell), i = cs.indexOf(card), k = e.key, n;
      var dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k];
      if (lifted) {
        if (dir) { e.preventDefault();
          if (dir[0]) { n = cellAt(lane + dir[0], band); if (n) placeAt(card, n, Math.min(i, cardsIn(n, card).length)); }
          else if (i + dir[1] >= 0 && i + dir[1] < cs.length) placeAt(card, cell, i + dir[1]);
          else if (st.swim && bs[bi + dir[1]] != null) { n = cellAt(lane, bs[bi + dir[1]]); if (n) placeAt(card, n, dir[1] > 0 ? 0 : cardsIn(n, card).length); }
          laneGlow(+cellOf(card).getAttribute('data-lane')); card.focus({ preventScroll: true }); card.scrollIntoView({ block: 'nearest' }); say(where(card)); }
        else if (k === ' ' || k === 'Enter') { e.preventDefault(); var c = lifted; lifted = null; card.classList.remove('is-held'); laneGlow(-1); commitBoard(c); }
        else if (k === 'Escape' || k === 'Tab') { e.preventDefault(); lifted = null; laneGlow(-1); renderBoard(); var b = boardEl.querySelector('.lg-dt-card[data-id="' + card.getAttribute('data-id') + '"]'); b && b.focus(); say('Move cancelled.'); }
        return;
      }
      if (dir) { e.preventDefault(); var t = null;
        if (dir[1]) { t = cs[i + dir[1]]; if (!t && st.swim) { for (var j = bi + dir[1]; j >= 0 && j < bs.length && !t; j += dir[1]) { var c3 = cardsIn(cellAt(lane, bs[j])); t = dir[1] > 0 ? c3[0] : c3[c3.length - 1]; } } }
        else { for (var l = lane + dir[0]; cellAt(l, band) && !t; l += dir[0]) { var c4 = cardsIn(cellAt(l, band)); t = c4[Math.min(i, c4.length - 1)]; } }
        if (t) { card.tabIndex = -1; t.tabIndex = 0; t.focus(); } }
      else if (k === ' ' || k === 'Enter') { e.preventDefault(); lifted = card; card.classList.add('is-held'); laneGlow(lane); say('Picked up ' + card.querySelector('.lg-dt-ct').textContent + '. ' + where(card) + '. Arrow keys move it, Space drops it, Escape cancels.'); }
      else if (k === 'Home' || k === 'End') { e.preventDefault(); var t2 = k === 'Home' ? cs[0] : cs[cs.length - 1]; if (t2) { card.tabIndex = -1; t2.tabIndex = 0; t2.focus(); } }
    });
    boardEl.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('.lg-dt-tog')) { st.swim = !st.swim; refresh(); boardEl.querySelector('.lg-dt-tog').focus(); say(st.swim ? 'Swimlanes on' : 'Swimlanes off'); return; }
      var m = t.closest('.lg-dt-bmore'); if (m) { moreCards(m.getAttribute('data-cell'), m); return; }
      var card = t.closest('.lg-dt-card'); if (card && bsup < Date.now()) { $$('.lg-dt-card[tabindex="0"]', boardEl).forEach(function (n) { n.tabIndex = -1; }); card.tabIndex = 0; card.focus(); }
    });
    var bsearchT = 0;
    boardEl.addEventListener('input', function (e) { if (e.target.type === 'search') { var v = e.target.value; clearTimeout(bsearchT); bsearchT = setTimeout(function () { st.q = v.trim().length >= 2 ? v.trim() : ''; searchIn.value = v; refresh(); }, 300); } });
    var bsup = 0, bp = { x: 0, y: 0, vx: 0 }, bgs = { x: S('drag'), y: S('drag'), tilt: S('hoverX'), lift: S('press') };
    boardEl.addEventListener('pointerdown', function (e) {
      var card = e.target.closest('.lg-dt-card'); if (!card || e.button !== 0 || lifted) return;
      bdrag = { card: card, x0: e.clientX, y0: e.clientY, on: false, touch: e.pointerType === 'touch', id: e.pointerId };
      if (bdrag.touch) bdrag.timer = setTimeout(function () { if (bdrag && !bdrag.on) bStart(); }, 260);
    });
    function bStart() {
      var card = bdrag.card, r = card.getBoundingClientRect(), rr = root.getBoundingClientRect();
      bdrag.on = true; bdrag.dx = bdrag.x0 - r.left; bdrag.dy = bdrag.y0 - r.top;
      var g = card.cloneNode(true); g.className = 'lg-dt-card is-ghost'; g.removeAttribute('tabindex'); g.removeAttribute('role'); g.setAttribute('aria-hidden', 'true'); g.style.width = r.width + 'px'; layer.appendChild(g); bdrag.ghost = g;
      card.classList.add('is-placeholder'); root.classList.add('is-dragging');
      bgs.x.snap(r.left - rr.left); bgs.y.snap(r.top - rr.top); bgs.lift.t = 1; bgs.tilt.snap(0);
      laneGlow(+cellOf(card).getAttribute('data-lane'));
    }
    window.addEventListener('pointermove', function (e) {
      if (!bdrag || e.pointerId !== bdrag.id) return;
      var dist = Math.hypot(e.clientX - bdrag.x0, e.clientY - bdrag.y0);
      if (!bdrag.on) { if (bdrag.touch) { if (dist > 8) { clearTimeout(bdrag.timer); bdrag = null; } return; } if (dist < 6) return; bStart(); }
      bp.vx = bp.vx * 0.7 + (e.clientX - bp.x) * 0.3; bp.x = e.clientX; bp.y = e.clientY;
      var under = document.elementFromPoint(e.clientX, e.clientY), cell = under && under.closest('.lg-dt-lcell');
      if (!cell) { var lh = under && under.closest('.lg-dt-lh'); if (lh) cell = cellAt([].indexOf.call(lh.parentNode.children, lh), st.swim ? bands()[0].key : ''); }
      if (cell) { var cs = cardsIn(cell, bdrag.card), idx = cs.length; for (var i = 0; i < cs.length; i++) { var q = cs[i].getBoundingClientRect(), fy = cs[i].__fy ? cs[i].__fy.x : 0; if (e.clientY < q.top - fy + q.height / 2) { idx = i; break; } }
        var cur = cellOf(bdrag.card), ci = cardsIn(cur).indexOf(bdrag.card);
        if (cell !== cur || idx !== ci) placeAt(bdrag.card, cell, idx);
        laneGlow(+cell.getAttribute('data-lane')); }
      var sc = boardEl.querySelector('.lg-dt-lscroll').getBoundingClientRect(), s2 = boardEl.querySelector('.lg-dt-lscroll');
      if (e.clientY < sc.top + 40) s2.scrollTop -= 8; else if (e.clientY > sc.bottom - 40) s2.scrollTop += 8;
    });
    root.addEventListener('touchmove', function (e) { if (bdrag && bdrag.on) e.preventDefault(); }, { passive: false }); // perf: scoped to the grid (a document-level blocking touch listener makes every touch scroll wait for the main thread)
    window.addEventListener('pointerup', function (e) {
      if (!bdrag || e.pointerId !== bdrag.id) return; var d = bdrag; clearTimeout(d.timer);
      if (!d.on) { bdrag = null; return; }
      bsup = Date.now() + 200; d.drop = true; // the ghost springs home, then the move commits
      var r = d.card.getBoundingClientRect(), rr = root.getBoundingClientRect(); d.home = [r.left - rr.left, r.top - rr.top]; bgs.lift.t = 0;
    });
    function boardTick(dt) {
      flipTick(dt);
      if (!bdrag || !bdrag.on) return flips.length > 0;
      var rr = root.getBoundingClientRect(), g = bdrag.ghost;
      if (bdrag.drop) { bgs.x.t = bdrag.home[0]; bgs.y.t = bdrag.home[1]; } else { bgs.x.t = bp.x - rr.left - bdrag.dx; bgs.y.t = bp.y - rr.top - bdrag.dy; }
      bgs.tilt.t = bdrag.drop ? 0 : clamp(bp.vx * 0.6, -6, 6);
      bgs.x.step(dt); bgs.y.step(dt); bgs.tilt.step(dt); bgs.lift.step(dt);
      g.style.transform = 'translate(' + Math.round(bgs.x.x) + 'px,' + Math.round(bgs.y.x) + 'px)'; // whole pixels: the card's text stays crisp
      g.style.boxShadow = '0 ' + Math.round(8 + 14 * bgs.lift.x) + 'px ' + Math.round(18 + 22 * bgs.lift.x) + 'px -10px rgb(0 0 0 / ' + (0.18 + 0.14 * bgs.lift.x).toFixed(2) + ')';
      if (bdrag.drop && Math.hypot(bgs.x.x - bdrag.home[0], bgs.y.x - bdrag.home[1]) < 1.5) { var d = bdrag; bdrag = null; g.remove(); root.classList.remove('is-dragging'); d.card.classList.remove('is-placeholder'); laneGlow(-1); commitBoard(d.card); }
      return true;
    }

    /* ---------- activity: a timeline per record ----------
       Side panel (frosted glass, role=complementary) that pushes the grid panel aside so no text ever sits under glass;
       pop-out makes it a full-stage dialog; under 560px it is a modal bottom sheet (opaque). */
    var ACT = o.activities || {}, actCol = C.filter(function (c) { return c.type === 'activity'; })[0];
    var ATYPES = [['comment', 'Comments', 'Comment', I.comment, '#0086c0'], ['note', 'Notes', 'Note', I.note, '#a25ddc'], ['email', 'Emails', 'Email', I.mail, '#579bfc'], ['call', 'Calls', 'Call', I.phone, '#00c875'],
      ['meeting', 'Meetings', 'Meeting', I.meet, '#fdab3d'], ['task', 'Tasks', 'Task', I.task, '#037f4c'], ['change', 'Changes', 'Change', I.change, '#9d99ff']];
    var ATBY = {}; ATYPES.forEach(function (t) { ATBY[t[0]] = t; });
    var DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var NOW0 = o.now ? Date.parse(o.now + ':00Z') : Date.parse(TODAY + 'T' + new Date().toTimeString().slice(0, 5) + ':00Z'), LOAD0 = Date.now();
    function nowMs() { return NOW0 + (Date.now() - LOAD0); }
    function atMs(s) { return Date.parse(s.length === 10 ? s + 'T00:00:00Z' : s.slice(0, 16) + ':00Z'); }
    function atIso(ms) { return new Date(ms).toISOString().slice(0, 16); }
    function actsOf(r) { var l = ACT[r.id]; if (!l) l = ACT[r.id] = []; return l; }
    function syncCount(r) { if (actCol) r[actCol.key] = actsOf(r).length; }
    if (actCol) rows.forEach(function (r) { actsOf(r).sort(function (a, b) { return atMs(b.at) - atMs(a.at); }); syncCount(r); });
    var aid = 0;
    function clock(ms) { var d = new Date(ms), h = d.getUTCHours(), m = d.getUTCMinutes(); return ((h + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h < 12 ? 'AM' : 'PM'); }
    function absTime(ms) { var d = new Date(ms); return DOW[d.getUTCDay()] + ', ' + MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear() + ' at ' + clock(ms); }
    function relTime(ms) {
      var s = Math.round((nowMs() - ms) / 1000);
      if (s < 60) return 'Just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' h ago';
      var days = Math.round((atMs(atIso(nowMs()).slice(0, 10)) - atMs(atIso(ms).slice(0, 10))) / 864e5);
      if (days === 1) return 'Yesterday, ' + clock(ms); if (days < 7) return days + ' days ago';
      return fmtDate(atIso(ms).slice(0, 10));
    }
    function dayLabel(ms) {
      var d = atIso(ms).slice(0, 10), t = atIso(nowMs()).slice(0, 10), n = Math.round((atMs(t) - atMs(d)) / 864e5);
      return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : fmtDate(d);
    }
    function valText(c, v) { var f = {}; f[c.key] = v; return text(f, c) || 'blank'; }
    function logChange(row, key, from, to) {
      if (!actCol || key === actCol.key || !K[key]) return null;
      var e = { id: 'n' + (++aid), type: 'change', at: atIso(nowMs()), by: me || 'You', field: K[key].label, from: valText(K[key], from), to: valText(K[key], to) };
      actsOf(row).unshift(e); syncCount(row); if (A && A.row === row) drawFeed(); return e;
    }
    function unlog(row, e) { if (!e) return; var l = actsOf(row), i = l.indexOf(e); if (i >= 0) { l.splice(i, 1); syncCount(row); if (A && A.row === row) drawFeed(); } }

    var actEl = $('.lg-dt-act'), A = null, aS = S('slide'), aOpen = false;
    function actMode() { return root.clientWidth < 560 ? 'sheet' : A && A.full ? 'full' : 'side'; }
    function sideW() { return Math.round(Math.min(360, Math.max(280, root.clientWidth * 0.46))); }
    function openActivity(row, td) {
      if (!actCol || !row) return;
      if (pop) closePop(false);
      var ci = VC.indexOf(actCol);
      mentionClose(); recClose();
      A = { row: row, type: 'all', q: '', full: A ? A.full : false, ret: { id: row.id, c: ci >= 0 ? ci : 3 }, fresh: null, kind: 'comment', mail: null };
      actEl.innerHTML =
        '<div class="lg-dt-ah"><div class="lg-dt-aht"><p class="lg-dt-ak">' + I.pulse + 'Activity</p><h2 id="' + id + '-ah" tabindex="-1">' + esc(row[P.key]) + '</h2></div>' +
          '<button type="button" class="lg-dt-ib" data-a="full" aria-pressed="false" aria-label="Expand to full view" title="Expand">' + I.expand + '</button>' +
          '<button type="button" class="lg-dt-ib" data-a="close" aria-label="Close activity" title="Close (Esc)">' + I.x + '</button></div>' +
        '<form class="lg-dt-acomp" novalidate><div class="lg-dt-akind" role="radiogroup" aria-label="Add a"><button type="button" role="radio" data-kind="comment" aria-checked="true">' + I.comment + 'Comment</button><button type="button" role="radio" data-kind="note" aria-checked="false" tabindex="-1">' + I.note + 'Note</button></div>' +
          '<label class="lg-dt-vh" for="' + id + '-anote">Add a comment</label>' +
          '<textarea id="' + id + '-anote" rows="2" aria-autocomplete="list" aria-expanded="false" placeholder="Add a comment… Type @ to mention"></textarea>' +
          '<div class="lg-dt-acrow"><span class="lg-dt-akb" aria-hidden="true">Ctrl+Enter to post</span><button type="submit" class="lg-dt-btn is-primary" disabled>' + I.send + 'Post</button></div></form>' +
        '<div class="lg-dt-achips" role="group" aria-label="Show activity of type"></div>' +
        '<label class="lg-dt-psearch lg-dt-asearch">' + I.search + '<input type="search" placeholder="Search activity" aria-label="Search activity" autocomplete="off"></label>' +
        '<div class="lg-dt-ascroll"><div class="lg-dt-feed" role="feed" aria-labelledby="' + id + '-ah" aria-busy="false"></div></div>';
      actEl.hidden = false; root.classList.add('has-act');
      drawChips(); drawFeed(); layoutAct(true);
      var h = actEl.querySelector('h2'); h.focus({ preventScroll: true });
      say('Activity for ' + row[P.key] + ', ' + plural(actsOf(row).length, ['entry', 'entries']).toLowerCase());
    }
    function closeActivity(refocus) {
      if (!A) return; var ret = A.ret; mentionClose(); recClose(); A = null;
      var m = actMode(); aS.t = 0; aOpen = false; root.classList.remove('is-act-full');
      [panel, $('.lg-dt-top')].forEach(function (n) { n.removeAttribute('inert'); n.style.visibility = ''; });
      if (scrim) { scrim.remove(); scrim = null; }
      run(actTick);
      if (refocus !== false && st.view === 'table') { var i = navIndex('r:' + ret.id); if (i >= 0) { st.active = { key: 'r:' + ret.id, c: ret.c }; focusActive(); } }
    }
    var scrim = null;
    function layoutAct(first) {
      if (!A) return;
      var m = actMode(), W = sideW();
      actEl.className = 'lg-dt-act is-' + m;
      actEl.setAttribute('role', m === 'side' ? 'complementary' : 'dialog');
      actEl.setAttribute('aria-labelledby', id + '-ah');
      if (m === 'side') actEl.removeAttribute('aria-modal'); else actEl.setAttribute('aria-modal', 'true');
      if (m === 'sheet') actEl.removeAttribute('data-lit'); else { actEl.setAttribute('data-lit', 'card'); actEl.setAttribute('data-lit-frost', '16'); }
      var fb = actEl.querySelector('[data-a="full"]'); fb.hidden = m === 'sheet';
      fb.setAttribute('aria-pressed', String(m === 'full')); fb.setAttribute('aria-label', m === 'full' ? 'Back to side panel' : 'Expand to full view'); fb.title = m === 'full' ? 'Back to side panel' : 'Expand'; fb.innerHTML = m === 'full' ? I.shrink : I.expand;
      root.classList.toggle('is-act-full', m === 'full');
      [panel, $('.lg-dt-top')].forEach(function (n) { if (m === 'full') { n.setAttribute('inert', ''); if (n === panel) n.style.visibility = 'hidden'; } else { n.removeAttribute('inert'); n.style.visibility = ''; } });
      if (m === 'sheet' && !scrim) { scrim = document.createElement('div'); scrim.className = 'lg-dt-ascrim'; scrim.addEventListener('pointerdown', function () { closeActivity(); }); root.insertBefore(scrim, actEl); }
      if (m !== 'sheet' && scrim) { scrim.remove(); scrim = null; }
      actEl.style.setProperty('--lg-dt-aw', W + 'px');
      A.W = W; if (first) aS.snap(0); aS.t = 1; aOpen = true;
      run(actTick);
    }
    function actTick(dt) { // whole pixels only; the panel never scales
      aS.step(dt); var p = aS.x, m = A ? actMode() : (actEl.className.indexOf('is-sheet') >= 0 ? 'sheet' : 'side'), W = A ? A.W : sideW(), done = still(aS);
      if (done) aS.snap(aS.t), p = aS.t;
      if (m === 'side' || m === 'full') {
        var push = m === 'full' ? 0 : Math.round(clamp(p, 0, 1.2) * (W + 10));
        panel.style.marginRight = (m === 'side' ? push : 0) + 'px';
        actEl.style.transform = 'translateX(' + Math.round((1 - p) * (W + 24)) + 'px)';
      } else { panel.style.marginRight = ''; actEl.style.transform = 'translateY(' + Math.round((1 - p) * (actEl.offsetHeight + 16)) + 'px)'; }
      if (done && !aOpen) { actEl.hidden = true; actEl.style.transform = ''; panel.style.marginRight = ''; root.classList.remove('has-act'); actEl.innerHTML = ''; }
      if (st.view === 'table') updateWindows();
      return !done;
    }
    function drawChips() {
      var l = actsOf(A.row), cnt = { all: l.length }; l.forEach(function (e) { cnt[e.type] = (cnt[e.type] || 0) + 1; });
      actEl.querySelector('.lg-dt-achips').innerHTML = [['all', 'All']].concat(ATYPES).map(function (t) {
        return '<button type="button" class="lg-dt-achip" data-t="' + t[0] + '" aria-pressed="' + (A.type === t[0]) + '">' + t[1] + ' <span>' + (cnt[t[0]] || 0) + '</span></button>'; }).join('');
    }
    function entryHTML(e, i, n) {
      var T = ATBY[e.type] || ATBY.note, ms = atMs(e.at), eid = id + '-a' + e.id, d = dark(), ink = inkOf(T[4], d), body = '';
      var verb = { comment: 'commented', note: 'added a note', email: e.out ? 'sent an email' + ((e.to || []).length ? ' to ' + e.to[0] + (e.to.length > 1 ? ' +' + (e.to.length - 1) : '') : '') : 'sent an email', call: 'logged a call', meeting: 'held a meeting', task: e.done ? 'completed a task' : 'created a task', change: 'changed ' + (e.field || 'a field') }[e.type];
      if (e.type === 'comment') body = commentBody(e);
      else if (e.type === 'email') body = '<p class="lg-dt-asub"><button type="button" class="lg-dt-amail" data-a="mail" data-eid="' + esc(e.id) + '" aria-label="Open email: ' + esc(e.subject || '(no subject)') + '">' + esc(e.subject || '(no subject)') + '</button>' + ((e.attachments || []).length ? ' <span class="lg-dt-aatt">' + I.clip + e.attachments.length + '<span class="lg-dt-vh"> attachments</span></span>' : '') + ((e.thread || []).length ? ' <span>· ' + plural(e.thread.length + 1, ['message', 'messages']).toLowerCase() + '</span>' : '') + '</p>' + (e.text ? '<p class="lg-dt-atx">' + esc(String(e.text).slice(0, 180)) + '</p>' : '');
      else if (e.type === 'change') body = '<p class="lg-dt-achg"><span class="lg-dt-afld">' + esc(e.field) + ':</span> <span class="lg-dt-aold">' + esc(e.from) + '</span> <span aria-hidden="true">→</span><span class="lg-dt-vh"> to </span> <b>' + esc(e.to) + '</b></p>';
      else body = (e.subject ? '<p class="lg-dt-asub">' + esc(e.subject) + (e.dur ? ' <span>· ' + esc(e.dur) + '</span>' : '') + '</p>' : '') + (e.text ? '<p class="lg-dt-atx">' + esc(e.text) + '</p>' : '');
      return '<article class="lg-dt-ae" tabindex="' + (i ? -1 : 0) + '" data-id="' + esc(e.id) + '" aria-posinset="' + (i + 1) + '" aria-setsize="' + n + '" aria-labelledby="' + eid + '-h" aria-describedby="' + eid + '-b">' +
        '<span class="lg-dt-ai" style="--ac:' + T[4] + ';color:' + ink + '" aria-hidden="true">' + T[3] + '</span>' +
        '<div class="lg-dt-aeb"><div class="lg-dt-aeh">' + avatar(e.by, 'sm') + '<span id="' + eid + '-h" class="lg-dt-aw"><b>' + esc(e.by) + '</b> ' + verb + '<span class="lg-dt-vh">, ' + esc(absTime(ms)) + '</span></span>' +
        '<time datetime="' + esc(e.at) + '" title="' + esc(absTime(ms)) + '">' + esc(relTime(ms)) + '</time></div><div id="' + eid + '-b">' + body + '</div></div></article>';
    }
    function drawFeed() {
      if (!A) return;
      var q = A.q.toLowerCase(), l = actsOf(A.row).filter(function (e) {
        if (A.type !== 'all' && e.type !== A.type) return false;
        return !q || [e.by, e.text, e.subject, e.field, e.from, e.to, (ATBY[e.type] || [])[2]].concat((e.replies || []).map(function (x) { return x.by + ' ' + x.text; })).join(' ').toLowerCase().indexOf(q) >= 0;
      }), h = '', day = null;
      l.forEach(function (e, i) { var dl = dayLabel(atMs(e.at)); if (dl !== day) { day = dl; h += '<div class="lg-dt-aday" aria-hidden="true"><span>' + esc(dl) + '</span></div>'; } h += entryHTML(e, i, l.length); });
      if (!l.length) h = '<p class="lg-dt-anone">' + (actsOf(A.row).length ? 'No activity matches.' : 'No activity yet. Add the first note above.') + '</p>';
      var feed = actEl.querySelector('.lg-dt-feed'); feed.innerHTML = h; drawChips();
      if (A.fresh) { var n = feed.querySelector('.lg-dt-ae[data-id="' + A.fresh + '"]'); A.fresh = null; if (n) slideIn(n); }
    }
    function slideIn(n) { // a new note eases down into place on whole pixels
      var s = S('slide', -18); s.t = 0; n.style.transform = 'translateY(-18px)'; n.style.opacity = '0';
      run(function (dt) { s.step(dt); var y = Math.round(s.x), done = still(s); n.style.transform = done ? '' : 'translateY(' + y + 'px)'; n.style.opacity = done ? '' : String(clamp(1 + s.x / 18, 0, 1).toFixed(2)); return !done; });
    }
    function postNote() {
      if (!A) return; var ta = actEl.querySelector('textarea'), v = ta.value.trim(); if (!v) { ta.focus(); return; }
      var row = A.row, kind = A.kind === 'note' ? 'note' : 'comment', e = { id: 'n' + (++aid), type: kind, at: atIso(nowMs()), by: me || 'You', text: v };
      if (kind === 'comment') { e.mentions = mentionsIn(v); e.replies = []; } mentionClose();
      actsOf(row).unshift(e); syncCount(row);
      ta.value = ''; actEl.querySelector('.lg-dt-acomp [type="submit"]').disabled = true;
      if (A.type !== 'all' && A.type !== kind) A.type = 'all';
      if (A.q) { A.q = ''; actEl.querySelector('.lg-dt-asearch input').value = ''; }
      A.fresh = e.id; drawFeed(); actEl.querySelector('.lg-dt-ascroll').scrollTop = 0;
      if (st.view === 'table') renderGrid();
      say((kind === 'comment' ? 'Comment' : 'Note') + ' posted. ' + plural(actsOf(row).length, ['entry', 'entries']));
      persist({ type: 'activity', row: row, entry: e }, function () { var l = actsOf(row), i = l.indexOf(e); if (i >= 0) l.splice(i, 1); syncCount(row); drawFeed(); });
      emit(kind, row, e);
      ta.focus();
    }
    actEl.addEventListener('click', function (e) {
      if (!A) return;
      if (A.mail && mailClick(e)) return;
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-kind')) { A.kind = b.getAttribute('data-kind'); $$('[data-kind]', actEl).forEach(function (x) { var on = x === b; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; });
        var ta0 = actEl.querySelector('.lg-dt-acomp textarea'); ta0.placeholder = A.kind === 'note' ? 'Write a note…' : 'Add a comment… Type @ to mention'; actEl.querySelector('label[for="' + id + '-anote"]').textContent = A.kind === 'note' ? 'Add a note' : 'Add a comment'; ta0.focus(); return; }
      if (b.getAttribute('data-a') === 'mail') { openMail(b.getAttribute('data-eid')); return; }
      if (b.classList.contains('lg-dt-alink')) { commentAction(b); return; }
      if (b.getAttribute('data-a') === 'close') closeActivity();
      else if (b.getAttribute('data-a') === 'full') { A.full = !A.full; layoutAct(); b.focus(); say(A.full ? 'Activity expanded' : 'Activity in side panel'); }
      else if (b.classList.contains('lg-dt-achip')) { A.type = b.getAttribute('data-t'); drawFeed(); b = actEl.querySelector('.lg-dt-achip[data-t="' + A.type + '"]'); b && b.focus(); say(actEl.querySelectorAll('.lg-dt-ae').length + ' shown'); }
    });
    actEl.addEventListener('submit', function (e) { if (e.target.classList.contains('lg-dt-amini')) return; e.preventDefault(); if (e.target.classList.contains('lg-dt-mcomp')) sendMail(); else postNote(); });
    var aqT = 0;
    actEl.addEventListener('input', function (e) {
      if (!A) return;
      if (e.target.tagName === 'TEXTAREA') { if (e.target.closest('.lg-dt-acomp')) actEl.querySelector('.lg-dt-acomp [type="submit"]').disabled = !e.target.value.trim(); if (A.kind !== 'note' || !e.target.closest('.lg-dt-acomp')) mentionCheck(e.target); }
      if (e.target.closest('.lg-dt-rcp')) { var er = actEl.querySelector('.lg-dt-merr'); if (er) er.hidden = true; recSuggest(e.target); }
      if (e.target.closest('.lg-dt-mlinkrow')) e.target.removeAttribute('aria-invalid');
      if (e.target.type === 'search') { var v = e.target.value; clearTimeout(aqT); aqT = setTimeout(function () { if (A) { A.q = v.trim(); drawFeed(); } }, 200); }
    });
    actEl.addEventListener('keydown', function (e) {
      if (!A) return;
      if (mentionKeys(e)) return;
      if (e.target.hasAttribute && e.target.hasAttribute('data-kind') && /^Arrow(Left|Right|Up|Down)$/.test(e.key)) { e.preventDefault(); var ks = $$('[data-kind]', actEl), nk = ks[(ks.indexOf(e.target) + 1) % ks.length]; nk.click(); nk.focus(); return; }
      var rin = e.target.closest('.lg-dt-rcp') && e.target.tagName === 'INPUT' ? e.target : null;
      if (rin) { var rf = rin.closest('.lg-dt-rcp').getAttribute('data-f');
        if (rec && rec.input === rin && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); rec.i = (rec.i + (e.key === 'ArrowDown' ? 1 : -1) + rec.items.length) % rec.items.length; recSuggest(rin); return; }
        if (e.key === 'Enter' || e.key === ',' || e.key === ';' || (e.key === 'Tab' && rin.value.trim())) { if (rin.value.trim() || e.key === 'Enter') { e.preventDefault(); var pickN = rec && rec.input === rin ? rec.items[rec.i].name : rin.value; recClose(); if (pickN && pickN.trim()) recAdd(rf, pickN); } return; }
        if (e.key === 'Backspace' && !rin.value && A.mail.comp[rf].length) { e.preventDefault(); syncComp(); var gone = A.mail.comp[rf].pop(); drawComposer(); var ri2 = actEl.querySelector('.lg-dt-rcp[data-f="' + rf + '"] input'); ri2 && ri2.focus(); say(gone + ' removed'); return; }
        if (e.key === 'Escape' && rec) { e.preventDefault(); e.stopPropagation(); recClose(); return; }
      }
      if (e.target.closest('.lg-dt-mlinkrow') && e.key === 'Enter') { e.preventDefault(); addLink(); return; }
      if (A.mail && e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.closest('.lg-dt-mcomp')) { e.preventDefault(); sendMail(); return; }
      if (A.mail && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (e.target.closest('.lg-dt-mlinkrow')) { e.target.closest('.lg-dt-mlinkrow').hidden = true; var ed0 = actEl.querySelector('.lg-dt-medit'); ed0 && ed0.focus(); return; } mailBack(); return; }
      if (e.key === 'Enter' && !A.mail && e.target.classList.contains('lg-dt-ae')) { var hit0 = findAct(e.target.getAttribute('data-id')); if (hit0 && hit0.e.type === 'email') { e.preventDefault(); openMail(hit0.e.id); return; } }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (e.target.type === 'search' && e.target.value) { e.target.value = ''; A.q = ''; drawFeed(); return; } closeActivity(); return; }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.tagName === 'TEXTAREA' && e.target.closest('.lg-dt-acomp')) { e.preventDefault(); postNote(); return; }
      var art = e.target.closest('.lg-dt-ae');
      if (art && /^(PageDown|PageUp|ArrowDown|ArrowUp)$/.test(e.key)) { // feed pattern: move between articles
        e.preventDefault(); var all = $$('.lg-dt-ae', actEl), i = all.indexOf(art) + (/Down$/.test(e.key) ? 1 : -1); if (all[i]) { art.tabIndex = -1; all[i].tabIndex = 0; all[i].focus(); }
        return;
      }
      if (e.key === 'Tab' && actMode() !== 'side') { // modal: keep focus inside
        var fs = [].filter.call(actEl.querySelectorAll('button,textarea,input,summary,a[href],[contenteditable="true"],[tabindex="0"]'), function (n) { return !n.disabled && !n.hidden && n.offsetParent; });
        var k = fs.indexOf(document.activeElement);
        if (e.shiftKey && k <= 0) { e.preventDefault(); fs[fs.length - 1].focus(); } else if (!e.shiftKey && k === fs.length - 1) { e.preventDefault(); fs[0].focus(); }
      }
    });

    /* ---------- comments (@mentions, one level of replies, edit / delete your own) and the full email view ----------
       Both live inside the activity panel (side panel, full-stage dialog or bottom sheet). Email bodies are made-up HTML,
       sanitised here (DOMParser never runs scripts; only a short allowlist of tags survives; links get target=_blank and
       rel=noopener). Replies, reply-all and forwards are local only: they add an outgoing email to the timeline and call
       o.onEmail / o.onActivity so the app can send for real. */
    var ME = me || 'You';
    function emit(type, row, entry, extra) { var ev = assign({ type: type, row: row, entry: entry }, extra || {}); if (o.onActivity) o.onActivity(ev); if (type === 'email' && o.onEmail) o.onEmail(ev); return ev; }
    function isMail(s) { return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(String(s || '').trim()); }
    function addrOf(n) { var p = personBy[n]; return p && p.email ? p.email : isMail(n) ? n : ''; }
    function whoHTML(n) { var a = addrOf(n), team = personBy[n] && personBy[n].type === 'team'; return '<span class="lg-dt-mwho">' + avatar(isMail(n) && !personBy[n] ? '' : n, 'sm') + '<span>' + esc(n) + (a && a !== n ? ' <span class="lg-dt-maddr">&lt;' + esc(a) + '&gt;</span>' : '') + (team ? ' <span class="lg-dt-maddr">(team)</span>' : '') + '</span></span>'; }
    var SAFE = { P: 1, BR: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, UL: 1, OL: 1, LI: 1, A: 1, BLOCKQUOTE: 1, H3: 1, H4: 1, SPAN: 1, DIV: 1, CODE: 1, PRE: 1, HR: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TD: 1, TH: 1 };
    function cleanHTML(html) {
      var doc = new DOMParser().parseFromString('<!DOCTYPE html><body>' + String(html || '') + '</body>', 'text/html'), out = document.createElement('div');
      (function walk(src, dst) {
        [].forEach.call(src.childNodes, function (n) {
          if (n.nodeType === 3) { dst.appendChild(document.createTextNode(n.nodeValue)); return; }
          if (n.nodeType !== 1) return;
          var t = n.tagName.toUpperCase();
          if (/^(SCRIPT|STYLE|IFRAME|FRAME|OBJECT|EMBED|NOSCRIPT|TEMPLATE|SVG|MATH|FORM|INPUT|BUTTON|TEXTAREA|SELECT|LINK|META|BASE|IMG|PICTURE|VIDEO|AUDIO|SOURCE|CANVAS)$/.test(t)) return;
          if (!SAFE[t]) { walk(n, dst); return; } // unknown wrappers are unwrapped, their text kept
          var el = document.createElement(t.toLowerCase());
          if (t === 'A') { var h = String(n.getAttribute('href') || '').trim(); if (/^(https?:|mailto:)/i.test(h)) { el.setAttribute('href', h); el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); } }
          walk(n, el); dst.appendChild(el);
        });
      })(doc.body, out);
      return out.innerHTML;
    }
    function textHTML(t) { return String(t || '').split(/\n{2,}/).map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join(''); }
    function mailHTML(e) { return e.html ? cleanHTML(e.html) : textHTML(e.text); }
    function sizeText(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
    function attHTML(list, removable) { return list && list.length ? '<ul class="lg-dt-matt" aria-label="Attachments">' + list.map(function (f, i) { return '<li class="lg-dt-mfile">' + I.clip + '<span class="lg-dt-mfn">' + esc(f.name) + '</span><span class="lg-dt-mfs">' + esc(sizeText(f.size || 0)) + '</span>' + (removable ? '<button type="button" class="lg-dt-ib" data-m="unatt" data-i="' + i + '" aria-label="Remove ' + esc(f.name) + '">' + I.x + '</button>' : '') + '</li>'; }).join('') + '</ul>' : ''; }
    /* mentions: @Name of a person or team in the people list */
    function mentionHTML(t) {
      var s = esc(t || ''), names = people.map(function (p) { return p.name; }).sort(function (a, b) { return b.length - a.length; });
      names.forEach(function (n) { var en = esc(n); s = s.split('@' + en).join('\u0001' + en + '\u0002'); });
      return s.replace(/\u0001([^\u0002]*)\u0002/g, '<span class="lg-dt-ment">@$1</span>').replace(/\n/g, '<br>');
    }
    function mentionsIn(t) { return people.filter(function (p) { return String(t || '').indexOf('@' + p.name) >= 0; }).map(function (p) { return p.name; }); }
    var ment = null; // the open @mention list: { ta, at, el, items, i }
    function mentionClose() { if (ment) { ment.el.remove(); ment.ta.setAttribute('aria-expanded', 'false'); ment.ta.removeAttribute('aria-activedescendant'); ment = null; } }
    function mentionCheck(ta) {
      var pos = ta.selectionStart, before = ta.value.slice(0, pos), m = /(^|\s)@([^\s@]{0,20}(?: [^\s@]{0,20})?)$/.exec(before);
      if (!m) { mentionClose(); return; }
      var q = m[2].toLowerCase(), list = people.filter(function (p) { return !p.disabled && (p.name.toLowerCase().indexOf(q) === 0 || p.name.toLowerCase().indexOf(' ' + q) >= 0 || (p.email || '').toLowerCase().indexOf(q) === 0); }).slice(0, 6);
      if (!list.length) { mentionClose(); return; }
      if (!ment || ment.ta !== ta) { mentionClose(); var el = document.createElement('div'); el.className = 'lg-dt-mlist'; el.setAttribute('role', 'listbox'); el.id = id + '-ml'; el.setAttribute('aria-label', 'People to mention'); ta.parentNode.appendChild(el); ment = { ta: ta, el: el, i: 0 }; ta.setAttribute('aria-controls', el.id); ta.setAttribute('aria-expanded', 'true'); }
      ment.at = pos - m[2].length - 1; ment.items = list; ment.i = Math.min(ment.i, list.length - 1);
      ment.el.innerHTML = list.map(function (p, i) { return '<div role="option" id="' + id + '-mo' + i + '" class="lg-dt-mopt" data-i="' + i + '" aria-selected="' + (i === ment.i) + '">' + avatar(p.name, 'sm') + '<span>' + esc(p.name) + '</span><span class="lg-dt-maddr">' + esc(p.type === 'team' ? (p.sub || 'Team') : (p.role || p.email || '')) + '</span></div>'; }).join('');
      ta.setAttribute('aria-activedescendant', id + '-mo' + ment.i);
    }
    function mentionPick(i) {
      if (!ment) return; var p = ment.items[i], ta = ment.ta, end = ta.selectionStart, ins = '@' + p.name + ' ';
      ta.value = ta.value.slice(0, ment.at) + ins + ta.value.slice(end); var c = ment.at + ins.length; mentionClose(); ta.focus(); ta.setSelectionRange(c, c);
      ta.dispatchEvent(new Event('input', { bubbles: true })); say('Mentioned ' + p.name);
    }
    function mentionKeys(e) { // true when the key was used by the open list
      if (!ment || e.target !== ment.ta) return false;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ment.i = (ment.i + (e.key === 'ArrowDown' ? 1 : -1) + ment.items.length) % ment.items.length; mentionCheck(ment.ta); return true; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); mentionPick(ment.i); return true; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); mentionClose(); return true; }
      return false;
    }
    actEl.addEventListener('pointerdown', function (e) { var op = e.target.closest('.lg-dt-mopt'); if (op && ment) { e.preventDefault(); mentionPick(+op.getAttribute('data-i')); } else if (ment && !e.target.closest('.lg-dt-mlist') && e.target !== ment.ta) mentionClose(); });
    /* comment entries */
    function findAct(eid) { var l = actsOf(A.row); for (var i = 0; i < l.length; i++) { if (String(l[i].id) === String(eid)) return { e: l[i], list: l, i: i }; var rs = l[i].replies || []; for (var j = 0; j < rs.length; j++) if (String(rs[j].id) === String(eid)) return { e: rs[j], list: rs, i: j, parent: l[i] }; } return null; }
    function commentCount(r) { return (ACT[r.id] || []).reduce(function (n, e) { return n + (e.type === 'comment' ? 1 + (e.replies || []).length : 0); }, 0); }
    function replyHTML(x, parent) {
      var mine = x.by === ME, ms = atMs(x.at);
      return '<div class="lg-dt-arep" data-rid="' + esc(x.id) + '">' + avatar(x.by, 'sm') + '<div class="lg-dt-arepb"><div class="lg-dt-aeh"><span class="lg-dt-aw"><b>' + esc(x.by) + '</b> replied</span><time datetime="' + esc(x.at) + '" title="' + esc(absTime(ms)) + '">' + esc(relTime(ms)) + '</time></div>' +
        '<p class="lg-dt-atx" data-txt>' + mentionHTML(x.text) + (x.edited ? ' <span class="lg-dt-aed">(edited)</span>' : '') + '</p>' +
        (mine ? '<div class="lg-dt-acts"><button type="button" class="lg-dt-alink" data-c="edit" data-eid="' + esc(x.id) + '">Edit</button><button type="button" class="lg-dt-alink" data-c="del" data-eid="' + esc(x.id) + '">Delete</button></div>' : '') + '</div></div>';
    }
    function commentBody(e) {
      var mine = e.by === ME;
      return '<p class="lg-dt-atx" data-txt>' + mentionHTML(e.text) + (e.edited ? ' <span class="lg-dt-aed">(edited)</span>' : '') + '</p>' +
        '<div class="lg-dt-acts"><button type="button" class="lg-dt-alink" data-c="reply" data-eid="' + esc(e.id) + '">Reply' + ((e.replies || []).length ? '' : '') + '</button>' +
        (mine ? '<button type="button" class="lg-dt-alink" data-c="edit" data-eid="' + esc(e.id) + '">Edit</button><button type="button" class="lg-dt-alink" data-c="del" data-eid="' + esc(e.id) + '">Delete</button>' : '') + '</div>' +
        ((e.replies || []).length ? '<div class="lg-dt-areps" role="group" aria-label="' + plural(e.replies.length, ['reply', 'replies']) + '">' + e.replies.map(function (x) { return replyHTML(x, e); }).join('') + '</div>' : '');
    }
    function miniComposer(host, value, label, onPost, onCancel) { // an inline textarea with Post / Cancel (Ctrl or Cmd+Enter posts, Escape cancels)
      var f = document.createElement('form'); f.className = 'lg-dt-amini'; f.noValidate = true;
      f.innerHTML = '<label class="lg-dt-vh" for="' + id + '-mini">' + esc(label) + '</label><textarea id="' + id + '-mini" rows="2" aria-autocomplete="list" aria-expanded="false" placeholder="' + esc(label) + '… Type @ to mention"></textarea>' +
        '<div class="lg-dt-acrow"><span class="lg-dt-akb" aria-hidden="true">Ctrl+Enter</span><button type="button" class="lg-dt-btn is-quiet" data-c="cancel">Cancel</button><button type="submit" class="lg-dt-btn is-primary">' + (value ? 'Save' : 'Post') + '</button></div>';
      host.appendChild(f); var ta = f.querySelector('textarea'); ta.value = value || ''; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
      f.addEventListener('submit', function (ev) { ev.preventDefault(); var v = ta.value.trim(); if (!v) { ta.focus(); return; } mentionClose(); onPost(v); });
      f.querySelector('[data-c="cancel"]').addEventListener('click', function () { mentionClose(); onCancel(); });
      ta.addEventListener('keydown', function (ev) { if (mentionKeys(ev)) return; if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit')); } else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); onCancel(); } });
      return f;
    }
    function commentAction(btn) {
      var c = btn.getAttribute('data-c'), eid = btn.getAttribute('data-eid'), hit = findAct(eid); if (!hit) return;
      var row = A.row, art = btn.closest('.lg-dt-ae'), e = hit.e;
      if (c === 'reply') {
        var host = art.querySelector('.lg-dt-aeb'), old = host.querySelector('.lg-dt-amini'); if (old) { old.querySelector('textarea').focus(); return; }
        miniComposer(host, '', 'Reply to ' + e.by, function (v) {
          var x = { id: 'n' + (++aid), type: 'reply', at: atIso(nowMs()), by: ME, text: v, mentions: mentionsIn(v) };
          (e.replies = e.replies || []).push(x); syncCount(row); drawFeed(); refocusEntry(e.id, '.lg-dt-alink[data-c="reply"]'); if (st.view === 'table') renderGrid();
          say('Reply posted'); persist({ type: 'activity', row: row, entry: x, parent: e }, function () { e.replies.splice(e.replies.indexOf(x), 1); drawFeed(); }); emit('reply', row, x, { parent: e });
        }, function () { drawFeed(); refocusEntry(e.id, '.lg-dt-alink[data-c="reply"]'); });
      } else if (c === 'edit') {
        var box = (btn.closest('.lg-dt-arep') || art).querySelector('[data-txt]'); if (!box || e.by !== ME) return;
        box.hidden = true; var acts = btn.parentNode; acts.hidden = true;
        miniComposer(box.parentNode, e.text, 'Edit comment', function (v) {
          var was = e.text; e.text = v; e.edited = true; e.mentions = mentionsIn(v); drawFeed(); refocusEntry(e.id); say('Comment saved');
          persist({ type: 'activity', row: row, entry: e, edit: true }, function () { e.text = was; drawFeed(); }); emit('edit', row, e, { parent: hit.parent || null });
        }, function () { drawFeed(); refocusEntry(e.id, '.lg-dt-alink[data-c="edit"]'); });
      } else if (c === 'del') {
        if (e.by !== ME) return;
        hit.list.splice(hit.i, 1); syncCount(row); drawFeed(); if (st.view === 'table') renderGrid();
        var f0 = actEl.querySelector('.lg-dt-ae'); (f0 || actEl.querySelector('h2')).focus();
        toast(hit.parent ? 'Reply deleted' : 'Comment deleted', { action: 'Undo', onAction: function () { hit.list.splice(hit.i, 0, e); syncCount(row); drawFeed(); if (st.view === 'table') renderGrid(); say('Restored'); } });
        persist({ type: 'activity', row: row, entry: e, remove: true }, function () { hit.list.splice(hit.i, 0, e); drawFeed(); }); emit('delete', row, e, { parent: hit.parent || null });
      }
    }
    function refocusEntry(eid, sel) { setTimeout(function () { if (!A) return; var hit = findAct(eid), top = hit && hit.parent ? hit.parent.id : eid, art = actEl.querySelector('.lg-dt-ae[data-id="' + top + '"]'); if (!art) return; var t = sel ? (art.querySelector('[data-rid="' + eid + '"] ' + sel) || art.querySelector(sel)) : null; (t || art).focus(); }); }

    /* the full email view */
    function threadOf(e) { return (e.thread || []).slice().sort(function (a, b) { return atMs(a.at) - atMs(b.at); }); }
    function openMail(eid) {
      var hit = findAct(eid); if (!hit || hit.e.type !== 'email') return;
      var e = hit.e; mentionClose();
      A.mail = { e: e, comp: null };
      ['.lg-dt-acomp', '.lg-dt-achips', '.lg-dt-asearch', '.lg-dt-ascroll'].forEach(function (s) { var n = actEl.querySelector(s); if (n) n.hidden = true; });
      var v = document.createElement('div'); v.className = 'lg-dt-mailv'; v.setAttribute('role', 'region'); v.setAttribute('aria-label', 'Email: ' + (e.subject || '(no subject)'));
      actEl.appendChild(v); drawMail(); var h = v.querySelector('.lg-dt-msubj'); h && h.focus({ preventScroll: true });
      say('Email ' + (e.subject || '') + ' from ' + e.by + ' opened. Escape goes back to the timeline.');
    }
    function drawMail() {
      var v = actEl.querySelector('.lg-dt-mailv'), M = A.mail, e = M.e, ms = atMs(e.at), th = threadOf(e), to = e.to || [], cc = e.cc || [], bcc = e.bcc || [];
      var head = '<dl class="lg-dt-mhead"><dt>From</dt><dd>' + whoHTML(e.by) + '</dd>' + (to.length ? '<dt>To</dt><dd>' + to.map(whoHTML).join('') + '</dd>' : '') +
        (cc.length ? '<dt>Cc</dt><dd>' + cc.map(whoHTML).join('') + '</dd>' : '') + (bcc.length ? '<dt>Bcc</dt><dd>' + bcc.map(whoHTML).join('') + '</dd>' : '') +
        '<dt>Sent</dt><dd><time datetime="' + esc(e.at) + '">' + esc(absTime(ms)) + '</time> <span class="lg-dt-maddr">(your time)</span></dd></dl>';
      var thread = th.length ? '<section class="lg-dt-mthread" aria-label="Earlier in this thread"><h4>Earlier in this thread · ' + th.length + '</h4>' + th.map(function (x) {
        var xm = atMs(x.at); return '<details class="lg-dt-mold"><summary><span class="lg-dt-mwho">' + avatar(x.by, 'sm') + '<b>' + esc(x.by) + '</b></span><time datetime="' + esc(x.at) + '">' + esc(relTime(xm)) + '</time><span class="lg-dt-msnip">' + esc(String(x.text || '').slice(0, 90)) + '</span></summary><div class="lg-dt-mbody">' + mailHTML(x) + attHTML(x.attachments) + '</div></details>'; }).join('') + '</section>' : '';
      v.innerHTML = '<div class="lg-dt-mbar" role="group" aria-label="Email actions"><button type="button" class="lg-dt-btn is-quiet" data-m="back">' + I.left + 'Timeline</button><span class="lg-dt-sp"></span>' +
          '<button type="button" class="lg-dt-btn is-quiet" data-m="reply"' + (M.comp ? ' aria-pressed="' + (M.comp.mode === 'reply') + '"' : '') + '>' + I.reply + 'Reply</button>' +
          '<button type="button" class="lg-dt-btn is-quiet" data-m="replyall"' + (M.comp ? ' aria-pressed="' + (M.comp.mode === 'replyall') + '"' : '') + '>' + I.replyall + 'Reply all</button>' +
          '<button type="button" class="lg-dt-btn is-quiet" data-m="forward"' + (M.comp ? ' aria-pressed="' + (M.comp.mode === 'forward') + '"' : '') + '>' + I.fwd + 'Forward</button></div>' +
        '<div class="lg-dt-mscroll"><h3 class="lg-dt-msubj" tabindex="-1">' + esc(e.subject || '(no subject)') + '</h3>' + head +
        '<div class="lg-dt-mbody">' + mailHTML(e) + '</div>' + attHTML(e.attachments) + thread + '<div class="lg-dt-mcomph"></div></div>';
      if (M.comp) drawComposer();
    }
    function mailBack() {
      if (!A || !A.mail) return; var eid = A.mail.e.id; A.mail = null; mentionClose(); recClose();
      var v = actEl.querySelector('.lg-dt-mailv'); if (v) v.remove();
      ['.lg-dt-acomp', '.lg-dt-achips', '.lg-dt-asearch', '.lg-dt-ascroll'].forEach(function (s) { var n = actEl.querySelector(s); if (n) n.hidden = false; });
      drawFeed(); var art = actEl.querySelector('.lg-dt-ae[data-id="' + eid + '"]');
      if (art) { $$('.lg-dt-ae', actEl).forEach(function (n) { n.tabIndex = -1; }); art.tabIndex = 0; art.focus(); } else actEl.querySelector('h2').focus();
      say('Back to the timeline');
    }
    function startCompose(mode) {
      var e = A.mail.e, them = function (l) { return (l || []).filter(function (n) { return n !== ME && addrOf(n) !== addrOf(ME); }); }, sub = e.subject || '';
      var pre = mode === 'forward' ? 'FW: ' : 'RE: ', base = sub.replace(/^((re|fw|fwd):\s*)+/i, '');
      var to = mode === 'forward' ? [] : mode === 'reply' ? [e.by === ME ? (e.to || [])[0] : e.by].filter(Boolean) : [e.by === ME ? null : e.by].concat(them(e.to)).filter(Boolean);
      A.mail.comp = { mode: mode, to: to.filter(function (x, i) { return to.indexOf(x) === i; }), cc: mode === 'replyall' ? them(e.cc) : [], bcc: [], subject: pre + base, html: '', att: mode === 'forward' ? (e.attachments || []).map(function (f) { return assign({}, f); }) : [] };
      drawMail(); var f = actEl.querySelector('.lg-dt-mcomp'); if (f) { f.scrollIntoView({ block: 'nearest' }); var first = mode === 'forward' ? f.querySelector('.lg-dt-rcp[data-f="to"] input') : f.querySelector('.lg-dt-medit'); first && first.focus(); }
      say({ reply: 'Replying to ', replyall: 'Replying to all on ', forward: 'Forwarding ' }[mode] + (e.subject || 'the email'));
    }
    function recField(f, label) {
      var C2 = A.mail.comp, l = C2[f];
      return '<div class="lg-dt-mrow"><span class="lg-dt-mlab" id="' + id + '-ml-' + f + '">' + label + '</span><div class="lg-dt-rcp" data-f="' + f + '"><ul class="lg-dt-rchips" aria-label="' + label + ' recipients">' +
        l.map(function (n, i) { return '<li class="lg-dt-rchip">' + avatar(personBy[n] ? n : '', 'sm') + '<span>' + esc(n) + '</span><button type="button" class="lg-dt-rx" data-m="unrec" data-f="' + f + '" data-i="' + i + '" aria-label="Remove ' + esc(n) + ' from ' + label + '">' + I.x + '</button></li>'; }).join('') +
        '</ul><input type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-labelledby="' + id + '-ml-' + f + '" placeholder="' + (l.length ? '' : 'Name, team or email') + '" autocomplete="off" spellcheck="false"></div></div>';
    }
    function drawComposer() {
      var host = actEl.querySelector('.lg-dt-mcomph'), C2 = A.mail.comp, e = A.mail.e; if (!host) return;
      var keepEd = host.querySelector('.lg-dt-medit'), edHTML = keepEd ? keepEd.innerHTML : C2.html;
      host.innerHTML = '<form class="lg-dt-mcomp" novalidate aria-label="' + ({ reply: 'Reply', replyall: 'Reply all', forward: 'Forward' }[C2.mode]) + '">' +
        recField('to', 'To') + recField('cc', 'Cc') + recField('bcc', 'Bcc') +
        '<div class="lg-dt-mrow"><label class="lg-dt-mlab" for="' + id + '-msub">Subject</label><input id="' + id + '-msub" class="lg-dt-msubin" type="text" value="' + esc(C2.subject) + '"></div>' +
        '<div class="lg-dt-mtools" role="toolbar" aria-label="Formatting"><button type="button" class="lg-dt-ib" data-fmt="bold" aria-label="Bold" title="Bold (Ctrl+B)"><b>B</b></button><button type="button" class="lg-dt-ib" data-fmt="italic" aria-label="Italic" title="Italic (Ctrl+I)"><i>I</i></button>' +
          '<button type="button" class="lg-dt-ib" data-fmt="insertUnorderedList" aria-label="Bulleted list" title="Bulleted list">' + I.list + '</button><button type="button" class="lg-dt-ib" data-fmt="link" aria-label="Add a link" title="Add a link">' + I.link + '</button></div>' +
        '<div class="lg-dt-mlinkrow" hidden><label class="lg-dt-vh" for="' + id + '-mlnk">Link address</label><input id="' + id + '-mlnk" type="url" placeholder="https://"><button type="button" class="lg-dt-btn is-quiet" data-m="linkok">Add link</button></div>' +
        '<div class="lg-dt-medit" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Message" data-ph="Write your message…"></div>' +
        '<details class="lg-dt-mquote"><summary>' + (C2.mode === 'forward' ? 'Forwarded message' : 'Quoted message') + ' from ' + esc(e.by) + '</summary><blockquote>' + mailHTML(e) + '</blockquote></details>' +
        attHTML(C2.att, true) + '<p class="lg-dt-merr" role="alert" hidden></p>' +
        '<div class="lg-dt-macts"><button type="button" class="lg-dt-btn is-quiet" data-m="discard">Discard</button><button type="submit" class="lg-dt-btn is-primary">' + I.send + 'Send</button></div></form>';
      host.querySelector('.lg-dt-medit').innerHTML = edHTML || '';
    }
    var rec = null; // the open recipient suggestions: { input, f, el, items, i }
    function recClose() { if (rec) { rec.el.remove(); rec.input.setAttribute('aria-expanded', 'false'); rec.input.removeAttribute('aria-activedescendant'); rec = null; } }
    function recAdd(f, name) {
      var C2 = A.mail.comp; name = String(name || '').trim().replace(/[,;]+$/, ''); if (!name) return false;
      if (!personBy[name] && !isMail(name)) { var err = actEl.querySelector('.lg-dt-merr'); err.hidden = false; err.textContent = '“' + name + '” is not a person, team or email address.'; return false; }
      if (C2[f].indexOf(name) < 0) C2[f].push(name);
      syncComp(); drawComposer(); var inp = actEl.querySelector('.lg-dt-rcp[data-f="' + f + '"] input'); inp && inp.focus(); say(name + ' added to ' + f.toUpperCase()); return true;
    }
    function syncComp() { var C2 = A.mail.comp, s = actEl.querySelector('.lg-dt-msubin'), ed = actEl.querySelector('.lg-dt-medit'); if (s) C2.subject = s.value; if (ed) C2.html = ed.innerHTML; }
    function recSuggest(input) {
      var f = input.closest('.lg-dt-rcp').getAttribute('data-f'), q = input.value.trim().toLowerCase(), C2 = A.mail.comp;
      if (!q) { recClose(); return; }
      var list = people.filter(function (p) { return !p.disabled && C2[f].indexOf(p.name) < 0 && (p.name + ' ' + (p.email || '') + ' ' + (p.team || '')).toLowerCase().indexOf(q) >= 0; }).map(function (p) { var n = p.name.toLowerCase(); return { p: p, k: n.indexOf(q) === 0 ? 0 : n.indexOf(' ' + q) >= 0 ? 1 : (p.email || '').toLowerCase().indexOf(q) === 0 ? 2 : 3 }; }).sort(function (a, b) { return a.k - b.k; }).slice(0, 6).map(function (x) { var p = x.p; return { name: p.name, sub: p.type === 'team' ? (p.sub || 'Team') : p.email || p.role || '' }; });
      if (isMail(input.value) && !list.some(function (x) { return addrOf(x.name) === input.value.trim(); })) list.push({ name: input.value.trim(), sub: 'Email address' });
      if (!list.length) { recClose(); return; }
      if (!rec || rec.input !== input) { recClose(); var el = document.createElement('div'); el.className = 'lg-dt-mlist is-rec'; el.setAttribute('role', 'listbox'); el.id = id + '-rl'; el.setAttribute('aria-label', 'Suggestions'); input.closest('.lg-dt-mrow').appendChild(el); rec = { input: input, f: f, el: el, i: 0 }; input.setAttribute('aria-controls', el.id); input.setAttribute('aria-expanded', 'true'); }
      rec.items = list; rec.i = Math.min(rec.i, list.length - 1);
      rec.el.innerHTML = list.map(function (p, i) { return '<div role="option" id="' + id + '-ro' + i + '" class="lg-dt-mopt" data-i="' + i + '" aria-selected="' + (i === rec.i) + '">' + avatar(personBy[p.name] ? p.name : '', 'sm') + '<span>' + esc(p.name) + '</span><span class="lg-dt-maddr">' + esc(p.sub) + '</span></div>'; }).join('');
      input.setAttribute('aria-activedescendant', id + '-ro' + rec.i);
    }
    function sendMail() {
      syncComp(); var C2 = A.mail.comp, e = A.mail.e, row = A.row, err = actEl.querySelector('.lg-dt-merr');
      $$('.lg-dt-rcp input', actEl).forEach(function (inp) { if (inp.value.trim() && isMail(inp.value)) { var f = inp.closest('.lg-dt-rcp').getAttribute('data-f'); if (C2[f].indexOf(inp.value.trim()) < 0) C2[f].push(inp.value.trim()); } });
      if (!C2.to.length && !C2.cc.length && !C2.bcc.length) { err.hidden = false; err.textContent = 'Add at least one recipient.'; var ti = actEl.querySelector('.lg-dt-rcp[data-f="to"] input'); ti && ti.focus(); return; }
      var tmp = document.createElement('div'); tmp.innerHTML = cleanHTML(C2.html); var plain = tmp.textContent.trim();
      var out = { id: 'n' + (++aid), type: 'email', out: true, at: atIso(nowMs()), by: ME, to: C2.to.slice(), cc: C2.cc.slice(), bcc: C2.bcc.slice(), subject: C2.subject.trim() || '(no subject)',
        html: cleanHTML(C2.html), text: plain || (C2.mode === 'forward' ? 'Forwarded message' : ''), attachments: C2.att.slice(), thread: threadOf(e).concat([{ id: e.id, by: e.by, at: e.at, to: e.to, html: e.html, text: e.text, attachments: e.attachments }]), inReplyTo: e.id, mode: C2.mode };
      actsOf(row).unshift(out); syncCount(row); A.mail = null; recClose();
      var v = actEl.querySelector('.lg-dt-mailv'); if (v) v.remove();
      ['.lg-dt-acomp', '.lg-dt-achips', '.lg-dt-asearch', '.lg-dt-ascroll'].forEach(function (s) { var n = actEl.querySelector(s); if (n) n.hidden = false; });
      if (A.type !== 'all' && A.type !== 'email') A.type = 'all';
      A.fresh = out.id; drawFeed(); actEl.querySelector('.lg-dt-ascroll').scrollTop = 0; if (st.view === 'table') renderGrid();
      var art = actEl.querySelector('.lg-dt-ae[data-id="' + out.id + '"]'); if (art) { $$('.lg-dt-ae', actEl).forEach(function (n) { n.tabIndex = -1; }); art.tabIndex = 0; art.focus(); }
      say('Email sent to ' + out.to.concat(out.cc).join(', ')); toast('Email sent');
      persist({ type: 'activity', row: row, entry: out }, function () { var l = actsOf(row), i = l.indexOf(out); if (i >= 0) l.splice(i, 1); syncCount(row); drawFeed(); });
      emit('email', row, out, { mode: out.mode, inReplyTo: e });
    }
    function mailClick(e) {
      var b = e.target.closest('[data-m],[data-fmt]'); if (!b || !A || !A.mail) return false;
      var m = b.getAttribute('data-m'), C2 = A.mail.comp;
      if (b.hasAttribute('data-fmt')) { var ed = actEl.querySelector('.lg-dt-medit'), k = b.getAttribute('data-fmt');
        if (k === 'link') { var lr = actEl.querySelector('.lg-dt-mlinkrow'); lr.hidden = !lr.hidden; if (!lr.hidden) { A.mail.sel = saveSel(ed); lr.querySelector('input').focus(); } return true; }
        ed.focus(); document.execCommand(k, false, null); syncComp(); return true; }
      if (m === 'back') mailBack();
      else if (m === 'reply' || m === 'replyall' || m === 'forward') { if (C2 && C2.mode === m) { var fe = actEl.querySelector('.lg-dt-medit'); fe && fe.focus(); } else startCompose(m); }
      else if (m === 'discard') { A.mail.comp = null; recClose(); drawMail(); var rb = actEl.querySelector('[data-m="reply"]'); rb && rb.focus(); say('Draft discarded'); }
      else if (m === 'unrec') { syncComp(); C2[b.getAttribute('data-f')].splice(+b.getAttribute('data-i'), 1); var ff = b.getAttribute('data-f'); drawComposer(); var ri = actEl.querySelector('.lg-dt-rcp[data-f="' + ff + '"] input'); ri && ri.focus(); say('Removed'); }
      else if (m === 'unatt') { syncComp(); var fa = C2.att.splice(+b.getAttribute('data-i'), 1)[0]; drawComposer(); say(fa.name + ' removed'); var sb = actEl.querySelector('.lg-dt-mcomp [type="submit"]'); sb && sb.focus(); }
      else if (m === 'linkok') addLink();
      return true;
    }
    function saveSel(ed) { var s = window.getSelection(); return s.rangeCount && ed.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null; }
    function addLink() {
      var inp = actEl.querySelector('.lg-dt-mlinkrow input'), url = inp.value.trim(), ed = actEl.querySelector('.lg-dt-medit');
      if (!/^(https?:\/\/|mailto:)\S+$/i.test(url)) { inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
      ed.focus(); var s = window.getSelection(); s.removeAllRanges(); if (A.mail.sel) s.addRange(A.mail.sel); else { var r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); s.addRange(r); }
      if (s.isCollapsed) document.execCommand('insertHTML', false, '<a href="' + esc(url) + '">' + esc(url) + '</a>'); else document.execCommand('createLink', false, url);
      actEl.querySelector('.lg-dt-mlinkrow').hidden = true; inp.value = ''; syncComp(); say('Link added');
    }

    actEl.addEventListener('pointerdown', function (e) { var op = e.target.closest('.lg-dt-mlist.is-rec .lg-dt-mopt'); if (op && rec) { e.preventDefault(); var f = rec.f, n = rec.items[+op.getAttribute('data-i')].name; recClose(); recAdd(f, n); } else if (rec && !e.target.closest('.lg-dt-mlist') && e.target !== rec.input) recClose(); });

    /* ---------- lenses: the row lens in the grid, the view switch ---------- */
    // calm row hover: the glass row lens follows keyboard focus only; pointer hover is a plain CSS wash (bundle.css)
    var L = { x: S('slide'), y: S('slide'), w: S('slide'), h: S('slide'), on: S('open') }, lastY = 0, vy = 0;
    function lensTick(dt) {
      var ae = document.activeElement, tr = null;
      if (gwrap.contains(ae) && ae.matches(':focus-visible')) tr = ae.closest('tr.lg-dt-row');
      if (st.view !== 'table' || (drag && drag.on) || editing || st.simple) tr = null;
      var show = false;
      if (tr) {
        var pr = panel.getBoundingClientRect(), sr = scroller.getBoundingClientRect(), r = tr.getBoundingClientRect(), th = tr.closest('table').querySelector('thead'), tb = th.getBoundingClientRect();
        var top = Math.max(r.top + 2, tb.bottom + 1, sr.top), bot = Math.min(r.bottom - 2, sr.bottom), left = Math.max(r.left + 30, sr.left + 2), right = Math.min(r.right, sr.right - 4);
        if (bot - top > 6 && right - left > 40) { show = true; var tx = left - pr.left, ty = top - pr.top, tw = right - left, th2 = bot - top;
          if (L.on.x < 0.05) { L.x.snap(tx); L.y.snap(ty); L.w.snap(tw); L.h.snap(th2); } L.x.t = tx; L.y.t = ty; L.w.t = tw; L.h.t = th2; }
      }
      L.on.t = show ? 1 : 0;
      L.x.step(dt); L.y.step(dt); L.w.step(dt); L.h.step(dt); L.on.step(dt);
      vy = vy * 0.7 + ((L.y.x - lastY) / Math.max(dt, 1e-3)) * 0.3; if (Math.abs(vy) < 1) vy = 0; lastY = L.y.x;
      var a = clamp(L.on.x, 0, 1.2), sp = Math.min(Math.abs(vy) / 1400, 0.3);
      var busy = !(still(L.on) && still(L.x) && still(L.y) && still(L.w) && still(L.h));
      if (a < 0.04) { if (lens.style.display !== 'none') lens.style.display = 'none'; return busy; }
      lens.style.display = 'block';
      var h = L.h.x * (0.55 + 0.45 * a);
      lens.style.width = Math.round(L.w.x) + 'px'; lens.style.height = Math.round(h) + 'px';
      gt(lens, L.x.x, L.y.x + (L.h.x - h) / 2, 1 - sp * 0.04, 1 + sp * 0.5);
      var rf = (14 + 40 * sp).toFixed(1); if (lens.getAttribute('data-lit-refract') !== rf) lens.setAttribute('data-lit-refract', rf);
      return busy;
    }
    var tabBtns = $$('[role="tab"]', tabs), tlens = $('.lg-tabs-lens', tabs), T = { x: S('slide'), w: S('slide'), sw: S('open') }, tLast = 0, tv = 0;
    function placeTabs(snap) { var b = tabBtns[st.view === 'board' ? 1 : 0]; T.x.t = b.offsetLeft; T.w.t = b.offsetWidth; if (snap) { T.x.snap(T.x.t); T.w.snap(T.w.t); } }
    function tabTick(dt) {
      T.x.step(dt); T.w.step(dt); T.sw.step(dt);
      tv = tv * 0.7 + ((T.x.x - tLast) / Math.max(dt, 1e-3)) * 0.3; if (Math.abs(tv) < 1) tv = 0; tLast = T.x.x; var str = Math.min(Math.abs(tv) / 1600, 0.3), moving = Math.abs(T.x.x - T.x.t) > 0.6;
      tlens.style.width = Math.round(T.w.x) + 'px';
      gt(tlens, T.x.x, 0, 1 + 0.1 * T.sw.x + str, 1 + 0.3 * T.sw.x - str * 0.45);
      if (moving) { if (tlens.dataset.litTint != null) delete tlens.dataset.litTint; } else if (tlens.dataset.litTint !== '0.22') tlens.dataset.litTint = '0.22';
      var rf = (16 + 16 * T.sw.x + 20 * str).toFixed(1); if (tlens.dataset.litRefract !== rf) tlens.dataset.litRefract = rf;
      if (tabs.classList.contains('is-traveling') !== moving) tabs.classList.toggle('is-traveling', moving);
      return !(still(T.x) && still(T.w) && still(T.sw)) || Math.abs(tv) > 1;
    }
    function setView(v, focus) {
      if (pop) closePop(false);
      if (A && v !== 'table') closeActivity(false);
      st.view = v; panel.hidden = v !== 'table'; boardEl.hidden = v !== 'board';
      tabBtns.forEach(function (b, i) { var on = (i === 1) === (v === 'board'); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
      placeTabs(); refresh(); wakeTick();
    }
    tabs.addEventListener('click', function (e) { var b = e.target.closest('[role="tab"]'); if (b) setView(b.getAttribute('data-v')); });
    tabs.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') { e.preventDefault(); setView(st.view === 'board' ? 'table' : 'board', true); } });
    tabs.addEventListener('pointerdown', function () { T.sw.t = 1; });
    window.addEventListener('pointerup', function () { T.sw.t = 0; });

    // Glass moves by whole pixels in the DOM; the engine draws the exact offset and scale. Text never scales.
    function gt(n, x, y, sx, sy) { if (LG.glassTransform) LG.glassTransform(n, x, y, sx, sy); else n.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)'; }
    // The component's spring loop runs only while something moves: it stops when every spring is still and starts
    // again on input (pointer, keys, focus, scrolling) inside the component. No idle rAF loop.
    var tickT = 0;
    function tick(dt) {
      var b = lensTick(dt); b = tabTick(dt) || b; b = ghostTick(dt) || b; b = boardTick(dt) || b;
      return root.isConnected && (b || performance.now() - tickT < 300);
    }
    function wakeTick() { tickT = performance.now(); run(tick); }
    ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'keyup', 'focusin', 'focusout', 'scroll', 'wheel', 'dragover'].forEach(function (t) { root.addEventListener(t, wakeTick, { capture: true, passive: true }); });
    window.addEventListener('pointerup', wakeTick, { passive: true });

    /* ---------- toolbar ---------- */
    $('.lg-dt-tiles').addEventListener('click', function (e) {
      var b = e.target.closest('[data-tool]'); if (!b || b.disabled) return; var k = b.getAttribute('data-tool');
      if (reopened(b)) return;
      if (k === 'group') groupByMenu(b);
      if (k === 'sort') sortDialog();
      if (k === 'columns') columnsChooser(b);
      if (k === 'simple') setSimple(!st.simple);
      if (k === 'density') { st.density = st.density === 'compact' ? 'comfortable' : 'compact'; refresh(); say(st.density === 'compact' ? 'Compact rows' : 'Comfortable rows'); }
      if (k === 'views') viewsMenu(b);
      if (k === 'export') exportCSV(flatRows());
      if (k === 'undo') doUndo();
    });
    $('.lg-dt-tiles').addEventListener('keydown', function (e) { // one tab stop; arrows move between tiles
      var ts = $$('.lg-dt-tile', root).filter(function (t) { return !t.disabled && !t.hidden; }), i = ts.indexOf(document.activeElement);
      if (i < 0 || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return; e.preventDefault(); ts[(i + (e.key === 'ArrowRight' ? 1 : -1) + ts.length) % ts.length].focus();
    });
    var searchT = 0;
    searchIn.addEventListener('input', function () { clearTimeout(searchT); searchT = setTimeout(function () { var v = searchIn.value.trim(); st.q = v.length >= 2 ? v : ''; refresh(); say(model.shown + ' ' + noun[1] + ' found'); }, 300); });
    searchIn.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); var i = NAV.findIndex(function (x) { return x.t === 'r'; }); if (i >= 0) go(i, 3); } });
    root.addEventListener('click', function (e) {
      var ch = e.target.closest('[data-chip]'); if (ch) { var k = ch.getAttribute('data-chip'); if (k === 'all') { st.filters = []; st.only = null; } else if (k === 'only') st.only = null; else st.filters.splice(+k, 1); refresh(); var f = $('.lg-dt-chips button') || searchIn; f.focus(); say('Filter removed'); return; }
      if (e.target.closest('[data-act="clearsel"]')) { st.sel = {}; st.gall = {}; st.nsel = 0; refreshSel(); searchIn.focus(); }
    });
    scroller.addEventListener('scroll', function () { scroller.classList.toggle('is-sx', scroller.scrollLeft > 0); shrinkName(); updateWindows(); if (pop && !pop.el.classList.contains('is-sheet')) closePop(false); });
    if ('ResizeObserver' in window) new ResizeObserver(function () { scroller.style.setProperty('--lg-dt-vw', scroller.clientWidth + 'px'); shrinkName(); updateWindows(); }).observe(scroller);
    if ('ResizeObserver' in window) { var lastMode = null; new ResizeObserver(function () { if (A) { var m = actMode(); if (m !== lastMode) { lastMode = m; layoutAct(); } else { A.W = sideW(); actEl.style.setProperty('--lg-dt-aw', A.W + 'px'); run(actTick); } } }).observe(root); }
    if ('MutationObserver' in window) new MutationObserver(function () { refresh(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    /* ---------- refresh and start ---------- */
    function refresh() {
      compute(); renderTools(); renderInfo();
      var tn = dark() ? '-0.8' : '0.5'; // frosted glass: white in light, smoke in dark
      [panel, actEl].forEach(function (n) { n.setAttribute('data-lit-tint', tn); });
      if (st.view === 'table') renderGrid(); else renderBoard();
      renderSelbar();
      savePrefs();
      root.dispatchEvent(new CustomEvent('lg-dt:change', { detail: { state: snapshot() } }));
    }
    if (o.views && views[0]) applyView(views[0]);
    (function () { var p = o.prefs; if (!p && o.prefsKey) try { p = JSON.parse(localStorage.getItem('lg-dt:' + o.prefsKey) || 'null'); } catch (e) { p = null; } loadPrefs(p); })();
    root.classList.toggle('is-simple', st.simple); $('.lg-dt-top').hidden = st.simple;
    setView(st.view);
    placeTabs(true);
    wakeTick();
    if (st.boot) setTimeout(function () { st.boot = false; refresh(); schedule(); }, latency);

    var api = {
      el: root,
      view: function (v) { if (v) setView(v); return st.view; },
      openActivity: function (rowId) { var r = rows.filter(function (x) { return x.id === rowId; })[0]; if (r) openActivity(r); },
      closeActivity: function () { closeActivity(); },
      activities: function (rowId) { return ACT[rowId] || []; },
      rows: function () { return rows; },
      setRows: function (r) { rows = r.slice(); st.loaded = {}; refresh(); schedule(); },
      groupBy: function (g) { if (g) regroup(g); return st.groupBy; },
      copySelectionJSON: function (q) { return copySelectionJSON(q); }, selectionJSON: function (q) { return selectionJSON(q || {}); },
      select: function (ids) { st.sel = {}; st.gall = {}; (ids || []).forEach(function (i) { st.sel[i] = 1; }); st.nsel = (ids || []).length; refresh(); },
      selected: selected,
      filter: function (f) { setFilter(f); },
      sort: function (s) { st.sort = s || []; refresh(); },
      search: function (q) { searchIn.value = q || ''; st.q = (q || '').length >= 2 ? q : ''; refresh(); },
      expand: function (rowId, on) { if (on === false) delete st.expanded[rowId]; else st.expanded[rowId] = 1; refresh(); },
      collapseGroup: function (key, on) { var g = model.groups.filter(function (x) { return x.key === key; })[0]; if (g) toggleGroup(g, on !== false); },
      undo: doUndo,
      exportCSV: function () { exportCSV(flatRows()); },
      state: snapshot,
      simple: function (on) { if (on != null) setSimple(on); return st.simple; },
      columns: function () { return visCols().filter(function (c) { return !c.sys; }).map(function (c) { return c.key; }); },
      hideColumn: function (key, on) { if (!K[key] || K[key].primary) return false; if (on === false) delete st.hidden[key]; else st.hidden[key] = 1; refresh(); return true; },
      columnOrder: function (keys) { if (keys) { st.order = [P.key].concat(mergeOrder(keys).filter(function (k) { return k !== P.key; })); refresh(); } return st.order.slice(); },
      columnFormat: function (key, f) { if (!K[key]) return null; if (f !== undefined) { if (f) setFmt(K[key], f); else { delete st.fmt[key]; refresh(); } } return st.fmt[key] ? assign({}, st.fmt[key]) : null; },
      prefs: function (p) { if (p) { loadPrefs(p); root.classList.toggle('is-simple', st.simple); $('.lg-dt-top').hidden = st.simple; refresh(); } return prefs(); },
      openEmail: function (rowId, eid) { var r = rows.filter(function (x) { return x.id === rowId; })[0]; if (!r) return false; if (!A || A.row !== r) openActivity(r); openMail(eid); return !!(A && A.mail); },
      dueDate: function (key, completeKey) { if (!K[key] || !isDay(K[key])) return null; if (completeKey !== undefined) dueSetting(K[key], completeKey && K[completeKey] ? completeKey : null); return st.dueCfg[key] ? assign({}, st.dueCfg[key]) : null; },
      delta: function (rowId, key) { var r = rows.filter(function (x) { return x.id === rowId; })[0]; return r && K[key] ? deltaOf(r, K[key]) : null; },
      moveRow: function (id, where) { var r = rows.filter(function (x) { return x.id === id; })[0]; return r ? moveRowTo(r, where, { focus: false }) : false; },
      moveGroup: function (key, where) { var g = model.groups.filter(function (x) { return x.key === key; })[0]; return g ? moveGroupTo(g, where) : false; },
      rowOrder: function (ids) { if (ids) { applyRowOrder(ids); refresh(); } return rows.filter(function (r) { return r.parent == null; }).map(function (r) { return r.id; }); },
      manualOrder: function () { return st.manual; },
      density: function (d) { if (d && d !== st.density) { st.density = d === 'compact' ? 'compact' : 'comfortable'; refresh(); } return st.density; },
      refresh: refresh
    };
    root.__dt = api;
    return api;
  };
})();

/* Lit Glass pickers: LitGlass.datePicker, .timePicker, .peoplePicker, .avatar, .avatars.
   Classic script, load after components/bundle.js. Create pickers before LitGlass.stage(...) so the engine
   wires hover lean / press swell on their glass fields. Every panel is one frosted card; only the chosen
   day / time row / active person rides on a lens, so a stage stays inside the engine's 8-shape budget. */
(function () {
  'use strict';
  var LG = window.LitGlass = window.LitGlass || {};
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var DEF = { press: [16, 0.6], hoverX: [17, 0.42], hoverY: [12, 0.34], slide: [14, 0.75], drag: [40, 0.999], open: [16, 0.4] };

  /* ---------- springs and one shared ticker (runs only while something moves) ---------- */
  function mk(o, z, x) {
    var s = { x: x || 0, v: 0, t: x || 0, o: o, z: z };
    s.step = function (dt) {
      if (reduce) { s.x = s.t; s.v = 0; return; }
      var n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
      for (var i = 0; i < n; i++) { var a = -s.o * s.o * (s.x - s.t) - 2 * s.z * s.o * s.v; s.v += a * h; s.x += s.v * h; }
    };
    s.snap = function (v) { s.x = s.t = v; s.v = 0; };
    return s;
  }
  function S(k, x) { var c = (LG.springs && LG.springs[k]) || DEF[k]; return LG.spring ? LG.spring(c[0], c[1], x || 0) : mk(c[0], c[1], x || 0); }
  function moving(s, eps) { eps = eps || 0.002; return Math.abs(s.x - s.t) > eps || Math.abs(s.v) > eps * 10; }
  var ticks = [], raf = 0, lastT = 0;
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }
  function loop(now) {
    raf = 0; var dt = Math.min(0.05, lastT ? (now - lastT) / 1000 : 0.016); lastT = now; var more = false;
    for (var i = 0; i < ticks.length; i++) if (ticks[i](dt)) more = true;
    if (more) kick(); else lastT = 0;
  }
  function addTick(f) { ticks.push(f); kick(); }

  /* ---------- DOM helpers ---------- */
  var uid = 0;
  function nid(p) { return 'lg-' + p + '-' + (++uid); }
  function h(tag, cls, attrs, html) {
    var e = document.createElement(tag); if (cls) e.className = cls;
    if (attrs) for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html; return e;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var ICON = {
    cal: '<rect x="3.5" y="5" width="17" height="15" rx="3.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    left: '<path d="M14.5 6l-6 6 6 6"/>', right: '<path d="M9.5 6l6 6-6 6"/>', down: '<path d="M7 10l5 5 5-5"/>',
    x: '<path d="M7 7l10 10M17 7L7 17"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>'
  };
  function icon(n, cls) { return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + ICON[n] + '</svg>'; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function live(root) { var r = h('span', 'lg-sr', { 'aria-live': 'polite' }); root.appendChild(r); return function (t) { r.textContent = ''; setTimeout(function () { r.textContent = t; }, 30); }; }

  /* ---------- dates ---------- */
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], WDF = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function ymd(d) { return d ? new Date(d.getFullYear(), d.getMonth(), d.getDate()) : null; }
  function same(a, b) { return !!(a && b) && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function addMonths(d, n) { var last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate(); return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last)); }
  function fmtDate(d) { return WD[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); }
  function fmtTime(hh, mm, h12) { return h12 ? (hh % 12 || 12) + ':' + pad(mm) + ' ' + (hh < 12 ? 'AM' : 'PM') : pad(hh) + ':' + pad(mm); }
  function fmtRange(a, b) {
    if (!b) return a.getDate() + ' ' + MON[a.getMonth()] + ' ' + a.getFullYear() + ' – …';
    if (a.getFullYear() !== b.getFullYear()) return a.getDate() + ' ' + MON[a.getMonth()] + ' ' + a.getFullYear() + ' – ' + b.getDate() + ' ' + MON[b.getMonth()] + ' ' + b.getFullYear();
    if (a.getMonth() !== b.getMonth()) return a.getDate() + ' ' + MON[a.getMonth()] + ' – ' + b.getDate() + ' ' + MON[b.getMonth()] + ' ' + b.getFullYear();
    return a.getDate() + ' – ' + b.getDate() + ' ' + MON[b.getMonth()] + ' ' + b.getFullYear();
  }
  LG.formatDate = fmtDate; LG.formatTime = fmtTime;

  /* Panels carry many small labels over moving light, so in dark mode they take more smoke than a plain card
     (-0.75 instead of -0.55), and fields more than a plain button (-0.82 instead of -0.7): a field's value is the
     one label that must read under any light. Light mode keeps the engine's frost. Follows theme changes. */
  var smoked = [];
  function isDark(el) { if (el.closest('.is-night')) return true; if (el.closest('.is-mist')) return false; var t = el.closest('[data-theme]'); return !!t && t.getAttribute('data-theme') === 'dark'; }
  function smoke(el, k) { el.__smoke = k || -0.75; smoked.push(el); applySmoke(el); }
  function applySmoke(el) { if (isDark(el)) el.setAttribute('data-lit-tint', String(el.__smoke)); else el.removeAttribute('data-lit-tint'); }
  if ('MutationObserver' in window) new MutationObserver(function () { smoked.forEach(applySmoke); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'], subtree: true });

  /* ---------- crisp motion: text never scales and only moves by whole pixels ----------
     glass(el, ...) moves a [data-lit] body that holds text. The DOM box only moves by whole pixels and never scales;
     the engine draws its glass with the exact sub-pixel offset and the scale (LitGlass.glassTransform). (tx, ty) is the
     motion, (sx, sy) the scale about (ox, oy) px from the box's top-left (its CSS transform-origin by default).
     It returns the motion so follow() can carry the box's children along with the scaled glass. */
  function gT(el, tx, ty, sx, sy) {
    if (LG.glassTransform) LG.glassTransform(el, tx, ty, sx, sy);
    else { var ix = Math.round(tx), iy = Math.round(ty), t = ix || iy ? 'translate(' + ix + 'px,' + iy + 'px)' : ''; if (el.style.transform !== t) el.style.transform = t; }
  }
  function origin(el) { var o = (getComputedStyle(el).transformOrigin || '').split(' '); return [parseFloat(o[0]) || 0, parseFloat(o[1]) || 0]; }
  function glass(el, tx, ty, sx, sy, ox, oy) {
    if (ox == null) { var o = origin(el); ox = o[0]; oy = o[1]; }
    var w = el.offsetWidth, h = el.offsetHeight, gx = tx + (w / 2 - ox) * (sx - 1), gy = ty + (h / 2 - oy) * (sy - 1);
    gT(el, gx, gy, sx, sy);
    return { tx: tx, ty: ty, sx: sx, sy: sy, ox: ox, oy: oy, dx: Math.round(gx), dy: Math.round(gy) };
  }
  // Carry a child of a glass() box to where the scaled glass puts it. Children with text move by whole pixels only
  // (the CSS translate property, so a lit button's own lean transform still applies); a text-free child (a lens) can
  // take its own translate (lx, ly) and scale (a, b) and is placed exactly, scaled with the glass.
  function relXY(c, el) { var x = 0, y = 0, n = c; while (n && n !== el) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return [x, y]; }
  function follow(c, m, el, lx, ly, a, b) {
    var w = c.offsetWidth, h = c.offsetHeight, p = relXY(c, el), cx = p[0] + w / 2, cy = p[1] + h / 2;
    var X = m.ox + (cx + (lx || 0) - m.ox) * m.sx + m.tx - m.dx - cx, Y = m.oy + (cy + (ly || 0) - m.oy) * m.sy + m.ty - m.dy - cy;
    if (a == null) { X = Math.round(X); Y = Math.round(Y); var t = X || Y ? X + 'px ' + Y + 'px' : ''; if (c.style.translate !== t) c.style.translate = t; return !!t; }
    c.style.transform = 'translate(' + X.toFixed(2) + 'px,' + Y.toFixed(2) + 'px) scale(' + (m.sx * a).toFixed(4) + ',' + (m.sy * b).toFixed(4) + ')';
  }
  // Every block of the box's content follows. A block moves as a whole, so wide or tall layout wrappers are opened up
  // and their parts move on their own (keeping them inside the scaling glass); controls, lit glass and scrollers stay whole.
  function whole(c) {
    if (c.hasAttribute('data-lit') || c.hasAttribute('tabindex') || /^(A|BUTTON|INPUT|SELECT|TEXTAREA|svg)$/.test(c.tagName)) return true;
    var r = c.getAttribute('role'); if (r && /^(menuitem|option|gridcell|tab|switch|button|listbox)/.test(r)) return true;
    var o = getComputedStyle(c).overflowY; return o === 'auto' || o === 'scroll';
  }
  function followAll(el, m, skip) {
    var old = el.__lgF || [], now = [], W = el.offsetWidth, H = el.offsetHeight;
    (function walk(p, d) {
      for (var c = p.firstElementChild; c; c = c.nextElementSibling) {
        if (c === skip || c.hidden || !c.offsetWidth) continue;
        if (d < 6 && c.firstElementChild && (c.offsetWidth > W * 0.6 || c.offsetHeight > H * 0.6) && !whole(c)) walk(c, d + 1);
        else if (follow(c, m, el)) now.push(c);
      }
    })(el, 0);
    old.forEach(function (c) { if (now.indexOf(c) < 0) c.style.translate = ''; });
    el.__lgF = now;
  }

  /* ---------- popover: one open at a time, flips to fit the stage, opens on the "open" spring ---------- */
  var current = null;
  // Outside presses close the open panel; the stage's own light / shape / ground toggles don't, so a panel can be viewed in each mode.
  document.addEventListener('pointerdown', function (e) { if (current && !current.root.contains(e.target) && !(e.target.closest && e.target.closest('.lg-mode'))) current.close(false); }, true);
  function Pop(root, field, panel, hooks) {
    var p = { root: root, open: false }, sc = S('open', 1); smoke(panel);
    function place() {
      panel.classList.remove('is-up', 'is-end'); panel.style.bottom = ''; gT(panel, 0, 0, 1, 1); if (hooks.fit) hooks.fit(null);
      var st = root.closest('.lg-stage'), b = st ? st.getBoundingClientRect() : { top: 0, left: 0, right: innerWidth, bottom: innerHeight };
      var a = hooks.anchor || field, r = panel.getBoundingClientRect(), f = a.getBoundingClientRect();
      if (r.right > b.right - 8 && f.right - r.width >= b.left + 8) panel.classList.add('is-end');
      if (r.bottom > b.bottom - 8 && (f.top - b.top - 16 >= r.height || f.top - b.top > b.bottom - f.bottom)) {
        panel.classList.add('is-up');
      }
      // still too tall for the stage: let a scrolling list give up the difference
      if (hooks.fit) { var up = panel.classList.contains('is-up'), room = up ? f.top - b.top - 16 : b.bottom - f.bottom - 16; if (r.height > room) hooks.fit(room); }
    }
    p.show = function (focus) {
      if (p.open) return; if (current && current !== p) current.close(false);
      current = p; p.open = true; panel.hidden = false; root.classList.add('is-open'); if (LG.menuState) LG.menuState(panel, true);
      if (field) field.setAttribute('aria-expanded', 'true');
      if (hooks.beforePlace) hooks.beforePlace();
      place(); sc.snap(0.9); sc.t = 1; render(); kick();
      if (hooks.opened) hooks.opened(focus);
    };
    p.close = function (refocus) {
      if (!p.open) return; p.open = false; if (current === p) current = null;
      panel.hidden = true; root.classList.remove('is-open'); if (LG.menuState) LG.menuState(panel, false);
      if (field) field.setAttribute('aria-expanded', 'false');
      if (hooks.closed) hooks.closed();
      if (refocus && field) field.focus({ preventScroll: true });
    };
    function render() { followAll(panel, glass(panel, 0, 0, sc.x, sc.x)); }
    p.snapOpen = function () { p.show(false); sc.snap(1); render(); };
    // The panel's text never scales: the panel box stays put and its glass opens from the corner by the field
    // (transform-origin); the content's rows step along with it by whole pixels.
    p.tick = function (dt) {
      if (!p.open) return false; sc.step(dt);
      var busy = moving(sc, 0.001); if (!busy) sc.snap(sc.t); render(); return busy;
    };
    p.place = place;
    // Tab stays inside the open panel; Escape closes it and returns focus to the field.
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); p.close(true); return; }
      if (e.key !== 'Tab') return;
      var f = [].filter.call(panel.querySelectorAll('button:not([disabled]),[tabindex="0"],input'), function (n) { return n.offsetWidth && !n.closest('[hidden]') && getComputedStyle(n).visibility !== 'hidden'; });
      if (!f.length) return; var i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus({ preventScroll: true }); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus({ preventScroll: true }); }
    });
    return p;
  }

  function makeField(root, o, iconName, labId, valId) {
    if (o.label) root.appendChild(h('span', 'lg-pk-label', { id: labId, 'data-lit-scrim': '' }, esc(o.label)));
    var f = h('button', 'lg-pk-field', { type: 'button', 'data-lit': 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-labelledby': (o.label ? labId + ' ' : '') + valId });
    if (o.width) f.style.minWidth = o.width + 'px';
    f.innerHTML = icon(iconName) + '<span class="lg-pk-value" id="' + valId + '"></span>' + icon('down', 'lg-pk-chev');
    root.appendChild(f); smoke(f, -0.82); return f;
  }

  /* ---------- lens: springs to a target box, stretches along its motion, refracts more while it moves ---------- */
  function Lens(el, inset, rest) {
    rest = rest == null ? 0.22 : rest;
    var L = { el: el, x: S('slide'), y: S('slide'), w: S('slide'), sw: S('open'), on: S('slide'), tn: S('slide', rest), lx: S('hoverX'), ly: S('hoverY'), px: 0, py: 0, vx: 0, vy: 0, init: false, hgt: 0 };
    inset = inset || 0;
    L.to = function (x, y, w, hh, snap) {
      if (x == null) { L.on.t = 0; kick(); return; }
      x += inset; y += inset; w -= inset * 2; L.hgt = hh - inset * 2;
      if (!L.init || snap || L.on.x < 0.05) { L.x.snap(x); L.y.snap(y); L.w.snap(w); L.px = x; L.py = y; L.init = true; } else { L.x.t = x; L.y.t = y; L.w.t = w; }
      L.on.t = 1; kick();
    };
    L.lean = function (dx, dy) { L.lx.t = dx; L.ly.t = dy; kick(); };
    L.tick = function (dt) {
      var a = [L.x, L.y, L.w, L.sw, L.on, L.tn, L.lx, L.ly]; a.forEach(function (s) { s.step(dt); });
      var d = Math.max(dt, 1e-3); L.vx = L.vx * 0.7 + (L.x.x - L.px) / d * 0.3; if (Math.abs(L.vx) < 1) L.vx = 0; L.vy = L.vy * 0.7 + (L.y.x - L.py) / d * 0.3; if (Math.abs(L.vy) < 1) L.vy = 0; L.px = L.x.x; L.py = L.y.x;
      var sp = Math.hypot(L.vx, L.vy), str = Math.min(sp / 1600, 0.3), ax = sp ? Math.abs(L.vx) / sp : 0, ay = sp ? Math.abs(L.vy) / sp : 0;
      var go = str > 0.015 || L.sw.x > 0.04; L.tn.t = go ? rest * 0.3 : rest;
      var s = L.on.x * (1 + 0.12 * L.sw.x), sx = s * (1 + str * ax - str * 0.45 * ay), sy = s * (1 + str * ay - str * 0.45 * ax + 0.06 * L.sw.x);
      if (L.on.x < 0.02 && L.on.t === 0) el.style.display = 'none'; else el.style.display = '';
      el.style.width = L.w.x.toFixed(2) + 'px'; el.style.height = L.hgt + 'px';
      el.style.transform = 'translate(' + (L.x.x + L.lx.x).toFixed(2) + 'px,' + (L.y.x + L.ly.x).toFixed(2) + 'px) scale(' + Math.max(0, sx).toFixed(4) + ',' + Math.max(0, sy).toFixed(4) + ')';
      el.dataset.litRefract = (22 + 16 * L.sw.x + 40 * str).toFixed(1);
      if (L.tn.x > 0.01) el.dataset.litTint = L.tn.x.toFixed(3); else delete el.dataset.litTint;
      return a.some(function (q) { return moving(q, 0.01); }) || sp > 2;
    };
    el.style.display = 'none';
    return L;
  }

  /* ---------- time wheels (shared by DatePicker and TimePicker) ---------- */
  function timeWheel(o) {
    var root = h('div', 'lg-tw', { role: 'group', 'aria-label': 'Time' });
    var lensEl = h('span', 'lg-tw-lens', { 'data-lit': 'lens', 'data-lit-tint': '0.22', 'aria-hidden': 'true' }); root.appendChild(lensEl);
    var hoursL = [], minsL = [], i;
    for (i = 0; i < (o.hour12 ? 12 : 24); i++) hoursL.push(o.hour12 ? String(i || 12) : pad(i));
    for (i = 0; i < 60; i += o.step) minsL.push(pad(i));
    var cols = [col('Hour', hoursL), col('Minute', minsL)];
    if (o.hour12) { cols.push(col('AM or PM', ['AM', 'PM'])); cols[2].el.classList.add('is-ampm'); }
    var sw = S('open'), tn = S('slide', 0.22), W = { el: root, lens: lensEl, cols: cols, clip: null };
    root.addEventListener('pointerenter', function () { sw.t = 0.15; kick(); });
    root.addEventListener('pointerleave', function () { sw.t = 0; kick(); });
    function rowH() { return (cols[0].opts[0] && cols[0].opts[0].offsetHeight) || 36; }
    function col(name, labels) {
      var c = { idx: 0, sp: S('slide'), anim: false, last: 0, vel: 0, to: 0 };
      c.el = h('div', 'lg-tw-col', { role: 'listbox', tabindex: '0', 'aria-label': name });
      c.opts = labels.map(function (t, k) {
        var e = h('div', 'lg-tw-opt', { role: 'option', id: nid('opt'), 'aria-selected': 'false' }); e.textContent = t;
        e.addEventListener('click', function () { setIdx(c, k, true); }); c.el.appendChild(e); return e;
      });
      c.el.addEventListener('scroll', function () {
        vis(c); if (c.anim || Math.abs(c.el.scrollTop - c.sp.x) < 1.5) return;
        hi(c, near(c)); clearTimeout(c.to); kick();
        c.to = setTimeout(function () { setIdx(c, near(c), true); }, 110);
      }, { passive: true });
      ['wheel', 'touchstart', 'pointerdown'].forEach(function (ev) { c.el.addEventListener(ev, function () { if (c.anim) { c.anim = false; c.sp.snap(c.el.scrollTop); } }, { passive: true }); });
      c.el.addEventListener('keydown', function (e) {
        var k = cols.indexOf(c), n = c.opts.length, d = { ArrowUp: -1, ArrowDown: 1, PageUp: -4, PageDown: 4 }[e.key];
        if (d) { e.preventDefault(); setIdx(c, clamp(c.idx + d, 0, n - 1), true); }
        else if (e.key === 'Home') { e.preventDefault(); setIdx(c, 0, true); }
        else if (e.key === 'End') { e.preventDefault(); setIdx(c, n - 1, true); }
        else if (e.key === 'ArrowLeft' && k > 0) { e.preventDefault(); cols[k - 1].el.focus({ preventScroll: true }); }
        else if (e.key === 'ArrowRight' && k < cols.length - 1) { e.preventDefault(); cols[k + 1].el.focus({ preventScroll: true }); }
        else if (e.key === 'Enter') { e.preventDefault(); if (o.onEnter) o.onEnter(); }
        else if (n === 2 && /^[ap]$/i.test(e.key)) { setIdx(c, /a/i.test(e.key) ? 0 : 1, true); }
      });
      root.appendChild(c.el); return c;
    }
    function near(c) { return clamp(Math.round(c.el.scrollTop / rowH()), 0, c.opts.length - 1); }
    function hi(c, k) { c.opts.forEach(function (e, j) { e.classList.toggle('is-sel', j === k); e.setAttribute('aria-selected', String(j === k)); }); c.el.setAttribute('aria-activedescendant', c.opts[k].id); }
    // Options scrolled out of the column are hidden, so nothing reads them where they can't be seen.
    function vis(c) {
      var t = c.el.scrollTop, H = c.el.clientHeight, rh = rowH(), pt = (H - rh) / 2;
      c.opts.forEach(function (e, j) { var y = pt + j * rh - t; e.style.visibility = (y + rh <= 1 || y >= H - 1) ? 'hidden' : ''; });
    }
    function setIdx(c, k, animate, silent) {
      var changed = k !== c.idx; c.idx = k; hi(c, k); clearTimeout(c.to);
      var y = k * rowH();
      if (animate && !reduce && root.offsetWidth) { c.sp.x = c.el.scrollTop; c.sp.t = y; c.anim = true; kick(); }
      else { c.anim = false; c.sp.snap(y); c.el.scrollTop = y; vis(c); }
      if (changed && !silent && o.onChange) o.onChange(W.get());
    }
    W.get = function () {
      var hh = cols[0].idx, mm = cols[1].idx * o.step;
      if (o.hour12) hh = hh % 12 + (cols[2].idx ? 12 : 0);
      return { h: hh, m: mm };
    };
    W.set = function (hh, mm, animate) {
      if (o.hour12) { setIdx(cols[0], hh % 12, animate, true); setIdx(cols[2], hh >= 12 ? 1 : 0, animate, true); }
      else setIdx(cols[0], clamp(hh, 0, 23), animate, true);
      setIdx(cols[1], clamp(Math.round(mm / o.step), 0, cols[1].opts.length - 1), animate, true);
    };
    W.sync = function () { cols.forEach(function (c) { setIdx(c, c.idx, false, true); }); };
    W.focus = function () { cols[0].el.focus({ preventScroll: true }); };
    W.tick = function (dt) {
      var busy = false, sp = 0;
      cols.forEach(function (c) {
        if (c.anim) {
          c.sp.step(dt); c.el.scrollTop = c.sp.x; vis(c);
          if (!moving(c.sp, 0.4)) { c.anim = false; c.sp.snap(c.sp.t); c.el.scrollTop = c.sp.t; vis(c); } else busy = true;
        }
        var t = c.el.scrollTop; c.vel = c.vel * 0.7 + (t - c.last) / Math.max(dt, 1e-3) * 0.3; if (Math.abs(c.vel) < 1) c.vel = 0; c.last = t; sp = Math.max(sp, Math.abs(c.vel));
      });
      sw.step(dt); tn.step(dt);
      var str = Math.min(sp / 1800, 0.3); tn.t = str > 0.015 ? 0 : 0.22;
      lensEl.style.transform = 'scale(' + (1 + 0.015 * sw.x - 0.12 * str).toFixed(4) + ',' + (1 + 0.08 * sw.x + str).toFixed(4) + ')';
      lensEl.dataset.litRefract = (24 + 10 * sw.x + 44 * str).toFixed(1);
      if (tn.x > 0.01) lensEl.dataset.litTint = tn.x.toFixed(3); else delete lensEl.dataset.litTint;
      return busy || sp > 4 || moving(sw, 0.004) || moving(tn, 0.004);
    };
    W.set(o.h || 0, o.m || 0, false);
    return W;
  }

  /* ======================= DatePicker ======================= */
  LG.datePicker = function (root, opts) {
    opts = opts || {};
    var o = {
      time: opts.time || false, step: opts.step || 5, hour12: opts.hour12 !== false, range: !!opts.range,
      weekStart: opts.weekStart == null ? 1 : opts.weekStart, min: ymd(opts.min), max: ymd(opts.max), isDisabled: opts.isDisabled,
      today: ymd(opts.today || new Date()), label: opts.label || root.getAttribute('data-label'), width: opts.width
    };
    if (o.range) o.time = false;
    o.placeholder = opts.placeholder || (o.range ? 'Pick dates' : 'Pick a date');
    var timeOn = o.time === 'required' || (!!o.time && !!opts.includeTime);
    var sel = null, start = null, end = null, hoverD = null, hh = 9, mm = 0;
    if (o.range && opts.value) { start = ymd(opts.value.start); end = ymd(opts.value.end); }
    else if (opts.value) { sel = ymd(opts.value); hh = opts.value.getHours(); mm = opts.value.getMinutes(); }
    if (opts.time && !opts.value) { hh = 9; mm = 0; }
    mm = Math.round(mm / o.step) * o.step; if (mm >= 60) mm = 60 - o.step;
    var focusD = sel || start || o.today, view = new Date(focusD.getFullYear(), focusD.getMonth(), 1);

    root.classList.add('lg-pk', 'lg-dp');
    var labId = nid('lab'), valId = nid('val'), titleId = nid('title'), say = live(root);
    var field = makeField(root, o, 'cal', labId, valId), valEl = field.querySelector('.lg-pk-value');
    var hidden = opts.name ? h('input', null, { type: 'hidden', name: opts.name }) : null; if (hidden) root.appendChild(hidden);
    var panel = h('div', 'lg-pk-pop lg-dp-panel', { 'data-lit': 'card', role: 'dialog', 'aria-modal': 'true', 'aria-label': o.range ? 'Choose dates' : 'Choose date' });
    panel.hidden = true;
    var body = h('div', 'lg-dp-body'), cal = h('div', 'lg-dp-cal');
    var head = h('div', 'lg-pk-head');
    var prev = h('button', 'lg-pk-icon', { type: 'button', 'aria-label': 'Previous month' }, icon('left'));
    var title = h('div', 'lg-pk-title', { id: titleId, 'aria-live': 'polite' });
    var next = h('button', 'lg-pk-icon', { type: 'button', 'aria-label': 'Next month' }, icon('right'));
    var todayBtn = h('button', 'lg-pk-text', { type: 'button' }, o.range ? 'Clear' : 'Today');
    head.appendChild(title); var nav = h('div', 'lg-pk-nav'); if (!o.range) nav.appendChild(todayBtn); nav.appendChild(prev); nav.appendChild(next); head.appendChild(nav);
    var grid = h('div', 'lg-dp-grid', { role: 'grid', 'aria-labelledby': titleId });
    var wk = h('div', 'lg-dp-wk', { role: 'row' });
    for (var i = 0; i < 7; i++) { var wd = (o.weekStart + i) % 7; wk.appendChild(h('span', null, { role: 'columnheader', 'aria-label': WDF[wd] }, WD[wd].slice(0, 2))); }
    var rows = h('div', 'lg-dp-rows', { role: 'rowgroup' }), cells = [];
    for (var r = 0; r < 6; r++) {
      var row = h('div', 'lg-dp-row', { role: 'row' });
      for (var c = 0; c < 7; c++) { var cell = h('div', 'lg-dp-day', { role: 'gridcell', tabindex: '-1' }); row.appendChild(cell); cells.push({ el: cell, d: null }); }
      rows.appendChild(row);
    }
    var lensA = Lens(h('span', 'lg-dp-lens', { 'data-lit': 'lens', 'aria-hidden': 'true' }), 1), lensB = null;
    rows.appendChild(lensA.el);
    if (o.range) { lensB = Lens(h('span', 'lg-dp-lens', { 'data-lit': 'lens', 'aria-hidden': 'true' }), 1); rows.appendChild(lensB.el); }
    grid.appendChild(wk); grid.appendChild(rows); cal.appendChild(head); cal.appendChild(grid); body.appendChild(cal);

    var wheel = null, tWrap = null, tIn = null, tw = S('slide', timeOn ? 1 : 0), twW = 0, twLast = -1;
    if (o.time) {
      tWrap = h('div', 'lg-dp-time'); tIn = h('div', 'lg-dp-time-in');
      tIn.appendChild(h('div', 'lg-pk-title', null, 'Time'));
      wheel = timeWheel({ hour12: o.hour12, step: o.step, h: hh, m: mm, onChange: function (t) { hh = t.h; mm = t.m; text(); emit(); }, onEnter: function () { pop.close(true); } });
      tIn.appendChild(wheel.el); tWrap.appendChild(tIn); body.appendChild(tWrap);
      if (!timeOn) tWrap.style.display = 'none';
    }
    panel.appendChild(body);

    var foot = h('div', 'lg-pk-foot'), swBtn = null, hint = null, done = null;
    if (o.time === true) {
      var swId = nid('sw'), swLab = h('label', 'lg-pk-switch');
      swLab.innerHTML = '<span id="' + swId + '">Include time</span>';
      swBtn = h('button', 'lg-switch', { type: 'button', role: 'switch', 'aria-checked': String(timeOn), 'aria-labelledby': swId }, '<span class="knob lg-glass"></span>');
      swLab.appendChild(swBtn); foot.appendChild(swLab);
      swBtn.addEventListener('click', function (e) { e.preventDefault(); setTime(!timeOn); });
    }
    if (o.range) { hint = h('span', 'lg-pk-hint'); foot.appendChild(hint); }
    foot.appendChild(h('span', 'lg-pk-grow'));
    if (o.range) foot.appendChild(todayBtn);
    done = h('button', 'lg-btn sm primary', { type: 'button' }, 'Done'); if (o.time) foot.appendChild(done);
    if (o.time || o.range) panel.appendChild(foot); root.appendChild(panel);

    var pop = Pop(root, field, panel, {
      beforePlace: function () { focusD = clampD(sel || start || o.today); view = new Date(focusD.getFullYear(), focusD.getMonth(), 1); render(); if (wheel) wheel.sync(); },
      opened: function (focus) { syncLens(true); if (focus) focusCell(); },
      closed: function () { hoverD = null; if (o.range && start && !end) { end = null; } render(); }
    });

    function disabled(d) { return (o.min && d < o.min) || (o.max && d > o.max) || (o.isDisabled ? !!o.isDisabled(d) : false); }
    function clampD(d) { if (o.min && d < o.min) return o.min; if (o.max && d > o.max) return o.max; return d; }
    function value() {
      if (o.range) return { start: start, end: end };
      if (!sel) return null; var d = new Date(sel); if (timeOn) d.setHours(hh, mm, 0, 0); return d;
    }
    function text() {
      var t = '';
      if (o.range) t = start ? fmtRange(start, end) : '';
      else if (sel) t = fmtDate(sel) + (timeOn ? ', ' + fmtTime(hh, mm, o.hour12) : '');
      valEl.textContent = t || o.placeholder; valEl.classList.toggle('is-empty', !t);
      if (hidden) { var v = value(); hidden.value = o.range ? (start ? iso(start) + '/' + (end ? iso(end) : '') : '') : (v ? (timeOn ? iso(v) + 'T' + pad(hh) + ':' + pad(mm) : iso(v)) : ''); }
      if (hint) hint.textContent = !start || end ? 'Pick a start date' : 'Pick an end date';
      done.hidden = !(timeOn || o.range);
    }
    function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    function emit() { if (opts.onChange) opts.onChange(value(), { includeTime: timeOn }); }
    function band() { if (!o.range || !start) return null; var e = end || (hoverD && hoverD > start ? hoverD : null); return e ? [start, e] : null; }

    function render(slide) {
      var y = view.getFullYear(), m = view.getMonth(), off = (new Date(y, m, 1).getDay() - o.weekStart + 7) % 7, b = band();
      title.textContent = MONTH[m] + ' ' + y;
      cells.forEach(function (c, k) {
        var d = new Date(y, m, 1 - off + k), out = d.getMonth() !== m, dis = disabled(d), today = same(d, o.today);
        var isSel = o.range ? (same(d, start) || same(d, end)) : same(d, sel);
        var inB = b && d > b[0] && d < b[1], isS = b && same(d, b[0]), isE = b && same(d, b[1]);
        c.d = d; c.el.textContent = d.getDate();
        c.el.className = 'lg-dp-day' + (out ? ' is-out' : '') + (dis ? ' is-dis' : '') + (today ? ' is-today' : '') + (isSel ? ' is-sel' : '') +
          (inB ? ' is-band' : '') + (isS ? ' is-start has-band' : '') + (isE ? ' is-end has-band' : '');
        c.el.setAttribute('aria-selected', String(isSel || !!inB));
        if (dis) c.el.setAttribute('aria-disabled', 'true'); else c.el.removeAttribute('aria-disabled');
        if (today) c.el.setAttribute('aria-current', 'date'); else c.el.removeAttribute('aria-current');
        c.el.setAttribute('aria-label', WDF[d.getDay()] + ' ' + d.getDate() + ' ' + MONTH[d.getMonth()] + ' ' + d.getFullYear() + (today ? ', today' : '') + (dis ? ', unavailable' : ''));
        c.el.tabIndex = same(d, focusD) ? 0 : -1;
      });
      prev.disabled = !!(o.min && new Date(y, m, 0) < o.min); next.disabled = !!(o.max && new Date(y, m + 1, 1) > o.max);
      if (slide) { rows.classList.remove('is-slide-next', 'is-slide-prev'); void rows.offsetWidth; rows.classList.add(slide > 0 ? 'is-slide-next' : 'is-slide-prev'); }
      text(); syncLens(!!slide);
    }
    function cellOf(d) { for (var k = 0; k < cells.length; k++) if (same(cells[k].d, d)) return cells[k].el; return null; }
    function lensTo(L, d, snap) { var e = d && cellOf(d); if (!e || !pop.open) { L.to(null); return; } L.to(e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight, snap); }
    function syncLens(snap) {
      if (!o.range) { lensTo(lensA, sel, snap); return; }
      lensTo(lensA, start, snap); lensTo(lensB, end || (start && hoverD && hoverD > start ? hoverD : null), snap);
    }
    function goMonth(d, dir) { var nv = new Date(d.getFullYear(), d.getMonth(), 1); if (nv.getTime() === view.getTime()) return false; view = nv; render(dir); return true; }
    function focusCell() { var e = cellOf(focusD); if (e) e.focus({ preventScroll: true }); }

    function choose(d, ptr) {
      if (disabled(d)) return; focusD = d;
      if (!o.range) {
        sel = d; if (!goMonth(d, d < view ? -1 : 1)) render(); emit();
        say(fmtDate(d) + ' selected');
        if (!timeOn) { if (ptr && !reduce) setTimeout(function () { pop.close(true); }, 240); else pop.close(true); }
        return;
      }
      if (!start || end || d < start) { start = d; end = null; hoverD = null; say('Start ' + fmtDate(d) + '. Pick an end date'); if (!goMonth(d, d < view ? -1 : 1)) render(); return; }
      end = d; hoverD = null; if (!goMonth(d, 1)) render(); emit(); say(fmtRange(start, end) + ' selected');
      if (ptr && !reduce) setTimeout(function () { pop.close(true); }, 260); else pop.close(true);
    }
    function setTime(on) {
      if (o.time !== true) return; timeOn = on; swBtn.setAttribute('aria-checked', String(on)); tw.t = on ? 1 : 0;
      if (on) { tWrap.style.display = ''; tWrap.style.width = '0px'; twW = tIn.offsetWidth; wheel.sync(); }
      text(); emit(); kick();
    }

    field.addEventListener('click', function () { if (pop.open) pop.close(false); else pop.show(true); });
    field.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' && !pop.open) { e.preventDefault(); pop.show(true); } });
    prev.addEventListener('click', function () { focusD = clampD(addMonths(focusD, -1)); goMonth(addMonths(view, -1), -1); });
    next.addEventListener('click', function () { focusD = clampD(addMonths(focusD, 1)); goMonth(addMonths(view, 1), 1); });
    todayBtn.addEventListener('click', function () {
      if (o.range) { start = end = hoverD = null; render(); emit(); say('Dates cleared'); return; }
      if (!disabled(o.today)) choose(o.today, false); else { focusD = clampD(o.today); goMonth(focusD, 0) || render(); }
    });
    done.addEventListener('click', function () { pop.close(true); });

    var down = null;
    rows.addEventListener('pointerdown', function (e) {
      var k = cells.findIndex(function (c) { return c.el === e.target; }); if (k < 0 || disabled(cells[k].d)) return;
      var L = o.range && start && !end && cells[k].d > start ? lensB : lensA; down = L;
      var el = cells[k].el; L.to(el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight); L.sw.t = 1; kick();
    });
    window.addEventListener('pointerup', function () { if (!down) return; var L = down; down = null; L.sw.t = 0; kick(); setTimeout(function () { if (pop.open) syncLens(); }, 0); });
    rows.addEventListener('click', function (e) { var k = cells.findIndex(function (c) { return c.el === e.target; }); if (k >= 0) choose(cells[k].d, true); });
    rows.addEventListener('pointermove', function (e) {
      var k = cells.findIndex(function (c) { return c.el === e.target; }); if (k < 0) return; var c = cells[k];
      if (o.range && start && !end && !same(hoverD, c.d) && !disabled(c.d)) { hoverD = c.d; render(); }
      var L = c.el.classList.contains('is-sel') ? (o.range && same(c.d, end) ? lensB : lensA) : null;
      [lensA, lensB].forEach(function (q) { if (q && q !== L) { q.lean(0, 0); if (q !== down) q.sw.t = 0; } });
      if (L) { var b = c.el.getBoundingClientRect(); L.lean(clamp((e.clientX - b.left - b.width / 2) * 0.12, -3, 3), clamp((e.clientY - b.top - b.height / 2) * 0.12, -3, 3)); if (L !== down) L.sw.t = 0.18; }
    });
    rows.addEventListener('pointerleave', function () { [lensA, lensB].forEach(function (q) { if (q) { q.lean(0, 0); if (q !== down) q.sw.t = 0; } }); });
    rows.addEventListener('keydown', function (e) {
      var d = focusD, n = null, ws = (d.getDay() - o.weekStart + 7) % 7;
      switch (e.key) {
        case 'ArrowLeft': n = addDays(d, -1); break; case 'ArrowRight': n = addDays(d, 1); break;
        case 'ArrowUp': n = addDays(d, -7); break; case 'ArrowDown': n = addDays(d, 7); break;
        case 'PageUp': n = addMonths(d, e.shiftKey ? -12 : -1); break; case 'PageDown': n = addMonths(d, e.shiftKey ? 12 : 1); break;
        case 'Home': n = addDays(d, -ws); break; case 'End': n = addDays(d, 6 - ws); break;
        case 'Enter': case ' ': e.preventDefault(); choose(d, false); if (pop.open) focusCell(); return;
        default: return;
      }
      e.preventDefault(); focusD = n;
      if (o.range && start && !end) hoverD = n > start ? n : null;
      if (!goMonth(n, n < d ? -1 : 1)) render();
      focusCell();
    });

    addTick(function (dt) {
      var busy = pop.tick(dt);
      if (lensA.tick(dt)) busy = true; if (lensB && lensB.tick(dt)) busy = true;
      if (wheel && pop.open && timeOn && tw.x > 0.5 && wheel.tick(dt)) busy = true;
      if (tWrap) {
        tw.step(dt); if (moving(tw, 0.002)) busy = true;
        if (tw.x !== twLast) {
          twLast = tw.x; var settled = !moving(tw, 0.002);
          if (settled && !timeOn) { tWrap.style.display = 'none'; tWrap.style.width = ''; }
          else if (settled) { tWrap.style.width = ''; tIn.style.opacity = ''; wheel.lens.style.width = ''; wheel.lens.style.right = ''; }
          else {
            if (!twW) twW = tIn.offsetWidth; var w = Math.max(0, twW * tw.x); tWrap.style.width = w.toFixed(1) + 'px';
            tIn.style.opacity = clamp(tw.x * 1.6 - 0.5, 0, 1).toFixed(3);
            var lx = wheel.el.getBoundingClientRect().left - tWrap.getBoundingClientRect().left, full = wheel.el.offsetWidth, vw = clamp(w - lx - 1, 0, full);
            wheel.lens.style.right = 'auto'; wheel.lens.style.width = vw.toFixed(1) + 'px'; wheel.lens.style.visibility = vw < 10 ? 'hidden' : '';
          }
        }
      }
      return busy;
    });

    text();
    if (opts.open) pop.snapOpen();
    var api = {
      el: root, field: field, panel: panel,
      value: value,
      setValue: function (v) { if (o.range) { start = ymd(v && v.start); end = ymd(v && v.end); } else { sel = ymd(v); if (v) { hh = v.getHours(); mm = v.getMinutes(); if (wheel) wheel.set(hh, mm, false); } } render(); },
      includeTime: function (on) { if (on == null) return timeOn; setTime(!!on); },
      open: function () { pop.show(true); }, close: function () { pop.close(false); }
    };
    root.__lgPicker = api; return api;
  };

  /* ======================= TimePicker ======================= */
  LG.timePicker = function (root, opts) {
    opts = opts || {};
    var o = { step: opts.step || 5, hour12: opts.hour12 !== false, label: opts.label || root.getAttribute('data-label'), width: opts.width || 168 };
    var v = opts.value ? { h: opts.value.h != null ? opts.value.h : opts.value.getHours(), m: opts.value.m != null ? opts.value.m : opts.value.getMinutes() } : null;
    if (v) { v.m = Math.min(60 - o.step, Math.round(v.m / o.step) * o.step); }
    root.classList.add('lg-pk', 'lg-tp');
    var labId = nid('lab'), valId = nid('val'), say = live(root);
    var field = makeField(root, o, 'clock', labId, valId), valEl = field.querySelector('.lg-pk-value');
    var hidden = opts.name ? h('input', null, { type: 'hidden', name: opts.name }) : null; if (hidden) root.appendChild(hidden);
    var panel = h('div', 'lg-pk-pop lg-tp-panel', { 'data-lit': 'card', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Choose time' }); panel.hidden = true;
    var head = h('div', 'lg-pk-head'); head.appendChild(h('div', 'lg-pk-title', null, 'Time'));
    head.appendChild(h('span', 'lg-pk-hint', null, o.hour12 ? '12-hour' : '24-hour')); panel.appendChild(head);
    var wheel = timeWheel({ hour12: o.hour12, step: o.step, h: v ? v.h : 9, m: v ? v.m : 0, onChange: function (t) { v = t; text(); if (opts.onChange) opts.onChange(v); }, onEnter: function () { pop.close(true); } });
    panel.appendChild(wheel.el);
    var foot = h('div', 'lg-pk-foot'), now = h('button', 'lg-pk-text', { type: 'button' }, 'Now'), done = h('button', 'lg-btn sm primary', { type: 'button' }, 'Done');
    foot.appendChild(now); foot.appendChild(h('span', 'lg-pk-grow')); foot.appendChild(done); panel.appendChild(foot); root.appendChild(panel);
    function text() {
      valEl.textContent = v ? fmtTime(v.h, v.m, o.hour12) : (opts.placeholder || 'Pick a time'); valEl.classList.toggle('is-empty', !v);
      if (hidden) hidden.value = v ? pad(v.h) + ':' + pad(v.m) : '';
    }
    var pop = Pop(root, field, panel, {
      beforePlace: function () { wheel.sync(); },
      opened: function (focus) { if (!v) { v = wheel.get(); text(); } if (focus) wheel.focus({ preventScroll: true }); }
    });
    field.addEventListener('click', function () { if (pop.open) pop.close(false); else pop.show(true); });
    field.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' && !pop.open) { e.preventDefault(); pop.show(true); } });
    now.addEventListener('click', function () { var d = new Date(); wheel.set(d.getHours(), Math.min(60 - o.step, Math.round(d.getMinutes() / o.step) * o.step), true); v = wheel.get(); text(); say(fmtTime(v.h, v.m, o.hour12)); if (opts.onChange) opts.onChange(v); });
    done.addEventListener('click', function () { pop.close(true); });
    addTick(function (dt) { var b = pop.tick(dt); if (pop.open && wheel.tick(dt)) b = true; return b; });
    text(); if (opts.open) pop.snapOpen();
    var api = { el: root, field: field, panel: panel, value: function () { return v; }, setValue: function (t) { v = t; if (t) wheel.set(t.h, t.m, false); text(); },
      open: function () { pop.show(true); }, close: function () { pop.close(false); } };
    root.__lgPicker = api; return api;
  };

  /* ======================= Avatar ======================= */
  function initials(n) { var p = String(n || '').trim().split(/\s+/).filter(Boolean); return ((p[0] || '').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase(); }
  function tint(n) { var x = 2166136261; n = String(n || ''); for (var k = 0; k < n.length; k++) { x ^= n.charCodeAt(k); x = Math.imul(x, 16777619); } x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; return (x >>> 0) % 6; }
  LG.initials = initials; LG.avatarTint = tint;
  var PRES = { online: 'online', away: 'away', busy: 'busy', offline: 'offline' };
  LG.avatar = function (name, o) {
    o = o || {}; var s = o.size || 32;
    var e = h('span', 'lg-avatar', o.decorative ? { 'aria-hidden': 'true', 'data-tint': tint(name) } : { role: 'img', 'aria-label': name + (o.presence ? ', ' + o.presence : ''), 'data-tint': tint(name) });
    e.style.setProperty('--av', s + 'px');
    e.innerHTML = '<span class="lg-avatar-i" aria-hidden="true">' + esc(initials(name)) + '</span>' + (PRES[o.presence] ? '<span class="lg-avatar-dot is-' + o.presence + '" aria-hidden="true"></span>' : '');
    return e;
  };
  // Hydrate <span class="lg-avatar" data-name data-size data-presence> and <div class="lg-avatar-group" data-max data-size>.
  LG.avatars = function (root) {
    root = root || document;
    root.querySelectorAll('.lg-avatar[data-name]').forEach(function (e) {
      if (e.__av) return; e.__av = 1;
      var n = e.getAttribute('data-name'), a = LG.avatar(n, { size: +e.getAttribute('data-size') || 0 || undefined, presence: e.getAttribute('data-presence') });
      if (e.getAttribute('data-size')) e.style.setProperty('--av', e.getAttribute('data-size') + 'px');
      e.setAttribute('data-tint', a.getAttribute('data-tint')); if (!e.hasAttribute('aria-hidden')) { e.setAttribute('role', 'img'); e.setAttribute('aria-label', a.getAttribute('aria-label')); }
      e.innerHTML = a.innerHTML;
    });
    root.querySelectorAll('.lg-avatar-group').forEach(function (g) {
      if (g.__av) return; g.__av = 1; g.setAttribute('role', 'group');
      var max = +g.getAttribute('data-max') || 0, kids = [].slice.call(g.querySelectorAll(':scope > .lg-avatar')), sz = g.getAttribute('data-size');
      if (sz) kids.forEach(function (k) { k.style.setProperty('--av', sz + 'px'); });
      if (max && kids.length > max) {
        var extra = kids.slice(max - 1); extra.forEach(function (k) { k.remove(); });
        var more = h('span', 'lg-avatar is-more', { role: 'img', 'aria-label': extra.length + ' more: ' + extra.map(function (k) { return k.getAttribute('data-name'); }).join(', ') }, '+' + extra.length);
        if (sz) more.style.setProperty('--av', sz + 'px'); g.appendChild(more);
      }
      // earlier faces sit on top, so every set of initials stays whole
      var all = g.querySelectorAll(':scope > .lg-avatar'); all.forEach(function (k, j) { k.style.zIndex = String(all.length - j); });
    });
  };

  /* ======================= PeoplePicker ======================= */
  LG.peoplePicker = function (root, opts) {
    opts = opts || {};
    var people = (opts.people || []).map(function (p, k) { return { id: p.id || 'p' + k, name: p.name, detail: p.detail || '', email: p.email || '', presence: p.presence }; });
    function find(x) { for (var k = 0; k < people.length; k++) if (people[k].id === x || people[k].name === x || people[k] === x) return people[k]; return null; }
    var single = !!opts.single, max = single ? 1 : (opts.max || Infinity), chosen = (opts.value || []).map(find).filter(Boolean).slice(0, max);
    var label = opts.label || root.getAttribute('data-label'), ph = opts.placeholder || (single ? 'Search people' : 'Add people');
    root.classList.add('lg-pk', 'lg-pp'); if (opts.width) root.style.setProperty('--lg-pp-w', opts.width + 'px');
    var labId = nid('lab'), listId = nid('list'), say = live(root);
    if (label) root.appendChild(h('span', 'lg-pk-label', { id: labId, 'data-lit-scrim': '' }, esc(label)));
    var fieldEl = h('div', 'lg-pp-field', { 'data-lit': 'track' }, icon('search')); smoke(fieldEl, -0.8);
    var chipsEl = h('ul', 'lg-pp-chips', { 'aria-label': single ? 'Selected person' : 'Selected people' });
    var input = h('input', 'lg-pp-input', { type: 'text', role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': listId, 'aria-labelledby': label ? labId : null, 'aria-label': label ? null : 'People', autocomplete: 'off', spellcheck: 'false' });
    fieldEl.appendChild(chipsEl); fieldEl.appendChild(input); root.appendChild(fieldEl);
    var panel = h('div', 'lg-pk-pop lg-pp-panel', { 'data-lit': 'card' }); panel.hidden = true;
    var list = h('div', 'lg-pp-list', { role: 'listbox', id: listId, 'aria-label': 'People' + (single ? '' : ', press Enter to add') });
    var msg = h('div', 'lg-pp-msg', { role: 'status' }); var lensEl = h('span', 'lg-pp-lens', { 'data-lit': 'lens', 'aria-hidden': 'true' });
    panel.appendChild(list); panel.appendChild(msg); panel.appendChild(lensEl); root.appendChild(panel);
    var lens = Lens(lensEl, 0, 0.6), res = [], rowsEl = [], active = 0;
    var pop = Pop(root, null, panel, {
      anchor: fieldEl,
      fit: function (room) { list.style.maxHeight = room == null ? '' : Math.max(104, room - (panel.offsetHeight - list.offsetHeight)) + 'px'; },
      beforePlace: function () { input.setAttribute('aria-expanded', 'true'); renderList(true); },
      closed: function () { input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); lens.to(null); }
    });
    if (opts.query) input.value = opts.query;
    function full() { return !single && chosen.length >= max; }
    function results() {
      var q = input.value.trim().toLowerCase();
      var r = people.filter(function (p) { return (single || chosen.indexOf(p) < 0) && (!q || (p.name + ' ' + p.detail + ' ' + p.email).toLowerCase().indexOf(q) >= 0); });
      if (q) r.sort(function (a, b) { var x = a.name.toLowerCase().indexOf(q) === 0 ? 0 : 1, y = b.name.toLowerCase().indexOf(q) === 0 ? 0 : 1; return x - y; });
      return r;
    }
    function hit(name, q) {
      var k = q ? name.toLowerCase().indexOf(q) : -1; if (k < 0) return esc(name);
      return esc(name.slice(0, k)) + '<mark>' + esc(name.slice(k, k + q.length)) + '</mark>' + esc(name.slice(k + q.length));
    }
    function renderList(snap) {
      var q = input.value.trim().toLowerCase(); list.innerHTML = ''; rowsEl = []; res = full() ? [] : results();
      msg.hidden = !!res.length;
      if (full()) msg.textContent = 'You can add up to ' + max + ' people. Remove one to add another.';
      else if (!res.length) msg.textContent = 'No matches for “' + input.value.trim() + '”';
      res.forEach(function (p, k) {
        var isSel = single && chosen[0] === p, row = h('div', 'lg-pp-opt', { role: 'option', id: nid('opt'), 'aria-selected': String(isSel) });
        var sub = p.detail; if (q && (p.name + ' ' + p.detail).toLowerCase().indexOf(q) < 0 && p.email) sub = p.email;
        row.appendChild(LG.avatar(p.name, { size: 32, presence: p.presence, decorative: true }));
        row.appendChild(h('span', 'lg-pp-txt', null, '<span class="lg-pp-name">' + hit(p.name, q) + '</span><span class="lg-pp-sub">' + esc(sub) + '</span>'));
        if (isSel) row.insertAdjacentHTML('beforeend', icon('check'));
        row.addEventListener('pointermove', function () { if (active !== k) setActive(k); });
        row.addEventListener('pointerdown', function (e) { e.preventDefault(); lens.sw.t = 1; kick(); });
        row.addEventListener('click', function () { lens.sw.t = 0; add(p); });
        list.appendChild(row); rowsEl.push(row);
      });
      setActive(clamp(active, 0, Math.max(0, res.length - 1)), snap);
    }
    function setActive(k, snap) {
      active = k; rowsEl.forEach(function (r, j) { r.classList.toggle('is-active', j === k); });
      var r = rowsEl[k]; if (!r) { input.removeAttribute('aria-activedescendant'); lens.to(null); return; }
      input.setAttribute('aria-activedescendant', r.id);
      if (r.offsetTop < list.scrollTop) list.scrollTop = r.offsetTop; else if (r.offsetTop + r.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = r.offsetTop + r.offsetHeight - list.clientHeight;
      placeLens(snap);
    }
    function placeLens(snap) {
      var r = rowsEl[active]; if (!r || !pop.open) { lens.to(null); return; }
      var y = list.offsetTop + r.offsetTop - list.scrollTop;
      if (y < list.offsetTop - 4 || y + r.offsetHeight > list.offsetTop + list.clientHeight + 4) { lens.to(null); return; }
      lens.to(list.offsetLeft + r.offsetLeft, y, r.offsetWidth, r.offsetHeight, snap);
    }
    list.addEventListener('scroll', function () {
      var t = list.scrollTop, H = list.clientHeight;
      rowsEl.forEach(function (r) { r.style.visibility = (r.offsetTop + r.offsetHeight < t || r.offsetTop > t + H) ? 'hidden' : ''; });
      placeLens(true);
    }, { passive: true });
    panel.addEventListener('pointerleave', function () { lens.sw.t = 0; kick(); });
    function renderChips() {
      chipsEl.innerHTML = '';
      chosen.forEach(function (p) {
        var li = h('li', 'lg-pp-chip'); li.appendChild(LG.avatar(p.name, { size: 20, decorative: true }));
        li.appendChild(h('span', null, null, esc(p.name)));
        var x = h('button', 'lg-pp-x', { type: 'button', tabindex: '-1', 'aria-label': 'Remove ' + p.name }, icon('x'));
        x.addEventListener('click', function (e) { e.stopPropagation(); remove(p, true); });
        x.addEventListener('keydown', function (e) {
          var xs = [].slice.call(chipsEl.querySelectorAll('.lg-pp-x')), k = xs.indexOf(x);
          if (e.key === 'ArrowLeft' && k > 0) { e.preventDefault(); xs[k - 1].focus({ preventScroll: true }); }
          else if (e.key === 'ArrowRight') { e.preventDefault(); if (k < xs.length - 1) xs[k + 1].focus({ preventScroll: true }); else input.focus({ preventScroll: true }); }
          else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); remove(p, false); var ys = chipsEl.querySelectorAll('.lg-pp-x'); if (ys.length) ys[Math.max(0, k - 1)].focus({ preventScroll: true }); else input.focus({ preventScroll: true }); }
          else if (e.key === 'Escape') { input.focus({ preventScroll: true }); }
        });
        li.appendChild(x); chipsEl.appendChild(li);
      });
      input.placeholder = full() ? 'Up to ' + max + ' people' : (single && chosen.length ? '' : (chosen.length ? '' : ph));
    }
    function emit() { if (opts.onChange) opts.onChange(single ? (chosen[0] || null) : chosen.slice()); }
    function add(p) {
      if (single) chosen = [p]; else { if (full() || chosen.indexOf(p) >= 0) return; chosen.push(p); }
      input.value = ''; renderChips(); emit(); say(p.name + (single ? ' selected' : ' added'));
      if (single || full()) pop.close(false); else { active = Math.min(active, results().length - 1); renderList(); }
      input.focus({ preventScroll: true });
    }
    function remove(p, refocus) {
      var k = chosen.indexOf(p); if (k < 0) return; chosen.splice(k, 1); renderChips(); emit(); say(p.name + ' removed');
      if (pop.open) renderList(); if (refocus) input.focus({ preventScroll: true });
    }
    fieldEl.addEventListener('pointerdown', function (e) { if (e.target === input || e.target.closest('.lg-pp-x')) return; e.preventDefault(); input.focus({ preventScroll: true }); if (!pop.open) pop.show(); });
    input.addEventListener('pointerdown', function () { if (!pop.open) setTimeout(function () { pop.show(); }, 0); });
    input.addEventListener('input', function () { active = 0; if (!pop.open) pop.show(); else renderList(); });
    input.addEventListener('keydown', function (e) {
      switch (e.key) {
        case 'ArrowDown': e.preventDefault(); if (!pop.open) pop.show(); else if (res.length) setActive((active + 1) % res.length); break;
        case 'ArrowUp': e.preventDefault(); if (!pop.open) pop.show(); else if (res.length) setActive((active - 1 + res.length) % res.length); break;
        case 'Enter': if (pop.open && res[active]) { e.preventDefault(); add(res[active]); } break;
        case 'Escape': if (pop.open) { e.preventDefault(); pop.close(false); } else if (input.value) { input.value = ''; } break;
        case 'Backspace': if (!input.value && input.selectionStart === 0 && chosen.length) { e.preventDefault(); remove(chosen[chosen.length - 1], true); } break;
        case 'ArrowLeft': if (input.selectionStart === 0 && input.selectionEnd === 0 && chosen.length) { var xs = chipsEl.querySelectorAll('.lg-pp-x'); e.preventDefault(); xs[xs.length - 1].focus({ preventScroll: true }); } break;
        case 'Tab': pop.close(false); break;
      }
    });
    addTick(function (dt) { var b = pop.tick(dt); if (lens.tick(dt)) b = true; return b; });
    renderChips(); if (opts.open) pop.snapOpen();
    var api = { el: root, input: input, panel: panel, value: function () { return single ? (chosen[0] || null) : chosen.slice(); },
      setValue: function (v) { chosen = (v || []).map(find).filter(Boolean).slice(0, max); renderChips(); if (pop.open) renderList(); },
      open: function () { pop.show(); }, close: function () { pop.close(false); } };
    root.__lgPicker = api; return api;
  };
})();

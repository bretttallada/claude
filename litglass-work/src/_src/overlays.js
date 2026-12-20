/* Lit Glass: overlays, feedback and navigation. Classic script, load after bundle.js.
   Adds to window.LitGlass: dialog, menu, tooltip, toast, progress, accordion, navBar.
   Every moving glass body runs on the engine's springs (LitGlass.springs) and raises its
   data-lit-refract with speed, so it bends the light harder while it moves. */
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
    };
    s.snap = function (v) { s.x = s.t = v; s.v = 0; };
    return s;
  }
  function S(k, x) { var c = (LG.springs && LG.springs[k]) || DEF[k]; return LG.spring ? LG.spring(c[0], c[1], x || 0) : mk(c[0], c[1], x); }
  function tune(s, k) { var c = (LG.springs && LG.springs[k]) || DEF[k]; s.o = c[0]; s.z = c[1]; }
  function still(s) { return Math.abs(s.x - s.t) < 1e-3 && Math.abs(s.v) < 1e-2; }
  function stillAll() { for (var i = 0; i < arguments.length; i++) if (!still(arguments[i])) return false; return true; }
  var jobs = [], raf = 0, last = 0;
  function loop(now) {
    raf = 0; var dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
    var list = jobs; jobs = [];
    for (var i = 0; i < list.length; i++) { if (list[i](dt) !== false) jobs.push(list[i]); else list[i].__on = false; }
    if (jobs.length) raf = requestAnimationFrame(loop); else last = 0;
  }
  function run(fn) { if (!fn.__on) { fn.__on = true; jobs.push(fn); } if (!raf) raf = requestAnimationFrame(loop); }

  /* ---------- small helpers ---------- */
  var FOC = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  function focusables(el) { return [].filter.call(el.querySelectorAll(FOC), function (n) { return !n.closest('[hidden],[inert]') && n.getClientRects().length; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function stageOf(el) { return el.closest ? el.closest('.lg-stage') : null; }
  var uidN = 0; function uid(p) { return p + '-' + (++uidN); }
  function svg(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var ICON = {
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.75v.01"/>',
    success: '<circle cx="12" cy="12" r="9"/><path d="m8.25 12.4 2.6 2.6 4.9-5.4"/>',
    error: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.25M12 16.25v.01"/>',
    close: '<path d="m7 7 10 10M17 7 7 17"/>'
  };
  // Is this stage drawn dark? (night stages always; otherwise its lit-ground token decides, like the engine.)
  function isDark(stage) {
    if (!stage) return document.documentElement.getAttribute('data-theme') === 'dark';
    if (stage.classList.contains('is-night')) return true;
    var m = /#([0-9a-f]{6})/i.exec(getComputedStyle(stage).getPropertyValue('--lit-ground'));
    if (!m) return document.documentElement.getAttribute('data-theme') === 'dark';
    var n = parseInt(m[1], 16); return (0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255 < 0.5;
  }
  function onTheme(fn) { if ('MutationObserver' in window) new MutationObserver(fn).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] }); }
  // Theme-aware smoke: set a darker body tint on dark stages only (light stages keep the kind's frost).
  function smoke(els, t) {
    function apply() { els.forEach(function (n) { if (isDark(stageOf(n))) n.dataset.litTint = String(t); else delete n.dataset.litTint; }); }
    apply(); onTheme(apply);
  }
  function fire(el, name, detail) { el.dispatchEvent(new CustomEvent(name, { detail: detail, bubbles: true })); }
  function setO(el, o) { el.style.setProperty('--lg-ov-o', clamp(o, 0, 1).toFixed(3)); }
  function refr(el, base, sp, k, max) { el.dataset.litRefract = (base + Math.min(max, sp * k)).toFixed(1); }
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

  // Hover lean + press swell for lit buttons made after the stage started (the engine wires only the ones it found).
  function lean(n) {
    if (n.__lgLean) return; n.__lgLean = 1;
    var h = S('hoverX'), p = S('press'), lx = S('hoverX'), ly = S('hoverY');
    function step(dt) {
      h.step(dt); p.step(dt); lx.step(dt); ly.step(dt);
      var done = stillAll(h, p, lx, ly); if (done) { h.snap(h.t); p.snap(p.t); lx.snap(lx.t); ly.snap(ly.t); }
      var sc = 1 + 0.05 * h.x - 0.06 * p.x, sy = sc + 0.03 * p.x;
      gT(n, lx.x * h.x, ly.x * h.x, sc, sy);
      return !done;
    }
    n.addEventListener('pointerenter', function () { h.t = 1; run(step); });
    n.addEventListener('pointerleave', function () { h.t = p.t = lx.t = ly.t = 0; run(step); });
    n.addEventListener('pointermove', function (e) { var r = n.getBoundingClientRect(); lx.t = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1) * 3; ly.t = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1) * 2; run(step); });
    n.addEventListener('pointerdown', function () { p.t = 1; run(step); });
    n.addEventListener('pointerup', function () { p.t = 0; run(step); });
  }
  LG.lean = lean;

  /* ================= Dialog ================= */
  LG.dialog = function (el, opts) {
    if (el.__lgDialog) return el.__lgDialog;
    opts = opts || {};
    var layer = el.parentNode, scrim = opts.scrim || layer.querySelector('.lg-dialog-scrim');
    var page = opts.page || layer.querySelector('[data-dialog-page]');
    var trigger = opts.trigger || (el.id && document.querySelector('[data-dialog-open="' + el.id + '"]'));
    var stage = stageOf(el), dimA = 0.42;
    function dimFor() { dimA = opts.dim != null ? opts.dim : isDark(stage) ? 0.5 : 0.2; }
    dimFor(); onTheme(function () { dimFor(); run(step); });
    var s = S('open'), dim = S('slide'), isOpen = false, ret = null, prev = 0;
    el.setAttribute('role', el.getAttribute('role') || 'dialog'); el.setAttribute('aria-modal', 'true'); el.tabIndex = -1;
    el.hidden = true; if (scrim) { scrim.hidden = true; scrim.setAttribute('aria-hidden', 'true'); }
    smoke([el], -0.64); // body text over a dimmed but still moving light: a little more smoke than a card in dark
    function step(dt) {
      prev = s.x; s.step(dt); dim.step(dt);
      var done = stillAll(s, dim); if (done) { s.snap(s.t); dim.snap(dim.t); }
      var v = Math.abs(s.x - prev) / Math.max(dt, 1e-3), k = s.x, sc = 0.9 + 0.1 * k;
      if (!el.hidden) followAll(el, glass(el, 0, (1 - k) * 16, sc, sc - 0.02 * (1 - k)));
      setO(el, k * 1.6); refr(el, 10, v, 4, 30);
      if (scrim) { scrim.dataset.litColor = 'rgba(0,0,0,' + (dimA * clamp(dim.x, 0, 1)).toFixed(3) + ')'; scrim.style.setProperty('--lg-ov-dim', clamp(dim.x, 0, 1).toFixed(3)); }
      if (page) page.style.setProperty('--lg-ov-page', (1 - 0.45 * clamp(dim.x, 0, 1)).toFixed(3));
      if (!isOpen && k < 0.04) { el.hidden = true; }
      if (!isOpen && dim.x < 0.01 && scrim) scrim.hidden = true;
      if (done) delete el.dataset.litRefract; return !done;
    }
    function open(o) {
      o = o || {}; if (isOpen) return; isOpen = true;
      ret = o.focus === false ? trigger : (document.activeElement && document.activeElement !== document.body ? document.activeElement : trigger);
      el.hidden = false; if (scrim) scrim.hidden = false; if (page) page.setAttribute('inert', '');
      tune(s, 'open'); s.t = 1; dim.t = 1; if (o.instant) { s.snap(1); dim.snap(1); }
      if (trigger) trigger.setAttribute('aria-expanded', 'true');
      run(step); step(0);
      if (o.focus !== false) { var f = el.querySelector('[autofocus]') || focusables(el)[0] || el; f.focus({ preventScroll: true }); }
      fire(el, 'lg:open');
    }
    function close(val) {
      if (!isOpen) return; isOpen = false; tune(s, 'slide'); s.t = 0; dim.t = 0;
      if (page) page.removeAttribute('inert'); if (trigger) trigger.setAttribute('aria-expanded', 'false');
      run(step);
      if (el.contains(document.activeElement) || document.activeElement === document.body) { if (ret && ret.focus && document.contains(ret)) ret.focus({ preventScroll: true }); }
      fire(el, 'lg:close', val);
    }
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close('cancel'); return; }
      if (e.key !== 'Tab') return;
      var f = focusables(el); if (!f.length) { e.preventDefault(); return; }
      var a = document.activeElement, i = f.indexOf(a);
      if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); }
    });
    document.addEventListener('keydown', function (e) { if (isOpen && e.key === 'Escape' && !el.contains(e.target) && (e.target === document.body || (page && page.contains(e.target)))) close('cancel'); });
    el.addEventListener('click', function (e) { var b = e.target.closest('[data-dialog-close]'); if (b && el.contains(b)) close(b.getAttribute('data-dialog-close') || 'close'); });
    if (scrim) scrim.addEventListener('click', function () { if (opts.dismissible !== false) close('dismiss'); });
    if (trigger) { trigger.setAttribute('aria-haspopup', 'dialog'); trigger.setAttribute('aria-expanded', 'false'); trigger.addEventListener('click', function () { open(); }); }
    var api = { el: el, open: open, close: close, get isOpen() { return isOpen; } };
    el.__lgDialog = api; return api;
  };

  /* ================= Menu ================= */
  LG.menu = function (trigger, opts) {
    if (trigger.__lgMenu) return trigger.__lgMenu;
    opts = opts || {};
    var root = document.getElementById(trigger.getAttribute('aria-controls'));
    var panels = [];
    function build(el, parent, owner) {
      var P = { el: el, parent: parent, owner: owner, idx: -1, sub: null, s: S('open'), y: S('slide'), h: S('slide'), sw: S('open'), py: 0, open: false };
      el.setAttribute('role', 'menu'); el.hidden = true; el.tabIndex = -1;
      P.lens = el.querySelector(':scope > .lg-menu-lens');
      if (!P.lens) { P.lens = document.createElement('span'); P.lens.className = 'lg-menu-lens'; P.lens.setAttribute('data-lit', 'lens'); P.lens.setAttribute('aria-hidden', 'true'); el.insertBefore(P.lens, el.firstChild); }
      P.lens.hidden = true;
      P.items = [].slice.call(el.querySelectorAll(':scope > [role^="menuitem"]'));
      P.items.forEach(function (it, i) {
        it.tabIndex = -1;
        if (it.getAttribute('aria-haspopup')) {
          var sub = document.getElementById(it.getAttribute('aria-controls'));
          it.setAttribute('aria-expanded', 'false');
          if (sub) it.__sub = build(sub, P, it);
        }
        it.addEventListener('pointermove', function (e) {
          if (e.pointerType === 'touch') return;
          if (P.idx !== i || document.activeElement !== it) setActive(P, i, true);
          clearTimeout(P.hoverT);
          if (it.__sub) { if (!it.__sub.open) P.hoverT = setTimeout(function () { openSub(P, i, false); }, 140); }
          else if (P.sub) closeSub(P);
        });
        it.addEventListener('click', function () { activate(P, i, 'click'); });
      });
      el.addEventListener('keydown', function (e) { keys(P, e); });
      panels.push(P); return P;
    }
    var M = build(root, null, trigger);
    // dark stages: a little more smoke on the panels than a card gets, so small menu labels hold 4.5:1 over bright light
    smoke(panels.map(function (P) { return P.el; }), -0.66);
    function label(it) { var l = it.querySelector('.lg-menu-label'); return (l || it).textContent.trim(); }
    function setActive(P, i, focus) {
      P.idx = i; P.items.forEach(function (it, k) { it.classList.toggle('is-active', k === i); });
      var it = P.items[i]; if (!it) { P.lens.hidden = true; return; }
      if (P.lens.hidden) { P.lens.hidden = false; P.y.snap(it.offsetTop); P.h.snap(it.offsetHeight); P.sw.x = 0.6; P.sw.t = 0; }
      P.y.t = it.offsetTop; P.h.t = it.offsetHeight; P.sw.t = 0;
      if (focus) it.focus({ preventScroll: true });
      run(step);
    }
    function showPanel(P) { P.open = true; P.el.hidden = false; tune(P.s, 'open'); P.s.t = 1; run(step); }
    function hidePanel(P) { P.open = false; tune(P.s, 'slide'); P.s.t = 0; if (P.sub) closeSub(P); if (P.owner && P.owner !== trigger) P.owner.setAttribute('aria-expanded', 'false'); run(step); }
    function place(P) {
      if (!P.parent) return;
      var it = P.owner, par = P.parent.el;
      P.el.style.left = (par.offsetLeft + par.offsetWidth + 8) + 'px';
      P.el.style.top = (par.offsetTop + it.offsetTop - 6) + 'px';
    }
    function openSub(P, i, focus) {
      var it = P.items[i], sub = it.__sub; if (!sub) return;
      if (P.sub && P.sub !== sub) closeSub(P);
      P.sub = sub; place(sub); it.setAttribute('aria-expanded', 'true');
      if (!sub.open) showPanel(sub);
      if (focus) setActive(sub, 0, true);
    }
    function closeSub(P) { var sub = P.sub; if (!sub) return; P.sub = null; hidePanel(sub); sub.idx = -1; sub.lens.hidden = true; sub.items.forEach(function (x) { x.classList.remove('is-active'); }); }
    function open(o) {
      o = o || {};
      if (!M.open) { trigger.setAttribute('aria-expanded', 'true'); showPanel(M); if (o.instant) { M.s.snap(1); } if (LG.menuState) LG.menuState(M.el, true); }
      if (o.active != null) setActive(M, o.active < 0 ? M.items.length - 1 : o.active, o.focus !== false);
      else if (o.focus !== false) M.el.focus({ preventScroll: true });
      fire(trigger, 'lg:open');
    }
    function close(focusTrigger) {
      if (!M.open) return; hidePanel(M); M.idx = -1;
      trigger.setAttribute('aria-expanded', 'false');
      if (focusTrigger) trigger.focus({ preventScroll: true });
      if (LG.menuState) LG.menuState(M.el, false);
      fire(trigger, 'lg:close');
    }
    function activate(P, i, how) {
      var it = P.items[i]; if (!it || it.getAttribute('aria-disabled') === 'true') return;
      if (it.__sub) { openSub(P, i, true); return; }
      var role = it.getAttribute('role');
      if (role === 'menuitemcheckbox') { it.setAttribute('aria-checked', String(it.getAttribute('aria-checked') !== 'true')); }
      if (role === 'menuitemradio') { P.items.forEach(function (x) { if (x.getAttribute('role') === 'menuitemradio' && x.dataset.group === it.dataset.group) x.setAttribute('aria-checked', String(x === it)); }); }
      fire(trigger, 'lg:select', { item: it, value: it.dataset.value || label(it), checked: it.getAttribute('aria-checked') });
      if (how === 'space' && role && role !== 'menuitem') return; // Space toggles a checkbox and keeps the menu open
      close(true);
    }
    var buf = '', bufT = 0;
    function keys(P, e) {
      var n = P.items.length, i = P.idx, k = e.key;
      if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); setActive(P, ((i < 0 ? (k === 'ArrowDown' ? -1 : 0) : i) + (k === 'ArrowDown' ? 1 : -1) + n) % n, true); }
      else if (k === 'Home' || k === 'End') { e.preventDefault(); setActive(P, k === 'Home' ? 0 : n - 1, true); }
      else if (k === 'ArrowRight') { if (i >= 0 && P.items[i].__sub) { e.preventDefault(); openSub(P, i, true); } }
      else if (k === 'ArrowLeft') { if (P.parent) { e.preventDefault(); var par = P.parent; closeSub(par); setActive(par, par.idx, true); } }
      else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); if (P.parent) { var pp = P.parent; closeSub(pp); setActive(pp, pp.idx, true); } else close(true); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); if (i >= 0) activate(P, i, k === ' ' ? 'space' : 'enter'); }
      else if (k === 'Tab') { close(false); }
      else if (k.length === 1 && /\S/.test(k)) {
        clearTimeout(bufT); buf += k.toLowerCase(); bufT = setTimeout(function () { buf = ''; }, 500);
        for (var j = 1; j <= n; j++) { var c = (i + j + (buf.length > 1 ? n - 1 : 0)) % n; if (label(P.items[c]).toLowerCase().indexOf(buf) === 0) { setActive(P, c, true); break; } }
      }
    }
    trigger.setAttribute('aria-haspopup', 'menu'); trigger.setAttribute('aria-expanded', 'false');
    trigger.addEventListener('click', function (e) { if (M.open) close(false); else open({ active: e.detail === 0 ? 0 : null }); });
    trigger.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open({ active: e.key === 'ArrowDown' ? 0 : -1 }); }
    });
    document.addEventListener('pointerdown', function (e) {
      if (!M.open || trigger.contains(e.target)) return;
      for (var i = 0; i < panels.length; i++) if (panels[i].el.contains(e.target)) return;
      close(false);
    });
    function step(dt) {
      var busy = false;
      panels.forEach(function (P) {
        var py = P.y.x; P.s.step(dt); P.y.step(dt); P.h.step(dt); P.sw.step(dt);
        var done = stillAll(P.s, P.y, P.h, P.sw); if (done) { P.s.snap(P.s.t); P.y.snap(P.y.t); P.h.snap(P.h.t); P.sw.snap(P.sw.t); }
        var k = P.s.x, sc = 0.94 + 0.06 * k;
        var m = P.el.hidden ? null : glass(P.el, 0, (k - 1) * 8, sc, sc);
        if (m) followAll(P.el, m, P.lens);
        setO(P.el, k * 1.5);
        var v = Math.abs(P.y.x - py) / Math.max(dt, 1e-3), str = Math.min(v / 2600, 0.22);
        P.lens.style.height = P.h.x.toFixed(2) + 'px';
        // the lens holds no text: it rides the panel's scaled glass exactly (sub-pixel, scaled)
        if (m && !P.lens.hidden) follow(P.lens, m, P.el, 0, P.y.x, 1 - str * 0.25 + 0.04 * P.sw.x, 1 + str + 0.12 * P.sw.x);
        P.lens.dataset.litTint = (str > 0.02 ? 0.18 : 0.34).toFixed(2);
        refr(P.lens, 12, v, 0.02, 22); refr(P.el, 10, Math.abs(P.s.v), 4, 26);
        if (!P.open && k < 0.05) { P.el.hidden = true; P.lens.hidden = true; P.idx = -1; P.items.forEach(function (x) { x.classList.remove('is-active'); }); P.s.snap(0); }
        if (!done) busy = true;
      });
      return busy;
    }
    var api = { open: open, close: close, submenu: function (i, focus) { openSub(M, i, !!focus); if (!focus) run(step); }, get isOpen() { return M.open; }, el: root };
    trigger.__lgMenu = api; return api;
  };

  /* ================= Tooltip ================= */
  LG.tooltip = function (root, opts) {
    if (root.__lgTip) return root.__lgTip;
    opts = opts || {};
    var delay = opts.delay != null ? opts.delay : 500, gap = opts.gap != null ? opts.gap : 10;
    var tip = root.querySelector('.lg-tooltip');
    if (!tip) { tip = document.createElement('div'); tip.className = 'lg-tooltip'; tip.setAttribute('data-lit', 'lens'); tip.setAttribute('data-lit-tint', '0.62'); root.appendChild(tip); }
    tip.id = tip.id || uid('lg-tip'); tip.setAttribute('role', 'tooltip'); tip.hidden = true;
    var x = S('slide'), y = S('slide'), w = S('slide'), s = S('open'), cur = null, vis = false, showT = 0, hideT = 0, warmUntil = 0, px = 0, py = 0;
    function content(t) {
      tip.textContent = ''; var a = document.createElement('span'); a.textContent = t.getAttribute('data-tooltip'); tip.appendChild(a);
      var sc = t.getAttribute('data-shortcut'); if (sc) { var k = document.createElement('kbd'); k.textContent = sc; tip.appendChild(k); }
      tip.style.width = 'auto'; var nw = tip.offsetWidth; return nw;
    }
    function show(t, o) {
      o = o || {}; clearTimeout(showT); clearTimeout(hideT);
      var travel = vis && cur && cur !== t;
      if (cur && cur !== t) cur.removeAttribute('aria-describedby');
      cur = t; tip.hidden = false;
      var nw = content(t), rr = root.getBoundingClientRect(), tr = t.getBoundingClientRect(), th = tip.offsetHeight;
      var place = t.getAttribute('data-placement') || opts.placement || 'top';
      if (place === 'top' && tr.top - rr.top - th - gap < 4) place = 'bottom';
      if (place === 'bottom' && tr.bottom - rr.top + th + gap > root.clientHeight - 4 && tr.top - rr.top - th - gap >= 4) place = 'top';
      tip.setAttribute('data-placement', place);
      var cx = tr.left - rr.left + tr.width / 2, ty = place === 'top' ? tr.top - rr.top - th - gap : tr.bottom - rr.top + gap;
      cx = clamp(cx, nw / 2 + 4, root.clientWidth - nw / 2 - 4);
      cx = Math.round(cx - nw / 2) + nw / 2; ty = Math.round(ty); // rests on whole pixels
      x.t = cx; y.t = ty; w.t = nw;
      if (!travel) { x.snap(cx); y.snap(ty); w.snap(nw); }
      if (!vis) { tune(s, 'open'); s.t = 1; if (o.instant) s.snap(1); }
      vis = true; t.setAttribute('aria-describedby', tip.id); run(step); step(0);
    }
    function hide(now) {
      clearTimeout(showT); clearTimeout(hideT);
      if (!vis) { cur = null; return; }
      var go = function () { vis = false; warmUntil = Date.now() + 300; tune(s, 'slide'); s.t = 0; if (cur) cur.removeAttribute('aria-describedby'); run(step); };
      if (now) go(); else hideT = setTimeout(go, 100);
    }
    function want(t, instant) {
      clearTimeout(hideT); clearTimeout(showT);
      if ((LG.menuOpen && LG.menuOpen()) || t.hasAttribute('data-lg-tipquiet')) return; // never over an open menu; fresh hover after one
      if (instant || vis || Date.now() < warmUntil) show(t); else showT = setTimeout(function () { show(t); }, delay);
    }
    [].forEach.call(root.querySelectorAll('[data-tooltip]'), function (t) {
      t.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') want(t); });
      t.addEventListener('pointerleave', function () { hide(); });
      t.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') { clearTimeout(showT); showT = setTimeout(function () { show(t); }, delay); } });
      t.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch') { clearTimeout(showT); hideT = setTimeout(function () { hide(true); }, 1500); } });
      t.addEventListener('focus', function () { if (t.matches(':focus-visible')) want(t, true); });
      t.addEventListener('blur', function () { hide(); });
    });
    document.addEventListener('lg:menu', function (e) { if (e.detail && e.detail.open) { clearTimeout(showT); hide(true); } });
    tip.addEventListener('pointerenter', function () { clearTimeout(hideT); });
    tip.addEventListener('pointerleave', function () { hide(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && vis) hide(true); });
    function step(dt) {
      var ox = x.x; x.step(dt); y.step(dt); w.step(dt); s.step(dt);
      var done = stillAll(x, y, w, s); if (done) { x.snap(x.t); y.snap(y.t); w.snap(w.t); s.snap(s.t); }
      var v = Math.abs(x.x - ox) / Math.max(dt, 1e-3), str = Math.min(v / 2400, 0.2), k = s.x, sc = 0.82 + 0.18 * k;
      var up = tip.getAttribute('data-placement') !== 'bottom';
      // The box keeps a whole-pixel width and position and never scales; the glass takes the exact width, the
      // sub-pixel glide and the pop-in scale (about the edge that points at the target).
      var W = Math.max(1, Math.round(w.x)), H = tip.offsetHeight;
      tip.style.width = W + 'px';
      if (!tip.hidden) gT(tip, x.x - W / 2, y.x + (1 - k) * (up ? 6 : -6) + (H / 2 - (up ? H : 0)) * (sc * (1 - str * 0.5) - 1), sc * (1 + str) * w.x / W, sc * (1 - str * 0.5));
      setO(tip, k * 1.6); refr(tip, 9, v, 0.012, 24);
      if (!vis && k < 0.05) { tip.hidden = true; s.snap(0); cur = null; }
      return !done;
    }
    var api = { show: function (t, o) { show(t, o || {}); }, hide: function () { hide(true); }, el: tip };
    root.__lgTip = api; return api;
  };

  /* ================= Toast ================= */
  function toastRegion(stage, o) {
    var el = stage.querySelector('.lg-toasts');
    if (!el) { el = document.createElement('section'); el.className = 'lg-toasts'; stage.appendChild(el); }
    el.setAttribute('aria-label', o.label || 'Notifications'); el.tabIndex = -1;
    var polite = document.createElement('div'), loud = document.createElement('div');
    polite.className = loud.className = 'lg-ov-sr'; polite.setAttribute('aria-live', 'polite'); loud.setAttribute('aria-live', 'assertive'); loud.setAttribute('role', 'alert');
    el.appendChild(polite); el.appendChild(loud);
    var R = { el: el, list: [], max: o.max || 3, paused: 0 };
    function layout() {
      var off = 0; for (var i = R.list.length - 1; i >= 0; i--) { var T = R.list[i]; if (T.out) continue; T.y.t = off; off += T.el.offsetHeight + 10; }
    }
    function step(dt) {
      var busy = false;
      R.list.slice().forEach(function (T) {
        var ox = T.x.x, oy = T.y.x; T.s.step(dt); T.x.step(dt); T.y.step(dt);
        var rest = stillAll(T.s, T.x, T.y) && !T.out && !T.drag; if (rest) { T.s.snap(T.s.t); T.x.snap(T.x.t); T.y.snap(T.y.t); }
        var k = T.s.x, sc = 0.92 + 0.08 * k, v = Math.hypot((T.x.x - ox), (T.y.x - oy)) / Math.max(dt, 1e-3), str = Math.min(Math.abs(T.x.x - ox) / Math.max(dt, 1e-3) / 3000, 0.18);
        followAll(T.el, glass(T.el, T.x.x, -T.y.x + (1 - k) * 18, sc * (1 + str), sc * (1 - str * 0.4), T.el.offsetWidth / 2, T.el.offsetHeight / 2));
        setO(T.el, T.out ? 1 - Math.abs(T.x.x) / (T.el.offsetWidth * 0.8) : k * 1.5);
        refr(T.el, 10, v + Math.abs(T.s.v) * 60, 0.02, 28);
        if (T.out && Math.abs(T.x.x) > T.el.offsetWidth + 24) { T.el.remove(); R.list.splice(R.list.indexOf(T), 1); return; }
        if (!rest) busy = true;
      });
      return busy;
    }
    function pause() { R.paused++; R.list.forEach(function (T) { if (T.tm) { clearTimeout(T.tm); T.tm = 0; T.left -= Date.now() - T.t0; } }); }
    function resume() { R.paused = Math.max(0, R.paused - 1); if (!R.paused) R.list.forEach(arm); }
    function arm(T) { if (T.out || !T.dur || T.tm || R.paused) return; T.t0 = Date.now(); T.tm = setTimeout(function () { R.dismiss(T); }, Math.max(400, T.left)); }
    el.addEventListener('pointerenter', pause); el.addEventListener('pointerleave', resume);
    el.addEventListener('focusin', function (e) { if (!e.relatedTarget || !el.contains(e.relatedTarget)) pause(); });
    el.addEventListener('focusout', function (e) { if (!e.relatedTarget || !el.contains(e.relatedTarget)) resume(); });
    R.dismiss = function (T, dir) {
      if (T.out) return; T.out = true; clearTimeout(T.tm); T.tm = 0;
      var had = T.el.contains(document.activeElement);
      tune(T.x, 'slide'); T.x.t = (dir || 1) * (T.el.offsetWidth + 60); T.el.setAttribute('aria-hidden', 'true');
      layout(); run(step);
      if (had) { var next = R.list.filter(function (x) { return !x.out; }).pop(); (next ? next.el.querySelector('button') : (R.returnTo || el)).focus({ preventScroll: true }); }
      if (T.o.onDismiss) T.o.onDismiss();
    };
    R.add = function (o) {
      var type = o.type === 'success' || o.type === 'error' ? o.type : 'info';
      var li = document.createElement('div'); li.className = 'lg-toast'; li.setAttribute('data-type', type); li.setAttribute('data-lit', 'card');
      li.setAttribute('role', 'group'); li.setAttribute('aria-roledescription', 'notification');
      var ic = document.createElement('span'); ic.className = 'lg-toast-icon'; ic.innerHTML = svg(ICON[type]); li.appendChild(ic);
      var tx = document.createElement('div'); tx.className = 'lg-toast-text';
      var h = document.createElement('p'); h.className = 'lg-toast-title'; h.id = uid('lg-toast'); h.textContent = o.title || ''; tx.appendChild(h);
      if (o.message) { var m = document.createElement('p'); m.className = 'lg-toast-msg'; m.textContent = o.message; tx.appendChild(m); }
      li.setAttribute('aria-labelledby', h.id); li.appendChild(tx);
      var T = { el: li, o: o, s: S('open'), x: S('drag'), y: S('slide'), dur: o.duration == null ? 5000 : o.duration, left: 0, tm: 0, out: false };
      T.left = T.dur;
      if (o.action) {
        var ab = document.createElement('button'); ab.type = 'button'; ab.className = 'lg-btn sm lg-toast-action'; ab.setAttribute('data-lit', 'button'); ab.textContent = o.action.label;
        ab.addEventListener('click', function () { if (o.action.onClick) o.action.onClick(); R.dismiss(T); }); li.appendChild(ab); lean(ab);
      } else li.classList.add('no-action');
      var cb = document.createElement('button'); cb.type = 'button'; cb.className = 'lg-toast-close'; cb.setAttribute('aria-label', 'Dismiss'); cb.innerHTML = svg(ICON.close);
      cb.addEventListener('click', function () { R.dismiss(T); }); li.appendChild(cb);
      li.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); R.dismiss(T); } });
      // swipe sideways to dismiss
      var d = null;
      li.addEventListener('pointerdown', function (e) { if (e.target.closest('button') || T.out) return; d = { x0: e.clientX, id: e.pointerId }; li.setPointerCapture(e.pointerId); tune(T.x, 'drag'); T.drag = true; run(step); });
      li.addEventListener('pointermove', function (e) { if (!d) return; var dx = e.clientX - d.x0; T.x.t = dx > 0 ? dx : dx * 0.35; });
      function up(e) { if (!d) return; var dx = e.clientX - d.x0; d = null; T.drag = false; if (dx > 80) R.dismiss(T, 1); else { tune(T.x, 'slide'); T.x.t = 0; run(step); } }
      li.addEventListener('pointerup', up); li.addEventListener('pointercancel', up);
      el.appendChild(li); R.list.push(T);
      var live = R.list.filter(function (x) { return !x.out; });
      while (live.length > R.max) R.dismiss(live.shift());
      layout(); T.y.snap(T.y.t); T.s.t = 1; if (o.instant) T.s.snap(1);
      (type === 'error' ? loud : polite).textContent = (o.title || '') + (o.message ? '. ' + o.message : '');
      arm(T); run(step); step(0);
      return { el: li, dismiss: function () { R.dismiss(T); } };
    };
    return R;
  }
  LG.toast = function (stage, o) {
    o = o || {};
    var R = stage.__lgToasts || (stage.__lgToasts = toastRegion(stage, o));
    if (o.returnFocus) R.returnTo = o.returnFocus;
    return R.add(o);
  };

  /* ================= Progress ================= */
  function lightMode(stage) { return stage && LG.theme ? LG.theme(stage).lightMode : 'warm'; }
  LG.progress = function (el, opts) {
    if (el.__lgProg) return el.__lgProg;
    opts = opts || {};
    var stage = stageOf(el), ring = el.classList.contains('lg-ring');
    var fill = el.querySelector('.lg-progress-fill'), track = el.querySelector('.lg-progress-track'), arc = el.querySelector('.lg-ring-arc');
    var outs = [].slice.call((el.id && document.querySelectorAll('[data-progress-for="' + el.id + '"]')) || []).concat([].slice.call(el.querySelectorAll('output')));
    var v = S('slide'), ind = !el.hasAttribute('aria-valuenow'), t0 = performance.now();
    var min = +(el.getAttribute('aria-valuemin') || 0), max = +(el.getAttribute('aria-valuemax') || 100);
    function color() {
      var c = el.getAttribute('data-fill-' + lightMode(stage)) || opts.color || '';
      if (fill && c) { fill.dataset.litColor = c; fill.style.background = c; }
      if (c) el.style.setProperty('--lg-ov-fill', c);
    }
    color(); if (stage) stage.addEventListener('lit:mode', color);
    function frac() { return clamp((v.x - min) / (max - min), 0, 1); }
    function set(n) {
      if (n == null) { ind = true; el.removeAttribute('aria-valuenow'); el.classList.add('is-indeterminate'); run(step); return; }
      ind = false; el.classList.remove('is-indeterminate');
      n = clamp(+n, min, max); v.t = n; el.setAttribute('aria-valuenow', String(Math.round(n)));
      outs.forEach(function (o) { o.textContent = Math.round((n - min) / (max - min) * 100) + '%'; });
      run(step);
    }
    function step(dt) {
      var ov = v.x; v.step(dt);
      if (ring && arc) { var C = 2 * Math.PI * +arc.getAttribute('r'); arc.style.strokeDasharray = C.toFixed(2); arc.style.strokeDashoffset = (C * (1 - (ind ? 0.25 : frac()))).toFixed(2); if (ind) arc.parentNode.style.transform = 'rotate(' + (((performance.now() - t0) / 1000 * 300) % 360).toFixed(1) + 'deg)'; return ind && !reduce || !still(v); }
      if (!fill || !track) return false;
      var W = track.clientWidth, inset = parseFloat(getComputedStyle(fill).top) || 0, inner = W - 2 * inset, a, b;
      if (ind) {
        if (reduce) { a = 0.3; b = 0.7; }
        else { var ph = ((performance.now() - t0) / 1700) % 1, e = ph < 0.5 ? 4 * ph * ph * ph : 1 - Math.pow(-2 * ph + 2, 3) / 2, p = -0.38 + 1.38 * e; a = clamp(p, 0, 1); b = clamp(p + 0.38, 0, 1); }
      } else { a = 0; b = frac(); }
      var wpx = Math.max(0, (b - a) * inner);
      fill.hidden = wpx < 0.5;
      fill.style.left = (inset + a * inner).toFixed(2) + 'px';
      fill.style.width = wpx.toFixed(2) + 'px';
      var sp = Math.abs(v.x - ov) / Math.max(dt, 1e-3);
      if (track.hasAttribute('data-lit')) refr(track, 5, sp, 0.4, 10);
      return (ind && !reduce) || !still(v);
    }
    var init = +(el.getAttribute('aria-valuenow'));
    if (ind) set(null); else { v.snap(opts.from != null ? opts.from : init); set(init); }
    run(step); step(0);
    var api = { set: set, get value() { return ind ? null : v.t; }, el: el };
    el.__lgProg = api; return api;
  };

  /* ================= Accordion ================= */
  LG.accordion = function (el, opts) {
    if (el.__lgAcc) return el.__lgAcc;
    opts = opts || {};
    var multi = opts.multiple || el.hasAttribute('data-multiple');
    var secs = [].map.call(el.querySelectorAll('.lg-accordion-item'), function (it) {
      var btn = it.querySelector('.lg-accordion-trigger'), reg = it.querySelector('.lg-accordion-panel');
      if (!btn.id) btn.id = uid('lg-acc-h'); if (!reg.id) reg.id = uid('lg-acc-p');
      btn.setAttribute('aria-controls', reg.id); reg.setAttribute('role', 'region'); reg.setAttribute('aria-labelledby', btn.id);
      var o = { it: it, btn: btn, reg: reg, h: S('slide'), rim: S('hoverX', 0), open: btn.getAttribute('aria-expanded') === 'true', ph: 0 };
      o.h.snap(o.open ? 1 : 0); reg.hidden = !o.open;
      btn.addEventListener('click', function () { toggle(o, !o.open); });
      btn.addEventListener('pointerenter', function () { o.rim.t = 1; run(step); });
      btn.addEventListener('pointerleave', function () { o.rim.t = 0; run(step); });
      return o;
    });
    smoke(secs.map(function (o) { return o.it; }), -0.62);
    function toggle(o, on) {
      if (on && !multi) secs.forEach(function (x) { if (x !== o && x.open) toggle(x, false); });
      o.open = on; o.btn.setAttribute('aria-expanded', String(on));
      if (on && o.reg.hidden) { o.reg.style.height = '0px'; o.reg.hidden = false; }
      o.h.t = on ? 1 : 0; run(step);
      fire(el, 'lg:toggle', { item: o.it, open: on });
    }
    el.addEventListener('keydown', function (e) {
      var i = secs.findIndex(function (o) { return o.btn === document.activeElement; }); if (i < 0) return;
      var n = secs.length, j = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
      if (j == null) return; e.preventDefault(); secs[(j + n) % n].btn.focus();
    });
    function step(dt) {
      var busy = false;
      secs.forEach(function (o) {
        var oh = o.ph; o.h.step(dt); o.rim.step(dt);
        var full = o.reg.firstElementChild ? o.reg.firstElementChild.offsetHeight : o.reg.scrollHeight, k = Math.max(0, o.h.x), px = k * full;
        if (still(o.h) && o.open) o.reg.style.height = ''; else o.reg.style.height = px.toFixed(2) + 'px';
        if (!o.open && k < 0.003) { o.reg.hidden = true; o.reg.style.height = ''; }
        o.ph = px; setO(o.reg, (k - 0.15) * 1.6);
        o.btn.style.setProperty('--lg-ov-turn', (clamp(o.h.x, -0.1, 1.1) * 180).toFixed(1) + 'deg');
        var sp = Math.abs(px - oh) / Math.max(dt, 1e-3);
        refr(o.it, 10, sp, 0.03, 18); o.it.dataset.litRim = (0.8 + 0.45 * o.rim.x).toFixed(3);
        if (!stillAll(o.h, o.rim)) busy = true;
      });
      return busy;
    }
    run(step);
    var api = { toggle: function (i, on) { var o = secs[i]; if (o) toggle(o, on == null ? !o.open : on); }, el: el };
    el.__lgAcc = api; return api;
  };

  /* ================= NavBar ================= */
  LG.navBar = function (el, opts) {
    if (el.__lgNav) return el.__lgNav;
    opts = opts || {};
    var bar = el.querySelector('.lg-nav-links'), lens = bar && bar.querySelector('.lg-nav-lens');
    var links = bar ? [].slice.call(bar.querySelectorAll('a')) : [];
    var menuBtn = el.querySelector('.lg-nav-menu'), panel = el.querySelector('.lg-nav-panel');
    var bp = +(el.getAttribute('data-collapse') || opts.collapse || 560);
    var x = S('slide'), w = S('slide'), sw = S('open'), ln = S('hoverX'), tint = S('slide', 0.22), cur = 0, lastX = 0, vx = 0, po = S('open'), pOpen = false;
    links.forEach(function (a, i) { if (a.getAttribute('aria-current') === 'page') cur = i; });
    function geo(a) { return { x: a.offsetLeft, w: a.offsetWidth }; }
    function snapLens() { if (!links.length || !links[cur].offsetWidth) return; var g = geo(links[cur]); x.snap(g.x); w.snap(g.w); lastX = x.x; run(step); }
    function go(i, focus) {
      cur = i; links.forEach(function (a, k) { if (k === i) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      if (panel) [].forEach.call(panel.querySelectorAll('a'), function (a, k) { if (k === i) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      var g = geo(links[i]); x.t = g.x; w.t = g.w; ln.t = 0; if (focus) links[i].focus(); run(step);
      fire(el, 'lg:navigate', { index: i, href: links[i].getAttribute('href'), label: links[i].textContent.trim() });
    }
    links.forEach(function (a, i) {
      a.addEventListener('click', function (e) { if (opts.preventDefault !== false) e.preventDefault(); go(i); });
      a.addEventListener('keydown', function (e) {
        var k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return; e.preventDefault(); links[(i + k + links.length) % links.length].focus();
      });
    });
    if (bar) {
      bar.addEventListener('pointermove', function (e) { var p = e.clientX - bar.getBoundingClientRect().left, c = x.x + w.x / 2; ln.t = clamp((p - c) * 0.06, -6, 6); sw.t = (p >= x.x && p <= x.x + w.x) ? 0.28 : 0.08; run(step); });
      bar.addEventListener('pointerleave', function () { ln.t = 0; sw.t = 0; run(step); });
      bar.addEventListener('pointerdown', function () { sw.t = 1; run(step); });
      window.addEventListener('pointerup', function () { if (sw.t === 1) { sw.t = 0; run(step); } });
    }
    // collapsed: a menu button opens a frosted panel holding the same links
    if (panel && links.length && !panel.querySelector('a')) {
      var ul = document.createElement('ul'); ul.className = 'lg-nav-panel-list';
      links.forEach(function (a, i) {
        var li = document.createElement('li'), c = a.cloneNode(true); c.removeAttribute('tabindex');
        c.addEventListener('click', function (e) { if (opts.preventDefault !== false) e.preventDefault(); go(i); setPanel(false, true); });
        li.appendChild(c); ul.appendChild(li);
      });
      panel.appendChild(ul);
    }
    if (panel) { panel.hidden = true; if (!panel.id) panel.id = uid('lg-nav-panel'); }
    function setPanel(on, focusBtn) {
      if (!panel || !menuBtn) return; pOpen = on; menuBtn.setAttribute('aria-expanded', String(on));
      if (on) { panel.hidden = false; tune(po, 'open'); po.t = 1; var f = panel.querySelector('a[aria-current]') || panel.querySelector('a'); if (f && focusBtn) f.focus({ preventScroll: true }); }
      else { tune(po, 'slide'); po.t = 0; if (focusBtn) menuBtn.focus({ preventScroll: true }); }
      run(step);
    }
    if (menuBtn) {
      menuBtn.setAttribute('aria-expanded', 'false'); if (panel) menuBtn.setAttribute('aria-controls', panel.id);
      menuBtn.addEventListener('click', function (e) { setPanel(!pOpen, e.detail === 0); });
    }
    if (panel) {
      panel.addEventListener('keydown', function (e) {
        var as = [].slice.call(panel.querySelectorAll('a')), i = as.indexOf(document.activeElement);
        if (e.key === 'Escape') { e.preventDefault(); setPanel(false, true); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); as[(i + (e.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length].focus(); }
      });
      document.addEventListener('pointerdown', function (e) { if (pOpen && !panel.contains(e.target) && !menuBtn.contains(e.target)) setPanel(false); });
      panel.addEventListener('focusout', function (e) { if (pOpen && e.relatedTarget && !panel.contains(e.relatedTarget) && e.relatedTarget !== menuBtn) setPanel(false); });
    }
    function collapse() {
      var c = el.clientWidth < bp; if (c === el.classList.contains('is-collapsed')) return;
      el.classList.toggle('is-collapsed', c); if (!c) setPanel(false); snapLens();
    }
    if ('ResizeObserver' in window) new ResizeObserver(function () { collapse(); snapLens(); }).observe(el); else window.addEventListener('resize', collapse);
    collapse();
    function step(dt) {
      var busy = false;
      if (lens && links.length) {
        x.step(dt); w.step(dt); sw.step(dt); ln.step(dt);
        vx = vx * 0.7 + ((x.x - lastX) / Math.max(dt, 1e-3)) * 0.3; if (Math.abs(vx) < 1) vx = 0; lastX = x.x; var str = Math.min(Math.abs(vx) / 1600, 0.3);
        var moving = Math.abs(x.x - x.t) > 0.6 || sw.x > 0.04; tint.t = moving ? 0.06 : 0.22; tint.step(dt);
        bar.classList.toggle('is-traveling', !!moving);
        var mid = x.x + w.x / 2, u = 0, bd = 1e9; links.forEach(function (a, k) { var g = geo(a), d = Math.abs(g.x + g.w / 2 - mid); if (d < bd) { bd = d; u = k; } });
        links.forEach(function (a, k) { a.classList.toggle('is-under', !!moving && k === u); });
        lens.style.width = w.x.toFixed(2) + 'px';
        lens.style.transform = 'translateX(' + (x.x + ln.x).toFixed(2) + 'px) scale(' + (1 + 0.1 * sw.x + str).toFixed(4) + ',' + (1 + 0.3 * sw.x - str * 0.45).toFixed(4) + ')';
        lens.dataset.litTint = tint.x.toFixed(3); lens.dataset.litRefract = (16 + 16 * sw.x + 20 * str).toFixed(1);
        if (!stillAll(x, w, sw, ln, tint) || Math.abs(vx) > 1) busy = true;
      }
      if (panel) {
        po.step(dt); var pdone = still(po); if (pdone) po.snap(po.t);
        var k = po.x, sc = 0.94 + 0.06 * k;
        if (!panel.hidden) followAll(panel, glass(panel, 0, (k - 1) * 8, sc, sc)); setO(panel, k * 1.5);
        refr(panel, 10, Math.abs(po.v), 4, 26);
        if (!pOpen && k < 0.05) { panel.hidden = true; po.snap(0); }
        if (!pdone) busy = true;
      }
      return busy;
    }
    snapLens();
    var api = { go: go, open: function () { setPanel(true, false); }, close: function () { setPanel(false); }, el: el };
    el.__lgNav = api; return api;
  };
})();

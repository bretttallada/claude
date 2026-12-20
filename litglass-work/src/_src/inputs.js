/* Lit Glass — Forms behaviour. Classic script; adds onto window.LitGlass:
   textField, textArea, select, checkbox, radioGroup, segmented, stepper.
   Each returns { el, step(dt) }: call step from the stage's onFrame so the glass moves with the springs. */
(function () {
  'use strict';
  var LG = window.LitGlass || (window.LitGlass = {});
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DEF = { press: [16, 0.6], hoverX: [17, 0.42], hoverY: [12, 0.34], slide: [14, 0.75], drag: [40, 0.999], open: [16, 0.4] };
  function mk(o, z, x) {
    var s = { x: x || 0, v: 0, t: x || 0, o: o, z: z };
    s.step = function (dt) { if (reduce) { s.x = s.t; s.v = 0; return; } var n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
      for (var i = 0; i < n; i++) { var a = -s.o * s.o * (s.x - s.t) - 2 * s.z * s.o * s.v; s.v += a * h; s.x += s.v * h; } };
    s.snap = function (v) { s.x = s.t = v; s.v = 0; };
    return s;
  }
  function S(name, x) { var c = (LG.springs && LG.springs[name]) || DEF[name]; var s = LG.spring ? LG.spring(c[0], c[1]) : mk(c[0], c[1]); if (x) s.snap(x); return s; }
  function q(el, s) { return el.querySelector(s); }
  function qa(el, s) { return [].slice.call(el.querySelectorAll(s)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function f(n) { return n.toFixed(2); }
  var uid = 0; function id(el, p) { if (!el.id) el.id = 'lg-' + p + '-' + (++uid); return el.id; }
  function kind(n) { return n.getAttribute('data-lit'); }
  var BASE = { button: 16, lens: 26, track: 5, card: 10, knob: 22 };
  // Glass that carries no pointer events of its own (a checkbox box, a radio dot) still leans and swells:
  // the engine listens on the glass, so the row forwards its pointer to it.
  function forward(row, glass) {
    if (!glass || kind(glass) !== 'button') return;
    ['pointerenter', 'pointerleave', 'pointermove', 'pointerdown'].forEach(function (t) {
      row.addEventListener(t, function (e) {
        if (row.getAttribute('aria-disabled') === 'true' || row.classList.contains('is-disabled')) return;
        glass.dispatchEvent(new PointerEvent(t, { clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, pointerType: e.pointerType }));
      });
    });
  }
  // Is this glass on a dark stage? Mirrors the engine: a ground under 25% luminance is dark. Re-read twice a second.
  function darkOf(el) {
    var st = el.closest('.lg-stage'); if (!st) return false; var now = Date.now();
    if (st.__lgDarkAt && now - st.__lgDarkAt < 500) return st.__lgDark;
    var cs = getComputedStyle(st), v = (cs.getPropertyValue(st.classList.contains('is-night') ? '--night' : '--lit-ground') || '').trim();
    var m = /^#([0-9a-f]{6})/i.exec(v), d = false;
    if (m) { var n = parseInt(m[1], 16), l = function (c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
      d = 0.2126 * l(n >> 16 & 255) + 0.7152 * l(n >> 8 & 255) + 0.0722 * l(n & 255) < 0.25; }
    st.__lgDark = d; st.__lgDarkAt = now; return d;
  }
  // Small glass carrying small text takes extra smoke in dark mode (the engine's rule for buttons under 36px, applied to tracks).
  function smoke(el, dark) { if (el.hasAttribute('data-lg-tint')) return; if (dark) el.dataset.litTint = '-0.84'; else delete el.dataset.litTint; }
  function fire(el, name, detail) { el.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: detail })); }

  /* ---------- TextField: frosted field; focus lights its rim, typing ripples the refraction ---------- */
  LG.textField = function (field) {
    var input = q(field, 'input, textarea'), clear = q(field, '.lg-field-clear');
    var base = +(field.getAttribute('data-lit-refract') || BASE[kind(field)] || 5);
    var foc = S('press'), hov = S('hoverX'), ink = S('open');
    function sync() { field.classList.toggle('has-value', !!input.value); }
    field.addEventListener('pointerdown', function (e) { if (e.target === field || (e.target.tagName === 'svg' && !e.target.closest('button'))) { e.preventDefault(); input.focus(); } });
    field.addEventListener('pointerenter', function () { hov.t = 1; });
    field.addEventListener('pointerleave', function () { hov.t = 0; });
    input.addEventListener('focus', function () { foc.t = 1; });
    input.addEventListener('blur', function () { foc.t = 0; });
    input.addEventListener('input', function () { sync(); ink.v += 9; });
    if (input.disabled) field.classList.add('is-disabled');
    if (field.classList.contains('is-invalid')) input.setAttribute('aria-invalid', 'true');
    if (clear) {
      clear.addEventListener('click', function () { input.value = ''; sync(); input.focus(); ink.v -= 14; fire(input, 'input'); });
      input.addEventListener('keydown', function (e) { if (e.key === 'Escape' && input.value) { e.preventDefault(); clear.click(); } });
    }
    sync();
    var api = { el: field, input: input, extra: 0 };
    api.step = function (dt) {
      foc.step(dt); hov.step(dt); ink.step(dt);
      field.dataset.litRefract = (base + 5 * foc.x + 2 * hov.x + 5 * Math.abs(ink.x) + api.extra).toFixed(1);
      field.dataset.litRim = (0.55 + 0.5 * foc.x + 0.15 * hov.x).toFixed(3);
    };
    return api;
  };

  /* ---------- Textarea: a multi-line field that grows on a spring and counts characters ---------- */
  LG.textArea = function (field, opts) {
    opts = opts || {};
    var tf = LG.textField(field), ta = tf.input, count = q(field, '.lg-field-count'), help = opts.help || null;
    var max = +(opts.max || ta.getAttribute('data-max') || 0), maxRows = +(opts.maxRows || ta.getAttribute('data-max-rows') || 8);
    var h = S('slide'), live = document.createElement('span'), lastMsg = '';
    live.setAttribute('aria-live', 'polite'); live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
    field.appendChild(live);
    if (count) ta.setAttribute('aria-describedby', ((ta.getAttribute('aria-describedby') || '') + ' ' + id(count, 'count')).trim());
    function measure() {
      var cur = ta.style.height; ta.style.height = 'auto';
      var cs = getComputedStyle(ta), lh = parseFloat(cs.lineHeight) || 21, sh = ta.scrollHeight;
      ta.style.height = cur; var cap = lh * maxRows;
      ta.style.overflowY = sh > cap ? 'auto' : 'hidden';
      return Math.min(sh, cap);
    }
    function update() {
      var n = ta.value.length;
      if (count) count.textContent = max ? n + ' / ' + max : String(n);
      var over = max && n > max; field.classList.toggle('is-invalid', !!over);
      if (over) ta.setAttribute('aria-invalid', 'true'); else ta.removeAttribute('aria-invalid');
      if (help) { var m = q(help, '[data-msg]') || help; if (m.__orig == null) m.__orig = m.textContent;
        help.classList.toggle('is-error', !!over); m.textContent = over ? (n - max) + ' over the limit. Trim a little.' : m.__orig; }
      var msg = !max ? '' : over ? (n - max) + ' characters over the limit' : (max - n) <= 20 ? (max - n) + ' characters left' : '';
      if (msg !== lastMsg) { live.textContent = msg; lastMsg = msg; }
      h.t = measure();
    }
    ta.addEventListener('input', update);
    window.addEventListener('resize', update);
    update(); h.snap(h.t); ta.style.height = h.x + 'px';
    var vy = 0, last = h.x;
    tf.update = update;
    var step = tf.step;
    tf.step = function (dt) {
      h.step(dt); ta.style.height = f(h.x) + 'px';
      vy = vy * 0.7 + (h.x - last) / Math.max(dt, 1e-3) * 0.3; if (Math.abs(vy) < 1) vy = 0; last = h.x;
      tf.extra = Math.min(Math.abs(vy) / 40, 10); step(dt);
    };
    return tf;
  };

  /* ---------- Select: glass trigger + frosted listbox; a lens marks the active option ---------- */
  LG.select = function (root, opts) {
    opts = opts || {};
    var btn = q(root, '.lg-select-trigger'), list = q(root, '[role="listbox"]'), lens = q(list, '.lg-listbox-lens');
    var label = q(btn, 'span'), items = qa(list, '[role="option"]');
    var sel = Math.max(0, items.findIndex(function (o) { return o.getAttribute('aria-selected') === 'true'; })), act = sel, isOpen = false;
    var oy = S('slide'), op = S('open'), sw = S('open'), tint = S('slide'), last = 0, vy = 0, typed = '', typedAt = 0;
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-controls', id(list, 'list')); btn.setAttribute('aria-expanded', 'false');
    items.forEach(function (o) { id(o, 'opt'); });
    function enabled(i) { return items[i] && items[i].getAttribute('aria-disabled') !== 'true'; }
    function y(i) { return items[i].offsetTop; }
    function activate(i, instant) {
      if (!items[i]) return; act = i; list.setAttribute('aria-activedescendant', items[i].id);
      items.forEach(function (o, k) { o.classList.toggle('is-active', k === i); });
      oy.t = y(i); if (instant) oy.snap(oy.t);
      var o = items[i]; if (o.offsetTop < list.scrollTop) list.scrollTop = o.offsetTop; else if (o.offsetTop + o.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = o.offsetTop + o.offsetHeight - list.clientHeight;
    }
    function choose(i) {
      if (!enabled(i)) return; sel = i;
      items.forEach(function (o, k) { o.setAttribute('aria-selected', String(k === i)); });
      label.textContent = items[i].getAttribute('data-label') || q(items[i], 'span').textContent;
      root.setAttribute('data-value', items[i].getAttribute('data-value') || label.textContent);
      fire(root, 'change', { value: root.getAttribute('data-value'), index: i });
    }
    function open(focus, at) {
      if (isOpen) return; isOpen = true; list.hidden = false; btn.setAttribute('aria-expanded', 'true'); root.classList.add('is-open'); if (LG.menuState) LG.menuState(list, true);
      op.o = DEF.open[0]; op.z = DEF.open[1]; if (LG.springs) { op.o = LG.springs.open[0]; op.z = LG.springs.open[1]; }
      op.t = 1; activate(at == null ? sel : at, true); if (focus) list.focus({ preventScroll: true });
    }
    function close(refocus) {
      if (!isOpen) return; isOpen = false; btn.setAttribute('aria-expanded', 'false'); root.classList.remove('is-open'); if (LG.menuState) LG.menuState(list, false);
      var c = (LG.springs && LG.springs.press) || DEF.press; op.o = c[0] * 1.4; op.z = 1; op.t = 0; sw.t = 0;
      list.removeAttribute('aria-activedescendant');
      setTimeout(function () { if (!isOpen) { list.hidden = true; op.snap(0); } }, 360); // in case frames are not running
      if (refocus) btn.focus();
    }
    function move(i) { var n = items.length, k = i, d = i > act ? 1 : -1; while (k >= 0 && k < n && !enabled(k)) k += d; if (k >= 0 && k < n) activate(k); }
    function ahead(ch, from) {
      var now = Date.now(); typed = (now - typedAt > 600 ? '' : typed) + ch.toLowerCase(); typedAt = now;
      var n = items.length, same = typed.split('').every(function (c) { return c === typed[0]; }), s = same ? typed[0] : typed;
      for (var k = 1; k <= n; k++) { var i = (from + (same || typed.length === 1 ? k : k - 1)) % n; var t = (items[i].getAttribute('data-label') || items[i].textContent).trim().toLowerCase();
        if (enabled(i) && t.indexOf(s) === 0) return i; }
      return -1;
    }
    btn.addEventListener('click', function () { if (isOpen) close(false); else open(true); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(true, e.key === 'ArrowUp' && sel === 0 ? items.length - 1 : sel); }
      else if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) { var i = ahead(e.key, sel); if (i >= 0) choose(i); }
    });
    list.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === 'ArrowDown') { e.preventDefault(); move(Math.min(items.length - 1, act + 1)); }
      else if (k === 'ArrowUp') { e.preventDefault(); move(Math.max(0, act - 1)); }
      else if (k === 'Home') { e.preventDefault(); act = -1; move(0); }
      else if (k === 'End') { e.preventDefault(); act = items.length; move(items.length - 1); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); sw.v += 6; choose(act); close(true); }
      else if (k === 'Escape') { e.preventDefault(); close(true); }
      else if (k === 'Tab') { close(false); }
      else if (k.length === 1 && /\S/.test(k) && !e.ctrlKey && !e.metaKey && !e.altKey) { var i = ahead(k, act); if (i >= 0) activate(i); }
    });
    items.forEach(function (o, i) {
      o.addEventListener('pointermove', function () { if (enabled(i) && act !== i) activate(i); });
      o.addEventListener('pointerdown', function (e) { e.preventDefault(); if (enabled(i)) { activate(i); sw.t = 1; } });
      o.addEventListener('click', function () { if (!enabled(i)) return; choose(i); close(true); });
    });
    list.addEventListener('pointerleave', function () { sw.t = 0; });
    document.addEventListener('pointerdown', function (e) { if (isOpen && !root.contains(e.target) && !(e.target.closest && e.target.closest('.lg-mode'))) close(false); }, true); // stage chrome (light / shape toggles) leaves it open
    if (opts.open) { open(false); op.snap(1); }
    oy.snap(y(act)); last = oy.x; tint.snap(0.5);
    return {
      el: root, open: open, close: close, choose: choose,
      step: function (dt) {
        oy.step(dt); op.step(dt); sw.step(dt); tint.step(dt);
        if (!isOpen && op.x < 0.06 && !list.hidden) { list.hidden = true; op.snap(0); }
        if (list.hidden) return;
        var s = clamp(op.x, 0, 1.2); list.style.opacity = clamp(op.x * 1.6, 0, 1).toFixed(3);
        list.style.transform = 'translateY(' + f((1 - s) * -10) + 'px) scale(' + (0.9 + 0.1 * s).toFixed(4) + ',' + (0.8 + 0.2 * s).toFixed(4) + ')';
        list.dataset.litRefract = (10 + 14 * Math.abs(1 - op.x)).toFixed(1);
        vy = vy * 0.7 + (oy.x - last) / Math.max(dt, 1e-3) * 0.3; if (Math.abs(vy) < 1) vy = 0; last = oy.x;
        var str = Math.min(Math.abs(vy) / 1400, 0.3), moving = Math.abs(oy.x - oy.t) > 0.6;
        tint.t = moving ? 0 : 0.5;
        lens.style.transform = 'translateY(' + f(oy.x) + 'px) scale(' + (1 + 0.03 * sw.x - str * 0.2).toFixed(4) + ',' + (1 + 0.12 * sw.x + str).toFixed(4) + ')';
        lens.dataset.litRefract = (18 + 14 * sw.x + 30 * str).toFixed(1);
        if (tint.x > 0.01) lens.dataset.litTint = tint.x.toFixed(3); else delete lens.dataset.litTint;
      }
    };
  };

  /* ---------- Checkbox: glass box, brand core springs in; a [data-check-all] box drives its group ---------- */
  LG.checkbox = function (root) {
    var rows = qa(root, '.lg-check').map(function (row) {
      var input = q(row, 'input'), box = q(row, '.lg-check-box'), fill = q(row, '.lg-check-fill');
      var r = { row: row, input: input, box: box, fill: fill, s: S('open'), base: +(box.getAttribute('data-lit-refract') || 10) };
      forward(row, box); if (input.disabled) box.dataset.litRim = '0.35';
      input.addEventListener('change', function () { r.s.v += input.checked ? 4 : -4; paint(); if (row.hasAttribute('data-check-all')) all(input.checked); else parent(); });
      return r;
    });
    var head = rows.filter(function (r) { return r.row.hasAttribute('data-check-all'); })[0];
    var kids = rows.filter(function (r) { return r !== head && !r.input.disabled; });
    function all(on) { kids.forEach(function (r) { r.input.checked = on; }); paint(); }
    function parent() {
      if (!head) return; var n = kids.filter(function (r) { return r.input.checked; }).length;
      head.input.checked = n === kids.length; head.input.indeterminate = n > 0 && n < kids.length; paint();
    }
    function paint() {
      rows.forEach(function (r) {
        var mixed = r.input.indeterminate; r.row.classList.toggle('is-checked', r.input.checked && !mixed); r.row.classList.toggle('is-mixed', mixed);
        r.row.classList.toggle('is-disabled', r.input.disabled); r.s.t = r.input.checked || mixed ? 1 : 0;
      });
    }
    parent(); paint(); rows.forEach(function (r) { r.s.snap(r.s.t); });
    return {
      el: root, refresh: function () { parent(); paint(); },
      step: function (dt) {
        rows.forEach(function (r) {
          r.s.step(dt); var k = Math.max(0, r.s.x);
          r.fill.style.transform = 'scale(' + k.toFixed(4) + ')';
          r.box.dataset.litRefract = (r.base + Math.min(18, Math.abs(r.s.v) * 2.2)).toFixed(1);
        });
      }
    };
  };

  /* ---------- Radio group: glass dots, roving focus, arrows select ---------- */
  LG.radioGroup = function (group) {
    var items = qa(group, '[role="radio"]').map(function (el) {
      var dot = q(el, '.lg-radio-dot'), fill = q(el, '.lg-radio-fill');
      forward(el, dot); if (el.getAttribute('aria-disabled') === 'true') dot.dataset.litRim = '0.35';
      return { el: el, dot: dot, fill: fill, s: S('open'), base: +(dot.getAttribute('data-lit-refract') || 10) };
    });
    function on(i) { return items[i].el.getAttribute('aria-disabled') !== 'true'; }
    var cur = items.findIndex(function (it) { return it.el.getAttribute('aria-checked') === 'true'; });
    function paint(focusI) {
      var tab = cur >= 0 ? cur : items.findIndex(function (it, i) { return on(i); });
      items.forEach(function (it, i) { it.el.setAttribute('aria-checked', String(i === cur)); it.el.tabIndex = i === tab ? 0 : -1; it.s.t = i === cur ? 1 : 0; });
      if (focusI != null) items[focusI].el.focus();
    }
    function pick(i, focus) {
      if (!on(i)) return; var prev = cur; cur = i; if (prev !== i) { items[i].s.v += 5; if (prev >= 0) items[prev].s.v -= 3; }
      paint(focus ? i : null); if (prev !== i) fire(group, 'change', { value: items[i].el.getAttribute('data-value'), index: i });
    }
    items.forEach(function (it, i) {
      it.el.addEventListener('click', function () { pick(i, true); });
      it.el.addEventListener('keydown', function (e) {
        var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (d) { e.preventDefault(); var n = items.length, k = i; do { k = (k + d + n) % n; } while (!on(k) && k !== i); pick(k, true); }
        else if (e.key === ' ') { e.preventDefault(); pick(i, true); }
      });
    });
    paint(); items.forEach(function (it) { it.s.snap(it.s.t); });
    return {
      el: group, value: function () { return cur >= 0 ? items[cur].el.getAttribute('data-value') : null; }, select: pick,
      step: function (dt) {
        items.forEach(function (it) { it.s.step(dt); it.fill.style.transform = 'scale(' + Math.max(0, it.s.x).toFixed(4) + ')';
          it.dot.dataset.litRefract = (it.base + Math.min(18, Math.abs(it.s.v) * 2.2)).toFixed(1); });
      }
    };
  };

  /* ---------- Segmented control: Tabs' lens, compact, as a radio group for forms ---------- */
  LG.segmented = function (t) {
    var lens = q(t, '.lg-seg-lens'), bs = qa(t, 'button');
    var x = S('slide'), w = S('slide'), sw = S('open'), lean = S('hoverX'), tint = S('slide');
    var sel = Math.max(0, bs.findIndex(function (b) { return b.getAttribute('aria-checked') === 'true'; })), drag = null, grab = 0, last = 0, vx = 0;
    t.setAttribute('role', 'radiogroup');
    function g(b) { return { x: b.offsetLeft, w: b.offsetWidth }; }
    function select(i, focus) {
      if (bs[i].disabled) return; var ch = i !== sel; sel = i;
      bs.forEach(function (b, k) { b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
      var p = g(bs[i]); x.t = p.x; w.t = p.w; if (focus) bs[i].focus();
      if (ch) fire(t, 'change', { value: bs[i].getAttribute('data-value') || bs[i].textContent.trim(), index: i });
    }
    function under(cx) { var best = 0, bd = 1e9; bs.forEach(function (b, k) { var p = g(b), d = Math.abs(p.x + p.w / 2 - cx); if (d < bd && !b.disabled) { bd = d; best = k; } }); return best; }
    function lx(e) { return e.clientX - t.getBoundingClientRect().left; }
    select(sel); var p0 = g(bs[sel]); x.snap(p0.x); w.snap(p0.w); tint.snap(0.22); last = x.x;
    t.addEventListener('pointerdown', function (e) { var p = lx(e); try { t.setPointerCapture(e.pointerId); } catch (er) {}
      grab = (p >= x.x && p <= x.x + w.x) ? p - x.x : w.x / 2; drag = { s: p, moved: false }; x.o = 40; x.z = 0.999; x.t = clamp(p - grab, 3, t.clientWidth - 3 - w.x); sw.t = 1; lean.t = 0; });
    t.addEventListener('pointermove', function (e) { var p = lx(e);
      if (drag) { if (Math.abs(p - drag.s) > 3) drag.moved = true; x.t = clamp(p - grab, 3, t.clientWidth - 3 - w.x); w.t = g(bs[under(x.t + w.x / 2)]).w; return; }
      var c = x.x + w.x / 2; lean.t = clamp((p - c) * 0.05, -4, 4); sw.t = (p >= x.x && p <= x.x + w.x) ? 0.28 : 0.08; });
    function end() { if (!drag) return; var i = under(x.t + w.x / 2); drag = null; x.o = DEF.slide[0]; x.z = DEF.slide[1]; sw.t = 0; select(i, true); }
    t.addEventListener('pointerup', end); t.addEventListener('pointercancel', end);
    t.addEventListener('pointerleave', function () { if (!drag) { lean.t = 0; sw.t = 0; } });
    t.addEventListener('keydown', function (e) {
      var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], n = bs.length, k = sel;
      if (d) { e.preventDefault(); do { k = (k + d + n) % n; } while (bs[k].disabled && k !== sel); select(k, true); }
      if (e.key === 'Home') { e.preventDefault(); select(0, true); }
      if (e.key === 'End') { e.preventDefault(); select(n - 1, true); }
    });
    window.addEventListener('resize', function () { var p = g(bs[sel]); x.t = p.x; w.t = p.w; });
    return {
      el: t, select: select,
      step: function (dt) {
        x.step(dt); w.step(dt); sw.step(dt); lean.step(dt); smoke(t, darkOf(t));
        vx = vx * 0.7 + ((x.x - last) / Math.max(dt, 1e-3)) * 0.3; if (Math.abs(vx) < 1) vx = 0; last = x.x; var str = Math.min(Math.abs(vx) / 1600, 0.3);
        var moving = !!drag || Math.abs(x.x - x.t) > 0.6 || sw.x > 0.04; tint.t = moving ? 0 : 0.22; tint.step(dt);
        t.classList.toggle('is-traveling', moving); var u = under(x.x + w.x / 2);
        bs.forEach(function (b, k) { b.classList.toggle('is-under', moving && k === u); });
        lens.style.width = f(w.x) + 'px';
        lens.style.transform = 'translateX(' + f(x.x + lean.x) + 'px) scale(' + (1 + 0.08 * sw.x + str).toFixed(4) + ',' + (1 + 0.24 * sw.x - str * 0.45).toFixed(4) + ')';
        if (tint.x > 0.01) lens.dataset.litTint = tint.x.toFixed(3); else delete lens.dataset.litTint;
        lens.dataset.litRefract = (14 + 14 * sw.x + 20 * str).toFixed(1);
      }
    };
  };

  /* ---------- Number stepper: − value +, hold to repeat; the value rolls in from the side it came from ---------- */
  LG.stepper = function (root) {
    var input = q(root, 'input'), dec = q(root, '[data-step-dir="-1"]'), inc = q(root, '[data-step-dir="1"]'), well = q(root, '.lg-stepper-value');
    var min = +(root.getAttribute('data-min') || 0), max = +(root.getAttribute('data-max') || 100), stp = +(root.getAttribute('data-step') || 1);
    var v = +input.value || min, roll = S('press'), bump = S('hoverX'), kick = S('open'), timer = 0, holdN = 0;
    input.setAttribute('role', 'spinbutton'); input.setAttribute('inputmode', 'numeric'); input.setAttribute('autocomplete', 'off');
    var wellBase = +(well.getAttribute('data-lit-refract') || BASE[kind(well)] || 5);
    function set(n, dir) {
      n = clamp(Math.round(n / stp) * stp, min, max);
      if (n === v) { if (dir) bump.v += dir * 140; render(); return false; }
      var d = n > v ? 1 : -1; v = n; roll.snap(d); roll.t = 0; kick.v += 8; render();
      fire(root, 'change', { value: v }); return true;
    }
    function render() {
      input.value = String(v); input.setAttribute('aria-valuenow', v); input.setAttribute('aria-valuemin', min); input.setAttribute('aria-valuemax', max);
      dec.setAttribute('aria-disabled', String(v <= min)); inc.setAttribute('aria-disabled', String(v >= max));
      dec.dataset.litRim = v <= min ? '0.35' : '1'; inc.dataset.litRim = v >= max ? '0.35' : '1';
    }
    function stop() { clearTimeout(timer); timer = 0; holdN = 0; }
    function hold(dir) {
      var ok = set(v + dir * stp, dir); if (!ok) { stop(); return; }
      holdN++; timer = setTimeout(function () { hold(dir); }, holdN === 1 ? 420 : Math.max(45, 130 - holdN * 8));
    }
    [dec, inc].forEach(function (b) {
      var dir = +b.getAttribute('data-step-dir');
      b.addEventListener('pointerdown', function (e) { if (e.button) return; e.preventDefault(); stop(); hold(dir); try { b.setPointerCapture(e.pointerId); } catch (er) {} });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { b.addEventListener(t, stop); });
      b.addEventListener('click', function (e) { if (e.detail === 0) set(v + dir * stp, dir); }); // keyboard Enter / Space
    });
    input.addEventListener('keydown', function (e) {
      var d = { ArrowUp: stp, ArrowDown: -stp, PageUp: stp * 5, PageDown: -stp * 5 }[e.key];
      if (d) { e.preventDefault(); set(v + d, d > 0 ? 1 : -1); }
      else if (e.key === 'Home') { e.preventDefault(); set(min, -1); }
      else if (e.key === 'End') { e.preventDefault(); set(max, 1); }
      else if (e.key === 'Enter') { commit(); }
      else if (e.key === 'Escape') { render(); }
    });
    function commit() { var n = parseFloat(input.value); if (isNaN(n)) render(); else set(n, 0); }
    input.addEventListener('blur', commit);
    input.addEventListener('input', function () { input.value = input.value.replace(/[^\d.-]/g, ''); });
    window.addEventListener('blur', stop);
    v = clamp(v, min, max); render();
    return {
      el: root, value: function () { return v; }, set: function (n) { set(n, 0); },
      step: function (dt) {
        roll.step(dt); bump.step(dt); kick.step(dt);
        input.style.transform = 'translateY(' + f(roll.x * 10) + 'px)';
        input.style.opacity = (1 - Math.min(1, Math.abs(roll.x)) * 0.7).toFixed(3);
        well.style.transform = 'translateX(' + f(bump.x) + 'px) scale(' + (1 + 0.08 * Math.abs(kick.x)).toFixed(4) + ')';
        well.dataset.litRefract = (wellBase + 10 * Math.abs(kick.x) + Math.min(12, Math.abs(bump.x) * 2.5)).toFixed(1);
      }
    };
  };
})();

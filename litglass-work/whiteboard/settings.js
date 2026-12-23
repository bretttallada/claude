
/* ================= a simple slider, and one settings page for how every component looks ================= */
(function () {
  var LG = window.LitquidGlass;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function assign(a, b) { for (var k in b) if (b[k] !== undefined) a[k] = b[k]; return a; }
  var COLOURS = ['#2563eb', '#0d9488', '#15803d', '#b45309', '#dc2626', '#db2777', '#7c3aed', '#52525b'];

  /* opts: label, value, min, max, step, size sm|md|lg, colour, showValue, onChange(value) */
  LG.slider = function (host, opts) {
    opts = opts || {};
    var min = opts.min || 0, max = opts.max === undefined ? 100 : opts.max, step = opts.step || 1, value = opts.value === undefined ? (min + max) / 2 : opts.value;
    var box = el('div', 'lg-slider lg-slider-basic' + (opts.size === 'sm' ? ' is-sm' : opts.size === 'lg' ? ' is-lg' : '')), head = el('div', 'lg-slider-head'), out = el('output'), rail = el('div', 'lg-slider-rail'), fill = el('div', 'lg-slider-fill'), knob = el('div', 'lg-slider-knob'), label = opts.label === undefined ? 'Level' : opts.label;
    if (opts.colour) box.style.setProperty('--brand', opts.colour);
    head.append(el('span', null, label), out); out.hidden = opts.showValue === false; head.hidden = !label && out.hidden;
    rail.tabIndex = 0; rail.setAttribute('role', 'slider'); rail.setAttribute('aria-label', label || 'Level'); rail.setAttribute('aria-valuemin', min); rail.setAttribute('aria-valuemax', max);
    rail.append(fill, knob); box.append(head, rail); host.textContent = ''; host.append(box);
    function set(v, tell) {
      v = Math.max(min, Math.min(max, Math.round((v - min) / step) * step + min)); v = +v.toFixed(6);
      var was = value; value = v; var p = max > min ? (v - min) / (max - min) * 100 : 0;
      fill.style.width = p + '%'; knob.style.left = p + '%'; out.textContent = v; rail.setAttribute('aria-valuenow', v);
      if (tell && v !== was && opts.onChange) opts.onChange(v);
    }
    function at(e) { var r = rail.getBoundingClientRect(); set(min + (e.clientX - r.left) / (r.width || 1) * (max - min), true); }
    rail.addEventListener('pointerdown', function (e) { rail.setPointerCapture(e.pointerId); at(e); rail.onpointermove = at; });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { rail.addEventListener(n, function () { rail.onpointermove = null; }); });
    rail.addEventListener('keydown', function (e) { var k = e.key, d = k === 'ArrowRight' || k === 'ArrowUp' ? step : k === 'ArrowLeft' || k === 'ArrowDown' ? -step : 0; if (k === 'Home') set(min, true); else if (k === 'End') set(max, true); else if (d) set(value + d, true); else return; e.preventDefault(); });
    set(value);
    return { el: box, get: function () { return value; }, set: function (v) { set(v); } };
  };

  function F(key, label, type, def, options) { return { key: key, label: label, type: type, def: def, options: options }; }
  /* a key with a dot goes into opts.look */
  var SCHEMA = {
    slider: ['Slider', [F('label', 'Label text', 'text', 'Level'), F('colour', 'Colour', 'colour', ''), F('size', 'Size', 'select', 'md', ['sm', 'md', 'lg']), F('showValue', 'Show the value', 'toggle', true)]],
    listWidget: ['List widget', [F('label', 'Title', 'text', ''), F('colour', 'Colour', 'colour', ''), F('icon', 'Icon', 'select', 'list', ['list', 'star', 'flag', 'home', 'cart', 'work', 'calendar', 'tool', 'idea', 'heart', 'bolt', 'pin']), F('size', 'Size', 'select', 'm', ['s', 'm', 'l', 'xl']), F('showDone', 'Always show completed', 'toggle', false), F('linger', 'Seconds a ticked item stays', 'number', 5), F('pickLook', 'Colour and icon button on the widget', 'toggle', true)]],
    dxfViewer: ['DXF viewer', [F('look.background', 'Background', 'select', 'light', ['light', 'dark']), F('look.layers', 'Layer pane open', 'toggle', true), F('height', 'Height', 'number', 520)]],
    modelViewer: ['3D viewer', [F('look.background', 'Background', 'select', 'light', ['light', 'dark']), F('look.grid', 'Floor grid', 'toggle', true), F('look.parts', 'Parts pane open', 'toggle', true), F('height', 'Height', 'number', 520)]],
    photoAlbum: ['Photo album', [F('mode', 'Opens as', 'select', 'edit', ['edit', 'view']), F('seconds', 'Slideshow seconds per photo', 'number', 4), F('height', 'Height', 'number', 460)]],
    pdfEditor: ['PDF viewer and editor', [F('readOnly', 'View only', 'toggle', false), F('height', 'Height', 'number', 640)]],
    tasks: ['Tasks', [F('view', 'Opens as', 'select', 'list', ['list', 'board', 'gantt', 'timeline']), F('readOnly', 'View only', 'toggle', false)]],
    mindMap: ['Mind map', [F('readOnly', 'View only', 'toggle', false), F('height', 'Height', 'number', 440)], '--lg-mm-h'],
    flowchart: ['Flowchart', [F('readOnly', 'View only', 'toggle', false), F('height', 'Height', 'number', 500)], '--lg-fc-h'],
    whiteboard: ['Whiteboard', [F('readOnly', 'View only', 'toggle', false), F('height', 'Height', 'number', 540)], '--lg-wb-h'],
    sheet: ['Sheet', [F('readOnly', 'View only', 'toggle', false), F('height', 'Table height', 'number', 320)], '--lg-sheet-h'],
    chart: ['Charts', [F('colour', 'First series colour', 'colour', ''), F('height', 'Height', 'number', 240), F('legend', 'Show the legend', 'toggle', true), F('table', 'Data table', 'select', 'toggle', ['toggle', 'visible'])]],
    popups: ['Dropdowns and pickers', [F('opacity', 'Background opacity %', 'number', 98)]],
    officeViewer: ['Office viewer', [F('title', 'Title', 'text', 'Office document'), F('height', 'Height', 'number', 480)]]
  };
  var saved = {}, listeners = [];
  try { saved = JSON.parse(localStorage.getItem('lg-component-settings')) || {}; } catch (x) {}
  function solid() { var v = saved.popups && saved.popups.opacity, r = document.documentElement; if (v === undefined) r.style.removeProperty('--lg-pop-opacity'); else r.style.setProperty('--lg-pop-opacity', Math.max(30, Math.min(100, v)) + '%'); }
  solid();
  function keep() { solid(); try { localStorage.setItem('lg-component-settings', JSON.stringify(saved)); } catch (x) {} listeners.forEach(function (fn) { fn(saved); }); }
  var CS = LG.componentSettings = {
    schema: SCHEMA,
    get: function (name) { return assign({}, saved[name] || {}); },
    set: function (name, key, v) { var s = saved[name] || (saved[name] = {}); if (v === undefined || v === '') delete s[key]; else s[key] = v; if (!Object.keys(s).length) delete saved[name]; keep(); },
    reset: function (name) { delete saved[name]; keep(); },
    /* the developer's file: { "listWidget": { "userSettings": true, "colour": "#0d9488" } } */
    load: function (config) { if (typeof config === 'string') config = JSON.parse(config); Object.keys(config || {}).forEach(function (n) { if (SCHEMA[n]) saved[n] = assign(saved[n] || {}, config[n]); }); keep(); },
    toJSON: function () { return JSON.stringify(saved, null, 2); },
    visible: function (name) { return !!(saved[name] && saved[name].userSettings); },
    /* what a component is mounted with: saved settings underneath, anything the code passes on top */
    apply: function (name, opts) {
      var s = saved[name]; if (!s || !SCHEMA[name]) return opts;
      var out = {}, look = {};
      SCHEMA[name][1].forEach(function (f) { if (s[f.key] === undefined) return; if (f.key.indexOf('look.') === 0) look[f.key.slice(5)] = s[f.key]; else out[f.key] = s[f.key]; });
      assign(out, opts || {}); if (Object.keys(look).length) out.look = assign(look, (opts || {}).look || {});
      return out;
    }
  };
  Object.keys(SCHEMA).forEach(function (name) {
    var make = LG[name]; if (!make) return;
    LG[name] = function (host, opts) {
      var o = CS.apply(name, opts), css = SCHEMA[name][2];
      if (css && o && o.height) host.style.setProperty(css, o.height + 'px');
      if (name === 'chart' && o && o.colour && !o.colors) o = assign(assign({}, o), { colors: [o.colour] });
      return make.call(this, host, o);
    };
  });

  /* opts: components [names], forUser (only what the developer opened up, without that switch), sample(name, host) */
  LG.settingsPage = function (host, opts) {
    opts = opts || {};
    var names = (opts.components || Object.keys(SCHEMA)).filter(function (n) { return SCHEMA[n] && (!opts.forUser || CS.visible(n)); });
    var box = el('section', 'lg-cfg'), nav = el('nav', 'lg-cfg-nav'), form = el('div', 'lg-cfg-form'), stage = el('div', 'lg-cfg-preview'), current = names[0], timer = 0;
    nav.setAttribute('aria-label', 'Components'); box.setAttribute('data-lit', 'card'); box.setAttribute('data-lit-frost', '16');
    box.append(nav, form, stage); host.textContent = ''; host.append(box);
    function preview() { clearTimeout(timer); timer = setTimeout(function () { var h = el('div'); stage.textContent = ''; stage.append(h); if (current === 'popups') { var d = el('div'); h.append(d); LG.form(d, { def: { tabs: [{ sections: [{ fields: [{ key: 'k', label: 'Open me', type: 'choice', options: ['One', 'Two', 'Three'] }, { key: 'd', label: 'Or a date', type: 'date' }] }] }] } }); } else if (opts.sample) opts.sample(current, h); }, 120); }
    function control(f) {
      var v = CS.get(current)[f.key], row = el('label', 'lg-cfg-row'), text = el('span', null, f.label), c;
      if (v === undefined) v = f.def;
      if (f.type === 'select') { c = el('select'); f.options.forEach(function (o) { var x = el('option', null, o); x.value = o; c.append(x); }); c.value = v; }
      else if (f.type === 'colour') {
        row = el('div', 'lg-cfg-row'); var set = el('div', 'lg-cfg-colours'); set.setAttribute('role', 'group'); set.setAttribute('aria-label', f.label);
        var pick = function (x) { CS.set(current, f.key, x); draw(); };
        COLOURS.forEach(function (x) { var b = el('button'); b.type = 'button'; b.style.background = x; b.setAttribute('aria-label', x); b.setAttribute('aria-pressed', String(x === v)); b.addEventListener('click', function () { pick(x); }); set.append(b); });
        var own = el('input'); own.type = 'color'; own.value = v || '#2563eb'; own.setAttribute('aria-label', 'Custom colour'); own.addEventListener('change', function () { pick(own.value); }); set.append(own);
        row.append(text, set); return row;
      } else { c = el('input'); c.type = f.type === 'toggle' ? 'checkbox' : f.type === 'number' ? 'number' : 'text'; if (f.type === 'toggle') { c.checked = !!v; row.classList.add('is-toggle'); } else c.value = v; if (f.type === 'number') c.min = 0; }
      c.setAttribute('aria-label', f.label);
      c.addEventListener('change', function () { CS.set(current, f.key, f.type === 'toggle' ? c.checked : f.type === 'number' ? (c.value === '' ? undefined : Math.max(0, Number(c.value))) : c.value); preview(); });
      row.append(text, c); return row;
    }
    function draw() {
      nav.textContent = ''; form.textContent = '';
      names.forEach(function (n) { var b = el('button', null, SCHEMA[n][0]); b.type = 'button'; b.setAttribute('aria-current', String(n === current)); b.addEventListener('click', function () { current = n; draw(); }); nav.append(b); });
      if (!current) { form.append(el('p', null, 'There are no settings to change here.')); stage.textContent = ''; return; }
      form.append(el('h3', null, SCHEMA[current][0]));
      SCHEMA[current][1].forEach(function (f) { form.append(control(f)); });
      if (!opts.forUser) {
        var dev = el('label', 'lg-cfg-row is-toggle is-dev'), c = el('input'); c.type = 'checkbox'; c.checked = CS.visible(current); c.setAttribute('aria-label', 'Show these settings to people using the app'); c.addEventListener('change', function () { CS.set(current, 'userSettings', c.checked || undefined); }); dev.append(el('span', null, 'Show these settings to people using the app'), c); form.append(dev);
      }
      var foot = el('div', 'lg-cfg-foot'), r = el('button', null, 'Reset'); r.type = 'button'; r.addEventListener('click', function () { var u = CS.visible(current); CS.reset(current); if (u && opts.forUser) CS.set(current, 'userSettings', true); draw(); }); foot.append(r);
      if (!opts.forUser) {
        var out = el('textarea'); out.readOnly = true; out.hidden = true; out.rows = 8; out.setAttribute('aria-label', 'Settings file');
        var x = el('button', null, 'Show settings file'); x.type = 'button'; x.addEventListener('click', function () { out.value = CS.toJSON(); out.hidden = !out.hidden; if (!out.hidden) out.select(); }); foot.append(x);
        form.append(foot, out);
      } else form.append(foot);
      preview();
    }
    draw();
    return { el: box, show: function (n) { if (names.indexOf(n) >= 0) { current = n; draw(); } } };
  };
})();

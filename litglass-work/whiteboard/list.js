
/* ================= ListWidget: condensed, interactive lists (to-do first) on a LG.sheet table ================= */
(function () {
  var LG = window.LitquidGlass;
  var SIZES = { s: { rows: 4, extra: 0, add: false }, m: { rows: 5, extra: 1, add: true }, l: { rows: 8, extra: 2, add: true }, xl: { rows: 12, extra: 4, add: true } };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function yes(v) { return /^(true|yes|1)$/i.test(v); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function nice(v) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v); return m ? new Date(Number(m[1]), m[2] - 1, Number(m[3])).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : v; }
  function test(row, f) {
    var v = String(row[f.column] == null ? '' : row[f.column]).toLowerCase(), w = String(f.value == null ? '' : f.value).toLowerCase();
    if (f.op === 'not') return v !== w;
    if (f.op === 'contains') return v.indexOf(w) >= 0;
    if (f.op === 'empty') return v === '';
    if (f.op === 'before') return v !== '' && v < (w === 'today' ? today() : w);
    return v === w;
  }
  /* opts: size s|m|l|xl, table | tableId, source, label, colour, filter [{column,op,value}] or fn(row), sort column key,
     titleColumn, doneColumn, dueColumn, readOnly, onChange, icon (list, star, flag, home, cart, work, calendar, tool, idea, heart, bolt, pin),
     pickLook (false hides the colour and icon picker from the person using it), onLook({colour, icon}) */
  var COLOURS = [['Blue', '#2563eb'], ['Teal', '#0d9488'], ['Green', '#15803d'], ['Amber', '#b45309'], ['Red', '#dc2626'], ['Pink', '#db2777'], ['Violet', '#7c3aed'], ['Graphite', '#52525b']];
  var ICONS = { list: 'M9 6h11 M9 12h11 M9 18h11 M4 6h.01 M4 12h.01 M4 18h.01', star: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.2 6-5.5-3-5.5 3 1.2-6-4.5-4.2 6.1-.8z', flag: 'M5 21V4 M5 4h12l-2 4 2 4H5', home: 'M4 11l8-7 8 7 M6 10v10h12V10', cart: 'M3 4h2l2.5 11h10L20 7H6 M9 20h.01 M17 20h.01', work: 'M4 8h16v11H4z M9 8V5h6v3', calendar: 'M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5', tool: 'M14.5 6a4 4 0 00-5 5L4 16.5 7.5 20l5.500-5.500a4 4 0 005-5l-2.500 2.500-2.500-.5-.5-2.500z', idea: 'M9 18h6 M10 21h4 M12 3a6 6 0 00-3.500 11V15h7v-1A6 6 0 0012 3z', heart: 'M12 20C5 15 3 11 3 8a4.500 4.500 0 019-1 4.500 4.500 0 019 1c0 3-2 7-9 12z', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', pin: 'M12 21s-6-6-6-11a6 6 0 1112 0c0 5-6 11-6 11z M12 8.500v3' };
  function glyph(name) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[name] || ICONS.list); s.append(p); return s; }
  LG.listWidget = function (host, opts) {
    if (host.__lgList) return host.__lgList;
    opts = opts || {};
    var size = SIZES[opts.size] ? opts.size : 'm', S = SIZES[size], showDone = !!opts.showDone, more = false, readOnly = !!opts.readOnly, leaving = new Map(), stay = (opts.linger === undefined ? 5 : opts.linger) * 1000;
    var box = el('section', 'lg-list is-' + size), head = el('div', 'lg-list-head'), title = el('h3'), count = el('span', 'lg-list-count'), list = el('ul'), foot = el('div', 'lg-list-foot'), status = el('div', 'lg-list-status'), engineHost = el('div');
    engineHost.hidden = true; status.setAttribute('role', 'status'); box.setAttribute('data-lit', 'card'); box.setAttribute('data-lit-frost', '16');
    var mark = el(opts.pickLook === false ? 'span' : 'button', 'lg-list-icon'), pop = el('div', 'lg-list-look'), look = { colour: opts.colour || '', icon: opts.icon || 'list' }, key = 'lg-lw-look:' + (opts.tableId || (opts.table && opts.table.id) || '') + '|' + (opts.label || '') + '|' + size;
    if (opts.pickLook !== false) { try { var kept = JSON.parse(localStorage.getItem(key)); if (kept) { look.colour = kept.colour || look.colour; look.icon = ICONS[kept.icon] ? kept.icon : look.icon; if (typeof kept.done === 'boolean') showDone = kept.done; } } catch (e) {} }
    function wear() { if (look.colour) box.style.setProperty('--c', look.colour); mark.textContent = ''; mark.append(glyph(look.icon)); pop.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === look.colour || b.dataset.v === look.icon)); }); }
    function choose(k, v) { look[k] = v; wear(); try { localStorage.setItem(key, JSON.stringify({ colour: look.colour, icon: look.icon, done: showDone })); } catch (e) {} if (opts.onLook) opts.onLook({ colour: look.colour, icon: look.icon }); }
    if (opts.pickLook !== false) {
      var colours = el('div'), icons = el('div'), custom = el('input'); pop.hidden = true; mark.type = 'button'; mark.setAttribute('aria-label', 'Colour and icon'); mark.title = 'Colour and icon'; mark.setAttribute('aria-expanded', 'false');
      COLOURS.forEach(function (c) { var b = el('button', 'lg-list-swatch'); b.type = 'button'; b.dataset.v = c[1]; b.style.background = c[1]; b.setAttribute('aria-label', c[0]); b.addEventListener('click', function () { choose('colour', c[1]); }); colours.append(b); });
      custom.type = 'color'; custom.value = look.colour || '#2563eb'; custom.setAttribute('aria-label', 'Custom colour'); custom.addEventListener('input', function () { choose('colour', custom.value); }); colours.append(custom);
      Object.keys(ICONS).forEach(function (n) { var b = el('button', 'lg-list-pick'); b.type = 'button'; b.dataset.v = n; b.setAttribute('aria-label', n + ' icon'); b.append(glyph(n)); b.addEventListener('click', function () { choose('icon', n); }); icons.append(b); });
      var always = el('label', 'lg-list-always'), ac = el('input'); ac.type = 'checkbox'; ac.checked = showDone; ac.setAttribute('aria-label', 'Always show completed'); ac.addEventListener('change', function () { showDone = ac.checked; choose('colour', look.colour); draw(); }); always.append(ac, el('span', null, 'Always show completed'));
      pop.append(colours, icons, always);
      var shut = function () { pop.hidden = true; mark.setAttribute('aria-expanded', 'false'); };
      mark.addEventListener('click', function () { pop.hidden = !pop.hidden; mark.setAttribute('aria-expanded', String(!pop.hidden)); });
      box.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { shut(); mark.focus(); } });
      document.addEventListener('pointerdown', function (e) { if (!pop.hidden && !pop.contains(e.target) && !mark.contains(e.target)) shut(); }, true);
    }
    wear();
    head.append(mark, title, count); box.append(head, pop, list, foot, status, engineHost); host.textContent = ''; host.append(box);
    /* the hidden sheet loads, saves to the source and keeps every view of the table in step */
    var engine = LG.sheet(engineHost, { table: opts.table, tableId: opts.tableId, source: opts.source, onChange: function (t) { if (opts.onChange) opts.onChange(t); draw(); } });
    var stop = LG.tables.watch(engine.table().id, function () { if (!box.isConnected) { stop(); return; } setTimeout(draw, 0); });
    function columns(t) {
      var c = t.columns;
      function find(key, type, names) { return c.filter(function (x) { return x.key === key; })[0] || c.filter(function (x) { return x.type === type && (!names || names.test(x.name)); })[0]; }
      var done = find(opts.doneColumn, 'check'), due = find(opts.dueColumn, 'date', /due|by|date/i);
      var name = c.filter(function (x) { return x.key === opts.titleColumn; })[0] || c.filter(function (x) { return x.type === 'text'; })[0] || c[0];
      return { done: done, due: due, name: name, extra: c.filter(function (x) { return x !== done && x !== due && x !== name; }).slice(0, S.extra) };
    }
    function set(id, key, v) { engine.set(id, key, v); }
    function draw() {
      if (!engine) return;
      var t = engine.table(), C = columns(t);
      if (!C.name) return;
      var focus = box.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
      var typing = foot.querySelector('input'), typed = typing ? typing.value : '';
      var rows = t.rows.filter(function (r) { return typeof opts.filter === 'function' ? opts.filter(r) : (opts.filter || []).every(function (f) { return test(r, f); }); });
      rows = rows.filter(function (r) { return r[C.name.key] !== ''; });
      var sort = opts.sort || (C.due && C.due.key);
      if (sort) rows.sort(function (a, b) { var x = a[sort] || '', y = b[sort] || ''; return (x === '') - (y === '') || x.localeCompare(y, undefined, { numeric: true }); });
      var done = C.done ? rows.filter(function (r) { return yes(r[C.done.key]); }) : [], open = rows.filter(function (r) { return done.indexOf(r) < 0; });
      /* a task just ticked stays where it was for a few seconds, so it can be unticked */
      var here = showDone ? open : rows.filter(function (r) { return open.indexOf(r) >= 0 || leaving.has(r.id); });
      var shown = more ? here : here.slice(0, S.rows);
      if (showDone) shown = shown.concat(done);
      title.textContent = opts.label || t.name; box.setAttribute('aria-label', title.textContent);
      count.textContent = open.length + (C.done ? ' to do' : open.length === 1 ? ' item' : ' items');
      list.textContent = '';
      shown.forEach(function (r) {
        var li = el('li'), name = r[C.name.key], isDone = C.done && yes(r[C.done.key]); if (isDone) li.className = leaving.has(r.id) && !showDone ? 'is-done is-leaving' : 'is-done';
        if (C.done) {
          var tick = el('input'); tick.type = 'checkbox'; tick.checked = isDone; tick.disabled = readOnly || C.done.readOnly; tick.setAttribute('aria-label', 'Done: ' + name);
          tick.addEventListener('change', function () {
            clearTimeout(leaving.get(r.id)); leaving.delete(r.id);
            if (tick.checked && stay > 0) leaving.set(r.id, setTimeout(function () { leaving.delete(r.id); draw(); }, stay));
            set(r.id, C.done.key, tick.checked ? 'true' : 'false');
          }); li.append(tick);
        }
        var main = el('div', 'lg-list-main'), text = el('button', 'lg-list-name', name); text.type = 'button'; text.disabled = readOnly || C.name.readOnly; text.setAttribute('aria-label', 'Rename: ' + name);
        text.addEventListener('click', function () {
          var i = el('input'); i.value = name; i.setAttribute('aria-label', 'New name'); text.replaceWith(i); i.focus(); i.select(); var over = false;
          function end(keep) { if (over) return; over = true; var v = i.value.trim(); if (keep && v && v !== name) set(r.id, C.name.key, v); else draw(); }
          i.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) end(true); else if (e.key === 'Escape') end(false); }); i.addEventListener('blur', function () { end(true); });
        });
        main.append(text);
        var bits = el('span', 'lg-list-extra');
        C.extra.forEach(function (c) {
          if (c.type === 'choice' && !readOnly && !c.readOnly) {
            var s = el('select'); s.setAttribute('aria-label', c.name + ' of ' + name); [''].concat(c.choices).forEach(function (v) { var o = el('option', null, v || '\u2013'); o.value = v; s.append(o); }); s.value = r[c.key];
            s.addEventListener('change', function () { set(r.id, c.key, s.value); }); bits.append(s);
          } else if (r[c.key]) bits.append(el('span', null, c.type === 'date' ? nice(r[c.key]) : c.type === 'check' ? (yes(r[c.key]) ? c.name : '') : r[c.key]));
        });
        if (bits.childNodes.length) main.append(bits);
        li.append(main);
        if (C.due && r[C.due.key]) { var late = !isDone && r[C.due.key] < today(); li.append(el('span', 'lg-list-due' + (late ? ' is-late' : ''), (late ? 'Late \u00b7 ' : r[C.due.key] === today() ? 'Today \u00b7 ' : '') + nice(r[C.due.key]))); }
        list.append(li);
      });
      if (!shown.length) list.append(el('li', 'lg-list-empty', C.done && done.length ? 'All done.' : 'Nothing here yet.'));
      foot.textContent = '';
      if (S.add && !readOnly && !C.name.readOnly) {
        var add = el('input', 'lg-list-add'); add.placeholder = 'Add an item'; add.setAttribute('aria-label', 'Add an item'); add.maxLength = 200; add.value = typed;
        add.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter' || e.isComposing || !add.value.trim()) return;
          var row = {}; row[C.name.key] = add.value.trim();
          /* a new item is given the values the list filters on, so that it shows */
          if (Array.isArray(opts.filter)) opts.filter.forEach(function (f) { if (!f.op || f.op === 'is') row[f.column] = String(f.value); });
          add.value = ''; engine.add(row);
        });
        foot.append(add);
      }
      if (open.length > S.rows) { var m = el('button', 'lg-mm-btn', more ? 'Show fewer' : (open.length - S.rows) + ' more'); m.type = 'button'; m.setAttribute('aria-label', 'Show more or fewer'); m.addEventListener('click', function () { more = !more; draw(); }); foot.append(m); }
      if (done.length) { var d = el('button', 'lg-mm-btn', (showDone ? 'Hide' : 'Show') + ' done (' + done.length + ')'); d.type = 'button'; d.setAttribute('aria-label', 'Show or hide done'); d.addEventListener('click', function () { showDone = !showDone; draw(); }); foot.append(d); }
      var said = engineHost.querySelector('.lg-mm-status').textContent;
      status.textContent = /^Could not/.test(said) ? said : '';
      if (focus) { var again = box.querySelector('[aria-label="' + CSS.escape(focus) + '"]'); if (again) again.focus({ preventScroll: true }); }
    }
    new MutationObserver(draw).observe(engineHost.querySelector('.lg-mm-status'), { childList: true });
    draw(); engine.ready.then(draw);
    return (host.__lgList = { el: box, ready: engine.ready, table: engine.table, saved: engine.saved, refresh: draw });
  };
})();

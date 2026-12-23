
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
     titleColumn, doneColumn, dueColumn, readOnly, onChange */
  LG.listWidget = function (host, opts) {
    if (host.__lgList) return host.__lgList;
    opts = opts || {};
    var size = SIZES[opts.size] ? opts.size : 'm', S = SIZES[size], showDone = false, more = false, readOnly = !!opts.readOnly;
    var box = el('section', 'lg-list is-' + size), head = el('div', 'lg-list-head'), title = el('h3'), count = el('span', 'lg-list-count'), list = el('ul'), foot = el('div', 'lg-list-foot'), status = el('div', 'lg-list-status'), engineHost = el('div');
    engineHost.hidden = true; status.setAttribute('role', 'status'); box.setAttribute('data-lit', 'card'); box.setAttribute('data-lit-frost', '16');
    if (opts.colour) box.style.setProperty('--c', opts.colour);
    head.append(title, count); box.append(head, list, foot, status, engineHost); host.textContent = ''; host.append(box);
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
      var shown = more ? open : open.slice(0, S.rows);
      if (showDone) shown = shown.concat(done);
      title.textContent = opts.label || t.name; box.setAttribute('aria-label', title.textContent);
      count.textContent = open.length + (C.done ? ' to do' : open.length === 1 ? ' item' : ' items');
      list.textContent = '';
      shown.forEach(function (r) {
        var li = el('li'), name = r[C.name.key], isDone = C.done && yes(r[C.done.key]); if (isDone) li.className = 'is-done';
        if (C.done) {
          var tick = el('input'); tick.type = 'checkbox'; tick.checked = isDone; tick.disabled = readOnly || C.done.readOnly; tick.setAttribute('aria-label', 'Done: ' + name);
          tick.addEventListener('change', function () { set(r.id, C.done.key, tick.checked ? 'true' : 'false'); }); li.append(tick);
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

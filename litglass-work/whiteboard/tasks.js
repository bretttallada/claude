
/* ================= Tasks: list, board and Gantt views of one task table ================= */
(function () {
  var LG = window.LitquidGlass, NS = 'http://www.w3.org/2000/svg';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function svg(tag, a, text) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; return e; }
  function yes(v) { return /^(true|yes|1)$/i.test(v); }
  var FIELDS = [['title', 'Title', 'text'], ['done', 'Done', 'check'], ['list', 'List', 'text'], ['section', 'Section', 'text'], ['due', 'Due', 'date'], ['start', 'Start', 'date'], ['days', 'Days', 'number'],
    ['priority', 'Priority', 'choice', ['High', 'Medium', 'Low']], ['flag', 'Flagged', 'check'], ['who', 'Assigned', 'text'], ['tags', 'Tags', 'text'], ['progress', 'Progress', 'number'],
    ['repeat', 'Repeat', 'choice', ['Daily', 'Weekly', 'Monthly', 'Yearly']], ['after', 'After', 'text'], ['parent', 'Parent', 'text'], ['base0', 'Baseline start', 'date'], ['base1', 'Baseline finish', 'date'], ['notes', 'Notes', 'text'],
    ['type', 'Type', 'choice', ['Task', 'Event', 'Appointment', 'Meeting', 'Milestone']], ['time', 'Time', 'text'], ['finished', 'Completed', 'date']];
  /* an event is something that happens on a date; it is not work to tick off */
  function isEvent(t) { return /^(event|appointment|meeting)$/i.test(t.type || ''); }
  function isMilestone(t) { return /^milestone$/i.test(t.type || '') || t.days === '0'; }
  /* dates are yyyy-mm-dd, worked on as UTC days */
  function num(s) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? Date.UTC(m[1], m[2] - 1, m[3]) / 864e5 : null; }
  function iso(n) { return new Date(n * 864e5).toISOString().slice(0, 10); }
  function today() { var d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; }
  function nice(s) { var n = num(s); return n == null ? s : new Date(n * 864e5).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }); }
  function calendar(o) {
    var week = o.workdays || [1, 2, 3, 4, 5], off = new Set(o.holidays || []);
    function works(n) { return week.indexOf(new Date(n * 864e5).getUTCDay()) >= 0 && !off.has(iso(n)); }
    function snap(n, dir) { for (var i = 0; i < 400 && !works(n); i++) n += dir || 1; return n; }
    /* k working days after (or before) a working day */
    function add(n, k) { var dir = k < 0 ? -1 : 1; n = snap(n, dir); for (var i = Math.abs(Math.round(k)); i > 0; i--) n = snap(n + dir, dir); return n; }
    function count(a, b) { var c = 0; for (var n = a; n <= b && c < 4000; n++) if (works(n)) c++; return c; }
    return { works: works, snap: snap, add: add, count: count };
  }
  /* "id:FS:2,id:SS:0" */
  function links(s) { return String(s || '').split(',').map(function (p) { var a = p.trim().split(':'); return a[0] ? { id: a[0], type: /^(FS|SS|FF|SF)$/.test(a[1]) ? a[1] : 'FS', lag: Number(a[2]) || 0 } : null; }).filter(Boolean); }
  function writeLinks(l) { return l.map(function (x) { return x.id + ':' + x.type + ':' + x.lag; }).join(','); }

  /* Auto-scheduling: a task with predecessors takes its dates from them; a task with subtasks spans them; critical = no slack. */
  function schedule(tasks, cal) {
    var by = new Map(), kids = new Map(), out = new Map(), busy = new Set(), base = today();
    tasks.forEach(function (t) { by.set(t.id, t); });
    tasks.forEach(function (t) { if (t.parent && by.has(t.parent) && t.parent !== t.id) { if (!kids.has(t.parent)) kids.set(t.parent, []); kids.get(t.parent).push(t.id); } });
    function dates(id) {
      if (out.has(id)) return out.get(id);
      var t = by.get(id), d;
      if (busy.has(id)) return { s: cal.snap(base), f: cal.snap(base), dur: 1, loop: true };
      busy.add(id);
      if (kids.has(id)) {
        var c = kids.get(id).map(dates), s0 = Math.min.apply(null, c.map(function (x) { return x.s; })), f0 = Math.max.apply(null, c.map(function (x) { return x.f; }));
        d = { s: s0, f: f0, dur: cal.count(s0, f0), summary: true, has: c.some(function (x) { return x.has; }) };
      } else {
        var s = num(t.start), f = num(t.due), dur = t.days === '' ? (s != null && f != null && f >= s ? cal.count(s, f) : 1) : Math.max(0, Math.round(Number(t.days)) || 0), span = Math.max(0, dur - 1);
        var pre = links(t.after).filter(function (l) { return by.has(l.id) && l.id !== id; }), has = s != null || f != null || pre.length > 0;
        if (pre.length) {
          s = Math.max.apply(null, pre.map(function (l) {
            var p = dates(l.id);
            if (l.type === 'SS') return cal.add(p.s, l.lag);
            if (l.type === 'FF') return cal.add(cal.add(p.f, l.lag), -span);
            if (l.type === 'SF') return cal.add(cal.add(p.s, l.lag), -span);
            /* a milestone happens at the finish of what it follows */
            return cal.add(p.f, l.lag + (dur === 0 || (p.dur === 0 && !p.atEnd) ? 0 : 1));
          }));
        } else if (s == null) s = f != null ? cal.add(f, -span) : base;
        s = cal.snap(s); d = { s: s, f: cal.add(s, span), dur: dur, has: has, atEnd: dur === 0 && pre.length > 0 };
      }
      busy.delete(id); out.set(id, d); return d;
    }
    tasks.forEach(function (t) { dates(t.id); });
    var end = Math.max.apply(null, tasks.map(function (t) { return out.get(t.id).has ? out.get(t.id).f : -1e9; })), late = new Map();
    var next = new Map(); tasks.forEach(function (t) { links(t.after).forEach(function (l) { if (!next.has(l.id)) next.set(l.id, []); next.get(l.id).push({ id: t.id, type: l.type, lag: l.lag }); }); });
    function slack(id, seen) {
      if (late.has(id)) return late.get(id);
      if (seen.has(id)) return 0; seen.add(id);
      var d = out.get(id), free = cal.count(d.f, end) - 1;
      (next.get(id) || []).forEach(function (l) {
        var n = out.get(l.id); if (!n) return;
        var gap = l.type === 'SS' ? cal.count(cal.add(d.s, l.lag), n.s) - 1 : l.type === 'FF' ? cal.count(cal.add(d.f, l.lag), n.f) - 1 : l.type === 'SF' ? cal.count(cal.add(d.s, l.lag), n.f) - 1 : cal.count(cal.add(d.f, l.lag + (n.dur === 0 || (d.dur === 0 && !d.atEnd) ? 0 : 1)), n.s) - 1;
        free = Math.min(free, Math.max(0, gap) + slack(l.id, seen));
      });
      late.set(id, Math.max(0, free)); return Math.max(0, free);
    }
    tasks.forEach(function (t) { var d = out.get(t.id); d.slack = d.has ? slack(t.id, new Set()) : null; d.critical = d.slack === 0; });
    return out;
  }
  LG.scheduleTasks = function (tasks, opts) { return schedule(tasks, calendar(opts || {})); };

  /* opts: table | tableId | source, view list|board|gantt, views, me, workdays, holidays, readOnly, onChange */
  LG.tasks = function (host, opts) {
    if (host.__lgTasks) return host.__lgTasks;
    opts = opts || {};
    var cal = calendar(opts), readOnly = !!opts.readOnly, view = opts.view || 'list', smart = 'all', listName = null, groupBy = 'section', query = '', tag = '', open = null, critical = false, dayW = 26, closed = new Set();
    var box = el('section', 'lg-tk'), side = el('nav', 'lg-tk-side'), mainEl = el('div', 'lg-tk-main'), bar = el('div', 'lg-tk-bar'), body = el('div', 'lg-tk-body'), detail = el('aside', 'lg-tk-detail'), status = el('div', 'lg-mm-status'), engineHost = el('div'), search = el('input', 'lg-tk-in');
    engineHost.hidden = true; status.setAttribute('role', 'status'); detail.hidden = true; box.setAttribute('aria-label', 'Tasks'); side.setAttribute('aria-label', 'Lists'); detail.setAttribute('aria-label', 'Task details');
    search.type = 'search'; search.placeholder = 'Search'; search.setAttribute('aria-label', 'Search tasks');
    mainEl.append(bar, body, status); box.append(side, mainEl, detail, engineHost); host.textContent = ''; host.append(box);
    var first = opts.table || (opts.tableId && LG.tables.get(opts.tableId)) || (!opts.source && { id: opts.tableId, name: 'Tasks', columns: FIELDS.map(function (f) { return { key: f[0], name: f[1], type: f[2], choices: f[3] }; }), rows: [] });
    var engine = LG.sheet(engineHost, { table: first || undefined, tableId: opts.tableId, source: opts.source, onChange: function (t) { if (opts.onChange) opts.onChange(t); draw(); } });
    var stop = LG.tables.watch(engine.table().id, function () { if (!box.isConnected) { stop(); return; } setTimeout(draw, 0); });
    /* task fields are found by column name, so any table or list with these names works */
    var keys = {}, T = [], E = [], D = new Map(), cols = [], hide = new Set();
    function read() {
      var t = engine.table(); cols = t.columns; keys = {};
      FIELDS.forEach(function (f) { var c = cols.filter(function (x) { return x.name.toLowerCase() === f[1].toLowerCase() || x.key === f[0]; })[0]; if (c) keys[f[0]] = c.key; });
      if (!keys.title && cols[0]) keys.title = (cols.filter(function (c) { return c.type === 'text'; })[0] || cols[0]).key;
      T = t.rows.map(function (r, i) { var o = { id: r.id, n: i + 1 }; FIELDS.forEach(function (f) { o[f[0]] = keys[f[0]] ? r[keys[f[0]]] : ''; }); return o; }).filter(function (o) { return o.title !== ''; });
      D = schedule(T, cal);
      E = T.filter(isEvent); T = T.filter(function (t) { return !isEvent(t); });
    }
    function find(id) { return T.concat(E).filter(function (t) { return t.id === id; })[0]; }
    /* writes fields, then moves every task whose dates follow from the change, as one edit */
    function edit(fn) {
      if (readOnly) return;
      engine.apply(function (table) {
        fn(table);
        var list = table.rows.map(function (r) { var o = { id: r.id }; FIELDS.forEach(function (f) { o[f[0]] = keys[f[0]] ? r[keys[f[0]]] || '' : ''; }); return o; });
        var when = schedule(list, cal), kid = new Set(list.map(function (o) { return o.parent; }));
        table.rows.forEach(function (r, i) {
          var o = list[i], d = when.get(o.id);
          if (!(links(o.after).length || kid.has(o.id))) return;
          if (keys.start) r[keys.start] = iso(d.s);
          if (keys.due) r[keys.due] = iso(d.f);
          if (keys.days && kid.has(o.id)) r[keys.days] = String(d.dur);
        });
      });
      draw();
    }
    function write(row, values) { for (var k in values) if (keys[k]) row[keys[k]] = values[k]; }
    function patch(id, values) { edit(function (t) { t.rows.forEach(function (r) { if (r.id === id) write(r, values); }); }); }
    function create(values) {
      var id = 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      edit(function (t) { var r = { id: id }; t.columns.forEach(function (c) { r[c.key] = ''; }); write(r, values); t.rows.push(r); });
      return id;
    }
    function toggle(task) {
      var done = !yes(task.done);
      edit(function (t) {
        t.rows.forEach(function (r) { if (r.id !== task.id) return; write(r, { done: done ? 'true' : 'false', progress: done ? '100' : '0', finished: done ? iso(today()) : '' }); });
        /* a repeating task leaves its next occurrence behind */
        if (done && task.repeat && num(task.due) != null) {
          var d = new Date(num(task.due) * 864e5);
          if (task.repeat === 'Daily') d.setUTCDate(d.getUTCDate() + 1); else if (task.repeat === 'Weekly') d.setUTCDate(d.getUTCDate() + 7); else if (task.repeat === 'Monthly') d.setUTCMonth(d.getUTCMonth() + 1); else d.setUTCFullYear(d.getUTCFullYear() + 1);
          var next = { id: task.id + '+' }, shift = d.getTime() / 864e5 - num(task.due); t.columns.forEach(function (c) { next[c.key] = ''; });
          var v = {}; FIELDS.forEach(function (f) { v[f[0]] = task[f[0]]; }); v.done = 'false'; v.progress = ''; v.due = d.toISOString().slice(0, 10); if (num(task.start) != null) v.start = iso(num(task.start) + shift);
          write(next, v); t.rows.push(next);
          t.rows.forEach(function (r) { if (r.id === task.id) write(r, { repeat: '' }); });
        }
      });
    }
    function remove(id) { open = null; edit(function (t) { t.rows = t.rows.filter(function (r) { return r.id !== id; }); t.rows.forEach(function (r) { if (keys.after && r[keys.after]) r[keys.after] = writeLinks(links(r[keys.after]).filter(function (l) { return l.id !== id; })); if (keys.parent && r[keys.parent] === id) r[keys.parent] = ''; }); }); }
    function reaches(from, to, seen) { if (from === to) return true; if (seen.has(from)) return false; seen.add(from); var t = find(from); return !!t && (links(t.after).some(function (l) { return reaches(l.id, to, seen); }) || (t.parent && reaches(t.parent, to, seen))); }

    var SMART = [['today', 'Today', function (t) { var d = num(t.due); return !yes(t.done) && d != null && d <= today(); }], ['scheduled', 'Scheduled', function (t) { return !yes(t.done) && t.due !== ''; }],
      ['all', 'All', function () { return true; }], ['flagged', 'Flagged', function (t) { return !yes(t.done) && yes(t.flag); }], ['done', 'Completed', function (t) { return yes(t.done); }]];
    if (opts.me) SMART.push(['mine', 'Assigned to me', function (t) { return !yes(t.done) && t.who === opts.me; }]);
    function matches(t) {
      var s = SMART.filter(function (x) { return x[0] === smart; })[0];
      if (listName != null ? t.list !== listName : !s[2](t)) return false;
      if (tag && tags(t).indexOf(tag) < 0) return false;
      return !query || (t.title + ' ' + t.notes + ' ' + t.tags + ' ' + t.who).toLowerCase().indexOf(query) >= 0;
    }
    function tags(t) { return String(t.tags || '').split(/[,\s#]+/).filter(Boolean); }
    var GROUPS = [['section', 'Section'], ['list', 'List'], ['priority', 'Priority'], ['due', 'Due date'], ['who', 'Assigned'], ['', 'No grouping']];
    function groupOf(t) {
      if (!groupBy) return '';
      if (groupBy === 'due') { var d = num(t.due), n = today(); return d == null ? 'No date' : d < n ? 'Overdue' : d === n ? 'Today' : d <= n + 7 ? 'Next 7 days' : 'Later'; }
      return t[groupBy] || (groupBy === 'priority' ? 'No priority' : groupBy === 'who' ? 'Unassigned' : 'No ' + groupBy);
    }
    function groups(list) {
      var order = groupBy === 'priority' ? ['High', 'Medium', 'Low', 'No priority'] : groupBy === 'due' ? ['Overdue', 'Today', 'Next 7 days', 'Later', 'No date'] : [], m = new Map();
      order.forEach(function (g) { m.set(g, []); });
      list.forEach(function (t) { var g = groupOf(t); if (!m.has(g)) m.set(g, []); m.get(g).push(t); });
      return Array.from(m).filter(function (g) { return g[1].length || (view === 'board' && groupBy === 'priority'); });
    }
    /* what a new task needs so that it shows where it was typed */
    function defaults(group) {
      var v = {};
      if (listName != null) v.list = listName; if (smart === 'today' || smart === 'scheduled') v.due = iso(today()); if (smart === 'flagged') v.flag = 'true'; if (smart === 'mine') v.who = opts.me; if (tag) v.tags = tag;
      if (group != null && /^(section|list|priority|who)$/.test(groupBy)) v[groupBy] = /^(No |Unassigned)/.test(group) ? '' : group;
      return v;
    }
    function btn(label, text, fn, cls) { var b = el('button', cls || 'lg-mm-btn', text); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; }
    function pick(label, list, val, fn) { var s = el('select', 'lg-tk-in'); s.setAttribute('aria-label', label); list.forEach(function (x) { var o = el('option', null, x[1]); o.value = x[0]; s.append(o); }); s.value = val; s.addEventListener('change', function () { fn(s.value); }); return s; }
    function adder(label, group) {
      var i = el('input', 'lg-tk-in lg-tk-add'); i.placeholder = label; i.setAttribute('aria-label', label); i.maxLength = 200;
      i.addEventListener('keydown', function (e) { if (e.key !== 'Enter' || e.isComposing || !i.value.trim()) return; var v = defaults(group); v.title = i.value.trim(); i.value = ''; create(v); var again = box.querySelector('[aria-label="' + CSS.escape(label) + '"]'); if (again) again.focus(); });
      return i;
    }
    function tick(t) { var c = el('input', 'lg-tk-tick'); c.type = 'checkbox'; c.checked = yes(t.done); c.disabled = readOnly || !keys.done; c.setAttribute('aria-label', 'Done: ' + t.title); c.addEventListener('change', function () { toggle(t); }); return c; }
    function meta(t) {
      var m = el('span', 'lg-tk-meta'), d = num(t.due);
      if (t.priority) m.append(el('b', null, t.priority === 'High' ? '!!!' : t.priority === 'Medium' ? '!!' : '!'));
      if (yes(t.flag)) m.append(el('span', null, '\u2691'));
      if (d != null) m.append(el('span', !yes(t.done) && d < today() ? 'is-late' : null, (!yes(t.done) && d < today() ? 'Late \u00b7 ' : '') + nice(t.due) + (t.repeat ? ' \u21BB' : '')));
      if (t.who) m.append(el('span', null, t.who));
      tags(t).forEach(function (g) { m.append(el('span', 'lg-tk-tag', '#' + g)); });
      var sub = T.filter(function (x) { return x.parent === t.id; }); if (sub.length) m.append(el('span', null, sub.filter(function (x) { return yes(x.done); }).length + '/' + sub.length));
      return m;
    }
    function row(t, depth) {
      var li = el('li', 'lg-tk-row' + (yes(t.done) ? ' is-done' : '')); li.style.paddingLeft = depth * 22 + 'px';
      var open1 = btn('Open: ' + t.title, null, function () { open = t.id; draw(); }, 'lg-tk-open'); open1.append(el('span', 'lg-tk-name', t.title), meta(t)); li.append(tick(t), open1); return li;
    }
    function drawList(list) {
      if (!readOnly) body.append(adder('New task'));
      groups(list).forEach(function (g) {
        var name = g[0];
        if (groupBy) { var h = btn('Show or hide ' + name, (closed.has(name) ? '\u25B8 ' : '\u25BE ') + name + '  ' + g[1].length, function () { if (closed.has(name)) closed.delete(name); else closed.add(name); draw(); }, 'lg-tk-group'); h.setAttribute('aria-expanded', String(!closed.has(name))); body.append(h); }
        if (closed.has(name)) return;
        var ul = el('ul'), ids = new Set(g[1].map(function (t) { return t.id; }));
        (function walk(parent, depth) { g[1].filter(function (t) { return (ids.has(t.parent) ? t.parent : '') === parent; }).forEach(function (t) { ul.append(row(t, depth)); if (depth < 6) walk(t.id, depth + 1); }); })('', 0);
        body.append(ul);
      });
      if (!list.length) body.append(el('p', 'lg-tk-empty', 'No tasks here.'));
    }
    function drawBoard(list) {
      if (!groupBy) groupBy = 'section';
      var wrap = el('div', 'lg-tk-board'), movable = /^(section|list|priority|who)$/.test(groupBy) && !readOnly;
      groups(list).forEach(function (g) {
        var col = el('div', 'lg-tk-col'); col.dataset.group = g[0]; col.append(el('h4', null, g[0] + '  ' + g[1].length));
        g[1].forEach(function (t) {
          var c = el('div', 'lg-tk-card' + (yes(t.done) ? ' is-done' : '')), o = btn('Open: ' + t.title, null, function () { if (!c.dataset.moved) { open = t.id; draw(); } }, 'lg-tk-open');
          o.append(el('span', 'lg-tk-name', t.title), meta(t)); c.append(tick(t), o);
          if (t.progress && !yes(t.done)) { var p = el('progress'); p.max = 100; p.value = Number(t.progress) || 0; p.setAttribute('aria-label', 'Progress'); c.append(p); }
          if (movable) c.addEventListener('pointerdown', function (e) {
            if (e.target.closest('input') || e.button) return;
            var x = e.clientX, y = e.clientY, moving = false, over = null;
            function move(ev) { if (!moving && Math.hypot(ev.clientX - x, ev.clientY - y) < 6) return; moving = true; c.classList.add('is-drag'); c.style.translate = Math.round(ev.clientX - x) + 'px ' + Math.round(ev.clientY - y) + 'px'; var n = document.elementFromPoint(ev.clientX, ev.clientY); n = n && n.closest('.lg-tk-col'); if (over !== n) { if (over) over.classList.remove('is-over'); over = n; if (n) n.classList.add('is-over'); } }
            function up() { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); c.style.translate = ''; c.classList.remove('is-drag'); if (!moving) return; c.dataset.moved = 1; setTimeout(function () { delete c.dataset.moved; }, 0); if (over && over.dataset.group !== g[0]) patch(t.id, defaultsFor(over.dataset.group)); }
            window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
          });
          col.append(c);
        });
        if (!readOnly) col.append(adder('Add to ' + g[0], g[0]));
        wrap.append(col);
      });
      if (!list.length && !readOnly) wrap.append(adder('New task'));
      body.append(wrap);
    }
    function defaultsFor(group) { var v = {}; v[groupBy] = /^(No |Unassigned)/.test(group) ? '' : group; return v; }
    function drawGantt(list) {
      var shown = [], ids = new Set(list.map(function (t) { return t.id; }));
      (function walk(parent, depth) { T.filter(function (t) { return ids.has(t.id) && (ids.has(t.parent) ? t.parent : '') === parent; }).forEach(function (t) { shown.push([t, depth]); if (depth < 6) walk(t.id, depth + 1); }); })('', 0);
      if (!readOnly) body.append(adder('New task'));
      if (!shown.length) { body.append(el('p', 'lg-tk-empty', 'No tasks here.')); return; }
      var lo = Math.min.apply(null, shown.map(function (x) { var d = D.get(x[0].id), b = num(x[0].base0); return b == null ? d.s : Math.min(b, d.s); })) - 3;
      var hi = Math.min(lo + 1100, Math.max.apply(null, shown.map(function (x) { var d = D.get(x[0].id), b = num(x[0].base1); return b == null ? d.f : Math.max(b, d.f); })) + 10);
      var H = 30, W = (hi - lo + 1) * dayW, at = function (n) { return (n - lo) * dayW; }, pos = new Map();
      var g = svg('svg', { 'class': 'lg-tk-gantt', width: W, height: H * (shown.length + 1), role: 'img', 'aria-label': 'Gantt chart' });
      for (var n = lo; n <= hi; n++) {
        var day = new Date(n * 864e5);
        if (!cal.works(n)) g.append(svg('rect', { 'class': 'is-off', x: at(n), y: H, width: dayW, height: H * shown.length }));
        if (day.getUTCDay() === 1 || n === lo) g.append(svg('text', { x: at(n) + 2, y: 19 }, nice(iso(n))), svg('path', { 'class': 'is-grid', d: 'M' + at(n) + ' 0V' + H * (shown.length + 1) }));
      }
      if (today() >= lo && today() <= hi) g.append(svg('path', { 'class': 'is-today', d: 'M' + (at(today()) + dayW / 2) + ' ' + H + 'v' + H * shown.length }));
      var table = el('div', 'lg-tk-wbs'); table.append(el('div', 'lg-tk-wh', 'Task')); ['Days', 'After'].forEach(function (x) { table.append(el('div', 'lg-tk-wh', x)); });
      shown.forEach(function (x, i) {
        var t = x[0], d = D.get(t.id), y = H * (i + 1), x0 = at(d.s), x1 = at(d.f) + dayW;
        pos.set(t.id, { x0: x0, x1: d.dur === 0 ? x0 + dayW / 2 : x1, y: y + H / 2 });
        var name = btn('Open: ' + t.title, t.n + '. ' + t.title, function () { open = t.id; draw(); }, 'lg-tk-open' + (d.summary ? ' is-summary' : '')); name.style.paddingLeft = 6 + x[1] * 14 + 'px';
        var days = el('input', 'lg-tk-cell'); days.value = d.dur; days.inputMode = 'numeric'; days.disabled = readOnly || d.summary || !keys.days; days.setAttribute('aria-label', 'Days: ' + t.title); days.addEventListener('change', function () { patch(t.id, { days: String(Math.max(0, parseInt(days.value, 10) || 0)), start: t.start || iso(d.s), due: iso(cal.add(d.s, Math.max(0, (parseInt(days.value, 10) || 0) - 1))) }); });
        table.append(name, days, el('div', 'lg-tk-cell', links(t.after).map(function (l) { var p = find(l.id); return p ? p.n + (l.type === 'FS' ? '' : l.type) + (l.lag ? (l.lag > 0 ? '+' : '') + l.lag : '') : ''; }).filter(Boolean).join(', ')));
        var cls = 'is-bar' + (critical && d.critical ? ' is-critical' : '') + (yes(t.done) ? ' is-done' : ''), bar1;
        if (num(t.base0) != null && num(t.base1) != null) g.append(svg('rect', { 'class': 'is-base', x: at(num(t.base0)), y: y + 23, width: at(num(t.base1)) + dayW - at(num(t.base0)), height: 4 }));
        if (d.summary) bar1 = svg('path', { 'class': 'is-sum' + (critical && d.critical ? ' is-critical' : ''), d: 'M' + x0 + ' ' + (y + 10) + 'H' + x1 + 'v10l-6 -5H' + (x0 + 6) + 'l-6 5z' });
        else if (d.dur === 0) bar1 = svg('path', { 'class': cls, d: 'M' + (x0 + dayW / 2) + ' ' + (y + 6) + 'l9 9 -9 9 -9 -9z' });
        else bar1 = svg('rect', { 'class': cls, x: x0 + 1, y: y + 7, width: x1 - x0 - 2, height: 16, rx: 5 });
        bar1.dataset.id = t.id; bar1.append(svg('title', {}, t.title + ': ' + nice(iso(d.s)) + ' to ' + nice(iso(d.f)) + (d.critical ? ', critical' : d.slack != null ? ', ' + d.slack + ' days slack' : ''))); g.append(bar1);
        var pc = Math.min(100, Number(t.progress) || 0); if (pc && !d.summary && d.dur) g.append(svg('rect', { 'class': 'is-progress', x: x0 + 3, y: y + 13, width: Math.max(0, (x1 - x0 - 6) * pc / 100), height: 4 }));
        /* drag to move, drag the right end to change the length */
        if (!readOnly && !d.summary && keys.start) bar1.addEventListener('pointerdown', function (e) {
          e.preventDefault(); var sx = e.clientX, size = e.offsetX > x1 - 9 && d.dur > 0, linked = links(t.after).length > 0, move = 0; if (linked && !size) return;
          function mv(ev) { move = Math.round((ev.clientX - sx) / dayW); if (size) bar1.setAttribute('width', Math.max(dayW, x1 - x0 + move * dayW) - 2); else bar1.style.translate = move * dayW + 'px 0'; }
          function up() { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (!move) return; var s = size ? d.s : cal.snap(d.s + move), dur = size ? Math.max(1, cal.count(d.s, Math.max(d.s, d.f + move))) : d.dur; patch(t.id, { start: iso(s), days: String(dur), due: iso(cal.add(s, Math.max(0, dur - 1))) }); }
          window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
        });
      });
      shown.forEach(function (x) {
        links(x[0].after).forEach(function (l) {
          var a = pos.get(l.id), b = pos.get(x[0].id); if (!a || !b) return;
          var from = l.type === 'SS' || l.type === 'SF' ? a.x0 : a.x1, to = l.type === 'FF' || l.type === 'SF' ? b.x1 : b.x0, out = l.type === 'SS' || l.type === 'SF' ? -8 : 8, into = l.type === 'FF' || l.type === 'SF' ? 1 : -1;
          g.append(svg('path', { 'class': 'is-link' + (critical && D.get(l.id).critical && D.get(x[0].id).critical ? ' is-critical' : ''), d: 'M' + from + ' ' + a.y + 'h' + out + 'V' + (b.y - (b.y > a.y ? 15 : -15)) + 'H' + (to + into * 8) + 'V' + b.y + 'H' + to + 'm' + into * 5 + ' -4l' + -into * 5 + ' 4 ' + into * 5 + ' 4' }));
        });
      });
      var wrap = el('div', 'lg-tk-gwrap'), sc = el('div', 'lg-tk-gscroll'); sc.tabIndex = 0; sc.setAttribute('aria-label', 'Timeline');
      sc.addEventListener('lg-pinch', function (e) { var steps = [5, 12, 26], i = steps.indexOf(dayW), j = Math.max(0, Math.min(2, i + (e.detail > 1.2 ? 1 : e.detail < 0.83 ? -1 : 0))); if (j !== i) { dayW = steps[j]; draw(); } }); sc.append(g); wrap.append(table, sc); body.append(wrap);
    }
    /* ----- timeline: what happened and what is coming, by date ----- */
    var KINDS = ['Milestone', 'Event', 'Appointment', 'Meeting', 'Completed'];
    function entries(list) {
      var out = [];
      E.forEach(function (t) { var d = num(t.due || t.start); if (d != null && (listName == null || t.list === listName) && (!query || (t.title + ' ' + t.notes + ' ' + t.who).toLowerCase().indexOf(query) >= 0)) out.push({ t: t, d: d, kind: t.type.charAt(0).toUpperCase() + t.type.slice(1).toLowerCase() }); });
      list.forEach(function (t) {
        var d = D.get(t.id), when = num(t.due) != null ? num(t.due) : d && d.has ? d.f : null;
        if (isMilestone(t)) { if (when != null) out.push({ t: t, d: when, kind: 'Milestone' }); }
        else if (yes(t.done)) { var f = num(t.finished) != null ? num(t.finished) : when; if (f != null) out.push({ t: t, d: f, kind: 'Completed' }); }
      });
      return out.filter(function (x) { return !hide.has(x.kind); }).sort(function (a, b) { return a.d - b.d || String(a.t.time || '').localeCompare(String(b.t.time || '')) || a.t.n - b.t.n; });
    }
    function drawTimeline(list) {
      var all = entries(list), now = today(), wrap = el('div', 'lg-tk-tl');
      var key = all.filter(function (x) { return x.kind !== 'Completed'; });
      if (key.length) {
        var lo = Math.min(now, key[0].d), hi = Math.max(now, key[key.length - 1].d), span = hi - lo || 1, strip = el('div', 'lg-tk-strip'), lanes = [];
        var at = function (d) { return 4 + 92 * (d - lo) / span; };
        var mark = el('i', 'lg-tk-now'); mark.style.left = at(now) + '%'; mark.title = 'Today'; strip.append(mark);
        key.forEach(function (x) {
          var p = at(x.d), lane = 0; while (lanes[lane] != null && p - lanes[lane] < 16) lane++; lanes[lane] = p;
          var b = btn(x.t.title + ', ' + nice(iso(x.d)), null, function () { open = x.t.id; draw(); }, 'lg-tk-key is-' + x.kind.toLowerCase());
          b.append(el('i'), el('span', null, x.t.title), el('small', null, nice(iso(x.d)))); b.style.left = p + '%'; b.style.top = 14 + lane * 40 + 'px'; if (p > 80) b.classList.add('is-end'); strip.append(b);
        });
        strip.style.height = 14 + lanes.length * 40 + 8 + 'px'; wrap.append(strip);
      }
      if (!readOnly && keys.type && keys.due) {
        var form = el('form', 'lg-tk-log'), date = el('input', 'lg-tk-in'), what = el('input', 'lg-tk-in'), kind = 'Event';
        date.type = 'date'; date.value = iso(now); date.required = true; date.setAttribute('aria-label', 'Date of the entry'); what.placeholder = 'What happened, or what is coming?'; what.maxLength = 200; what.setAttribute('aria-label', 'New timeline entry');
        var add = el('button', 'lg-mm-btn', 'Add'); add.type = 'submit';
        var time = el('input', 'lg-tk-in'); time.type = 'time'; time.setAttribute('aria-label', 'Time, if any'); time.hidden = !keys.time;
        form.append(date, time, what, pick('Entry type', [['Event', 'Event'], ['Appointment', 'Appointment'], ['Meeting', 'Meeting'], ['Milestone', 'Milestone']], kind, function (v) { kind = v; }), add);
        form.addEventListener('submit', function (e) { e.preventDefault(); var title = what.value.trim(); if (!title || !date.value) return; what.value = ''; var v = { title: title, type: kind, due: date.value, start: date.value, list: listName || '', who: opts.me || '' }; if (kind === 'Milestone') v.days = '0'; v.time = time.value; create(v); var again = box.querySelector('[aria-label="New timeline entry"]'); if (again) again.focus(); });
        wrap.append(form);
      }
      var ol = el('ol', 'lg-tk-days'), month = '', passed = false;
      function todayLine() { passed = true; var li = el('li', 'lg-tk-today', 'Today \u00b7 ' + nice(iso(now))); ol.append(li); }
      all.forEach(function (x) {
        if (!passed && x.d > now) todayLine();
        var m = new Date(x.d * 864e5).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
        if (m !== month) { month = m; ol.append(el('li', 'lg-tk-month', m)); }
        var li = el('li', 'lg-tk-entry is-' + x.kind.toLowerCase() + (x.d > now ? ' is-ahead' : '')), b = btn('Open: ' + x.t.title, null, function () { open = x.t.id; draw(); }, 'lg-tk-open');
        var bits = [x.kind === 'Milestone' && yes(x.t.done) ? 'Milestone reached' : x.kind, x.t.list, x.t.who].filter(Boolean).join(' \u00b7 ');
        b.append(el('span', 'lg-tk-name', x.t.title), el('small', null, bits + (x.t.notes ? ' \u2014 ' + x.t.notes : '')));
        li.append(el('time', null, nice(iso(x.d)) + (x.t.time ? ' ' + x.t.time : '')), el('i'), b); ol.append(li);
      });
      if (!passed && all.length) todayLine();
      if (!all.length) ol.append(el('li', 'lg-tk-empty', 'Nothing on the timeline yet.'));
      wrap.append(ol); body.append(wrap);
    }
    function drawDetail() {
      var t = open && find(open); detail.hidden = !t; if (!t) return;
      var d = D.get(t.id), linked = links(t.after).length > 0; detail.textContent = '';
      var head = el('div', 'lg-tk-dh'); head.append(el('h4', null, (isEvent(t) ? t.type : 'Task ' + t.n)), btn('Close details', '\u2715', function () { open = null; draw(); })); detail.append(head);
      function field(label, k, type, choices) {
        if (!keys[k]) return;
        var w = el('label', 'lg-tk-field'), i;
        w.append(el('span', null, label));
        if (choices) i = pick(label, [['', 'None']].concat(choices.map(function (c) { return [c, c]; })), t[k], function (v) { var o = {}; o[k] = v; patch(t.id, o); });
        else {
          i = el(type === 'area' ? 'textarea' : 'input', 'lg-tk-in'); if (type !== 'area') i.type = type === 'check' ? 'checkbox' : type; if (type === 'check') i.checked = yes(t[k]); else i.value = t[k];
          i.setAttribute('aria-label', label);
          i.addEventListener('change', function () { var o = {}; o[k] = type === 'check' ? String(i.checked) : i.value; if (k === 'due' && num(t.start) != null && num(i.value) != null) o.days = String(cal.count(num(t.start), num(i.value))); if (k === 'start' && num(i.value) != null && t.days !== '') o.due = iso(cal.add(num(i.value), Math.max(0, Number(t.days) - 1))); patch(t.id, o); });
        }
        i.disabled = readOnly || ((linked || d.summary) && (k === 'start' || k === 'due')) || (d.summary && k === 'days');
        w.append(i); detail.append(w);
      }
      if (isEvent(t)) { field('Title', 'title', 'text'); field('Type', 'type', null, ['Event', 'Appointment', 'Meeting', 'Milestone', 'Task']); field('Date', 'due', 'date'); field('Time', 'time', 'time'); field('Notes', 'notes', 'area'); field('List', 'list', 'text'); field('Who', 'who', 'text'); if (!readOnly) detail.append(btn('Delete entry', 'Delete entry', function () { remove(t.id); })); return; }
      field('Title', 'title', 'text'); field('Type', 'type', null, ['Task', 'Event', 'Appointment', 'Meeting', 'Milestone']); field('Notes', 'notes', 'area'); field('List', 'list', 'text'); field('Section', 'section', 'text'); field('Assigned', 'who', 'text');
      field('Start', 'start', 'date'); field('Due', 'due', 'date'); field('Working days', 'days', 'number'); field('Priority', 'priority', null, ['High', 'Medium', 'Low']); field('Flagged', 'flag', 'check');
      field('Tags', 'tags', 'text'); field('Progress %', 'progress', 'number'); field('Repeat', 'repeat', null, ['Daily', 'Weekly', 'Monthly', 'Yearly']);
      if (d.slack != null) detail.append(el('p', 'lg-tk-empty', d.critical ? 'On the critical path.' : d.slack + ' working days of slack.'));
      if (keys.after) {
        detail.append(el('h4', null, 'Depends on'));
        links(t.after).forEach(function (l, i) {
          var p = find(l.id); if (!p) return;
          var line = el('div', 'lg-tk-dep'), set = function (o) { var a = links(t.after); Object.assign(a[i], o); patch(t.id, { after: writeLinks(a) }); };
          var lag = el('input', 'lg-tk-in'); lag.type = 'number'; lag.value = l.lag; lag.setAttribute('aria-label', 'Lag days'); lag.disabled = readOnly; lag.addEventListener('change', function () { set({ lag: Number(lag.value) || 0 }); });
          line.append(el('span', null, p.n + '. ' + p.title), pick('Link type', [['FS', 'Finish to start'], ['SS', 'Start to start'], ['FF', 'Finish to finish'], ['SF', 'Start to finish']], l.type, function (v) { set({ type: v }); }), lag);
          if (!readOnly) line.append(btn('Remove link to ' + p.title, '\u2715', function () { var a = links(t.after); a.splice(i, 1); patch(t.id, { after: writeLinks(a) }); }));
          detail.append(line);
        });
        var free = T.filter(function (x) { return x.id !== t.id && !links(t.after).some(function (l) { return l.id === x.id; }) && !reaches(x.id, t.id, new Set()); });
        if (!readOnly && free.length) detail.append(pick('Add a predecessor', [['', 'Add a predecessor\u2026']].concat(free.map(function (x) { return [x.id, x.n + '. ' + x.title]; })), '', function (v) { if (v) patch(t.id, { after: writeLinks(links(t.after).concat({ id: v, type: 'FS', lag: 0 })) }); }));
      }
      if (keys.parent) {
        detail.append(el('h4', null, 'Subtasks'));
        T.filter(function (x) { return x.parent === t.id; }).forEach(function (x) { var l = el('div', 'lg-tk-dep'); l.append(tick(x), btn('Open: ' + x.title, x.title, function () { open = x.id; draw(); }, 'lg-tk-open')); detail.append(l); });
        if (!readOnly) { var i = el('input', 'lg-tk-in'); i.placeholder = 'Add a subtask'; i.setAttribute('aria-label', 'Add a subtask'); i.addEventListener('keydown', function (e) { if (e.key === 'Enter' && i.value.trim()) create({ title: i.value.trim(), parent: t.id, list: t.list, section: t.section }); }); detail.append(i); }
      }
      if (!readOnly) detail.append(btn('Delete task', 'Delete task', function () { remove(t.id); }));
    }
    function drawSide() {
      side.textContent = '';
      var smartBox = el('div', 'lg-tk-smart');
      SMART.forEach(function (s) { var b = btn(s[1], null, function () { smart = s[0]; listName = null; draw(); }, 'lg-tk-pick'); b.append(el('span', null, s[1]), el('b', null, T.filter(function (t) { return s[2](t) && (s[0] === 'done' || !yes(t.done)); }).length)); b.setAttribute('aria-pressed', String(listName == null && smart === s[0])); smartBox.append(b); });
      side.append(smartBox, el('h4', null, 'My lists'));
      Array.from(new Set(T.map(function (t) { return t.list; }).concat(listName != null ? [listName] : []).filter(Boolean))).forEach(function (n) { var b = btn('List ' + n, null, function () { listName = n; draw(); }, 'lg-tk-pick'); b.append(el('span', null, n), el('b', null, T.filter(function (t) { return t.list === n && !yes(t.done); }).length)); b.setAttribute('aria-pressed', String(listName === n)); side.append(b); });
      if (!readOnly && keys.list) { var i = el('input', 'lg-tk-in'); i.placeholder = 'New list'; i.setAttribute('aria-label', 'New list'); i.addEventListener('keydown', function (e) { if (e.key === 'Enter' && i.value.trim()) { listName = i.value.trim(); draw(); } }); side.append(i); }
      var all = Array.from(new Set([].concat.apply([], T.map(tags))));
      if (all.length) { side.append(el('h4', null, 'Tags')); var tg = el('div', 'lg-tk-tags'); all.forEach(function (g) { var b = btn('Tag ' + g, '#' + g, function () { tag = tag === g ? '' : g; draw(); }); b.setAttribute('aria-pressed', String(tag === g)); tg.append(b); }); side.append(tg); }
    }
    function drawBar() {
      bar.textContent = '';
      var tabs = el('div', 'lg-tk-tabs'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'View');
      (opts.views || ['list', 'board', 'gantt', 'timeline']).forEach(function (v) { var b = btn(v.charAt(0).toUpperCase() + v.slice(1) + ' view', v.charAt(0).toUpperCase() + v.slice(1), function () { view = v; draw(); }); b.setAttribute('aria-pressed', String(view === v)); tabs.append(b); });
      bar.append(el('h3', null, listName != null ? listName : SMART.filter(function (s) { return s[0] === smart; })[0][1]), tabs);
      if (view === 'timeline') { var chips = el('div', 'lg-tk-tabs'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Show'); KINDS.forEach(function (k) { var b = btn('Show ' + k, k, function () { if (hide.has(k)) hide.delete(k); else hide.add(k); draw(); }); b.setAttribute('aria-pressed', String(!hide.has(k))); chips.append(b); }); bar.append(chips); }
      else if (view !== 'gantt') bar.append(pick('Group by', GROUPS, groupBy, function (v) { groupBy = v; draw(); }));
      else {
        var cr = btn('Critical path', 'Critical path', function () { critical = !critical; draw(); }); cr.setAttribute('aria-pressed', String(critical)); bar.append(cr);
        bar.append(pick('Zoom', [['26', 'Days'], ['12', 'Weeks'], ['5', 'Months']], String(dayW), function (v) { dayW = Number(v); draw(); }));
        if (!readOnly && keys.base0) bar.append(btn('Set baseline', 'Set baseline', function () { edit(function (t) { t.rows.forEach(function (r) { var d = D.get(r.id); if (d && d.has) write(r, { base0: iso(d.s), base1: iso(d.f) }); }); }); }));
      }
      search.value = query; bar.append(search);
    }
    search.addEventListener('input', function () { query = search.value.trim().toLowerCase(); draw(); });
    function draw() {
      if (!engine) return; /* the sheet reports its first table while it is being made */
      var a = box.contains(document.activeElement) ? document.activeElement : null, label = a && a.getAttribute('aria-label'), caret = a === search ? search.selectionStart : null;
      var sc = body.querySelector('.lg-tk-gscroll, .lg-tk-board'), left = sc ? sc.scrollLeft : 0, typed = a && a.classList.contains('lg-tk-add') ? a.value : '';
      read(); drawSide(); drawBar(); body.textContent = '';
      var list = T.filter(matches);
      if (view !== 'gantt' && view !== 'timeline' && listName == null && smart !== 'done' && smart !== 'all') list = list.filter(function (t) { return !yes(t.done); });
      (view === 'board' ? drawBoard : view === 'gantt' ? drawGantt : view === 'timeline' ? drawTimeline : drawList)(list);
      drawDetail();
      var s2 = body.querySelector('.lg-tk-gscroll, .lg-tk-board'); if (s2) s2.scrollLeft = left;
      var said = engineHost.querySelector('.lg-mm-status').textContent; status.textContent = /^Could not|^Showing/.test(said) ? said : '';
      if (label) { var again = box.querySelector('[aria-label="' + CSS.escape(label) + '"]'); if (again) { again.focus({ preventScroll: true }); if (typed) again.value = typed; if (caret != null) again.setSelectionRange(caret, caret); } }
    }
    new MutationObserver(function () { var s = engineHost.querySelector('.lg-mm-status').textContent; status.textContent = /^Could not|^Showing/.test(s) ? s : ''; }).observe(engineHost.querySelector('.lg-mm-status'), { childList: true });
    draw(); engine.ready.then(draw);
    return (host.__lgTasks = { el: box, ready: engine.ready, table: engine.table, saved: engine.saved, setView: function (v) { view = v; draw(); }, refresh: draw, dates: function () { read(); var o = {}; T.forEach(function (t) { var d = D.get(t.id); o[t.title] = [iso(d.s), iso(d.f), d.critical]; }); return o; } });
  };
})();

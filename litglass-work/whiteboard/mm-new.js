  LG.mindMap = function (host, opts) {
    if (host.__lgMindMap) return host.__lgMindMap;
    opts = opts || {};
    var data, map = new Map(), kids = new Map(), sel = null, editing = null, undo = [], redo = [], els = new Map(), box = { x0: 0, x1: 0, y0: 0, y1: 0 }, readOnly = !!opts.readOnly, epoch = 0;

    var rootEl = el('div', 'lg-mm'); rootEl.setAttribute('data-lit', 'card'); rootEl.setAttribute('data-lit-frost', '16');
    var bar = el('div', 'lg-mm-bar'), title = el('h3', 'lg-mm-title'), status = el('span', 'lg-mm-status');
    status.setAttribute('role', 'status');
    var cv = el('div', 'lg-mm-cv'), tree = el('div', 'lg-mm-tree'), lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    lines.setAttribute('class', 'lg-mm-lines'); lines.setAttribute('aria-hidden', 'true');
    var layer = el('div', 'lg-mm-layer'); tree.setAttribute('role', 'tree'); tree.append(layer); cv.append(lines, tree);
    var panel = el('div', 'lg-mm-panel'); panel.hidden = true;
    var help = el('p', 'lg-mm-help', window.matchMedia('(pointer: coarse)').matches ? 'Tap a topic for its actions. \u2039 \u203A walk the branches. Drag to move, pinch to zoom, double-tap the background to come back.' : 'Just type to rename. Tab: child. Enter: next topic. Space: fold. Drag onto a topic to nest it, or above or below to reorder. Paste an indented list to add a whole branch.');
    var file = el('input'); file.type = 'file'; file.accept = '.csv,.json,text/csv,application/json'; file.hidden = true;

    var cmd = LG.commandBar('Mind map');
    var bChild = cmd.button('Add child (Tab)', 'plus', function () { add(sel, false); }, 'Topic'), bSib = cmd.button('Add sibling (Enter)', 'row', function () { add(sel, true); }, 'Sibling');
    var bUndo = cmd.button('Undo', 'undo', function () { step(undo, redo); }), bRedo = cmd.button('Redo', 'redo', function () { step(redo, undo); });
    var bImport = cmd.button('Import CSV or JSON', 'open', function () { file.value = ''; file.click(); }, 'Import'), bExport = cmd.button('Export or get a template', 'download', exportPanel, 'Export');
    cmd.group([bChild, bSib]); cmd.group([bUndo, bRedo]); cmd.group([bImport, bExport]).classList.add('is-end');
    bar.append(title, cmd.el);
    /* buttons that follow the selected topic: plus to branch, and a small bar for colour, rename and delete */
    var plusChild = button('Add a child topic', '+', function () { add(sel, false); }), plusSib = button('Add a topic below', '+', function () { add(sel, true); }), mini = el('div', 'lg-mm-mini');
    plusChild.className = 'lg-mm-plus'; plusSib.className = 'lg-mm-plus'; plusChild.tabIndex = plusSib.tabIndex = -1;
    var swatches = ['1', '2', '3', '4', '5', '6', '7', '8'].map(function (c) { var b = button('Branch colour ' + c, '', function () { var id = sel; change('Colour changed', function () { map.get(id).colour = c; }); focus(id); }); b.className = 'lg-mm-sw'; b.style.background = 'var(--lg-s' + c + ', #2563eb)'; mini.append(b); return b; });
    var bEdit = button('Rename (F2)', 'Rename', function () { startEdit(sel); }), bDel = button('Delete topic and its children', '\u2715', function () { remove(sel); });
    mini.append(bEdit, bDel); cv.append(plusChild, plusSib, mini);
    [plusChild, plusSib, mini].forEach(function (x) { x.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); }); x.addEventListener('dblclick', function (e) { e.stopPropagation(); }); });
    function chrome() {
      var e = els.get(sel), n = map.get(sel), on = !!(e && n) && !readOnly && editing == null;
      plusChild.hidden = plusSib.hidden = mini.hidden = !on;
      if (!on) return;
      var left = e.classList.contains('is-left'), x = e.offsetLeft, y = e.offsetTop, w = e.offsetWidth, h = e.offsetHeight;
      var has = !!(n.parent && children(n.id).length); plusChild.style.left = (left ? x - (has ? 18 : 30) : x + w + (has ? -4 : 8)) + 'px'; plusChild.style.top = y + h / 2 + (has ? 13 : -11) + 'px';
      plusSib.hidden = !n.parent; plusSib.style.left = x + w / 2 - 11 + 'px'; plusSib.style.top = y + h + 4 + 'px';
      bDel.hidden = !n.parent; swatches.forEach(function (b) { b.hidden = !n.parent; });
      var mw = mini.offsetWidth; mini.style.left = Math.max(4, Math.min(cv.clientWidth - mw - 4, x + w / 2 - mw / 2)) + 'px'; mini.style.top = (y > 44 ? y - 40 : y + h + 32) + 'px';
    }
    var zoomBox = el('div', 'lg-mm-zoom');
    zoomBox.append(button('Zoom in', '+', function () { view.zoom(1.2); }), button('Zoom out', '\u2212', function () { view.zoom(1 / 1.2); }), button('Fit to view', '\u26F6', fit));
    cv.append(zoomBox);
    rootEl.append(bar, cv, panel, help, status, file);
    host.textContent = ''; host.append(rootEl);

    var view = LG.canvasView(cv, { min: 0.6, max: 1.8, ignore: '.lg-mm-node, .lg-mm-zoom, .lg-mm-mini, .lg-mm-plus', paint: paint });

    /* ----- model ----- */
    function index() {
      map = new Map(data.nodes.map(function (n) { return [n.id, n]; })); kids = new Map();
      data.nodes.forEach(function (n) { if (!kids.has(n.parent)) kids.set(n.parent, []); kids.get(n.parent).push(n); });
      kids.forEach(function (a) { a.sort(function (p, q) { return p.order - q.order; }); });
    }
    function children(id) { return kids.get(id) || []; }
    function top() { return children('')[0]; }
    function descendants(id) { var out = []; children(id).forEach(function (c) { out.push(c); out.push.apply(out, descendants(c.id)); }); return out; }
    function sideOf(n) { var c = n; while (c.parent && map.get(c.parent).parent) c = map.get(c.parent); return c.x < 0 ? -1 : 1; }
    function renumber(parent) { children(parent).forEach(function (n, i) { n.order = i; }); }
    function diff(a, b) {
      var old = new Map(a.map(function (n) { return [n.id, n]; })), ids = new Set(b.map(function (n) { return n.id; }));
      return { upserts: b.filter(function (n) { var o = old.get(n.id); return !o || FIELDS.some(function (f) { return f !== 'x' && f !== 'y' && f !== 'diagram' && o[f] !== n[f]; }) || (o.x < 0) !== (n.x < 0); }).map(copy), deletes: a.filter(function (n) { return !ids.has(n.id); }).map(function (n) { return n.id; }) };
    }
    /* Every edit goes through here: history, redraw, then the app's save. A failed save is rolled back. */
    function commit(before, what) {
      index(); render();
      var changes = diff(before, data.nodes);
      if (!changes.upserts.length && !changes.deletes.length) return;
      if (opts.onChange) opts.onChange(copy(data), changes);
      if (!opts.save) { say(what); return; }
      var mine = epoch;
      say('Saving\u2026');
      Promise.resolve().then(function () { return opts.save(changes, copy(data)); }).then(function () { if (mine === epoch) say(what); }, function () {
        if (mine !== epoch) return;
        epoch++; data.nodes = before; undo.length = 0; redo.length = 0; index(); if (!map.has(sel)) sel = top().id; render(); say('Could not save. The change was undone.');
      });
    }
    function change(what, fn) { if (readOnly) return; var before = copy(data.nodes); undo.push(before); if (undo.length > 50) undo.shift(); redo.length = 0; fn(); commit(before, what); }
    function step(from, to) {
      if (!from.length || readOnly) return;
      var before = copy(data.nodes); to.push(before); data.nodes = from.pop(); index(); if (!map.has(sel)) sel = top().id; commit(before, from === undo ? 'Undone' : 'Redone');
    }
    function lighterSide() { var c = [0, 0]; children(top().id).forEach(function (n) { c[n.x < 0 ? 0 : 1] += 1 + descendants(n.id).length; }); return c[1] <= c[0] ? 1 : -1; }
    function add(id, sibling) {
      if (readOnly || !map.has(id) || data.nodes.length >= MAX_NODES) return;
      var at = map.get(id); if (!at.parent) sibling = false;
      var parent = sibling ? at.parent : at.id, nid = newId();
      var n = { id: nid, parent: parent, label: 'New topic', type: '', shape: '', colour: '', notes: '', x: 0, y: 0, collapsed: false, order: sibling ? at.order + 0.5 : children(parent).length, record: '' };
      n.x = parent === top().id ? (sibling ? (at.x < 0 ? -1 : 1) : lighterSide()) : 0;
      change('Topic added', function () { map.get(parent).collapsed = false; data.nodes.push(n); index(); renumber(parent); });
      sel = nid; startEdit(nid, true);
    }
    function remove(id) {
      var n = map.get(id); if (!n || !n.parent || readOnly) return;
      var gone = new Set([id].concat(descendants(id).map(function (d) { return d.id; })));
      var sibs = children(n.parent), i = sibs.indexOf(n), next = sibs[i + 1] || sibs[i - 1];
      sel = next ? next.id : n.parent;
      change(gone.size > 1 ? gone.size + ' topics deleted. Undo brings them back.' : 'Topic deleted', function () { data.nodes = data.nodes.filter(function (x) { return !gone.has(x.id); }); index(); renumber(n.parent); });
      focus(sel);
    }
    function move(id, parent, side, order) {
      var n = map.get(id), p = map.get(parent);
      if (!n || !p || !n.parent || id === parent || descendants(id).some(function (d) { return d.id === parent; })) return false;
      if (order === undefined && n.parent === parent && (parent !== top().id || !side || (n.x < 0 ? -1 : 1) === side)) return false;
      change('Topic moved', function () { var was = n.parent; n.parent = parent; n.order = order === undefined ? 1e9 : order; if (parent === top().id) n.x = side || lighterSide(); p.collapsed = false; index(); renumber(was); renumber(parent); });
      return true;
    }
    function fold(id) { var n = map.get(id); if (!n || !n.parent || !children(id).length) return; if (readOnly) { n.collapsed = !n.collapsed; render(); return; } change(n.collapsed ? 'Branch folded' : 'Branch opened', function () { n.collapsed = !n.collapsed; }); focus(id); }

    /* ----- drawing ----- */
    function nodeEl(n) {
      var e = els.get(n.id);
      if (!e) {
        e = el('div', 'lg-mm-node'); e.setAttribute('role', 'treeitem'); e.dataset.id = n.id;
        e.append(el('span', 'lg-mm-label'));
        var f = el('button', 'lg-mm-fold'); f.type = 'button'; f.tabIndex = -1; f.addEventListener('click', function (ev) { ev.stopPropagation(); fold(e.dataset.id); }); e.append(f);
        e.addEventListener('pointerdown', down);
        e.addEventListener('dblclick', function (ev) { if (!ev.target.closest('button, input')) startEdit(e.dataset.id); });
        e.addEventListener('focus', function () { select(e.dataset.id); });
        els.set(n.id, e); layer.append(e);
      }
      return e;
    }
    function visible() { var out = []; (function walk(n, depth, parent, branch) { out.push({ n: n, depth: depth, parent: parent, branch: branch, colour: n.colour || (parent && parent.colour) || (depth ? String(1 + (branch % 8)) : '') }); var item = out[out.length - 1]; if (!n.collapsed || !depth) children(n.id).forEach(function (c, i) { walk(c, depth + 1, item, depth ? branch : i); }); })(top(), 0, null, 0); return out; }
    var shown = [];
    function render() {
      title.textContent = data.diagram.title;
      shown = visible();
      var keep = new Set();
      shown.forEach(function (it) {
        var n = it.n, e = nodeEl(n), count = children(n.id).length; keep.add(n.id); it.el = e;
        e.classList.toggle('is-root', !it.depth);
        if (editing !== n.id) e.querySelector('.lg-mm-label').textContent = n.label;
        var c = it.colour || '1';
        e.classList.toggle('is-main', it.depth === 1); e.classList.toggle('is-leaf', it.depth > 1);
        e.style.setProperty('--c', c[0] === '#' ? c : 'var(--lg-s' + c + ', #2563eb)');
        e.setAttribute('aria-level', it.depth + 1);
        if (count && it.depth) e.setAttribute('aria-expanded', String(!n.collapsed)); else e.removeAttribute('aria-expanded');
        var f = e.querySelector('.lg-mm-fold'); f.hidden = !count || !it.depth; f.textContent = n.collapsed ? String(descendants(n.id).length) : '\u2212'; f.setAttribute('aria-label', (n.collapsed ? 'Open ' : 'Fold ') + n.label);
      });
      els.forEach(function (e, id) { if (!keep.has(id)) { e.remove(); els.delete(id); } });
      /* keyboard order follows the tree */
      shown.forEach(function (it, i) { if (layer.children[i] !== it.el && editing == null) layer.insertBefore(it.el, layer.children[i] || null); });
      select(map.has(sel) && keep.has(sel) ? sel : top().id);
      layout();
    }
    /* Zoom changes type size and spacing, never a CSS scale, so text stays sharp. */
    function layout() {
      var k = view.view.k, gx = 52 * k, gy = 10 * k;
      rootEl.style.setProperty('--k', k);
      shown.forEach(function (it) { it.w = it.el.offsetWidth; it.h = it.el.offsetHeight; it.kids = []; });
      shown.forEach(function (it) { if (it.parent) it.parent.kids.push(it); });
      function size(it) { var s = 0; it.kids.forEach(function (c, i) { s += size(c) + (i ? gy : 0); }); it.sum = s; return (it.size = Math.max(it.h, s)); }
      var r = shown[0]; r.cx = 0; r.cy = 0;
      function place(list, dir) {
        var total = 0; list.forEach(function (c, i) { total += size(c) + (i ? gy : 0); });
        (function down(items, parent, sum) {
          var y = parent.cy - sum / 2;
          items.forEach(function (c) { c.dir = dir; c.cx = parent.cx + dir * (parent.w / 2 + gx + c.w / 2); c.cy = y + c.size / 2; y += c.size + gy; down(c.kids, c, c.sum); });
        })(list, r, total);
      }
      var right = [], left = [], need = [];
      r.kids.forEach(function (c) { if (c.n.x < 0) left.push(c); else if (c.n.x > 0) right.push(c); else need.push(c); });
      need.forEach(function (c) { (right.length <= left.length ? right : left).push(c); });
      place(right, 1); place(left, -1);
      box = { x0: 0, x1: 0, y0: 0, y1: 0 };
      shown.forEach(function (it) { it.n.x = Math.round(it.cx / k) || (it.depth ? it.dir : 0); it.n.y = Math.round(it.cy / k); box.x0 = Math.min(box.x0, it.cx - it.w / 2); box.x1 = Math.max(box.x1, it.cx + it.w / 2); box.y0 = Math.min(box.y0, it.cy - it.h / 2); box.y1 = Math.max(box.y1, it.cy + it.h / 2); });
      position();
    }
    function position() {
      var v = view.view, W = cv.clientWidth / 2 + v.x, H = cv.clientHeight / 2 + v.y;
      while (lines.firstChild) lines.firstChild.remove();
      shown.forEach(function (it) {
        it.el.style.left = Math.round(W + it.cx - it.w / 2) + 'px'; it.el.style.top = Math.round(H + it.cy - it.h / 2) + 'px';
        it.el.classList.toggle('is-left', it.dir < 0);
        if (!it.parent) return;
        var p = it.parent, x1 = W + p.cx + it.dir * p.w / 2, y1 = H + p.cy, x2 = W + it.cx - it.dir * it.w / 2, y2 = H + it.cy, m = (x1 + x2) / 2;
        var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M' + x1 + ' ' + y1 + 'C' + m + ' ' + y1 + ' ' + m + ' ' + y2 + ' ' + x2 + ' ' + y2);
        path.style.stroke = it.el.style.getPropertyValue('--c'); path.style.strokeWidth = it.depth === 1 ? '3' : '1.75'; lines.append(path);
      });
      chrome();
    }
    var lastK = 1;
    function paint(v) { if (!data || !shown.length) return; if (v.k !== lastK) { lastK = v.k; layout(); } else position(); }
    function fit(how) {
      if (!cv.clientWidth) return;
      view.set({ k: 1, x: 0, y: 0 });
      var w = box.x1 - box.x0 + 32, h = box.y1 - box.y0 + 32, k = Math.max(how === 'read' && cv.clientWidth < 640 ? 0.85 : 0, Math.min(1, cv.clientWidth / w, cv.clientHeight / h));
      view.set({ k: k });
      /* too big even at the smallest zoom: keep the central topic in view */
      var wide = box.x1 - box.x0 > cv.clientWidth, tall = box.y1 - box.y0 > cv.clientHeight;
      view.set({ x: wide ? 0 : -(box.x0 + box.x1) / 2, y: tall ? 0 : -(box.y0 + box.y1) / 2 });
    }
    function reveal(id) {
      var it = shown.filter(function (s) { return s.n.id === id; })[0]; if (!it) return;
      var v = view.view, hw = cv.clientWidth / 2, hh = cv.clientHeight / 2, x = it.cx + v.x, y = it.cy + v.y, mx = Math.max(0, hw - it.w / 2 - 8), my = Math.max(0, hh - it.h / 2 - 8);
      var nx = Math.max(-mx, Math.min(mx, x)), ny = Math.max(-my, Math.min(my, y));
      if (nx !== x || ny !== y) view.set({ x: v.x + nx - x, y: v.y + ny - y });
    }

    /* ----- selection, keys, editing ----- */
    function select(id) {
      sel = id;
      els.forEach(function (e, k) { var on = k === id; e.classList.toggle('is-sel', on); e.tabIndex = on ? 0 : -1; e.setAttribute('aria-selected', String(on)); });
      var n = map.get(id);
      bChild.disabled = readOnly || !n; bSib.disabled = bDel.disabled = readOnly || !n || !n.parent; bEdit.disabled = readOnly || !n; bImport.disabled = readOnly; bUndo.disabled = !undo.length; bRedo.disabled = !redo.length; chrome();
    }
    function focus(id) { var e = els.get(id); if (!e) return; select(id); e.focus({ preventScroll: true }); reveal(id); }
    function startEdit(id, fresh, typed) {
      var n = map.get(id), e = els.get(id); if (!n || !e || readOnly || editing != null) return;
      editing = id; select(id);
      var label = e.querySelector('.lg-mm-label'), inp = el('input', 'lg-mm-input'); inp.value = typed || (fresh ? '' : n.label); inp.placeholder = n.label; inp.maxLength = LIMIT.label; inp.setAttribute('aria-label', 'Topic name');
      inp.size = Math.max(8, Math.min(28, inp.value.length + 2));
      label.textContent = ''; label.append(inp); layout(); reveal(id); chrome(); inp.focus({ preventScroll: true }); if (!typed) inp.select();
      var done = false;
      function end(keep, then) {
        if (done) return; done = true; editing = null;
        if (map.get(id) !== n) return; /* the topic was removed or replaced while being named */
        var v = inp.value.trim(); label.textContent = n.label;
        /* a new topic left empty is taken away again */
        if (fresh && (!v || !keep) && undo.length) { var here = copy(data.nodes), back = n.parent; data.nodes = undo.pop(); sel = back; commit(here, 'Nothing added'); if (then) focus(back); return; }
        if (keep && v && v !== n.label) {
          /* a topic just added and named is one undo step, not two */
          if (fresh) { var before = copy(data.nodes); n.label = v; commit(before, 'Topic added'); } else change('Renamed', function () { map.get(id).label = v; });
        } else render();
        if (then) then();
      }
      inp.addEventListener('keydown', function (ev) {
        ev.stopPropagation(); if (ev.isComposing) return;
        if (ev.key === 'Enter') { ev.preventDefault(); var more = fresh && !!inp.value.trim(); end(true, function () { if (more) add(id, true); else focus(id); }); }
        else if (ev.key === 'Escape') { ev.preventDefault(); end(false, function () { focus(id); }); }
        else if (ev.key === 'Tab') { ev.preventDefault(); end(true, function () { add(id, false); }); }
      });
      inp.addEventListener('input', function () { inp.size = Math.max(8, Math.min(28, inp.value.length + 2)); layout(); });
      inp.addEventListener('blur', function () { end(true); });
      inp.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    }
    function neighbour(id, key) {
      var n = map.get(id); if (!n) return null;
      if (key === 'ArrowUp' || key === 'ArrowDown') {
        var me = shown.filter(function (s) { return s.n.id === id; })[0], dir = key === 'ArrowUp' ? -1 : 1;
        var c = shown.filter(function (s) { return s.depth === me.depth && s.dir === me.dir && (s.cy - me.cy) * dir > 0; }).sort(function (a, b) { return (a.cy - b.cy) * dir; })[0];
        return c && c.n.id;
      }
      var d = key === 'ArrowLeft' ? -1 : 1;
      if (!n.parent) { var f = children(n.id).filter(function (c) { return (c.x < 0 ? -1 : 1) === d; })[0]; return f && f.id; }
      if (d !== sideOf(n)) return n.parent;
      return !n.collapsed && children(n.id)[0] && children(n.id)[0].id;
    }
    tree.addEventListener('keydown', function (e) {
      if (editing != null || !e.target.classList.contains('lg-mm-node')) return;
      var id = e.target.dataset.id, k = e.key, used = true;
      if ((e.ctrlKey || e.metaKey) && /^z$/i.test(k)) { if (e.shiftKey) step(redo, undo); else step(undo, redo); focus(sel); }
      else if ((e.ctrlKey || e.metaKey) && /^y$/i.test(k)) { step(redo, undo); focus(sel); }
      else if (e.ctrlKey || e.metaKey || e.altKey) return;
      else if (k.length === 1 && k !== ' ' && !readOnly) startEdit(id, false, k);
      else if (k === 'Tab' && !e.shiftKey && !readOnly) add(id, false);
      else if (k === 'Enter' && !readOnly) add(id, true);
      else if (k === 'F2') startEdit(id);
      else if (k === ' ') fold(id);
      else if (k === 'Delete' || k === 'Backspace') remove(id);
      else if (/^Arrow/.test(k)) { var to = neighbour(id, k); if (to) focus(to); }
      else used = false; /* Shift+Tab and Escape leave the map */
      if (used) e.preventDefault();
    });

    /* ----- drag to a new parent ----- */
    function down(e) {
      if (e.button || editing != null || e.target.closest('button, input')) return;
      var node = e.currentTarget, id = node.dataset.id; focus(id);
      if (readOnly || !map.get(id).parent) return;
      var sx = e.clientX, sy = e.clientY, moved = false, over = null, where = 'child', ox = node.offsetLeft, oy = node.offsetTop;
      node.setPointerCapture(e.pointerId);
      var banned = new Set([id].concat(descendants(id).map(function (d) { return d.id; })));
      function mv(m) {
        var dx = m.clientX - sx, dy = m.clientY - sy;
        if (!moved && Math.hypot(dx, dy) < 6) return;
        moved = true; node.classList.add('is-drag'); plusChild.hidden = plusSib.hidden = mini.hidden = true; node.style.left = ox + dx + 'px'; node.style.top = oy + dy + 'px';
        if (over) over.classList.remove('is-drop', 'is-before', 'is-after'); over = null;
        els.forEach(function (t, tid) { if (over || banned.has(tid)) return; var r = t.getBoundingClientRect(); if (m.clientX >= r.left && m.clientX <= r.right && m.clientY >= r.top && m.clientY <= r.bottom) over = t; });
        where = 'child';
        if (over && map.get(over.dataset.id).parent) { var b = over.getBoundingClientRect(), at = (m.clientY - b.top) / b.height; where = at < 0.3 ? 'before' : at > 0.7 ? 'after' : 'child'; }
        if (over) over.classList.add(where === 'child' ? 'is-drop' : 'is-' + where);
      }
      function up(u) {
        node.removeEventListener('pointermove', mv); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up);
        node.classList.remove('is-drag'); if (over) over.classList.remove('is-drop', 'is-before', 'is-after');
        if (!moved) return;
        var r = cv.getBoundingClientRect(), side = u.clientX < r.left + r.width / 2 + view.view.x ? -1 : 1;
        var ok = false;
        if (u.type === 'pointerup') {
          if (over && where !== 'child') { var t = map.get(over.dataset.id); ok = move(id, t.parent, side, t.order + (where === 'before' ? -0.5 : 0.5)); }
          else if (over) ok = move(id, over.dataset.id, side);
          else if (map.get(id).parent === top().id) ok = move(id, top().id, side); /* drop on the other half to switch sides */
        }
        if (!ok) position(); focus(id);
      }
      node.addEventListener('pointermove', mv); node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
    }

    cv.addEventListener('dblclick', function (e) { if (e.target.closest('.lg-mm-node, button, input, .lg-mm-zoom, .lg-mm-mini, .lg-step')) return; if (window.matchMedia('(pointer: coarse)').matches) fit('read'); else add(top().id, false); });
    /* step through the branches, each one filling the view */
    function branch(id) { var ids = new Set([id]), more = true; while (more) { more = false; shown.forEach(function (s) { if (!ids.has(s.n.id) && ids.has(s.n.parent)) { ids.add(s.n.id); more = true; } }); } return shown.filter(function (s) { return ids.has(s.n.id); }); }
    function frame(id) {
      select(id); var e = els.get(id); if (e) e.focus({ preventScroll: true });
      function span() { var l = branch(id), x0 = Math.min.apply(null, l.map(function (s) { return s.cx - s.w / 2; })), x1 = Math.max.apply(null, l.map(function (s) { return s.cx + s.w / 2; })), y0 = Math.min.apply(null, l.map(function (s) { return s.cy - s.h / 2; })), y1 = Math.max.apply(null, l.map(function (s) { return s.cy + s.h / 2; })); return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }; }
      var b = span(), k = view.view.k * Math.min((cv.clientWidth - 40) / (b.w || 1), (cv.clientHeight - 130) / (b.h || 1));
      view.set({ k: Math.max(0.7, Math.min(1.4, k)) }); b = span(); view.set({ x: -b.x, y: -b.y });
    }
    LG.boardStepper(rootEl, cv, { list: function () { return shown.filter(function (s) { return s.n.parent === top().id; }).map(function (s) { return { id: s.n.id, name: s.n.label }; }); }, show: function (it) { frame(it.id); }, all: function () { fit(); } });
    tree.addEventListener('paste', function (e) {
      if (readOnly || editing != null || !map.has(sel)) return;
      var rows = (e.clipboardData.getData('text') || '').split(/\r?\n/).filter(function (l) { return l.trim(); }).slice(0, MAX_NODES - data.nodes.length);
      if (!rows.length) return;
      e.preventDefault(); var root = sel, count = 0;
      change('Pasted', function () {
        var stack = [{ depth: -1, id: root }];
        rows.forEach(function (l) {
          var depth = l.match(/^\s*/)[0].replace(/\t/g, '    ').length, label = l.trim().replace(/^([-*\u2022]|\d+[.)])\s+/, '').slice(0, LIMIT.label), id = newId();
          while (stack.length > 1 && stack[stack.length - 1].depth >= depth) stack.pop();
          var parent = stack[stack.length - 1].id;
          data.nodes.push({ id: id, parent: parent, label: label, type: '', shape: '', colour: '', notes: '', x: parent === top().id ? lighterSide() : 0, y: 0, collapsed: false, order: 1e6 + count++, record: '' });
          stack.push({ depth: depth, id: id }); index();
        });
        map.get(root).collapsed = false; data.nodes.forEach(function (n) { renumber(n.id); });
      });
      say(count + ' topics pasted. Undo removes them.'); focus(root);
    });

    /* ----- import and export ----- */
    function say(t) { status.textContent = t || ''; }
    function open(heading) {
      panel.textContent = ''; panel.hidden = false; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', heading);
      var h = el('div', 'lg-mm-row'); h.append(el('b', null, heading), button('Close', '\u2715', close)); panel.append(h); return panel;
    }
    function close() { panel.hidden = true; bExport.focus(); }
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    function exportPanel() {
      var p = open('Export'), name = (data.diagram.title || 'mind-map').toLowerCase().replace(/[^a-z0-9]+/g, '-'), row = el('div', 'lg-mm-row');
      row.append(button('Download JSON', 'JSON', function () { download(name + '.json', 'application/json', JSON.stringify(data, null, 2)); }),
        button('Download CSV', 'CSV', function () { download(name + '.csv', 'text/csv', toCSV(data)); }),
        button('Download JSON template', 'JSON template', function () { download('mind-map-template.json', 'application/json', JSON.stringify(TEMPLATE, null, 2)); }),
        button('Download CSV template', 'CSV template', function () { download('mind-map-template.csv', 'text/csv', toCSV(TEMPLATE)); }));
      p.append(row); row.firstChild.focus();
    }
    function importText(text, name) {
      var src;
      try { src = read(text); } catch (e) { open('Import').append(el('p', 'lg-mm-err', 'This file could not be read: ' + e.message)); return; }
      var m = guessMap(src.columns), p = open('Import ' + (name || 'file')), maps = el('div', 'lg-mm-maps'), out = el('div'), go = button('Replace this map', 'Replace this map', function () {
        var res = check(src.rows, m);
        sel = null;
        change('Imported ' + res.nodes.length + ' topics. Undo restores the old map.', function () {
          data.nodes = res.nodes;
          if (src.diagram.title) data.diagram.title = str(src.diagram.title);
          index();
        });
        panel.hidden = true; fit('read'); focus(top().id);
      });
      ['id', 'parent', 'label', 'notes', 'colour'].forEach(function (f) {
        var l = el('label', null, f), s = el('select');
        [''].concat(src.columns).forEach(function (c) { var o = el('option', null, c || '(none)'); o.value = c; s.append(o); });
        s.value = m[f] || ''; s.addEventListener('change', function () { if (s.value) m[f] = s.value; else delete m[f]; preview(); }); l.append(s); maps.append(l);
      });
      function preview() {
        var res = check(src.rows, m); out.textContent = '';
        go.disabled = !res.nodes.length || m.id == null || m.label == null;
        out.append(el('p', null, res.nodes.length + ' topics: ' + res.nodes.slice(0, 5).map(function (n) { return n.label; }).join(', ') + (res.nodes.length > 5 ? '\u2026' : '')));
        if (res.problems.length) { var ul = el('ul', 'lg-mm-err'); res.problems.slice(0, 20).forEach(function (t) { ul.append(el('li', null, t)); }); if (res.problems.length > 20) ul.append(el('li', null, 'and ' + (res.problems.length - 20) + ' more')); out.append(ul); }
      }
      p.append(maps, out, go); preview();
    }
    file.addEventListener('change', function () {
      var f = file.files[0]; if (!f) return;
      if (f.size > 2000000) { open('Import').append(el('p', 'lg-mm-err', 'That file is over 2 MB.')); return; }
      f.text().then(function (t) { importText(t, f.name); });
    });

    function setData(d) {
      var res = check((d && d.nodes) || [], guessMap(FIELDS));
      if (!res.nodes.length) res = check([{ id: newId(), label: 'Central topic' }], guessMap(FIELDS));
      var dg = (d && d.diagram) || {};
      data = { diagram: { id: str(dg.id) || newId(), title: str(dg.title) || 'Mind map', type: 'mindmap', layout: 'both', owner: str(dg.owner), modified: str(dg.modified) }, nodes: res.nodes };
      epoch++; undo.length = 0; redo.length = 0; sel = null; editing = null; index(); render(); fit('read');
    }

    var wasW = 0;
    if (window.ResizeObserver) new ResizeObserver(function () { if (!data || cv.clientWidth === wasW) return; wasW = cv.clientWidth; if (editing == null) fit('read'); }).observe(cv);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (editing == null) { layout(); fit('read'); } });
    setData(opts.data);

    return (host.__lgMindMap = { el: rootEl, data: function () { return copy(data); }, setData: setData, importText: importText, fit: fit, toCSV: function () { return toCSV(data); }, select: focus });
  };

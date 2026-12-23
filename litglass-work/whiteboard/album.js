
/* ================= PhotoAlbum: gallery, flip-through, drawing and stickers ================= */
(function () {
  var LG = window.LitquidGlass, NS = 'http://www.w3.org/2000/svg';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function svg(tag, a) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); return e; }
  /* original sticker art on a 100 × 100 box: [name, fill, path] */
  var STICKERS = {
    star: ['Star', '#ffc928', 'M50 6l13 27 30 4-22 21 6 30-27-15-27 15 6-30L7 37l30-4z'],
    heart: ['Heart', '#ef4565', 'M50 89C22 70 8 54 8 35 8 21 18 12 30 12c9 0 16 5 20 13 4-8 11-13 20-13 12 0 22 9 22 23 0 19-14 35-42 54z'],
    check: ['Tick', '#12a150', 'M38 84L8 54l13-13 17 17 41-42 13 13z'],
    alert: ['Warning', '#f5941d', 'M50 8l45 80H5z M45 36h10l-2 27h-6z M45 70h10v9H45z'],
    pin: ['Pin', '#2563eb', 'M50 96C30 68 20 53 20 37a30 30 0 0160 0c0 16-10 31-30 59z M50 26a11 11 0 100 22 11 11 0 000-22z'],
    bolt: ['Bolt', '#7c4dff', 'M57 4L17 56h27l-7 40 46-57H54z'],
    sun: ['Sun', '#ff8a3d', 'M50 27a23 23 0 110 46 23 23 0 010-46z M46 3h8v17h-8z M46 80h8v17h-8z M3 46h17v8H3z M80 46h17v8H80z M14 20l6-6 12 12-6 6z M68 74l6-6 12 12-6 6z M80 14l6 6-12 12-6-6z M26 68l6 6-12 12-6-6z'],
    bubble: ['Speech bubble', '#ffffff', 'M10 14h80v56H48L24 92l6-22H10z'],
    arrow: ['Arrow', '#e5413a', 'M6 40h52V18l36 32-36 32V60H6z'],
    ring: ['Circle it', '#e5413a', 'M50 5a45 45 0 110 90 45 45 0 010-90z M50 15a35 35 0 100 70 35 35 0 000-70z']
  };
  LG.stickers = STICKERS;
  /* photos: [{src, name, w, h, marks: [{type:'pen'|'sticker', …}]}]; positions are fractions of the picture width, so they hold at any size */
  LG.photoAlbum = function (host, opts) {
    if (host.__lgAlbum) return host.__lgAlbum;
    opts = opts || {};
    var photos = [], at = 0, view = opts.view || 'grid', tool = 'move', sel = -1, undo = [], readOnly = !!opts.readOnly, ink = '#e5413a', width = 0.008, uid = 0, viewing = opts.mode === 'view' || !!opts.readOnly, playing = 0;
    var cmd = LG.commandBar('Photo album tools'), box = el('section', 'lg-album'), tray = el('div', 'lg-album-tray'), stage = el('div', 'lg-album-stage'), status = el('div', 'lg-mm-status'), file = el('input');
    file.type = 'file'; file.accept = 'image/*'; file.multiple = true; file.hidden = true; status.setAttribute('role', 'status'); stage.tabIndex = 0;
    if (opts.height) stage.style.height = opts.height + 'px';
    var over2 = el('div', 'lg-album-over');
    var vb = function (label, text, fn) { var b = el('button', 'lg-album-vb', text); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', fn); over2.append(b); return b; };
    var bPlay = vb('Play slideshow', '\u25B6 Play', function () { play(!playing); });
    vb('Thumbnails or single photo', '\u25A6', function () { play(false); show(view === 'grid' ? 'one' : 'grid'); });
    vb('Full screen', '\u26F6', function () { if (document.fullscreenElement) document.exitFullscreen(); else if (box.requestFullscreen) box.requestFullscreen(); });
    if (!opts.readOnly) vb('Edit photos', 'Edit', function () { mode(false); });
    function play(on) { clearInterval(playing); playing = on ? setInterval(function () { if (!box.isConnected) return play(false); at = (at + 1) % photos.length; view = 'one'; draw(1); }, opts.seconds ? opts.seconds * 1000 : 3500) : 0; bPlay.textContent = on ? '\u275A\u275A Pause' : '\u25B6 Play'; bPlay.setAttribute('aria-label', on ? 'Pause slideshow' : 'Play slideshow'); }
    function mode(v) { viewing = v; play(false); sel = -1; tool = 'move'; view = 'one'; draw(); }
    box.append(cmd.el, over2, tray, stage, status, file); host.textContent = ''; host.append(box);
    function say(t) { status.textContent = t || ''; }
    function changed() { if (opts.onChange) opts.onChange(api.photos()); }
    function snap() { return JSON.stringify(photos.map(function (p) { return [p.id, p.marks]; })); }
    /* undo holds order and marks; the pictures themselves are kept once */
    var all = {};
    function change(fn) { if (readOnly) return; var before = snap(); fn(); if (snap() === before) return draw(); undo.push(before); if (undo.length > 50) undo.shift(); draw(); changed(); }
    function back() { var s = undo.pop(); if (!s) return; photos = JSON.parse(s).map(function (x) { var p = all[x[0]]; p.marks = x[1]; return p; }); at = Math.min(at, photos.length - 1); sel = -1; draw(); changed(); }

    var bGrid = cmd.button('Thumbnails', 'border', function () { show('grid'); }, 'Thumbnails'), bOne = cmd.button('Flip through', 'pages', function () { show('one'); }, 'Flip through');
    var bAdd = cmd.button('Add photos', 'plus', function () { file.value = ''; file.click(); }, 'Add photos'), bUndo = cmd.button('Undo', 'undo', back);
    var bMove = cmd.button('Move stickers', 'select', function () { setTool('move'); }), bPen = cmd.button('Draw', 'pen', function () { setTool('pen'); });
    var colour = el('input'); colour.type = 'color'; colour.value = ink; colour.setAttribute('aria-label', 'Pen colour'); colour.title = 'Pen colour'; colour.addEventListener('input', function () { ink = colour.value; setTool('pen'); });
    var thick = el('select', 'lg-cmd-s'); thick.setAttribute('aria-label', 'Pen width'); [['0.004', 'Fine'], ['0.008', 'Medium'], ['0.018', 'Marker'], ['0.04', 'Highlighter']].forEach(function (x) { var o = el('option', null, x[1]); o.value = x[0]; thick.append(o); }); thick.value = String(width); thick.addEventListener('change', function () { width = Number(thick.value); setTool('pen'); });
    var sheet = Object.keys(STICKERS).map(function (k) { var b = cmd.button(STICKERS[k][0] + ' sticker', null, function () { addSticker(k); }, STICKERS[k][0]), s = svg('svg', { viewBox: '0 0 100 100', 'class': 'lg-album-dot' }); s.append(svg('path', { d: STICKERS[k][2], fill: STICKERS[k][1], 'fill-rule': 'evenodd', stroke: '#22252b', 'stroke-width': 3 })); b.prepend(s); return b; });
    var mStick = cmd.menu('Stickers', 'shapes', sheet, 'Stickers');
    function nudge(fn) { var m = photos[at] && photos[at].marks[sel]; if (!m || m.type !== 'sticker') return say('Tap a sticker first.'); change(function () { fn(m); }); }
    var mSel = cmd.menu('Selected sticker', 'more', [cmd.button('Bigger', null, function () { nudge(function (m) { m.size = Math.min(0.9, m.size * 1.25); }); }, 'Bigger'), cmd.button('Smaller', null, function () { nudge(function (m) { m.size = Math.max(0.03, m.size / 1.25); }); }, 'Smaller'), cmd.button('Turn', null, function () { nudge(function (m) { m.turn = (m.turn + 15) % 360; }); }, 'Turn'), cmd.button('Remove sticker', null, function () { if (sel < 0) return say('Tap a sticker first.'); change(function () { photos[at].marks.splice(sel, 1); sel = -1; }); }, 'Remove sticker'), cmd.button('Clear this photo', null, function () { change(function () { if (photos[at]) photos[at].marks = []; sel = -1; }); }, 'Clear all drawing')]);
    var bLeft = cmd.button('Move photo earlier', null, function () { order(-1); }, '\u25C0 Earlier'), bRight = cmd.button('Move photo later', null, function () { order(1); }, 'Later \u25B6');
    var bDel = cmd.button('Delete photo', 'trash', function () { if (!photos[at]) return; change(function () { photos.splice(at, 1); at = Math.max(0, Math.min(at, photos.length - 1)); sel = -1; }); });
    var bSave = cmd.button('Download this photo', 'download', function () { save(at); });
    cmd.group([bGrid, bOne]);
    var g1 = cmd.group([bAdd, bUndo]), g2 = cmd.group([bMove, bPen, colour, thick]), g3 = cmd.group([mStick, mSel]), g4 = cmd.group([bLeft, bRight, bDel]);
    cmd.group([bSave, cmd.button('View only', null, function () { mode(true); }, 'View')]).classList.add('is-end');
    if (readOnly) [g1, g2, g3, g4].forEach(function (g) { g.hidden = true; });

    function show(v) { view = v; sel = -1; draw(); }
    function go(n, dir) { if (!photos.length) return; var next = Math.max(0, Math.min(photos.length - 1, n)); if (next === at && view === 'one') return; dir = dir || (next > at ? 1 : -1); at = next; sel = -1; view = 'one'; draw(dir); stage.focus({ preventScroll: true }); }
    function order(d) { var j = at + d; if (j < 0 || j >= photos.length) return; change(function () { var p = photos.splice(at, 1)[0]; photos.splice(j, 0, p); at = j; }); }
    function setTool(t) { tool = t; if (t === 'pen') { sel = -1; view = 'one'; } draw(); }
    function addSticker(k) { var p = photos[at]; if (!p) return; view = 'one'; tool = 'move'; change(function () { p.marks.push({ type: 'sticker', k: k, x: 0.5, y: 0.5 * p.h / p.w, size: 0.16, turn: 0 }); sel = p.marks.length - 1; }); say('Drag the sticker where you want it.'); }

    function overlay(p) {
      var s = svg('svg', { 'class': 'lg-album-marks', viewBox: '0 0 1000 ' + Math.round(1000 * p.h / p.w), preserveAspectRatio: 'none' });
      p.marks.forEach(function (m, i) { s.append(markNode(m, i)); });
      return s;
    }
    function markNode(m, i) {
      if (m.type === 'pen') return svg('path', { d: 'M' + m.pts.map(function (q) { return q[0] * 1000 + ' ' + q[1] * 1000; }).join(' L'), fill: 'none', stroke: m.colour, 'stroke-width': m.w * 1000, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-opacity': m.w > 0.03 ? 0.45 : 1 });
      var S = STICKERS[m.k], g = svg('g', { 'class': 'lg-album-st' + (i === sel ? ' is-sel' : ''), transform: 'translate(' + m.x * 1000 + ' ' + m.y * 1000 + ') rotate(' + m.turn + ') scale(' + m.size * 10 + ') translate(-50 -50)' });
      g.dataset.i = i;
      g.append(svg('path', { d: S[2], fill: 'none', stroke: '#fff', 'stroke-width': 10, 'stroke-linejoin': 'round' }), svg('path', { d: S[2], fill: S[1], 'fill-rule': 'evenodd', stroke: '#22252b', 'stroke-width': 1.5 }));
      if (i === sel && !readOnly && !viewing) {
        var r = 1.6 / m.size;
        g.append(svg('rect', { x: -4, y: -4, width: 108, height: 108, 'class': 'lg-album-box' }), svg('line', { x1: 50, y1: -4, x2: 50, y2: -4 - 2.4 * r, 'class': 'lg-album-box' }), svg('circle', { cx: 50, cy: -4 - 2.4 * r, r: r, 'class': 'lg-album-grip is-turn' }), svg('circle', { cx: 104, cy: 104, r: r, 'class': 'lg-album-grip is-size' }));
      }
      return g;
    }
    function frame(p, cls) { var f = el('div', 'lg-album-frame' + (cls ? ' ' + cls : '')), img = el('img'); img.src = p.src; img.alt = p.name; img.draggable = false; f.append(img, overlay(p)); return f; }
    /* the frame is fitted by hand so that the drawing layer lines up with the picture exactly */
    function fit() { var f = stage.querySelector('.lg-album-one .lg-album-frame'), p = photos[at]; if (!f || !p) return; var W = stage.clientWidth - 112, H = stage.clientHeight - 24, k = Math.min(W / p.w, H / p.h); f.style.width = Math.max(1, p.w * k) + 'px'; f.style.height = Math.max(1, p.h * k) + 'px'; }

    function draw(dir) {
      bGrid.setAttribute('aria-pressed', String(view === 'grid')); bOne.setAttribute('aria-pressed', String(view === 'one'));
      bMove.setAttribute('aria-pressed', String(tool === 'move')); bPen.setAttribute('aria-pressed', String(tool === 'pen')); bUndo.disabled = !undo.length;
      box.classList.toggle('is-viewing', viewing); cmd.el.hidden = viewing; over2.hidden = !viewing;
      box.dataset.view = view; box.dataset.tool = tool; stage.textContent = ''; tray.textContent = ''; tray.hidden = view !== 'one';
      if (!photos.length) { stage.append(el('p', 'lg-album-empty', readOnly ? 'This album is empty.' : 'Add photos to start the album.')); return; }
      if (view === 'grid') {
        stage.setAttribute('aria-label', 'Thumbnails, ' + photos.length + ' photos');
        var grid = el('div', 'lg-album-grid');
        photos.forEach(function (p, n) {
          var b = el('button', 'lg-album-card' + (n === at ? ' is-current' : '')); b.type = 'button'; b.setAttribute('aria-label', 'Open ' + p.name);
          var card = frame(p); card.style.aspectRatio = p.w + ' / ' + p.h; b.append(card, el('span', null, p.name)); b.draggable = !readOnly && !viewing;
          b.addEventListener('click', function () { go(n, 1); });
          b.addEventListener('focus', function () { at = n; });
          b.addEventListener('dragstart', function (e) { e.dataTransfer.setData('text/plain', String(n)); });
          b.addEventListener('dragover', function (e) { e.preventDefault(); });
          b.addEventListener('drop', function (e) { e.preventDefault(); var from = Number(e.dataTransfer.getData('text/plain')); if (from !== n && photos[from]) change(function () { var x = photos.splice(from, 1)[0]; photos.splice(n, 0, x); at = n; }); });
          grid.append(b);
        });
        stage.append(grid); return;
      }
      var p = photos[at], one = el('div', 'lg-album-one'), prev = el('button', 'lg-album-nav is-prev', '\u2039'), next = el('button', 'lg-album-nav is-next', '\u203A'), f = frame(p, dir ? (dir > 0 ? 'is-fwd' : 'is-back') : '');
      stage.setAttribute('aria-label', p.name + ', photo ' + (at + 1) + ' of ' + photos.length);
      [prev, next].forEach(function (b, i) { b.type = 'button'; b.setAttribute('aria-label', i ? 'Next photo' : 'Previous photo'); b.disabled = i ? at >= photos.length - 1 : at <= 0; b.addEventListener('click', function () { go(at + (i ? 1 : -1)); }); });
      one.append(prev, f, next); stage.append(one); fit(); wire(f, p);
      photos.forEach(function (q, n) { var t = el('button', 'lg-album-thumb' + (n === at ? ' is-current' : '')), i = el('img'); t.type = 'button'; t.setAttribute('aria-label', 'Show ' + q.name); i.src = q.src; i.alt = ''; t.append(i); t.addEventListener('click', function () { go(n); }); tray.append(t); });
      var cur = tray.children[at]; if (cur) tray.scrollLeft = cur.offsetLeft - tray.clientWidth / 2;
      say(at + 1 + ' of ' + photos.length + ' \u00B7 ' + p.name);
    }

    function wire(f, p) {
      var over = f.querySelector('svg');
      var fingers = new Map(), pinch = null;
      function span() { var a = Array.from(fingers.values()); return { d: Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]) || 1, a: Math.atan2(a[1][1] - a[0][1], a[1][0] - a[0][0]) * 180 / Math.PI }; }
      f.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'touch' || readOnly || viewing || tool !== 'move') return;
        fingers.set(e.pointerId, [e.clientX, e.clientY]);
        var m = p.marks[sel];
        if (fingers.size === 2 && m && m.type === 'sticker') {
          var start = span(), size = m.size, turn = m.turn;
          pinch = { size: size, turn: turn };
          var mv = function (ev) { if (!fingers.has(ev.pointerId)) return; fingers.set(ev.pointerId, [ev.clientX, ev.clientY]); if (fingers.size < 2) return; var now = span(); pinch.size = Math.max(0.03, Math.min(0.9, size * now.d / start.d)); pinch.turn = Math.round(((turn + now.a - start.a) % 360 + 360) % 360); var g = over.querySelector('.lg-album-st.is-sel'); if (g) g.setAttribute('transform', markNode(Object.assign({}, m, pinch), -1).getAttribute('transform')); };
          var end = function (ev) { fingers.delete(ev.pointerId); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); var done = pinch; pinch = null; fingers.clear(); if (done) change(function () { m.size = done.size; m.turn = done.turn; }); };
          window.addEventListener('pointermove', mv); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
        }
      });
      window.addEventListener('pointerup', function (e) { fingers.delete(e.pointerId); });
      f.addEventListener('pointerdown', function (e) {
        if (e.button || pinch) return;
        var r = f.getBoundingClientRect(), pt = function (ev) { return [(ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.width]; }, from = pt(e), hit = e.target.closest('.lg-album-st');
        if (!readOnly && !viewing && tool === 'pen') {
          e.preventDefault();
          var m = { type: 'pen', colour: ink, w: width, pts: [from] }, live = markNode(m); over.append(live);
          return drag(function (ev) { if (ev.pointerId !== e.pointerId) return; m.pts.push(pt(ev)); live.setAttribute('d', markNode(m).getAttribute('d')); }, function () { if (m.pts.length < 2) m.pts.push([from[0] + 0.001, from[1]]); change(function () { p.marks.push(m); }); });
        }
        var grip = e.target.closest('.lg-album-grip');
        if (!readOnly && grip && p.marks[sel]) {
          e.preventDefault(); e.stopPropagation();
          var st = p.marks[sel], node = grip.parentNode, size = st.size, turn = st.turn, cx = st.x, cy = st.y, d0 = Math.hypot(from[0] - cx, from[1] - cy) || 0.01, a0 = Math.atan2(from[1] - cy, from[0] - cx), next = { size: size, turn: turn };
          return drag(function (ev) {
            if (ev.pointerId !== e.pointerId) return;
            var q = pt(ev);
            if (grip.classList.contains('is-size')) next.size = Math.max(0.03, Math.min(0.9, size * Math.hypot(q[0] - cx, q[1] - cy) / d0));
            else { var t = turn + (Math.atan2(q[1] - cy, q[0] - cx) - a0) * 180 / Math.PI; if (ev.shiftKey) t = Math.round(t / 15) * 15; next.turn = Math.round((t % 360 + 360) % 360); }
            node.setAttribute('transform', markNode(Object.assign({}, st, next), -1).getAttribute('transform'));
          }, function () { change(function () { st.size = next.size; st.turn = next.turn; }); });
        }
        if (!readOnly && !viewing && hit) {
          e.preventDefault(); sel = Number(hit.dataset.i); stage.focus({ preventScroll: true });
          var s = p.marks[sel], x = s.x, y = s.y, last = from;
          over.querySelectorAll('.lg-album-st').forEach(function (g) { g.classList.toggle('is-sel', g === hit); });
          return drag(function (ev) { last = pt(ev); var copy = Object.assign({}, s, { x: x + last[0] - from[0], y: y + last[1] - from[1] }); hit.setAttribute('transform', markNode(copy, sel).getAttribute('transform')); }, function () { if (pinch) return; change(function () { s.x = Math.max(0, Math.min(1, x + last[0] - from[0])); s.y = Math.max(0, Math.min(p.h / p.w, y + last[1] - from[1])); }); });
        }
        /* otherwise a sideways swipe turns the page */
        var sx = e.clientX;
        drag(function () {}, function (ev) { var d = ev.clientX - sx; if (Math.abs(d) > 50) go(at + (d < 0 ? 1 : -1)); else if (sel >= 0) { sel = -1; draw(); } });
      });
    }
    function drag(move, done) { function up(e) { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); done(e); } window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); }
    box.addEventListener('keydown', function (e) {
      if (e.target.closest('input,select')) return;
      var k = e.key;
      if (viewing && k === ' ' && !e.target.closest('button')) { e.preventDefault(); play(!playing); }
      else if (!viewing && (e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') { e.preventDefault(); back(); }
      else if (view !== 'one') return;
      else if (k === 'ArrowRight') { e.preventDefault(); go(at + 1); stage.focus({ preventScroll: true }); }
      else if (k === 'ArrowLeft') { e.preventDefault(); go(at - 1); stage.focus({ preventScroll: true }); }
      else if (!viewing && (k === 'Delete' || k === 'Backspace') && sel >= 0) { e.preventDefault(); change(function () { photos[at].marks.splice(sel, 1); sel = -1; }); }
      else if (k === 'Escape') show('grid');
    });
    if (window.ResizeObserver) new ResizeObserver(fit).observe(stage);

    function picture(src) { return new Promise(function (ok, no) { var i = new Image(); i.crossOrigin = 'anonymous'; i.onload = function () { ok(i); }; i.onerror = function () { no(new Error('not a picture this browser can show')); }; i.src = src; }); }
    function add(list) {
      return list.reduce(function (chain, x) {
        return chain.then(function () { return picture(x.src); }).then(function (i) { var p = { id: 'ph' + (++uid), src: x.src, name: x.name || 'Photo ' + uid, w: x.w || i.naturalWidth || 1200, h: x.h || i.naturalHeight || 800, marks: JSON.parse(JSON.stringify(x.marks || [])) }; all[p.id] = p; photos.push(p); }, function (e) { say((x.name || 'A photo') + ': ' + e.message); });
      }, Promise.resolve()).then(function () { draw(); });
    }
    /* big camera photos are reduced to 2400 px so the album stays quick */
    function read(f) {
      var url = URL.createObjectURL(f);
      return picture(url).then(function (i) { var k = Math.min(1, 2400 / Math.max(i.naturalWidth, i.naturalHeight)), c = el('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(url); return { src: c.toDataURL('image/jpeg', 0.9), name: f.name.replace(/\.[^.]+$/, ''), w: c.width, h: c.height }; });
    }
    file.addEventListener('change', function () {
      say('Adding\u2026');
      Promise.all(Array.from(file.files).map(function (f) { return read(f).catch(function () { say(f.name + ' could not be read.'); return null; }); })).then(function (list) { return add(list.filter(Boolean)); }).then(changed);
    });
    /* the saved copy has the drawing and stickers baked in */
    function render(n) {
      var p = photos[n];
      return picture(p.src).then(function (img) {
        var c = el('canvas'), x = c.getContext('2d'); c.width = p.w; c.height = p.h; x.drawImage(img, 0, 0, p.w, p.h); x.lineCap = x.lineJoin = 'round';
        p.marks.forEach(function (m) {
          x.save();
          if (m.type === 'pen') { x.strokeStyle = m.colour; x.lineWidth = m.w * p.w; x.globalAlpha = m.w > 0.03 ? 0.45 : 1; x.beginPath(); m.pts.forEach(function (q, i) { x[i ? 'lineTo' : 'moveTo'](q[0] * p.w, q[1] * p.w); }); x.stroke(); }
          else { var S = STICKERS[m.k], path = new Path2D(S[2]), k = m.size * p.w / 100; x.translate(m.x * p.w, m.y * p.w); x.rotate(m.turn * Math.PI / 180); x.scale(k, k); x.translate(-50, -50); x.strokeStyle = '#fff'; x.lineWidth = 10; x.stroke(path); x.fillStyle = S[1]; x.fill(path, 'evenodd'); x.strokeStyle = '#22252b'; x.lineWidth = 1.5; x.stroke(path); }
          x.restore();
        });
        return c;
      });
    }
    function save(n) {
      if (!photos[n]) return;
      render(n).then(function (c) { c.toBlob(function (b) { var file2 = photos[n].name + '.png'; if (opts.onSave) return opts.onSave(b, file2); var u = URL.createObjectURL(b), a = el('a'); a.href = u; a.download = file2; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); say('Downloaded ' + file2); }, 'image/png'); }).catch(function () { say('This photo comes from another site that does not allow saving a copy.'); });
    }
    var api = { el: box, mode: function (m) { mode(m === 'view'); }, photos: function () { return JSON.parse(JSON.stringify(photos.map(function (p) { return { src: p.src, name: p.name, w: p.w, h: p.h, marks: p.marks }; }))); }, add: add, go: function (n) { go(n); }, show: show, render: render };
    host.__lgAlbum = api; draw(); api.ready = add(opts.photos || []);
    return api;
  };
})();

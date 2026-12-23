
/* ================= PdfEditor: view, mark up, sign, split and merge PDFs ================= */
(function () {
  var LG = window.LitquidGlass, NS = 'http://www.w3.org/2000/svg';
  /* the libraries sit beside bundle.js and are fetched the first time a PDF is opened */
  var BASE = (document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/[^\/]*(\?.*)?$/, '') : 'components/') + 'vendor/pdf/';
  var libs = null;
  function script(url) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = function () { no(new Error('Could not load ' + url)); }; document.head.append(s); }); }
  function load(base) {
    return libs || (libs = Promise.all([import(base + 'pdf.min.js'), window.PDFLib ? null : script(base + 'pdf-lib.min.js'), window.fontkit ? null : script(base + 'fontkit.min.js')]).then(function (a) {
      a[0].GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js';
      if (!document.getElementById('lg-pdf-face')) { var st = document.createElement('style'); st.id = 'lg-pdf-face'; st.textContent = "@font-face{font-family:'LG Script';src:url('" + base + "caveat.woff') format('woff')}"; document.head.append(st); }
      return { js: a[0], lib: window.PDFLib, kit: window.fontkit, base: base };
    }).catch(function (e) { libs = null; throw e; }));
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function svg(tag, a) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); return e; }
  var FONTS = { sans: ['Sans', 'Helvetica, Arial, sans-serif', 'Helvetica', 'HelveticaBold'], serif: ['Serif', '"Times New Roman", serif', 'TimesRoman', 'TimesRomanBold'], mono: ['Mono', '"Courier New", monospace', 'Courier', 'CourierBold'], script: ['Handwriting', "'LG Script', cursive"] };
  var TOOLS = [['select', 'Select'], ['text', 'Text box'], ['pen', 'Pen'], ['highlight', 'Highlight'], ['rect', 'Box'], ['ellipse', 'Circle'], ['line', 'Line'], ['arrow', 'Arrow'], ['sign', 'Signature']];
  /* which way is "down on the screen" in page space, for each page rotation */
  var DOWN = { 0: [0, -1], 90: [1, 0], 180: [0, 1], 270: [-1, 0] };

  /* opts: src (url), data (ArrayBuffer), name, readOnly, onSave(bytes, name), base, height */
  LG.pdfEditor = function (host, opts) {
    if (host.__lgPdf) return host.__lgPdf;
    opts = opts || {};
    var L = null, files = [], pages = [], undo = [], redo = [], readOnly = !!opts.readOnly, tool = 'select', zoom = 1, current = 0, chosen = new Set(), sel = null, sign = null, name = opts.name || 'document.pdf', uid = 0, drawn = 0;
    var style = { colour: '#c01f2f', width: 2, size: 16, font: 'sans', bold: false };
    var cmd = LG.commandBar('PDF tools'), box = el('section', 'lg-pdf'), ribbon = cmd.el, body = el('div', 'lg-pdf-body'), rail = el('div', 'lg-pdf-rail'), view = el('div', 'lg-pdf-view'), pad = el('div', 'lg-pdf-pad'), status = el('div', 'lg-mm-status');
    var fileIn = el('input'); fileIn.type = 'file'; fileIn.accept = 'application/pdf,.pdf'; fileIn.multiple = true; fileIn.hidden = true;
    rail.setAttribute('aria-label', 'Pages'); view.tabIndex = 0; view.setAttribute('aria-label', 'Document'); status.setAttribute('role', 'status'); pad.hidden = true;
    if (opts.height) body.style.height = opts.height + 'px';
    body.append(rail, view); box.append(ribbon, pad, body, status, fileIn); host.textContent = ''; host.append(box);
    var seen = 'IntersectionObserver' in window ? new IntersectionObserver(function (list) { list.forEach(function (x) { if (x.isIntersecting) paint(x.target); }); }, { root: view, rootMargin: '400px' }) : null;

    function say(t) { status.textContent = t || ''; }
    function btn(label, text, fn) { var b = el('button', 'lg-mm-btn', text); b.type = 'button'; b.setAttribute('aria-label', label); b.title = label; b.addEventListener('click', fn); return b; }
    function pick(label, list, val, fn) { var s = el('select', 'lg-mm-btn'); s.setAttribute('aria-label', label); list.forEach(function (x) { var o = el('option', null, x[1]); o.value = x[0]; s.append(o); }); s.value = val; s.addEventListener('change', function () { fn(s.value); }); return s; }
    var toolButtons = TOOLS.map(function (t) { var icon = { select: 'select', text: 'text', pen: 'pen', highlight: 'highlight', sign: 'sign' }[t[0]]; var b = cmd.button(t[1] + ' tool', icon || null, function () { setTool(t[0]); }, icon ? null : t[1]); b.dataset.t = t[0]; return b; });
    var byName = {}; toolButtons.forEach(function (b) { byName[b.dataset.t] = b; });
    var ink = el('input'); ink.type = 'color'; ink.value = style.colour; ink.setAttribute('aria-label', 'Colour'); ink.title = 'Colour'; ink.addEventListener('change', function () { style.colour = ink.value; restyle('colour', ink.value); });
    var bold = cmd.button('Bold text', null, function () { style.bold = !style.bold; bold.setAttribute('aria-pressed', String(style.bold)); restyle('bold', style.bold); }, 'B'); bold.classList.add('is-b');
    var bUndo = cmd.button('Undo', 'undo', function () { step(undo, redo); }), bRedo = cmd.button('Redo', 'redo', function () { step(redo, undo); });
    function small(s) { s.className = 'lg-cmd-s'; return s; }
    cmd.group([cmd.button('Open a PDF', 'open', function () { fileIn.dataset.mode = 'open'; fileIn.click(); }), cmd.button('Add pages from another PDF', 'merge', function () { fileIn.dataset.mode = 'add'; fileIn.click(); }), cmd.button('Download the PDF', 'download', function () { save(); })]);
    var g1 = cmd.group([bUndo, bRedo]);
    var g2 = cmd.group([byName.select, byName.text, byName.pen, byName.highlight, cmd.menu('Shapes', 'shapes', [byName.rect, byName.ellipse, byName.line, byName.arrow]), byName.sign]);
    var g3 = cmd.group([ink, cmd.menu('Text and line style', 'more', [small(pick('Font', Object.keys(FONTS).map(function (k) { return [k, FONTS[k][0]]; }), 'sans', function (v) { style.font = v; restyle('font', v); })), small(pick('Text size', [10, 12, 14, 16, 20, 24, 32, 48].map(function (n) { return [String(n), n + ' pt']; }), '16', function (v) { style.size = Number(v); restyle('size', Number(v)); })), small(pick('Line width', [['1', 'Fine line'], ['2', 'Medium line'], ['4', 'Thick line'], ['8', 'Heavy line']], '2', function (v) { style.width = Number(v); restyle('w', Number(v)); })), bold])]);
    var g4 = cmd.group([cmd.button('Rotate page', 'rotate', function () { each(function (p) { p.rot = (p.rot + 90) % 360; }); }), cmd.button('Delete page', 'trash', function () { if (targets().length >= pages.length) return say('A PDF needs at least one page.'); var gone = new Set(targets()); change(function () { pages = pages.filter(function (p) { return !gone.has(p); }); }); chosen.clear(); })]);
    cmd.group([cmd.menu('Pages', 'pages', [cmd.button('Move page up', null, function () { move(-1); }, 'Move page up'), cmd.button('Move page down', null, function () { move(1); }, 'Move page down'), cmd.button('Extract selected pages', null, function () { save(targets(), '-pages'); }, 'Extract selected pages'),
      cmd.button('Split after this page', null, function () { if (current >= pages.length - 1) return say('Pick a page before the last one to split after it.'); save(pages.slice(0, current + 1), '-part1').then(function () { return save(pages.slice(current + 1), '-part2'); }); }, 'Split after this page')])]);
    cmd.group([cmd.button('Zoom out', 'minus', function () { setZoom(zoom / 1.2); }), cmd.button('Zoom in', 'plus', function () { setZoom(zoom * 1.2); }), cmd.button('Fit width', 'fit', function () { fit(); })]).classList.add('is-end');
    if (readOnly) [g1, g2, g3, g4].forEach(function (g) { g.hidden = true; });

    function setTool(t) { tool = t; sel = null; box.dataset.tool = t; toolButtons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.t === t)); }); pad.hidden = t !== 'sign'; if (t === 'sign') buildPad(); overlays(); }
    function restyle(k, v) { if (sel && sel.m[k] !== undefined) change(function () { sel.m[k] = v; }, true); }
    function snapshot() { return JSON.stringify(pages); }
    function step(from, to) { if (!from.length || readOnly) return; to.push(snapshot()); pages = JSON.parse(from.pop()); sel = null; chosen.clear(); build(); }
    /* every change is a change to the list of pages and their marks; the files themselves are never altered */
    function change(fn, marksOnly) {
      if (readOnly) return;
      var before = snapshot(); fn(); if (snapshot() === before) return;
      undo.push(before); if (undo.length > 40) undo.shift(); redo.length = 0;
      if (marksOnly) overlays(); else build();
      bUndo.disabled = !undo.length; bRedo.disabled = !redo.length;
    }
    function targets() { var t = pages.filter(function (p) { return chosen.has(p.id); }); return t.length ? t : pages[current] ? [pages[current]] : []; }
    function each(fn) { var t = targets(); change(function () { t.forEach(fn); }); }
    function move(d) { var i = current, j = i + d; if (j < 0 || j >= pages.length) return; change(function () { var p = pages.splice(i, 1)[0]; pages.splice(j, 0, p); current = j; }); }

    /* ----- opening ----- */
    function add(bytes, label, replace) {
      say('Opening\u2026');
      return load(opts.base || BASE).then(function (l) {
        L = l;
        var data = new Uint8Array(bytes).slice();
        return l.js.getDocument({ data: data.slice(), isEvalSupported: false }).promise.then(function (doc) {
          var f = files.push({ bytes: data, doc: doc, name: label }) - 1, got = [];
          for (var i = 0; i < doc.numPages; i++) got.push(doc.getPage(i + 1));
          return Promise.all(got).then(function (list) {
            var added = list.map(function (pg, i) { return { id: 'p' + (++uid), f: f, i: i, rot: pg.rotate, marks: [] }; });
            files[f].pages = list;
            if (replace) { pages = added; undo.length = redo.length = 0; current = 0; chosen.clear(); name = label || name; build(); fit(); }
            else change(function () { pages = pages.concat(added); });
            say(replace ? doc.numPages + ' pages' : doc.numPages + ' pages added at the end');
          });
        });
      }).catch(function (e) { say('Could not open this PDF: ' + (e && e.name === 'PasswordException' ? 'it needs a password.' : e.message)); });
    }
    fileIn.addEventListener('change', function () {
      var list = Array.from(fileIn.files), mode = fileIn.dataset.mode; fileIn.value = '';
      list.reduce(function (p, f, n) { return p.then(function () { return f.size > 40e6 ? say(f.name + ' is over 40 MB.') : f.arrayBuffer().then(function (b) { return add(b, f.name, (mode === 'open' || !pages.length) && n === 0); }); }); }, Promise.resolve());
    });

    /* ----- showing ----- */
    function viewport(p, scale) { return files[p.f].pages[p.i].getViewport({ scale: scale, rotation: p.rot }); }
    function setZoom(z) { zoom = Math.max(0.25, Math.min(4, z)); build(); }
    view.addEventListener('lg-pinch', function (e) { setZoom(zoom * e.detail); });
    function fit() { if (!pages.length) return; var w = viewport(pages[0], 1).width; setZoom(Math.min(1.5, (view.clientWidth - 40 || w) / w)); }
    function canvas(p, scale, c) {
      var vp = viewport(p, scale), ratio = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.floor(vp.width * ratio); c.height = Math.floor(vp.height * ratio); c.style.width = vp.width + 'px'; c.style.height = vp.height + 'px';
      return files[p.f].pages[p.i].render({ canvasContext: c.getContext('2d'), viewport: vp, transform: [ratio, 0, 0, ratio, 0, 0] }).promise.then(function () { drawn++; }, function () {});
    }
    function paint(holder) { if (holder.dataset.painted) return; holder.dataset.painted = 1; var p = pages.filter(function (x) { return x.id === holder.dataset.id; })[0]; if (p) canvas(p, zoom, holder.querySelector('canvas')); }
    function build() {
      var top = view.scrollTop, railTop = rail.scrollTop;
      view.textContent = ''; rail.textContent = ''; if (seen) seen.disconnect();
      current = Math.max(0, Math.min(pages.length - 1, current));
      if (!pages.length) { view.append(el('p', 'lg-pdf-empty', 'Open a PDF to start.')); return; }
      pages.forEach(function (p, n) {
        var vp = viewport(p, zoom), holder = el('div', 'lg-pdf-page'), c = el('canvas'), over = svg('svg', { 'class': 'lg-pdf-marks', width: vp.width, height: vp.height });
        holder.dataset.id = p.id; holder.style.width = vp.width + 'px'; holder.style.height = vp.height + 'px'; holder.append(c, over); view.append(holder);
        wire(holder, p, n);
        if (seen) seen.observe(holder); else paint(holder);
        var item = el('div', 'lg-pdf-thumb'), t = btn('Page ' + (n + 1), null, function () { current = n; holder.scrollIntoView({ block: 'start' }); mark(); }), tc = el('canvas'), tick = el('input');
        tick.type = 'checkbox'; tick.checked = chosen.has(p.id); tick.setAttribute('aria-label', 'Select page ' + (n + 1)); tick.addEventListener('change', function () { if (tick.checked) chosen.add(p.id); else chosen.delete(p.id); });
        t.append(tc, el('span', null, String(n + 1))); item.append(tick, t); rail.append(item);
        canvas(p, 90 / viewport(p, 1).width, tc);
        /* drag a thumbnail to reorder */
        item.draggable = !readOnly;
        item.addEventListener('dragstart', function (e) { e.dataTransfer.setData('text/plain', String(n)); });
        item.addEventListener('dragover', function (e) { e.preventDefault(); });
        item.addEventListener('drop', function (e) { e.preventDefault(); var from = Number(e.dataTransfer.getData('text/plain')); if (from !== n && pages[from]) change(function () { var x = pages.splice(from, 1)[0]; pages.splice(n, 0, x); current = n; }); });
      });
      overlays(); mark(); view.scrollTop = top; rail.scrollTop = railTop;
      bUndo.disabled = !undo.length; bRedo.disabled = !redo.length;
    }
    function mark() { Array.from(rail.children).forEach(function (x, i) { x.classList.toggle('is-current', i === current); }); }
    view.addEventListener('scroll', function () { var mid = view.scrollTop + view.clientHeight / 2, hs = view.querySelectorAll('.lg-pdf-page'); for (var i = 0; i < hs.length; i++) if (hs[i].offsetTop + hs[i].offsetHeight > mid) { if (current !== i) { current = i; mark(); } break; } }, { passive: true });

    /* ----- marks ----- */
    function shape(m, p) {
      var vp = viewport(p, zoom), at = function (q) { return vp.convertToViewportPoint(q[0], q[1]); }, g = svg('g', { 'class': 'lg-pdf-mark' + (sel && sel.m === m ? ' is-sel' : '') }), w = (m.w || 2) * zoom;
      var line = { fill: 'none', stroke: m.colour, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
      function path(pts, extra) { return svg('path', Object.assign({ d: 'M' + pts.map(function (q) { return at(q).join(' '); }).join(' L') }, line, extra)); }
      if (m.type === 'pen') g.append(path(m.pts));
      else if (m.type === 'sign') m.strokes.forEach(function (s) { g.append(path(s)); });
      else if (m.type === 'text') {
        var o = at([m.x, m.y]), t = svg('text', { x: o[0], y: o[1], fill: m.colour, 'font-size': m.size * zoom, 'font-family': FONTS[m.font][1], 'font-weight': m.bold && m.font !== 'script' ? 700 : 400, transform: 'rotate(' + ((p.rot - m.r + 360) % 360) + ' ' + o[0] + ' ' + o[1] + ')' });
        m.text.split('\n').forEach(function (s, i) { var ts = svg('tspan', { x: o[0], dy: i ? m.size * 1.25 * zoom : m.size * zoom * 0.9 }); ts.textContent = s; t.append(ts); });
        g.append(t);
      } else {
        var a = at(m.a), b = at(m.b), x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), W = Math.abs(a[0] - b[0]), H = Math.abs(a[1] - b[1]);
        if (m.type === 'highlight') g.append(svg('rect', { x: x, y: y, width: W, height: H, fill: '#ffe14d', 'fill-opacity': 0.45 }));
        else if (m.type === 'rect') g.append(svg('rect', Object.assign({ x: x, y: y, width: W, height: H }, line)));
        else if (m.type === 'ellipse') g.append(svg('ellipse', Object.assign({ cx: x + W / 2, cy: y + H / 2, rx: W / 2, ry: H / 2 }, line)));
        else { g.append(path([m.a, m.b])); if (m.type === 'arrow') heads(m).forEach(function (h) { g.append(path([h, m.b])); }); }
      }
      return g;
    }
    function heads(m) { var an = Math.atan2(m.b[1] - m.a[1], m.b[0] - m.a[0]), len = 6 + m.w * 2.5; return [an + 2.6, an - 2.6].map(function (q) { return [m.b[0] + Math.cos(q) * len, m.b[1] + Math.sin(q) * len]; }); }
    function overlays() {
      view.querySelectorAll('.lg-pdf-page').forEach(function (holder) {
        var p = pages.filter(function (x) { return x.id === holder.dataset.id; })[0], over = holder.querySelector('svg'); if (!p) return;
        over.textContent = ''; p.marks.forEach(function (m, i) { var g = shape(m, p); g.dataset.i = i; over.append(g); });
      });
    }
    function shift(m, dx, dy) { var f = function (q) { return [q[0] + dx, q[1] + dy]; }; if (m.a) { m.a = f(m.a); m.b = f(m.b); } if (m.pts) m.pts = m.pts.map(f); if (m.strokes) m.strokes = m.strokes.map(function (s) { return s.map(f); }); if (m.type === 'text') { m.x += dx; m.y += dy; } }
    function wire(holder, p, n) {
      holder.addEventListener('pointerdown', function (e) {
        current = n; mark();
        if (readOnly || e.button || e.target.closest('textarea')) return;
        var vp = viewport(p, zoom), r = holder.getBoundingClientRect();
        function local(ev) { return [ev.clientX - r.left, ev.clientY - r.top]; }
        function page(q) { return vp.convertToPdfPoint(q[0], q[1]).map(function (v) { return Math.round(v * 100) / 100; }); }
        var from = local(e);
        if (tool === 'select') {
          var hit = e.target.closest('.lg-pdf-mark'); if (!hit) { sel = null; overlays(); return; }
          var m = p.marks[Number(hit.dataset.i)]; sel = { p: p, m: m }; overlays(); view.focus({ preventScroll: true });
          e.preventDefault();
          var g = holder.querySelector('.lg-pdf-mark.is-sel'), last = from;
          drag(function (ev) { last = local(ev); g.style.translate = last[0] - from[0] + 'px ' + (last[1] - from[1]) + 'px'; }, function () { var a = page(from), b = page(last); if (last !== from) change(function () { shift(m, b[0] - a[0], b[1] - a[1]); }, true); });
          return;
        }
        e.preventDefault();
        if (tool === 'text') { typeAt(holder, p, from, page(from)); return; }
        if (tool === 'sign') {
          if (!sign) return say('Draw or type your signature above first, then click the page.');
          var h = 40;
          if (sign.text) change(function () { p.marks.push({ type: 'text', x: page(from)[0], y: page(from)[1], r: p.rot, text: sign.text, font: 'script', size: 28, colour: style.colour, bold: false }); }, true);
          else change(function () { var k = h / Math.max(1, sign.h); p.marks.push({ type: 'sign', colour: style.colour, w: 1.5, strokes: sign.strokes.map(function (s) { return s.map(function (q) { return page([from[0] + q[0] * k * zoom, from[1] + q[1] * k * zoom]); }); }) }); }, true);
          return;
        }
        var type = tool, m2 = type === 'pen' ? { type: type, pts: [page(from)], colour: style.colour, w: style.width } : { type: type, a: page(from), b: page(from), colour: style.colour, w: style.width }, over = holder.querySelector('svg'), live = null;
        drag(function (ev) { var q = page(local(ev)); if (type === 'pen') m2.pts.push(q); else m2.b = q; if (live) live.remove(); live = shape(m2, p); over.append(live); }, function () {
          if (type !== 'pen' && Math.abs(m2.a[0] - m2.b[0]) + Math.abs(m2.a[1] - m2.b[1]) < 3) { if (live) live.remove(); return; }
          if (type === 'pen' && m2.pts.length === 1) m2.pts.push(m2.pts[0].slice());
          change(function () { p.marks.push(m2); }, true);
        });
      });
      holder.addEventListener('dblclick', function (e) { var hit = e.target.closest('.lg-pdf-mark'); if (!hit || readOnly) return; var m = p.marks[Number(hit.dataset.i)]; if (m.type !== 'text') return; var vp = viewport(p, zoom); typeAt(holder, p, vp.convertToViewportPoint(m.x, m.y), [m.x, m.y], m); });
    }
    function drag(move, done) { function up() { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); done(); } window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); }
    function typeAt(holder, p, at, pt, existing) {
      var t = el('textarea', 'lg-pdf-type'); t.setAttribute('aria-label', 'Text to add'); t.value = existing ? existing.text : ''; var size = existing ? existing.size : style.size, font = existing ? existing.font : style.font;
      t.style.cssText = 'left:' + at[0] + 'px;top:' + at[1] + 'px;font-size:' + size * zoom + 'px;font-family:' + FONTS[font][1] + ';color:' + (existing ? existing.colour : style.colour);
      holder.append(t); setTimeout(function () { t.focus(); }, 0); var done = false;
      function end(keep) { if (done) return; done = true; var v = t.value.replace(/\s+$/, ''); t.remove(); if (!keep) return; change(function () { if (existing) { if (v) existing.text = v; else p.marks.splice(p.marks.indexOf(existing), 1); } else if (v) p.marks.push({ type: 'text', x: pt[0], y: pt[1], r: p.rot, text: v, font: style.font, size: style.size, colour: style.colour, bold: style.bold }); }, true); }
      t.addEventListener('blur', function () { end(true); }); t.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') end(false); else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) end(true); });
    }
    view.addEventListener('keydown', function (e) {
      var k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
      if (e.target.closest('textarea')) return;
      if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) step(redo, undo); else step(undo, redo); }
      else if (sel && (k === 'delete' || k === 'backspace')) { e.preventDefault(); var s = sel; sel = null; change(function () { s.p.marks.splice(s.p.marks.indexOf(s.m), 1); }, true); }
      else if (sel && /^arrow/.test(k)) { e.preventDefault(); var v = viewport(sel.p, 1), a = v.convertToPdfPoint(0, 0), b = v.convertToPdfPoint(k === 'arrowright' ? 2 : k === 'arrowleft' ? -2 : 0, k === 'arrowdown' ? 2 : k === 'arrowup' ? -2 : 0); change(function () { shift(sel.m, b[0] - a[0], b[1] - a[1]); }, true); }
    });

    /* ----- signature pad ----- */
    function buildPad() {
      pad.textContent = '';
      var strokes = [], draw = svg('svg', { 'class': 'lg-pdf-ink', viewBox: '0 0 360 90', 'aria-label': 'Draw your signature', role: 'img' }), typed = el('input', 'lg-wb-name');
      typed.placeholder = 'or type your name'; typed.setAttribute('aria-label', 'Type your signature'); typed.maxLength = 60; typed.style.fontFamily = FONTS.script[1];
      typed.addEventListener('input', function () { sign = typed.value.trim() ? { text: typed.value.trim() } : null; strokes = []; draw.textContent = ''; say(sign ? 'Now click the page where the signature goes.' : ''); });
      draw.addEventListener('pointerdown', function (e) {
        e.preventDefault(); typed.value = '';
        var r = draw.getBoundingClientRect(), k = 360 / r.width, at = function (ev) { return [(ev.clientX - r.left) * k, (ev.clientY - r.top) * k]; }, s = [at(e)], line = svg('path', { fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round' });
        draw.append(line);
        drag(function (ev) { s.push(at(ev)); line.setAttribute('d', 'M' + s.map(function (q) { return q.join(' '); }).join(' L')); }, function () {
          if (s.length < 2) return; strokes.push(s);
          var all = [].concat.apply([], strokes), x0 = Math.min.apply(null, all.map(function (q) { return q[0]; })), y0 = Math.min.apply(null, all.map(function (q) { return q[1]; })), y1 = Math.max.apply(null, all.map(function (q) { return q[1]; }));
          sign = { h: Math.max(20, y1 - y0), strokes: strokes.map(function (st) { return st.map(function (q) { return [q[0] - x0, q[1] - y0]; }); }) }; say('Now click the page where the signature goes.');
        });
      });
      pad.append(draw, typed, btn('Clear signature', 'Clear', function () { sign = null; buildPad(); }), el('small', null, 'This places a picture of your signature. It is not a certificate-based digital signature.'));
      sign = null;
    }

    /* ----- writing the file ----- */
    function rgb(hex) { var n = parseInt(hex.slice(1), 16); return L.lib.rgb((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); }
    function encode(list) {
      list = list || pages;
      var P = L.lib;
      return P.PDFDocument.create().then(function (out) {
        var src = new Map(), fonts = new Map(), scriptBytes = null;
        function source(f) { if (!src.has(f)) src.set(f, P.PDFDocument.load(files[f].bytes)); return src.get(f); }
        function font(m) {
          var k = m.font === 'script' ? 'script' : m.font + (m.bold ? 'b' : '');
          if (!fonts.has(k)) fonts.set(k, k === 'script' ? fetch((opts.base || BASE) + 'caveat.woff').then(function (r) { return r.arrayBuffer(); }).then(function (b) { out.registerFontkit(L.kit); return out.embedFont(b, { subset: true }); }) : out.embedFont(P.StandardFonts[FONTS[m.font][m.bold ? 3 : 2]]));
          return fonts.get(k);
        }
        return list.reduce(function (chain, p) {
          return chain.then(function () { return source(p.f); }).then(function (s) { return out.copyPages(s, [p.i]); }).then(function (c) {
            var page = out.addPage(c[0]); page.setRotation(P.degrees(p.rot));
            return p.marks.reduce(function (q, m) {
              return q.then(function () {
                var col = rgb(m.colour || '#000000');
                function stroke(a, b) { page.drawLine({ start: { x: a[0], y: a[1] }, end: { x: b[0], y: b[1] }, thickness: m.w, color: col, lineCap: P.LineCapStyle.Round }); }
                function run(pts) { for (var i = 1; i < pts.length; i++) stroke(pts[i - 1], pts[i]); }
                if (m.type === 'text') return font(m).then(function (f) {
                  var known = new Set(f.getCharacterSet()), d = DOWN[m.r] || DOWN[0];
                  m.text.split('\n').forEach(function (line, i) {
                    var safe = Array.from(line).map(function (ch) { return known.has(ch.codePointAt(0)) ? ch : '?'; }).join(''), off = m.size * 0.9 + i * m.size * 1.25;
                    page.drawText(safe, { x: m.x + d[0] * off, y: m.y + d[1] * off, size: m.size, font: f, color: col, rotate: P.degrees(m.r) });
                  });
                });
                if (m.type === 'pen') run(m.pts);
                else if (m.type === 'sign') m.strokes.forEach(run);
                else if (m.type === 'line' || m.type === 'arrow') { stroke(m.a, m.b); if (m.type === 'arrow') heads(m).forEach(function (h) { stroke(h, m.b); }); }
                else {
                  var x = Math.min(m.a[0], m.b[0]), y = Math.min(m.a[1], m.b[1]), W = Math.abs(m.a[0] - m.b[0]), H = Math.abs(m.a[1] - m.b[1]);
                  if (m.type === 'highlight') page.drawRectangle({ x: x, y: y, width: W, height: H, color: rgb('#ffe14d'), opacity: 0.45, blendMode: P.BlendMode.Multiply });
                  else if (m.type === 'rect') page.drawRectangle({ x: x, y: y, width: W, height: H, borderColor: col, borderWidth: m.w });
                  else page.drawEllipse({ x: x + W / 2, y: y + H / 2, xScale: W / 2, yScale: H / 2, borderColor: col, borderWidth: m.w });
                }
              });
            }, Promise.resolve());
          });
        }, Promise.resolve()).then(function () { return out.save(); });
      });
    }
    function save(list, suffix) {
      if (!pages.length) return Promise.resolve();
      say('Preparing\u2026');
      var file = name.replace(/\.pdf$/i, '') + (suffix || '') + '.pdf';
      return encode(list).then(function (bytes) {
        if (opts.onSave) return Promise.resolve(opts.onSave(bytes, file)).then(function () { say('Saved ' + file); });
        var u = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), a = el('a'); a.href = u; a.download = file; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); say('Downloaded ' + file);
      }).catch(function (e) { say('Could not write the PDF: ' + e.message); });
    }

    setTool('select'); build();
    var ready = opts.data ? add(opts.data, name, true) : opts.src ? fetch(opts.src).then(function (r) { if (!r.ok) throw new Error('The file could not be fetched (' + r.status + ')'); return r.arrayBuffer(); }).then(function (b) { return add(b, name, true); }).catch(function (e) { say(e.message); }) : Promise.resolve();
    return (host.__lgPdf = { el: box, ready: ready, open: function (b, n) { return add(b, n || name, true); }, merge: function (b, n) { return add(b, n, false); }, bytes: encode, pages: function () { return JSON.parse(snapshot()); }, setTool: setTool, libraries: function () { return load(opts.base || BASE); } });
  };
})();

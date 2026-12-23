
/* ================= Right-click menus and keys for the components. One list of actions serves both. ================= */
(function () {
  var LG = window.LitquidGlass;
  var mac = /Mac|iP(hone|ad)/.test(navigator.platform), menu = null, back = null;
  function q(root, label) { return root.querySelector('[aria-label="' + label + '"]'); }
  /* an action that presses a button the component already has; left out when the button is not there */
  function press(root, label, text, key) { var b = q(root, label); return b && !b.disabled && !b.closest('[hidden]:not(.lg-cmd-pop)') ? [text || label, function () { b.click(); }, key] : null; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function pointer(node, type, x, y) { node.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, pointerId: 991, pointerType: 'mouse', clientX: x, clientY: y })); }
  function tap(node) { var r = node.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; pointer(node, 'pointerdown', x, y); pointer(window.document.body, 'pointerup', x, y); }
  function onlyThis(row) { var boxes = Array.from(row.parentNode.querySelectorAll('input[type="checkbox"]')), mine = row.querySelector('input'); boxes.forEach(function (c) { if (c.checked !== (c === mine)) c.click(); }); }
  function allOn(panel) { panel.querySelectorAll('label input[type="checkbox"]').forEach(function (c) { if (!c.checked) c.click(); }); }
  /* keys: 'mod+b' is Ctrl, or Command on a Mac. A leading ~ means the component already handles it; the menu only shows it. */
  var SETS = {
    '.lg-sheet': function (root, t) {
      var cell = t.closest('td'); if (cell && cell.dataset.r !== undefined && !cell.querySelector('input,select')) { if (document.activeElement !== cell) cell.focus(); }
      return [cell ? ['Copy cell text', function () { if (navigator.clipboard) navigator.clipboard.writeText(cell.textContent); }, '~mod+c'] : null, press(root, 'Bold', null, 'mod+b'), press(root, 'Italic', null, 'mod+i'), press(root, 'Underline', null, 'mod+u'), press(root, 'Align left', null, 'mod+shift+l'), press(root, 'Align centre', null, 'mod+shift+e'), press(root, 'Align right', null, 'mod+shift+r'), press(root, 'Clear formatting', null, 'mod+\\'), null,
        press(root, 'Add a row', 'Add row', 'alt+r'), press(root, 'Add a column', 'Add column', 'alt+c'), press(root, 'Delete the selected row', 'Delete row', 'mod+alt+backspace'), press(root, 'Undo', null, '~mod+z')];
    },
    '.lg-pdf': function (root, t) {
      var mark = t.closest('.lg-pdf-mark'), thumb = t.closest('.lg-pdf-thumb');
      if (thumb) thumb.querySelector('button').click();
      var list = [];
      if (mark) list.push(['Delete this mark', function () { q(root, 'Select tool').click(); var i = mark.dataset.i, holder = mark.closest('.lg-pdf-page'), now = holder.querySelectorAll('.lg-pdf-mark')[i]; if (now) tap(now); var view = root.querySelector('.lg-pdf-view'); view.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true })); }, '~delete'], null);
      return list.concat([press(root, 'Select tool', 'Select', 'v'), press(root, 'Text box tool', 'Text box', 't'), press(root, 'Pen tool', 'Pen', 'p'), press(root, 'Highlight tool', 'Highlight', 'h'), press(root, 'Signature tool', 'Signature', 's'), null, press(root, 'Rotate page', null, 'r'), press(root, 'Delete page'), press(root, 'Extract selected pages', 'Extract page'), press(root, 'Split after this page'), null, press(root, 'Zoom in', null, '+'), press(root, 'Zoom out', null, '-'), press(root, 'Undo', null, '~mod+z'), press(root, 'Redo', null, '~mod+shift+z'), press(root, 'Download the PDF', 'Download', 'mod+s')]);
    },
    '.lg-album': function (root, t) {
      var st = t.closest('.lg-album-st'), card = t.closest('.lg-album-card'), list = [];
      if (root.classList.contains('is-viewing')) return [press(root, 'Previous photo', null, '~arrowleft'), press(root, 'Next photo', null, '~arrowright'), press(root, 'Play slideshow', 'Play slideshow', '~space'), press(root, 'Thumbnails or single photo', 'Thumbnails'), press(root, 'Full screen', null, 'f'), press(root, 'Edit photos', null, 'e')];
      if (card) { card.focus(); list.push(['Open', function () { card.click(); }, '~enter'], press(root, 'Move photo earlier', null, '['), press(root, 'Move photo later', null, ']'), press(root, 'Delete photo'), null); }
      if (st && !st.classList.contains('is-sel')) tap(st);
      if (st) list.push(press(root, 'Bigger', null, '+'), press(root, 'Smaller', null, '-'), press(root, 'Turn', null, 'r'), press(root, 'Remove sticker', null, '~delete'), null);
      return list.concat([press(root, 'Draw', null, 'p'), press(root, 'Move stickers', 'Select', 'v'), press(root, 'Star sticker', 'Add star'), press(root, 'Heart sticker', 'Add heart'), null, press(root, 'Thumbnails', null, 'g'), press(root, 'Flip through', null, 'o'), card ? null : press(root, 'Delete photo'), press(root, 'Undo', null, '~mod+z'), press(root, 'Download this photo', 'Download', 'mod+s'), press(root, 'View only', null, 'shift+v')]);
    },
    '.lg-dxf': function (root, t) {
      var row = t.closest('.lg-dxf-layers label'), list = [];
      if (row) list.push(['Show only this layer', function () { onlyThis(row); }], ['Show all layers', function () { allOn(row.parentNode); }], null);
      return list.concat([press(root, 'Pan', null, 'v'), press(root, 'Measure', null, 'm'), press(root, 'Fit drawing', null, '~f'), press(root, 'Zoom in', null, '+'), press(root, 'Zoom out', null, '-'), null, press(root, 'Layers', 'Layer pane', 'l'), press(root, 'Dark background', null, 'd'), press(root, 'Download a picture', null, 'mod+s')]);
    },
    '.lg-3d': function (root, t) {
      var row = t.closest('.lg-3d-parts label'), list = [];
      if (row) list.push(['Show only this part', function () { onlyThis(row); }], ['Show all parts', function () { allOn(row.parentNode); }], null);
      return list.concat([press(root, 'Fit model', null, '~f'), press(root, 'Front view', null, '1'), press(root, 'Right view', null, '3'), press(root, 'Top view', null, '7'), press(root, 'Corner view', null, '0'), null, press(root, 'Wireframe', null, 'w'), press(root, 'Grid', null, 'g'), press(root, 'Dark background', null, 'd'), press(root, 'Parts', 'Parts pane', 'p'), press(root, 'Download a picture', null, 'mod+s')]);
    },
    '.lg-list': function (root, t) {
      var li = t.closest('li'), list = [];
      if (li) { var tick = li.querySelector('input[type="checkbox"]'), nm = li.querySelector('.lg-list-name'); if (tick && !tick.disabled) list.push([tick.checked ? 'Mark not done' : 'Mark done', function () { tick.click(); }, 'mod+enter']); if (nm && !nm.disabled) list.push(['Rename', function () { nm.click(); }, 'f2']); list.push(null); }
      return list.concat([(function () { var a = q(root, 'Add an item'); return a ? ['New item', function () { a.focus(); }, 'n'] : null; })(), press(root, 'Show or hide done', 'Show or hide completed', 'h'), press(root, 'Colour and icon')]);
    },
    '.lg-tk': function (root, t) {
      var row = t.closest('.lg-tk-row, .lg-tk-card, .lg-tk-entry'), list = [];
      if (row) { var tick = row.querySelector('input[type="checkbox"]'), open = row.querySelector('[aria-label^="Open: "]') || (row.matches('[aria-label^="Open: "]') ? row : null); if (open) list.push(['Open details', function () { open.click(); }], ['Delete', function () { open.click(); var d = q(root, 'Delete task') || q(root, 'Delete entry'); if (d) d.click(); }]); if (tick && !tick.disabled) list.push([tick.checked ? 'Mark not done' : 'Mark done', function () { tick.click(); }, 'mod+enter']); list.push(null); }
      return list.concat([press(root, 'List view', null, '1'), press(root, 'Board view', null, '2'), press(root, 'Gantt view', null, '3'), press(root, 'Timeline view', null, '4'), ['Search', function () { q(root, 'Search tasks').focus(); }, '/'], press(root, 'Close details', null, 'escape')]);
    },
    '.lg-mm:not(.lg-wb)': function (root, t) {
      var node = t.closest('.lg-mm-node'); if (node && document.activeElement !== node) node.focus();
      return [press(root, 'Add child (Tab)', 'Add child', '~tab'), press(root, 'Add sibling (Enter)', 'Add topic below', '~enter'), press(root, 'Rename (F2)', 'Rename', '~f2'), press(root, 'Delete topic and its children', 'Delete', '~delete'), null, press(root, 'Undo', null, '~mod+z'), press(root, 'Redo', null, '~mod+shift+z'), press(root, 'Fit to view', null, 'mod+0'), press(root, 'Export or get a template', 'Export', 'mod+s')];
    },
    '.lg-wb': function (root) { return [press(root, 'Undo', null, '~mod+z'), press(root, 'Redo', null, '~mod+shift+z'), press(root, 'Duplicate', null, '~mod+d'), press(root, 'Delete', null, '~delete'), null, press(root, 'Fit all', null, 'mod+0'), press(root, 'Zoom in', null, '+'), press(root, 'Zoom out', null, '-')]; }
  };
  var ALL = Object.keys(SETS).join(',');
  function find(t) { var root = t && t.closest && t.closest(ALL); if (!root) return null; var k = Object.keys(SETS).filter(function (s) { return root.matches(s); })[0]; return { root: root, actions: function (target) { var out = SETS[k](root, target), tidy = []; out.forEach(function (a) { if (a || (tidy.length && tidy[tidy.length - 1])) tidy.push(a); }); if (tidy.length && !tidy[tidy.length - 1]) tidy.pop(); return tidy; } }; }
  function label(key) { return key.replace('~', '').split('+').map(function (p) { return p === 'mod' ? (mac ? '\u2318' : 'Ctrl') : p === 'alt' ? (mac ? '\u2325' : 'Alt') : p === 'shift' ? 'Shift' : p.length === 1 ? p.toUpperCase() : p.charAt(0).toUpperCase() + p.slice(1).replace('rrow', 'rrow '); }).join(p_()); }
  function p_() { return mac ? ' ' : '+'; }
  function shut(refocus) { if (!menu) return; menu.remove(); menu = null; if (refocus && back && back.isConnected) back.focus({ preventScroll: true }); }
  function open(x, y, items) {
    shut(); if (!items.length) return false;
    back = document.activeElement; menu = el('div', 'lg-ctx'); menu.setAttribute('role', 'menu');
    items.forEach(function (a) {
      if (!a) return menu.append(el('hr'));
      var b = el('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.append(el('span', null, a[0])); if (a[2]) b.append(el('kbd', null, label(a[2])));
      b.addEventListener('click', function () { shut(true); a[1](); }); menu.append(b);
    });
    (document.fullscreenElement || document.body).append(menu);
    menu.style.left = Math.max(4, Math.min(x, document.documentElement.clientWidth - menu.offsetWidth - 4)) + 'px';
    menu.style.top = Math.max(4, Math.min(y, window.innerHeight - menu.offsetHeight - 4)) + 'px';
    menu.addEventListener('keydown', function (e) {
      e.stopPropagation();
      var b = Array.from(menu.querySelectorAll('button')), i = b.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); b[(i + (e.key === 'ArrowDown' ? 1 : b.length - 1)) % b.length].focus(); }
      else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); shut(true); }
    });
    menu.querySelector('button').focus({ preventScroll: true });
    return true;
  }
  function typing(t) { return t.closest('input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"], a[href]'); }
  function show(target, x, y) { var f = find(target); return !!f && !typing(target) && open(x, y, f.actions(target)); }
  document.addEventListener('contextmenu', function (e) {
    if (e.target.closest('.lg-ctx')) return e.preventDefault();
    var x = e.clientX, y = e.clientY;
    if (!x && !y) { var r = e.target.getBoundingClientRect(); x = r.left + 12; y = r.top + 12; }
    if (show(e.target, x, y)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  /* press and hold on touch, where there is no right button */
  var hold = 0, from = null;
  document.addEventListener('pointerdown', function (e) {
    if (menu && !menu.contains(e.target)) shut();
    var f = find(e.target);
    if (f && !e.target.closest('button, input, textarea, select, label, a, [tabindex]')) { if (!f.root.contains(document.activeElement)) { f.root.tabIndex = -1; f.root.focus({ preventScroll: true }); } }
    clearTimeout(hold); from = null;
    if (e.pointerType !== 'touch' || !f || e.target.closest('[data-tool="pen"], canvas, .lg-wb')) return;
    from = [e.clientX, e.clientY]; var t = e.target;
    hold = setTimeout(function () { if (show(t, from[0], from[1])) window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: e.pointerId })); }, 600);
  }, true);
  ['pointerup', 'pointercancel'].forEach(function (n) { document.addEventListener(n, function () { clearTimeout(hold); }, true); });
  document.addEventListener('pointermove', function (e) { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) clearTimeout(hold); }, true);
  /* a press on a part that cannot take focus still leaves its component active */
  document.addEventListener('click', function (e) { var f = find(e.target); if (f && window.document.activeElement === window.document.body) { f.root.tabIndex = -1; f.root.focus({ preventScroll: true }); } });
  window.addEventListener('blur', function () { shut(); });
  window.addEventListener('resize', function () { shut(); });
  /* keys work only for the component that has the focus */
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.isComposing || menu) return;
    var f = find(e.target); if (!f) return;
    var mod = e.ctrlKey || e.metaKey;
    if (typing(e.target) && !(mod && e.key.toLowerCase() === 's')) return;
    var k = e.key === ' ' ? 'space' : e.key.toLowerCase(), want = (mod ? 'mod+' : '') + (e.altKey ? 'alt+' : '') + (e.shiftKey && !(k.length === 1 && !/[a-z]/.test(k)) ? 'shift+' : '') + k;
    if (e.altKey && /^Key[A-Z]$/.test(e.code)) want = want.slice(0, -k.length) + e.code.slice(3).toLowerCase();
    /* menus that pick a cell or topic must not move the focus for a plain keypress */
    var a = f.actions(e.target).filter(function (x) { return x && x[2] === want; })[0];
    if (a) { e.preventDefault(); e.stopPropagation(); a[1](); }
  });
  LG.contextMenu = { open: open, close: shut };
})();

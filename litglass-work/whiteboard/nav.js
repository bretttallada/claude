
/* ================= step from one thing to the next on a big canvas ================= */
(function () {
  var LG = window.LitquidGlass;
  /* o: list() -> [{ id, name }], show(item), all() */
  LG.boardStepper = function (root, cv, o) {
    var at = -1, box = document.createElement('div'); box.className = 'lg-step'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Move around');
    function b(label, text, fn) { var x = document.createElement('button'); x.type = 'button'; x.textContent = text; x.title = label; x.setAttribute('aria-label', label); x.addEventListener('click', fn); box.append(x); return x; }
    function go(d) {
      var list = o.list(); if (!list.length) return;
      at = at < 0 ? (d > 0 ? 0 : list.length - 1) : (at + d + list.length) % list.length;
      name.textContent = (at + 1) + '/' + list.length + ' ' + list[at].name; o.show(list[at]);
    }
    b('Previous item', '\u2039', function () { go(-1); });
    var name = b('Show everything', 'Overview', function () { at = -1; name.textContent = 'Overview'; o.all(); });
    name.className = 'lg-step-name';
    b('Next item', '\u203A', function () { go(1); });
    box.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    box.addEventListener('dblclick', function (e) { e.stopPropagation(); });
    cv.append(box);
    root.addEventListener('keydown', function (e) {
      if (e.target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'PageDown' || e.key === ']') go(1); else if (e.key === 'PageUp' || e.key === '[') go(-1); else return;
      e.preventDefault();
    });
    return { el: box, next: function () { go(1); }, prev: function () { go(-1); } };
  };
})();

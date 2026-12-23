
/* ================= phones and tablets: pinch to zoom the workspaces, one place for all of them ================= */
(function () {
  var LG = window.LitquidGlass;
  /* the whiteboard, mind map, flowchart and DXF view already pinch on their own */
  var SEL = '.lg-gx-cv, .lg-3d-view, .lg-pdf-view, .lg-tk-gscroll, .lg-album.is-viewing .lg-album-stage';
  var fingers = new Map(), g = null;
  function measure() { var p = Array.from(fingers.values()); return { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 }; }
  function wheel(el, o) { o.bubbles = true; o.cancelable = true; el.dispatchEvent(new WheelEvent('wheel', o)); }
  /* a photo being looked at: pinch to get closer, drag to move about, double tap to go back */
  function photo(stage) { return stage.__lgZoom || (stage.__lgZoom = { k: 1, x: 0, y: 0 }); }
  function show(stage) {
    var z = photo(stage), n = stage.querySelector('svg, canvas, img'); if (!n) return;
    if (z.k <= 1.01) { z.k = 1; z.x = z.y = 0; }
    var mx = n.clientWidth * (z.k - 1) / 2, my = n.clientHeight * (z.k - 1) / 2; z.x = Math.max(-mx, Math.min(mx, z.x)); z.y = Math.max(-my, Math.min(my, z.y));
    n.style.transform = z.k === 1 ? '' : 'translate(' + z.x + 'px,' + z.y + 'px) scale(' + z.k + ')';
    stage.classList.toggle('is-zoomed', z.k > 1);
  }
  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'touch') return;
    var el = e.target.closest && e.target.closest(SEL); if (!el) return;
    if (g && g.el !== el) { fingers.clear(); g = null; }
    if (e.isPrimary) { fingers.clear(); g = null; }
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, el: el });
    if (fingers.size === 2) { g = measure(); g.el = el; g.total = 1; }
    else if (el.classList.contains('lg-album-stage')) {
      var now = Date.now(); if (now - (el.__lgTap || 0) < 300 && photo(el).k > 1) { photo(el).k = 1; show(el); } el.__lgTap = now;
      if (photo(el).k > 1) e.stopPropagation();
    }
  }, true);
  document.addEventListener('pointermove', function (e) {
    var f = fingers.get(e.pointerId); if (!f) return;
    var lone = !g && f.el.classList.contains('lg-album-stage') && photo(f.el).k > 1, dx = e.clientX - f.x, dy = e.clientY - f.y;
    f.x = e.clientX; f.y = e.clientY;
    if (lone) { var z = photo(f.el); z.x += dx; z.y += dy; show(f.el); e.stopPropagation(); return; }
    if (!g || fingers.size < 2) return;
    e.stopPropagation(); e.preventDefault();
    var m = measure(), el = g.el, ratio = g.d ? m.d / g.d : 1, px = g.x - m.x, py = g.y - m.y;
    g.d = m.d; g.x = m.x; g.y = m.y; g.total *= ratio;
    if (el.classList.contains('lg-album-stage')) { var s = photo(el); s.k = Math.max(1, Math.min(5, s.k * ratio)); s.x -= px; s.y -= py; show(el); }
    else if (el.matches('.lg-gx-cv, .lg-3d-view')) {
      if (ratio !== 1) wheel(el, { ctrlKey: true, deltaY: -Math.log(ratio) / 0.003, clientX: m.x, clientY: m.y });
      if (px || py) wheel(el, { deltaX: px, deltaY: py, clientX: m.x, clientY: m.y });
    } else { el.scrollLeft += px; el.scrollTop += py; }
  }, true);
  function lift(e) {
    var f = fingers.get(e.pointerId); if (!f) return;
    fingers.delete(e.pointerId);
    if (g && fingers.size < 2) { if (g.total !== 1) g.el.dispatchEvent(new CustomEvent('lg-pinch', { detail: g.total })); g = null; fingers.clear(); }
  }
  document.addEventListener('pointerup', lift, true); document.addEventListener('pointercancel', lift, true);
  /* a new photo starts unzoomed */
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('.lg-album.is-viewing'); if (!a || e.target.closest('.lg-album-stage > :is(svg, canvas, img)')) return; var s = a.querySelector('.lg-album-stage'); if (s && s.__lgZoom) setTimeout(function () { s.__lgZoom.k = 1; show(s); }, 0); });
})();

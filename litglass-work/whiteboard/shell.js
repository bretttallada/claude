
/* ================= the glass container every standalone component sits in ================= */
(function () {
  var LG = window.LitquidGlass;
  ['pdfEditor', 'photoAlbum', 'dxfViewer', 'modelViewer', 'tasks', 'officeViewer', 'listWidget'].forEach(function (name) {
    var make = LG[name]; if (!make) return;
    LG[name] = function (host, opts) {
      var api = make.apply(this, arguments), box = api && (api.el || (api.nodeType ? api : null)) || host.firstElementChild;
      if (box && !(opts && opts.glass === false) && !box.classList.contains('lg-shell')) { box.classList.add('lg-shell'); box.setAttribute('data-lit', 'card'); box.setAttribute('data-lit-frost', '16'); if (LG.refresh) LG.refresh(); }
      return api;
    };
  });
})();


/* ================= OfficeViewer: Word, Excel and PowerPoint shown by Office for the web ================= */
(function () {
  var LG = window.LitquidGlass;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  /* A SharePoint or OneDrive for work link is opened in its own viewer, with the reader's sign-in.
     Any other https link goes to Microsoft's public viewer, which must be able to download it without signing in. */
  LG.officeViewerUrl = function (src) {
    var u; try { u = new URL(src); } catch (e) { return null; }
    if (u.protocol !== 'https:') return null;
    if (/\.sharepoint\.com$/i.test(u.hostname)) { u.searchParams.set('action', 'embedview'); return { url: u.href, kind: 'sharepoint' }; }
    return { url: 'https://view.officeapps.live.com/op/embed.aspx?src=' + encodeURIComponent(u.href), kind: 'public' };
  };
  /* opts: src, title, height */
  LG.officeViewer = function (host, opts) {
    opts = opts || {};
    var box = el('section', 'lg-doc'), head = el('div', 'lg-doc-head'), title = el('b'), open = el('a', 'lg-mm-btn', 'Open in a new tab'), body = el('div', 'lg-doc-body');
    open.target = '_blank'; open.rel = 'noopener noreferrer'; head.append(title, open); box.append(head, body); host.textContent = ''; host.append(box);
    if (opts.height) body.style.height = opts.height + 'px';
    function show(src, name) {
      var v = LG.officeViewerUrl(src); body.textContent = ''; title.textContent = name || 'Document'; box.setAttribute('aria-label', title.textContent); open.hidden = !v;
      if (!v) { body.append(el('p', null, 'Give an https link to a Word, Excel or PowerPoint file.')); return false; }
      open.href = src;
      var f = el('iframe'); f.title = title.textContent; f.src = v.url; f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups'); f.referrerPolicy = 'no-referrer'; body.append(f); return true;
    }
    show(opts.src, opts.title);
    return { el: box, show: show };
  };
})();

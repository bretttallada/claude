/* ================= touch behaves like iOS: no tap flash, no hover or focus ring left behind ================= */
(function () {
  var root = document.documentElement;
  /* a ring only for the keyboard; a finger can see what it just moved */
  document.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch' || e.pointerType === 'pen') root.setAttribute('data-lit-touch', ''); else root.removeAttribute('data-lit-touch'); }, true);
  document.addEventListener('keydown', function (e) { if (/^(Tab|Arrow|Home|End|Enter| |Escape)/.test(e.key) && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) root.removeAttribute('data-lit-touch'); }, true);
  if (!window.matchMedia || !matchMedia('(hover: none)').matches) return;
  /* a screen with no hover keeps :hover stuck on the last thing tapped, so those rules come out */
  function strip(list) {
    for (var i = list.cssRules.length - 1; i >= 0; i--) {
      var r = list.cssRules[i];
      if (r.cssRules && !r.selectorText) { strip(r); continue; }
      if (!r.selectorText || r.selectorText.indexOf(':hover') < 0) continue;
      var parts = [], depth = 0, from = 0, s = r.selectorText;
      for (var j = 0; j <= s.length; j++) { var c = s[j]; if (c === '(') depth++; else if (c === ')') depth--; else if ((c === ',' && !depth) || j === s.length) { parts.push(s.slice(from, j).trim()); from = j + 1; } }
      var keep = parts.filter(function (p) { return p.indexOf(':hover') < 0; });
      if (keep.length) r.selectorText = keep.join(', '); else list.deleteRule(i);
    }
  }
  function all() { Array.prototype.forEach.call(document.styleSheets, function (sh) { try { strip(sh); } catch (x) {} }); }
  all(); window.addEventListener('load', all);
})();

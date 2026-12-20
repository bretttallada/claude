/* Lit Glass light engine. One classic script: window.LitGlass.
   A stage (.lg-stage) gets a WebGL2 canvas that paints a moving light field and every
   [data-lit] element inside it as refracting glass; [data-lit-scrim] elements get a soft dark scrim behind them in dark mode;
   [data-lit-bar] elements are painted
   into the light field so glass bends them. No WebGL2: the stage keeps the CSS material. */
(function () {
  'use strict';
  var LG = {};
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- colour ---------- */
  function lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  // Warm white light on the blackbody curve. Chromaticity from the Planckian locus (Kim et al. 2002),
  // then rendered the way the eye sees good warm-white light: Oklab chroma halved (partial adaptation)
  // and hue turned 12° toward yellow (the Abney effect pinks orange as it whitens). Returns linear rgb, max channel 1.
  function kelvin(t) {
    t = Math.max(1667, Math.min(4000, t)); var u = 1e3 / t;
    var x = -0.2661239 * u * u * u - 0.2343589 * u * u + 0.8776956 * u + 0.179910;
    var y = t <= 2222 ? -1.1063814 * x * x * x - 1.3481102 * x * x + 2.18555832 * x - 0.20219683
                      : -0.9549476 * x * x * x - 1.37418593 * x * x + 2.09137015 * x - 0.16748867;
    var X = x / y, Z = (1 - x - y) / y;
    var r = 3.2406 * X - 1.5372 - 0.4986 * Z, g = -0.9689 * X + 1.8758 + 0.0415 * Z, b = 0.0557 * X - 0.2040 + 1.0570 * Z;
    var lab = toOklab(r, g, b), C = Math.hypot(lab[1], lab[2]) * 0.5, h = Math.atan2(lab[2], lab[1]) + 0.2094;
    var c = fromOklab(0.95, C * Math.cos(h), C * Math.sin(h)).map(function (v) { return Math.max(0, v); });
    var m = Math.max(c[0], c[1], c[2]); return [c[0] / m, c[1] / m, c[2] / m];
  }
  // Warm white as the stage uses it. Dark mode: 0.75 energy, since warm white is brighter than saturated amber.
  // Light mode: light falling on a white ground is seen as a cream cast, not a coloured stain, so the tint is softened.
  function warmLight(t, lm) {
    var c = kelvin(t);
    return lm ? c.map(function (v) { return Math.sqrt(v); }) : c.map(function (v) { return v * 0.75; });
  }
  function toOklab(r, g, b) {
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function fromOklab(L, a, b) {
    var l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193478 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076127010 * s];
  }
  function hsv(h, s, v) {
    h = ((h % 360) + 360) % 360 / 60; var i = Math.floor(h), f = h - i, p = v * (1 - s), q = v * (1 - s * f), u = v * (1 - s * (1 - f));
    var c = [[v, u, p], [q, v, p], [p, v, u], [p, q, v], [u, p, v], [v, p, q]][i];
    return c.map(lin);
  }
  function parseColor(str) {
    var m = /rgba?\(([^)]+)\)/.exec(str || ''); if (!m) {
      m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec((str || '').trim());
      if (!m) return null;
      var n = parseInt(m[1], 16);
      return [lin((n >> 16 & 255) / 255), lin((n >> 8 & 255) / 255), lin((n & 255) / 255), m[2] ? parseInt(m[2], 16) / 255 : 1];
    }
    var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
    return [lin(p[0] / 255), lin(p[1] / 255), lin(p[2] / 255), p.length > 3 ? p[3] : 1];
  }
  LG.kelvin = kelvin;
  LG.warmLight = warmLight;

  /* ---------- springs (engine constants from the reference) ---------- */
  function spring(omega, zeta, x) {
    var s = { x: x || 0, v: 0, t: x || 0, o: omega, z: zeta };
    s.step = function (dt) {
      if (reduce) { s.x = s.t; s.v = 0; return; }
      var n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
      for (var i = 0; i < n; i++) { var a = -s.o * s.o * (s.x - s.t) - 2 * s.z * s.o * s.v; s.v += a * h; s.x += s.v * h; }
      if (Math.abs(s.x - s.t) < 0.002 && Math.abs(s.v) < 0.02) { s.x = s.t; s.v = 0; } // perf: settle exactly (no endless sub-pixel creep that keeps redrawing)
    };
    s.snap = function (v) { s.x = s.t = v; s.v = 0; };
    return s;
  }
  LG.spring = spring;
  // Move or swell a glass element without blurring its text. The DOM element (and the label in it) only ever
  // translates by whole pixels and never scales; the engine draws the glass with the exact offset and scale.
  var NO_T = [0, 0, 1, 1];
  function glassTransform(n, tx, ty, sx, sy) {
    sx = sx == null ? 1 : sx; sy = sy == null ? sx : sy;
    var ix = Math.round(tx || 0), iy = Math.round(ty || 0), T = [(tx || 0) - ix, (ty || 0) - iy, sx, sy], o = n.__lgT;
    n.__lgT = T;
    var t = ix || iy ? 'translate(' + ix + 'px,' + iy + 'px)' : '';
    var moved = n.__lgTs !== t || n.style.transform !== (n.__lgTc || ''); // (compare with what we wrote: the style reads back reformatted)
    if (moved) { n.style.transform = t; n.__lgTs = t; n.__lgTc = n.style.transform; }
    // perf: wake the stages only on a real change (springs at rest call this every frame; waking then kept every stage
    // with a button looping at 60 fps forever)
    if (moved || !o || o[0] !== T[0] || o[1] !== T[1] || o[2] !== T[2] || o[3] !== T[3]) wakeAll();
  }
  // Stages draw on demand: a frame is drawn only when something the glass depends on changed, and the frame loop stops
  // once nothing has changed for a short while. Anything that can move glass wakes it (see wake() in LG.stage).
  function wakeAll() { for (var i = 0; i < STAGES.length; i++) STAGES[i].wake(); }
  LG.glassTransform = glassTransform;
  /* Menus vs tooltips. Every menu, submenu, list or picker popover reports itself open / closed here. While any is open
     no tooltip shows (LG.tooltip, the DataTable toolbar tips; native title tooltips are parked in data-lg-title), and the
     moment one opens a visible tooltip hides and pending tooltip timers are cancelled (event 'lg:menu' on document).
     When the last one closes, whatever is under the pointer or focused at that moment stays quiet (data-lg-tipquiet)
     until the pointer leaves it or it loses focus: a tooltip then needs a fresh hover. */
  var MENUS = [];
  function parkTitles(on, keep) {
    if (on) [].forEach.call(document.querySelectorAll('[title]'), function (n) { if (keep && keep.some(function (k) { return k && k.contains(n); })) return; n.setAttribute('data-lg-title', n.getAttribute('title')); n.removeAttribute('title'); });
    else [].forEach.call(document.querySelectorAll('[data-lg-title]'), function (n) { if (!n.hasAttribute('title')) n.setAttribute('title', n.getAttribute('data-lg-title')); n.removeAttribute('data-lg-title'); });
  }
  function target(n) { if (!n || n === document.body || n === document.documentElement || !n.closest) return null; return n.closest('button,a,[role="button"],[data-tooltip],[title],[data-lg-title],[tabindex]') || null; }
  function quiet(n) {
    if (!n || n.nodeType !== 1 || n.hasAttribute('data-lg-tipquiet')) return;
    n.setAttribute('data-lg-tipquiet', '');
    var off = function () { n.removeAttribute('data-lg-tipquiet'); n.removeEventListener('pointerleave', off); n.removeEventListener('blur', off); };
    n.addEventListener('pointerleave', off); n.addEventListener('blur', off);
  }
  LG.menuState = function (el, on) {
    var i = MENUS.indexOf(el);
    if (on) { if (i >= 0) return; MENUS.push(el); if (MENUS.length === 1) { document.documentElement.classList.add('lg-menu-open'); parkTitles(true, MENUS); } else parkTitles(true, MENUS); }
    else { if (i < 0) return; MENUS.splice(i, 1); if (MENUS.length) return;
      document.documentElement.classList.remove('lg-menu-open'); parkTitles(false);
      var hov = document.querySelectorAll(':hover'), leaf = hov[hov.length - 1];
      quiet(target(leaf)); quiet(target(document.activeElement));
      setTimeout(function () { quiet(target(document.activeElement)); }, 0); // focus usually returns to the trigger right after
    }
    document.dispatchEvent(new CustomEvent('lg:menu', { detail: { open: MENUS.length > 0 } }));
  };
  LG.menuOpen = function () {
    for (var i = MENUS.length - 1; i >= 0; i--) if (!MENUS[i].isConnected) MENUS.splice(i, 1); // a menu removed without closing
    if (!MENUS.length && document.documentElement.classList.contains('lg-menu-open')) { document.documentElement.classList.remove('lg-menu-open'); parkTitles(false); }
    return MENUS.length > 0;
  };
  LG.springs = { press: [16, 0.6], hoverX: [17, 0.42], hoverY: [12, 0.34], slide: [14, 0.75], drag: [40, 0.999], open: [16, 0.4] };


  /* ---------- optical parameters ----------
     Every optical quantity is a named setting read from a CSS custom property. Stage-wide ones are read on the stage
     (so tokens on :root, a theme or the stage drive them); the ones marked el:1 are also read on each glass element,
     so `style="--glass-ior:1.7"` on one button works. A data-lit-* attribute on the element still wins over both.
     Existing tokens keep their meaning and are live: --glass-refract / -magnify are the button reference values and
     --glass-frost the card reference value (other kinds scale with them), --glass-dispersion, --glass-rim-light,
     --glass-tint (offset on the kind's default tint), --light-count, --glass-squircle-exponent / -radius, --glass-shape. */
  var PARAMS = [
    { name: 'ior', css: '--glass-ior', default: 1.5, min: 1.05, max: 2.4, step: 0.01, label: 'Index of refraction', group: 'Refraction', el: 1,
      meaning: 'IOR of the glass for Snell refraction at the height-field surface, the critical angle of the TIR rim band and the Fresnel F0. Per element: data-lit-ior.' },
    { name: 'refract', css: '--glass-refract', default: 16, min: 0, max: 48, step: 1, label: 'Bevel height, px (button reference)', group: 'Refraction', el: 1,
      meaning: 'Height of the bevel above the slab for a button, in px; other kinds scale by value/16 (lens 26, knob 22, card 10, track 5). Higher = stronger inward bend at the rim. Per element: data-lit-refract (px, absolute).' },
    { name: 'bevel', css: '--glass-bevel', default: 0.92, min: 0.2, max: 1, step: 0.01, label: 'Bevel width (x corner radius)', group: 'Refraction', el: 1,
      meaning: 'Width of the curved rim band as a fraction of the corner radius (min 4px). Inside it the surface is flat.' },
    { name: 'thickness', css: '--glass-thickness', default: 2.5, min: 0, max: 24, step: 0.5, label: 'Slab thickness, px', group: 'Refraction', el: 1,
      meaning: 'Thickness of the flat slab under the bevel in px. Sets how far the ground shifts right at the rim and the Beer-Lambert path length. Per element: data-lit-thickness.' },
    { name: 'sculpt', css: '--glass-sculpt', default: 1.5, min: 1, max: 3, step: 0.05, label: 'Edge sculpt (profile exponent / 2)', group: 'Refraction',
      meaning: 'Shape of the bevel: the profile is a superellipse of exponent 2 x sculpt (1.5 = exponent 3, C2-continuous into the flat top). 1 = round dome (soft, lensy), higher = flat face with a steep rim that keeps the bend near the edge. --glass-profile (the exponent itself) is read as an alias.' },
    { name: 'magnify', css: '--glass-magnify', default: 0.06, min: 0, max: 0.3, step: 0.01, label: 'Dome magnification (button reference)', group: 'Refraction', el: 1,
      meaning: 'Paraxial magnification of the slightly domed face for a button; lens 0.1, knob 0.12 at the default. Dispersed per wavelength. Per element: data-lit-magnify.' },
    { name: 'dispersion', css: '--glass-dispersion', default: 0.32, min: 0, max: 1, step: 0.01, label: 'Dispersion', group: 'Dispersion', el: 1,
      meaning: 'Cauchy B = value x 0.1 um^2 (0.32 is about 7x crown glass, so the split reads at UI scale). The split is proportional to the local bend, so flat faces stay sharp; spectral taps only run where the split exceeds 0.35px. Per element: data-lit-dispersion.' },
    { name: 'dispersionWarm', css: '--glass-dispersion-warm', default: 0.375, min: 0, max: 1, step: 0.025, label: 'Dispersion under warm light (x)', group: 'Dispersion',
      meaning: 'Multiplier on dispersion in 1800-3000K mode (warm light has little blue, fringes would read as colour stains).' },
    { name: 'dispersionLight', css: '--glass-dispersion-light', default: 0.45, min: 0, max: 1, step: 0.025, label: 'Dispersion on light grounds (x)', group: 'Dispersion',
      meaning: 'Multiplier on dispersion in the light theme, where saturated bars on white would otherwise turn into rainbow bands at the rim.' },
    { name: 'frost', css: '--glass-frost', default: 7, min: 0, max: 24, step: 0.5, label: 'Frost blur, px (card reference)', group: 'Body', el: 1,
      meaning: 'Gaussian sigma of the analytic frost for a card in px (track 2.6 at the default; buttons/lenses clear). Exact: lights widen r^2 -> r^2+2f^2 (energy kept), bars get erf edges. Per element: data-lit-frost.' },
    { name: 'tint', css: '--glass-tint', default: 0, min: -0.4, max: 0.4, step: 0.01, label: 'Tint offset', group: 'Body', el: 1,
      meaning: 'Added to the kind\'s default body tint when the element has no data-lit-tint (+ whiter frost, - deeper smoke). Also read per element, so one glass can pin its own tint.' },
    { name: 'absorption', css: '--glass-absorption', default: 0.6, min: 0, max: 1, step: 0.05, label: 'Beer-Lambert absorption', group: 'Body',
      meaning: 'How much the body tint / colour follows the local glass thickness: 0 uniform, 1 rims almost clear. The flat label area always keeps the full tint.' },
    { name: 'depth', css: '--glass-depth', default: 1, min: 0, max: 1, step: 0.05, label: 'Glass seen through glass', group: 'Body',
      meaning: 'Strength of the 2-level composition: a refracted ray that lands inside a lower glass picks up its bend, frost and body (no second rim, soft shared edge).' },
    { name: 'rim', css: '--glass-rim-light', default: 1, min: 0, max: 2, step: 0.05, label: 'Rim light (TIR band)', group: 'Light',
      meaning: 'Edge light trapped by total internal reflection in the band where the surface tilts past the critical angle; lit by each static light\'s real direction (bright on the facing side, faint opposite), half-desaturated. Also scales Fresnel and the edge line. Per element: data-lit-rim (kind multiplier).' },
    { name: 'fresnel', css: '--glass-fresnel', default: 1, min: 0, max: 2, step: 0.05, label: 'Fresnel reflection', group: 'Light',
      meaning: 'Schlick reflection of the surroundings at grazing tilt (rim only; zero on the flat face so it never veils labels). Medium/high quality.' },
    { name: 'specular', css: '--glass-specular', default: 0.5, min: 0, max: 2, step: 0.05, label: 'Specular highlight', group: 'Light',
      meaning: 'Blinn-Phong highlight of each static light from its real 3D position (see --light-height), on the bevel only and only on bevels deeper than ~12px (small controls get the rim glint instead). Half-desaturated.' },
    { name: 'shininess', css: '--glass-shininess', default: 90, min: 4, max: 256, step: 1, label: 'Highlight sharpness', group: 'Light',
      meaning: 'Blinn-Phong exponent; higher = smaller, sharper highlight.' },
    { name: 'caustics', css: '--glass-caustics', default: 0.6, min: 0, max: 1.5, step: 0.05, label: 'Caustic focusing', group: 'Light', el: 1,
      meaning: 'Mix of the caustic gain 1/|det J| of the refraction map (J from the bend gradient and the outline curvature). Applied to the light field only, never to bars; off on bevels under ~18px and faded in up to ~36px. Per element: data-lit-caustics.' },
    { name: 'causticMax', css: '--glass-caustic-max', default: 1.5, min: 1, max: 4, step: 0.1, label: 'Caustic gain limit', group: 'Light',
      meaning: 'Upper clamp of the caustic gain (lower clamp 0.55).' },
    { name: 'edgeLine', css: '--glass-edge-line', default: 1, min: 0, max: 2, step: 0.05, label: 'Inner edge line', group: 'Edge',
      meaning: 'Crisp 1px polished-edge line ~1.6px inside the rim, neutral white, a little brighter where the rim is lit.' },
    { name: 'edgeShade', css: '--glass-edge-shade', default: 1, min: 0, max: 2, step: 0.05, label: 'Edge shade + contact line', group: 'Edge',
      meaning: 'Soft dark shade on the last ~1px of the rim and a thin colourless contact line just outside it (never a glow).' },
    { name: 'labelGuard', css: '--glass-label-guard', default: 1, min: 1, max: 2, step: 0.05, label: 'Label guard (dark theme)', group: 'Body',
      meaning: 'Dark theme, glass that carries text only, and only around the text itself (the label box plus a soft ~18px feather): a soft highlight knee on the light seen through the body, so a bright light passing behind a label cannot wash it out. Light below the legibility limit is unchanged; higher values lower the limit (limit / value). It cannot be turned off: 1 is the legibility floor.' },
    { name: 'shadow', css: '--glass-shadow', default: 1, min: 0, max: 2, step: 0.05, label: 'Contact shadow', group: 'Edge',
      meaning: 'Neutral soft shadow below each glass on the ground, and on lower glass under floating glass.' },
    { name: 'lightIntensity', css: '--light-intensity', default: 1, min: 0, max: 1.1, step: 0.05, label: 'Light intensity', group: 'Lights',
      meaning: 'Multiplier on the static and pointer lights (bars and emit bars are not affected).' },
    { name: 'lightHeight', css: '--light-height', default: 0.7, min: 0.1, max: 3, step: 0.05, label: 'Light height (x light radius)', group: 'Lights',
      meaning: 'Height of each light above the ground, as a multiple of its radius; positions the specular highlight on the bevel.' },
    { name: 'lightCount', css: '--light-count', default: 5, min: 0, max: 6, step: 1, label: 'Number of lights', group: 'Lights',
      meaning: 'Number of static lights fixed to the viewport (the pointer light is extra).' },
    { name: 'pointerLight', css: '--light-pointer', default: 0, min: 0, max: 1, step: 0.05, label: 'Pointer light', group: 'Lights',
      meaning: 'Strength of an extra light that follows the pointer over a stage. 0 (default) is off: a playful effect for demos, not for everyday apps.' },
    { name: 'squircleExponent', css: '--glass-squircle-exponent', default: 3, min: 2, max: 6, step: 0.5, label: 'Squircle exponent', group: 'Shape',
      meaning: 'Superellipse exponent of squircle corners (data-lit-shape / --glass-shape = squircle).' },
    { name: 'squircleRadius', css: '--glass-squircle-radius', default: 1.5, min: 1, max: 2.5, step: 0.05, label: 'Squircle corner (x radius)', group: 'Shape',
      meaning: 'Squircle corner size as a multiple of the CSS border radius (clamped to the half-size).' },
    { name: 'quality', css: '--glass-quality', default: 2, min: -1, max: 2, step: 1, label: 'Quality', group: 'Performance',
      meaning: '2 high (6 spectral taps, glass-on-glass, Fresnel, DPR cap 1.75), 1 medium (3 taps, DPR 1.5), 0 low (1 tap, no glass-on-glass / Fresnel, DPR 1), -1 auto: GPU-timed (EXT_disjoint_timer_query_webgl2), steps down when the glass pass costs > 8ms and back up when there is headroom; without the timer it stays high. Also accepts high/medium/low/auto.' }
  ];
  LG.params = PARAMS.map(function (p) { return { name: p.name, css: p.css, default: p.default, min: p.min, max: p.max, step: p.step, label: p.label, group: p.group, meaning: p.meaning }; });
  function readParams(cs, only) {
    var o = {};
    PARAMS.forEach(function (p) {
      if (only && !p.el) return;
      var raw = cs.getPropertyValue(p.css).trim().toLowerCase(), v = parseFloat(raw);
      if (p.name === 'quality' && /^(auto|high|medium|low)$/.test(raw)) v = { auto: -1, low: 0, medium: 1, high: 2 }[raw];
      if (p.name === 'sculpt' && !raw) { var pr = parseFloat(cs.getPropertyValue('--glass-profile')); if (isFinite(pr)) v = pr / 2; }
      if (isFinite(v)) { v = Math.max(p.min, Math.min(p.max, v)); v = Math.max(p.min, Math.min(p.max, p.min + Math.round((v - p.min) / p.step) * p.step)); }
      o[p.name] = isFinite(v) ? v : p.default;
    });
    return o;
  }

  /* ---------- shader ----------
     Optics model (every effect stays inside its glass shape; nothing glows outside it):
     - Height field: each glass is a flat slab (thickness T) with a superellipse bevel of height H over a band of width
       bevel x radius. Exponent 2 x sculpt (3 by default) makes the bevel C2-continuous into the flat top, so there is
       no frame line. A vertical view ray is refracted by Snell's law at the surface and the ground is seen displaced
       INWARD by h * tan(alpha - theta_t), as through a real convex rim.
     - Dispersion: Cauchy IOR per wavelength, n(l) = ior + B (1/l^2 - 1/0.589^2). The displacement is linear in n
       between the extreme wavelengths, so only 2 Snell evaluations are needed; 3 or 6 wavelength taps (quality tier)
       are weighted to linear sRGB, and only where the colour split exceeds 0.35px (flat faces take 1 tap).
     - Caustics: gain 1/|det J| of q = p - n D(t), J_nn = 1 + D', J_tt = 1 - D kappa (kappa: SDF Laplacian, same 4 taps
       as the normal). Light field only, never bars; gated off on small bevels.
     - Analytic frost: the light field is a sum of Gaussians and bars are boxes, so blur is exact: r^2 -> r^2+2f^2
       (energy kept) and erf edges. No frost: the bar code is the baseline's, pixel for pixel.
     - Body: Beer-Lambert. Smoke / frost / data-lit-color follow the local thickness (rims clearer, label area full).
       data-lit-color is coloured glass: pastel transmission on light grounds, deep coloured smoke on dark.
     - Glass on glass: a refracted ray that lands in a lower glass takes that glass's bend, frost and body (one level,
       soft shared edge, no second rim), so a knob over a track shows frosted track, not a double outline.
     - Rim: total-internal-reflection band past the critical angle, lit from each static light's real direction
       (bright on the facing side), half-desaturated; grazing Schlick Fresnel; Blinn-Phong specular from each light's 3D
       position on deep bevels only; crisp inner edge line + soft edge shade + colourless contact line just outside. */
  var VS = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var MAXS = 16, MAXB = 16;
  var FS = [
    '#version 300 es',
    'precision highp float;out vec4 O;',
    'uniform vec2 uRes;uniform float uDpr;uniform vec3 uGround;uniform vec3 uGround2;uniform float uExp;uniform float uLM;uniform vec2 uView;',
    'uniform int uNL;uniform vec4 uL[7];uniform vec3 uLC[7];',
    'uniform int uNS;uniform vec4 uS[16];uniform vec4 uSB[16];uniform vec4 uSC[16];uniform vec4 uSD[16];uniform vec4 uSE[16];uniform vec4 uST[16];',
    'uniform int uNB;uniform vec4 uB[16];uniform vec4 uBC[16];uniform vec2 uBX[16];',
    // uP[0] profile exponent, absorption, depth, light height | uP[1] fresnel, specular, shininess, caustic max
    // uP[2] rim, shadow, edge line, edge shade | uP[3] squircle exponent, label guard, -, -
    'uniform vec4 uP[4];uniform int uQ;',
    'const vec3 W6[6]=vec3[6](vec3(.035,0.,.388),vec3(0.,.016,.597),vec3(0.,.474,.015),vec3(.198,.495,0.),vec3(.615,.015,0.),vec3(.152,0.,0.));',
    'const vec3 W3[3]=vec3[3](vec3(.035,.016,.985),vec3(.198,.969,.015),vec3(.767,.015,0.));',
    'float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}',
    'float sdb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}',
    'float n4(vec2 q){q=max(q,0.);float m=max(q.x,q.y);if(m<=0.)return 0.;float e=uP[3].x;q/=m;return m*pow(pow(q.x,e)+pow(q.y,e),1./e);}',
    'float sds(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return n4(q)+min(max(q.x,q.y),0.)-r;}',
    'float sd(int i,vec2 p){float r=min(uSB[i].x,min(uS[i].z,uS[i].w));return mod(uSC[i].w,2.)>.5?sds(p,uS[i].zw,r):sdb(p,uS[i].zw,r);}',
    // outline curvature of the level set through pc, per px. Rounded box: analytic 1/(distance to the corner centre),
    // blended over +-r/2 across the corner/side junction so the caustic gain has no seam where a pill's cap meets its
    // straight part (the true curvature jumps there). Squircle corners are already curvature-continuous: 1px Laplacian.
    'float kapS(int i,vec2 pc,float fd){if(mod(uSC[i].w,2.)>.5)return clamp(fd,0.,.5);float r=min(uSB[i].x,min(uS[i].z,uS[i].w));vec2 q=abs(pc)-uS[i].zw+r;float w=max(.5*r,2.);',
    ' float bl=(uS[i].z-r>.5?smoothstep(-w,w,q.x):1.)*(uS[i].w-r>.5?smoothstep(-w,w,q.y):1.);return clamp(bl/max(length(max(q,vec2(0.))),1.),0.,.5);}',
    'float ef(float x){x=clamp(x,-3.,3.);return tanh(1.1284*x+.1009*x*x*x);}', // erf
    'float cov1(float x,float w,float f){float k=.7071/f;return .5*(ef((w-x)*k)+ef((w+x)*k));}', // box * gaussian
    'vec3 lights(vec2 p,float f){vec3 c=vec3(0);float f2=2.*f*f;for(int i=0;i<7;i++){if(i>=uNL)break;vec2 d=p-uL[i].xy;float r2=uL[i].z*uL[i].z;float dd=dot(d,d);',
    ' float R1=r2+f2,R2=r2*.05+f2;c+=uLC[i]*uL[i].w*(exp(-dd/R1)*.3*r2/R1+exp(-dd/R2)*1.3*r2*.05/R2);}return c;}',
    'vec3 tintL(vec2 p,vec3 c,float f,float g){float f2=2.*f*f;for(int i=0;i<7;i++){if(i>=uNL)break;vec2 d=p-uL[i].xy;float r2=uL[i].z*uL[i].z*1.8225;float dd=dot(d,d);vec3 lc=uLC[i]/max(max(uLC[i].r,max(uLC[i].g,uLC[i].b)),1e-3);',
    ' float R1=r2+f2,R2=r2*.06+f2;float a=uL[i].w*g*(exp(-dd/R1)*.5*r2/R1+exp(-dd/R2)*.35*r2*.06/R2);c=mix(c,c*lc*1.02,clamp(a,0.,.62));}return c;}',
    'vec3 bars(vec2 p,vec3 c,float f){float s=uDpr;for(int i=0;i<16;i++){if(i>=uNB)break;vec2 bp=p-uB[i].xy;vec2 bb=abs(bp)-uB[i].zw;float ty=uBX[i].y;',
    ' if(max(bb.x,bb.y)>(ty>1.5?26.*s:(ty>.5?48.*s:2.))+3.*f)continue;float d=sdb(bp,uB[i].zw,uBX[i].x);',
    ' float a=f<.5?clamp(.5-d,0.,1.):cov1(bp.x,uB[i].z,f)*cov1(bp.y,uB[i].w,f);float gw=7.*s+f;float gl=exp(-max(d,0.)/gw)*7.*s/gw;',
    ' if(ty>1.5){if(uLM<.5)c*=1.-.8*(1.-smoothstep(-4.*s-f,22.*s+f,d));}else if(ty>.5){if(uLM>.5){c=mix(c,uBC[i].rgb,a*.85);c=mix(c,c*uBC[i].rgb,gl*.2);}else{c+=uBC[i].rgb*a*1.05+uBC[i].rgb*gl*.24;}}else{c=mix(c,uBC[i].rgb,a*uBC[i].a);}}return c;}',
    'vec3 ground(vec2 p){return mix(uGround,uGround2,clamp((p.y+uView.x)/uView.y,0.,1.));}', // gradient fixed to the viewport
    // ground seen at p: f frost sigma, g caustic gain on the light field (never on bars)
    'vec3 bgF(vec2 p,float f,float g){return bars(p,uLM>.5?tintL(p,ground(p),f,sqrt(g)):ground(p)+lights(p,f)*g,f);}',
    // neutral contact shadow + colourless contact line just outside each shape from index `from` up
    'vec3 shade(vec2 p,vec3 c,int from,float k){float s=uDpr;float ke=uP[2].w*(uLM>.5?.07:.2);if(k<=0.&&ke<=0.)return c;for(int i=0;i<16;i++){if(i>=uNS)break;if(i<from)continue;vec2 cp=p-uS[i].xy;vec2 a=abs(cp-vec2(0.,9.*s))-uS[i].zw;if(max(a.x,a.y)>64.*s)continue;',
    ' float d=sd(i,cp);if(d<=0.)continue;float ds=sd(i,cp-vec2(0.,9.*s));c*=(1.-k*exp(-max(ds,0.)/(12.*s)))*(1.-ke*exp(-d/(1.3*s)));}return c;}',
    'vec2 nrm(int i,vec2 lp){vec2 e=vec2(1.,0.);vec2 g=vec2(sd(i,lp+e)-sd(i,lp-e),sd(i,lp+e.yx)-sd(i,lp-e.yx));return g/max(length(g),1e-4);}',
    // bevel profile at depth fraction x (0 rim .. 1 flat top): (height, slope)
    'vec2 prof(float x,float T,float H,float B){float pw=uP[0].x;float u=max(1.-clamp(x,0.,1.),1e-4);float v=max(1.-pow(u,pw),1e-6);float rt=pow(v,1./pw);return vec2(T+H*rt,H/B*pow(u,pw-1.)*rt/v);}',
    // ground displacement (inward) through the glass for index n: h * tan(alpha - theta_t)
    'float disp(vec2 hs,float n){float sl=hs.y;float sa=sl*inversesqrt(1.+sl*sl);float st=sa/n;float tt=st*inversesqrt(max(1.-st*st,1e-4));return hs.x*(sl-tt)/(1.+sl*tt);}',
    'float bev(int i){float r=min(uSB[i].x,min(uS[i].z,uS[i].w));return max(r*uSD[i].w,4.*uDpr);}',
    // body: Beer-Lambert tint of glass j at relative thickness th (1 = full)
    'vec3 body(vec3 col,int j,float th){float tn=uSB[j].w;vec4 gc=uSE[j];',
    ' if(gc.a>0.){col*=pow(max(gc.rgb,vec3(1e-3)),vec3(gc.a*th));',
    '  return uLM>.5?mix(col,gc.rgb,clamp(tn,0.,1.)*.6*th):col*(1.-.5*th)+gc.rgb*.03*th;}',
    ' return tn>=0.?mix(col,uLM>.5?vec3(1.):vec3(.86,.87,.9),1.-pow(1.-min(tn,.999),th)):mix(col,vec3(.003),1.-pow(1.+max(tn,-.999),th));}',
    'struct Lw{int j;vec2 o;float f;float cov;float th;};',
    // the topmost glass below shape i that contains k: its bend, frost and body (no rim: a soft shared edge, no second outline)
    'Lw lower(int i,vec2 k){Lw L;L.j=-1;L.o=vec2(0);L.f=0.;L.cov=0.;L.th=1.;float s=uDpr;',
    ' if(uQ<1||uP[0].z<.001)return L;',
    ' for(int m=1;m<16;m++){int j=i-m;if(j<0)break;vec2 lp=k-uS[j].xy;vec2 a=abs(lp)-uS[j].zw;if(max(a.x,a.y)>3.*s)continue;float d=sd(j,lp);if(d>=2.5*s)continue;',
    '  L.j=j;L.cov=(1.-smoothstep(-2.5*s,2.5*s,d))*uP[0].z;vec2 n=nrm(j,lp);float B=bev(j);float T=uSD[j].y*s,H=uSB[j].y*s;vec2 hs=prof(-d/B,T,H,B);',
    '  L.o=-n*disp(hs,uSD[j].x)*smoothstep(2.5*s,-1.*s,d)-lp*uSC[j].y;L.f=uSB[j].z*s;L.th=mix(1.,hs.x/max(T+H,1e-3),uP[0].y);break;}',
    ' return L;}',
    'vec3 thru(vec2 k,float f,float g,Lw L){if(L.cov<=0.)return bgF(k,f,g);vec3 c=body(bgF(k+L.o,sqrt(f*f+L.f*L.f),g),L.j,L.th);return L.cov<.999?mix(bgF(k,f,g),c,L.cov):c;}',
    'float band(float sa,float eta){float c=1./eta;return pow(clamp((sa-c)/(1.-c),0.,1.),3.);}', // TIR zone: tilt beyond the critical angle
    'vec3 glass(vec2 p,int i,float d){float s=uDpr;vec2 c=uS[i].xy,pc=p-c;',
    ' float xp=sd(i,pc+vec2(1.,0.)),xm=sd(i,pc-vec2(1.,0.)),yp=sd(i,pc+vec2(0.,1.)),ym=sd(i,pc-vec2(0.,1.));',
    ' vec2 g=vec2(xp-xm,yp-ym);vec2 n=g/max(length(g),1e-4);float kap=kapS(i,pc,xp+xm+yp+ym-4.*d);',
    ' float ior=uSD[i].x,cB=uSC[i].x,T=uSD[i].y*s,H=uSB[i].y*s;float B=bev(i);float x=clamp(-d/B,0.,1.);',
    ' vec2 hs=prof(x,T,H,B);float hc=T+H;float edge=1.-sqrt(1.-(1.-x)*(1.-x));',
    ' float D=disp(hs,ior);float Dp=(disp(prof(x+.5/B,T,H,B),ior)-D)*2.;',
    // caustic gain 1/|det J|, light only, faded in on bevels 18..36px
    ' float det=(1.+Dp)*(1.-D*kap);float gn=mix(1.,clamp(1./max(abs(det),1e-3),.55,uP[1].w),uSD[i].z*smoothstep(18.*s,36.*s,B));',
    ' float mag=uSC[i].y,fr=uSB[i].z*s;',
    ' float nb=ior+cB*2.773,nr=ior-cB*.6;float Db=disp(hs,nb),Dr=disp(hs,nr);', // Cauchy at 420 / 660 nm
    ' float mk=mag/max(1.-1./ior,.05);float spread=abs(Db-Dr)+abs(mk*(1./nr-1./nb))*length(pc);',
    // a knob over its track sees the track's frost at a third: a bar behind the knob stays a bar, not a colour blush
    ' vec2 q0=c+pc*(1.-mag)-n*D;Lw L=lower(i,q0);if(uSC[i].w>3.5)L.f*=.35;',
    ' int N=uQ>=2?6:(uQ==1?3:1);if(spread<.35||fr>2.*s)N=1;vec3 col;',
    ' if(N==1)col=thru(q0,fr,gn,L);',
    ' else{col=vec3(0);for(int k=0;k<6;k++){if(k>=N)break;float wl=N==6?.42+.048*float(k):.42+.12*float(k);float nk=ior+cB*(1./(wl*wl)-2.896);float w=(nk-nr)/max(nb-nr,1e-5);',
    '  col+=thru(c+pc*(1.-mk*(1.-1./nk))-n*mix(Dr,Db,w),fr,gn,L)*(N==6?W6[k]:W3[k]);}}',
    ' col=body(col,i,mix(1.,hs.x/max(hc,1e-3),uP[0].y));',
    ' if(uLM>.5)col*=1.-.1*pow(edge,2.2);else if(uST[i].z>0.){float tm=1.-smoothstep(0.,18.*s,sdb(p-uST[i].xy,uST[i].zw,6.*s));',
    '  float Lc=lum(col),Lm=.085/max(uP[3].y,1.);if(tm>0.&&Lc>.02*Lm){float x=Lc/Lm;col*=mix(1.,(x<.4?x:.4+.6*tanh((x-.4)/.6))/x,tm);}}',
    ' vec3 N3=normalize(vec3(n*hs.y,1.));float ci=N3.z;float sa=sqrt(max(1.-ci*ci,0.));float rimK=uSC[i].z*uP[2].x;',
    ' vec3 rim=vec3(0),spc=vec3(0);for(int j=0;j<7;j++){if(j>=uNL)break;vec2 tl=uL[j].xy-p;float dl=length(tl);vec2 l=tl/max(dl,1.);float z=uL[j].z;float fall=uL[j].w*exp(-dl*dl/(z*z*5.76));',
    '  float fd=dot(n,l);rim+=uLC[j]*fall*(pow(max(fd,0.),1.5)+.12*fd*fd*step(fd,0.));',
    '  vec3 Hh=normalize(normalize(vec3(tl,z*uP[0].w))+vec3(0.,0.,1.));spc+=uLC[j]*fall*pow(max(dot(N3,Hh),0.),uP[1].z);}',
    ' rim=mix(vec3(lum(rim)),rim,.6);spc=mix(vec3(lum(spc)),spc,.5)*smoothstep(.05,.4,sa)*smoothstep(20.*s,40.*s,B)*uP[1].y;',
    ' float bd=band(sa,ior);float nk=1.-.5*L.cov;',
    ' if(uLM>.5){vec3 rn=rim/max(max(rim.r,max(rim.g,rim.b)),1e-3);col=mix(col,col*rn*1.05,clamp(max(max(rim.r,rim.g),rim.b)*(pow(edge,3.)*1.4+bd*.6)*rimK,0.,.6));}else{col+=rim*(pow(edge,3.5)*1.4+bd*.8*nk)*rimK;}',
    ' if(uQ>=1&&uP[1].x>0.){float F0=pow((ior-1.)/(ior+1.),2.);float F=(1.-F0)*pow(1.-ci,5.);vec3 env=bgF(p+n*16.*s,3.*s,1.);if(uLM>.5)col=mix(col,max(col,env*1.04),clamp((F*.7+pow(edge,4.)*.6)*rimK*nk*uP[1].x,0.,1.));else col+=env*F*.3*rimK*nk*uP[1].x;}', // grazing Fresnel (Schlick)
    ' col+=spc*(uLM>.5?.4:1.);',
    ' col+=vec3(1.)*pow(edge,7.)*max(-n.y,0.)*(uLM>.5?.4:.16)*rimK*min(uP[1].y*2.,1.);', // sky sheen on the upper rim
    // polished edge: crisp inner line, soft edge shade
    ' float line=exp(-pow((d+1.6*s)/(.6*s),2.));float shd=smoothstep(-1.2*s,0.,d);float eL=uP[2].z*rimK*nk;',
    ' if(uLM>.5){col*=1.-.16*shd*uP[2].w*rimK;col=mix(col,vec3(1.),line*.75*eL);}',
    ' else{col+=(vec3(.9,.93,1.)*.1*nk+rim*.3)*line*eL*(.55*nk+(1.-.55*nk)*min(lum(rim),1.));col*=1.-.45*shd*uP[2].w;}',
    ' return uLM>.5?col:col*.97+.01;}',
    'void main(){vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);',
    ' int top=-1,sec=-1;float dt=1e9,ds=1e9;',
    ' for(int m=0;m<16;m++){int i=uNS-1-m;if(i<0)break;vec2 lp=p-uS[i].xy;vec2 a=abs(lp)-uS[i].zw;if(max(a.x,a.y)>1.)continue;float d=sd(i,lp);if(d>=1.)continue;',
    '  if(top<0){top=i;dt=d;if(d<-.5)break;}else{sec=i;ds=d;break;}}',
    ' float ks=(uLM>.5?.16:.4)*uP[2].y;vec3 col;',
    ' if(top<0)col=shade(p,bgF(p,0.,1.),0,ks);',
    ' else{col=glass(p,top,dt);float kc=clamp(.5-dt,0.,1.);',
    '  if(kc<1.){vec3 u=shade(p,bgF(p,0.,1.),0,ks);if(sec>=0)u=mix(u,glass(p,sec,ds),clamp(.5-ds,0.,1.));col=mix(u,col,kc);}',
    '  col=shade(p,col,top+1,ks*.6);}', // glass floating above this glass casts a soft neutral contact shadow on it
    ' col=uLM>.5?clamp(col,0.,1.):1.-exp(-col*uExp);O=vec4(pow(col,vec3(1./2.2)),1.);}'
  ].join('\n');

  // Default body tint by kind: light theme frosts glass that carries text a little; dark theme smokes it, so labels hold
  // contrast over bright light. As in the baseline, a lens's positive tint reads as its smoke in dark mode. Everything
  // else from data-lit-tint wins as written; coloured glass (data-lit-color) carries its own legibility.
  function tintOf(n, d, lm, off) {
    var k = n.getAttribute('data-lit'), def = TINT[lm ? 'light' : 'dark'][k] || 0;
    if (!lm && k === 'button' && n.offsetHeight < 36) def -= 0.14; // small buttons: more rim per pixel of label, so more smoke
    if (d.litTint == null || d.litTint === '') {
      var t0 = def + off;
      if (hasText(n) && !d.litColor) t0 = lm ? Math.max(0.2, t0) : Math.min(-0.5, t0); // legibility band: a setting cannot thin text glass past it
      return Math.max(-0.97, Math.min(1, t0));
    }
    var t = +d.litTint; return (!lm && k === 'lens' && t > 0) ? def : t;
  }
  var TINT = { light: { button: 0.3, card: 0.45, track: 0.35 }, dark: { button: -0.7, card: -0.55, track: -0.68, lens: -0.78 } };
  var KIND = { // bevel height px (at --glass-refract 16), frost px (at --glass-frost 7), magnify (at --glass-magnify 0.06), rim
    button: [16, 0, 0.06, 1], lens: [26, 0, 0.1, 1.1], track: [5, 2.6, 0, 0.55], card: [10, 7, 0, 0.8], knob: [22, 0, 0.12, 1.1]
  };
  // union box of an element's visible text, relative to its border box (css px), or null
  function textBox(n, r) {
    var w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), t, b = null, rg = document.createRange();
    while ((t = w.nextNode())) {
      if (!/\S/.test(t.textContent)) continue; rg.selectNodeContents(t);
      var rs = rg.getClientRects();
      for (var i = 0; i < rs.length; i++) { var q = rs[i]; if (!q.width || !q.height) continue;
        var x0 = q.left - r.left, y0 = q.top - r.top, x1 = q.right - r.left, y1 = q.bottom - r.top;
        b = b ? [Math.min(b[0], x0), Math.min(b[1], y0), Math.max(b[2], x1), Math.max(b[3], y1)] : [x0, y0, x1, y1]; }
    }
    if (b) { b[0] = Math.max(b[0], -6); b[1] = Math.max(b[1], -6); b[2] = Math.min(b[2], r.width + 6); b[3] = Math.min(b[3], r.height + 6); }
    return b;
  }
  function hasText(n) { if (n.__lgTx == null || n.__lgTg !== n.__lgG) { n.__lgTx = /\S/.test(n.textContent || ''); n.__lgTg = n.__lgG; } return n.__lgTx; }
  function num(v, f) { return v == null || v === '' || isNaN(+v) ? f : +v; }
  // per-element data-lit-* numbers: clamped to the schema's bottom end (and a generous top), like the CSS path
  function numP(v, name, f) { var p = BYP[name], x = num(v, f); return p ? Math.max(p.min, Math.min(Math.max(p.max, p.hi || 0), x)) : x; }
  var BYP = {}; PARAMS.forEach(function (p) { BYP[p.name] = p; });
  BYP.refract = Object.assign({}, BYP.refract, { hi: 96 }); BYP.thickness = Object.assign({}, BYP.thickness, { hi: 48 });
  BYP.rim = { min: 0, max: 4 }; BYP.magnify = Object.assign({}, BYP.magnify, { max: 0.6 });
  /* Hidden rim band of a magnifying glass (lens / knob): the ground within D_max + R x magnify of the outline is not seen
     through the glass at all. Past ~a fifth of the half-size a bar near the edge vanishes and the glass reads as an
     opaque tile, so when the preset geometry would exceed that, the bevel height and magnification are scaled down. */
  function profJ(x, T, H, B, pw) { var u = Math.max(1 - Math.min(1, Math.max(0, x)), 1e-4), v = Math.max(1 - Math.pow(u, pw), 1e-6), rt = Math.pow(v, 1 / pw); return [T + H * rt, H / B * Math.pow(u, pw - 1) * rt / v]; }
  function dispJ(hs, n) { var sl = hs[1], sa = sl / Math.sqrt(1 + sl * sl), st = sa / n, tt = st / Math.sqrt(Math.max(1 - st * st, 1e-4)); return hs[0] * (sl - tt) / (1 + sl * tt); }
  var DMX = {}, DMXn = 0;
  function dmax(T, H, B, n, pw) {
    var k = [T, H, B, n, pw].map(function (v) { return Math.round(v * 20); }).join(); if (DMX[k] != null) return DMX[k];
    var m = 0; for (var i = 1; i <= 24; i++) m = Math.max(m, dispJ(profJ(i / 24 * 0.7, T, H, B, pw), n));
    if (++DMXn > 4000) { DMX = {}; DMXn = 0; } return (DMX[k] = m);
  }

  /* ---------- theme choices: light mode, stage ground, glass shape ----------
     Three discrete settings that used to be per-card switches. Each stage resolves them in this order (strongest first):
       1. an author attribute on the stage: data-light="warm|spectrum", data-lit-shape="pill|squircle", class
          is-gradient / is-solid (kept for authors; a bare data-light only marks the stage and pins nothing);
       2. the CSS custom property on the stage or any ancestor (a theme, a page section): --light-mode, --stage-ground,
          --glass-shape;
       3. the saved root choice (LitGlass.configure / the settings panel write inline style on <html>);
       4. the token default (tokens.json, glass family: light-mode, stage-ground, glass-shape), else warm / solid / squircle.
     (2-4 are one getComputedStyle read: the cascade already orders them.) The resolved values are reflected on the stage
     as data-light-mode, data-stage-ground and data-glass-shape (read-only, for CSS); when one changes the stage gets
     lit:mode, lit:ground or lit:shape. */
  var CHOICES = [
    { name: 'lightMode', css: '--light-mode', default: 'warm', options: ['warm', 'spectrum'], words: ['1800–3000K', 'Spectrum'], out: 'data-light-mode', ev: 'lit:mode',
      label: 'Light', group: 'Theme', meaning: 'Light behind every stage: warm whites between 1800K and 3000K, or an RGB spectrum. data-light="warm|spectrum" on a stage pins it.' },
    { name: 'stageGround', css: '--stage-ground', default: 'solid', options: ['solid', 'gradient'], words: ['Solid', 'Gradient'], out: 'data-stage-ground', ev: 'lit:ground',
      label: 'Ground', group: 'Theme', meaning: 'Stage ground: the plain lit-ground, or the soft lit-gradient-top to lit-gradient-bottom blend. Class is-gradient / is-solid on a stage pins it; is-night and is-mist still force their own grounds.' },
    { name: 'shape', css: '--glass-shape', default: 'squircle', options: ['pill', 'squircle'], words: ['Pill', 'Squircle'], out: 'data-glass-shape', ev: 'lit:shape',
      label: 'Shape', group: 'Theme', meaning: 'Shape of every glass body: pill (circular ends) or squircle (superellipse corners). data-lit-shape on a stage or on one element pins it.' }
  ];
  var CH = {}; CHOICES.forEach(function (c) { CH[c.name] = c; CH[c.css] = c; CH[c.css.slice(2)] = c; });
  CH.ground = CH.stageGround; CH.light = CH.lightMode; // short aliases accepted by configure
  function choiceKey(k) { var c = CH[k]; return c ? c.name : null; }
  function choiceVal(c, v) { v = v == null ? '' : String(v).trim().toLowerCase(); return c.options.indexOf(v) >= 0 ? v : null; }
  function authorChoice(el, c) {
    if (!el || !el.getAttribute) return null;
    if (c.name === 'lightMode') return choiceVal(c, el.getAttribute('data-light'));
    if (c.name === 'shape') return choiceVal(c, el.getAttribute('data-lit-shape'));
    if (el.classList.contains('is-gradient')) return 'gradient';
    if (el.classList.contains('is-solid')) return 'solid';
    return null;
  }
  // Resolved theme choices of an element (a stage, or <html> for the page-level choice).
  function themeOf(el, cs) {
    var o = {}; el = el || root(); cs = cs || getComputedStyle(el);
    CHOICES.forEach(function (c) { o[c.name] = authorChoice(el, c) || choiceVal(c, cs.getPropertyValue(c.css)) || c.default; });
    return o;
  }
  function isStage(el) { return el && el.nodeType === 1 && el.matches && el.matches('.lg-stage,[data-lit-stage]'); }
  // Write the resolved choices on a stage; fire lit:* for each one that changed. Returns the resolved values.
  function syncTheme(el) {
    if (!el || !el.setAttribute) return null;
    var t = themeOf(el), prev = el.__lgTheme || {}, changed = [];
    CHOICES.forEach(function (c) { if (el.getAttribute(c.out) !== t[c.name]) el.setAttribute(c.out, t[c.name]); if (prev[c.name] !== t[c.name]) changed.push(c); });
    el.__lgTheme = t;
    if (!el.__lgThemeMO && 'MutationObserver' in window) { // an author attribute changed at runtime (data-light, data-lit-shape, class)
      (el.__lgThemeMO = new MutationObserver(function () { syncTheme(el); })).observe(el, { attributes: true, attributeFilter: ['data-light', 'data-lit-shape', 'class'] });
    }
    if (prev.lightMode) changed.forEach(function (c) { try { el.dispatchEvent(new CustomEvent(c.ev, { detail: t[c.name] })); } catch (e) { /* old browser */ } });
    return t;
  }
  function syncAllThemes() { if (document.querySelectorAll) [].forEach.call(document.querySelectorAll('.lg-stage,[data-lit-stage]'), syncTheme); }
  LG.theme = function (el) { return el && el !== root() && isStage(el) ? (el.__lgTheme || syncTheme(el)) : themeOf(el || root()); };
  LG.syncTheme = function (el) { if (el) return syncTheme(el); syncAllThemes(); return themeOf(root()); };
  LG.params = LG.params.concat(CHOICES.map(function (c) { return { name: c.name, css: c.css, default: c.default, options: c.options.slice(), type: 'choice', label: c.label, group: c.group, meaning: c.meaning }; }));
  LG.choices = CHOICES.map(function (c) { return { name: c.name, css: c.css, default: c.default, options: c.options.slice(), words: c.words.slice(), label: c.label, group: c.group, meaning: c.meaning }; });
  // Stages that are never mounted (CSS material only) still get the resolved attributes.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', syncAllThemes); else setTimeout(syncAllThemes, 0);
  // A theme class or style changed at runtime on <html>, <body>, a page section or a stage itself: re-resolve every
  // stage (throttled). Changes inside a stage are the components' own and are skipped; a stage's own author attributes
  // are watched by syncTheme.
  var themeT = 0;
  function queueSync() { if (!themeT) themeT = setTimeout(function () { themeT = 0; syncAllThemes(); }, 50); }
  if ('MutationObserver' in window) new MutationObserver(function (recs) {
    for (var i = 0; i < recs.length; i++) { var t = recs[i].target, pe = t.parentElement; if (!pe || !pe.closest('.lg-stage,[data-lit-stage]')) { queueSync(); return; } }
  }).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['data-theme', 'class', 'style'] });

  /* ---------- stage ---------- */
  var STAGES = [];
  var UNIFORMS = ['uRes', 'uDpr', 'uView', 'uGround', 'uGround2', 'uExp', 'uLM', 'uNL', 'uL', 'uLC', 'uNS', 'uS', 'uSB', 'uSC', 'uSD', 'uSE', 'uST', 'uNB', 'uB', 'uBC', 'uBX', 'uP', 'uQ'];
  var DPR_CAP = [1, 1.25, 1.5]; // per quality tier (perf: the high tier was 1.75; the glass is smooth, 1.5 keeps rims crisp)
  var IDLE_RELEASE = 2500; // ms a stage may sit idle before it hands its WebGL context back (a snapshot keeps its picture)
  var MAX_LIVE = 4; // live WebGL contexts per document; past it the stage idle longest hands its context back first
  var GPU_BUDGET = 8; // ms of GPU time per frame for one stage's glass pass (auto quality)
  LG.stage = function (el, opts) {
    opts = opts || {};
    if (el.__lit) return el.__lit;
    syncTheme(el);
    var cv = null, gl = null, LX = null, U = {}, lost = false, released = false, dead = 0, asked = 0, tq = null, queries = [], KP = null, pend = null, snap = null;
    // Builds program + buffers; runs again after a lost context is restored or a new one is acquired.
    // perf: with KHR_parallel_shader_compile the shaders compile off the GPU process's main thread and nothing waits on
    // them (no COMPILE_STATUS / LINK_STATUS query until COMPLETION_STATUS_KHR says done): a compile never stalls the
    // whole browser's compositing. Until then the stage keeps its snapshot (or the CSS material on first load).
    function setup() {
      var pr = gl.createProgram(), shs = [];
      [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (x) { var h = gl.createShader(x[0]); gl.shaderSource(h, x[1]); gl.compileShader(h); gl.attachShader(pr, h); shs.push(h); });
      gl.linkProgram(pr); pr.__sh = shs;
      KP = gl.getExtension('KHR_parallel_shader_compile');
      if (KP) { pend = pr; return true; }
      return ready(pr);
    }
    function ready(pr) {
      pend = null;
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
        if (!gl.isContextLost()) pr.__sh.forEach(function (h) { if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.warn('LitGlass:', gl.getShaderInfoLog(h)); });
        return false;
      }
      gl.useProgram(pr);
      var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var al = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
      UNIFORMS.forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); queries = [];
      return true;
    }
    function setLit(on) { el.classList.toggle('is-lit', on); el.classList.toggle('no-lit', !on); if (cv) cv.style.display = on ? '' : 'none'; if (!on) dropSnap(); }
    function dropSnap() { if (snap) { snap.remove(); snap = null; } }
    // The last drawn picture, kept in a plain 2D canvas while the context is handed back: it is redrawn once (the
    // program and uniforms still hold the last frame) and copied in the same task, so it is that exact frame.
    function snapshot() {
      if (lost || !drawn || !cv.width || pend) return;
      try {
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        var s2 = snap || document.createElement('canvas');
        s2.className = 'lg-canvas lg-snap'; s2.setAttribute('aria-hidden', 'true'); s2.width = cv.width; s2.height = cv.height;
        s2.getContext('2d').drawImage(cv, 0, 0);
        if (!snap) { el.insertBefore(s2, cv); snap = s2; }
      } catch (e) { dropSnap(); }
    }
    // Context loss. A loss we caused (stage scrolled off-screen, see below) keeps the stage marked lit: it is not visible
    // and gets its context back before it scrolls in. Any other loss shows the CSS material (no-lit, canvas hidden) at
    // once; the frame loop keeps running (springs, onFrame) and, while the stage is visible, a fresh context is tried.
    function onLost(e) { e.preventDefault(); lost = true; queries = []; pend = null; if (!released) { dead = performance.now(); setLit(false); kick(); } else cv.style.display = 'none'; }
    function onRestored() {
      var was = released; released = false; asked = 0;
      if (setup()) { lost = false; dead = 0; if (!pend || snap) setLit(true); refresh(); } else { dead = performance.now(); setLit(false); }
      if (was && !vis) release(); // scrolled away again while restoring
    }
    function acquire() {
      var c = document.createElement('canvas'); c.className = 'lg-canvas'; c.setAttribute('aria-hidden', 'true');
      // no depth / stencil buffers (one full-screen triangle needs neither), never preserveDrawingBuffer, low-power GPU
      var g = c.getContext('webgl2', { antialias: false, premultipliedAlpha: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'low-power' });
      if (!g) return false;
      if (cv) { cv.removeEventListener('webglcontextlost', onLost); cv.removeEventListener('webglcontextrestored', onRestored); cv.remove(); }
      cv = c; gl = g; LX = gl.getExtension('WEBGL_lose_context');
      if (!setup()) return false;
      cv.addEventListener('webglcontextlost', onLost); cv.addEventListener('webglcontextrestored', onRestored);
      el.insertBefore(cv, el.firstChild); lost = false; released = false; dead = 0; W = H = 0; return true;
    }
    function release() { if (!lost && LX && !released && drawn) { snapshot(); released = true; try { LX.loseContext(); } catch (e) { released = false; } } }
    function unrelease() { if (released && lost && LX) { budget(api); asked = performance.now(); try { LX.restoreContext(); } catch (e) { asked = 1; /* not restorable: frame() acquires a new one */ } } }
    var vis = true, raf = 0, last = 0, W = 0, H = 0, dpr = 1, wakeT = 0, drawn = false;
    // the last drawn frame's inputs; a frame whose inputs all match is not drawn (the canvas keeps its picture)
    var PREV = new Float32Array(MAXS * 24 + MAXB * 10 + 28 + 21 + 16 + 16), CUR = new Float32Array(PREV.length);
    budget(null);
    if (!acquire()) { el.classList.add('no-lit'); return null; }
    setLit(!pend); // a parallel compile still running: the CSS material until the first frame
    var seed = opts.seed || 1;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var NL = 6, L = []; // the first five are the baseline's lights; --light-count 6 adds one more
    for (var i = 0; i < NL; i++) L.push({ fx: 0.12 + 0.76 * rnd(), fy: 0.15 + 0.7 * rnd(), ax: 0.12 + 0.18 * rnd(), ay: 0.1 + 0.2 * rnd(), sx: 0.05 + 0.1 * rnd(), sy: 0.04 + 0.09 * rnd(), ph: rnd() * 6.28, r: 0.09 + 0.12 * rnd(), k: 0.5 + 0.5 * rnd(), hue: rnd() * 360, ts: 0.05 + 0.12 * rnd() });
    var ptr = { x: spring(9, 0.8), y: spring(9, 0.8), on: spring(6, 1) };
    function local(e) { var r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    el.addEventListener('pointermove', function (e) { var p = local(e); if (!ptr.on.t) { ptr.x.snap(p[0]); ptr.y.snap(p[1]); } ptr.x.t = p[0]; ptr.y.t = p[1]; ptr.on.t = 1; });
    el.addEventListener('pointerdown', function (e) { var p = local(e); ptr.x.t = p[0]; ptr.y.t = p[1]; ptr.on.t = 1; });
    el.addEventListener('pointerleave', function () { ptr.on.t = 0; });

    var buttons = [];
    function attachButton(n) {
      var b = { n: n, h: spring.apply(null, LG.springs.hoverX), p: spring.apply(null, LG.springs.press), lx: spring.apply(null, LG.springs.hoverX), ly: spring.apply(null, LG.springs.hoverY) };
      n.addEventListener('pointerenter', function () { b.h.t = 1; });
      n.addEventListener('pointerleave', function () { b.h.t = 0; b.p.t = 0; b.lx.t = 0; b.ly.t = 0; });
      n.addEventListener('pointermove', function (e) { var r = n.getBoundingClientRect(); b.lx.t = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)) * 3; b.ly.t = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1)) * 2; });
      n.addEventListener('pointerdown', function () { b.p.t = 1; });
      b.up = function () { b.p.t = 0; }; window.addEventListener('pointerup', b.up);
      buttons.push(b);
    }
    el.querySelectorAll('[data-lit="button"]').forEach(attachButton);

    // The ground follows the stage's own background tokens, so lit stages follow light / dark theme.
    var grd = null, grdN = 0, P = null, gen = 0;
    function readGround() {
      var cs = getComputedStyle(el), v = function (k, f) { return parseColor(cs.getPropertyValue(k).trim()) || parseColor(f); };
      var top, bottom;
      if (el.classList.contains('is-night')) { top = bottom = v('--night', '#06070b'); }
      else if (el.classList.contains('is-mist')) { top = v('--mist', '#a3a4ab'); bottom = v('--mist-deep', '#8c8d95'); }
      else if ((el.__lgTheme || syncTheme(el)).stageGround === 'gradient') { top = v('--lit-gradient-top', '#161925'); bottom = v('--lit-gradient-bottom', '#050609'); }
      else { top = bottom = v('--lit-ground', '#06070b'); }
      var lum = function (c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
      return { top: top.slice(0, 3), bottom: bottom.slice(0, 3), lm: (lum(top) + lum(bottom)) / 2 > 0.25 };
    }
    function readStage() {
      var cs = getComputedStyle(el), o = readParams(cs);
      o.shape = syncTheme(el).shape;
      if (opts.quality != null) o.quality = opts.quality;
      return o;
    }
    // Quality: a fixed tier from --glass-quality / opts.quality (default high), or auto. Auto measures the GPU cost of
    // the glass pass itself (timer query, so main-thread work and rAF throttling are ignored), steps down when it runs
    // over budget and back up when the next tier would fit with headroom; an upgrade that has to be undone doubles
    // the wait before the next try. Without the timer extension auto stays at high.
    var tier = 2, perf = { n: 0, t: 0, lastChange: 0, backoff: 4000, lastUp: -1e9 };
    function refresh() { syncTheme(el); grd = null; P = null; gen++; perf.n = perf.t = 0; el.querySelectorAll('[data-lit]').forEach(function (n) { n.__rad = null; }); drawn = false; wake(); }
    var mo = null, io = null, relT = 0, seen = false;
    if ('MutationObserver' in window) (mo = new MutationObserver(function () { refresh(); })).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
    el.addEventListener('lit:ground', refresh);
    el.addEventListener('lit:mode', refresh);
    el.addEventListener('lit:shape', refresh);
    window.addEventListener('resize', refresh);
    var time = rnd() * 100;
    // Off-screen stages give their WebGL context back (browsers cap live contexts at ~16 per page and evict the OLDEST,
    // i.e. the stages on screen first): released after 1s off-screen (at once on the first report), restored when the
    // stage comes within 200px of the viewport.
    if ('IntersectionObserver' in window) (io = new IntersectionObserver(function (en) {
      var e = en[en.length - 1]; vis = e.isIntersecting; clearTimeout(relT);
      if (vis) wake(); // the snapshot still shows the last frame; the frame asks for the context back only if it changes
      else if (drawn) relT = setTimeout(function () { if (!vis) release(); }, seen ? 1000 : 0);
      else if (raf > 0) { cancelAnimationFrame(raf); raf = 0; kick(); } // an animation frame may never come off-screen: use the timer
      seen = true;
    }, { rootMargin: '200px' })).observe(el);
    var ST = new Float32Array(MAXS * 4), S = new Float32Array(MAXS * 4), SB = new Float32Array(MAXS * 4), SC = new Float32Array(MAXS * 4), SD = new Float32Array(MAXS * 4), SE = new Float32Array(MAXS * 4), B = new Float32Array(MAXB * 4), BC = new Float32Array(MAXB * 4), BX = new Float32Array(MAXB * 2), LA = new Float32Array(28), LCA = new Float32Array(21), PA = new Float32Array(16);

    function gpuSample(ms, now) {
      perf.n++; perf.t += ms; if (perf.n < 30) return;
      var avg = perf.t / perf.n; perf.n = perf.t = 0;
      var devDpr = window.devicePixelRatio || 1;
      if (avg > GPU_BUDGET && tier > 0) {
        if (now - perf.lastUp < 5000) perf.backoff = Math.min(perf.backoff * 2, 120000); // the last upgrade did not hold
        tier--; perf.lastChange = now;
      } else if (tier < 2 && now - perf.lastChange > perf.backoff) {
        var a = Math.min(devDpr, DPR_CAP[tier]), b = Math.min(devDpr, DPR_CAP[tier + 1]);
        if (avg * (b * b) / (a * a) * 1.6 < GPU_BUDGET * 0.7) { tier++; perf.lastChange = perf.lastUp = now; }
      }
    }
    function pollQueries(now) {
      while (queries.length) {
        var q = queries[0];
        if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
        var bad = gl.getParameter(tq.GPU_DISJOINT_EXT), ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
        gl.deleteQuery(q); queries.shift();
        if (!bad) gpuSample(ns / 1e6, now);
      }
    }
    function frame(now) {
      raf = 0; if ((!vis && drawn) || document.hidden) return; // off-screen: nothing to draw, except a first frame (for the snapshot)
      var dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now; if (!reduce) time += dt;
      if (released && asked && now - asked > 1500) { released = false; asked = 0; dead = 1; setLit(false); } // restore never came
      if ((lost || gl.isContextLost()) && !released) {
        // no GL: the CSS material shows; components still animate (button swell, onFrame-driven springs)
        stepButtons(dt); if (opts.onFrame) opts.onFrame(dt);
        if (dead && !released && now - dead > 1500) { dead = now; if (acquire()) { setLit(!pend); refresh(); } }
        if (dead || now - wakeT < idleMs()) kick(); else last = 0;
        return;
      }
      if (pend && !released) { // parallel compile still running: poll it, never block on it
        if (gl.getProgramParameter(pend, KP.COMPLETION_STATUS_KHR)) { if (ready(pend)) { setLit(true); drawn = false; } else { dead = now; setLit(false); kick(); return; } }
        else { stepButtons(dt); if (opts.onFrame) opts.onFrame(dt); kick(); return; }
      }
      if (!P) P = readStage();
      var auto = P.quality < 0 && tq;
      if (P.quality >= 0) tier = Math.max(0, Math.min(2, Math.round(P.quality))); else if (!tq) tier = 2;
      if (auto) pollQueries(now);
      dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP[tier]);
      var w = el.clientWidth, h = el.clientHeight;
      if (w !== W || h !== H || cv.width !== Math.round(w * dpr)) { W = w; H = h; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      gl.viewport(0, 0, cv.width, cv.height);
      var mode = (el.__lgTheme || syncTheme(el)).lightMode;
      if (!grd || ++grdN > 30) { grd = readGround(); grdN = 0; } var mist = grd.lm && el.classList.contains('is-mist');
      stepButtons(dt);
      if (opts.onFrame) opts.onFrame(dt);
      var er = el.getBoundingClientRect(), m = Math.min(w, h);
      var vw = window.innerWidth || w, vh = window.innerHeight || h, vdiag = Math.hypot(vw, vh);
      var li = P.lightIntensity;
      var nl = 0;
      ptr.x.step(dt); ptr.y.step(dt); ptr.on.step(dt);
      if (ptr.on.x > 0.01 && P.pointerLight > 0) {
        var pc = mode === 'warm' ? warmLight(2900, grd.lm) : [0.9, 0.95, 1];
        LA.set([ptr.x.x * dpr, ptr.y.x * dpr, m * 0.3 * dpr, 0.85 * ptr.on.x * li * P.pointerLight], 0); LCA.set(pc, 0); nl = 1;
      }
      var nOn = Math.min(NL, Math.round(P.lightCount));
      for (var i = 0; i < nOn; i++) {
        // Static light, fixed to the viewport like a fixed background: nothing drifts or changes colour on its own;
        // glass that moves or scrolls passes through different light.
        var l = L[i], x = l.fx * vw - er.left, y = l.fy * vh - er.top;
        var col;
        if (mode === 'warm') col = warmLight(1800 + 1200 * (0.5 + 0.5 * Math.sin(l.ph)), grd.lm);
        else { var hues = [190, 222, 262, 305, 345, 200, 30]; col = hsv(hues[i % 5] + 40 * Math.sin(l.ph), 0.82, 1); }
        var k = l.k * (mist ? 0.45 : 1) * li;
        LA.set([x * dpr, y * dpr, l.r * vdiag * dpr, k], nl * 4); LCA.set(col, nl * 3); nl++;
      }
      // glass shapes, in document order (later = on top); off-stage ones take no slot
      var ns = 0, dispK = (mode === 'warm' ? P.dispersionWarm : 1) * (grd.lm ? P.dispersionLight : 1);
      el.querySelectorAll('[data-lit]').forEach(function (n) {
        if (ns >= MAXS) return; var r = n.getBoundingClientRect(); if (!r.width || !r.height) return;
        if (r.right < er.left - 40 || r.left > er.right + 40 || r.bottom < er.top - 40 || r.top > er.bottom + 40) return;
        var kind = KIND[n.getAttribute('data-lit')] || KIND.button;
        if (n.__rad == null || n.__lgG !== gen) { var ncs = getComputedStyle(n); n.__rad = parseFloat(ncs.borderTopLeftRadius) || 0; n.__lgP = readParams(ncs, true); n.__lgG = gen; }
        var rad = n.__rad, q = n.__lgP, d = n.dataset;
        var gt = n.__lgT || NO_T; // the glass takes the sub-pixel lean and the swell; the DOM only moved whole pixels
        S.set([(r.left - er.left + r.width / 2 + gt[0]) * dpr, (r.top - er.top + r.height / 2 + gt[1]) * dpr, r.width / 2 * gt[2] * dpr, r.height / 2 * gt[3] * dpr], ns * 4);
        var tint = tintOf(n, d, grd.lm, q.tint), kn = n.getAttribute('data-lit');
        var shape = (d.litShape || P.shape) === 'squircle' ? 1 : 0; // P.shape: the stage's resolved shape (attribute > CSS > root > token)
        var hw = r.width / 2 * gt[2], hh = r.height / 2 * gt[3], hmin = Math.min(hw, hh), hmax = Math.max(hw, hh);
        var radE = Math.min(shape ? rad * P.squircleRadius : rad, hmin); // corner radius as the shader sees it (css px)
        var Hb = numP(d.litRefract, 'refract', kind[0] * q.refract / 16), Th = numP(d.litThickness, 'thickness', q.thickness);
        var mg = Math.min(0.6, numP(d.litMagnify, 'magnify', kind[2] * q.magnify / 0.06)), ior = numP(d.litIor, 'ior', q.ior);
        var dsp = numP(d.litDispersion, 'dispersion', q.dispersion) * 0.1 * dispK;
        // Bevel band: bevel x radius, but a shape with a flat face in both directions (a squircle / rounded tile, not a
        // pill or disc) keeps a flat centre: the band is capped at 0.25 of its half-size, so bars crossing it pass
        // straight through instead of being bent into an inner frame along every side.
        var fl = Math.max(0, Math.min(1, (radE / Math.max(hmin, 1e-3) - 0.85) / 0.15)), Bpx = Math.max(4, Math.min(radE * q.bevel, (0.25 + 0.75 * fl * fl * (3 - 2 * fl)) * hmin));
        mg *= Math.min(1, Bpx / (0.92 * Math.max(hmin, 1e-3))); // a flat face does not magnify: only the domed part does
        if ((kn === 'lens' || kn === 'knob') && (d.litRefract == null || d.litRefract === '') && Hb > 0) {
          var hid = dmax(Th, Hb, Bpx, ior + dsp * 2.773, 2 * P.sculpt) + hmax * mg, cap = 0.2 * hmin + 4;
          if (hid > cap) { var kk = cap / hid; Hb *= kk; mg *= kk; }
        }
        SB.set([radE * dpr, Hb, numP(d.litFrost, 'frost', kind[1] * q.frost / 7), tint], ns * 4);
        SC.set([dsp, mg, numP(d.litRim, 'rim', kind[3]), shape + (hasText(n) ? 2 : 0) + (kn === 'knob' ? 4 : 0)], ns * 4);
        SD.set([Math.max(1.05, ior), Th, numP(d.litCaustics, 'caustics', q.caustics), radE > 0 ? Bpx / radE : q.bevel], ns * 4);
        // label box (dark theme guard): union of the element's text, inflated by 6px; zero size = no text
        if (!grd.lm && hasText(n)) {
          if (n.__lgTRg !== gen || !(n.__lgTRn++ < 30)) { n.__lgTR = textBox(n, r); n.__lgTRg = gen; n.__lgTRn = 0; }
          var tb = n.__lgTR;
          ST.set(tb ? [(r.left - er.left + gt[0] + (tb[0] + tb[2]) / 2) * dpr, (r.top - er.top + gt[1] + (tb[1] + tb[3]) / 2) * dpr, ((tb[2] - tb[0]) / 2 + 6) * dpr, ((tb[3] - tb[1]) / 2 + 6) * dpr] : [0, 0, 0, 0], ns * 4);
        } else ST.set([0, 0, 0, 0], ns * 4);
        // Coloured glass: data-lit-color on a glass element is its transmission colour (Beer-Lambert, depth from |tint|).
        // Light grounds take a soft pastel of it; dark grounds a deep coloured smoke, so a light label stays legible.
        var gc = d.litColor ? parseColor(d.litColor) : null;
        if (gc) {
          var dep = Math.max(0.35, Math.min(1, Math.abs(tint)));
          if (grd.lm) SE.set([0.45 * gc[0] + 0.55, 0.45 * gc[1] + 0.55, 0.45 * gc[2] + 0.55, dep], ns * 4);
          else SE.set([gc[0], gc[1], gc[2], 1.2 * dep], ns * 4);
        } else SE.set([1, 1, 1, 0], ns * 4);
        ns++;
      });
      var nb = 0;
      el.querySelectorAll('[data-lit-bar],[data-lit-scrim]').forEach(function (n) {
        if (nb >= MAXB) return; var r = n.getBoundingClientRect(); if (!r.width) return;
        if (r.right < er.left - 60 || r.left > er.right + 60 || r.bottom < er.top - 60 || r.top > er.bottom + 60) return;
        var c = parseColor(n.dataset.litColor || getComputedStyle(n).backgroundColor) || [0.5, 0.5, 0.5, 1];
        B.set([(r.left - er.left + r.width / 2) * dpr, (r.top - er.top + r.height / 2) * dpr, r.width / 2 * dpr, r.height / 2 * dpr], nb * 4);
        BC.set(c, nb * 4); BX.set([Math.min(r.width, r.height) / 2 * dpr, n.hasAttribute('data-lit-scrim') ? 2 : n.getAttribute('data-lit-bar') === 'emit' ? 1 : 0], nb * 2); nb++;
      });
      PA.set([2 * P.sculpt, P.absorption, P.depth, P.lightHeight, P.fresnel, P.specular, P.shininess, P.causticMax, P.rim, P.shadow, P.edgeLine, P.edgeShade, P.squircleExponent, P.labelGuard, 0, 0]);
      gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform1f(U.uDpr, dpr); gl.uniform2f(U.uView, er.top * dpr, vh * dpr); gl.uniform3fv(U.uGround, grd.top); gl.uniform3fv(U.uGround2, grd.bottom); gl.uniform1f(U.uExp, 1.0); gl.uniform1f(U.uLM, grd.lm ? 1 : 0);
      gl.uniform1i(U.uNL, nl); gl.uniform4fv(U.uL, LA); gl.uniform3fv(U.uLC, LCA);
      gl.uniform1i(U.uNS, ns); gl.uniform4fv(U.uS, S); gl.uniform4fv(U.uSB, SB); gl.uniform4fv(U.uSC, SC); gl.uniform4fv(U.uSD, SD); gl.uniform4fv(U.uSE, SE); gl.uniform4fv(U.uST, ST);
      gl.uniform1i(U.uNB, nb); gl.uniform4fv(U.uB, B); gl.uniform4fv(U.uBC, BC); gl.uniform2fv(U.uBX, BX);
      // skip the draw when nothing changed since the last one; stop the loop once idle
      var k0 = 0;
      function put(a, n) { for (var j = 0; j < n; j++) CUR[k0++] = a[j]; }
      put(S, ns * 4); put(SB, ns * 4); put(SC, ns * 4); put(SD, ns * 4); put(SE, ns * 4); put(ST, ns * 4);
      put(B, nb * 4); put(BC, nb * 4); put(BX, nb * 2); put(LA, nl * 4); put(LCA, nl * 3); put(PA, 16);
      put([cv.width, cv.height, er.top * dpr, vh * dpr, tier, ns, nb, nl, grd.lm ? 1 : 0, gen].concat(grd.top, grd.bottom), 16);
      // perf: within 1/256 of the drawn frame counts as unchanged (springs creeping toward rest move a lens by a
      // thousandth of a pixel per frame for seconds: each of those used to be a full-stage redraw)
      var same = drawn && k0 === PREV.__n;
      for (var j = 0; same && j < k0; j++) if (Math.abs(CUR[j] - PREV[j]) > 0.0039) same = false;
      if (same && !queries.length) { if (now - wakeT < idleMs()) kick(); else { last = 0; idleRelease(); } return; }
      if (released) { if (vis && !asked) unrelease(); kick(); return; } // the picture changes: get the context back, draw once it is ready
      PREV.set(CUR.subarray(0, k0)); PREV.__n = k0; drawn = true; wakeT = Math.max(wakeT, now - idleMs() + 250); // keep watching a moving scene
      gl.uniform4fv(U.uP, PA); gl.uniform1i(U.uQ, tier);
      var tqq = null;
      if (auto && queries.length < 8) { tqq = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, tqq); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (tqq) { gl.endQuery(tq.TIME_ELAPSED_EXT); queries.push(tqq); }
      if (snap) { cv.style.display = ''; dropSnap(); } // this frame replaces the snapshot (presented together)
      lastDraw = now;
      if (!vis && !opts.keepContext) { release(); return; } // drawn off-screen (first frame): keep the picture, free the context
      kick();
    }
    // how long the loop keeps polling after the last wake: longer for stages that drive their own springs (onFrame)
    function idleMs() { return opts.onFrame ? 1200 : 500; }
    function wake() { wakeT = performance.now(); clearTimeout(idleT); kick(); }
    // perf: an idle stage hands its WebGL context back after IDLE_RELEASE ms (its snapshot keeps the picture), so a page
    // of previews holds a live context only where glass is actually changing; the context comes back on the next change.
    var idleT = 0, lastDraw = 0;
    function idleRelease() { clearTimeout(idleT); idleT = setTimeout(function () { if (!raf && !destroyed && !lost && !released && drawn && !opts.keepContext) release(); }, IDLE_RELEASE); }
    function stepButtons(dt) {
      buttons.forEach(function (b) {
        b.h.step(dt); b.p.step(dt); b.lx.step(dt); b.ly.step(dt);
        var sc = 1 + 0.05 * b.h.x - 0.06 * b.p.x, sy = sc + 0.03 * b.p.x;
        glassTransform(b.n, b.lx.x * b.h.x, b.ly.x * b.h.x, sc, sy);
      });
    }
    // Off-screen and never drawn (a preview iframe below the fold gets no animation frames): the first frame runs from a
    // timer, so its shaders compile and its snapshot is taken at load, not later while the page is being scrolled.
    function kick() { if (raf || destroyed) return; if (!vis && !drawn) { raf = -1; setTimeout(function () { if (raf === -1) { raf = 0; frame(performance.now()); } }, 120); } else raf = requestAnimationFrame(frame); }
    var destroyed = false;
    document.addEventListener('visibilitychange', wake);
    // wake on anything that can move or restyle glass: input, scrolling (inside the stage or the page), transitions,
    // DOM / class / style changes inside the stage, and size changes
    var WAKE_EV = ['pointermove', 'pointerdown', 'pointerup', 'pointerleave', 'pointercancel', 'keydown', 'keyup', 'focusin', 'focusout', 'input', 'transitionrun', 'transitionend', 'animationstart', 'animationend', 'dragover', 'drop'];
    function evWake(e) { if (inQuiet(e.target) && (/^(transition|animation)/.test(e.type) || !(P && P.pointerLight > 0))) return; wake(); }
    WAKE_EV.forEach(function (t) { el.addEventListener(t, evWake, { capture: true, passive: true }); });
    // perf: a scroll wakes the stage only if it can move glass: the page or a scroller around the stage, or a scroller
    // inside it that holds glass. A grid scrolling its rows under a glass panel (no glass in the rows) draws nothing and
    // now runs no frame either.
    var glassGen = 0;
    function scrollWake(e) {
      var t = e.target;
      if (!t || t.nodeType !== 1 || t === document.documentElement || t === document.body || t.contains(el)) { wake(); return; }
      if (!el.contains(t)) return;
      var c = t.__lgGlass; if (!c || c.g !== glassGen) c = t.__lgGlass = { g: glassGen, has: !!t.querySelector('[data-lit],[data-lit-bar],[data-lit-scrim]') };
      if (c.has) wake();
    }
    window.addEventListener('scroll', scrollWake, { capture: true, passive: true });
    // (the stage's own canvases coming and going, or shown / hidden, are not a change of the scene)
    function ownCanvas(n) { return n.nodeType === 1 && n.classList.contains('lg-canvas'); }
    // data-lit-quiet: a component's promise that nothing inside that element is glass or moves glass (a grid's rows, a
    // board's cards). Mutations and transitions in there (row culling, hover washes, loaded rows) wake no frame.
    function inQuiet(n) { var e = n && (n.nodeType === 1 ? n : n.parentElement); return !!(e && e.closest && e.closest('[data-lit-quiet]')); }
    var wmo = 'MutationObserver' in window ? new MutationObserver(function (recs) {
      for (var j = 0; j < recs.length; j++) if (recs[j].type === 'childList' || recs[j].attributeName === 'data-lit') { glassGen++; break; }
      for (var i = 0; i < recs.length; i++) { var r = recs[i]; if (inQuiet(r.target)) continue;
        if (r.type === 'childList' ? !([].every.call(r.addedNodes, ownCanvas) && [].every.call(r.removedNodes, ownCanvas)) : !ownCanvas(r.target)) { wake(); return; } }
    }) : null;
    if (wmo) wmo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open', 'data-lit', 'data-lit-color', 'data-lit-shape'] });
    var wro = 'ResizeObserver' in window ? new ResizeObserver(wake) : null;
    if (wro) wro.observe(el);
    wake();
    var api = {
      el: el, mode: function (m) { el.setAttribute('data-light', m); refresh(); }, kick: wake, wake: wake, refresh: refresh,
      invalidate: refresh,
      params: function () { return P || (P = readStage()); }, quality: function () { return tier; },
      lost: function () { return lost; },
      // Stop drawing and free everything: observers, window / document listeners, the WebGL context and the canvas.
      // The stage falls back to the CSS material; LitGlass.stage(el) can mount it again.
      destroy: function () {
        if (destroyed) return; destroyed = true; if (raf > 0) cancelAnimationFrame(raf); raf = 0; clearTimeout(relT); clearTimeout(idleT); dropSnap();
        if (mo) mo.disconnect(); if (io) io.disconnect();
        el.removeEventListener('lit:ground', refresh); el.removeEventListener('lit:mode', refresh); el.removeEventListener('lit:shape', refresh);
        window.removeEventListener('resize', refresh); document.removeEventListener('visibilitychange', wake);
        WAKE_EV.forEach(function (t) { el.removeEventListener(t, evWake, { capture: true, passive: true }); });
        window.removeEventListener('scroll', scrollWake, { capture: true, passive: true }); if (wmo) wmo.disconnect(); if (wro) wro.disconnect();
        buttons.forEach(function (b) { window.removeEventListener('pointerup', b.up); });
        if (cv) { cv.removeEventListener('webglcontextlost', onLost); cv.removeEventListener('webglcontextrestored', onRestored); }
        try { if (LX && !lost) LX.loseContext(); } catch (e) { /* already gone */ }
        if (cv) cv.remove(); el.classList.remove('is-lit'); el.classList.add('no-lit');
        var k = STAGES.indexOf(api); if (k >= 0) STAGES.splice(k, 1); el.__lit = null;
      }
    };
    api._live = function () { return !destroyed && !lost && !released && !!gl; };
    api._idle = function () { return !raf && !pend; };
    api._last = function () { return lastDraw; };
    api._release = release;
    el.__lit = api; STAGES.push(api); return api;
  };
  // keep at most MAX_LIVE live contexts in this document: before a stage takes one, the idle stage that drew longest
  // ago hands its context back (its snapshot keeps the picture)
  function budget(me) {
    var live = STAGES.filter(function (x) { return x !== me && x._live && x._live(); });
    while (live.length >= MAX_LIVE) {
      var idle = live.filter(function (x) { return x._idle(); }).sort(function (a, b) { return a._last() - b._last(); });
      if (!idle.length) break;
      idle[0]._release(); live.splice(live.indexOf(idle[0]), 1);
    }
  }
  /* Re-read every stage's CSS settings (call after changing --glass-* custom properties on anything but the root element). */
  LG.refresh = function () { syncAllThemes(); STAGES.forEach(function (s) { s.refresh(); }); };

  /* ---------- adjustability: configure / settings / presets / panel ----------
     Settings are plain CSS custom properties (--glass-*, --light-*) written as inline style on a target element
     (default <html>), so tokens, themes, stages and data-lit-* overrides keep their usual cascade. The root-level choice
     is persisted in localStorage ('litglass:settings') and mirrored to every same-origin frame (BroadcastChannel
     'litglass', with the storage event as a fallback). Every storage / channel call is guarded. */
  var SKEY = 'litglass:settings', BYNAME = {}, BYCSS = {}, LISTENERS = [], SELF = Math.random().toString(36).slice(2);
  PARAMS.forEach(function (p) { BYNAME[p.name] = p; BYCSS[p.css] = p; });
  function root() { return document.documentElement; }
  function pdef(k) { return BYNAME[k] || BYCSS[k] || BYCSS['--' + k] || BYCSS['--glass-' + k] || BYCSS['--light-' + k] || null; }
  function decs(step) { var s = String(step), i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; }
  function clampP(p, v) {
    if (p.name === 'quality' && typeof v === 'string' && /^(auto|high|medium|low)$/i.test(v.trim())) v = { auto: -1, low: 0, medium: 1, high: 2 }[v.trim().toLowerCase()];
    v = parseFloat(v); if (!isFinite(v)) return null;
    v = Math.max(p.min, Math.min(p.max, v));
    v = p.min + Math.round((v - p.min) / p.step) * p.step;
    return +Math.max(p.min, Math.min(p.max, v)).toFixed(decs(p.step));
  }
  function fmt(p, v) { return String(+(+v).toFixed(decs(p.step))); }
  function overrides(t) { // the settings written inline on t, by name
    var o = {}; PARAMS.forEach(function (p) { var r = t.style.getPropertyValue(p.css).trim(); if (r !== '') { var v = clampP(p, r); if (v != null) o[p.name] = v; } });
    CHOICES.forEach(function (c) { var r = choiceVal(c, t.style.getPropertyValue(c.css)); if (r) o[c.name] = r; });
    return o;
  }
  function current(t) {
    t = t || root(); var cs = getComputedStyle(t), o = readParams(cs), th = themeOf(t, cs);
    CHOICES.forEach(function (c) { o[c.name] = th[c.name]; });
    return o;
  }
  // replace: true drops every inline numeric setting first; the theme choices too unless keepTheme
  function write(t, values, replace, keepTheme) {
    if (replace) { PARAMS.forEach(function (p) { t.style.removeProperty(p.css); }); if (!keepTheme) CHOICES.forEach(function (c) { t.style.removeProperty(c.css); }); }
    Object.keys(values || {}).forEach(function (k) {
      var v = values[k], c = CH[k];
      if (c) {
        if (v == null || v === '') t.style.removeProperty(c.css); else if (choiceVal(c, v)) t.style.setProperty(c.css, choiceVal(c, v));
        return;
      }
      var p = pdef(k); if (!p) return;
      if (v == null || v === '') { t.style.removeProperty(p.css); return; }
      var c = clampP(p, v); if (c != null) t.style.setProperty(p.css, fmt(p, c));
    });
  }
  // persistence + cross-frame sync of the root-level choice
  // Every root change carries a stamp (ms clock, strictly increasing per document); a frame ignores any message or
  // stored entry older than the newest it has seen, so two frames changing settings at once converge on the later one.
  var chan = null, saveT = 0, stampN = 0;
  try { if ('BroadcastChannel' in window) chan = new BroadcastChannel('litglass'); } catch (e) { chan = null; }
  function persist() {
    var st = stampN = Math.max(Date.now(), stampN + 1), o = overrides(root());
    clearTimeout(saveT);
    saveT = setTimeout(function () { // read the values when writing, not when scheduling
      if (st !== stampN) return; // a newer local or remote change owns the write
      var v = overrides(root());
      try { if (Object.keys(v).length) localStorage.setItem(SKEY, JSON.stringify({ v: 1, t: st, values: v })); else localStorage.removeItem(SKEY); } catch (e) { /* storage blocked */ }
    }, 120);
    try { if (chan) chan.postMessage({ type: 'litglass:settings', from: SELF, t: st, values: o }); } catch (e) { /* channel closed */ }
  }
  function same(a, b) { var ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every(function (k) { return String(a[k]) === String(b[k]); }); }
  function sanitize(o) { var r = {}; if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { if (CH[k] || pdef(k)) r[k] = o[k]; }); return r; }
  function emit(t, source) {
    var vals = current(t), detail = { target: t, source: source, values: vals, overrides: overrides(t), preset: activePreset(t, vals) };
    LISTENERS.slice().forEach(function (fn) { try { fn(vals, detail); } catch (e) { console.warn('LitGlass settings listener:', e); } });
    try { t.dispatchEvent(new CustomEvent('lit:settings', { detail: detail })); } catch (e) { /* old browser */ }
  }
  function applyRemote(values, source, t) {
    t = +t || 0; if (t && t <= stampN) return; // older than what this frame already has (or its own echo)
    if (t) stampN = t; clearTimeout(saveT); // a pending local write is stale now: never write it over the newer value
    var o = sanitize(values), cur = overrides(root()), next = {};
    Object.keys(o).forEach(function (k) { var p = pdef(k), c = CH[k]; if (c) { if (choiceVal(c, o[k])) next[c.name] = choiceVal(c, o[k]); } else if (p) { var v = clampP(p, o[k]); if (v != null) next[p.name] = v; } });
    if (same(next, cur)) return; // the channel and the storage event both deliver a change: apply it once
    write(root(), o, true); LG.refresh(); emit(root(), source);
  }
  if (chan) chan.onmessage = function (e) { var d = e && e.data; if (d && d.type === 'litglass:settings' && d.from !== SELF) applyRemote(d.values, 'remote', d.t); };
  window.addEventListener('storage', function (e) {
    if (e.key !== SKEY) return;
    var v = {}, t = 0; try { var j = e.newValue ? JSON.parse(e.newValue) : null; v = j ? j.values : {}; t = j ? j.t : 0; } catch (er) { v = {}; }
    applyRemote(v, 'storage', t || Date.now());
  });
  (function load() { // restore the last root-level choice before any stage reads its settings; merged over author inline values
    var s = null; try { s = localStorage.getItem(SKEY); } catch (e) { s = null; }
    if (!s) return;
    try { var j = JSON.parse(s); write(root(), sanitize(j.values), false); stampN = +j.t || 0; } catch (e) { /* corrupt entry: ignore */ }
  })();

  /* LitGlass.configure(values, target?, opts?): values by param name ('ior') or CSS name ('--glass-ior'); null removes one.
     Clamped and snapped to the schema. The theme choices take their option words: { lightMode: 'spectrum',
     stageGround: 'gradient', shape: 'squircle' } (or '--light-mode' / '--stage-ground' / '--glass-shape').
     opts.replace drops every other inline setting first (opts.keepTheme keeps the three theme choices); opts.persist=false
     keeps a root change local to this document. Returns the resolved settings of the target. */
  LG.configure = function (values, target, opts) {
    var t = target || root(); opts = opts || {};
    write(t, values, opts.replace, opts.keepTheme);
    LG.refresh();
    if (t === root() && opts.persist !== false) persist();
    emit(t, opts.source || 'configure');
    return current(t);
  };

  var PRESETS = {
    studio: { label: 'Studio', description: 'The default: balanced bend, soft frost on cards, quiet edges.', values: {} },
    crystal: { label: 'Crystal', description: 'Clear glass with a strong bend, a thicker slab and spectral fringes at the rim.',
      values: { ior: 1.62, refract: 24, thickness: 4, sculpt: 1.3, magnify: 0.1, dispersion: 0.5, dispersionLight: 0.55, frost: 4.5, tint: -0.04, absorption: 0.75, specular: 0.7, shininess: 120, caustics: 0.8, edgeLine: 1.2 } },
    frosted: { label: 'Frosted', description: 'Soft satin frost, a gentle bend and almost no colour split.',
      values: { ior: 1.4, refract: 10, thickness: 2, sculpt: 1.8, magnify: 0.03, dispersion: 0.12, frost: 12, tint: 0.06, absorption: 0.35, specular: 0.35, shininess: 60, caustics: 0.3, edgeLine: 0.8, edgeShade: 0.8 } },
    smoked: { label: 'Smoked', description: 'Dark absorbing glass with a strong lit rim and Fresnel edge.',
      values: { ior: 1.55, refract: 18, thickness: 5, dispersion: 0.2, frost: 8, tint: -0.06, absorption: 0.9, rim: 1.5, fresnel: 1.4, specular: 0.6, edgeLine: 1.3, edgeShade: 1.3, shadow: 1.2 } },
    prism: { label: 'Prism', description: 'High dispersion and focused caustics: light splits into spectra along every bevel.',
      values: { ior: 1.7, refract: 22, thickness: 3.5, sculpt: 1.25, magnify: 0.08, dispersion: 0.85, dispersionLight: 0.6, frost: 5, caustics: 1.2, causticMax: 2.2, specular: 0.6, shininess: 140 } }
  };
  function presetValues(name) { var o = {}; PARAMS.forEach(function (p) { o[p.name] = p.default; }); var pr = PRESETS[name]; if (pr) Object.keys(pr.values).forEach(function (k) { o[k] = pr.values[k]; }); return o; }
  function activePreset(t, vals) {
    vals = vals || current(t);
    var names = Object.keys(PRESETS);
    for (var i = 0; i < names.length; i++) {
      var pv = presetValues(names[i]), ok = PARAMS.every(function (p) { return p.name === 'quality' || Math.abs(vals[p.name] - pv[p.name]) <= p.step / 2 + 1e-9; });
      if (ok) return names[i];
    }
    return null;
  }
  function exportAs(format, t) {
    var v = current(t || root());
    if (format === 'json') return JSON.stringify(v, null, 2);
    if (format === 'css') {
      var pr = activePreset(t || root(), v);
      return ':root {\n  /* Lit Glass settings' + (pr ? ': ' + PRESETS[pr].label + ' preset' : '') + ' */\n' + PARAMS.map(function (p) {
        return '  ' + p.css + ': ' + (p.name === 'quality' ? ['auto', 'low', 'medium', 'high'][v.quality + 1] : fmt(p, v[p.name])) + ';';
      }).join('\n') + '\n  /* theme */\n' + CHOICES.map(function (c) { return '  ' + c.css + ': ' + v[c.name] + ';'; }).join('\n') + '\n}\n';
    }
    // 'tokens': the glass / light families of tokens.json
    var fam = { glass: { tokens: [] }, light: { tokens: [] } };
    PARAMS.forEach(function (p) {
      var f = /^--light-/.test(p.css) ? 'light' : 'glass';
      fam[f].tokens.push({ name: p.css.slice(2), value: p.name === 'quality' ? ['auto', 'low', 'medium', 'high'][v.quality + 1] : fmt(p, v[p.name]), usage: p.label + '. ' + p.meaning + ' Range ' + p.min + '..' + p.max + '.' });
    });
    CHOICES.forEach(function (c) { fam.glass.tokens.push({ name: c.css.slice(2), value: v[c.name], usage: c.label + ' (theme setting: ' + c.options.join(' / ') + '). ' + c.meaning }); });
    return JSON.stringify(fam, null, 2);
  }
  LG.settings = {
    get: function (t) { return current(t || root()); },
    overrides: function (t) { return overrides(t || root()); },
    active: function (t) { return activePreset(t || root()); },
    // Reset drops the glass look back to the tokens; the theme choices (light, ground, shape) stay unless opts.all.
    reset: function (t, opts) { opts = opts || {}; return LG.configure({}, t, Object.assign({ replace: true, keepTheme: !opts.all, source: 'reset' }, opts)); },
    on: function (fn) { LISTENERS.push(fn); return function () { var i = LISTENERS.indexOf(fn); if (i >= 0) LISTENERS.splice(i, 1); }; },
    presets: PRESETS,
    applyPreset: function (name, t, opts) {
      var pr = PRESETS[name]; if (!pr) throw new Error('LitGlass: unknown preset ' + name);
      var keep = {}, q = (t || root()).style.getPropertyValue('--glass-quality').trim(); if (q) keep.quality = q; // a preset never changes the quality tier
      // a preset never changes the quality tier or the theme choices (light, ground, shape)
      return LG.configure(Object.assign(keep, pr.values), t, Object.assign({ replace: true, keepTheme: true, source: 'preset:' + name }, opts || {}));
    },
    export: exportAs,
    storageKey: SKEY
  };

  /* ---------- settings panel ---------- */
  var PANEL_GROUPS = [
    { id: 'optics', label: 'Optics', from: ['Refraction', 'Dispersion'] },
    { id: 'light', label: 'Light', from: ['Light', 'Lights'] },
    { id: 'body', label: 'Frost & tint', from: ['Body'] },
    { id: 'edge', label: 'Edge', from: ['Edge', 'Shape'] },
    { id: 'quality', label: 'Quality', from: ['Performance'] }
  ];
  var SHORT = { ior: 'Index of refraction', refract: 'Bevel height', bevel: 'Bevel width', thickness: 'Thickness', sculpt: 'Edge sculpt', magnify: 'Magnify',
    dispersion: 'Dispersion', dispersionWarm: 'Dispersion, warm light', dispersionLight: 'Dispersion, light theme', frost: 'Frost', tint: 'Tint', absorption: 'Absorption',
    depth: 'Glass through glass', rim: 'Rim light', fresnel: 'Fresnel', specular: 'Highlight', shininess: 'Highlight size', caustics: 'Caustics', causticMax: 'Caustic limit',
    edgeLine: 'Edge line', edgeShade: 'Edge shade', labelGuard: 'Label guard', shadow: 'Contact shadow', lightIntensity: 'Light intensity', lightHeight: 'Light height',
    lightCount: 'Lights', pointerLight: 'Pointer light', squircleExponent: 'Squircle exponent', squircleRadius: 'Squircle corner', quality: 'Quality' };
  var UNIT = { refract: 'px', thickness: 'px', frost: 'px' };
  var COMPACT = ['ior', 'refract', 'thickness', 'dispersion', 'magnify', 'rim', 'specular', 'caustics', 'lightIntensity', 'frost', 'tint', 'absorption', 'edgeLine', 'edgeShade', 'shadow', 'quality'];
  var QWORDS = [['-1', 'Auto'], ['0', 'Low'], ['1', 'Medium'], ['2', 'High']];
  var pid = 0;
  function h(tag, cls, attrs) { var e = document.createElement(tag); if (cls) e.className = cls; if (attrs) Object.keys(attrs).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }); return e; }
  function copyText(s) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(s).then(function () { return true; }, function () { return fallbackCopy(s); }); } catch (e) { /* no clipboard */ }
    return Promise.resolve(fallbackCopy(s));
  }
  function fallbackCopy(s) {
    var ta = h('textarea', '', { 'aria-hidden': 'true' }); ta.value = s; ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } ta.remove(); return ok;
  }

  /* LitGlass.settingsPanel(el, opts): a schema-driven settings panel appended to el.
     opts: target (element whose settings it edits, default <html>), compact (key settings only), group (initial group id),
     presets / exports (false hides them), hints (show each setting's description under it), title. Returns { el, group(id), update(), destroy() }. */
  LG.settingsPanel = function (host, opts) {
    opts = opts || {}; var t = opts.target || root(), id = 'lgset' + (++pid), compact = !!opts.compact;
    var box = h('div', 'lg-set' + (compact ? ' is-compact' : ''), { role: 'group', 'aria-label': opts.title || 'Glass settings' });
    var head = h('div', 'lg-set-head'); box.appendChild(head);
    head.appendChild(h('span', 'lg-set-title', { text: opts.title || 'Glass settings' }));
    var resetB = h('button', 'lg-set-btn', { type: 'button', text: 'Reset', title: 'Back to the token values (keeps the theme)' }); head.appendChild(resetB);
    // Theme: the three discrete choices, above the presets (presets and Reset never change them)
    var theme = null;
    if (opts.theme !== false) {
      theme = h('div', 'lg-set-theme', { role: 'group', 'aria-label': 'Theme' }); box.appendChild(theme);
      theme.appendChild(h('span', 'lg-set-sub', { text: 'Theme' }));
      CHOICES.forEach(function (c) {
        var tr = h('div', 'lg-set-row is-seg is-theme'); theme.appendChild(tr);
        var tl = h('span', 'lg-set-name', { id: id + '-c-' + c.name, title: c.meaning, text: c.label }); tr.appendChild(tl);
        var tseg = h('div', 'lg-set-seg', { role: 'radiogroup', 'aria-labelledby': tl.id, 'data-choice': c.name }); tr.appendChild(tseg);
        c.options.forEach(function (v, i) {
          var b = h('button', '', { type: 'button', role: 'radio', 'aria-checked': 'false', 'data-v': v, text: c.words[i] });
          b.addEventListener('click', function () { var o = {}; o[c.name] = v; LG.configure(o, t); }); tseg.appendChild(b);
        });
        tseg.addEventListener('keydown', function (e) {
          var d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return;
          e.preventDefault(); var bs = [].slice.call(tseg.children), i = bs.indexOf(document.activeElement); var nb = bs[(Math.max(0, i) + d + bs.length) % bs.length]; nb.focus(); nb.click();
        });
      });
    }
    var chips = null;
    if (opts.presets !== false) {
      chips = h('div', 'lg-set-chips', { role: 'group', 'aria-label': 'Presets' }); box.appendChild(chips);
      Object.keys(PRESETS).forEach(function (k) {
        var b = h('button', 'lg-set-chip', { type: 'button', 'data-preset': k, 'aria-pressed': 'false', title: PRESETS[k].description, text: PRESETS[k].label });
        b.addEventListener('click', function () { LG.settings.applyPreset(k, t); }); chips.appendChild(b);
      });
    }
    var tabs = h('div', 'lg-set-tabs', { role: 'tablist', 'aria-label': 'Setting groups' }); box.appendChild(tabs);
    var body = h('div', 'lg-set-body'); box.appendChild(body);
    var rows = {}, panes = {}, tabBtns = {};
    PANEL_GROUPS.forEach(function (g) {
      var ps = PARAMS.filter(function (p) { return g.from.indexOf(p.group) >= 0 && (!compact || COMPACT.indexOf(p.name) >= 0); });
      if (!ps.length) return;
      var tb = h('button', 'lg-set-tab', { type: 'button', role: 'tab', id: id + '-t-' + g.id, 'aria-controls': id + '-p-' + g.id, 'aria-selected': 'false', tabindex: '-1', text: g.label });
      tabs.appendChild(tb); tabBtns[g.id] = tb;
      tb.addEventListener('click', function () { show(g.id); });
      var pane = h('div', 'lg-set-pane', { role: 'tabpanel', id: id + '-p-' + g.id, 'aria-labelledby': tb.id }); pane.hidden = true; body.appendChild(pane); panes[g.id] = pane;
      ps.forEach(function (p) {
        if (p.name === 'quality') {
          var qr = h('div', 'lg-set-row is-seg'); pane.appendChild(qr);
          var ql = h('span', 'lg-set-name', { id: id + '-q', text: SHORT.quality }); qr.appendChild(ql);
          var seg = h('div', 'lg-set-seg', { role: 'radiogroup', 'aria-labelledby': ql.id }); qr.appendChild(seg);
          QWORDS.forEach(function (w) {
            var b = h('button', '', { type: 'button', role: 'radio', 'aria-checked': 'false', 'data-v': w[0], text: w[1] });
            b.addEventListener('click', function () { LG.configure({ quality: +w[0] }, t); }); seg.appendChild(b);
          });
          if (!compact) pane.appendChild(h('p', 'lg-set-note', { text: 'Auto steps down when the glass pass costs more than 8 ms of GPU time and back up when there is headroom (needs the GPU timer; otherwise it stays high).' }));
          rows.quality = { seg: seg }; return;
        }
        var row = h('div', 'lg-set-row'); pane.appendChild(row);
        var lab = h('label', 'lg-set-name', { for: id + '-' + p.name, title: p.meaning, text: SHORT[p.name] || p.label }); row.appendChild(lab);
        var out = h('output', 'lg-set-val', { for: id + '-' + p.name }); row.appendChild(out);
        var inp = h('input', 'lg-set-range', { type: 'range', id: id + '-' + p.name, min: p.min, max: p.max, step: p.step, 'data-param': p.name });
        row.appendChild(inp);
        if (opts.hints) row.appendChild(h('span', 'lg-set-hint', { text: p.meaning }));
        inp.addEventListener('input', function () { var o = {}; o[p.name] = +inp.value; paint(p, inp, out, +inp.value); LG.configure(o, t); });
        rows[p.name] = { p: p, inp: inp, out: out };
      });
    });
    function paint(p, inp, out, v) {
      inp.style.setProperty('--p', ((v - p.min) / (p.max - p.min) * 100).toFixed(2) + '%');
      out.textContent = (+v).toFixed(Math.min(2, decs(p.step))) + (UNIT[p.name] ? ' ' + UNIT[p.name] : '');
    }
    var foot = null;
    if (opts.exports !== false) {
      foot = h('div', 'lg-set-foot'); box.appendChild(foot);
      [['tokens', 'Copy as tokens'], ['css', 'Copy CSS']].forEach(function (x) {
        var b = h('button', 'lg-set-btn', { type: 'button', 'data-export': x[0], text: x[1] }); foot.appendChild(b);
        b.addEventListener('click', function () {
          var s = exportAs(x[0], t); box.__lastExport = s;
          copyText(s).then(function (ok) { b.textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(function () { b.textContent = x[1]; }, 1400); });
        });
      });
    }
    resetB.addEventListener('click', function () { LG.settings.reset(t); });
    var cur = null;
    function show(gid) {
      if (!panes[gid]) gid = Object.keys(panes)[0]; cur = gid;
      Object.keys(panes).forEach(function (k) { var on = k === gid; panes[k].hidden = !on; tabBtns[k].setAttribute('aria-selected', String(on)); tabBtns[k].tabIndex = on ? 0 : -1; });
    }
    tabs.addEventListener('keydown', function (e) {
      var ks = Object.keys(tabBtns), i = ks.indexOf(cur), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return; e.preventDefault(); show(ks[(i + d + ks.length) % ks.length]); tabBtns[cur].focus();
    });
    function update() {
      var v = current(t);
      Object.keys(rows).forEach(function (k) {
        var r = rows[k];
        if (k === 'quality') { [].forEach.call(r.seg.children, function (b) { b.setAttribute('aria-checked', String(+b.getAttribute('data-v') === v.quality)); }); return; }
        if (document.activeElement !== r.inp || +r.inp.value !== v[k]) r.inp.value = v[k];
        paint(r.p, r.inp, r.out, v[k]);
      });
      if (theme) [].forEach.call(theme.querySelectorAll('[data-choice]'), function (sg) {
        var val = v[sg.getAttribute('data-choice')];
        [].forEach.call(sg.children, function (b) { var on = b.getAttribute('data-v') === val; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
      });
      if (chips) { var a = activePreset(t, v); [].forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-preset') === a)); }); }
    }
    show(opts.group || 'optics'); host.appendChild(box); update();
    var off = LG.settings.on(function (vals, d) { if (d.target === t || d.target === root()) update(); });
    return { el: box, group: show, update: update, destroy: function () { off(); box.remove(); } };
  };

  /* LitGlass.settingsGear(stage, opts): a small gear in the stage's top-right corner that opens the compact settings
     panel (theme choices first, then presets and the key sliders). It is the only control a stage carries: the light
     mode, ground and shape are theme settings (see CHOICES), not per-card switches. opts.settingsTarget edits one
     element instead of the root. Returns the corner box (.lg-mode.lg-gear). Calling it twice on a stage reuses the box. */
  LG.settingsGear = function (el, opts) {
    opts = opts || {};
    var old = el.querySelector(':scope > .lg-mode'); if (old) return old;
    var box = document.createElement('div'); box.className = 'lg-mode lg-gear';
    settingsGear(el, box, opts);
    el.appendChild(box); return box;
  };
  /* Deprecated: LitGlass.modeToggle(stage, opts) used to add Light / Shape / Ground switches. Those are theme settings now
     (--light-mode, --stage-ground, --glass-shape; data-light / data-lit-shape / is-gradient on a stage still pin them), so
     the alias only adds the settings gear; { settings: false } adds nothing and returns null. */
  LG.modeToggle = function (el, opts) {
    if (opts && opts.settings === false) return null;
    return LG.settingsGear(el, opts);
  };

  /* Gear button (LitGlass.settingsGear): opens a compact settings popover inside the stage. The popover goes to the corner
     where it covers the least stage text, uses an opaque surface (so neither it nor anything under it is mixed), and
     only fades: nothing in it is ever scaled or placed on a sub-pixel. */
  var GEAR = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';
  var popN = 0;
  function settingsGear(el, box, opts) {
    var g = document.createElement('div'); g.className = 'lg-mode-group';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'lg-mode-gear'; b.innerHTML = GEAR;
    var pid = 'lg-set-pop-' + (++popN);
    b.setAttribute('aria-label', 'Theme and glass settings'); b.title = 'Theme and glass settings'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', pid);
    g.appendChild(b); box.appendChild(g);
    var pop = null, panel = null;
    function textRects(skip) {
      var er = el.getBoundingClientRect(), out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) {
        if (!/\S/.test(n.textContent)) continue; var pe = n.parentElement; if (!pe || pe.closest('.lg-mode') || (skip && skip.contains(pe))) continue;
        var rg = document.createRange(); rg.selectNodeContents(n); var r = rg.getBoundingClientRect(); if (!r.width) continue;
        out.push([r.left - er.left, r.top - er.top, r.right - er.left, r.bottom - er.top]);
      }
      return out;
    }
    function place() {
      var W = el.clientWidth, H = el.clientHeight, er = el.getBoundingClientRect(), mb = box.getBoundingClientRect();
      var top0 = Math.round(mb.bottom - er.top + 8), m = 12;
      pop.style.maxHeight = Math.max(120, H - top0 - m) + 'px';
      var pw = pop.offsetWidth, ph = pop.offsetHeight, rects = textRects(pop);
      var cands = [[W - pw - m, top0], [W - pw - m, H - ph - m], [m, top0], [m, H - ph - m], [Math.round((W - pw) / 2), top0], [Math.round((W - pw) / 2), H - ph - m]];
      var best = null, bestA = Infinity;
      cands.forEach(function (c) {
        var x = Math.round(Math.max(m, c[0])), y = Math.round(Math.max(top0, c[1])), a = 0;
        rects.forEach(function (r) { var ox = Math.min(x + pw, r[2]) - Math.max(x, r[0]), oy = Math.min(y + ph, r[3]) - Math.max(y, r[1]); if (ox > 0 && oy > 0) a += ox * oy; });
        if (a < bestA - 0.5) { bestA = a; best = [x, y]; }
      });
      pop.style.left = best[0] + 'px'; pop.style.top = best[1] + 'px';
      pop.classList.toggle('is-over-text', bestA > 0);
    }
    function onDoc(e) { if (pop && !pop.contains(e.target) && !b.contains(e.target)) close(); }
    function onKey(e) { if (e.key === 'Escape') { close(); b.focus(); } }
    function open() {
      if (!pop) {
        pop = document.createElement('div'); pop.className = 'lg-set-pop'; pop.id = pid; pop.hidden = true;
        pop.setAttribute('role', 'dialog'); pop.tabIndex = -1; pop.setAttribute('aria-label', 'Theme and glass settings');
        panel = LG.settingsPanel(pop, { compact: true, target: opts.settingsTarget, title: 'Settings' });
        el.appendChild(pop);
      }
      pop.hidden = false; panel.update(); place();
      requestAnimationFrame(function () { pop.classList.add('is-open'); });
      b.setAttribute('aria-expanded', 'true');
      document.addEventListener('pointerdown', onDoc, true); document.addEventListener('keydown', onKey);
      pop.focus({ preventScroll: true }); // the dialog itself takes focus (no ring on a chip); Tab moves into it
    }
    function close() {
      if (!pop || pop.hidden) return;
      pop.classList.remove('is-open'); pop.hidden = true;
      b.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', onDoc, true); document.removeEventListener('keydown', onKey);
    }
    b.addEventListener('click', function () { if (pop && !pop.hidden) close(); else open(); });
    window.addEventListener('resize', function () { if (pop && !pop.hidden) place(); });
  }

  /* Auto-mount every stage marked data-lit-stage */
  LG.mountAll = function (root) { (root || document).querySelectorAll('[data-lit-stage]').forEach(function (s) { LG.stage(s); }); };
  window.LitGlass = LG;
})();

"""Vivid main button with clear text; warmer-neutral Bone; softer sea-glass Coastal; Galaxy nebula clouds.
Apply to a copy of version 121, then run qa/themes.js."""
import sys,re
W=sys.argv[1]
def rd(f): return open(W+'/'+f,encoding='utf8').read()
def wr(f,s): open(W+'/'+f,'w',encoding='utf8').write(s)
def rep(s,a,b,n=1):
    assert s.count(a)==n,(a[:60],s.count(a)); return s.replace(a,b)
s=rd('components/bundle.js')

# --- Bone: warm white instead of beige
a=s.index("{ id: 'bone', name: 'Bone'"); b=s.index("// Light sea blue ground", a)
bone=s[a:b]
for o,n in [('#f3eee4','#f5f3ef'),('#faf6ec','#fcfbf8'),('#e4ddcd','#e6e3dd'),('#ebe5d7','#ecebe6'),('#ece5d6','#ecebe6'),
            ('#f8f3e7','#f9f8f4'),('#d9d0bc','#dbd8d0'),('#faf6ecd9','#fcfbf8d9'),('#fffdf5cc','#fffefbcc'),('#fffdf5e6','#fffefbe6'),
            ('#fffdf5','#fffefb'),('#faf6ecc2','#fcfbf8c2'),('#faf6ece6','#fcfbf8e6')]:
    bone=bone.replace(o,n)
s=s[:a]+bone+s[b:]

# --- Coastal: sea-glass teal on warm white instead of cool blue
a=s.index("{ id: 'coastal', name: 'Coastal', base: 'light',\n"); b=s.index("// Off-black with almost no gradient", a)
co=s[a:b]
for o,n in [('#eaf2f6','#f0f4f1'),('#d9e7ee','#e0e8e4'),('#e3edf1','#e8eeea'),('#1a1f24','#1a2120'),('#565e63','#545f5c'),('#636a6e','#616c69'),
            ('#e3eef4','#e9efeb'),('#f3f6f4','#f8f7f1'),('#cfe2ec','#d5e5de'),
            ("['#4fd8ff', '#2f8fe0', '#6aa8ff', '#7fe0e0', '#f0a07a']","['#7fdccb', '#3fa9a6', '#8cc7c0', '#b9e6c8', '#f2ad82']"),
            ('#2e9bd6','#2fa39a'),('#0f5f8f','#10655f'),('#2688c2','#1f857d'),('oklch(78% 0.11 225)','oklch(80% 0.08 190)'),
            ("['#1f8fc9', '#f0875a', '#27b0a0',","['#1f9b92', '#f0875a', '#3f86b8',")]:
    co=rep(co,o,n,co.count(o)) if o in co else co
s=s[:a]+co+s[b:]

# --- vivid key colours
s=rep(s,"[['pearl', '#0046c8'], ['opalite', '#7a1fa6'], ['bone', '#1f5478'], ['coastal', '#005a94'], ['onyx', '#1c5ae0'], ['midnight', '#3f52e0'], ['galaxy', '#6d28d9']]",
        "[['pearl', '#0052e6'], ['opalite', '#8e14c8'], ['bone', '#1d5fb4'], ['coastal', '#00776f'], ['onyx', '#2563ff'], ['midnight', '#4353ff'], ['galaxy', '#8a1cf0']]")
s=rep(s,"sc.filament.key = { color: '#4fe3b4', ink: '#0c1512' }","sc.filament.key = { color: '#22f0a6', ink: '#03130c' }")
for o,n in [('#ffc21f','#ffb300'),('#ffbe33','#ffb81a')]:
    assert o in s; s=s.replace(o,n)
# a colour set on one button also colours its face
s=rep(s,"var kv = d.litColor || getComputedStyle(n)","if (d.litColor) n.style.setProperty('--lg-key', d.litColor); var kv = d.litColor || getComputedStyle(n)")

# --- Galaxy nebula
s=rep(s,"uniform vec3 uLG[7];uniform float uGS;',","uniform vec3 uLG[7];uniform float uGS;uniform float uNeb;',")
neb="""    'uniform sampler2D uNebT;vec3 nebula(vec2 p){if(uNeb<=0.)return vec3(0);vec2 q=vec2(p.x,p.y+uView.x)/max(uView.y,1.);return textureLod(uNebT,q*.5,0.).rgb*uNeb;}',
"""
a=s.index("    'vec3 ground(vec2 p){return mix(uGround,uGround2"); s=s[:a]+neb+s[a:]
s=rep(s,"kneeD(ground(p)+lights(p,f)*g),f);}'","kneeD(ground(p)+(lights(p,f)+nebula(p))*g),f);}'")
s=rep(s,"  var UNIFORMS = [","""  // Galaxy's clouds: painted once into a small picture that the shader samples (cheap to compile and to draw)
  var NEB = null, NN = 384;
  function nebulaPixels() {
    if (NEB) return NEB;
    var h = function (x, y) { var v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
    var nn = function (x, y) { var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      return (h(i, j) * (1 - fx) + h(i + 1, j) * fx) * (1 - fy) + (h(i, j + 1) * (1 - fx) + h(i + 1, j + 1) * fx) * fy; };
    var nf = function (x, y) { var v = 0, a = .5, t; for (var k = 0; k < 4; k++) { v += a * nn(x, y); t = 1.6 * x - 1.2 * y; y = 1.2 * x + 1.6 * y; x = t; a *= .5; } return v; };
    var ss = function (a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    NEB = new Uint8Array(NN * NN * 3);
    for (var y = 0; y < NN; y++) for (var x = 0; x < NN; x++) {
      var qx = x / NN * 2, qy = y / NN * 2, wx = nf(qx * 2.1, qy * 2.1), wy = nf(qx * 2.1 + 7.3, qy * 2.1 + 7.3);
      var a = nf(qx * 2.4 + wx * 2.2, qy * 2.4 + wy * 2.2), b = nf(qx * 1.9 - wx * 1.7 + 3.1, qy * 1.9 - wy * 1.7 + 3.1), c = nf(qx * 3.3 + wy * 2.6 + 9, qy * 3.3 + wx * 2.6 + 9);
      var A = ss(.38, .82, a), B = ss(.34, .80, b), C = ss(.52, .86, c), S = Math.pow(ss(.55, .9, a * b * 2.1), 2) * .35;
      var k = (1 - .62 * ss(.45, .75, nf(qx * 4.2 + wx * 1.4 + 21, qy * 4.2 + wy * 1.4 + 21))) * .30 * 255;
      var col = [.62 * A + .16 * B + .9 * S, .05 * A + .08 * B + .46 * C + .42 * S, .55 * A + .72 * B + .62 * C + .5 * S];
      for (var n = 0; n < 3; n++) NEB[(y * NN + x) * 3 + n] = Math.min(255, col[n] * k);
    }
    return NEB;
  }
  var UNIFORMS = [""")
s=rep(s,"UNIFORMS.forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });","UNIFORMS.forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); }); var nt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, nt); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, NN, NN, 0, gl.RGB, gl.UNSIGNED_BYTE, nebulaPixels()); ['MIN', 'MAG'].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + f + '_FILTER'], gl.LINEAR); }); ['S', 'T'].forEach(function (a) { gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + a], gl.MIRRORED_REPEAT); });")
s=rep(s,"'uLG', 'uGS',","'uLG', 'uGS', 'uNeb',")
s=rep(s,"gl.uniform1f(U.uGS, grd.gs);","gl.uniform1f(U.uGS, grd.gs); gl.uniform1f(U.uNeb, grd.lm ? 0 : grd.neb);")
s=rep(s,"ng: ng, ga: fv('--ground-glow', 1),","ng: ng, neb: fv('--nebula-cloud', 0), ga: fv('--ground-glow', 1),")
s=rep(s,"['ground.glow.colors.4', '--nebula-5'],","['ground.glow.colors.4', '--nebula-5'], ['ground.glow.cloud', '--nebula-cloud'],")
s=rep(s,"glow: { strength: 0.28, size: 0.5, colors:","glow: { strength: 0.28, size: 0.5, cloud: 1, colors:")
wr('components/bundle.js',s)

c=rd('components/bundle.css')
c+="""
/* main button: a solid vivid face inside the glass rim, with heavy text */
.lg-stage .lg-btn.primary.primary:not(:disabled) { font-weight: 700; background: var(--lg-key) !important; background-clip: padding-box !important; border: 2px solid transparent; }
.lg-stage.is-lit .lg-btn.primary.primary:not(:disabled) { box-shadow: inset 0 1px 0 #ffffff59; }
.lg-stage .lg-dt-btn.is-primary { background: var(--lg-key, var(--brand-strong)); color: var(--lg-key-ink, #fff); font-weight: 700; }
@media (hover: hover) and (pointer: fine) { .lg-stage .lg-btn.primary.primary:not(:disabled):hover, .lg-stage .lg-dt-btn.is-primary:hover { filter: brightness(1.08); } }
.lg-stage .lg-btn.primary.primary:not(:disabled):active, .lg-stage .lg-dt-btn.is-primary:active { filter: brightness(.92); }
/* Galaxy without the glass engine */
[data-palette="galaxy"] .lg-stage:not(.is-lit):not(.is-mist) { background-image: radial-gradient(60% 55% at 22% 30%, #8d128055, transparent 70%), radial-gradient(55% 60% at 78% 62%, #2a14a866, transparent 72%), radial-gradient(45% 40% at 60% 18%, #00708a40, transparent 70%); }
"""
wr('components/bundle.css',c)

# --- highlight: the glass edge from Select's hovered option, on any component
s=rd('components/bundle.js')
s=rep(s,"    { name: 'effects', css: '--lit-quality'","""    { name: 'highlight', css: '--glass-highlight', default: 'off', options: ['off', 'hover', 'on'], words: ['Off', 'On hover', 'On'], out: 'data-glass-highlight', ev: 'lit:highlight',
      label: 'Highlight', group: 'Theme', meaning: 'A bright glass edge that draws the eye: off, on hover, or always. For one component: LitquidGlass.set(element, { highlight: true }).' },
    { name: 'effects', css: '--lit-quality'""")
s=rep(s,"  LG.set = function (el, values) { return LG.configure(values, el, { persist: false }); };","""  LG.set = function (el, values) {
    if (values && 'highlight' in values) {
      var h = values.highlight; values = Object.assign({}, values); delete values.highlight;
      if (h === null || h === undefined) el.removeAttribute('data-lit-highlight'); else el.setAttribute('data-lit-highlight', h === true ? 'on' : h || 'off');
      if (!Object.keys(values).length) return;
    }
    return LG.configure(values, el, { persist: false });
  };
  var hlAsked = false;
  function highlights() {
    hlAsked = false;
    var all = document.querySelector('[data-glass-highlight="on"], [data-glass-highlight="hover"]');
    document.querySelectorAll((all ? '[data-lit], ' : '') + '[data-lit-highlight], .lg-hl-host').forEach(function (n) {
      var m = n.getAttribute('data-lit-highlight') || (n.hasAttribute('data-lit') ? getComputedStyle(n).getPropertyValue('--glass-highlight').trim() : '');
      var ring = n.querySelector(':scope > .lg-hl');
      if (m !== 'on' && m !== 'hover') { if (ring) ring.remove(); n.classList.remove('lg-hl-host'); return; }
      if (/^(INPUT|TEXTAREA|SELECT|IMG|CANVAS)$/.test(n.tagName)) return;
      if (!ring) { if (getComputedStyle(n).position === 'static') n.style.position = 'relative'; ring = document.createElement('span'); ring.className = 'lg-hl'; ring.setAttribute('aria-hidden', 'true'); n.appendChild(ring); n.classList.add('lg-hl-host'); }
      if (ring.getAttribute('data-when') !== m) ring.setAttribute('data-when', m);
    });
  }
  function askHighlights() { if (!hlAsked) { hlAsked = true; requestAnimationFrame(highlights); } }
  if (typeof MutationObserver === 'function') {
    new MutationObserver(askHighlights).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-lit', 'data-lit-highlight', 'data-glass-highlight'] });
    askHighlights();
  }""")
wr('components/bundle.js',s)
c=rd('components/bundle.css')
c+="""
/* highlight ring */
.lg-hl { position: absolute; inset: 0; border-radius: inherit; corner-shape: inherit; pointer-events: none; z-index: 2; }
.lg-hl::before, .lg-hl::after { content: ""; position: absolute; box-sizing: border-box; border: solid transparent; border-radius: inherit; corner-shape: inherit;
  -webkit-mask: linear-gradient(#000 0 0) padding-box, linear-gradient(#000 0 0) border-box; -webkit-mask-composite: xor; mask: linear-gradient(#000 0 0) padding-box exclude, linear-gradient(#000 0 0) border-box; }
.lg-hl::before { inset: 0; border-width: 2px; background: linear-gradient(115deg, var(--ed-a) 0%, var(--ed-b) 22%, color-mix(in srgb, var(--ed-c) 45%, transparent) 50%, color-mix(in srgb, var(--ed-a) 55%, transparent) 72%, var(--ed-b) 100%) border-box; }
.lg-hl::after { inset: 2px; border-width: 1.25px; background: linear-gradient(115deg, color-mix(in srgb, var(--ed-c) 50%, #fff) 0%, #fff 26%, transparent 60%, color-mix(in srgb, var(--ed-c) 40%, #fff) 100%) border-box; }
[data-theme="dark"] .lg-hl::after { background: linear-gradient(115deg, var(--ed-c) 0%, var(--ed-a) 30%, transparent 60%, var(--ed-c) 100%) border-box; }
.lg-hl[data-when="hover"] { opacity: 0; transition: opacity 160ms; }
.lg-hl-host:hover > .lg-hl[data-when="hover"], .lg-hl-host:focus-within > .lg-hl[data-when="hover"] { opacity: 1; }
"""
wr('components/bundle.css',c)
k=rd('qa/checks-core.js')
k=rep(k,"Off,Calm,Lively,","Off,Calm,Lively,Off,On hover,On,"); k=rep(k,"n==='39,5'","n==='40,6'")
wr('qa/checks-core.js',k)

# --- badges: a clear domed gel that reads large and sharp (status chips share the dome)
c=rd('components/bundle.css')
c+="""
.lg-root .lg-badge.lg-badge.lg-badge { height: 27px; padding: 0 13px; font-size: 13px; font-weight: 700; letter-spacing: .01em; text-shadow: none; color: var(--foreground);
  background: color-mix(in srgb, var(--bc, var(--surface)) 15%, var(--surface));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--bc, #6b7280) 34%, transparent), inset 0 -5px 7px -4px color-mix(in srgb, var(--bc, #6b7280) 55%, transparent), inset 0 2px 2px #fff, 0 4px 8px -4px color-mix(in srgb, var(--bc, #111827) 60%, transparent); }
.lg-root .lg-badge.lg-badge.lg-badge[data-color] { color: color-mix(in srgb, var(--bc) 50%, #06070a); }
.lg-root .lg-badge::after, .lg-root .lg-kpi-chip::after, .lg-root .lg-dt-chip::after { inset: 1.5px 7px auto; height: 34%; border-radius: 99px; corner-shape: round;
  background: linear-gradient(#ffffffe6, #ffffff14); box-shadow: none; }
[data-theme="dark"] .lg-root .lg-badge.lg-badge.lg-badge { color: #fff; background: color-mix(in srgb, var(--bc, #8b93a7) 30%, #15161c);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--bc, #c8cede) 70%, transparent), inset 0 -5px 8px -4px color-mix(in srgb, var(--bc, #c8cede) 75%, transparent), inset 0 1px 1px #ffffff8c, 0 4px 9px -4px #000c; }
[data-theme="dark"] .lg-root .lg-badge.lg-badge.lg-badge[data-color] { color: color-mix(in srgb, var(--bc) 14%, #fff); }
[data-theme="dark"] .lg-root .lg-badge::after, [data-theme="dark"] .lg-root .lg-kpi-chip::after, [data-theme="dark"] .lg-root .lg-dt-chip::after { background: linear-gradient(#ffffff47, #ffffff05); box-shadow: none; }
"""
wr('components/bundle.css',c)

# --- the table sits inside the panel's glass edge instead of painting over it
c=rd('components/bundle.css')
c+="""
.lg-stage .lg-dt-panel[data-lit] > .lg-dt-scroll, .lg-stage.is-lit .lg-dt-panel[data-lit] .lg-dt-scroll { margin-inline: 3px; }
"""
wr('components/bundle.css',c)
# --- Graph Explorer filter chips carry their colour in the glass, with no leading dot
g=rd('components/GraphExplorer/preview.html')
i=g.index('flt.innerHTML = Object.keys(T).map'); j=g.index('\n',i); line=g[i:j]
line2,n=re.subn(r'<i[^>]*></i>','',line,count=1); assert n==1,line
wr('components/GraphExplorer/preview.html',g[:i]+line2+g[j:])

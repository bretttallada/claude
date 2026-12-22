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
neb="""    'float nh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(nh(i),nh(i+vec2(1,0)),f.x),mix(nh(i+vec2(0,1)),nh(i+vec2(1,1)),f.x),f.y);}',
    'float nf(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*nn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}',
    'vec3 nebula(vec2 p){if(uNeb<=0.)return vec3(0);vec2 q=vec2(p.x,p.y+uView.x)/max(uView.y,1.);vec2 w=vec2(nf(q*2.1),nf(q*2.1+7.3));float a=nf(q*2.4+w*2.2),b=nf(q*1.9-w*1.7+3.1),c=nf(q*3.3+w.yx*2.6+9.);',
    ' vec3 col=vec3(.62,.05,.55)*smoothstep(.38,.82,a)+vec3(.16,.08,.72)*smoothstep(.34,.80,b)+vec3(.0,.46,.62)*smoothstep(.52,.86,c);col+=vec3(.9,.42,.5)*pow(smoothstep(.55,.9,a*b*2.1),2.)*.35;',
    ' float dust=smoothstep(.45,.75,nf(q*4.2+w*1.4+21.));return col*(1.-.62*dust)*.30*uNeb;}',
"""
a=s.index("    'vec3 ground(vec2 p){return mix(uGround,uGround2"); s=s[:a]+neb+s[a:]
s=rep(s,"kneeD(ground(p)+lights(p,f)*g),f);}'","kneeD(ground(p)+(lights(p,f)+nebula(p))*g),f);}'")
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
    document.querySelectorAll('[data-lit], [data-lit-highlight], .lg-hl-host').forEach(function (n) {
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
    new MutationObserver(askHighlights).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-lit', 'data-lit-highlight', 'data-glass-highlight', 'data-palette', 'style'] });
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
k=rep(k,"Off,Calm,Lively,","Off,Calm,Lively,Off,On hover,On,"); k=rep(k,"n==='39,5'","n==='39,6'")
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

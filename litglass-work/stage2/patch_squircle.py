"""Stage 2, step 2: one squircle curve and radius for the engine and CSS. Run after patch_slider.py."""
import sys,re,glob
W=sys.argv[1]
def parts(v):
    out=[];d=0;cur=''
    for ch in v:
        d+=(ch=='(')-(ch==')')
        if ch.isspace() and d==0:
            if cur: out.append(cur);cur=''
        else: cur+=ch
    if cur: out.append(cur)
    return out
def scale(m):
    prop,val=m[1],m[2].strip()
    imp=' !important' if '!important' in val else ''
    val=val.replace('!important','').strip()
    out=[]
    for t in parts(val):
        if t in('/','0','inherit','initial','unset') or '%' in t or 'pill' in t or re.match(r'9{3,}px',t) or not re.search(r'px|var\(',t): out.append(t)
        else: out.append('calc(%s * var(--lg-rk, 1))'%t)
    extra='; corner-shape: round !important' if val=='50%' else ''
    return prop+': '+' '.join(out)+imp+extra
CURVE='var(--lg-corner, superellipse(1.585))'   # superellipse(1.585) is the engine's exponent 3
def css(s):
    s=re.sub(r'(?<![-\w])(border(?:-(?:top|bottom|start|end)-(?:left|right|start|end))?-radius)\s*:\s*([^;}"<]+)',scale,s)
    return re.sub(r'corner-shape:\s*squircle',lambda m:'corner-shape: '+CURVE,s)
EXCL='.lg-avatar, .lg-avatar-dot, .lg-dt-av, .lg-dt-dot, .lg-dt-ldot, .lg-radio-dot, .lg-radio-fill, .lg-ring-core, .lg-blob'
TAIL='''
/* Stage 2: one corner for engine and CSS. Squircle radii are the element's radius times --glass-squircle-radius. */
:root[data-glass-shape="squircle"], [data-glass-shape="squircle"], [data-lit-shape="squircle"] { --lg-rk: var(--glass-squircle-radius, 1.5); }
[data-glass-shape="pill"], [data-lit-shape="pill"] { --lg-rk: 1; }
:root[data-glass-shape="squircle"] *:not(%(e)s),
:root[data-glass-shape="squircle"] *:not(%(e)s)::before,
:root[data-glass-shape="squircle"] *:not(%(e)s)::after { corner-shape: %(c)s; }
/* inner radius = container radius less the gap */
:root[data-glass-shape="squircle"] {
  & .lg-dialog .lg-btn.sm.sm { border-radius: 8px; }
  & .lg-gx .lg-gx-cv.lg-gx-cv, & .lg-gx .lg-gx-side.lg-gx-side, & .lg-sw .lg-sw-q.lg-sw-q { border-radius: 17px; }
  & .lg-pp-lens.lg-pp-lens { border-radius: 18px; }
  & .lg-toast-stack .lg-toast, & .toast-stage .lg-toast { border-radius: 18px; }
  & .lg-slider-ridges::before { border-radius: 6.4px; }
  & .lg-dt-gh::after { border-radius: 4.5px; }
  & .lg-kpi-sks { border-radius: 13px; }
}
'''%{'e':EXCL,'c':CURVE}
p=W+'/components/bundle.css';s=open(p,encoding='utf8').read();open(p,'w',encoding='utf8').write(css(s)+TAIL)
for p in glob.glob(W+'/components/*/preview.html'):
    s=open(p,encoding='utf8').read();n=css(s)
    if n!=s: open(p,'w',encoding='utf8').write(n)
p=W+'/components/bundle.js';b=open(p,encoding='utf8').read()
def rep(a,c):
    global b
    assert b.count(a)==1,(b.count(a),a); b=b.replace(a,c)
rep("Math.min(shape ? rad * P.squircleRadius : rad, hmin)","Math.min(rad, hmin)")
rep("var c = clampP(p, v); if (c != null) t.style.setProperty(p.css, fmt(p, c));","var c = clampP(p, v); if (c != null) t.style.setProperty(p.css, fmt(p, c)); if (c != null && p.name === 'squircleExponent') t.style.setProperty('--lg-corner', 'superellipse(' + Math.log2(c).toFixed(3) + ')');")
open(p,'w',encoding='utf8').write(b)

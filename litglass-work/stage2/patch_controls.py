"""Stage 2 shared controls: one set of names at global, theme and component level. Run after patch_edge.py."""
import sys,re
W=sys.argv[1]
p=W+'/components/bundle.js';b=open(p,encoding='utf8').read()
def rep(a,c,n=1):
    global b
    k=b.count(a); assert k==n if n else k>0,(k,a[:90]); b=b.replace(a,c)
# --- the settings (global slider, CSS variable, saved choice, per element)
rep("    { name: 'squircleExponent', css:", """    { name: 'glassiness', css: '--glass-glassiness', default: 50, min: 0, max: 100, step: 5, label: 'Glassiness', group: 'Body', el: 1,
      meaning: '0 solid surface, 50 the standard glass, 100 very glassy (deeper bend, no frost, more colour split). Per element: data-lit-glassiness.' },
    { name: 'edgeStrength', css: '--glass-edge-strength', default: 1, min: 0, max: 2, step: 0.1, label: 'Edge light', group: 'Edge', el: 1,
      meaning: 'Strength of the lit glass edge: 0 none, 1 standard, 2 strong. Per element: data-lit-edge.' },
    { name: 'iridescence', css: '--glass-iridescence', default: 1, min: 0, max: 2.5, step: 0.1, label: 'Iridescence', group: 'Edge', el: 1,
      meaning: 'How far the edge light parts into the theme colours: 0 white edge, 1 standard, 2.5 strong. Per element: data-lit-iridescence.' },
    { name: 'tintAmount', css: '--glass-tint-amount', default: 0.5, min: 0, max: 1, step: 0.05, label: 'Tint colour amount', group: 'Body', el: 1,
      meaning: 'How much of tintColor goes into the glass. Per element: data-lit-tint-amount.' },
    { name: 'squircleExponent', css:""")
rep("    { name: 'effects', css: '--lit-quality'", """    { name: 'motion', css: '--glass-motion', default: 'calm', options: ['off', 'calm', 'lively'], words: ['Off', 'Calm', 'Lively'], out: 'data-glass-motion', ev: 'lit:motion',
      label: 'Motion', group: 'Theme', meaning: 'Tilt light and glass swell: off, calm or lively. Reduced motion always wins.' },
    { name: 'effects', css: '--lit-quality'""")
# tint colour is a colour, not a number
rep("      var p = pdef(k); if (!p) return;\n","""      if (k === 'tintColor') { if (v) t.style.setProperty('--glass-tint-color', v); else t.style.removeProperty('--glass-tint-color'); return; }
      var p = pdef(k); if (!p) return;
""")
rep("  LG.configure = function (values, target, opts) {","""  // set one component (or a subtree) from code: LitquidGlass.set(element, { glassiness: 80, tintColor: '#3f52e0', motion: 'off' })
  LG.set = function (el, values) { return LG.configure(values, el, { persist: false }); };
  LG.configure = function (values, target, opts) {""")
rep("['glass.rim', '--glass-rim'],","""['glass.rim', '--glass-rim'], ['glass.glassiness', '--glass-glassiness'], ['glass.edgeStrength', '--glass-edge-strength'], ['glass.iridescence', '--glass-iridescence'],
      ['glass.tintColor', '--glass-tint-color'], ['glass.tintAmount', '--glass-tint-amount'],""")
# --- engine: a per-element channel (edge strength, iridescence, solidness)
rep("uniform vec4 uSE[16];","uniform vec4 uSE[16];uniform vec4 uSF[16];")
rep("'uSE', 'uST',","'uSE', 'uSF', 'uST',")
rep("SE = new Float32Array(MAXS * 4),","SE = new Float32Array(MAXS * 4), SF = new Float32Array(MAXS * 4),")
rep("gl.uniform4fv(U.uSE, SE);","gl.uniform4fv(U.uSE, SE); gl.uniform4fv(U.uSF, SF);")
rep("put(SE, ns * 4);","put(SE, ns * 4); put(SF, ns * 4);")
rep("new Float32Array(MAXS * 24 +","new Float32Array(MAXS * 28 +")
i=b.index("var gG = parseFloat(getComputedStyle(el)"); j=b.index("var ns = 0, dispK",i); b=b[:i]+b[j:]
rep("if (gUp > 0) {","""var gG = numP(d.litGlassiness, 'glassiness', q.glassiness), gUp = Math.max(0, (gG - 50) / 50), gDn = Math.min(1, gG / 50), gOp = 1 - gDn;
        SF.set([numP(d.litEdge, 'edgeStrength', q.edgeStrength) * (0.35 + 0.65 * gDn) * (1 + 0.7 * gUp), numP(d.litIridescence, 'iridescence', q.iridescence), gOp, 0], ns * 4);
        if (gUp > 0) {""")
rep("P.squircleExponent, P.labelGuard, gOp, 0]","P.squircleExponent, P.labelGuard, 0, 0]")
rep("uP[3].z","uSF[i].z",0)
rep("float dimr=min(1.,uSC[i].z/.55);dimr*=dimr;","float dimr=min(1.,uSC[i].z/.55);dimr*=dimr*uSF[i].x;float iri=uSF[i].y;")
rep("mix(vec3(1.),rimC,.95)","mix(vec3(1.),rimC,min(1.,.95*iri))")
rep("mix(vec3(1.),rimC,.9)","mix(vec3(1.),rimC,min(1.,.9*iri))")
rep("(1.+.16*float(c3-1))","(1.+.16*iri*float(c3-1))")
rep("clamp(hi,0.,1.)*.92","clamp(hi*dimr,0.,1.)*.92")
# iridescence also spreads the colour bands apart, so 0 and 2.5 look clearly different (1 is unchanged)
rep("(vec3(t)-vec3(.75,1.25,1.8))/.72","(vec3(t)-(vec3(1.25)+(vec3(.75,1.25,1.8)-1.25)*iri))/.72")
rep("(vec3(t)-bw*vec3(.215,.285,.36))","(vec3(t)-bw*(vec3(.285)+(vec3(.215,.285,.36)-.285)*iri))")
rep("(vec3(t)-vec3(.95,1.2,1.5))/.62","(vec3(t)-(vec3(1.2)+(vec3(.95,1.2,1.5)-1.2)*iri))/.62")
rep("(vec3(t)-bw*vec3(.215,.243,.272))","(vec3(t)-bw*(vec3(.243)+(vec3(.215,.243,.272)-.243)*iri))")
# --- tint colour from CSS when the element names none
rep("n.__lgP = readParams(ncs, true);","n.__lgP = readParams(ncs, true); n.__lgTC = ncs.getPropertyValue('--glass-tint-color').trim();")
rep("var gc = d.litColor ? parseColor(d.litColor) : null;","""var tcol = d.litTintColor || n.__lgTC, gc = d.litColor ? parseColor(d.litColor) : tcol ? parseColor(tcol) : null;""")
rep("var dep = Math.max(0.35, Math.min(1, Math.abs(tint)));","var dep = !d.litColor && tcol ? 2 * numP(d.litTintAmount, 'tintAmount', q.tintAmount) : Math.max(0.35, Math.min(1, Math.abs(tint)));")
rep("'data-lit-key', 'data-lit-shape']","'data-lit-key', 'data-lit-shape', 'data-lit-glassiness', 'data-lit-edge', 'data-lit-iridescence', 'data-lit-tint-color', 'data-lit-tint-amount']")
# --- motion: tilt and swell
rep("var gt = n.__lgT || NO_T;","""var mo = n.__lgMo, gt = n.__lgT || NO_T;
        if (mo === 'off') gt = NO_T; else if (mo === 'lively' && n.__lgT) gt = [gt[0] * 1.8, gt[1] * 1.8, 1 + (gt[2] - 1) * 1.8, 1 + (gt[3] - 1) * 1.8];""")
rep("n.__lgTC = ncs.getPropertyValue('--glass-tint-color').trim();","n.__lgTC = ncs.getPropertyValue('--glass-tint-color').trim(); n.__lgMo = ncs.getPropertyValue('--glass-motion').trim();")
rep("window.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; TL.x.t = e.clientX / window.innerWidth * 2 - 1; TL.y.t = e.clientY / window.innerHeight * 2 - 1;",
    "window.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; var tm = getComputedStyle(el).getPropertyValue('--glass-motion').trim(), tk = tm === 'off' ? 0 : tm === 'lively' ? 1.6 : 1; TL.x.t = tk * (e.clientX / window.innerWidth * 2 - 1); TL.y.t = tk * (e.clientY / window.innerHeight * 2 - 1);")
open(p,'w',encoding='utf8').write(b)
p=W+'/components/bundle.css';s=open(p,encoding='utf8').read()
s+='''
/* Stage 2: without live glass (Medium, Low, or no WebGL) the same settings drive the CSS material, once one has been set */
:is([data-lit-tuned], [data-lit-tuned] *) .lg-stage:not(.is-lit) [data-lit]:not(.primary), .lg-stage:not(.is-lit) [data-lit][data-lit-tuned]:not(.primary) {
  background-color: color-mix(in srgb, color-mix(in srgb, var(--glass-tint-color, var(--surface)) calc(var(--glass-tint-amount, .5) * 100%), var(--surface)) calc(100% - var(--glass-glassiness, 50) * 1%), transparent) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--brand) calc(var(--glass-edge-strength, 1) * 30%), transparent), inset 0 1px 0 color-mix(in srgb, #fff calc(var(--glass-edge-strength, 1) * 40%), transparent) !important; }
:root[data-glass-motion="off"] .lg-root *, .lg-root[data-glass-motion="off"] *, [data-glass-motion="off"] .lg-root * { transition-duration: 0s !important; }
'''
open(p,'w',encoding='utf8').write(s)

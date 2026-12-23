# Stage 3: theme builder. Run once on a copy of version 122 (1797984008-f309): python3 -I patch.py <artifact-root>
import sys, pathlib
root = pathlib.Path(sys.argv[1]); here = pathlib.Path(__file__).resolve().parent
js = root / 'components/bundle.js'; s = js.read_text()
def sub(old, new, count=1):
    global s
    assert s.count(old) == count, (s.count(old), old)
    s = s.replace(old, new)
assert 'LG.themeBuilder' not in s, 'already patched'
# custom gradient backgrounds: the shader samples a picture of the gradient
sub("'vec3 ground(vec2 p){return mix(uGround,uGround2,clamp((p.y+uView.x)/uView.y,0.,1.));}',",
    "'uniform sampler2D uGndT;uniform float uGnd;vec3 ground(vec2 p){float y=clamp((p.y+uView.x)/uView.y,0.,1.);return uGnd>.5?textureLod(uGndT,vec2(p.x/uRes.x,y),0.).rgb:mix(uGround,uGround2,y);}',")
sub("'uGround2', 'uExp',", "'uGround2', 'uGnd', 'uGndT', 'uExp',")
sub("return { top: top.slice(0, 3),", "var key = cs.getPropertyValue('--lit-ground-custom').trim(), img = (el.__lgTheme || {}).stageGround === 'gradient' && LG.__grounds && LG.__grounds[key] || null;\n      return { img: img, top: top.slice(0, 3),")
sub("gl.uniform3fv(U.uGround2, grd.bottom);", "gl.uniform3fv(U.uGround2, grd.bottom); gl.uniform1i(U.uGndT, 3); gl.uniform1f(U.uGnd, grd.img ? 1 : 0); if (grd.img) groundTexture(grd.img);")
sub("    function readGround() {", """    var gndTex = null, gndV = 0, gndGl = null;
    function groundTexture(img) {
      gl.activeTexture(gl.TEXTURE3);
      if (gndGl !== gl || !gl.isTexture(gndTex)) { gndGl = gl; gndTex = gl.createTexture(); gndV = 0; }
      gl.bindTexture(gl.TEXTURE_2D, gndTex);
      if (gndV !== img.v) { gndV = img.v; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8, gl.RGB, gl.UNSIGNED_BYTE, img.canvas);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
      gl.activeTexture(gl.TEXTURE0);
    }
    function readGround() {""")
# part of the frame signature, so a new picture is redrawn
sub("grd.lm ? 1 : 0, gen].concat(grd.top, grd.bottom), 16);", "grd.lm ? 1 : 0, gen].concat(grd.top, grd.bottom), 16);")
if 'LG.presets' not in s:
    sub("  function presetValues(name) {", "  LG.presets = PRESETS;\n  function presetValues(name) {")
s += (here / 'builder.js').read_text()
js.write_text(s)
css = root / 'components/bundle.css'; css.write_text(css.read_text() + (here / 'builder.css').read_text())
(root / 'components/Playground/preview.html').write_text('''<!-- @dsCard group="Material" height=900 subtitle="Theme builder: background, light and glass, with save, import and export" -->
<style>.tb-frame{height:876px}@media(max-width:760px){.tb-frame{height:auto}}</style>
<div class="lg-root" style="padding:12px"><div class="tb-frame"><div class="tb-host"></div></div></div>
<script>
(function(){ var LG=window.LitquidGlass; if(LG&&LG.themeBuilder) LG.themeBuilder(document.querySelector('.tb-host')); })();
</script>
''')
i = root / 'index.html'; t = i.read_text(); assert '?v=20261223000000' in t; i.write_text(t.replace('?v=20261223000000', '?v=20261223120000'))
import json
dj = root / 'docs.json'; raw = dj.read_text(); d = json.loads(raw)
new = """# Playground (theme builder)

Build a theme against a live preview: background (solid, or a linear, radial, waves or nebula gradient with up to six stops), light, glass and button types. Nothing outside the preview changes until Save theme. Saved themes are personal to the browser; move them with the YAML export and import.

- `LitquidGlass.themeBuilder(element)` draws the builder.
- `LitquidGlass.builder.list()`, `get(id)`, `use(id)`, `remove(id)`, `save(theme)`, `toYaml(theme)`, `fromYaml(text)`, `css(theme, id)`.
- Saved themes are stored under `litquid:themes` and load wherever the bundle loads.
- A saved button type applies with `data-lit-type="name"`.
"""
for asc in (False, True):
    old = json.dumps(d['Playground'], ensure_ascii=asc)
    if raw.count(old) == 1:
        dj.write_text(raw.replace(old, json.dumps(new, ensure_ascii=asc))); break
else:
    raise SystemExit('docs.json: Playground entry not found')

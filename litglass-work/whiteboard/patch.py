import json,re,pathlib,sys,subprocess
w=pathlib.Path('wb'); s=pathlib.Path('.')
def rd(p): return (w/p).read_text()
def wr(p,t): (w/p).write_text(t)
subprocess.run(['git','-C','wb','checkout','-q','HEAD~5','--','components/bundle.js','components/bundle.css','docs.json','index.html','manifest.json','schema'],check=True)
subprocess.run(['git','-C','wb','checkout','-q','HEAD','--','components/GraphExplorer'],check=True)
js=rd('components/bundle.js'); wr('components/bundle.js', js.rstrip('\n')+'\n'+(s/'sheet.js').read_text()+(s/'whiteboard.js').read_text())
wr('components/bundle.css', rd('components/bundle.css').rstrip('\n')+'\n'+(s/'whiteboard.css').read_text()+(s/'sheet.css').read_text())
(w/'components/Whiteboard').mkdir(exist_ok=True)
(w/'components/Sheet').mkdir(exist_ok=True)
wr('components/Sheet/preview.html',(s/'sheet-preview.html').read_text())
wr('components/Whiteboard/preview.html',(s/'preview.html').read_text())
h=rd('index.html')
entry=json.dumps({"name":"Whiteboard","group":"Data","sub":"A free canvas: pen, sticky notes, shapes, connectors and frames; export PNG, SVG and JSON","h":720,"doc":True},separators=(',',':'))
assert h.count(',{"name":"Cover"')==1
sheet=json.dumps({"name":"Sheet","group":"Data","sub":"Small editable tables: formulas, paste from a spreadsheet, CSV and Excel import, shown live on a whiteboard","h":520,"doc":True},separators=(',',':'))
h=h.replace(',{"name":"Cover"',','+entry+','+sheet+',{"name":"Cover"').replace('?v=20261223230000','?v=20261224070000'); wr('index.html',h)
m=rd('manifest.json')
a='"summary": "An editable flowchart with CSV and JSON import and export."\n    }'
assert a in m
m=m.replace(a,a+',\n    {\n      "name": "Sheet",\n      "group": "Data",\n      "summary": "Small editable tables that can show inside other components."\n    },\n    {\n      "name": "Whiteboard",\n      "group": "Data",\n      "summary": "A free canvas for sketching and workshops."\n    }')
a='"components/Flowchart/preview.html"'
i=m.index(a); nl=m.rfind('\n',0,i); ind=m[nl+1:i]
m=m.replace(a,a+',\n'+ind+'"components/Whiteboard/preview.html",\n'+ind+'"components/Sheet/preview.html"',1); json.loads(m); wr('manifest.json',m)
d=json.loads(rd('docs.json')); f=d.get('Flowchart'); print('docs entry shape:',type(f).__name__, str(f)[:300])
doc=(s/'doc.md').read_text()
if isinstance(f,str): d['Whiteboard']=doc
elif isinstance(f,dict):
    e=dict(f); k=max((k for k in e if isinstance(e[k],str)),key=lambda k:len(e[k])); e[k]=doc; d['Whiteboard']=e
d['Sheet']=(s/'sheet.md').read_text()
raw=rd('docs.json'); wr('docs.json', json.dumps(d,ensure_ascii=False,indent=(2 if raw.startswith('{\n') else None),separators=None if raw.startswith('{\n') else (',',':'))+('\n' if raw.endswith('\n') else ''))
sc=json.loads(rd('schema/diagram.schema.json'))
t=rd('schema/diagram.schema.json')
t=t.replace('["modified","datetime",false]]','["modified","datetime",false],["scenes","multiline",false]]',1)
t=t.replace('["flowchart","mindmap"]','["flowchart","mindmap","whiteboard"]').replace('Neutral definition for flowcharts and mind maps.','Neutral definition for flowcharts, mind maps and whiteboards.')
item='"Item": [["diagram","lookup",true,"Diagram"],["type","text",true],["x","number",false],["y","number",false],["w","number",false],["h","number",false],["order","number",false],["text","multiline",false],["colour","text",false],["style","text",false],["points","multiline",false],["from","lookup",false,"Item"],["to","lookup",false,"Item"],["group","text",false],["locked","boolean",false]]'
i=t.index('"Link"'); j=t.index('\n',i); t=t[:j]+',\n    '+item+t[j:]; json.loads(t); wr('schema/diagram.schema.json',t)
subprocess.run(['python3','-I','wb/schema/generate.py'],check=True)

# one wheel rule for every pan-and-zoom view
def sub(path,a,b):
    t=rd(path); assert t.count(a)==1,(path,a[:60]); wr(path,t.replace(a,b))
js=rd('components/bundle.js')
i=js.index("    cv.addEventListener('wheel', function (e) {",js.index('LG.canvasView = function'))
j=js.index("    function gesture() {",i)
js=js[:i]+"""    LG.wheel(cv, {
      pan: function (dx, dy) { v.x -= dx; v.y -= dy; paint(); },
      zoom: zoom
    });
"""+js[j:]
k=js.index("  LG.canvasView = function")
js=js[:k]+"""  /* Wheel over a board: scroll moves it, Shift + scroll or a thumb wheel moves sideways, Ctrl or Cmd + scroll zooms at the pointer.
     Deltas are used as they come, so a free-spinning wheel stays smooth. */
  var outside = -1e9;
  window.addEventListener('wheel', function (e) { if (!e.lgBoard) outside = e.timeStamp; }, { passive: true });
  LG.wheel = function (el, o) {
    /* stops the browser's own middle-button autoscroll */
    el.addEventListener('mousedown', function (e) { if (e.button === 1) e.preventDefault(); });
    el.addEventListener('wheel', function (e) {
      var unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1, dx = e.deltaX * unit, dy = e.deltaY * unit;
      var zooming = e.ctrlKey || e.metaKey;
      if (!zooming) {
        if (e.target.closest && e.target.closest('textarea, select, input, [data-wheel="own"]')) return;
        /* a page scroll already under way carries on past the board */
        if (e.timeStamp - outside < 250) { outside = e.timeStamp; return; }
      }
      e.lgBoard = true; e.preventDefault();
      if (zooming) { o.zoom(Math.exp(-Math.max(-80, Math.min(80, dy)) * 0.003), e.clientX, e.clientY); return; }
      if (e.shiftKey && !dx) { dx = dy; dy = 0; }
      o.pan(dx, dy);
    }, { passive: false });
  };
"""+js[k:]
a="if (e.button || (opts.ignore && e.target.closest(opts.ignore))) return;"
assert js.count(a)==1
js=js.replace(a,"if (e.button > 1 || (opts.ignore && (e.button !== 1 || e.target.closest('.lg-mm-zoom')) && e.target.closest(opts.ignore))) return;\n      if (e.button === 1) e.preventDefault(); /* pressing the wheel drags the board */")
wr('components/bundle.js',js)
sub('components/GraphExplorer/preview.html',"g.addEventListener('pointerdown', function (ev) {","g.addEventListener('pointerdown', function (ev) { if (ev.button === 1) return;")
sub('components/GraphExplorer/preview.html',"cv.addEventListener('wheel', function (ev) { ev.preventDefault(); S.k = Math.max(.3, Math.min(3, S.k * (ev.deltaY < 0 ? 1.1 : .9))); paint(); }, { passive: false });",
"""window.LitquidGlass.wheel(cv, { pan: function (dx, dy) { S.tx -= dx; S.ty -= dy; paint(); }, zoom: function (f, x, y) { var r = cv.getBoundingClientRect(), k = Math.max(.3, Math.min(3, S.k * f)), s = k / S.k, cx = x - r.left - r.width / 2, cy = y - r.top - r.height / 2; S.tx = cx - (cx - S.tx) * s; S.ty = cy - (cy - S.ty) * s; S.k = k; paint(); } });""")


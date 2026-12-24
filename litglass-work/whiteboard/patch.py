import json,re,pathlib,sys,subprocess
w=pathlib.Path('wb'); s=pathlib.Path('.')
def rd(p): return (w/p).read_text()
def wr(p,t): (w/p).write_text(t)
subprocess.run(['git','-C','wb','checkout','-q','HEAD~6','--','components/bundle.js','components/bundle.css','docs.json','index.html','manifest.json','schema'],check=True)
subprocess.run(['git','-C','wb','checkout','-q','HEAD','--','components/GraphExplorer','components/Player'],check=True)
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
h=h.replace(',{"name":"Cover"',','+entry+','+sheet+',{"name":"Cover"').replace('?v=20261223230000','?v=20261224090000'); wr('index.html',h)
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


# list widget, tasks and the Office viewer
NEW=[('ListWidget','list','Condensed to-do lists in four sizes, connected to a table',560),('Tasks','tasks','Tasks as a list, board or Gantt chart with dependencies',640),('PdfEditor','pdf','View, mark up, sign, split and merge PDF files',760),('PhotoAlbum','album','Photo gallery to flip through, draw on and add stickers to',700),('DxfViewer','dxf','View AutoCAD .dxf drawings with layers and measuring',660),('ModelViewer','model','View 3D models: glTF/GLB from Blender, STL and OBJ',660),('Forms','form','Model-style forms, Adaptive Cards, and approve-before-write review of AI values',900),('ComponentSettings','settings','One page for how each component looks, with a developer switch for app users',700),('OfficeViewer','office','Word, Excel and PowerPoint files through Office for the web',460)]
js=rd('components/bundle.js').rstrip('\n')+'\n'+''.join((s/(n+'.js')).read_text() for _,n,_,_ in NEW if n!='settings'); wr('components/bundle.js',js)
wr('components/bundle.css',rd('components/bundle.css').rstrip('\n')+'\n'+''.join((s/(n+'.css')).read_text() for _,n,_,_ in NEW))
h=rd('index.html'); m=rd('manifest.json'); d=json.loads(rd('docs.json'))
for name,n,sub_,height in NEW:
    (w/'components'/name).mkdir(exist_ok=True); wr('components/'+name+'/preview.html',(s/(n+'-preview.html')).read_text())
    h=h.replace(',{"name":"Cover"',','+json.dumps({"name":name,"group":"Data","sub":sub_,"h":height,"doc":True},separators=(',',':'))+',{"name":"Cover"',1)
    a='"summary": "Small editable tables that can show inside other components."\n    }'; assert a in m
    m=m.replace(a,a+',\n    '+json.dumps({"name":name,"group":"Data","summary":sub_+'.'}))
    a='"components/Sheet/preview.html"'; i=m.index(a); ind=m[m.rfind('\n',0,i)+1:i]; m=m.replace(a,a+',\n'+ind+'"components/'+name+'/preview.html"',1)
    d[name]=(s/(n+'.md')).read_text()
h=re.sub(r'\?v=202612240\d+','?v=20261226020000',h); wr('index.html',h); json.loads(m); wr('manifest.json',m)
raw=rd('docs.json'); wr('docs.json', json.dumps(d,ensure_ascii=False,indent=(2 if raw.startswith('{\n') else None),separators=None if raw.startswith('{\n') else (',',':'))+('\n' if raw.endswith('\n') else ''))

# badge colour shows with or without the glass effect; the player's keys stay inside their own space
wr('components/bundle.css',rd('components/bundle.css')+"/* a coloured badge keeps its colour where the glass does not draw */\n.lg-badge.lg-badge[data-color], .lg-root .lg-badge.lg-badge.lg-badge[data-color] { background-image: linear-gradient(color-mix(in srgb, var(--bc) 30%, transparent), color-mix(in srgb, var(--bc) 30%, transparent)); }\n")
t=rd('components/Player/preview.html')
for a,b in [("(1 + 0.4 * k)","(1 + 0.06 * k)"),("(1 + 0.26 * k)","(1 + 0.05 * k)"),("svg { transform: scale(1.14); }","svg { transform: scale(1.04); }")]:
    assert a in t,a; t=t.replace(a,b)
t=t.replace("translateX(3px) scale(1.14)","translateX(1px) scale(1.04)").replace("translateX(-3px) scale(1.14)","translateX(-1px) scale(1.04)")
wr('components/Player/preview.html',t)

# the legend's dot style was catching each badge's colour underlay and drawing it as a bullet
t=rd('components/GraphExplorer/preview.html')
a=".lg-gx-flt .lg-badge i {"
assert t.count(a)==1
wr('components/GraphExplorer/preview.html',t.replace(a,".lg-gx-flt .lg-badge i:not(.lg-badge-under) {"))

# mind map: rewritten in place so it keeps its place and helpers in the bundle
js=rd('components/bundle.js')
i=js.index('  LG.mindMap = function (host, opts) {'); end='\n  };\n})();'; j=js.index(end,i)
js=js[:i]+open('mm-new.js').read().rstrip('\n')[:-len('  };')].rstrip()+js[j:]
wr('components/bundle.js',js)
wr('components/bundle.css',rd('components/bundle.css')+open('mmap.css').read())

# right-click menus and keys, for every new component at once
wr('components/bundle.js',rd('components/bundle.js').rstrip('\n')+'\n'+open('menus.js').read())
wr('components/bundle.css',rd('components/bundle.css')+open('menus.css').read())

wr('components/bundle.js',rd('components/bundle.js').rstrip('\n')+'\n'+open('shell.js').read())
wr('components/bundle.css',rd('components/bundle.css')+open('shell.css').read())
# every standalone preview sits on a glass stage
for n,i in [('PdfEditor','p'),('PhotoAlbum','a'),('DxfViewer','d'),('ModelViewer','m'),('Tasks','t'),('ListWidget','a'),('OfficeViewer','o')]:
    path='components/%s/preview.html'%n; t=rd(path)
    if 'lg-stage' in t: continue
    m=re.search(r'<div id="%s" style="([^"]*)"></div>'%i,t); assert m,n
    inner='display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start' if n=='ListWidget' else ''
    t=t[:m.start()]+'<div class="lg-root" style="padding:12px"><div class="lg-stage" data-light style="padding:16px;box-sizing:border-box"><div id="%s" style="%s"></div></div></div>\n<script>(function(){var s=document.querySelector(".lg-stage");if(window.LitquidGlass)LitquidGlass.stage(s,{seed:2})})();</script>'%(i,inner)+t[m.end():]
    wr(path,t)

# calmer light behind the charts and the new components
wr('components/bundle.css',rd('components/bundle.css')+'\n.lg-stage.is-calm { --ground-glow: .25; --ground-spot: .2; --nebula-cloud: 0; }\n')
for n in ['ConstellationChart','GraphExplorer','ScatterChart','PdfEditor','PhotoAlbum','DxfViewer','ModelViewer','Tasks','ListWidget','OfficeViewer']:
    path='components/%s/preview.html'%n; t=rd(path)
    if 'lg-stage is-calm' not in t:
        assert 'class="lg-stage"' in t,n
        wr(path,t.replace('class="lg-stage"','class="lg-stage is-calm"',1))

# phones: pinch, one-row tools, taller workspaces; canvases may zoom out further on a narrow screen
b=rd('components/bundle.js')
a="v = { x: 0, y: 0, k: 1 }, pts = new Map(), last = null, min = opts.min || 0.5,"
assert b.count(a)==1
b=b.replace(a,"v = { x: 0, y: 0, k: 1 }, pts = new Map(), last = null, min = cv.clientWidth && cv.clientWidth < 640 ? Math.min(0.3, opts.min || 0.5) : opts.min || 0.5,")
wr('components/bundle.js',b.rstrip('\n')+'\n'+open('mobile.js').read())
wr('components/bundle.css',rd('components/bundle.css')+open('mobile.css').read())

wr('components/bundle.js',rd('components/bundle.js').rstrip('\n')+'\n'+open('nav.js').read())
wr('components/bundle.css',rd('components/bundle.css')+open('nav.css').read())

# the settings page wraps the factories, so it goes last
wr('components/bundle.js',rd('components/bundle.js').rstrip('\n')+'\n'+open('settings.js').read())

css=re.sub(r'corner-shape:\s*squircle(\s*!important)?',lambda m:'corner-shape: var(--lg-cs, superellipse(1.585))'+(m.group(1) or ''),rd('components/bundle.css'))
wr('components/bundle.css',css+open('shape.css').read())
import glob
for f in glob.glob('wb/components/*/preview.html'):
    t=open(f).read()
    if re.search(r'corner-shape:\s*squircle',t):
        open(f,'w').write(re.sub(r'corner-shape:\s*squircle',"corner-shape:var(--lg-cs,superellipse(1.585))",t))

wr('components/bundle.js',rd('components/bundle.js')+open('touch.js').read())

# the glow stays, at about two thirds: inner tint alphas and mix amounts only, worked from the original tokens each time
tk=subprocess.run(['git','-C','wb','show','HEAD:tokens.css'],check=True,capture_output=True,text=True).stdout
def soften(m):
    line=m.group(0)
    line=re.sub(r'#(ffdfae|ffba75)([0-9a-f]{2})',lambda x:'#'+x.group(1)+'%02x'%round(int(x.group(2),16)*.62),line)
    return re.sub(r'(var\(--spectrum-(?:cyan|magenta)\)) (\d+)%',lambda x:'%s %d%%'%(x.group(1),round(int(x.group(2))*.62)),line)
wr('tokens.css',re.sub(r'--glass-glow(?:-warm)?:[^;]*;',soften,tk))

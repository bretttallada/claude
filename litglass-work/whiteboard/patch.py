import json,re,pathlib,sys,subprocess
w=pathlib.Path('wb'); s=pathlib.Path('.')
def rd(p): return (w/p).read_text()
def wr(p,t): (w/p).write_text(t)
subprocess.run(['git','-C','wb','checkout','-q','HEAD~3','--','.'],check=True)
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
h=h.replace(',{"name":"Cover"',','+entry+','+sheet+',{"name":"Cover"').replace('?v=20261223230000','?v=20261224030000'); wr('index.html',h)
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

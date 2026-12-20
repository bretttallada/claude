import json,sys,os
P,out,comp,theme=sys.argv[1:5]
t=json.load(open(f"{P}/tokens.json"))
def css():
    th=[x['id'] for x in t['color']['themes']]
    blocks={i:[] for i in th}
    for tok in t['color']['tokens']+t['shadow']['tokens']:
        v=tok['value']
        for i in th:
            val=v if isinstance(v,str) else v.get(i,v[th[0]])
            blocks[i].append(f"--{tok['name']}:{val}")
    r=":root,[data-theme=light]{"+";".join(blocks['light'])+"}[data-theme=dark]{"+";".join(blocks['dark'])+"}"
    o=[]
    for fam in ('spacing','radius','blur','glass','easing'):
        o+= [f"--{x['name']}:{x['value']}" for x in t[fam]['tokens']]
    o+=[f"--font-{k}:{v}" for k,v in t['type']['families'].items()]
    ff="".join(f"@font-face{{font-family:'{f['family']}';src:url('{P}/{f['file']}');font-weight:{f['weight']}}}" for f in t['type']['fonts'])
    return ff+r+":root{"+";".join(o)+"}"
body=open(f"{P}/components/{comp}/preview.html").read()
html=f"""<!doctype html><html data-theme="{theme}"><head><meta charset=utf-8><style>{css()}body{{margin:0;background:var(--background);color:var(--foreground)}}</style>
<link rel=stylesheet href="file://{P}/components/bundle.css">"""+"".join(f'<link rel=stylesheet href="file://{P}/components/_src/{f}">' for f in sorted(os.listdir(P+"/components/_src")) if f.endswith(".css"))+f"""<script src="file://{P}/components/bundle.js"></script>"""+"".join(f'<script src="file://{P}/components/_src/{f}"></script>' for f in sorted(os.listdir(P+"/components/_src")) if f.endswith(".js"))+f"""</head><body>{body}</body></html>"""
open(out,"w").write(html)

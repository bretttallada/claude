const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'wb'); const T={'.js':'text/javascript','.css':'text/css','.woff':'font/woff'};
http.createServer((q,r)=>{let u=q.url.split('?')[0];if(u.startsWith('/p/')){const p=fs.readFileSync(root+'/components/'+u.slice(3)+'/preview.html','utf8');r.writeHead(200,{'content-type':'text/html'});return r.end('<!doctype html><meta charset=utf-8><link rel=stylesheet href=/tokens.css><link rel=stylesheet href=/components/bundle.css><script src=/components/bundle.js></script><body style="margin:0">'+p)}
fs.readFile(root+u,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(u)]||'application/octet-stream'});r.end(d)})}).listen(8795,run);
let fails=0; const ok=(n,c,x)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)))};
async function run(){const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1280,height:900},acceptDownloads:true}),errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto('http://localhost:8795/p/DxfViewer');await pg.waitForTimeout(900);
const info=()=>pg.evaluate(()=>document.getElementById('d').__lgDxf.info());
let i=await info();ok('parsed',i&&i.units===4&&i.items>30&&!Object.keys(i.skipped).length,i);await pg.screenshot({path:'d1.png'});
await pg.click('[aria-label="Measure"]');const at=(p)=>pg.evaluate(p=>{const a=document.getElementById('d').__lgDxf,r=document.querySelector('.lg-dxf canvas').getBoundingClientRect(),s=a.toScreen(p);return[s[0]+r.left,s[1]+r.top]},p);
let a=await at([0,0]),c=await at([8000,0]);await pg.mouse.click(a[0]+3,a[1]-2);await pg.mouse.click(c[0]-3,c[1]+2);
const t=await pg.locator('.lg-mm-status').textContent();ok('measure snaps',t.startsWith('Distance 8000.0 mm'),t);
await pg.getByRole('checkbox',{name:'Lighting'}).uncheck();ok('layer hidden',(await info()).hidden.join()==='Lighting');
await pg.click('[aria-label="Dark background"]');const k=()=>pg.evaluate(()=>document.getElementById('d').__lgDxf.view.k);const k0=await k(),m=await at([4000,2500]);await pg.mouse.move(m[0],m[1]);await pg.keyboard.down('Control');await pg.mouse.wheel(0,-200);await pg.keyboard.up('Control');ok('ctrl scroll zooms',await k()>k0);
await pg.waitForTimeout(200);await pg.screenshot({path:'d2.png'});
const hard=await pg.evaluate(()=>{const L=window.LitquidGlass,t=['0','SECTION','2','ENTITIES','0','HATCH','8','0','70','1','91','1','92','2','72','0','73','1','93','3','10','0','20','0','10','10','20','0','10','10','20','10','0','SPLINE','71','3','40','0','40','0','40','0','40','0','40','1','40','1','40','1','40','1','10','0','20','0','10','1','20','2','10','2','20','2','10','3','20','0','0','ELLIPSE','10','0','20','0','11','5','21','0','40','0.5','0','MTEXT','10','0','20','0','40','2','1','{\\fArial|b0;Line one}\\PLine two','0','MPOINT','0','ENDSEC','0','EOF'].join('\n');const d=L.parseDxf(t);let bin='';try{L.parseDxf('AutoCAD Binary DXF')}catch(e){bin=e.message}return{n:d.items.length,skip:d.skipped,text:d.items.find(x=>x.text).text,bin}});
ok('other entities',hard.n===4&&hard.skip.MPOINT===1&&hard.text==='Line one\nLine two'&&/binary/.test(hard.bin),hard);
await pg.click('[aria-label="Collapse the layer pane"]');ok('pane collapses',await pg.locator('.lg-dxf-layers').isHidden());await pg.click('[aria-label="Show the layer pane"]');ok('pane returns',await pg.locator('.lg-dxf-layers').isVisible());
ok('no page errors',!errs.length,errs.slice(0,4));console.log('fails',fails);process.exit(0)}

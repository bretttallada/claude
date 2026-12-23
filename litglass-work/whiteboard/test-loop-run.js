const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'wb'); const T={'.js':'text/javascript','.css':'text/css','.woff':'font/woff'};
http.createServer((q,r)=>{let u=q.url.split('?')[0];if(u.startsWith('/p/')){const p=fs.readFileSync(root+'/components/'+u.slice(3)+'/preview.html','utf8');r.writeHead(200,{'content-type':'text/html'});return r.end('<!doctype html><meta charset=utf-8><link rel=stylesheet href=/tokens.css><link rel=stylesheet href=/components/bundle.css><script src=/components/bundle.js></script><body style="margin:0">'+p)}
fs.readFile(root+u,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(u)]||'application/octet-stream'});r.end(d)})}).listen(8795,run);
let fails=0; const ok=(n,c,x)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)))};
async function run(){const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1280,height:900},acceptDownloads:true}),errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto('http://localhost:8795/p/Sheet');await pg.waitForTimeout(900);
const t=()=>pg.evaluate(()=>[...document.querySelectorAll('.sheet-demo tbody tr')].map(r=>[...r.querySelectorAll('td:not(.lg-sheet-plus)')].map(c=>c.textContent).join('|')));
const before=await t();const h=await pg.locator('[aria-label="Move row 1"]');await pg.locator('.sheet-demo tbody tr').first().hover();const a=await h.boundingBox(),z=await pg.locator('.sheet-demo tbody tr').nth(2).boundingBox();await pg.mouse.move(a.x+5,a.y+5);await pg.mouse.down();await pg.mouse.move(a.x+5,z.y+z.height/2,{steps:6});await pg.mouse.up();
let now=await t();ok('row dragged, formulas follow',now[2]===before[0]&&now[0]===before[1],[before,now]);
const c0=await pg.locator('.sheet-demo thead th').nth(2).boundingBox(),c1=await pg.locator('.sheet-demo thead th').nth(3).boundingBox();await pg.mouse.move(c0.x+30,c0.y+c0.height/2);await pg.mouse.down();await pg.mouse.move(c1.x+c1.width/2,c1.y+c1.height/2,{steps:6});await pg.mouse.up();await pg.waitForTimeout(200);
const col=await t();const p=now[0].split('|'),q=col[0].split('|');ok('column dragged, formulas follow',q[1]===p[2]&&q[2]===p[1]&&q[3]===p[3],[p,q]);
await pg.click('.sheet-demo [aria-label="New row"]');ok('new row',(await t()).length===before.length+1);await pg.screenshot({path:'s1.png'});
ok('no page errors',!errs.length,errs.slice(0,4));console.log('fails',fails);process.exit(0)}
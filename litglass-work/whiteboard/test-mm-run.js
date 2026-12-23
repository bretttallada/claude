const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'wb'); const T={'.js':'text/javascript','.css':'text/css','.woff':'font/woff'};
http.createServer((q,r)=>{let u=q.url.split('?')[0];if(u.startsWith('/p/')){const p=fs.readFileSync(root+'/components/'+u.slice(3)+'/preview.html','utf8');r.writeHead(200,{'content-type':'text/html'});return r.end('<!doctype html><meta charset=utf-8><link rel=stylesheet href=/tokens.css><link rel=stylesheet href=/components/bundle.css><script src=/components/bundle.js></script><body style="margin:0">'+p)}
fs.readFile(root+u,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(u)]||'application/octet-stream'});r.end(d)})}).listen(8795,run);
let fails=0; const ok=(n,c,x)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)))};
async function run(){const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1280,height:900},acceptDownloads:true}),errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto('http://localhost:8795/p/MindMap');await pg.waitForTimeout(1200);
const d=()=>pg.evaluate(()=>{const h=[...document.querySelectorAll('.lg-mm')][0].parentNode;return h.__lgMindMap.data().nodes});
const n0=(await d()).length;const root=pg.locator('.lg-mm-node.is-root').first();await root.click();
ok('plus and mini bar',await pg.locator('.lg-mm-plus:visible').count()===1&&await pg.locator('.lg-mm-mini:visible').count()===1);
await pg.keyboard.press('Tab');await pg.keyboard.type('Alpha');await pg.keyboard.press('Enter');await pg.waitForTimeout(100);await pg.keyboard.type('Beta');await pg.keyboard.press('Enter');await pg.waitForTimeout(100);await pg.keyboard.press('Escape');await pg.waitForTimeout(100);
let ns=await d();ok('quick capture, empty one removed',ns.length===n0+2&&ns.some(x=>x.label==='Alpha')&&ns.some(x=>x.label==='Beta'),ns.length-n0);
await pg.keyboard.type('Gamma');await pg.keyboard.press('Enter');await pg.waitForTimeout(100);await pg.keyboard.press('Escape');ns=await d();ok('type to rename',ns.some(x=>x.label==='Gamma'),ns.map(x=>x.label).slice(-4));
const node=t=>pg.locator('.lg-mm-node',{hasText:t}).first();
await node('Alpha').click();await pg.locator('[aria-label="Add a child topic"]').click();await pg.keyboard.type('Leaf');await pg.keyboard.press('Tab');await pg.waitForTimeout(100);await pg.keyboard.press('Escape');ns=await d();const al=ns.find(x=>x.label==='Alpha');ok('plus button adds a child',ns.some(x=>x.label==='Leaf'&&x.parent===al.id));
await node('Alpha').click();await pg.locator('[aria-label="Branch colour 6"]').click();ok('colour',(await d()).find(x=>x.id===al.id).colour==='6');
await pg.evaluate(()=>{const dt=new DataTransfer();dt.setData('text/plain','One\n  Two\nThree');document.activeElement.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}))});ns=await d();const one=ns.find(x=>x.label==='One');ok('paste outline',one&&one.parent===al.id&&ns.find(x=>x.label==='Two').parent===one.id&&ns.find(x=>x.label==='Three').parent===al.id);
const a=await node('Three').boundingBox(),bb=await node('One').boundingBox();await pg.mouse.move(a.x+a.width/2,a.y+a.height/2);await pg.mouse.down();await pg.mouse.move(bb.x+bb.width/2,bb.y+3,{steps:8});await pg.mouse.up();ns=await d();const o=l=>ns.find(x=>x.label===l);ok('drag above reorders',o('Three').parent===al.id&&o('Three').order<o('One').order,[o('Three').order,o('One').order]);
await node('Alpha').click();await pg.screenshot({path:'m1.png'});
ok('no page errors',!errs.length,errs.slice(0,4));console.log('fails',fails);process.exit(0)}
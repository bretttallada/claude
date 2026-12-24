const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'wb'); const T={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
http.createServer((q,r)=>{let u=q.url.split('?')[0];if(u==='/t'){const p=fs.readFileSync(root+'/components/Whiteboard/preview.html','utf8');r.writeHead(200,{'content-type':'text/html'});return r.end('<!doctype html><meta charset=utf-8><link rel=stylesheet href=/tokens.css><link rel=stylesheet href=/components/bundle.css><script src=/components/bundle.js></script><script>LitquidGlass.configure({effects:"full"},undefined,{persist:false})</script>'+p)}
fs.readFile(root+u,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(u)]||'application/octet-stream'});r.end(d)})}).listen(8791,run);
let fails=0; const ok=(n,c,d)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(d)))};
async function run(){const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const pg=await b.newPage({viewport:{width:1000,height:820}}),errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.setViewportSize({width:760,height:700});await pg.goto('http://localhost:8791/t');await pg.waitForTimeout(1500);
const wb=pg.locator('.lg-wb').first();await wb.scrollIntoViewIfNeeded();
const q=()=>wb.evaluate(r=>{const c=r.querySelector('.lg-wb-ctx'),i=r.querySelector('.lg-wb-item:not(.is-connector)'),b=i.getBoundingClientRect(),cv=r.querySelector('.lg-mm-cv').getBoundingClientRect();return{hidden:c.hidden,x:Math.round(b.x),y:Math.round(b.y),bottom:Math.round(cv.bottom),h:Math.round(r.getBoundingClientRect().height)}});
const A=await q();await wb.locator('.lg-wb-item.is-note').first().click();await pg.waitForTimeout(500);const B=await q();await pg.keyboard.press('Escape');await pg.waitForTimeout(500);const C=await q();
ok('idle board has no ribbon',A.hidden,A);ok('ribbon appears without moving the drawing',!B.hidden&&Math.abs(B.y-A.y)<=2&&Math.abs(B.x-A.x)<=2,[A,B]);ok('and goes again the same way',C.hidden&&Math.abs(C.y-A.y)<=2,[A,C]);
console.log('fails',fails);process.exit(0)}
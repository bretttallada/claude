const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'wb'); const T={'.js':'text/javascript','.css':'text/css','.woff':'font/woff'};
http.createServer((q,r)=>{let u=q.url.split('?')[0];if(u.startsWith('/p/')){const p=fs.readFileSync(root+'/components/'+u.slice(3)+'/preview.html','utf8');r.writeHead(200,{'content-type':'text/html'});return r.end('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href=/tokens.css><link rel=stylesheet href=/components/bundle.css><script src=/components/bundle.js></script><body style="margin:0">'+p)}
fs.readFile(root+u,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(u)]||'application/octet-stream'});r.end(d)})}).listen(8799,run);
let fails=0; const ok=(n,c,x)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)))};
async function run(){const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const pg=await b.newPage({viewport:{width:390,height:760},hasTouch:true,isMobile:true,deviceScaleFactor:2,acceptDownloads:true}),errs=[];pg.on('pageerror',e=>errs.push(e.message));
const cdp=await pg.context().newCDPSession(pg);
const pinch=async(sel,from,to)=>{const bx=await pg.locator(sel).first().boundingBox();const x=bx.x+bx.width/2,y=bx.y+Math.min(bx.height/2,200);const pt=d=>[{x:x-d,y,id:0},{x:x+d,y,id:1}];await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt(from)[0]]});await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pt(from)});for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pt(from+(to-from)*i/8)});await pg.waitForTimeout(16)}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await pg.waitForTimeout(500)};
const go=async(n,w)=>{await pg.goto('http://localhost:8799/p/'+n);await pg.waitForTimeout(w||1500)};
const wide=async n=>{const o=await pg.evaluate(()=>document.documentElement.scrollWidth-innerWidth);ok(n+' fits the screen',o<=1,o);await pg.screenshot({path:'p-'+n+'.png'})};
const tf=s=>pg.locator(s).evaluate(e=>e.style.transform||e.getAttribute('transform'));
const swipe=async(x,y,dx,dy)=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/8,y:y+dy*i/8}]});await pg.waitForTimeout(16)}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await pg.waitForTimeout(300)};
await go('Whiteboard',2000);const cv=pg.locator('.lg-wb .lg-mm-cv');await cv.scrollIntoViewIfNeeded();
const snap=()=>cv.evaluate(e=>e.style.backgroundPosition+'|'+e.style.backgroundSize);
let a=await snap();let bb=await cv.boundingBox();await swipe(bb.x+60,bb.y+60,90,50);ok('one finger pans empty board',await snap()!==a);
await pg.click('.lg-wb [aria-label="Show everything"]');await pg.waitForTimeout(300);a=await snap();
await pg.click('.lg-wb [aria-label="Next item"]');await pg.waitForTimeout(300);ok('next zooms to an item',await snap()!==a,await pg.locator('.lg-wb .lg-step-name').textContent());const n1=await pg.locator('.lg-wb .lg-step-name').textContent();
await pg.click('.lg-wb [aria-label="Next item"]');await pg.waitForTimeout(300);ok('steps on',await pg.locator('.lg-wb .lg-step-name').textContent()!==n1);await pg.screenshot({path:'n-wb.png'});
a=await snap();bb=await cv.boundingBox();await swipe(bb.x+30,bb.y+30,60,60);ok('pans inside a frame too',await snap()!==a);
await go('MindMap',2000);const m=pg.locator('.lg-mm .lg-mm-cv');await m.scrollIntoViewIfNeeded();
const fs=await pg.locator('.lg-mm-node').nth(2).evaluate(e=>e.getBoundingClientRect().height);ok('topics readable on a phone',fs>=20,fs);await pg.screenshot({path:'n-mm.png'});
await pg.click('.lg-mm [aria-label="Next item"]');await pg.waitForTimeout(400);ok('branch named',(await pg.locator('.lg-mm .lg-step-name').textContent()).startsWith('1/'));await pg.screenshot({path:'n-mm2.png'});
ok('no page errors',!errs.length,errs.slice(0,4));console.log('fails',fails);process.exit(0)}

const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'wb'); const T={'.js':'text/javascript','.css':'text/css'};
http.createServer((q,r)=>{let u=q.url.split('?')[0];if(u.startsWith('/p/')){const p=fs.readFileSync(root+'/components/'+u.slice(3)+'/preview.html','utf8');r.writeHead(200,{'content-type':'text/html'});return r.end('<!doctype html><meta charset=utf-8><link rel=stylesheet href=/tokens.css><link rel=stylesheet href=/components/bundle.css><script src=/components/bundle.js></script><body style="margin:0;min-height:2400px"><div style="height:200px"></div>'+p)}
fs.readFile(root+u,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(u)]||'application/octet-stream'});r.end(d)})}).listen(8793,run);
let fails=0; const ok=(n,c)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n)};
async function run(){const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const pg=await b.newPage({viewport:{width:1000,height:900}}),errs=[];pg.on('pageerror',e=>errs.push(e.message));
for(const [name,cvs,item] of [['Whiteboard','.lg-wb .lg-mm-cv','.lg-wb-item[data-id="a"]'],['Flowchart','.lg-fc .lg-mm-cv','.lg-fc-node'],['MindMap','.lg-mm-cv','.lg-mm-node'],['GraphExplorer','.lg-gx-cv','.lg-gx-cv svg g circle']]){
 await pg.goto('http://localhost:8793/p/'+name);await pg.waitForTimeout(2500);
 let c=pg.locator(cvs).first();if(!await c.count()){ok(name+' canvas found',false);continue}
 await c.scrollIntoViewIfNeeded();await pg.waitForTimeout(name==='GraphExplorer'?6000:400);
 const box=await c.boundingBox(),it=()=>pg.locator(item).first().boundingBox(),sy=()=>pg.evaluate(()=>scrollY);
 await pg.mouse.move(box.x+box.width/2,box.y+Math.min(box.height/2,300));
 let a=await it(),y0=await sy();await pg.mouse.wheel(0,100);await pg.waitForTimeout(350);let z=await it();ok(name+' scroll moves up, page stays '+[Math.round(z.y-a.y),await sy()-y0],Math.abs(z.y-a.y+100)<6&&await sy()===y0);
 a=z;await pg.mouse.wheel(60,0);await pg.waitForTimeout(150);z=await it();ok(name+' thumb wheel moves sideways',Math.abs(z.x-a.x+60)<6);
 a=z;await pg.keyboard.down('Shift');await pg.mouse.wheel(0,-50);await pg.keyboard.up('Shift');await pg.waitForTimeout(150);z=await it();ok(name+' shift + scroll moves sideways '+Math.round(z.x-a.x),Math.abs(z.x-a.x-50)<6&&Math.abs(z.y-a.y)<6);
 a=z;for(let i=0;i<5;i++)await pg.mouse.wheel(0,3);await pg.waitForTimeout(200);z=await it();ok(name+' tiny high-resolution steps move exactly',Math.abs(z.y-a.y+15)<4);
 a=z;await pg.keyboard.down('Control');await pg.mouse.wheel(0,-100);await pg.keyboard.up('Control');await pg.waitForTimeout(250);z=await it();ok(name+' ctrl + scroll zooms in',z.width>a.width*1.1);
 await pg.locator(name==='GraphExplorer'?'body':cvs+' [aria-label="Fit to view"], '+cvs+' [aria-label="Fit all"]').first().click({position:{x:2,y:2},force:name==='GraphExplorer'}).catch(()=>{});await pg.waitForTimeout(200);
 /* wheel button drag */
 a=await it();await pg.mouse.move(a.x+a.width/2,a.y+a.height/2);await pg.mouse.down({button:'middle'});await pg.mouse.move(a.x+a.width/2+70,a.y+a.height/2+40,{steps:5});await pg.mouse.up({button:'middle'});await pg.waitForTimeout(200);z=await it();ok(name+' wheel-button drag pans '+[Math.round(z.x-a.x),Math.round(z.y-a.y)],Math.abs(z.x-a.x-70)<8&&Math.abs(z.y-a.y-40)<8);
 /* a page scroll that starts above the board carries on over it */
 await pg.mouse.move(500,20);await pg.evaluate(()=>scrollTo(0,0));await pg.waitForTimeout(300);const b0=await c.boundingBox();await pg.mouse.move(500,100);await pg.mouse.wheel(0,80);await pg.waitForTimeout(60);await pg.mouse.move(b0.x+b0.width/2,b0.y+100);await pg.mouse.wheel(0,80);await pg.waitForTimeout(100);ok(name+' page scroll passes over the board',await sy()>=150);
}
ok('no page errors',!errs.length);if(errs.length)console.log(errs.slice(0,4));console.log('fails',fails);await b.close();process.exit(0)}

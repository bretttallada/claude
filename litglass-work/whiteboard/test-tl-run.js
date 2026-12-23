const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'wb'); const T={'.js':'text/javascript','.css':'text/css','.woff':'font/woff'};
http.createServer((q,r)=>{let u=q.url.split('?')[0];if(u.startsWith('/p/')){const p=fs.readFileSync(root+'/components/'+u.slice(3)+'/preview.html','utf8');r.writeHead(200,{'content-type':'text/html'});return r.end('<!doctype html><meta charset=utf-8><link rel=stylesheet href=/tokens.css><link rel=stylesheet href=/components/bundle.css><script src=/components/bundle.js></script><body style="margin:0">'+p)}
fs.readFile(root+u,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(u)]||'application/octet-stream'});r.end(d)})}).listen(8795,run);
let fails=0; const ok=(n,c,x)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)))};
async function run(){const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1280,height:900},acceptDownloads:true}),errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto('http://localhost:8795/p/Tasks');await pg.waitForTimeout(1000);
await pg.click('[aria-label="Timeline view"]');await pg.waitForTimeout(200);const n=()=>pg.locator('.lg-tk-entry').count();const a=await n();ok('entries',a>=5,a);
await pg.fill('[aria-label="New timeline entry"]','Power on');await pg.press('[aria-label="New timeline entry"]','Enter');await pg.waitForTimeout(300);ok('add entry',await n()===a+1);
await pg.click('[aria-label="Show Meeting"]');ok('filter',await n()===a);await pg.screenshot({path:'t1.png'});
await pg.click('[aria-label="List view"]');ok('events stay out of the list',await pg.locator('.lg-tk-name',{hasText:'Kick-off'}).count()===0);
await pg.locator('.lg-tk-tick').first().check();await pg.click('[aria-label="Timeline view"]');ok('completion logged',await pg.locator('.lg-tk-entry.is-completed').count()>=1);
ok('no page errors',!errs.length,errs.slice(0,4));console.log('fails',fails);process.exit(0)}
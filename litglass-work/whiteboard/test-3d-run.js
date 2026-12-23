const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'wb'); const T={'.js':'text/javascript','.css':'text/css','.woff':'font/woff'};
http.createServer((q,r)=>{let u=q.url.split('?')[0];if(u.startsWith('/p/')){const p=fs.readFileSync(root+'/components/'+u.slice(3)+'/preview.html','utf8');r.writeHead(200,{'content-type':'text/html'});return r.end('<!doctype html><meta charset=utf-8><link rel=stylesheet href=/tokens.css><link rel=stylesheet href=/components/bundle.css><script src=/components/bundle.js></script><body style="margin:0">'+p)}
fs.readFile(root+u,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(u)]||'application/octet-stream'});r.end(d)})}).listen(8795,run);
let fails=0; const ok=(n,c,x)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)))};
async function run(){const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const pg=await b.newPage({viewport:{width:1280,height:900},acceptDownloads:true}),errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto('http://localhost:8795/p/ModelViewer');await pg.waitForTimeout(2500);
const info=()=>pg.evaluate(()=>document.getElementById('m').__lgModel.info());
let i=await info();ok('sample shown',i.parts===6,[i,await pg.locator('.lg-mm-status').textContent()]);await pg.screenshot({path:'3d.png'});
const d0=i.distance;await pg.locator('.lg-3d-view').focus();await pg.keyboard.press('+');ok('zoom',(await info()).distance<d0);
await pg.locator('.lg-3d input[type=file]').setInputFiles({name:'tri.stl',mimeType:'model/stl',buffer:Buffer.from('solid t\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid t\n')});await pg.waitForTimeout(600);i=await info();ok('stl opens',i.parts===1&&i.zUp&&i.name==='tri.stl',i);
const pos=Buffer.from(new Float32Array([0,0,0,1,0,0,0,1,0]).buffer).toString('base64');
await pg.locator('.lg-3d input[type=file]').setInputFiles({name:'t.gltf',mimeType:'model/gltf+json',buffer:Buffer.from(JSON.stringify({asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:'Tri'}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]}],bufferViews:[{buffer:0,byteLength:36}],buffers:[{byteLength:36,uri:'data:application/octet-stream;base64,'+pos}]}))});await pg.waitForTimeout(600);i=await info();ok('gltf opens',i.name==='t.gltf'&&!i.zUp&&i.parts===1,[i,await pg.locator('.lg-mm-status').textContent()]);
await pg.locator('.lg-3d input[type=file]').setInputFiles({name:'x.blend',mimeType:'application/octet-stream',buffer:Buffer.from('BLENDER')});ok('blend explained',(await pg.locator('.lg-mm-status').textContent()).includes('Export'));
await pg.click('[aria-label="Collapse the parts pane"]');ok('pane collapses',await pg.locator('.lg-3d-parts').isHidden());
ok('no page errors',!errs.length,errs.slice(0,4));console.log('fails',fails);process.exit(0)}

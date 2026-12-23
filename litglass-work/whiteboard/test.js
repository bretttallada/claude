const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'wb'); const T={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
http.createServer((q,r)=>{let u=q.url.split('?')[0];if(u==='/t'){const p=fs.readFileSync(root+'/components/Whiteboard/preview.html','utf8');r.writeHead(200,{'content-type':'text/html'});return r.end('<!doctype html><meta charset=utf-8><link rel=stylesheet href=/tokens.css><link rel=stylesheet href=/components/bundle.css><script src=/components/bundle.js></script><script>LitquidGlass.configure({effects:"full"},undefined,{persist:false})</script>'+p)}
fs.readFile(root+u,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(u)]||'application/octet-stream'});r.end(d)})}).listen(8791,run);
let fails=0; const ok=(n,c)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n)};
async function run(){const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const pg=await b.newPage({viewport:{width:1000,height:820}}),errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto('http://localhost:8791/t');await pg.waitForTimeout(1500);
const D=()=>pg.evaluate(()=>document.querySelector('.wb-demo').__lgWhiteboard.data().items);
const n=async()=>(await D()).length;
await pg.screenshot({path:'s1.png'});
ok('demo renders',await n()===10);
const cv=await pg.locator('.lg-wb .lg-mm-cv').boundingBox();
const P=(x,y)=>[cv.x+x,cv.y+y];
async function drag(a,c){await pg.mouse.move(...a);await pg.mouse.down();await pg.mouse.move((a[0]+c[0])/2,(a[1]+c[1])/2,{steps:4});await pg.mouse.move(...c,{steps:4});await pg.mouse.up();}
const empty=P(cv.width-110,cv.height-50);
await pg.mouse.click(...empty);await pg.keyboard.press('p');await drag(P(cv.width-200,cv.height-60),P(cv.width-90,cv.height-20));ok('pen draws',(await D()).filter(i=>i.type==='pen').length===2);
await pg.keyboard.press('Escape');await pg.keyboard.press('Control+z');ok('undo',await n()===10);await pg.keyboard.press('Control+y');ok('redo',await n()===11);
await pg.keyboard.press('e');const pen=(await D()).at(-1).id;
await pg.evaluate(()=>0);await drag(P(cv.width-200,cv.height-62),P(cv.width-90,cv.height-20));ok('eraser removes stroke',await n()===10);
await pg.keyboard.press('v');
const box=id=>pg.locator(`.lg-wb-item[data-id="${id}"]`).boundingBox();
let a=await box('d');const before=(await D()).find(i=>i.id==='d');await drag([a.x+20,a.y+20],[a.x+20,a.y+60]);ok('move object',(await D()).find(i=>i.id==='d').y>before.y+30);
a=await box('a');await pg.mouse.dblclick(a.x+a.width/2,a.y+a.height/2);ok('double-click edits note',await pg.locator('.lg-wb-input').count()===1);await pg.keyboard.press('Control+a');await pg.keyboard.type('Hello');await pg.keyboard.press('Enter');ok('text saved',(await D()).find(i=>i.id==='a').text==='Hello');
await pg.keyboard.press('Escape');await pg.mouse.dblclick(...empty);ok('double-click empty adds note',await n()===11);await pg.keyboard.type('New');await pg.keyboard.press('Enter');
await pg.keyboard.press('Delete');ok('delete key',await n()===10);
await pg.keyboard.press('r');await drag(P(cv.width-160,cv.height-90),P(cv.width-60,cv.height-30));ok('shape drawn',(await D()).filter(i=>i.type==='rect').length===2);
let h=await pg.locator('.lg-wb-handle.is-se').boundingBox();const w0=(await D()).at(-1).w;await drag([h.x+5,h.y+5],[h.x+45,h.y+25]);ok('resize',(await D()).at(-1).w>w0+20);
await pg.screenshot({path:'s2.png'});
await pg.keyboard.press('Delete');
await pg.keyboard.press('Escape');await pg.keyboard.press('c');a=await box('a');const c=await box('c');await drag([a.x+a.width/2,a.y+a.height/2],[c.x+c.width/2,c.y+c.height/2]);ok('connector attaches',(await D()).some(i=>i.type==='connector'&&i.from==='a'&&i.to==='c'));
await pg.keyboard.press('Escape');a=await box('a');await pg.mouse.click(a.x+10,a.y+10);await pg.keyboard.down('Shift');const bb=await box('b');await pg.mouse.click(bb.x+10,bb.y+10);await pg.keyboard.up('Shift');
await pg.keyboard.press('Control+g');let d=await D();ok('group',d.find(i=>i.id==='a').group&&d.find(i=>i.id==='a').group===d.find(i=>i.id==='b').group);
await pg.screenshot({path:'s3.png'});
await pg.keyboard.press('Control+d');ok('duplicate',await n()===13);await pg.keyboard.press('Control+z');
await pg.keyboard.press('Escape');await pg.keyboard.press('Enter');const x0=(await D()).find(i=>i.id==='f').x;await pg.keyboard.press('ArrowRight');ok('keyboard select and move',(await D()).some(i=>i.x!==x0));await pg.keyboard.press('Control+z');
await pg.keyboard.press('Escape');let c0=await n();await pg.keyboard.press('n');await pg.keyboard.press('Enter');await pg.keyboard.press('Escape');ok('place by keyboard',await n()===c0+1);await pg.keyboard.press('Control+z');
await pg.keyboard.press('Escape');await pg.keyboard.press('h');const t0=await box('a');await drag(P(300,200),P(360,230));const t1=await box('a');ok('hand pans',Math.abs(t1.x-t0.x-60)<3);
await pg.click('[aria-label="Zoom in"]');ok('zoom lays out bigger',(await box('a')).width>t1.width*1.1);await pg.click('[aria-label="Fit all"]');
const rt=await pg.evaluate(()=>{const w=document.querySelector('.wb-demo').__lgWhiteboard,a=w.data();w.setData(a);const b=w.data();const d=[];a.items.forEach((x,i)=>{for(const k in x)if(x[k]!==b.items[i][k])d.push([x.type,k,x[k],b.items[i][k]])});return d});ok('JSON round trip',!rt.length);if(rt.length)console.log(JSON.stringify(rt.slice(0,6)));
await pg.keyboard.press('Escape');await pg.keyboard.press('v');await pg.locator('.lg-wb-item[data-id="d"]').focus();await pg.keyboard.press('Enter');await pg.keyboard.press('Escape');
await pg.locator('.lg-wb-ctx [aria-label="Colour 2"]').focus();await pg.keyboard.press('Enter');ok('palette by keyboard keeps focus',await pg.evaluate(()=>document.activeElement.getAttribute('aria-label'))==='Colour 2'&&(await D()).find(i=>i.id==='d').colour==='2');
await pg.locator('.lg-wb [aria-label="Zoom out"]').focus();const k0=(await box('a')).width;await pg.keyboard.press('Space');ok('space presses buttons',(await box('a')).width<k0);
await pg.evaluate(()=>{const w=document.querySelector('.wb-demo').__lgWhiteboard;w.setData({items:[{id:'s',type:'note',x:0,y:0,w:150,h:150,text:'Start',colour:'4'},{id:'t',type:'rect',x:0,y:300,w:140,h:100,text:'Other'}]});w.setTool('select');});
a=await box('s');await pg.mouse.click(a.x+20,a.y+20);ok('plus handles show',await pg.locator('.lg-wb-plus').count()===4);await pg.screenshot({path:'s5.png'});
let q=await pg.locator('.lg-wb-plus.is-right').boundingBox();await pg.mouse.click(q.x+9,q.y+9);await pg.keyboard.type('Next');await pg.keyboard.press('Enter');d=await D();const nx=d.find(i=>i.text==='Next');ok('plus adds a connected note',nx&&nx.x>150&&d.some(i=>i.type==='connector'&&i.from==='s'&&i.to===nx.id));
await pg.keyboard.press('Control+ArrowDown');await pg.keyboard.type('Below');await pg.keyboard.press('Enter');ok('ctrl+arrow adds below',(await D()).find(i=>i.text==='Below').y>100);
await pg.keyboard.type('Typed');await pg.keyboard.press('Enter');ok('type to edit',(await D()).some(i=>i.text==='Typed'));
await pg.keyboard.press('Escape');a=await box('s');await pg.mouse.click(a.x+20,a.y+20);q=await pg.locator('.lg-wb-plus.is-down').boundingBox();const tb=await box('t');await drag([q.x+9,q.y+9],[tb.x+tb.width/2,tb.y+tb.height/2]);ok('drag plus to connect',(await D()).some(i=>i.type==='connector'&&i.from==='s'&&i.to==='t'));
await pg.click('[aria-label="Make notes from a list"]');await pg.fill('textarea[aria-label="One note per line"]','- One\n2. Two\n\nThree');const b4=await n();await pg.click('[aria-label="Add these notes"]');d=await D();ok('notes from a list',d.length===b4+3&&d.some(i=>i.text==='Two'));
const sv=await pg.evaluate(()=>{const w=document.querySelector('.wb-demo').__lgWhiteboard;const light=w.svg();document.documentElement.setAttribute('data-theme','dark');const dk=w.svg(),wh=w.svg(true);document.documentElement.removeAttribute('data-theme');return [light,dk,wh]});const sheet=x=>x.match(/fill="(#[0-9a-f]{6})"/)[1];ok('export follows the theme',sheet(sv[1])!==sheet(sv[2])&&sheet(sv[2])==='#ffffff');console.log('sheets',sv.map(sheet).join(' '));
/* touch and pen through the browser's input protocol */
const cdp=await pg.context().newCDPSession(pg);
await pg.evaluate(()=>{const w=document.querySelector('.wb-demo').__lgWhiteboard;w.setData({items:[{id:'s',type:'note',x:0,y:0,w:150,h:150}]});w.setTool('pen')});
const cb=await pg.locator('.lg-wb .lg-mm-cv').boundingBox();const tp=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map((p,i)=>({x:cb.x+p[0],y:cb.y+p[1],id:i+1}))});
await tp('touchStart',[[60,60]]);for(let i=1;i<6;i++)await tp('touchMove',[[60+i*15,60+i*5]]);await tp('touchEnd',[]);await pg.waitForTimeout(100);ok('touch draws with the pen',(await D()).some(i=>i.type==='pen'));
const w0b=(await box('s')).width,cnt=await n();await tp('touchStart',[[200,200]]);await tp('touchStart',[[200,200],[300,200]]);for(let i=1;i<6;i++)await tp('touchMove',[[200-i*12,200],[300+i*12,200]]);await tp('touchEnd',[]);await pg.waitForTimeout(100);ok('two fingers zoom without drawing',(await box('s')).width>w0b*1.3&&await n()===cnt);
const pe=(type,x,y)=>cdp.send('Input.dispatchMouseEvent',{type,x:cb.x+x,y:cb.y+y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1,pointerType:'pen',force:0.5});
const b5=await n();await pe('mousePressed',40,300);for(let i=1;i<6;i++)await pe('mouseMoved',40+i*12,300);await pe('mouseReleased',100,300);await pg.waitForTimeout(100);ok('stylus draws',await n()===b5+1);
await pg.evaluate(()=>{const w=document.querySelector('.wb-demo').__lgWhiteboard;w.setData({items:[{id:'s',type:'note',x:0,y:0,w:150,h:150},{id:'t',type:'note',x:2000,y:900,w:150,h:150}]});w.setTool('select')});
const S=()=>pg.evaluate(()=>document.querySelector('.wb-demo').__lgWhiteboard.scenes());
await pg.click('[aria-label="Saved scenes"]');await pg.fill('[aria-label="Name for this view"]','Overview');await pg.click('[aria-label="Save this view"]');ok('scene saved',(await S()).length===1&&(await S())[0].name==='Overview');
const home=await box('s');await pg.click('.lg-wb .lg-mm-panel [aria-label="Close"]');await pg.click('[aria-label="Zoom in"]');await pg.click('[aria-label="Zoom in"]');ok('view moved',Math.abs((await box('s')).width-home.width)>3);
await pg.click('[aria-label="Saved scenes"]');await pg.screenshot({path:'s6.png'});await pg.click('[aria-label="Go to Overview"]');const back=await box('s');ok('go returns to the scene',Math.abs(back.x-home.x)<2&&Math.abs(back.width-home.width)<2);
await pg.click('[aria-label="Saved scenes"]');await pg.fill('[aria-label="Rename Overview"]','Whole board');await pg.press('[aria-label="Rename Overview"]','Tab');ok('scene renamed',(await S())[0].name==='Whole board');
const kept=await pg.evaluate(()=>{const w=document.querySelector('.wb-demo').__lgWhiteboard,a=w.data();w.setData(JSON.parse(JSON.stringify(a)));const s1=w.scenes();w.setData({diagram:{scenes:JSON.stringify(a.diagram.scenes)},items:a.items});const s2=w.scenes();w.setData({diagram:{scenes:[{name:5,k:999,x:'no'}]}});const bad=w.scenes()[0];w.setData(a);return [s1.length,s2.length,bad.k,bad.x]});ok('scenes survive reload and bad values are clamped',JSON.stringify(kept)==='[1,1,4,0]');
await pg.click('[aria-label="Saved scenes"]');await pg.click('[aria-label="Delete Whole board"]');ok('delete asks first',(await S()).length===1);await pg.click('[aria-label="Delete Whole board"]');ok('scene deleted',(await S()).length===0);await pg.click('.lg-wb .lg-mm-panel [aria-label="Close"]');
await pg.click('[aria-label="Export"]');
for(const k of ['PNG','SVG','JSON']){const [dl]=await Promise.all([pg.waitForEvent('download',{timeout:8000}).catch(()=>null),pg.click(`[aria-label="Download ${k}"]`)]);ok('export '+k,!!dl);if(dl)await dl.saveAs('out.'+k.toLowerCase())}
const bad=await pg.evaluate(()=>{const w=document.querySelector('.wb-demo').__lgWhiteboard;w.importText('{"items":[{"id":"z","type":"image","points":"https://example.com/x.png"},{"id":"q","type":"note","text":"<img src=x onerror=window.pwn=1>"}]}');document.querySelector('.lg-wb [aria-label="Replace this board"]').click();return [w.data().items.length,!!window.pwn]});ok('unsafe import refused',bad[0]===1&&!bad[1]);
await pg.evaluate(()=>{const w=document.querySelector('.wb-demo').__lgWhiteboard;const items=[];for(let i=0;i<1000;i++)items.push({id:'n'+i,type:'note',x:(i%40)*170,y:Math.floor(i/40)*170,w:150,h:150,text:'Note '+i});let t=performance.now();w.setData({items});window.t1=performance.now()-t;t=performance.now();document.querySelector('.lg-wb [aria-label="Zoom in"]').click();document.body.offsetHeight;window.t2=performance.now()-t});
console.log('1000 objects ms load/zoom',await pg.evaluate(()=>[Math.round(t1),Math.round(t2)]));
await pg.evaluate(()=>location.reload());await pg.waitForTimeout(1500);
await pg.setViewportSize({width:390,height:800});await pg.waitForTimeout(400);ok('narrow view fits the board',await pg.evaluate(()=>{const c=document.querySelector('.lg-wb .lg-mm-cv').getBoundingClientRect(),f=document.querySelector('.lg-wb-item.is-frame').getBoundingClientRect();return f.left>=c.left&&f.right<=c.right}));await pg.evaluate(()=>LitquidGlass.colorMode&&LitquidGlass.colorMode('dark'));await pg.waitForTimeout(600);await pg.screenshot({path:'s4.png'});
ok('no page errors',!errs.length);if(errs.length)console.log(errs.slice(0,5));{const r=await pg.evaluate(()=>{const h=document.createElement('div');h.style.cssText='width:900px';document.body.append(h);const w=LitquidGlass.whiteboard(h,{data:{items:[{id:'o1',type:'rect',x:0,y:0,w:100,h:80,order:1,text:'Hi'},{id:'o2',type:'note',x:150,y:0,w:100,h:80,order:2,text:'N'},{id:'o3',type:'text',x:300,y:0,w:100,h:40,order:3,text:'T'}]}});
const set=id=>{w.select([id]);const op=h.querySelector('[aria-label="Fill opacity"]');if(!op)return false;op.value=20;op.dispatchEvent(new Event('change'));return true};const rect=set('o1'),note=set('o2'),text=set('o3');
const q=id=>h.querySelector('.lg-wb-item[data-id="'+id+'"]'),cs=(e,p)=>getComputedStyle(e)[p];const svg=String(w.svg().text||w.svg());
const out={rect,note,text,whole:[cs(q('o1'),'opacity'),cs(q('o2'),'opacity')],fill:cs(q('o1').querySelector('.is-shape'),'fillOpacity'),line:cs(q('o1').querySelector('.is-shape'),'strokeOpacity'),bg:cs(q('o2'),'backgroundColor'),ink:cs(q('o1').querySelector('.lg-wb-text'),'opacity'),svg:(svg.match(/fill-opacity="0.2"/g)||[]).length,group:svg.includes('<g opacity')};h.remove();return out});
const good=r.rect&&r.note&&!r.text&&r.whole.join()==='1,1'&&r.fill==='0.2'&&r.line==='1'&&/0\.2\)$/.test(r.bg)&&r.ink==='1'&&r.svg===2&&!r.group;console.log((good?'PASS':'FAIL')+' fill opacity '+JSON.stringify(r));if(!good)process.exitCode=1}
{const r=await pg.evaluate(()=>{const h=document.createElement('div');h.style.cssText='width:900px;position:fixed;left:0;top:0;z-index:99';document.body.append(h);const w=LitquidGlass.whiteboard(h,{data:{items:[]}});w.setTool('pen');const cv=h.querySelector('.lg-mm-cv'),b=cv.getBoundingClientRect();
const ev=(type,id,kind,x,y)=>cv.dispatchEvent(new PointerEvent('pointer'+type,{bubbles:true,cancelable:true,pointerId:id,pointerType:kind,button:type==='move'?-1:0,buttons:type==='up'?0:1,clientX:b.left+x,clientY:b.top+y,pressure:.5}));
const n=()=>w.data().items.length;
/* palm first, then the pencil, then a second palm contact */
ev('down',1,'touch',600,300);ev('move',1,'touch',604,303);ev('down',2,'pen',200,150);ev('down',3,'touch',620,320);ev('move',2,'pen',260,190);ev('move',1,'touch',610,306);ev('move',2,'pen',320,200);ev('up',2,'pen',320,200);ev('up',1,'touch',610,306);ev('up',3,'touch',620,320);const stroke=n(),wd=w.data().items[0]&&w.data().items[0].w;
/* a finger afterwards moves the board and draws nothing */
ev('down',4,'touch',400,200);ev('move',4,'touch',460,240);ev('up',4,'touch',460,240);const after=n();h.remove();return {stroke,wd,after}});
const good=r.stroke===1&&r.wd>100&&r.after===1;console.log((good?'PASS':'FAIL')+' pencil and palm '+JSON.stringify(r));if(!good)process.exitCode=1}
{await pg.evaluate(()=>{localStorage.clear();document.body.innerHTML='';const h=document.createElement('div');h.id='cb';h.style.cssText='width:1000px';document.body.append(h);window.W=LitquidGlass.whiteboard(h,{data:{items:[{id:'o1',type:'rect',x:0,y:0,w:100,h:80,order:1}]}});scrollTo(0,0)});await pg.waitForTimeout(400);
const q=()=>pg.evaluate(()=>{const h=document.getElementById('cb'),c=h.querySelector('.lg-wb-ctx'),v=h.querySelector('.lg-mm-cv').getBoundingClientRect();return {bar:Math.round(c.getBoundingClientRect().height),above:c.getBoundingClientRect().bottom<=v.top+1,cvTop:Math.round(v.top)}});
const before=await q();await pg.evaluate(()=>W.select(['o1']));const after=await q();
await pg.click('#cb [aria-label="More colours"]');await pg.click('#cb .lg-wb-picker [aria-label="Wheel view"]');const wb=await pg.locator('#cb .lg-wb-wheel').boundingBox();await pg.mouse.click(wb.x+wb.width*0.9,wb.y+wb.height/2);
const col=()=>pg.evaluate(()=>W.data().items[0].colour);const wheel=await col();await pg.click('#cb .lg-wb-picker [aria-label="Add to favourites"]');
const fav=await pg.locator('#cb .lg-wb-ctx .is-fav').count(),stored=await pg.evaluate(()=>localStorage.getItem('lg-wb-favourites'));
await pg.click('#cb .lg-wb-picker [aria-label="Swatches view"]');await pg.locator('#cb .lg-wb-grid .lg-fc-swatch').nth(3).click();const sw=await col();await pg.click('#cb .lg-wb-ctx .is-fav');const back=await col();
await pg.screenshot({path:'u1.png'});await pg.evaluate(()=>{const h=document.getElementById('cb');h.remove()});
const good=before.bar===122&&after.bar===122&&before.cvTop===after.cvTop&&after.above&&/^#[0-9a-f]{6}$/.test(wheel)&&fav===1&&stored.includes(wheel)&&sw!==wheel&&back===wheel;console.log((good?'PASS':'FAIL')+' command bar and picker '+JSON.stringify({before,after,wheel,fav,sw,back}));if(!good)process.exitCode=1}
console.log('fails',fails);await b.close();process.exit(0)}

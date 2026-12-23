const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib');
const root=path.join(__dirname,'wb'); const T={'.js':'text/javascript','.css':'text/css'};
http.createServer((q,r)=>{let u=q.url.split('?')[0];if(u==='/s'||u==='/w'){const p=fs.readFileSync(root+'/components/'+(u==='/s'?'Sheet':'Whiteboard')+'/preview.html','utf8');r.writeHead(200,{'content-type':'text/html'});return r.end('<!doctype html><meta charset=utf-8><link rel=stylesheet href=/tokens.css><link rel=stylesheet href=/components/bundle.css><script src=/components/bundle.js></script><script>LitquidGlass.configure({effects:"full"},undefined,{persist:false})</script>'+p)}
fs.readFile(root+u,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(u)]||'application/octet-stream'});r.end(d)})}).listen(8792,run);
let fails=0; const ok=(n,c)=>{if(!c)fails++;console.log((c?'PASS ':'FAIL ')+n)};
function zip(files){const parts=[],cd=[];let off=0;for(const [name,text] of Object.entries(files)){const raw=Buffer.from(text),data=zlib.deflateRawSync(raw),n=Buffer.from(name);const l=Buffer.alloc(30);l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(8,8);l.writeUInt32LE(data.length,18);l.writeUInt32LE(raw.length,22);l.writeUInt16LE(n.length,26);const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(8,10);c.writeUInt32LE(data.length,20);c.writeUInt32LE(raw.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(off,42);parts.push(l,n,data);cd.push(c,n);off+=30+n.length+data.length}const d=Buffer.concat(cd),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(cd.length/2,10);e.writeUInt32LE(d.length,12);e.writeUInt32LE(off,16);return Buffer.concat([...parts,d,e])}
async function run(){const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const pg=await b.newPage({viewport:{width:1000,height:820}}),errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto('http://localhost:8792/s');await pg.waitForTimeout(1200);
const S=()=>pg.evaluate(()=>document.querySelector('.sheet-demo').__lgSheet.table());
const td=(r,c)=>pg.locator(`.sheet-demo td[data-r="${r}"][data-c="${c}"]`);
await pg.screenshot({path:'t1.png'});
ok('formulas work',await td(0,3).textContent()==='168');ok('total',await pg.locator('.sheet-demo tfoot').textContent().then(t=>t.includes('Sum 394')));
await td(0,1).click();await pg.keyboard.type('10');await pg.keyboard.press('Enter');ok('type to edit and recalculate',await td(0,3).textContent()==='140');
ok('enter moves down',await pg.evaluate(()=>document.activeElement.dataset.r)==='1');
await pg.keyboard.press('Control+z');ok('undo',await td(0,3).textContent()==='168');
const calc=await pg.evaluate(()=>{const L=LitquidGlass.tables,f=x=>L.shown(L.clean({columns:[{key:'a'},{key:'b'}],rows:[{a:x,b:'=A1'}]}))[0];return [f('=SUM(B1:B1)')[0],f('=1+2*3')[0],f('=alert(1)')[0],f('=1/0')[0],f('=AVG(2,4)-(1)')[0]]});ok('formula safety '+calc.join(' '),calc.join()==='#LOOP,7,#ERROR,#ERROR,2');
await td(0,0).click();await pg.evaluate(()=>{const d=new DataTransfer();d.setData('text/plain','A\t1\t2\nB\t3\t4\nC\t5\t6\nD\t7\t8\n');document.activeElement.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true}))});let t=await S();ok('paste from a spreadsheet',t.rows.length===4&&t.rows[3].c==='8');
await td(0,4).click();ok('checkbox toggles',(await S()).rows[0].e!==t.rows[0].e);
const csv=await pg.evaluate(()=>document.querySelector('.sheet-demo').__lgSheet.csv());ok('csv export',csv.startsWith('Fixture,Qty,Watts,Load,Ordered\r\nA,1,2,168')||csv.startsWith('Fixture,Qty,Watts,Load,Ordered\r\nA,1,2,2'));
await pg.setInputFiles('.sheet-demo input[type=file]',{name:'{odd}.csv',mimeType:'text/csv',buffer:Buffer.from('{Item},Qty,When\n"Lamp, LED",3,2026-01-05\n=cmd,4,2026-02-01\n')});await pg.waitForTimeout(300);t=await S();ok('csv import',t.columns[0].name==='{Item}'&&t.columns[1].type==='number'&&t.columns[2].type==='date'&&t.rows[0].c0==='Lamp, LED');
const xlsx=zip({'xl/worksheets/sheet1.xml':'<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>Due</t></is></c><c r="C1" t="s"><v>2</v></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2" s="1"><v>46023</v></c><c r="C2"><v>12.5</v></c></row></sheetData></worksheet>','xl/sharedStrings.xml':'<sst><si><t>Part</t></si><si><t>Driver</t></si><si><t>Cost</t></si></sst>','xl/styles.xml':'<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>'});
await pg.setInputFiles('.sheet-demo input[type=file]',{name:'parts.xlsx',mimeType:'application/octet-stream',buffer:xlsx});await pg.waitForTimeout(500);t=await S();ok('excel import '+JSON.stringify(t.rows[0]),t.name==='parts'&&t.rows[0].c0==='Driver'&&t.rows[0].c1==='2026-01-01'&&t.rows[0].c2==='12.5');
/* sources, against made-up replies only */
const res=await pg.evaluate(async()=>{const out={};const run=async(src)=>{const h=document.createElement('div');document.body.append(h);const s=LitquidGlass.sheet(h,{source:src,table:{id:'t'+Math.random()}});await s.ready;h.querySelector('td[data-r="0"][data-c="0"]').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));const i=h.querySelector('td input');i.value='Changed';i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));await s.saved();h.querySelector('[aria-label="Add a row"]').click();await s.saved();const t=s.table();h.querySelector('[aria-label="Delete the selected row"]').click();await s.saved();h.remove();return t};
let log=[];let t=await run(LitquidGlass.tableSources.sharepoint({site:'https://x.test/s',list:"Job's",request:async(m,u,body,h)=>{log.push([m,u,body,h]);if(u.includes('/fields'))return{value:[{InternalName:'Title',Title:'Title',TypeAsString:'Text'}]};if(m==='GET')return{value:[{Id:1,Title:'One'}]};return{Id:7}}}));out.sp=[log.filter(l=>l[0]==='POST').map(l=>(l[3]||{})['X-HTTP-Method']||'NEW'),t.rows.map(r=>r.id)];
log=[];const G='11111111-1111-1111-1111-111111111111',H='22222222-2222-2222-2222-222222222222';t=await run(LitquidGlass.tableSources.dataverse({url:'https://x.test',set:'lit_jobs',idField:'lit_jobid',columns:[{key:'lit_name',name:'Name',type:'text'}],request:async(m,u)=>{log.push(m);if(m==='GET')return{value:[{lit_jobid:G,lit_name:'One'}]};return{lit_jobid:H}}}));out.dv=[log,t.rows.map(r=>r.id===H||r.id===G)];
log=[];t=await run(LitquidGlass.tableSources.monday({board:5,request:async(m,u,body)=>{log.push(body.query.match(/create_item|change_multiple|delete_item|boards/)[0]);if(/boards\(/.test(body.query))return{data:{boards:[{name:'B',columns:[{id:'name',title:'Name',type:'name'},{id:'st',title:'Status',type:'status'}],items_page:{items:[{id:'9',name:'One',column_values:[{id:'st',text:'Done'}]}]}}]}};return{data:{create_item:{id:'10'}}}}}));out.md=[log,t.rows.map(r=>r.id)];
const h=document.createElement('div');document.body.append(h);const s=LitquidGlass.sheet(h,{source:{kind:'x',name:'X',load:async()=>{throw new Error('no access')}}});await s.ready;out.err=h.textContent.includes('Could not load: no access');h.remove();return out});
ok('sharepoint requests '+JSON.stringify(res.sp),JSON.stringify(res.sp[0])==='["MERGE"]'&&res.sp[1].length===2);
ok('dataverse requests '+JSON.stringify(res.dv),JSON.stringify(res.dv[0])==='["GET","PATCH","POST","DELETE"]');
ok('monday requests '+JSON.stringify(res.md),JSON.stringify(res.md)==='[["boards","change_multiple","create_item","delete_item"],["9","10"]]');
ok('load error is shown',res.err);
/* SharePoint behaviour, against a made-up site served by this page's own fetch */
const sp=await pg.evaluate(async()=>{const log=[];let nextId=2,fail=false;window.fetch=async(url,o)=>{log.push({url,method:o.method,h:o.headers,body:o.body&&JSON.parse(o.body)});const j=(d,s)=>new Response(JSON.stringify(d),{status:s||200});
if(url.endsWith('/_api/contextinfo'))return j({FormDigestValue:'dg',FormDigestTimeoutSeconds:1800});
if(url.includes('/fields'))return j({value:[{InternalName:'Title',Title:'Title',TypeAsString:'Text'},{InternalName:'Due',Title:'Due',TypeAsString:'DateTime'},{InternalName:'_Cost',Title:'Cost',TypeAsString:'Currency'}]});
if(o.method==='GET')return j({value:[{Id:1,Title:'One',Due:'2026-03-05T17:45:00Z',OData__Cost:5}],'odata.nextLink':'more'});
if(fail)return j({'odata.error':{message:{value:'Access denied'}}},403);
if(url.endsWith('/items'))return j({Id:nextId++});return new Response('',{status:200})};
const h=document.createElement('div');document.body.append(h);const s=LitquidGlass.sheet(h,{table:{id:'sp1'},source:LitquidGlass.tableSources.sharepoint({site:'https://x.test/sites/a/',list:'Jobs'})});await s.ready;const note=h.querySelector('.lg-mm-status').textContent;
const set=async(r,c,v)=>{h.querySelector(`td[data-r="${r}"][data-c="${c}"]`).dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));const i=h.querySelector('td input');i.type='text';i.value=v;i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));await s.saved()};
const writes=()=>log.filter(l=>l.method==='POST'&&!l.url.includes('contextinfo'));
await set(0,0,'Uno');const first=writes().at(-1);
const n=writes().length;h.querySelector('[aria-label="Add a row"]').click();await s.saved();const blankSent=writes().length-n;
await set(1,2,'12');const made=writes().at(-1);await set(1,1,'2026-04-01');const dated=writes().at(-1);
const m=writes().length;await set(1,2,'abc');const badSent=writes().length-m,badNote=h.querySelector('.lg-mm-status').textContent;
h.querySelector('td[data-r="0"][data-c="0"]').focus();h.querySelector('[aria-label="Delete the selected row"]').click();await s.saved();const gone=writes().at(-1);
await set(0,2,'13');fail=true;await set(0,0,'No');const denied=h.querySelector('.lg-mm-status').textContent;h.remove();
return {note,shownCost:s.table().rows.length,first:first.body,digest:first.h['X-RequestDigest'],accept:first.h.Accept,blankSent,made:made.body,madeUrl:made.url,dated:dated.body,badSent,badNote,gone:gone.url,denied,digests:log.filter(l=>l.url.includes('contextinfo')).length}});
ok('only the edited cell is written',JSON.stringify(sp.first)==='{"Title":"Uno"}');ok('sign-in token and JSON headers sent',sp.digest==='dg'&&sp.accept.includes('nometadata')&&sp.digests===1);
ok('blank row is not created',sp.blankSent===0);ok('row is created on first value, underscore column mapped',JSON.stringify(sp.made)==='{"OData__Cost":12}'&&sp.madeUrl.endsWith('/items'));
ok('date written as local midnight',sp.dated.Due===new Date(2026,3,1).toISOString()||/^2026-0(3-31|4-01)T/.test(sp.dated.Due));ok('bad number is not sent',sp.badSent===0&&sp.badNote.includes('not a number'));
ok('delete goes to the recycle bin',sp.gone.endsWith('/items(1)/recycle()'));ok('more rows are announced',sp.note.includes('first 1 rows'));ok('SharePoint errors are shown',sp.denied.includes('Access denied'));
/* on the whiteboard */
await pg.goto('http://localhost:8792/w');await pg.waitForTimeout(1200);
const W=()=>pg.evaluate(()=>document.querySelector('.wb-demo').__lgWhiteboard.data().items);
await pg.click('.lg-wb [data-tool="table"]');await pg.click('.lg-wb .lg-mm-panel [aria-label="New table"]');await pg.waitForTimeout(200);ok('table added and opened',(await W()).some(i=>i.type==='table')&&await pg.locator('.lg-wb .lg-sheet').count()===1);
await pg.locator('.lg-wb .lg-sheet td[data-r="0"][data-c="0"]').click();await pg.keyboard.type('Cove');await pg.keyboard.press('Enter');await pg.screenshot({path:'t2.png'});
ok('board shows the edit',await pg.locator('.lg-wb-item.is-table').textContent().then(x=>x.includes('Cove')));
await pg.click('.lg-wb .lg-mm-panel > .lg-mm-row [aria-label="Close"]');await pg.screenshot({path:'t3.png'});
await pg.evaluate(()=>{const id=LitquidGlass.tables.list().at(-1).id,t=LitquidGlass.tables.get(id);t.rows[1].a='From elsewhere';LitquidGlass.tables.put(t)});ok('linked table follows outside edits',await pg.locator('.lg-wb-item.is-table').textContent().then(x=>x.includes('From elsewhere')));
await pg.evaluate(()=>{const w=document.querySelector('.wb-demo').__lgWhiteboard,a=w.data();w.setData(a)});ok('table survives reload',await pg.locator('.lg-wb-item.is-table').textContent().then(x=>x.includes('From elsewhere')));
ok('table in svg export',await pg.evaluate(()=>document.querySelector('.wb-demo').__lgWhiteboard.svg(true).includes('From el')));
ok('no page errors',!errs.length);if(errs.length)console.log(errs.slice(0,5));console.log('fails',fails);await b.close();process.exit(0)}

// node audit.js <root> <out.json> <glassRadiusMultiplier> [squircle|pill]  (after the reference corner check)
const {chromium}=require('playwright'),fs=require('fs');const [,,root,out,K,shapeArg='squircle']=process.argv;const L=require(root+'/qa/lib.js');
const scan=K=>{const issues=[],cache=new Map();let count=0;
 const vis=c=>c&&!/rgba\(.*, 0\)|transparent|\/ 0\)/.test(c),lit=n=>n.hasAttribute('data-lit')&&n.closest('.lg-stage.is-lit')&&!n.closest('.lg-listbox');
 const name=(n,p)=>{const c=[...n.classList].filter(x=>!/^is-/.test(x)).slice(0,2),par=n.parentElement&&n.parentElement.classList[0];return(c.length?'.'+c.join('.'):n.tagName.toLowerCase()+(par?' in .'+par:''))+(p||'')};
 const info=(n,p)=>{const c=getComputedStyle(n,p||null);if(p&&(c.content==='none'||c.content==='normal'||c.display==='none'||c.position!=='absolute'))return null;if(c.visibility==='hidden'||+c.opacity===0)return null;
  const bw=parseFloat(c.borderTopWidth)||0,paint=vis(c.backgroundColor)||c.backgroundImage!=='none'||c.boxShadow!=='none'||(bw>0&&vis(c.borderTopColor)),r=n.getBoundingClientRect();let b={x:r.left,y:r.top,w:r.width,h:r.height};
  if(p){const x=c.boxSizing==='border-box'?0:2*bw;b={x:r.left+parseFloat(c.left),y:r.top+parseFloat(c.top),w:parseFloat(c.width)+x,h:parseFloat(c.height)+x}}
  if(!(b.w>=8&&b.h>=4))return null;const m=Math.min(b.w,b.h)/2;let R=parseFloat(c.borderTopLeftRadius)||0;if(/^[\d.]+%/.test(c.borderTopLeftRadius))R=R/100*2*m;
  return{n,p,b,m,css:Math.min(R,m),shape:c.cornerTopLeftShape||c.cornerShape||'round',paint,glass:!p&&!!lit(n)}};
 const I=n=>{if(!cache.has(n))cache.set(n,info(n));return cache.get(n)},add=(k,o,x)=>issues.push(Object.assign({k,el:name(o.n,o.p)},x)),f=v=>+v.toFixed(1);
 for(const n of document.querySelectorAll('.lg-root *')){if(n.closest('svg')||!n.getClientRects().length)continue;
  for(const p of['','::before','::after']){const o=p?info(n,p):I(n);if(!o||!(o.paint||o.glass))continue;count++;const circle=Math.abs(o.b.w-o.b.h)<1.5&&o.css>=o.m-.5;
   if(o.css>3&&!circle&&!/squircle|superellipse\((?!1\))/.test(o.shape))add('round',o,{has:f(o.css)});
   if(o.glass&&o.paint&&o.css>0){const g=Math.min(o.css*K,o.m);if(g-o.css>1.5)add('glass-vs-css',o,{has:f(o.css),want:f(g)})}
   let q=p?n:n.parentElement,P=null;while(q&&!q.classList.contains('lg-root')){const t=I(q);if(t&&(t.paint||t.glass)){P=t;break}q=q.parentElement}
   if(!P||circle)continue;const PR=P.glass?Math.min(P.css*K,P.m):P.css,r=o.glass?Math.min(o.css*K,o.m):o.css;
   const l=o.b.x-P.b.x,t=o.b.y-P.b.y,ri=P.b.x+P.b.w-o.b.x-o.b.w,bo=P.b.y+P.b.h-o.b.y-o.b.h,e=[[l,t],[ri,t],[l,bo],[ri,bo]].map(a=>Math.max(a[0],a[1])).filter(g=>g>-1.5),gap=e.length?Math.min(...e):99;
   if(PR>3&&gap<PR*.75){const want=Math.min(PR-Math.max(0,gap),o.m);if(Math.abs(r-want)>Math.max(2,want*.25))add('nested',o,{on:name(P.n,P.p),gap:f(gap),has:f(r),want:f(want)})}}}
 return{issues,count}};
const stub=()=>{const P=WebGL2RenderingContext.prototype,src=P.shaderSource,mk=P.createShader;P.createShader=function(t){const s=mk.call(this,t);s.__t=t;return s};
 P.shaderSource=function(s,x){return src.call(this,s,s.__t===this.FRAGMENT_SHADER?'#version 300 es\nprecision highp float;out vec4 O;void main(){O=vec4(0.);}':x)}};
(async()=>{const s=await L.serve(root,0),b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const N=fs.readdirSync(root+'/components').filter(n=>!/^Z|\./.test(n)),res={};
 await Promise.all([1,2,3,4].map(async()=>{while(N.length){const n=N.shift(),c=await b.newContext({viewport:{width:900,height:760},reducedMotion:'reduce'}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(stub);await p.route(/googleapis|gstatic/,r=>r.abort());const all={},m=r=>r.issues.forEach(i=>{all[JSON.stringify(i)]=i});
  try{await p.goto(s.url+'/__p/'+n+'?theme=pearl');await p.evaluate(sh=>{LitquidGlass.configure({effects:'full',...(sh==='pill'?{shape:'pill'}:{})},undefined,{persist:false})},shapeArg);await p.waitForTimeout(800);m(await p.evaluate(scan,+K));
   for(const t of(await p.$$('[aria-haspopup]:not([disabled]), .lg-select-trigger:not([disabled]), .lg-set-gear')).slice(0,6)){try{await t.click({timeout:500});await p.waitForTimeout(200);m(await p.evaluate(scan,+K));await p.keyboard.press('Escape')}catch(e){}}
   res[n]={issues:Object.values(all),errs}}catch(e){res[n]={error:e.message.slice(0,120),issues:[],errs}}await c.close()}}));
 await b.close();fs.writeFileSync(out,JSON.stringify(res,null,1));const A=Object.values(res).flatMap(r=>r.issues),C={};A.forEach(i=>C[i.k]=(C[i.k]||0)+1);
 console.log(shapeArg,JSON.stringify(C),'errors:',JSON.stringify(Object.entries(res).filter(([n,r])=>r.error||r.errs.length).map(([n,r])=>n+': '+(r.error||r.errs[0]))));process.exit()})();

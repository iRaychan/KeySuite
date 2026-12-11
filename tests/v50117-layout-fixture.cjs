'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),baseline=path.resolve(root,'../development-v50116');
const families=[['BFI','selectorBfi','selectorBfiFrame'],['BGF','selectorBgf','selectorBgfFrame'],['BSW','selectorBsw','selectorBswFrame'],
 ['C4','selector','selectorFrame','G1'],['C6','selector','selectorFrame','G2'],['CR','selectorCr','selectorCrFrame'],
 ['ES','selectorEs','selectorEsFrame'],['HSC','selectorHsc','selectorHscFrame'],['ISO','selectorIso','selectorIsoFrame'],['KV','selectorKv','selectorKvFrame']];
function fixture(base=root){
 const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
 const gen=html.match(/<script id="v42105-selection-generation">[\s\S]*?<\/script>/)[0];
 // Isolate real markup and CSS, generation/setter, native sizing and real
 // selector documents. No production login, network APIs or data access.
 return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace('</body>',`
 <script>
 window.KeySuitePermissions={can:()=>true};window.KeySuiteManualPrice={checkHscComponents:async()=>true};
 window.qaFrames=${JSON.stringify(families)};window.qaLoads={};window.qaSrc={};window.qaReady={};
 for(const [name,p,id] of qaFrames){const f=document.getElementById(id);if(f.dataset.qaWatched)continue;f.dataset.qaWatched='1';qaLoads[id]=0;qaSrc[id]=0;
 f.addEventListener('load',()=>qaLoads[id]++);
 new MutationObserver(r=>qaSrc[id]+=r.length).observe(f,{attributes:true,attributeFilter:['src']});
 }
 </script>${gen}<script src="v42872-selector-first-open.js"></script><script src="costing-audit-v50032.js"></script>
 <script>
 window.qaShow=name=>{
  const [,page,id,g]=qaFrames.find(t=>t[0]===name),target=document.getElementById(id),prev=document.querySelector('.page.active')?.id;
  if(g)KeySuiteCHCSelection.setGeneration(g);
  document.querySelectorAll('.page').forEach(s=>s.classList.toggle('active',s.id===page));
  if(target.getAttribute('src')==='about:blank'&&target.dataset.src&&!['selectorFrame','selectorCrFrame','selectorKvFrame','selectorBgfFrame'].includes(id))target.src=target.dataset.src;
  dispatchEvent(new CustomEvent('KEYSUITE_PAGE_CHANGED',{detail:{page,previousPage:prev}}));
  KeySuiteSelectorFirstOpen.stabilize(page);
  return id;
 };
 window.qaMeasure=name=>{
  const [,p,id]=qaFrames.find(t=>t[0]===name),f=document.getElementById(id),s=document.getElementById(p),d=f.contentDocument,w=f.contentWindow;
  if(!d||d.location.href==='about:blank'||d.readyState!=='complete')return null;
  KeySuiteCostingAudit.enhance();
  const actions=[...d.querySelectorAll('.ks-unified-actions button,.keysuite-header-actions button,.actions button')].filter((b,i,a)=>a.indexOf(b)===i&&b.offsetWidth>0);
  const box=b=>{const r=b.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),Math.round(r.top)]};
  return {name,host:f.parentElement.clientWidth,frame:f.clientWidth,viewport:w.innerWidth,root:d.documentElement.clientWidth,scroll:d.documentElement.scrollWidth,
   main:Math.round((d.querySelector('main')||d.querySelector('.workspace')||d.body).getBoundingClientRect().width),
   buttons:actions.map(b=>({text:b.textContent.trim(),box:box(b)})),loaded:d.location.pathname,src:f.getAttribute('src'),
   opacity:getComputedStyle(f).opacity,visible:getComputedStyle(f).visibility,loads:qaLoads[id],sourceChanges:qaSrc[id],dpr:devicePixelRatio,
   active:s.classList.contains('active'),pageWidth:s.clientWidth};
 };
 window.qaOpen=()=>{
   document.getElementById('loginView').classList.add('hidden');document.getElementById('appView').classList.remove('hidden');
   KeySuiteSelectorFirstOpen.prewarm?.();
 };
 window.addEventListener('DOMContentLoaded',qaOpen,{once:true});
 // Native browser QA: the page cycles the actual ten iframes, measures their
 // real viewport and writes only test measurements to the loopback log.
 if(new URLSearchParams(location.search).has('native'))window.addEventListener('load',async()=>{
  const status=document.createElement('div');status.style.cssText='position:fixed;left:8px;bottom:8px;z-index:10000;max-width:190px;background:white;padding:10px;border:2px solid #165d8a;font:12px system-ui;color:#172e4b;box-shadow:0 2px 8px #0003';
  const rerun=document.createElement('button');rerun.textContent='Run native checks again';rerun.style.cssText='position:fixed;left:8px;bottom:69px;z-index:10001;font:12px system-ui;padding:6px;background:#165d8a;color:white;border:0;border-radius:4px';
  document.body.append(status,rerun);let running=false;
  const nativeRun=async trigger=>{
  if(running)return;running=true;rerun.disabled=true;status.textContent='Testing all ten selectors…';
  const rows=[],affected=new Set(['BGF','CR','KV','C4','C6']),pause=ms=>new Promise(r=>setTimeout(r,ms));
  const run=async name=>{
    qaShow(name);let m=null;
    const wanted=name==='C4'?'/selector-g1/index.html':name==='C6'?'/selector/index.html':name==='HSC'?'/selector-es/index.html':'/selector-'+name.toLowerCase()+'/index.html';
    for(let i=0;i<100;i++){await pause(50);m=qaMeasure(name);if(m&&m.loaded.endsWith(wanted)&&m.buttons.length>=3)break;}
    await pause(name==='BSW'?300:100);m=qaMeasure(name);
    const pass=!!m&&m.active&&m.visible==='visible'&&m.opacity==='1'&&Math.abs(m.host-m.frame)<=3&&m.buttons.length>=3&&m.buttons.every(b=>b.box[0]>=-1&&b.box[1]<=m.viewport+2)
      &&(!affected.has(name)||(Math.abs(m.main-m.viewport)<=3&&m.scroll<=m.viewport+2&&(m.viewport<850||new Set(m.buttons.map(b=>b.box[2])).size<=1)));
    rows.push({status:pass?'PASS':'FAIL',name,evidence:m});status.textContent='Testing '+name+' · '+rows.length+' checks';
  };
  for(const [name] of qaFrames)await run(name);
  for(const name of ['KV','BGF','C6','BGF','C4','BGF','C6','CR','C6','BFI','KV','ES','CR','ISO','C4'])await run(name);
  const before=qaSrc.selectorFrame;await pause(2400);rows.push({status:before===qaSrc.selectorFrame?'PASS':'FAIL',name:'No delayed CHC rewrite',before,after:qaSrc.selectorFrame});
  const result={time:new Date().toISOString(),trigger,tag:new URLSearchParams(location.search).get('native'),ua:navigator.userAgent,screen:[screen.width,screen.height],outer:[outerWidth,outerHeight],inner:[innerWidth,innerHeight],dpr:devicePixelRatio,rows};
  await fetch('/qa-report',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(result)});
  const failed=rows.filter(r=>r.status==='FAIL');status.textContent=(failed.length?'FAIL '+failed.length:'PASS all')+' · '+rows.length+' checks · viewport '+innerWidth+'px · DPR '+devicePixelRatio;
  document.title='Phase 003 native QA '+(failed.length?'FAIL '+failed.length:'PASS')+' '+innerWidth+'px';
  running=false;rerun.disabled=false;
  };
  rerun.onclick=()=>nativeRun('live resize / zoom');
  await nativeRun('fresh load / refresh');
 });
 </script></body>`);
}
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.json':'application/json','.woff2':'font/woff2','.pdf':'application/pdf'};
function response(url){
 const old=url.pathname.startsWith('/baseline/'),base=old?baseline:root;
 const clean=url.pathname.replace(/^\/baseline\//,'/');
 if(clean==='/fixture.html')return {contentType:'text/html',body:fixture(base)};
 const file=path.resolve(base,'.'+clean);
 if(!file.startsWith(base+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return null;
 return {contentType:mime[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)};
}
if(require.main===module){
 const server=http.createServer((req,res)=>{
  if(req.method==='POST'&&req.url==='/qa-report'){
   let body='';req.on('data',d=>{body+=d;if(body.length>2000000)req.destroy()});
   req.on('end',()=>{try{const report=JSON.parse(body);fs.appendFileSync(path.resolve(root,'../releases-v50117/NATIVE_BROWSER_TEST_LOG.jsonl'),JSON.stringify(report)+'\n');
    console.log('Native QA',report.tag,report.inner,report.rows.filter(r=>r.status==='FAIL').length,'failures');res.writeHead(200);res.end('ok');}
    catch(e){res.writeHead(400);res.end('invalid test report')}});return;
  }
  const r=response(new URL(req.url,'http://127.0.0.1'));
  if(!r){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':r.contentType,'Cache-Control':'no-store',
   'Content-Security-Policy':"default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; connect-src 'self'; frame-src 'self' about:; object-src 'none'"});
  res.end(r.body);
 });
 server.listen(8765,'127.0.0.1',()=>console.log('Local-only selector fixture http://127.0.0.1:8765/fixture.html'));
}
module.exports={families,response,fixture};

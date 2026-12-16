'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {fixture,response}=require('./v50117-layout-fixture.cjs');
const root=path.resolve(__dirname,'..');
const baseline=process.env.KEYSUITE_BASELINE;
const evidence=process.env.KEYSUITE_EVIDENCE;
const read=(dir,file)=>fs.readFileSync(path.join(dir,file),'utf8');

function selectorFixture(dir){
 return fixture(dir).replace("for(const [name] of qaFrames)await run(name);",
  "await run('C6'); await run('C4'); await run('C6'); for(const [name] of qaFrames)await run(name);")
  .replace('const before=qaSrc.selectorFrame;','await run("C6"); const before=qaSrc.selectorFrame;')
  .replace("await pause(name==='BSW'?300:100);m=qaMeasure(name);", `
    if(name==='C6'&&m?.loaded?.endsWith(wanted)){
      const f=document.getElementById('selectorFrame');
      f.contentWindow.postMessage({type:'KEYSUITE_DASHBOARD_OPEN_MODEL',requestId:'local-quick',flowM3h:20,headM:30,flowUnit:'m3h',headUnit:'m',model:'CHC 20-30',quickSelection:true},location.origin);
    }
    await pause(name==='BSW'?300:100);m=qaMeasure(name);
    if(name==='C6'&&m){
      const d=document.getElementById('selectorFrame').contentDocument;
      m.zoom=getComputedStyle(d.body).zoom;
      m.transform=getComputedStyle(d.body).transform;
      m.model=d.querySelector('.selection-hero')?.innerText.slice(0,120);
    }`);
}

function historyFixture(dir){
 const html=read(dir,'index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
  .replace(/(<iframe[^>]*?\s)src="[^"]*"/g,'$1src="about:blank"');
 const app=read(dir,'app.js');
 const section=(from,to)=>app.slice(app.indexOf(from),app.indexOf(to));
 return html.replace('</body>',`<script>
 const $=id=>document.getElementById(id), historyDeletes=new Set();
 const currentCompanyId=()=> 'test', currentEmail=()=> 'fixture@invalid';
 const calls=[],messages=[],rows=[
  {id:'1',no:'QA-2612-0101',status:'sealed',customerName:'Fixture Pump Supply',total:1234},
  {id:'2',no:'QA-2612-0102',status:'saved',customerName:'Fixture Motor Supply',total:34}
 ];
 let authorized=true,fail=false,quotationSyncMode='local';
 const canDeleteQuotationHistory=()=>authorized, canManageQuotationHistory=()=>true;
 const filteredQuotes=()=>rows,quotes=()=>rows,customers=()=>[];
 const canonicalQuotationNumber=n=>String(n||'');
 const esc=v=>String(v??'');
 const populateQuotationHistoryFilters=()=>{},quotationHistoryDate=()=> '2026-12-16';
 const quoteCreatorName=()=> 'QA',quoteRevisionNumberFromNo=()=>0,money=n=> 'RM '+n;
 const historyServerState=()=>null,compareQuotationHistoryNewest=()=>0,renderQuotationHistoryNotice=()=>{},renderHistoryPagination=()=>{};
 const customerName=()=>'',loadQuote=id=>calls.push(['open',id]),openHistoryQuotationPdf=id=>calls.push(['pdf',id]);
 const deleteQuoteRemote=async(id,no)=>{
  calls.push(['delete',id,no]);await new Promise(r=>setTimeout(r,200));
  if(fail)throw Error('Fixture deletion rejected');
  rows.splice(rows.findIndex(row=>row.id===id),1);
 };
 window.alert=msg=>messages.push(msg);
 ${section(dir===baseline?'async function deleteQuote(':'let historyDeleteHold=', 'function newQuote(')}
 ${section('function quoteDisplayCustomerName(', 'function renderHistoryPagination(')}
 $('loginView').classList.add('hidden');$('appView').classList.remove('hidden');
 document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='history'));
 refreshQuotes();
 </script></body>`);
}

const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1'),old=url.pathname.startsWith('/baseline/');
 const target=old?baseline:root;
 if(req.method==='POST'&&url.pathname==='/qa-report'){
  let body='';req.on('data',chunk=>body+=chunk);req.on('end',()=>{
   const report=JSON.parse(body);fs.appendFileSync(path.join(evidence,'native-safari.jsonl'),JSON.stringify(report)+'\n');
   console.log(report.tag,report.dpr,report.inner,report.rows.filter(r=>r.status==='FAIL').map(r=>r.name));res.end('ok');
  });return;
 }
 const local=url.pathname.replace(/^\/baseline/,'');
 const headers={'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; connect-src 'self'; frame-src 'self' about:; object-src 'none'"};
 if(local==='/fixture.html'||local==='/history.html'){
  res.writeHead(200,{...headers,'Content-Type':'text/html'});
  res.end(local==='/fixture.html'?selectorFixture(target):historyFixture(target));return;
 }
 const file=path.resolve(target,'.'+local);
 if(!file.startsWith(target+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return}
 const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
 res.writeHead(200,{...headers,'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
 fs.createReadStream(file).pipe(res);
});

async function history(browser,origin){
 const page=await browser.newPage({viewport:{width:1350,height:900}});
 await page.goto(origin+'/baseline/history.html',{waitUntil:'domcontentloaded'});
 await page.locator('[data-del-q="1"]').screenshot({path:path.join(evidence,'history-before.png')});
 await page.goto(origin+'/history.html',{waitUntil:'domcontentloaded'});
 const row=page.locator('#quoteRows tr').first(),del=row.locator('[data-del-q]'),dialog=page.locator('#historyDeleteDialog');
 const label=del.locator('[data-delete-label]');
 await row.screenshot({path:path.join(evidence,'history-default.png')});
 const before=await del.boundingBox();
 async function down(){await del.hover();await page.mouse.down()}
 async function checkClosed(){assert.equal(await dialog.isVisible(),false);assert.equal(await label.textContent(),'Delete');assert.equal(await page.evaluate(()=>calls.length),0)}
 await del.click();await checkClosed();
 for(const [ms,count] of [[450,'3s'],[1100,'2s'],[2100,'1s']]){
  await down();await page.waitForTimeout(ms);assert.equal(await label.textContent(),count);
  assert.deepEqual(await del.boundingBox(),before);
  if(count==='2s')await row.screenshot({path:path.join(evidence,'history-countdown.png')});
  await page.mouse.up();await checkClosed();
 }
 await down();await page.mouse.move(0,0);await page.mouse.up();await checkClosed();
 await down();await page.evaluate(()=>dispatchEvent(new Event('blur')));await page.mouse.up();await checkClosed();
 await down();await dialog.waitFor();await page.mouse.up();
 assert.equal(await label.textContent(),'Delete');
 assert.match(await dialog.textContent(),/QA-2612-0101/);
 await dialog.screenshot({path:path.join(evidence,'history-confirmation.png')});
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await checkClosed();
 await row.locator('[data-pdf-q]').click();await row.locator('[data-open-q]').click();
 assert.deepEqual(await page.evaluate(()=>calls.splice(0)),[['pdf','1'],['open','1']]);
 await page.evaluate(()=>{authorized=false;refreshQuotes()});assert.equal(await page.locator('[data-del-q]').count(),0);
 await page.evaluate(()=>{authorized=true;fail=true;refreshQuotes()});
 await down();await dialog.waitFor();await page.mouse.up();
 await page.evaluate(()=>{const b=$('historyDeleteConfirm');b.click();b.click()});
 await page.waitForFunction(()=>messages.some(s=>s.includes('Fixture deletion rejected')));
 assert.deepEqual(await page.evaluate(()=>calls.splice(0)),[['delete','1','QA-2612-0101']]);
 await page.evaluate(()=>{fail=false});
 await page.setViewportSize({width:620,height:850});
 await del.scrollIntoViewIfNeeded();
 const outlines=await row.locator('button').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().top));
 assert.equal(new Set(outlines).size,1);
 await down();await dialog.waitFor();await page.mouse.up();
 await dialog.getByRole('button',{name:'Confirm Delete'}).click();
 await page.waitForFunction(()=>rows.length===1);
 assert.deepEqual(await page.evaluate(()=>calls),[['delete','1','QA-2612-0101']]);
 assert.equal(await page.locator('[data-del-q="2"]').count(),1);
 const touch=await browser.newPage({viewport:{width:1100,height:850},hasTouch:true});
 await touch.goto(origin+'/history.html',{waitUntil:'domcontentloaded'});
 const touchDelete=touch.locator('[data-del-q="1"]'),touchDialog=touch.locator('#historyDeleteDialog');
 await touchDelete.scrollIntoViewIfNeeded();
 const pos=await touchDelete.boundingBox();
 const cdp=await touch.context().newCDPSession(touch);
 const point={x:pos.x+pos.width/2,y:pos.y+pos.height/2};
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:point.x-120,y:point.y}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.equal(await touchDelete.locator('[data-delete-label]').textContent(),'Delete');
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
 await touchDialog.waitFor();
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.equal(await touchDialog.isVisible(),true);
 await touchDialog.getByRole('button',{name:'Cancel',exact:true}).tap();
 assert.equal(await touch.evaluate(()=>calls.length),0);
 await touch.close();
 console.log('History PASS: click, early releases, pointer exit, blur, cancel, exact ID, permission rejection, backend error, duplicate, success, PDF/Open, narrow row');
 await page.close();
}

async function selectors(browser,origin){
 const page=await browser.newPage({viewport:{width:1600,height:1000}});
 for(const width of [1600,1150,1450]){
  await page.setViewportSize({width,height:1000});
  await page.goto(origin+'/fixture.html',{waitUntil:'domcontentloaded'});
  for(const name of ['C6','C4','C6','C4','CR','KV','BGF','BFI','ES','ISO']){
   const id=await page.evaluate(name=>qaShow(name),name);
   await page.waitForFunction(id=>document.getElementById(id).dataset.ksSelectorViewportReady==='1',id);
   const m=await page.evaluate(name=>qaMeasure(name),name);
   assert.equal(m.frame,m.root,JSON.stringify(m));
   assert.equal(m.frame,m.viewport,JSON.stringify(m));
   if(['C4','C6'].includes(name)){assert(m.buttons.length>=4);assert(m.buttons.every(b=>b.box[1]<=m.viewport+1));}
   if(name==='C6'&&width===1600){
    await page.locator('#selectorFrame').evaluate(f=>f.contentWindow.postMessage({type:'KEYSUITE_DASHBOARD_OPEN_MODEL',requestId:'local-quick',flowM3h:20,headM:30,flowUnit:'m3h',headUnit:'m',model:'CHC 20-30',quickSelection:true},location.origin));
    await page.frameLocator('#selectorFrame').locator('.selection-hero').getByText('CHC 20-30',{exact:true}).waitFor();
    await page.screenshot({path:path.join(evidence,'selector-chrome-local.png')});
   }
   console.log('selector',width,name,JSON.stringify({frame:m.frame,viewport:m.viewport,scroll:m.scroll,main:m.main}));
  }
 }
 await page.close();
}

const port=Number(process.env.KEYSUITE_TEST_PORT||8767);
server.listen(port,'127.0.0.1',async()=>{
 const origin='http://127.0.0.1:'+port;
 console.log(origin);
 if(process.argv.includes('--serve'))return;
 const {chromium,webkit}=require('playwright');
 const engine=process.argv.includes('--webkit')?webkit:chromium;
 let browser;
 try{
  browser=await engine.launch(engine===chromium?{executablePath:process.env.KEYSUITE_CHROMIUM}:{});
  if(engine===chromium)await history(browser,origin);
  await selectors(browser,origin);
 }catch(error){console.error(error);process.exitCode=1}finally{await browser?.close();server.close()}
});

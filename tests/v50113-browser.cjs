'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const current=path.resolve(__dirname,'..'),baseline=process.env.KEYSUITE_BASELINE;
const origin='https://keysuite-fixture.invalid';

async function open(context,root){
 root=path.resolve(root);
 const page=await context.newPage();
 await page.route('**/*',route=>{
  const url=new URL(route.request().url()),file=path.resolve(root,'.'+url.pathname);
  if(url.origin!==origin||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
  return url.pathname==='/index.html'?route.fulfill({contentType:'text/html',body:fs.readFileSync(file,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')}):route.fulfill({path:file});
 });
 await page.goto(origin+'/index.html');
 await page.evaluate(()=>{document.getElementById('appView').classList.remove('hidden');document.getElementById('loginView').classList.add('hidden')});
 return page;
}
async function script(page,name){await page.addScriptTag({url:origin+'/'+name})}
async function categories(context){
 const page=await open(context,current);
 await page.evaluate(()=>{
  document.querySelectorAll('.page.active').forEach(node=>node.classList.remove('active'));
  document.getElementById('categoryManagement').classList.add('active');
  window.KeySuitePermissions={level:()=> 'full'};
  window.KEYSUITE_SECURE_DATA={categories:['Contractor','Dealer (Inter Tech)','Dealer (Streamtec)','Dealer (Vinfaat)',...Array.from({length:100},(_,i)=>'OEM Category '+i)].map(name=>({id:name,name}))};
 });
 for(const file of ['product-family-registry-v50047.js','categories.js','v3944-categories.js'])await script(page,file);
 await page.evaluate(()=>KeySuiteCategories.init(window.KEYSUITE_SECURE_DATA,{role:'owner',display_name:'Fixture owner'}));
 const filter=page.locator('#categoryPrefixFilter');
 const count=page.locator('#categoryRows button');
 const expected={'in':['Dealer (Inter Tech)','Dealer (Vinfaat)'],'INTER':['Dealer (Inter Tech)'],tech:['Dealer (Inter Tech)'],stream:['Dealer (Streamtec)'],dealer:['Dealer (Inter Tech)','Dealer (Streamtec)','Dealer (Vinfaat)'],' TECH  ':['Dealer (Inter Tech)'],zulu:[]};
 for(const [term,names] of Object.entries(expected)){await filter.fill(term);assert.deepEqual(await count.allTextContents(),names)}
 await page.locator('#categoryPrefixClear').click();
 assert.equal(await count.count(),104);
 const dimensions=await page.evaluate(()=>{
  const left=document.querySelector('.category-list-card'),right=document.getElementById('categoryEditorCard'),list=document.querySelector('.category-list-scroll');
  const before=right.getBoundingClientRect();list.scrollTop=300;
  return {left:left.offsetHeight,right:right.offsetHeight,scrolled:list.scrollTop,editorMoved:right.getBoundingClientRect().top-before.top};
 });
 assert.equal(dimensions.left,dimensions.right);assert(dimensions.scrolled>0);assert.equal(dimensions.editorMoved,0);
 await page.locator('#ks3942CompareBtn').click();await page.locator('#compareFilter').fill(' INTER ');
 assert.deepEqual(await page.locator('#ks3942CompareRows tr:visible td:first-child').allTextContents(),['Dealer (Inter Tech)']);
 console.log('PASS Category substring, trim/case, Clear, Compare, alphabetical results and equal panels with internal scroll',dimensions);
 await page.close();
}
async function dashboard(context,root,updated){
 const page=await open(context,root);
 await page.evaluate(()=>{
  document.getElementById('dashboard').classList.add('active');
  const brand={id:'bgr',brand_name:'B.G.Reich',brand_type:'master'};
  window.KeySuiteV391={state:{coreReady:true,brands:[brand]},brandFamilies:()=>[{family:'KV',label:'KV'}]};
  window.KeySuiteAuthority={state:{loaded:true,access:{role:'owner'}},isBrandSeriesAllowed:()=>true};
  window.fixture={settings:{},requests:[],start:0};
  window.KeySuiteV40001CustomerBrandSettings={
   currentDashboardCustomerId:()=>document.getElementById('startCustomer').value,
   isPriceAllowed:(_brand,_family,id)=>window.fixture.settings[id]?.ready?window.fixture.settings[id].allowed:null,
   loadPreference:async id=>{
    window.fixture.requests.push(id);
    await new Promise(resolve=>setTimeout(resolve,id==='slow'?430:190));
    window.fixture.settings[id]={ready:true,allowed:id!=='slow'};
    return id==='failed'?{_readError:'Fixture offline'}:{};
   }
  };
  localStorage.setItem('keysuite-v39442-quick-pref-local',JSON.stringify({keys:['bgr|KV']}));
 });
 for(const name of ['customer-selection.js','pricing.js','v388-dashboard-keycore.js','product-family-registry-v50047.js','v50033-series-registry.js','v40201-quick-selection.js'])await script(page,name);
 await page.waitForFunction(()=>document.querySelector('[data-pref-key="bgr|KV"]')?.checked);
 if(updated){
  await page.route('**/selector-kv/index.html**',route=>route.fulfill({contentType:'text/html',body:`<script>addEventListener('message',event=>{if(event.data?.type==='KEYSUITE_DASHBOARD_SELECT')parent.postMessage({type:'KEYSUITE_DASHBOARD_RESULT',requestId:event.data.requestId,family:'KV',suitable:true,data:{model:'KV 28-30',motor_kw:5.5}},'*')})</script>`}));
 }
 const result=await page.evaluate(async updated=>{
  const get=id=>document.getElementById(id),start=performance.now();
  const choose=id=>{get('startCustomer').value=id;window.dispatchEvent(new CustomEvent('KEYSUITE_DASHBOARD_CUSTOMER_CHANGED',{detail:{customerId:id}}))};
  choose('slow');choose('fixed');
  const nextPaint=await new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now()-start)));
  get('ksDashFlow').value='30';get('ksDashFlow').dispatchEvent(new Event('input',{bubbles:true}));
  get('ksDashHead').value='30';get('ksDashHead').dispatchEvent(new Event('input',{bubbles:true}));
  const inputMs=performance.now()-start;
  const check=performance.now();get('ksDashSelect').click();
  const immediate=get('ksDutyStatus').textContent;
  const deadline=performance.now()+1700;
  while(performance.now()<deadline&&!document.querySelector('#ksV39442Results .ks39442-model')&&!window.fixture.settings.fixed){
   await new Promise(resolve=>setTimeout(resolve,8));
  }
  const settingsMs=window.fixture.settings.fixed?performance.now()-start:null;
  if(updated)while(performance.now()<deadline&&!document.querySelector('#ksV39442Results .ks39442-model'))await new Promise(resolve=>setTimeout(resolve,8));
  return {nextPaint,inputMs,settingsMs,requests:[...window.fixture.requests],checkMs:performance.now()-check,immediate,results:document.querySelector('#ksV39442Results').innerText};
 },updated);
 if(updated){
  assert.match(result.immediate,/Loading customer settings/);
  assert.match(result.results,/KV 28-30/);
  assert.deepEqual(result.requests,['fixed']);
  await page.evaluate(()=>{
   document.getElementById('startCustomer').value='failed';
   window.dispatchEvent(new CustomEvent('KEYSUITE_DASHBOARD_CUSTOMER_CHANGED',{detail:{customerId:'failed'}}));
   document.getElementById('ksDashSelect').click();
  });
  await page.waitForFunction(()=>document.getElementById('ksDutyStatus').textContent.includes('could not be loaded'));
  assert.equal(await page.locator('#ksV39442Results .ks39442-model').count(),0);
  assert.equal(await page.locator('#ksDashFlow').inputValue(),'30');
  assert.equal(await page.locator('#ksDashHead').inputValue(),'30');
 }
 console.log(updated?'V5.01.13 Dashboard fixture':'V5.01.12 Dashboard fixture',JSON.stringify(result));
 await page.close();
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM});
 try{
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1536,height:1120}});
  await categories(context);
  if(baseline)await dashboard(context,baseline,false);
  await dashboard(context,current,true);
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

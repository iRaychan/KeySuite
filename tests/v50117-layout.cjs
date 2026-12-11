'use strict';
const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const {response,families}=require('./v50117-layout-fixture.cjs');
const origin='https://layout-phase003.invalid',affected=new Set(['BGF','CR','KV','C4','C6']);
const route=async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();const result=response(u);return result?r.fulfill(result):r.abort()};
async function measure(page,name){
 await page.evaluate(n=>qaShow(n),name);
 const wanted=name==='C4'?'/selector-g1/index.html':name==='C6'?'/selector/index.html':name==='HSC'?'/selector-es/index.html':'/selector-'+name.toLowerCase()+'/index.html';
 await page.waitForFunction(({name,wanted})=>{const m=qaMeasure(name);return m&&m.loaded.endsWith(wanted)&&m.buttons.length>=3},{name,wanted},{timeout:10000});
 await page.waitForTimeout(name==='BSW'?400:100);
 return page.evaluate(n=>qaMeasure(n),name);
}
(async()=>{
 for(const [engine,type] of [['macOS Chrome',chromium],['Playwright WebKit (Safari UA)',webkit]]){
  const browser=await type.launch(type===chromium?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}:{});
  try{
   const ctx=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block',
    ...(type===webkit?{userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15'}:{})});
   await ctx.route('**/*',route);
   const page=await ctx.newPage();
   await page.goto(origin+'/fixture.html');
   const hidden=await page.evaluate(()=>qaFrames.filter(([n])=>['C6','BGF','CR','KV'].includes(n)).map(([n,p,id])=>[n,document.getElementById(p).clientWidth,document.getElementById(id).clientWidth]));
   console.log(engine,'candidate hidden layout',JSON.stringify(hidden));
   assert(hidden.every(r=>r[1]>300&&r[2]>300));
   for(const pct of [75,85,100,115,125]){
    const width=Math.round(1440*100/pct);
    await page.setViewportSize({width,height:900});await page.reload();
    for(const [name] of families){
     try{
      const m=await measure(page,name);
      const check=m.active&&m.visible==='visible'&&m.opacity==='1'&&Math.abs(m.host-m.frame)<=3&&
       m.buttons.every(b=>b.box[0]>=-1&&b.box[1]<=m.viewport+2);
      if(affected.has(name)){
       assert(check,JSON.stringify(m));assert(Math.abs(m.main-m.viewport)<=3,JSON.stringify(m));
       assert(m.scroll<=m.viewport+1,JSON.stringify(m));
       if(m.viewport>=850)assert(new Set(m.buttons.map(b=>b.box[2])).size<=1,JSON.stringify(m));
      }else assert(check,JSON.stringify(m));
      console.log('PASS',engine,'viewport equivalent',pct,name,JSON.stringify(m));
     }catch(e){console.log('FAIL',engine,pct,name,e.message);process.exitCode=1;}
    }
   }
   await page.setViewportSize({width:1440,height:900});
   for(const name of ['KV','BGF','C6','BGF','C4','BGF','C6','CR','C6','BFI','KV','ES','CR','ISO','C4']){
    const m=await measure(page,name);if(affected.has(name))assert.equal(m.visible,'visible');
   }
   const before=await page.evaluate(()=>qaSrc.selectorFrame);await page.waitForTimeout(2400);
   assert.equal(await page.evaluate(()=>qaSrc.selectorFrame),before,'No delayed CHC reload');
   console.log('PASS',engine,'navigation sequences and no late CHC URL rewrite');
   await page.close();
   const old=await ctx.newPage();await old.goto(origin+'/baseline/fixture.html');
   const hiddenOld=await old.evaluate(()=>qaFrames.filter(([n])=>['C6','BGF','CR','KV'].includes(n)).map(([n,p,id])=>[n,document.getElementById(p).clientWidth,document.getElementById(id).clientWidth]));
   console.log(engine,'baseline hidden layout',JSON.stringify(hiddenOld));
   await measure(old,'C6');await old.waitForTimeout(2400);
   console.log(engine,'baseline CHC lifecycle',JSON.stringify(await old.evaluate(()=>qaMeasure('C6'))));
   await old.close();await ctx.close();
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});

'use strict';
const {chromium,webkit}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://phase003-capacity.invalid';
(async()=>{
 for(const [engine,type] of [['macOS Chrome',chromium],['Playwright WebKit',webkit]]){
  const browser=await type.launch(type===chromium?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}:{});
  try{
   const ctx=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
   await ctx.route('**/*',r=>{const u=new URL(r.request().url()),p=path.resolve(root,'.'+u.pathname);if(u.origin!==origin||!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return r.abort();return u.pathname==='/index.html'?r.fulfill({contentType:'text/html',body:fs.readFileSync(p,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/(<iframe[^>]*?\s)src="[^"]*"/g,'$1src="about:blank"')}):r.fulfill({path:p})});
   const page=await ctx.newPage();await page.goto(origin+'/index.html');
   await page.evaluate(()=>{document.getElementById('appView').classList.remove('hidden');document.getElementById('loginView').classList.add('hidden');
    window.KEYSUITE_ACCESS={role:'owner',company_id:'fixture',email:'owner@fixture.invalid'};window.KEYSUITE_PROFILE={...KEYSUITE_ACCESS};window.KEYSUITE_SECURE_DATA={categories:[],users:[]};});
   for(const file of ['release-version.js','permissions.js','payment-terms.js','commercial-identity.js','customer-selection.js','quotation-description.js','commercial-duty-v50116.js','app.js','manual-price-v50011.js','product-family-registry-v50047.js','pricing.js','quotation-templates.js'])await page.addScriptTag({url:origin+'/'+file});
   async function geometry(selector,label){
    const m=await page.locator(selector).evaluate(e=>{
     const at=e.querySelector('.capacity-at'),fields=[...e.querySelectorAll('.capacity-input-pair input,.capacity-input-pair select')],labels=[...e.querySelectorAll(':scope>div>label')];
     const center=r=>(r.top+r.bottom)/2,range=document.createRange();range.selectNodeContents(at);
     return {display:getComputedStyle(at).display,font:getComputedStyle(at).fontSize,labelFonts:labels.map(l=>getComputedStyle(l).fontSize),glyph:center(range.getBoundingClientRect()),at:center(at.getBoundingClientRect()),centers:[...fields,...labels].map(x=>center(x.getBoundingClientRect())),row:getComputedStyle(e).display,wrap:getComputedStyle(e).flexWrap,width:e.clientWidth,scroll:e.scrollWidth};
    });
    assert(m.display.includes('flex'));assert.equal(m.row,'flex');assert.equal(m.wrap,'nowrap');
    assert(m.labelFonts.every(s=>s===m.font),JSON.stringify(m));
    assert(m.centers.every(y=>Math.abs(y-m.at)<=1.5),JSON.stringify(m));assert(Math.abs(m.glyph-m.at)<=1.5,JSON.stringify(m));
    console.log('PASS',engine,label,JSON.stringify(m));
   }
   await page.evaluate(()=>{document.querySelectorAll('.page').forEach(s=>s.classList.toggle('active',s.id==='assemblyBuilder'));});
   await geometry('#assemblyCapacityRow','System and Pumpset shared actual form');
   await page.evaluate(()=>{const c={id:'fixture-customer',company:'Fixture Customer',pricingCategoryId:'fixture-cat',contacts:[]};store.set('ks_customers',[c]);refreshCustomers();applyQuotationCustomerSelection(c.id,{refreshPrices:false});quotationReferenceAllocated=true;setQuoteItems([]);quoteItemRow({model:'New System',description:'Fixture system',qty:1,unitPrice:123,sourceType:'system',displayCapacity:true,capacityValue:'30.25',capacityUnit:'m³/hr',headValue:'0.125',headUnit:'bar',pricingSource:{carried_final_price:true,manual_override:true}});KeySuiteApp.showPage('quotation');setAllItemsCollapsed(false)});
   await geometry('.quote-capacity-row:not(.quote-shaft-row):not(.capacity-disabled)','Quotation actual form');
   await page.setViewportSize({width:900,height:800});await geometry('.quote-capacity-row:not(.quote-shaft-row):not(.capacity-disabled)','Quotation narrow responsive horizontal row');
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});

'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {webkit}=require(process.env.BHI_PLAYWRIGHT||'playwright');
const {PDFDocument}=require(process.env.KEYSUITE_PDF_LIB||'pdf-lib');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const origin='https://fabrication-fixture.invalid';

async function run(){
 const browser=await webkit.launch();
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000},serviceWorkers:'block'});
  const markup=read('index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
    .replace(/(<iframe\b[^>]*?\s)src="[^"]*"/g,'$1src="about:blank"');
  const alerts=[];
  page.on('dialog',d=>{alerts.push(d.message());return d.dismiss();});
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==origin)return route.abort();
   if(url.pathname==='/fixture')return route.fulfill({body:markup,contentType:'text/html'});
   const file=path.resolve(root,'.'+url.pathname);
   return file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.abort();
  });
  await page.goto(origin+'/fixture');
  await page.evaluate(()=>{
   window.KEYSUITE_ACCESS={role:'owner',company_id:'fixture'};
   window.KEYSUITE_PROFILE={email:'owner@fixture.invalid',company_id:'fixture',quotation_prefix:'TEST'};
   window.KeySuitePermissions={level:()=> 'full',can:()=>true,canViewQuotation:()=>true};
   window.KeySuiteAuthority={state:{loaded:true,access:{role:'owner'}},can:()=>true,isBrandSeriesAllowed:()=>true};
   window.KEYSUITE_SECURE_DATA={};
   window.KeySuiteAuth={getClient:()=>({
    auth:{getUser:async()=>({data:{user:{id:'fixture'}}})},
    rpc:async(name,args)=>{
     if(name==='keysuite_save_quotation_v50037'){
      (window.fixtureWrites??=[]).push(structuredClone(args.p_quotation));
      return {data:{status:'saved',saved:args.p_quotation}};
     }
     return {data:[]};
    }
   })};
  });
  for(const script of ['release-version.js','commercial-duty-v50116.js','customer-selection.js','quotation-description.js',
   'commercial-identity.js','product-family-registry-v50047.js','phase01-delivery.js','app.js']){
   await page.addScriptTag({content:read(script)});
  }
  await page.evaluate(()=>{
   document.dispatchEvent(new Event('DOMContentLoaded'));
   document.getElementById('loginView').classList.add('hidden');
   document.getElementById('appView').classList.remove('hidden');
   customerSyncMode='local';
   store.set('ks_customers',[{id:'fixture-customer',company:'Fixture Customer',pricingCategoryId:'category',contacts:[]}]);
   newQuote();
   showPage('quotation');
   const choice=document.getElementById('qCustomer');
   if(!Array.from(choice.options).some(opt=>opt.value==='fixture-customer'))choice.add(new Option('Fixture Customer','fixture-customer'));
   choice.value='fixture-customer';
   quotationPricingCustomerId='fixture-customer';
   setQuoteNoValue('TEST-2612-0042');
   document.getElementById('quoteItems').replaceChildren();
   [{model:'Manual fabrication',manualItem:true,duration:1,durationUnit:'weeks'},
    {model:'BHI 20-2T',duration:'2-3',durationUnit:'weeks'},
    {model:'Pumpset package',duration:'2-4',durationUnit:'months'},
    {model:'System package',duration:'3 - 5',durationUnit:'weeks'}].forEach(({duration,durationUnit,...item})=>
    quoteItemRow({...item,qty:1,unitPrice:100,description:'Fixture description',
     deliverySettings:{fabrication:true,show:false,duration,durationUnit}}));
  });
  const save=()=>page.evaluate(()=>saveQuote({silent:true}));
  const duration=page.locator('[data-delivery-field="duration"]').nth(1);
  await duration.evaluate((field,value)=>{
   field.value=value;field.dispatchEvent(new Event('change',{bubbles:true}));
  },'5-2');
  assert.equal(await save(),false);
  assert.equal(await page.evaluate(()=>window.fixtureWrites?.length||0),0);
  await duration.evaluate((field,value)=>{
   field.value=value;field.dispatchEvent(new Event('change',{bubbles:true}));
  },'2-3');
  assert.equal(await duration.inputValue(),'2 - 3');
  assert.equal(await save(),true,alerts.join('\n'));
  const saved=await page.evaluate(()=>window.fixtureWrites.at(-1));
  assert.deepEqual(saved.items.map(item=>String(item.deliverySettings.duration)),['1','2 - 3','2 - 4','3 - 5']);
  await page.evaluate(id=>loadQuote(id),saved.id);
  assert.equal(await duration.inputValue(),'2 - 3');
  const pdf=await page.evaluate(async ()=>{
   quotationStatus='sealed';
   buildPrintQuotation();
   const root=document.getElementById('printQuotationDocument');
   const content=root.textContent;
   const pages=root.querySelectorAll('.print-page').length;
   const blob=await quotationPdfBlob(root,quotationPrintCss(),()=>{});
   return {content,pages,bytes:Array.from(new Uint8Array(await blob.arrayBuffer()))};
  });
  for(const expected of ['Fabrication: 1 Week','Fabrication: 2 - 3 Weeks','Fabrication: 2 - 4 Months','Fabrication: 3 - 5 Weeks'])
   assert(pdf.content.includes(expected),expected+' is missing from rendered PDF content');
  const document=await PDFDocument.load(Uint8Array.from(pdf.bytes));
  assert.equal(document.getPageCount(),pdf.pages);
  assert(pdf.bytes.length>10000);
  const copied=await page.evaluate(()=>{
   quotationStatus='saved';
   if(!copyQuoteItemToClipboard(getQuoteItems()[1])||!pasteQuoteItem())return null;
   return getQuoteItems().at(-1).deliverySettings;
  });
  assert.equal(copied?.duration,'2 - 3');
  await page.evaluate(async()=>{
   quotationStatus='sealed';
   quotationSyncMode='local';
   await reviseQuotation();
  });
  const revision=await page.evaluate(()=>window.fixtureWrites.at(-1));
  assert.equal(revision.revisionOf,saved.id);
  assert.match(revision.no,/-R1$/i);
  assert.equal(revision.items[1].deliverySettings.duration,'2 - 3');
  console.log('PASS WebKit: reversed range blocked before save, valid quotation saved by fixture RPC, reopened, copied and revised settings, correct fabrication wording and readable PDF of '+pdf.pages+' pages.');
 }finally{await browser.close();}
}
run().catch(error=>{console.error(error.stack);process.exitCode=1;});

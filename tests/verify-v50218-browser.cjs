'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const output=process.env.KEYSUITE_TEST_OUTPUT;
const engine=process.argv.includes('--webkit')?'webkit':'chrome';
const names=[
  'Era Vision',
  'Era Vision Engineering & Electrical (M) Sdn Bhd',
  'Era Vision Engineering and Electrical Equipment Services (Malaysia) Sdn Bhd',
  'Era Vision International Engineering and Electrical Equipment, Pump Installation and Mechanical Services for Regional Commercial and Industrial Facilities (Malaysia) Sendirian Berhad',
];

async function main(){
  const browser=await (engine==='webkit'?webkit:chromium).launch(engine==='chrome'?{
    executablePath:process.env.KEYSUITE_CHROMIUM
  }:{});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:980},serviceWorkers:'block'});
    await page.route('**/*',route=>{
      const url=new URL(route.request().url()),file=path.join(root,url.pathname);
      if(url.hostname!=='keysuite.test')return route.abort();
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')});
      return fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.abort();
    });
    const baseline=process.env.KEYSUITE_BASELINE==='1';
    for(const route of ['selector-es/index.html','selector-iso/index.html','selector-es/index.html?family=HSC',
      'selector-es/index.html?product=1','selector-iso/index.html?product=1']){
      await page.goto('https://keysuite.test/'+route);
      const toggle=page.locator('.velocity-options-toggle');
      assert.equal(await toggle.getAttribute('aria-expanded'),'false',route);
      assert.equal(await page.locator('#esTopOptions>label:not([hidden])').evaluateAll((labels,count)=>{
        const boxes=labels.map(n=>n.getBoundingClientRect());
        return boxes.length===count&&Math.max(...boxes.map(b=>b.top))<Math.min(...boxes.map(b=>b.bottom));
      },route.includes('HSC')?3:5),true,route);
      await toggle.click();
      await page.locator('#engineDriven').waitFor();
      assert.equal(await page.locator('#velocityLimit').isChecked(),true);
      await page.locator('#velocityLimit').uncheck();
      await page.reload();
      await toggle.click();
      assert.equal(await page.locator('#velocityLimit').isChecked(),false);
      await page.locator('#velocityLimit').check();
    }
    console.log('PASS shared ES, ISO and HSC options, five desktop controls, default collapsed and velocity preference reload.');

    await page.goto('https://keysuite.test/');
    await page.evaluate(asset=>{
      window.KEYLARGO_LOGO_DATA=asset;
      window.KEYSUITE_ACCESS={email:'test@example.invalid',role:'owner',company_id:'isolated',quotation_prefix:'QA'};
      window.KEYSUITE_PROFILE={...KEYSUITE_ACCESS,display_name:'Test Signatory',signatory_name:'Test Signatory'};
      window.KEYSUITE_SECURE_DATA={categories:[],users:[]};
    },'data:image/png;base64,'+fs.readFileSync(path.join(root,'keylargo-logo.png')).toString('base64'));
    for(const file of ['release-version.js','permissions.js','payment-terms.js','commercial-identity.js','customer-selection.js',
      'quotation-description.js','commercial-duty-v50116.js','app.js','quotation-templates.js','costing-audit-v50032.js']){
      await page.addScriptTag({url:'/'+file});
    }
    const expected=baseline?'V5.02.15':'V'+fs.readFileSync(path.join(root,'VERSION.txt'),'utf8').trim();
    assert.equal(await page.evaluate(()=>window.KEYSUITE_BUILD),expected);
    assert.ok((await page.locator('.suite-version').textContent()).includes(expected));
    await page.emulateMedia({media:'print'});
    await page.evaluate(async()=>{
      await KeySuiteTemplates.init(KEYSUITE_ACCESS);
      setQuoteNoValue('QA-2612-0558');
      document.getElementById('qDate').value='2026-12-21';
      setQuoteItems([{model:'Test pump',description:'Example pump',unitPrice:100,qty:1,manualItem:true}]);
      document.body.classList.add('print-complete');
      await document.fonts.ready;
    });
    for(const [index,name] of names.entries()){
      const bounds=await page.evaluate(name=>{
        document.getElementById('qPrintedCompany').value=name;
        buildPrintQuotation();
        const label=document.getElementById('pTo'),range=document.createRange();
        range.selectNodeContents(label);
        const boxes=[...range.getClientRects()];
        return {text:label.textContent,lines:boxes.length,furthest:Math.max(...boxes.map(box=>box.right)),
          company:document.querySelector('.print-company').getBoundingClientRect().left,
          contact:document.getElementById('pAttn').getBoundingClientRect().top,
          final:boxes.at(-1)?.bottom,title:document.getElementById('pDocTitle').getBoundingClientRect().top};
      },name);
      assert.equal(bounds.text,name);
      assert(bounds.furthest<=bounds.company&&bounds.final<=bounds.contact&&bounds.final<bounds.title,JSON.stringify(bounds));
      if(!baseline&&index<2)assert.equal(bounds.lines,1,JSON.stringify(bounds));
      if(index===3)assert(bounds.lines>1,JSON.stringify(bounds));
      if(engine==='chrome'&&output)await page.pdf({path:path.join(output,`cover-${index+1}.pdf`),preferCSSPageSize:true,printBackground:true});
      console.log(`PASS customer name case ${index+1}, ${bounds.lines} line(s).`);
    }
    if(baseline)return;

    await page.emulateMedia({media:'screen'});
    await page.evaluate(()=>{
      document.body.classList.remove('print-complete');
      document.getElementById('appView').hidden=false;
      document.getElementById('quotation').classList.add('active');
      window.allowed=true;
      window.KeySuitePermissions.can=permission=>permission==='view_costing_breakdown'&&window.allowed;
      window.KeySuiteAuth={getClient:()=>window.costFixture};
      const leaf={id:'pump1',model:'ES 50-26',qty:1,pricingSource:{product_family:'ES',source_currency:'MYR',
        pricing_mode:'quotation',source_price:640,currency_multiplier:1,base_myr:640,
        after_set_discount:800,before_fuel:864,fuel_charge:27,unrounded_price:891,
        fixed_addon_myr:0,calculated_price:900}};
      const details=[{model:leaf.model,qty:1,unitBeforeFuel:860,fuelSharePerUnit:20,unitPrice:880,lineTotal:880,fullFuelPerUnit:20,fullLineTotal:880}];
      window.costFixture={rpc:async(name,args)=>{
        if(name==='keysuite_can_view_costing_breakdown_v50031')return {data:window.allowed};
        const item=args.p_index===0?{...leaf,unitPrice:900}:args.p_index===1?{
          model:'Pumpset',unitPrice:880,pricingSource:{assembly_items:[leaf],fuel_comparison:{details,configured:20,shared:{final:880},nonShared:{final:880}}}
        }:null;
        return {data:item?{item}:null};
      }};
      setQuoteItems([
        {model:leaf.model,productFamily:'ES',unitPrice:900,costingRecord:{id:'fixture',no:'QA-2612-0558',index:0}},
        {model:'Pumpset',productFamily:'ASSEMBLY',unitPrice:880,costingRecord:{id:'fixture',no:'QA-2612-0558',index:1}},
        {model:'Manual',manualItem:true,unitPrice:50,costingRecord:{id:'fixture',no:'QA-2612-0558',index:2}},
      ]);
      setQuotationEditingLocked(true);
      window.beforeAudit=JSON.stringify(getQuoteItems());
      KeySuiteCostingAudit.enhance();
    });
    const rows=page.locator('.quote-item');
    const dialog=page.locator('#costingAuditDialog');
    assert(await rows.first().locator('.item-price').isDisabled());
    assert(await rows.first().locator('.quote-bom-cost').isEnabled());
    for(const i of [0,1,2]){
      await rows.nth(i).locator('.quote-bom-cost').evaluate(button=>button.click());
      await dialog.waitFor({state:'visible'});
      const body=await dialog.locator('#costingAuditBody').textContent();
      assert.match(body,[/640\.00/,/880\.00/,/No historical costing evidence/][i]);
      if(i===0){
        const cells=label=>dialog.locator('.cost-trail tr').filter({hasText:label}).locator('td').allTextContents();
        assert.deepEqual(await cells('Final Discount'),['RM —','RM —','RM +64.00','RM 864.00']);
        assert.deepEqual(await cells('Fuel Charge'),['RM —','RM —','RM +27.00','RM 891.00']);
        assert.deepEqual(await cells('Rounding'),['RM —','RM —','RM +9.00','RM 900.00']);
        assert.equal(await dialog.locator('.cost-trail-converted').last().evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(255, 242, 204)');
        assert.equal(await dialog.locator('.cost-trail-selling').last().evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(226, 239, 218)');
      }
      if(i===1){
        const colors=await dialog.locator('.cost-bom-pricing tbody td').evaluateAll(cells=>cells.slice(3,5).map(n=>getComputedStyle(n).backgroundColor));
        assert.deepEqual(colors,['rgb(255, 242, 204)','rgb(226, 239, 218)']);
      }
      await dialog.locator('.dialog-close').evaluate(button=>button.click());
    }
    assert(await page.evaluate(()=>beforeAudit===JSON.stringify(getQuoteItems())));
    const copied=await page.evaluate(()=>quotationClipboardItem({
      model:'ES 50-26',unitPrice:900,costingRecord:{id:'private',index:0},
      pricingSource:{product_family:'ES',product_id:'es-50-26',source_price:7438,
        available_candidates:[{cost:7438}],assembly_items:[{unitPrice:7438}]}
    }));
    assert.deepEqual(copied,{model:'ES 50-26',unitPrice:900,pricingSource:{product_family:'ES',product_id:'es-50-26'}});
    await page.evaluate(()=>{window.allowed=false;dispatchEvent(new Event('keysuite-permissions-changed'))});
    assert.equal(await page.locator('.quote-bom-cost').count(),0);
    console.log('PASS controlled Costing UI, original snapshots and BOM colours, historical absence and unchanged quotation items.');
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1});

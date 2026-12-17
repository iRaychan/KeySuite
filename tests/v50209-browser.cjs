'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium,webkit} = require('playwright');

const origin = 'https://keysuite-fixture.invalid';
const candidate = path.resolve(__dirname,'..');
const evidence = process.env.KEYSUITE_EVIDENCE;
const scripts = ['release-version.js','commercial-duty-v50116.js','customer-selection.js',
  'quotation-description.js','commercial-identity.js','app.js','v40001-multibrand.js','product.js'];

async function run(type,root,before){
  const browser = await type.launch({executablePath:process.env['KEYSUITE_'+type.name().toUpperCase()]});
  try{
    const markup=fs.readFileSync(path.join(root,'index.html'),'utf8')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
      .replace(/(<iframe\b[^>]*?\s)src="[^"]*"/g,'$1src="about:blank"');
    const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:1000}});
    await context.route('**/*',route=>{
      const url=new URL(route.request().url()),file=path.resolve(root,'.'+url.pathname);
      if(url.origin!==origin)return route.abort();
      if(url.pathname==='/fixture')return route.fulfill({body:markup,contentType:'text/html'});
      if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
      return route.fulfill({path:file});
    });
    const page=await context.newPage();
    await page.goto(origin+'/fixture');
    await page.evaluate(()=>{
      window.KEYSUITE_SECURE_DATA={products:[{model:'CHC 1-10'},{model:'CHC 20-50'}]};
      window.KeySuiteCHCG1ProductData={models:[{model:'CHC 1-10'},{model:'CHC 20-50'}]};
      window.KEYSUITE_ACCESS={role:'owner',company_id:'fixture'};
      window.KEYSUITE_PROFILE={email:'owner@keysuite-fixture.invalid',company_id:'fixture'};
      window.KeySuitePermissions={level:()=> 'full',can:()=>true,canViewQuotation:()=>true};
      window.KeySuiteAuthority={resolveBrandSeries:(brandId,family)=>({brandId,family})};
      window.KeySuiteV40001CustomerBrandSettings={isPriceAllowed:()=>true};
    });
    for(const script of scripts){
      let content=fs.readFileSync(path.join(root,script),'utf8');
      // Fixture injects the configured rows directly and leaves the production data loader idle.
      if(script==='v40001-multibrand.js')content=content.replace(/^  if\(document.readyState==='loading'\).*else init\(\);$/m,'');
      await page.addScriptTag({content});
    }
    const cases=await page.evaluate(()=>{
      document.dispatchEvent(new Event('DOMContentLoaded'));
      const a=KeySuiteV391;
      a.state.brands=['unbranded:-','house:B.G.Reich','other:M.O.S','unmapped:Unmapped'].map(v=>{
        const [id,brand_name]=v.split(':');
        return {id,brand_name,brand_key:brand_name.toLowerCase(),brand_type:id==='house'?'master':'oem',active:true};
      });
      const row=(brand_id,master_family,master_series,selling_series)=>({brand_id,master_family,master_series,selling_series,active:true});
      a.state.mappings=[row('unbranded','CHC_G2','VMS','VMS'),row('unbranded','CHC_G1','CHC','VMS'),
        row('house','CHC_G2','CHC','CHC'),row('house','CHC_G1','CHC','CHC'),
        row('other','CHC_G1','CHC','MVC'),row('other','ES','ES','OEM ES'),row('unbranded','G','G','G')];
      a.state.series=['G1','G2'].map(g=>({brand_id:'unbranded',product_group:'CHC_'+g,brand_series:'VMS C'+(g==='G1'?4:6),active:true}));
      const run=(id,generation)=>{
        const group='CHC_'+generation, ctx=a.brandContext(id,'CHC','SS304 (Cast Iron Connection)',group);
        const payload={family:'CHC',keysuite_product_group_code:group,base_model:'CHC 20-50',model:'CHC 20-50',
          display_model:'G 20-50',keysuite_selling_model:'G 20-50',motor_hp:7.5,flow_m3h:20,head_m:58};
        if(id==='unmapped')delete payload.keysuite_selling_model, payload.display_model=payload.model;
        const mapped=KeySuiteCommercialIdentity.captureSelection(payload,null,ctx);
        return mapped.commercialIdentity;
      };
      const result=['unbranded','house','other','unmapped'].map(id=>[id,run(id,'G1'),run(id,'G2')]);
      const es=a.brandContext('other','ES','','ES');
      result.push(['ES',a.displayModelAlias('ES 40-16',es)]);
      a.state.selectedBrandId='unbranded';a.state.selectedFamily='CHC';a.state.selectedProductGroup='CHC_G2';
      KeySuiteProduct.setChcGeneration('G2');
      document.getElementById('loginView').classList.add('hidden');
      document.getElementById('appView').classList.remove('hidden');
      document.querySelectorAll('.page.active').forEach(el=>el.classList.remove('active'));
      document.getElementById('productChc').classList.add('active');
      a.decorateProductDisplay();
      return result;
    });
    if(!before){
      assert.deepEqual(cases.slice(0,3).map(([id,c4,c6])=>[id,c4.model,c6.model]),[
        ['unbranded','VMS 20-50','VMS 20-50'],['house','CHC 20-50','CHC 20-50'],['other','MVC 20-50','CHC 20-50']]);
      assert.equal(cases[0][2].brand,'');
      assert.equal(cases[0][2].hydraulic.model,'CHC 20-50');
      assert.equal(cases[0][2].pricing.model,'CHC 20-50');
      assert.equal(cases[3][2].model,'CHC 20-50');
      assert.equal(cases[4][1],'OEM ES 40-16');
      await page.locator('#productModelInput').fill('VMS 20-50');
      const model=page.locator('[data-product-add="CHC 20-50"]');
      await model.waitFor();
      assert.equal(await model.locator('xpath=../..').locator('h3').textContent(),'VMS 20-50');
      assert.equal(await page.locator('#productSeriesTitle').textContent(),'VMS 20');
    }else{
      await page.locator('[data-product-series="CHC 20"]').click();
      assert.equal(await page.locator('#productModelGrid h3').first().textContent(),'CHC 20-50');
    }
    if(evidence&&type===chromium)await page.locator('#productChc .product-layout').screenshot({path:path.join(evidence,'Product-'+(before?'before':'after')+'.png')});
    if(!before){
      const transfer=await page.evaluate(async()=>{
        const a=KeySuiteV391,customer={id:'fixture-customer',company:'Fixture Pump Supply',pricingCategoryId:'installed'};
        store.set('ks_customers',[customer]);
        store.set('ks_quotes',[{id:'legacy',no:'QA-2612-0010',status:'saved',customerId:customer.id,pricingCustomerId:customer.id,
          items:[{model:'G 20-50',description:'Vertical Multistage Pump Model: G 20-50\nHistorical Description',qty:1,unitPrice:3510}]}]);
        loadQuote('legacy');
        const historical=getQuoteItems()[0];
        window.KeySuiteManualPrice={check:async()=>true};
        const pricingCalls=[];
        window.KeySuitePricing={findPrice(model,options){
          pricingCalls.push({model,brand:options.commercialIdentity?.brandId,generation:options.generation_code});
          return {product:{id:'engineering-20-50'},calc:{finalPrice:3510}};
        },quoteBlockReason:()=>'',sourceSnapshot:()=>({product_family:'CHC',product_id:'engineering-20-50',generation_code:'G2'})};
        const data={type:'KEYSUITE_ADD_SELECTION',route:'quotation',payload:{family:'CHC',generation_code:'G2',
          model:'CHC 20-50',base_model:'CHC 20-50',display_model:'G 20-50',keysuite_material:'SS304 (Cast Iron Connection)',
          keysuite_selling_brand_id:'unbranded',connection:'DN50 (G2)',motor_hp:7.5,motor_kw:5.5,pole:2,
          flow_m3h:20,head_m:58,raw_flow:20,raw_head:58,flow_unit:'m3h',head_unit:'m'}};
        await routeSelectorMessage({data,source:window,origin:location.origin});
        const rows=getQuoteItems();
        const row=document.querySelector('#quoteItems .quote-item:last-child');
        const uiModel=row.querySelector('.item-model').value;
        const newItem=completeQuoteItemData(row);
        const pasted=copyQuoteItemToClipboard(newItem)&&pasteQuoteItem();
        const copy=getQuoteItems().at(-1);
        return {historical,rows,uiModel,pricingCalls,pasted,copy,badge:document.getElementById('quoteStatusBadge').textContent};
      });
      assert.equal(transfer.rows.length,2);
      assert.equal(transfer.historical.model,'G 20-50');
      assert.equal(transfer.rows[0].description,transfer.historical.description);
      assert.match(transfer.uiModel,/^VMS 20-50 -- 20 m³\/hr @ 58 Mtr$/);
      assert.match(transfer.rows[1].description,/^Vertical Multistage Pump Model: VMS 20-50$/m);
      assert.equal(transfer.rows[1].unitPrice,3510);
      assert.deepEqual(transfer.pricingCalls,[{model:'CHC 20-50',brand:'unbranded',generation:'G2'}]);
      assert.equal(transfer.badge,'Unsaved changes');
      assert.ok(transfer.pasted);
      assert.equal(transfer.copy.description,transfer.rows[1].description);
    }
    for(const [family,coupling] of [['ES','Flexible'],['ISO','Pin & Bush'],['HSC','Tyre']]){
      const data=await page.evaluate(({family,coupling})=>{
        const source=family==='ES'?{product_family:'ES'}:{product_family:'ASSEMBLY',assembly_items:[{productFamily:family,pricingSource:{product_family:family,product_id:'fixture-pump'}}]};
        const description=`Capacity: 30 m³/hr @ 30 Mtr\n${family} Pump Model: ${family} 40-16\nc/w\t7.5HP 2Pole IE3 Motor (415V / 3Ph / 50Hz)\n\t\tBaseplate with ${coupling} Coupling\nSuction & Discharge: DN65 x DN40\nPump Material: CI / SS / SS / Mech Seal`;
        const item={model:family+' 40-16',description,unit:'set',qty:1,unitPrice:26950,pricingSource:source};
        document.getElementById('quoteItems').replaceChildren();
        const row=KeySuiteApp.addExternalQuoteItem(item);
        row.classList.remove('collapsed');
        document.querySelectorAll('.page.active').forEach(el=>el.classList.remove('active'));
        document.getElementById('quotation').classList.add('active');
        const saved=getQuoteItemData(row), text=row.querySelector('.item-description').value;
        const print=quotationItemPrintRow(saved,0,quotePrintDescription(saved));
        const restored=quoteItemRow(item,{restored:true});
        const old=restored.querySelector('.item-description').value;restored.remove();
        const manual=KeySuiteApp.addExternalQuoteItem({...item,descriptionManuallyEdited:true});
        const edited=manual.querySelector('.item-description').value;manual.remove();
        row.classList.remove('collapsed');
        return {text,print,unitPrice:saved.unitPrice,old,edited};
      },{family,coupling});
      const mount='Baseplate with '+coupling+' Coupling';
      assert.equal(data.unitPrice,26950);
      assert.ok(data.text.includes('c/w\t7.5HP 2Pole'));
      assert.ok(data.text.includes((before?'\n\t\t':'\n')+mount));
      assert.ok(data.old.includes('\n\t\t'+mount));
      assert.ok(data.edited.includes('\n\t\t'+mount));
      assert.ok(data.print.includes('class="ks-description-line'+(before?' ks-description-indent':'')+'">'+mount.replace('&','&amp;')));
      if(evidence&&type===chromium){
        const stage=before?'before':'after';
        await page.locator('#quoteItems .item-description').screenshot({path:path.join(evidence,family+'-editor-'+stage+'.png')});
        const pdf=await context.newPage();
        const css=await page.evaluate(()=>quotationPrintCss());
        await pdf.setContent('<style>'+css+'</style><table style="width:670px"><tbody>'+data.print+'</tbody></table>');
        await pdf.pdf({path:path.join(evidence,family+'-print-'+stage+'.pdf'),format:'A4'});
        await pdf.close();
      }
    }
    console.log(type.name(),before?'baseline':'candidate','Product and ES/ISO/HSC editor and print checks passed');
  }finally{await browser.close()}
}

(async()=>{
  await run(chromium,path.join(candidate,'../development-v50208'),true);
  await run(chromium,candidate,false);
  await run(webkit,candidate,false);
})().catch(error=>{console.error(error);process.exitCode=1});

'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const origin=process.env.KEYSUITE_QA_ORIGIN||'http://127.0.0.1:8769';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM});
  try{
    const context=await browser.newContext({viewport:{width:1440,height:950},serviceWorkers:'block'});
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
    await page.goto(origin+'/qa.html');
    await page.locator('body[data-qa]').waitFor({state:'attached'});
    const report=JSON.parse(await page.locator('body').getAttribute('data-qa'));
    assert.ok(report.results.every(result=>result.pass),JSON.stringify(report));
    await page.locator('[data-tab="receive"]').click();
    const location=page.locator('#stockReceiptRows .stock-location-picker').first();
    const field=location.getByRole('textbox');
    await field.fill('fixture');
    assert.deepEqual(await location.locator('.stock-dispatch-results button').allTextContents(),['SN Fixture Destination']);
    await location.getByRole('button',{name:'SN Fixture Destination',exact:true}).click();
    assert.equal(await field.inputValue(),'SN Fixture Destination');
    assert.ok(await location.locator('select').inputValue());
    await location.getByRole('button',{name:'Clear location'}).click();
    assert.equal(await location.locator('select').inputValue(),'');
    await location.getByRole('button',{name:'Show all locations'}).click();
    assert.deepEqual(await location.locator('.stock-dispatch-results button').allTextContents(),['A01','SN Fixture Destination']);
    await field.fill('UNREGISTERED');
    assert.equal(await field.evaluate(input=>input.checkValidity()),false);
    await field.fill('a01');
    await field.press('Enter');
    assert.equal(await field.inputValue(),'A01');
    console.log('PASS six catalogue browser checks and registered location search, arrow, clear, exact ID and invalid free text');

    await page.locator('[data-tab="dropdowns"]').click();
    await page.locator('[data-series="ISO"]').click();
    const list=page.locator('[data-catalogue-scope="ISO"] ol');
    const rows=list.locator('li');
    if(!(await rows.first().evaluate(el=>el.draggable))){
      const edit=page.locator('#stockEdit');
      await edit.focus();
      await page.keyboard.down('Space');
      await page.waitForTimeout(3200);
      await page.keyboard.up('Space');
    }
    const order=()=>rows.evaluateAll(elements=>elements.map(el=>el.dataset.code));
    const before=await order();
    await list.evaluate(ol=>{
      const transfer=new DataTransfer(), first=ol.children[0],target=ol.children[1];
      first.dispatchEvent(new DragEvent('dragstart',{dataTransfer:transfer,bubbles:true}));
      const rect=target.getBoundingClientRect();
      target.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,bubbles:true,clientY:rect.bottom+1}));
    });
    const after=await order();
    assert.deepEqual(after.slice(0,2),[before[1],before[0]]);
    await page.locator('[data-catalogue-scope="ISO"] [type=submit]').click();
    await page.waitForFunction(expected=>window.calls.at(-1)?.p_codes?.join('|')===expected,after.join('|'));
    console.log('PASS drag-and-drop order persisted through central save');

    await page.route(origin+'/v50200-host.html',route=>route.fulfill({contentType:'text/html',
      body:'<script>window.messages=[];addEventListener("message",e=>messages.push(e.data));</script><iframe title="Selector" style="width:100%;height:90vh" src="/selector-es/index.html"></iframe>'}));
    await page.goto(origin+'/v50200-host.html');
    const frame=page.frameLocator('iframe');
    const toggle=frame.getByRole('button',{name:'Expand options'});
    const velocity=frame.locator('#velocityLimit');
    assert.equal(await velocity.isVisible(),false);
    await toggle.click();
    assert.equal(await velocity.isChecked(),true);
    const alignment=await velocity.evaluate(control=>{
      const doc=control.ownerDocument;
      const bracket=id=>doc.getElementById(id).closest('label').getBoundingClientRect();
      return [bracket('material').x,bracket('engineDriven').x,bracket('sealType').x,bracket('velocityLimit').x];
    });
    assert.deepEqual([alignment[0],alignment[2]],[alignment[1],alignment[3]]);
    await velocity.uncheck();
    await frame.getByRole('button',{name:'Collapse options'}).click();
    await page.reload();
    await toggle.click();
    assert.equal(await velocity.isChecked(),false);
    await velocity.check();
    await frame.locator('#flow').fill('198');
    await frame.locator('#head').fill('60');
    await frame.locator('#rpm').selectOption('2900');
    await frame.locator('#run').click();
    const wanted=frame.locator('[data-pump="es-100-26g-2900"]');
    if(await wanted.isVisible())await wanted.click();
    const variant=frame.locator('#esVariantSelector');
    const choices=await variant.locator('option').allTextContents();
    assert.deepEqual(choices,['ES 100-26G','ES 100-26H','ES 100-26']);
    await variant.selectOption('es-100-26h-2900');
    await page.waitForFunction(()=>messages.some(m=>m?.type==='KEYSUITE_SELECTION_CHANGED'&&
      m.payload?.model==='ES 100-26H'&&m.payload?.es_product_id==='es-es-100-26h'));
    const ds='CI / CI / SS / DS';
    await frame.locator('#material').selectOption(ds);
    assert.equal(await frame.locator('#sealType').inputValue(),'Dynamic Seal');
    assert.equal(await frame.locator('#sealType').isDisabled(),true);
    assert.equal(await frame.locator('#sealMaterial').isDisabled(),true);
    assert.equal(await frame.locator('#elastomer').isDisabled(),true);
    await page.waitForFunction(()=>messages.some(m=>m?.type==='KEYSUITE_SELECTION_CHANGED'&&
      m.payload?.keysuite_material==='CI / CI / SS / DS'&&m.payload?.keysuite_seal_type==='Dynamic Seal'&&
      m.payload?.keysuite_seal===''&&m.payload?.keysuite_elastomer===''&&
      m.payload?.description.includes('Cast Iron / Cast Iron / SS420 / Dynamic Seal')));
    await frame.locator('#material').selectOption({label:'CI / SS / SS / GP'});
    assert.equal(await frame.locator('#sealType').inputValue(),'Gland Packing');
    assert.equal(await frame.locator('#elastomer').isDisabled(),false);
    await page.goto(origin+'/selector-iso/index.html');
    await page.getByRole('button',{name:'Expand options'}).click();
    assert.equal(await page.locator('#velocityLimit').isChecked(),true);
    await page.goto(origin+'/selector-es/index.html?family=HSC');
    await page.getByRole('button',{name:'Expand options'}).click();
    assert.equal(await page.locator('#velocityLimit').isChecked(),true);
    assert.match(await page.locator('.brand').textContent(),/HSC/);
    assert.deepEqual(errors,[]);
    console.log('PASS five-column layout, collapsed preference persistence, ES variant routing identity, shared ISO and HSC preference');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

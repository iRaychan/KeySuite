'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {chromium}=require('playwright');
const {JSDOM}=require('jsdom');
const {fixture}=require('./v50093-db.cjs');
const {as,rpc}=require('./v50051-db.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

function descriptionsAndBushes(){
  const dom=new JSDOM('<body></body>',{runScripts:'outside-only'});
  try{
    const w=dom.window;
    for(const file of ['commercial-identity.js','assembly.js','coupling.js'])w.eval(read(file));
    const supplierMotor={section:'motor',description:'c/w B.G.Reich 50HP 2Pole IE3 Motor (415V / 3Ph / 50Hz) Model: 3BM50-2',unitPrice:123};
    const baseplate={section:'baseplate',description:'c/w Keylargo Baseplate Model: ES Baseplate 2½" × 5"'};
    const coupling=selectionMode=>({section:'coupling',model:'F80',description:'c/w Keylargo Coupling Model: F80',couplingData:{selectionMode}});
    const format=items=>w.KeySuiteAssembly.formatPumpsetDescription({assembly_type:'pumpset',items});
    for(const brand of ['B.G.Reich','Megaflow','O.K. Pump','New OEM','-']){
      const model=brand==='New OEM'?'OEM 80-26':'ES 80-26';
      const line=(brand==='-'?'':brand+' ')+'End Suction Pump Model: '+model;
      const pump={section:'pump',productFamily:'ES',model,brand,pricingSource:{brand_margin:.1},
        description:'B.G.Reich End Suction Pump Model: ES 80-26\nSuction x Discharge: DN100 x DN80\nPump Material: CI / SS / SS / Mech Seal'};
      for(const [components,motor,mount] of [
        [[supplierMotor,baseplate,coupling('flexible')],true,'Baseplate with Flexible Coupling'],
        [[supplierMotor,baseplate,coupling('tyre')],true,'Baseplate with Tyre Coupling'],
        [[supplierMotor],true,''],[[baseplate],false,'Baseplate'],
        [[coupling('tyre')],false,'Tyre Coupling'],[[coupling('flexible')],false,'Flexible Coupling'],
        [[baseplate,coupling('tyre')],false,'Baseplate with Tyre Coupling'],
        [[],false,'']
      ]){
        const items=[pump,...components],snapshot=JSON.stringify(items);
        const result=format(items);
        const expected=[line,motor?'c/w\t50HP 2Pole IE3 Motor (415V / 3Ph / 50Hz)':'',mount?'c/w\t'+mount:'',
          'Suction x Discharge: DN100 x DN80','Pump Material: CI / SS / SS / Mech Seal',
          components.length?'':'(Bare shaft pump only)'].filter(Boolean).join('\n');
        assert.equal(result,expected);
        assert.equal(JSON.stringify(items),snapshot);
      }
      assert.match(format([pump,{...supplierMotor,descriptionManuallyEdited:true,description:'c/w Custom motor text'}]),/Custom motor text/);
    }
    for(const item of [supplierMotor,baseplate,coupling('tyre')])assert.equal(format([item]),item.description);
    const api=w.KeySuiteCoupling;
    const rows=['F80','F90','F100'].map(model=>({model,componentType:'tyre'}));
    api.init({couplingProducts:rows});
    const context=(pumpShaft,motorShaft)=>({pumpModel:'ES 32-13',pumpShaft,motorShaft,motorHp:1,motorTorque:1,motorRpm:1450});
    for(const arrangement of ['pump_h_motor_f','pump_f_motor_h']){
      for(const shaft of [60,62,65,66]){
        const fits=shaft<=65;
        const manual=api.validateManualConfig('tyre','F90',context(shaft,shaft),arrangement);
        assert.equal(manual.suitable,fits);
        assert.equal(manual.config.pumpBushMax,65);
        assert.equal(manual.config.motorBushMax,65);
        assert.equal(api.recommendForContext('tyre',context(shaft,shaft))?.model,fits?'F90':undefined);
      }
    }
    assert.equal(api.validateManualConfig('tyre','F80',context(65,50),'pump_f_motor_h').suitable,true);
    assert.equal(api.validateManualConfig('tyre','F80',context(65,51),'pump_f_motor_h').suitable,false);
    assert.equal(api.validateManualConfig('tyre','F100',context(75,65),'pump_f_motor_h').suitable,true);
    assert.equal(api.validateManualConfig('tyre','F100',context(76,65),'pump_f_motor_h').suitable,false);
    console.log('PASS exact commercial formats for 5 brands × 8 BOM combinations, manual and standalone text, immutable BOM, and 2517 boundaries in Auto Size and Manual Selection.');
  }finally{dom.window.close();}
}

async function stockBrowser(){
  const db=await fixture();
  let browser;
  try{
    const call=(action,p={})=>rpc(db,action,{config_client:'v104',ledger_client:'v102',stock_client:'v105',request_id:randomUUID(),...p});
    const square=await call('series_option_save',{series_key:'ES',kind:'normal',label:'Square Housing'});
    const round=await call('series_option_save',{series_key:'ES',kind:'normal',label:'Round Housing'});
    const state=await call('state');
    const model=state.catalog.find(i=>i.family==='ES'&&i.model==='ES 32-13');
    const normalGroup=state.options.find(option=>option.id===square.id).group_id;
    const cr=state.catalog.find(i=>i.family==='CR'&&i.choices.length);
    const receive=(product,variant,qty,selections={})=>call('ledger_receive',{
      family:product.family,supplier_id:state.suppliers[0].id,date:'2026-01-01',
      rows:[{item_key:product.key,location_id:state.locations[0].id,variant,quantity:qty,unit_cost_myr:55,selections}]
    });
    await receive(model,model.choices[0].code,8,{[normalGroup]:[square.id]});
    await receive(model,model.choices[1].code,3,{[normalGroup]:[round.id]});
    await receive(cr,cr.choices[0].code,2);
    const owner=await call('state');
    await as(db,'viewer','test-links');
    const viewer=await call('state');
    browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM});
    const page=await browser.newPage({viewport:{width:1440,height:950}});
    const html=read('index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'');
    await page.route('**/*',route=>new URL(route.request().url()).hostname==='keysuite.test'?
      route.fulfill({contentType:'text/html',body:html}):route.abort());
    await page.goto('https://keysuite.test/');
    await page.evaluate(({owner,viewer})=>{
      window.stockFixture={owner,viewer,role:'owner',writes:0};
      window.KEYSUITE_ACCESS={company_id:'test-links'};
      window.KeySuitePermissions={level:()=> 'full'};
      window.KeySuiteAuth={getSession:()=>({user:{id:window.stockFixture.role}}),getClient:()=>({
        rpc:async(_,{p_action})=>p_action==='state'?{data:stockFixture[stockFixture.role]}:
          {error:{message:'Unexpected write '+(++stockFixture.writes)}}
      })};
      document.querySelector('#loginView').remove();
      document.querySelector('#appView').classList.remove('hidden');
      document.querySelector('#dashboard')?.classList.remove('active');
    },{owner,viewer});
    for(const file of ['release-v50089.css','keystock-v100.css'])await page.addStyleTag({content:read(file)});
    await page.addScriptTag({content:read('keystock-v100.js')});
    assert(await page.evaluate(async()=>{
      document.querySelector('#keyStock').classList.add('active');
      return KeyStock.refresh();
    }));
    await page.locator('#stockQuery').fill(model.model);
    await page.locator(`[data-stock-detail="${model.key}"]`).click({timeout:5000});
    await page.locator('[data-detail-section=normal] summary').click();
    const filter=option=>page.locator(`[data-detail-kind=normal][data-detail-option="${option}"]`).click();
    for(const [option,qty] of [[square.id,'8'],[round.id,'3']]){
      await filter(option);
      const summaries=page.locator('.stock-configuration-summary');
      assert.equal(await summaries.count(),1);
      assert.equal(await summaries.locator('td').nth(2).textContent(),qty);
    }
    await filter('');
    assert.equal(await page.locator('[data-bucket]').count(),2);
    for(const button of await page.locator('[data-bucket]').all())await button.click();
    const edit=page.locator('#stockEdit');
    const press=async duration=>{
      await edit.scrollIntoViewIfNeeded();
      const box=await edit.boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
      await page.mouse.down();await page.waitForTimeout(duration);await page.mouse.up();
    };
    await press(150);
    assert.equal(await edit.textContent(),'Hold 3s to Edit');
    const geometry=()=>page.locator('.stock-configuration-table').evaluate(table=>{
        const cells=r=>[...r.cells].map(c=>[c.offsetLeft,c.offsetWidth,getComputedStyle(c).textAlign]);
        const head=cells(table.tHead.rows[0]);
        const rows=[...table.tBodies].filter(body=>!body.hidden).flatMap(body=>[...body.rows]);
        const fits=rows.filter(r=>r.cells[0].scope==='col').every(row=>[...row.cells].every(cell=>{
          const range=document.createRange();range.selectNodeContents(cell);
          const text=range.getBoundingClientRect(),box=cell.getBoundingClientRect();
          return text.left>=box.left&&text.right<=box.right;
        }));
        const actions=rows.filter(r=>r.querySelector('.stock-row-actions')).map(row=>{
          const buttons=[...row.querySelectorAll('button')];
          return {buttons:buttons.map(b=>[b.textContent,b.offsetWidth,b.offsetHeight,b.getBoundingClientRect().top]),
            colors:buttons.map(b=>[getComputedStyle(b).backgroundColor,getComputedStyle(b).color])};
        });
        return {head,rows:rows.map(cells),fits,scroll:table.parentElement.scrollWidth>table.parentElement.clientWidth,actions};
    });
    for(const width of [1800,740]){
      await page.setViewportSize({width,height:950});
      const normal=await geometry();
      await press(3200);
      assert.equal(await edit.textContent(),'Done Editing');
      const editing=await geometry();
      assert.deepEqual(editing.head,normal.head);
      assert.deepEqual(editing.head.map(c=>c[2]),['left','left','center','center','center','center','center','center']);
      for(const layout of [normal,editing]){
        assert(layout.fits);
        assert.equal(layout.rows.length,6);
        assert(layout.rows.every(row=>JSON.stringify(row)===JSON.stringify(layout.head)));
        assert.equal(layout.scroll,width===740);
        assert.equal(layout.actions.length,2);
        for(const {buttons,colors} of layout.actions){
          assert.deepEqual(buttons.map(b=>b[0]),layout===normal?['+','R','−']:['+','R','−','✎','×']);
          assert(buttons.every(b=>b[1]===30&&b[2]===30&&b[3]===buttons[0][3]));
          assert.deepEqual(colors.slice(0,3).map(c=>c[0]),['rgb(215, 243, 215)','rgb(255, 241, 184)','rgb(255, 225, 223)']);
          if(layout===editing)assert.deepEqual(colors.slice(3),[['rgb(188, 188, 188)','rgb(34, 34, 34)'],['rgb(165, 32, 25)','rgb(255, 255, 255)']]);
        }
      }
      await edit.click();
      assert.deepEqual((await geometry()).head,normal.head);
    }
    await page.setViewportSize({width:1440,height:950});
    await press(3200);
    await page.locator('[data-edit-position]').first().click();
    await page.locator('#stockBatchCorrection [name=reason]').fill('Unsaved correction');
    page.once('dialog',dialog=>dialog.dismiss());
    await edit.click();
    assert.equal(await page.locator('#stockBatchCorrection [name=reason]').inputValue(),'Unsaved correction');
    page.once('dialog',dialog=>dialog.accept());
    await edit.click();
    assert.equal(await edit.textContent(),'Hold 3s to Edit');
    assert.equal(await page.locator('[data-edit-position],[data-cancel-position],#stockBatchCorrection').count(),0);
    assert.equal(await page.locator('[data-row-action=reserve]').count(),2);
    await press(3200);await edit.click();
    assert.equal(await edit.textContent(),'Hold 3s to Edit');
    await edit.focus();await page.keyboard.down('Space');
    await page.waitForFunction(()=>document.getElementById('stockEdit').textContent==='Done Editing',null,{timeout:5500});
    await page.keyboard.up('Space');
    assert.equal(await edit.textContent(),'Done Editing');
    await page.keyboard.press('Enter');
    assert.equal(await edit.textContent(),'Hold 3s to Edit');
    await page.locator('#stockDetailBack').click();
    await page.locator('#stockQuery').fill(cr.model);
    await page.locator(`[data-stock-detail="${cr.key}"]`).click();
    await page.locator('[data-bucket]').click();
    const crLayout=await geometry();
    assert(crLayout.fits);
    assert(crLayout.rows.every(row=>JSON.stringify(row)===JSON.stringify(crLayout.head)));
    await page.evaluate(async()=>{
      stockFixture.role='viewer';
      window.dispatchEvent(new Event('KEYSUITE_AUTH_CONTEXT_READY'));
      await KeyStock.refresh();
    });
    assert.equal(await edit.isHidden(),true);
    assert.equal(await page.evaluate(()=>stockFixture.writes),0);
    console.log('PASS ES and CR shared column geometry, 1800/740 px widths, unchanged action space, Square/Round/All filters, repeated pointer/keyboard locking, and viewer lock.');
  }finally{await browser?.close();await db.close();}
}

(async()=>{descriptionsAndBushes();await stockBrowser();})().catch(error=>{console.error(error);process.exitCode=1;});

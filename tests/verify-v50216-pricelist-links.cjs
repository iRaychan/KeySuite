'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {webkit}=require(process.env.BHI_PLAYWRIGHT||'playwright');
const {PGlite}=require(process.env.BHI_PGLITE||'@electric-sql/pglite');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

async function catalogue(){
  const db=new PGlite();
  try {
    const result=[];
    for(const [family,file] of [
      ['BSI','20261220190000_v50214_bsi_option_a.sql'],
      ['BHI','20261221173000_v50215_bhi_catalogue.sql']
    ]){
      const prefix='public.ks_'+family.toLowerCase(),sql=read('supabase/migrations/'+file);
      await db.exec(sql.slice(sql.indexOf('create table '+prefix+'_models'),sql.indexOf('create table '+prefix+'_prices')));
      for(const sku of (await db.query('select * from '+prefix+'_skus')).rows){
        const code=(sku.material==='SS316'?'BSIN':family)+':'+sku.phase;
        result.push({...sku,key:family+':'+sku.id,family,brand:'B.G.Reich',choices:[{code,label:code}]});
      }
    }
    return result;
  }finally{await db.close();}
}

async function run(){
  const models=await catalogue();
  const bfi={key:'BFI:demo',model:'BFI 10-3',family:'BFI',choices:[{code:'BFI:1Ph',label:'BFI:1Ph'}]};
  const browser=await webkit.launch();
  try{
    const page=await browser.newPage();
    await page.route('https://stock-fixture.invalid/',route=>route.fulfill({body:'<nav></nav><main></main>',contentType:'text/html'}));
    await page.goto('https://stock-fixture.invalid/');
    await page.evaluate(models=>{
      window.KeySuitePermissions={level:()=> 'full'};
      window.KeySuiteAuth={getClient:()=>({rpc:async()=>({data:[]})})};
      window.fixture={config_version:'v105',catalog:models,items:[],groups:[],options:[],mappings:[],
        series_mappings:[{id:'m',series_key:'BFI',variant:'BFI:1Ph',selections:{g:'o'}}],parts:[],
        suppliers:[],locations:[],configurations:[],opening_balances:[],critical_quantities:[],
        ledger:{events:[],positions:[],lots:[],reservations:[]}};
      fixture.groups=[{id:'g',kind:'linked',series_key:'BFI',label:'Material'}];
      fixture.options=[{id:'o',group_id:'g',label:'SS304'}];
    },[...models,bfi]);
    const stock=read('keystock-v100.js').replace(
      "  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();",
      `  window.phase03Fixture={dropdown(family,code=''){
        state=window.fixture;dropdownSeries=family;dropdownKind='linked';dropdownOption=code;
        return seriesDropdowns();
      },check(family,term){
        state=window.fixture;tab='check';query=term;status='';return stockCheckResults();
      },receive(family){
        document.body.innerHTML='<main id="stockContent"></main>';
        state=window.fixture;selected='';$('stockContent').innerHTML=receiveView();
        $('stockReceiveSeries').value=family;bindReceive();$('stockReceiveSeries').onchange();
      }};`);
    await page.addScriptTag({content:stock});
    await page.addScriptTag({content:read('phase01-stock.js')});

    for(const [family,count] of [['BFI',1],['BHI',76],['BSI',198]]){
      await page.evaluate(family=>{document.body.innerHTML=phase03Fixture.check(family,family)},family);
      assert.equal(await page.locator('tbody tr').count(),count);
    }
    const group=models.filter(x=>x.family==='BSI'&&x.model_id==='1-2');
    assert.equal(group.length,4);
    await page.evaluate(group=>{
      fixture.configurations=group.map((sku,i)=>({id:'group-'+i,item_key:sku.key,variant:sku.choices[0].code,selections:{}}));
      fixture.ledger.lots=[{id:'fixtureLot'}];
      fixture.ledger.positions=group.map((sku,i)=>({id:'pos-'+i,lot_id:'fixtureLot',
        configuration_id:'group-'+i,quantity:i+1,reserved:i===0?1:0,incomplete:i===1?2:0}));
      document.body.innerHTML=phase03Fixture.check('BSI','BSI');
    },group);
    const rows=await page.locator('tbody tr').evaluateAll((nodes,keys)=>nodes.flatMap(node=>{
      const button=node.querySelector('[data-stock-detail]');
      return keys.includes(button?.dataset.stockDetail)?[[button.dataset.stockDetail,...[...node.cells].slice(1).map(cell=>Number(cell.textContent))]]:[];
    }),group.map(sku=>sku.key));
    assert.equal(rows.length,4);
    assert.deepEqual(rows.map(row=>row.slice(1)).reduce((sum,row)=>sum.map((total,i)=>total+row[i]),[0,0,0,0]),[12,1,2,9]);
    await page.evaluate(()=>{
      document.body.innerHTML=phase03Fixture.check('BSI','BSIN 1-2T');
      fixture.configurations=[];fixture.ledger.positions=[];fixture.ledger.lots=[];
    });
    assert.equal(await page.locator('[data-stock-detail]').count(),1);

    for(const [family,required] of [
      ['BHI',['BHI:1Ph','BHI:3Ph']],
      ['BSI',['BSI:1Ph','BSI:3Ph','BSIN:1Ph','BSIN:3Ph']],
      ['BFI',['BFI:1Ph']]
    ]){
      await page.evaluate(family=>{document.body.innerHTML=phase03Fixture.dropdown(family)},family);
      assert.deepEqual(await page.locator('[data-series-option]').evaluateAll(rows=>rows.map(row=>row.dataset.seriesOption)),required);
      assert.equal(await page.locator('[data-series-option] small').first().textContent(),'Mapped');
      if(family!=='BFI'){
        const members=models.filter(m=>m.family===family);
        for(const code of required){
          await page.evaluate(([family,code])=>{document.body.innerHTML=phase03Fixture.dropdown(family,code)},[family,code]);
          const [prefix,phase]=code.split(':');
          const material=prefix==='BSIN'?'SS316':'SS304';
          const detail=await page.locator('[aria-labelledby=stockDetailsTitle]').textContent();
          assert.match(detail,new RegExp('Valid for '+members.filter(m=>m.material===material&&m.phase===phase).length+' of '+members.length));
          assert.ok(detail.includes('Material: '+material+(family==='BHI'?' (Cast Iron Connection)':'')));
          assert.ok(detail.includes('Phase: '+phase[0]+' Phase'));
        }
      }
    }

    for(const [family,prefix] of [['BHI','bhi'],['BSI','bsin']]){
      const sku=models.find(m=>m.family===family&&m.id.startsWith(prefix+'-')&&m.phase==='3Ph');
      const code=sku.choices[0].code;
      await page.evaluate(family=>phase03Fixture.receive(family),family);
      await page.waitForFunction(()=>document.querySelector('#receiptCompatibility').textContent!=='Loading configuration…');
      const row=page.locator('[data-receipt-row]').first();
      const upper=page.locator('#receiptVariant');
      assert.deepEqual((await upper.locator('option').allTextContents()).slice(1),
        family==='BHI'?['BHI:1Ph','BHI:3Ph']:['BSI:1Ph','BSI:3Ph','BSIN:1Ph','BSIN:3Ph']);
      await upper.selectOption({label:code});
      const input=row.locator('[name=model]');
      await input.fill(sku.model);
      await input.dispatchEvent('change');
      const encoded=await row.locator('[name=configuration]').inputValue();
      assert.equal(JSON.parse(encoded)[0],code);
      assert.equal(await page.locator('#stockReceiveForm').getByLabel(/Mechanical Seal|Elastomer/).count(),0);
      assert.deepEqual((await row.locator('[name=configuration] option').allTextContents()).slice(1),[code]);
      const stockRows=await page.evaluate(({sku,variant})=>{
        fixture.configurations=[{id:'n',item_key:sku.key,variant,selections:{}},
          {id:'v',item_key:sku.key,variant,selections:{normal:['second']}}];
        fixture.ledger.lots=[{id:'lot'}];
        fixture.ledger.positions=[{id:'nb',lot_id:'lot',configuration_id:'n',quantity:7},
          {id:'vb',lot_id:'lot',configuration_id:'v',quantity:99}];
        return KeyStock.stockRows().filter(r=>r.item.key===sku.key).map(r=>[r.config.variant,r.quantity]);
      },{sku,variant:code});
      assert.deepEqual(stockRows,[[code,7],[code,99]]);
      const quantities=await page.evaluate(({family,sku,variant})=>{
        const rows=[{family,key:sku.key,model:sku.model,configurations:[
          {id:'n',variant,on_hand:10}]}];
        const variants=['CAR-CER-VITON','SIC-SIC-VITON','TC-TC-VITON','CAR-SIC-EPDM'];
        const refs=variants.map(commercialVariant=>KeySuitePhaseStock.quotationReference({model:sku.model,
          pricingSource:{product_family:family,product_id:sku.id,variant:commercialVariant}}));
        const before=refs.map(ref=>KeySuitePhaseStock.findQuantity(rows,ref));
        rows[0].configurations[0].on_hand=9;
        return [before,refs.map(ref=>KeySuitePhaseStock.findQuantity(rows,ref))];
      },{family,sku,variant:code});
      assert.deepEqual(quantities,[[10,10,10,10],[9,9,9,9]]);
    }
    console.log('PASS WebKit: exact Dropdown Management, BFI layout pattern and inheritance, separate Normal stock rows, and one stock identity across commercial picks (10 → 9).');
  }finally{await browser.close();}
}
run().catch(error=>{console.error(error.stack);process.exitCode=1;});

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
      const choices=(await db.query('select code,label from '+prefix+'_seals order by code')).rows;
      const expanded=family==='BSI'?[...new Map([...choices,...choices.filter(c=>!c.code.startsWith('CAR-SIC')).flatMap(c=>
        ['Viton','EPDM','NBR'].map(e=>({code:c.code.replace(/[^-]+$/,e.toUpperCase()),label:c.label.replace(/[^ ]+$/,e)})))
      ].map(c=>[c.code,{...c,label:c.label.replace('·','Â·')}])).values()]:choices;
      for(const sku of (await db.query('select * from '+prefix+'_skus')).rows){
        result.push({...sku,key:family+':'+sku.id,family,brand:'B.G.Reich',choices:expanded});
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
      },receive(family){
        document.body.innerHTML='<main id="stockContent"></main>';
        state=window.fixture;selected='';$('stockContent').innerHTML=receiveView();
        $('stockReceiveSeries').value=family;bindReceive();$('stockReceiveSeries').onchange();
      }};`);
    await page.addScriptTag({content:stock});
    await page.addScriptTag({content:read('phase01-stock.js')});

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
      await page.evaluate(family=>phase03Fixture.receive(family),family);
      const row=page.locator('[data-receipt-row]').first();
      const input=row.locator('[name=model]');
      await input.fill(sku.model);
      await input.dispatchEvent('change');
      await row.getByLabel('Mechanical Seal').selectOption('SiC / SiC');
      await row.getByLabel('Elastomer').selectOption('NBR');
      const encoded=await row.locator('[name=configuration]').inputValue();
      assert.equal(JSON.parse(encoded)[0],'SIC-SIC-NBR');
      assert.doesNotMatch(await row.textContent(),/Â·/);
      const stockRows=await page.evaluate(({sku,variant})=>{
        fixture.configurations=[{id:'n',item_key:sku.key,variant,selections:{}},
          {id:'v',item_key:sku.key,variant:'SIC-SIC-VITON',selections:{}}];
        fixture.ledger.lots=[{id:'lot'}];
        fixture.ledger.positions=[{id:'nb',lot_id:'lot',configuration_id:'n',quantity:7},
          {id:'vb',lot_id:'lot',configuration_id:'v',quantity:99}];
        return KeyStock.stockRows().filter(r=>r.item.key===sku.key).map(r=>[r.config.variant,r.quantity]);
      },{sku,variant:'SIC-SIC-NBR'});
      assert.deepEqual(stockRows,[['SIC-SIC-NBR',7],['SIC-SIC-VITON',99]]);
      const [exact,ambiguous]=await page.evaluate(({family,sku,variant})=>{
        const rows=[{family,key:sku.key,model:sku.model,configurations:[
          {id:'n',variant,on_hand:7},{id:'v',variant:'SIC-SIC-VITON',on_hand:99}]}];
        const ref={family,productId:sku.id,variant};
        const exact=KeySuitePhaseStock.findQuantity(rows,ref);
        rows[0].configurations.push({id:'another',variant,on_hand:14});
        return [exact,KeySuitePhaseStock.findQuantity(rows,ref)];
      },{family,sku,variant:'SIC-SIC-NBR'});
      assert.equal(exact,7);
      assert.equal(ambiguous,null);
    }
    console.log('PASS WebKit: BHI and BSI link order, material and phase counts, BFI mapping, independent seal and elastomer controls, separate Stock Check counts, and exact Product stock lookup.');
  }finally{await browser.close();}
}
run().catch(error=>{console.error(error.stack);process.exitCode=1;});

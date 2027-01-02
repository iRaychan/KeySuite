'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {webkit} = require('playwright');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const families = {'BKP-A':['bkpa',5,[1]], BPF:['bpf',3,[1,3]], BSS:['bss',12,[11,3]], JET:['jet',3,[1,3]], BWD:['bwd',3,[1]], BMB:['bmb',14,[1,3]], BPT:['bpt',5,[0]]};
const source = read('supabase/migrations/20261230210000_v50228_complete_pumps_and_valuation.sql');
const catalogue = [...source.matchAll(/\('(BKP-A|BPF|BSS|JET)','([^']+)','([^']+)',([\d.]+),([\d.]+),(\d+|null),('G[^']+'|null),'([^']+)'\)/g)]
  .map(([,family,model,product_group,kw,hp,pressure,inlet,outlet]) => ({
    family,model,product_group,kw:+kw,hp:+hp,max_pressure:pressure==='null'?null:+pressure,
    id:model.toLowerCase().replaceAll(' ','-'),inlet:inlet==='null'?null:inlet.slice(1,-1),outlet
  }));
const bwdSql=read('supabase/migrations/20261231210000_v50229_brand_mapping_bwd.sql');
for(const [,id,model,kw,hp,inlet,outlet,stages,weight] of bwdSql.matchAll(/\('BWD','([^']+)','([^']+)','BWD',([\d.]+),([\d.]+),5,'([^']+)','([^']+)',(\d+),([\d.]+)\)/g))
  catalogue.push({family:'BWD',id,model,product_group:'BWD',kw:+kw,hp:+hp,max_pressure:5,inlet,outlet,stages:+stages,weight_kg:+weight});
const releaseSql=read('supabase/migrations/20270101210000_v50230_bpt_bmb_hsc.sql');
for(const [,id,model,kw,hp,outlet] of releaseSql.matchAll(/\('BMB','([^']+)','([^']+)','BMB',([\d.]+),([\d.]+),'([^']+)'\)/g))
  catalogue.push({family:'BMB',id,model,product_group:'BMB',kw:+kw,hp:+hp,outlet});
for(const [,id,model,product_group,capacity_l,outlet] of releaseSql.matchAll(/\('BPT','([^']+)','([^']+)','([^']+)',(\d+),'([^']+)',10\)/g))
  catalogue.push({family:'BPT',id,model,product_group,capacity_l:+capacity_l,outlet,max_pressure:10});
const modelSlots=(model,phases)=>model.id==='bmb-25g7-3'?phases.filter(phase=>phase!==1):phases;

const inventory = {
  can_cost:true,detail_limit:false,
  series:[{family:'CHC_G2',quantity:5,value:16900},{family:'BSS',quantity:1,value:0,unvalued_quantity:1}],
  suppliers:[
    {id:'id:a',label:'Supplier A',quantity:2,value:6400},
    {id:'id:b',label:'Supplier B',quantity:3,value:10500},
    {id:'unassigned',label:'Unassigned Supplier',quantity:1,value:0,unvalued_quantity:1}
  ],
  details:[
    {family:'CHC_G2',supplier:'id:a',model:'CHC 45-6 · SVM 45-6',export_model:'CHC 45-6',quantity:2,cost:'3200',value:'6400'},
    {family:'CHC_G2',supplier:'id:b',model:'CHC 45-6 · SVM 45-6',export_model:'CHC 45-6',quantity:2,cost:'3500',value:'7000'},
    {family:'CHC_G2',supplier:'id:b',model:'CHCN 45-6 · SVM 45-6',export_model:'CHCN 45-6',quantity:1,cost:'3500',value:'3500'},
    {family:'BSS',supplier:'unassigned',model:'BSS G200MA',export_model:'BSS G200MA',quantity:1,cost:null,value:null}
  ],
  unvalued:[{model:'BSS G200MA',kind:'Complete stock',quantity:1,record_id:'synthetic'}]
};

async function main() {
  assert.equal(catalogue.length,45);
  assert.equal(catalogue.reduce((n,m)=>n+modelSlots(m,families[m.family][2]).length,0),76);
  const browser=await webkit.launch();
  try {
    const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
    const html=read('index.html');
    const prefixes=['bgh','bgch','bswg','bwo','divertron','slj','slk','drainage',...Object.values(families).map(x=>x[0]),
      'pool','pm','chca','movitek'];
    const sections=[...prefixes.flatMap(prefix=>['product'+prefix[0].toUpperCase()+prefix.slice(1),prefix+'PriceList']),
      'productBsv','bsvPriceList','productHSC','hscPriceList','selectorHsc']
      .map(id=>html.match(new RegExp('<section id="'+id+'"[\\s\\S]*?</section>'))[0]);
    const css=[...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(match=>match[1]).join('\n');
    await page.route('http://localhost/',route=>route.fulfill({contentType:'text/html',body:
      '<style>'+css+read('phase01-v50210.css')+read('keystock-v100.css')+'</style><main>'+sections.join('')+
      '</main><section id="keyStock"><div id="stockSummaryResults"></div><div id="stockTestContent"></div></section>'}));
    await page.goto('http://localhost/');
    await page.evaluate(({catalogue,families,inventory})=>{
      window.signedInCost=true;
      window.KEYSUITE_SECURE_DATA={categories:[{id:'C'}]};
      window.KeySuiteAuthority={isBrandSeriesAllowed:()=>true};
      window.KeySuiteV391={state:{brands:[{id:'B',brand_name:'B.G.Reich'}]}};
      window.KeySuitePermissions={level:key=>key==='view_stock_cost'&&!window.signedInCost?'none':'full'};
      window.KeySuiteCatalogueOrder={sort:(_,rows)=>[...rows].reverse(),canReceive:id=>id!=='ENGINE',subscribe(){}};
      window.KeySuiteAuth={getClient:()=>({
        rpc:async (name,args)=>{
          if(name!=='keysuite_stock_reporting_v50205'||args.p_report!=='valuation') throw Error('Unexpected report');
          return {data:window.signedInCost?inventory:{...inventory,can_cost:false,details:[],unvalued:[]}};
        },
        from(table){return {select(){return {eq:async (_,family)=>{
          const models=catalogue.filter(row=>row.family===family);
          return {data:table.endsWith('models')?models:table.endsWith('configurations')?
            models.flatMap(model=>families[family][2].filter(phase=>model.id!=='bmb-25g7-3'||phase===3)
              .map(phase=>({model_id:model.id,phase}))):table.endsWith('rates')?
              window.testRates?.[family]||[]:window.testPrices?.[family]||[]};
        }}}};}
      })};
      window.KeySuitePriceList={renderBrhSettings:prefix=>Object.values(window.KeySuiteHorizontalPumps).forEach(
        (controller,i)=>{if(Object.values(window.KeySuitePumpCatalogue.families)[i].prefix===prefix)controller.renderPrices();})};
    },{catalogue,families,inventory});
    for(const file of ['pump-catalogue-v50226.js','stock-phase-display.js','stock-model-search-v50227.js',
      'supabase/functions/shared-cr/cr-selector-core.js','quick-curve-window.js','vertical-pump-data-v50231.js',
      'vertical-pump-performance-v50231.js','vertical-pumps-v50231.js',
      'horizontal-pumps-v50225.js','bsv-catalogue.js','stock-valuation-v50228.js','pump-seal-description-v50229.js',
      'configuration-price-grid.js','hsc-data.js','hsc-geometry.js','hsc.js','product-family-registry-v50047.js','pricing.js'])
      await page.addScriptTag({path:path.join(root,file)});
    await page.addScriptTag({content:read('keystock-v100.js').replace('  async function bindStockSummary(){',
      `  window.testSummary=bindStockSummary;
      window.testStockSeries=(catalogue)=>{
        state={catalog:catalogue,locations:[],suppliers:[],can_cost:true};
        document.getElementById('stockTestContent').innerHTML=receiveView();
      };
      async function bindStockSummary(){`)});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
    async function open(family,pageId) {
      await page.evaluate(async ({family,pageId})=>{
        document.querySelectorAll('.page').forEach(node=>node.classList.toggle('active',node.id===pageId));
        await window.KeySuiteHorizontalPumps[family].pageShown(pageId);
      },{family,pageId});
    }
    for(const [family,[prefix,count,slots]] of Object.entries(families)){
      await open(family,'product'+prefix[0].toUpperCase()+prefix.slice(1));
      const rows=page.locator('#'+prefix+'ProductGrid .complete-pump-model-row');
      for(const slot of slots){
        if(slot)await page.locator('#'+prefix+'Supply').selectOption(String(slot));
        else assert.equal(await page.locator('#'+prefix+'Supply,#'+prefix+'Speed').count(),0);
        const expected=await page.evaluate(({family,slot,models})=>models.map(m=>m.model)
          .map(base=>window.KeySuitePumpCatalogue.productName(family,base,slot)),{family,slot,
          models:catalogue.filter(m=>m.family===family&&modelSlots(m,slots).includes(slot))});
        assert.equal(await rows.count(),expected.length);
        assert.deepEqual((await rows.locator('h3').allTextContents()).sort(),expected.sort());
        assert.equal(await rows.getByRole('button',{name:'Curve'}).count(),0);
        assert.equal(await rows.first().evaluate(row=>{
          const actions=row.querySelector('.product-action-slots');
          return getComputedStyle(actions).gridTemplateColumns.split(' ').length===5&&
            Math.abs(row.querySelector('h3').getBoundingClientRect().top-actions.getBoundingClientRect().top)<18;
        }),true);
      }
      if(family==='BSS'){
        await page.getByRole('button',{name:'BSS F',exact:true}).click();
        assert.equal(await rows.count(),6);
      }
      if(family==='BWD'){
        assert.deepEqual(await rows.locator('.horizontal-pump-model-details span').allTextContents(),
          ['0.20 kW / 0.27 HP · 2 Pole · 1Ph · G¾ × G¾','0.40 kW / 0.55 HP · 2 Pole · 1Ph · G1 × G1','0.55 kW / 0.75 HP · 2 Pole · 1Ph · G1 × G1']);
        assert.deepEqual(await page.locator('#bwdSupply option').allTextContents(),['1 Phase']);
        const details=await rows.first().evaluate(row=>{
          const actions=row.querySelector('.product-action-slots');
          return Array.from(actions.children,button=>[button.dataset.productActionSlot,button.getBoundingClientRect().width,button.getBoundingClientRect().height,getComputedStyle(button).backgroundColor]);
        });
        assert.deepEqual(details.map(x=>x[0]),['cost','assembly','quote']);
        assert.equal(new Set(details.map(x=>x.slice(1,3).join('/'))).size,1);
        assert.equal(new Set(details.map(x=>x[3])).size,3);
      }
      await open(family,prefix+'PriceList');
      assert.equal(await page.locator('#'+prefix+'PriceRows input[data-horizontal-pump-price]').count(),family==='BMB'?27:count*slots.length);
      if(family==='BWD'){
        assert.deepEqual(await page.locator('#bwdPriceRows input[data-horizontal-pump-price]').evaluateAll(rows=>rows.map(row=>row.value)),['','','']);
        assert.deepEqual(await page.locator('#bwdPriceRows select[data-horizontal-pump-rarity]').evaluateAll(rows=>rows.map(row=>row.value)),['many','many','many']);
      }
    }
    await open('BMB','productBmb');
    await page.locator('#bmbSupply').selectOption('1');
    await page.locator('#bmbModelSearch').fill('40G3-1.8M');
    assert.deepEqual(await page.locator('#bmbProductGrid h3').allTextContents(),['BMB 40G3-1.8M']);
    await open('BPT','productBpt');
    await page.locator('#bptModelSearch').fill('24LX');
    assert.match(await page.locator('#bptProductGrid').innerText(),/24 Litres · Inline · 1" · 10 Bar/);
    assert.equal(await page.locator('#bptProductGrid [data-stock-variant="BPT:SKU"]').count(),1);
    await page.evaluate(()=>{
      window.dispatchEvent(new CustomEvent('KEYSUITE_PAGE_CHANGED',{detail:{page:'productHSC'}}));
      const query=document.getElementById('hscSearch');
      query.value='HSC 150-38'; query.dispatchEvent(new Event('input'));
      window.dispatchEvent(new CustomEvent('KEYSUITE_PAGE_CHANGED',{detail:{page:'hscPriceList'}}));
      window.testStockSeries(['GWS','BGH','BPT','B','DPV_A','BMB','DRainage','DIVERTRON','ENGINE','CHC_G2','CHC_G1','A_FUTURE']
        .map(family=>({family})).concat({family:'HIDDEN',unavailable:true}));
    });
    assert.deepEqual(await page.locator('#hscProducts h3').allTextContents(),['HSC 150-38']);
    assert.equal(await page.locator('#hscProducts [data-action="Curve"]').count(),0);
    for(const id of ['150-38','200-30','200-38','250-30'])
      assert.equal(await page.locator('#hscPriceRows [data-id="hsc-'+id+'"] [data-material]').count(),6);
    assert.deepEqual(await page.locator('#stockReceiveSeries option').evaluateAll(options=>options.map(o=>o.value)),
      ['','A_FUTURE','B','BGH','BMB','BPT','CHC_G1','CHC_G2','DIVERTRON','DPV_A','DRainage','GWS']);
    await page.evaluate(()=>{
      const customer={id:'test-customer',pricingCategoryId:'C'};
      const rule={margin:.2,transport:0,currencies:['USD','MYR','RMB','STOCK']};
      window.testRates={BPT:[{currency:'USD',multiplier:5},{currency:'RMB',multiplier:0.5}],
        BMB:[{currency:'USD',multiplier:4}]};
      window.testPrices={
        BPT:[{model_id:'bpt-24lx',phase:0,currency:'USD',price:20,rarity:'many'},
          {model_id:'bpt-24lx',phase:0,currency:'MYR',price:95,rarity:'many'}],
        BMB:[{model_id:'bmb-40g3-1.8',phase:1,currency:'USD',price:20,rarity:'many'},
          {model_id:'bmb-40g3-1.8',phase:3,currency:'MYR',price:150,rarity:'many'}]
      };
      window.KEYSUITE_SECURE_DATA={categories:[{id:'C',productRules:{BPT:rule,BMB:rule}}]};
      window.KeySuiteApp={getPricingCustomer:()=>customer,ensureQuotationPricingContext:()=>true,canEditQuotation:()=>true};
      window.KeySuiteV40001CustomerBrandSettings={checkPriceAccess:async()=>true};
      window.KeySuiteStockCost={refresh:async()=>{},notice:()=>{},inspect:(family,variant,identity)=>
        family==='BMB'&&variant==='BMB:M'&&identity.stockProductId==='bmb-40g3-1.8'&&identity.stockVariant===variant?
          {row:{cost:120,available:2}}:{status:'no-stock'}};
      window.KeySuiteManualPrice={quote:(item)=>{window.quoted=item}};
      window.KeySuiteAssembly={addItem:(item,route)=>{window.assembled={item,route}}};
    });
    await open('BPT','productBpt');
    assert.equal(await page.locator('#bptProductGrid h3').innerText(),'BPT 24LX');
    await page.locator('#bptProductGrid button[data-horizontal-pump-action=assembly]').click();
    await page.waitForFunction(()=>!!window.assembled||!!document.getElementById('bptProductStatus').textContent);
    assert.equal(await page.locator('#bptProductStatus').textContent(),'');
    const tankAssembly=await page.evaluate(()=>window.assembled);
    assert.deepEqual(tankAssembly.route,{type:'system',section:'tank'});
    assert.equal(tankAssembly.item.pricingSource.source_currency,'USD');
    assert.equal(tankAssembly.item.pricingSource.base_myr,100);
    assert.equal(tankAssembly.item.pricingSource.motor_phase,undefined);
    await open('BMB','productBmb');
    await page.locator('#bmbProductGrid button[data-horizontal-pump-action=quote]').click();
    await page.waitForFunction(()=>!!window.quoted||!!document.getElementById('bmbProductStatus').textContent);
    assert.equal(await page.locator('#bmbProductStatus').textContent(),'');
    const pumpQuote=await page.evaluate(()=>window.quoted);
    assert.equal(pumpQuote.model,'BMB 40G3-1.8M');
    assert.equal(pumpQuote.pricingSource.source_currency,'STOCK');
    assert.equal(pumpQuote.pricingSource.base_myr,120);
    assert.equal(pumpQuote.pricingSource.motor_details,null);
    const threePhase=await page.evaluate(()=>window.KeySuiteHorizontalPumps.BMB.findPrice('bmb-40g3-1.8','BMB:T'));
    assert.equal(threePhase.calc.baseMyr,150);
    await page.evaluate(()=>{
      const families=window.KeySuitePumpCatalogue;
      const seals=window.KeySuitePumpSealDescription;
      if(families.description('BMB',{model:'BMB 40G3-1.8',hp:2.4,outlet:'G1½'},1)!==
        'B.G.Reich Multistage Submersible Pump Model: BMB 40G3-1.8M\nc/w\t2.4HP 2Pole Motor (240V / 1Ph / 50Hz)\nDischarge: G1½\nPump Material: CI / CI / CS / Mechanical Seal')
        throw Error('BMB configuration description');
      const tank=families.description('BPT',{model:'BPT 24LX',capacity_l:24,product_group:'Inline',outlet:'1"'},0);
      if(!tank.includes('Tank precharge: 1.9 Bar / 28 psi')||/motor|phase|pole/i.test(tank))throw Error('BPT description');
      const vertical=families.description('BPT',{model:'BPT 200LV',capacity_l:200,product_group:'Vertical',outlet:'1"'},0);
      if(vertical!=='B.G.Reich 200 Litres Pressure Tank Model: BPT 200LV\nType: Vertical\nConnection: 1"\nTank precharge: 1.9 Bar / 28 psi\nMaximum Working Pressure: 10 Bar / 150 psi\nMaximum Working Temperature: 90°C / 194°F')throw Error('BPT vertical description');
      if(families.description('BMB',{model:'BMB 25G7-3',hp:4,outlet:'G1'},3)!==
        'B.G.Reich Multistage Submersible Pump Model: BMB 25G7-3T\nc/w\t4HP 2Pole Motor (415V / 3Ph / 50Hz)\nDischarge: G1\nPump Material: CI / CI / CS / Mechanical Seal')
        throw Error('BMB three-phase description');
      const jet=window.KeyStockModelSearch.compile('jEt');
      if(!jet(['JET 100M'],[])||!jet(['BSI 5','Plurijet 3/5'],[])||jet(['BSI 5'],[]))throw Error('JET search regression');
      if(window.KeySuiteHscGeometry.dimensions('HSC 150-38',{}).available)throw Error('HSC engineering availability');
      if(seals.mechanicalSeal('Carbon Ceramic','Viton')!=='Mechanical Seal'||
        seals.mechanicalSeal('Silicon Carbide','EPDM')!=='Mechanical Seal (SiC v SiC / EPDM)'||
        seals.mechanicalSeal('Tungsten','NBR')!=='Mechanical Seal (TC v TC / NBR)'||
        seals.mechanicalSeal('Silicon Carbide')!=='Mechanical Seal (SiC v SiC)')
        throw Error('Seal formatting must follow the recorded configuration');
      if(families.description('BWD',{model:'BWD 270',hp:0.27,inlet:'G¾',outlet:'G¾'},1)!==
        'B.G.Reich Automatic Booster Pump Model: BWD 270\nc/w\t0.27HP 2Pole Motor (240V / 1Ph / 50Hz)\nSuction & Discharge: G¾ x G¾\nMaterial: Technopolymer (CS) / Mechanical Seal\n* Built-in pressure switch *')
        throw Error('BWD 270 description');
      if(!families.description('BSS',{model:'BSS G200',hp:2,outlet:'G2'},11).endsWith('Pump Material: Stainless Steel 304 / Mechanical Seal\n* with Float switch *'))
        throw Error('BSS MA description');
      if(families.description('BSS',{model:'BSS F300',hp:3,outlet:'DN50'},3).match(/float switch/i))
        throw Error('BSS T float switch');
      for(const name of ['BSV 32G05','BSV 65G20','BSV 80G10','BSV 100G30']){
        if(!window.KeySuiteBSV.configuration(name,'MA').description.endsWith('\n* with Float switch *'))throw Error(name);
        if(/float switch/i.test(window.KeySuiteBSV.configuration(name,'T').description))throw Error(name+' T');
      }
      return window.testSummary();
    });
    await page.getByRole('button',{name:'Supplier',exact:true}).click();
    assert.match(await page.locator('#stockSummaryResults').innerText(),/Unassigned Supplier/);
    assert.match(await page.locator('#stockSummaryResults').innerText(),/16,900\.00/);
    await page.getByRole('button',{name:'Export',exact:true}).click();
    const dialog=page.getByRole('dialog');
    await dialog.getByRole('radio',{name:'Supplier'}).check();
    assert.equal(await dialog.getByRole('button',{name:'Download Excel'}).isDisabled(),true);
    await dialog.getByRole('searchbox').fill('Supplier B');
    await dialog.getByRole('checkbox',{name:'Select All matching results'}).check();
    const pending=page.waitForEvent('download');
    await dialog.getByRole('button',{name:'Download Excel'}).click();
    const download=await pending;
    assert.match(download.suggestedFilename(),/^\d{6} \d{4}\.xlsx$/);
    const verifyDownload=async(file,mode)=>{
      const workbook=fs.readFileSync(await file.path()).toString('utf8');
      assert.match(workbook,new RegExp('Export mode: '+mode));
      assert.match(workbook,/>CHCN 45-6<\/t>/);
      assert.doesNotMatch(workbook,/SVM 45-6/);
    };
    await verifyDownload(download,'Supplier');
    if(process.argv[2])await download.saveAs(path.join(process.argv[2],'supplier-download.xlsx'));
    await dialog.getByRole('button',{name:'Close'}).click();
    for(const mode of ['Series','All']){
      await page.getByRole('button',{name:'Export',exact:true}).click();
      await dialog.getByRole('radio',{name:mode}).check();
      if(mode==='Series')await dialog.getByRole('checkbox',{name:'Select All matching results'}).check();
      const downloading=page.waitForEvent('download');
      await dialog.getByRole('button',{name:'Download Excel'}).click();
      await verifyDownload(await downloading,mode);
      await dialog.getByRole('button',{name:'Close'}).click();
    }
    await page.evaluate(()=>{window.signedInCost=false;return window.testSummary();});
    assert.equal(await page.getByRole('button',{name:'Export',exact:true}).count(),0);
    assert.doesNotMatch(await page.locator('#stockSummaryResults').innerText(),/16,900/);
    assert.deepEqual(errors,[]);

    const result=await page.evaluate(inventory=>{
      const v=window.KeyStockValuation;
      const times=['2026-12-30T13:30:00Z','2026-12-31T16:00:00Z','2027-01-01T06:45:00Z']
        .map(date=>v.timestamp(new Date(date)).filename);
      const all=v.report(inventory,'All',null,s=>s);
      const multi=v.report(inventory,'Supplier',new Set(['id:a','id:b','unassigned']),s=>s);
      const series=v.report(inventory,'Series',new Set(['CHC_G2']),s=>s);
      let empty;
      try{v.report(inventory,'Series',new Set(),s=>s);}catch(error){empty=String(error);}
      return {times,all:[all.quantity,all.value,all.unvalued],multi:[multi.quantity,multi.value],series:[series.quantity,series.value],empty};
    },inventory);
    assert.deepEqual(result.times,['261230 2130.xlsx','270101 0000.xlsx','270101 1445.xlsx']);
    assert.deepEqual(result.all,[6,1690000,1]);
    assert.deepEqual(result.multi,[6,1690000]);
    assert.deepEqual(result.series,[5,1690000]);
    assert.match(result.empty,/No inventory/);

    global.window={};
    require('../stock-valuation-v50228.js');
    const valuation=window.KeyStockValuation;
    const consolidated=valuation.report(inventory,'All',null,id=>id);
    const sameLabel=consolidated.groups.flatMap(group=>group.rows).filter(row=>row.export_model==='CHC 45-6');
    assert.deepEqual(sameLabel.map(row=>row.cost).sort(),['3200','3500']);
    const sample=valuation.workbook(valuation.report(inventory,'All',null,id=>id==='CHC_G2'?'CHC C6':id),new Date('2026-12-30T13:30:00Z'));
    if(process.argv[2])fs.writeFileSync(path.join(process.argv[2],sample.filename),Buffer.from(await sample.blob.arrayBuffer()));
    const started=performance.now();
    const large={...inventory,details:Array.from({length:20000},(_,i)=>({...inventory.details[i%4],model:'Synthetic '+i,export_model:'Synthetic '+i}))};
    const largeFile=valuation.workbook(valuation.report(large,'All',null,id=>id));
    assert.ok(largeFile.blob.size>1000000);
    console.log('PASS automated WebKit UI with synthetic data: Product/Pricelist for 76 complete product configurations, HSC manual and Pricelist, sorted Add Stock, JET substring matching, shared layout and all three Excel downloads.');
    console.log('PASS synthetic 20,000-row workbook generation in '+Math.round(performance.now()-started)+' ms');
  }finally{await browser.close();}
}

main().catch(error=>{console.error(error);process.exitCode=1;});

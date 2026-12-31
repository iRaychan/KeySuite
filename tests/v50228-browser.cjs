'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {webkit} = require('playwright');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const families = {'BKP-A':['bkpa',5,[1]], BPF:['bpf',3,[1,3]], BSS:['bss',12,[11,3]], JET:['jet',3,[1,3]], BWD:['bwd',3,[1]]};
const source = read('supabase/migrations/20261230210000_v50228_complete_pumps_and_valuation.sql');
const catalogue = [...source.matchAll(/\('(BKP-A|BPF|BSS|JET)','([^']+)','([^']+)',([\d.]+),([\d.]+),(\d+|null),('G[^']+'|null),'([^']+)'\)/g)]
  .map(([,family,model,product_group,kw,hp,pressure,inlet,outlet]) => ({
    family,model,product_group,kw:+kw,hp:+hp,max_pressure:pressure==='null'?null:+pressure,
    id:model.toLowerCase().replaceAll(' ','-'),inlet:inlet==='null'?null:inlet.slice(1,-1),outlet
  }));
const bwdSql=read('supabase/migrations/20261231210000_v50229_brand_mapping_bwd.sql');
for(const [,id,model,kw,hp,inlet,outlet,stages,weight] of bwdSql.matchAll(/\('BWD','([^']+)','([^']+)','BWD',([\d.]+),([\d.]+),5,'([^']+)','([^']+)',(\d+),([\d.]+)\)/g))
  catalogue.push({family:'BWD',id,model,product_group:'BWD',kw:+kw,hp:+hp,max_pressure:5,inlet,outlet,stages:+stages,weight_kg:+weight});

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
  assert.equal(catalogue.length,26);
  assert.equal(catalogue.reduce((n,m)=>n+families[m.family][2].length,0),44);
  const browser=await webkit.launch();
  try {
    const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
    const html=read('index.html');
    const prefixes=['bgh','bgch','bswg','bwo','divertron','slj','slk','drainage',...Object.values(families).map(x=>x[0])];
    const sections=[...prefixes.flatMap(prefix=>['product'+prefix[0].toUpperCase()+prefix.slice(1),prefix+'PriceList']),
      'productBsv','bsvPriceList']
      .map(id=>html.match(new RegExp('<section id="'+id+'"[\\s\\S]*?</section>'))[0]);
    const css=[...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(match=>match[1]).join('\n');
    await page.route('http://localhost/',route=>route.fulfill({contentType:'text/html',body:
      '<style>'+css+read('phase01-v50210.css')+read('keystock-v100.css')+'</style><main>'+sections.join('')+
      '</main><section id="keyStock"><div id="stockSummaryResults"></div></section>'}));
    await page.goto('http://localhost/');
    await page.evaluate(({catalogue,families,inventory})=>{
      window.signedInCost=true;
      window.KEYSUITE_SECURE_DATA={categories:[{id:'C'}]};
      window.KeySuiteAuthority={isBrandSeriesAllowed:()=>true};
      window.KeySuiteV391={state:{brands:[{id:'B',brand_name:'B.G.Reich'}]}};
      window.KeySuitePermissions={level:key=>key==='view_stock_cost'&&!window.signedInCost?'none':'full'};
      window.KeySuiteAuth={getClient:()=>({
        rpc:async (name,args)=>{
          if(name!=='keysuite_stock_reporting_v50205'||args.p_report!=='valuation') throw Error('Unexpected report');
          return {data:window.signedInCost?inventory:{...inventory,can_cost:false,details:[],unvalued:[]}};
        },
        from(table){return {select(){return {eq:async (_,family)=>{
          const models=catalogue.filter(row=>row.family===family);
          return {data:table.endsWith('models')?models:table.endsWith('configurations')?
            models.flatMap(model=>families[family][2].map(phase=>({model_id:model.id,phase}))):[]};
        }}}};}
      })};
      window.KeySuitePriceList={renderBrhSettings:prefix=>Object.values(window.KeySuiteHorizontalPumps).forEach(
        (controller,i)=>{if(Object.values(window.KeySuitePumpCatalogue.families)[i].prefix===prefix)controller.renderPrices();})};
    },{catalogue,families,inventory});
    for(const file of ['pump-catalogue-v50226.js','stock-phase-display.js','stock-model-search-v50227.js',
      'horizontal-pumps-v50225.js','bsv-catalogue.js','stock-valuation-v50228.js','pump-seal-description-v50229.js'])
      await page.addScriptTag({path:path.join(root,file)});
    await page.addScriptTag({content:read('keystock-v100.js').replace('  async function bindStockSummary(){',
      '  window.testSummary=bindStockSummary;\n  async function bindStockSummary(){')});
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
        await page.locator('#'+prefix+'Supply').selectOption(String(slot));
        assert.equal(await rows.count(),count);
        const expected=await page.evaluate(({family,slot,models})=>models.map(m=>m.model)
          .map(base=>window.KeySuitePumpCatalogue.productName(family,base,slot)),{family,slot,models:catalogue.filter(m=>m.family===family)});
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
      assert.equal(await page.locator('#'+prefix+'PriceRows input[data-horizontal-pump-price]').count(),count*slots.length);
      if(family==='BWD'){
        assert.deepEqual(await page.locator('#bwdPriceRows input[data-horizontal-pump-price]').evaluateAll(rows=>rows.map(row=>row.value)),['','','']);
        assert.deepEqual(await page.locator('#bwdPriceRows select[data-horizontal-pump-rarity]').evaluateAll(rows=>rows.map(row=>row.value)),['many','many','many']);
      }
    }
    await page.evaluate(()=>{
      const families=window.KeySuitePumpCatalogue;
      const seals=window.KeySuitePumpSealDescription;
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
    const sample=valuation.workbook(valuation.report(inventory,'All',null,id=>id==='CHC_G2'?'CHC C6':id),new Date('2026-12-30T13:30:00Z'));
    if(process.argv[2])fs.writeFileSync(path.join(process.argv[2],sample.filename),Buffer.from(await sample.blob.arrayBuffer()));
    const started=performance.now();
    const large={...inventory,details:Array.from({length:20000},(_,i)=>({...inventory.details[i%4],model:'Synthetic '+i,export_model:'Synthetic '+i}))};
    const largeFile=valuation.workbook(valuation.report(large,'All',null,id=>id));
    assert.ok(largeFile.blob.size>1000000);
    console.log('PASS WebKit Product and Pricelist for 44 configurations, BWD descriptions and shared action layout, seal formatting, all three Excel downloads, restricted UI and Malaysia filename boundaries');
    console.log('PASS synthetic 20,000-row workbook generation in '+Math.round(performance.now()-started)+' ms');
  }finally{await browser.close();}
}

main().catch(error=>{console.error(error);process.exitCode=1;});

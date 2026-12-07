'use strict';
const {JSDOM}=require('jsdom');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const configuration='CI / SS / SS / MS';
const sources=['USD','RMB','MYR'];
const workbookModels=[
  'KV 20-30-1','KV 20-40-1','KV 100-10-1','KV 100-10','KV 100-20-2','KV 100-20-1','KV 100-20',
  'KV 100-30-1','KV 100-30','KV 100-40-1','KV 100-40','KV 100-50-1','KV 100-50','KV 100-60-1',
  'KV 100-60','KV 100-70','KV 100-80','KV 100-90','KV 100-100-1'
];
const sourceBook=(codes,variant,amount=200)=>Object.fromEntries(codes.map(code=>[code,{[variant]:amount}]));

async function run(){
  const dom=new JSDOM(read('index.html'),{runScripts:'outside-only',url:'https://keysuite-fixture.invalid'});
  const w=dom.window;
  const install=file=>w.eval(read(file));
  const get=id=>w.document.getElementById(id);
  try{
    const customer={id:'test',company:'Local fixture',pricingCategoryId:'fixture'};
    const category={id:'fixture',productRules:{}};
    const snapshots=[];
    let capture=[];
    w.KeySuiteApp={getPricingCustomer:()=>customer,getCustomers:()=>[customer],
      ensureQuotationPricingContext:()=>true,showPage:()=>{},
      addExternalQuoteItem:item=>{capture.push(item);return true;}};
    w.KeySuiteAssembly={addItem:item=>capture.push(item)};
    w.KeySuiteManualPrice={offer:item=>{capture.push(item);}};
    w.KEYSUITE_SECURE_DATA={};
    w.KeySuiteAuth={getClient:()=>({rpc:async()=>({data:snapshots,error:null})})};
    for(const file of ['customer-selection.js','pricing.js','component-prices-v50011.js','stock-source-v50088.js',
      'supabase/functions/shared-kv/kv-data.js','supabase/functions/shared-kv/kv-selector-core.js',
      'kv-price-data-v50017.js','hsc-data.js','hsc-geometry.js','hsc.js'])install(file);
    const pricing=w.KeySuitePricing, stock=w.KeySuiteStockCost;
    assert.equal(w.KeySuiteHSC.hasSourcePrice('HSC 250-200-520',configuration),false);
    const id='test-c6',model='CHC 32-40';
    const catalogue={id,model};
    const configure=({book={},enabled=['RMB'],rarity='many',stockRows=[]})=>{
      category.productRules.CHC_G2={currencies:enabled,margin:.25,normal:.1,rare:.15,transport:35,
        useCommission:true,useSetDiscount:true,useFinalDiscount:true,useFuelCharge:true};
      catalogue.pricesByCurrency=book;
      catalogue.rarityByCurrency=Object.fromEntries(sources.map(c=>[c,{CHC:rarity}]));
      snapshots.splice(0,snapshots.length,...stockRows);
      pricing.syncPriceListSettings({categories:[category],products:[catalogue]});
      assert.equal(w.KEYSUITE_SECURE_DATA.categories,undefined);
      return stock.refresh();
    };
    const productStock={item_key:`CHC_G2:${id}`,model,variant:'CHC',variant_only:true,available:1};
    const checks=[
      ['USD only / RMB enabled',['USD'],['RMB'],true,null],
      ['RMB only / USD enabled',['RMB'],['USD'],true,null],
      ['MYR only / STOCK enabled',['MYR'],['STOCK'],true,null],
      ['RMB only / RMB enabled',['RMB'],['RMB'],true,'RMB'],
      ['multiple sources / MYR enabled',sources,['MYR'],true,'MYR'],
      ['all four sources absent',[],['RMB'],false,null],
      ['default catalogue zero',sources,['RMB'],false,null,0],
      ['STOCK only / RMB enabled',[],['RMB'],true,null,0,[{...productStock,cost:180}]],
      ['zero-cost STOCK / STOCK enabled',[],['STOCK'],true,'STOCK',0,[{...productStock,cost:0}]],
      ['no eligible STOCK',[],['STOCK'],false,null,0,[]],
      ['STOCK null',[],['STOCK'],false,null,0,[{...productStock,cost:null}]],
      ['fully allocated STOCK',[],['RMB'],false,null,0,[{...productStock,available:0,cost:0}]],
      ['unrelated configured STOCK',[],['RMB'],false,null,0,[{...productStock,variant_only:false,cost:0}]]
    ];
    for(const [label,codes,enabled,hot,commercial,price,rows] of checks){
      await configure({book:sourceBook(codes,'CHC',price),enabled,stockRows:rows});
      assert.equal(pricing.hasPumpSource('CHC',model),hot,label);
      assert.equal(pricing.findPrice(model)?.calc.sourceCurrency??null,commercial,label);
      console.log('PASS '+label);
    }
    for(const rarity of ['many','common','rare','fixed']){
      await configure({book:sourceBook(['USD'],'CHC'),enabled:['USD'],rarity});
      w.KeySuiteV391={customerBrandMargin:()=>.18};
      const before=JSON.stringify(pricing.findPrice(model));
      assert(pricing.hasPumpSource('CHC',model));
      assert.equal(JSON.stringify(pricing.findPrice(model)),before);
      w.KeySuiteV391.customerBrandMargin=()=>1;
      assert(pricing.hasPumpSource('CHC',model));
      assert(pricing.findPrice(model).calc.brandMarginError);
    }
    delete w.KeySuiteV391;
    await configure({book:sourceBook(['USD'],'CHCS'),stockRows:[{...productStock,variant:'CHCN',cost:0}]});
    assert.equal(pricing.hasPumpSource('CHC',model),false);
    assert(pricing.hasPumpSource('CHC',model,{material:'CHCS'}));
    assert(pricing.hasPumpSource('CHC',model,{material:'CHCN'}));
    assert(!pricing.hasPumpSource('CHC',model,{generation_code:'G1',material:'CHCS'}));
    assert(!pricing.hasPumpSource('CHC','Other Brand 32-40',{material:'CHCS'}));
    const es={id:'es-test',model:'ES test',variants:[{material:configuration,priceMyr:500}]};
    const iso={...es,id:'iso-test',model:'ISO test'};
    const cr={id:'cr-test',model:'CR 32-4',pricesByCurrency:sourceBook(['USD'],'CRS')};
    const bfi={id:'bfi-test',model:'BFI 32-4',phases:['1Ph','3Ph'],
      pricesByCurrency:sourceBook(['USD'],'1Ph'),bfinPricesByCurrency:sourceBook(['RMB'],'3Ph')};
    const bgf={id:'bgf-test',model:'BGF test',price_usd:400};
    const g={id:'g-test',model:'G test',phase:'3Ph',price_myr:200};
    w.KeySuiteISO={findProduct:()=>iso};
    w.KeySuiteBSWPricing={identity:(_name,opts)=>({base:{model:'BSW test'},variant:opts.variant}),
      record:(_base,variant)=>variant==='TA'?{price_myr:200}:null};
    pricing.syncPriceListSettings({esProducts:[es],crProducts:[cr],bfiProducts:[bfi],bgfProducts:[bgf],gProducts:[g]});
    for(const family of ['ES','ISO']){
      assert(pricing.hasPumpSource(family,family+' test',{material:configuration}));
      assert(!pricing.hasPumpSource(family,family+' test',{material:'CI / SS / SS / GP'}));
    }
    assert(pricing.hasPumpSource('CR','CR 32-4',{material:'CRS'}));
    assert(!pricing.hasPumpSource('CR','CR 32-4'));
    for(const [material,phase,expected] of [['SS304','1Ph',true],['SS304','3Ph',false],['SS316','1Ph',false],['SS316','3Ph',true]])
      assert.equal(pricing.hasPumpSource('BFI','BFI 32-4',{material,phase}),expected);
    assert(pricing.hasPumpSource('BGF',bgf.model));
    assert(pricing.hasPumpSource('G',g.model));
    assert(pricing.hasPumpSource('BSW','BSW test',{variant:'TA'}));
    assert(!pricing.hasPumpSource('BSW','BSW test',{variant:'T'}));
    snapshots.push({item_key:'HSC:hsc-250-200-520',variant:configuration,variant_only:true,available:1,cost:0});
    await stock.refresh();
    assert(pricing.hasPumpSource('HSC','HSC 250-200-520',{material:configuration}));
    assert(!pricing.hasPumpSource('HSC','HSC 250-200-520',{material:'CI / SS / SS / GP'}));
    console.log('PASS exact model, generation, material and phase; ES, ISO, HSC, CR, BFI/BFIN, BGF, G and BSW');

    const data=w.KeySuiteKVData, newRows=data.catalogue_only_models;
    if(process.env.KEYSUITE_BASELINE){
      const runBase=file=>{
        const context=vm.createContext({window:{}});
        vm.runInContext(fs.readFileSync(path.join(process.env.KEYSUITE_BASELINE,file),'utf8'),context);
        return context;
      };
      const baseline=runBase('supabase/functions/shared-kv/kv-data.js').KeySuiteKVData;
      const {catalogue_only_models,catalogue_extension,...unchanged}=data;
      assert.equal(JSON.stringify(unchanged),JSON.stringify(baseline));
      const prior=runBase('kv-price-data-v50017.js').window.KeySuiteKVPriceData.models;
      assert.equal(JSON.stringify(w.KeySuiteKVPriceData.models.slice(0,prior.length)),JSON.stringify(prior));
      console.log('PASS all V5.01.11 KV models, curve samples, prices and rarity seeds match the supplied baseline');
    }
    assert.deepEqual(Array.from(newRows,row=>row.model),workbookModels);
    assert.equal(new Set([...data.models,...newRows].map(row=>row.id)).size,data.models.length+newRows.length);
    const legacy=w.KeySuiteKVCore.evaluateModel(data,data.models.find(row=>row.model==='KV 20-40'),20,50,50);
    assert(legacy.predHead>50&&legacy.eff>0&&legacy.npsh>0&&legacy.shaft>0&&legacy.rpm===2900);
    assert(!data.curves['KV 100']);
    assert(!w.KeySuiteKVCore.select(data,20,45,50).candidates.some(row=>workbookModels.includes(row.model)));

    w.ResizeObserver=class{observe(){}};
    w.CSS={escape:value=>value};
    w.structuredClone=structuredClone;
    const dbRows=newRows.map(row=>({id:row.id,model:row.model,source_row:row.source_row}));
    const saves=[];
    const query=(table)=>({select(){return this;},eq(){return this;},
      order:async()=>({data:dbRows}),maybeSingle:async()=>({data:null})});
    w.KeySuiteAuth.getClient=()=>({from:query,rpc:async(name,params)=>{
      assert.equal(name,'keysuite_save_kv_product_price_v50063');
      saves.push(params);
      const row=dbRows.find(item=>item.id===params.p_product_id),prefix=params.p_variant.toLowerCase();
      row[`price_${prefix==='kv'?'':prefix+'_'}${params.p_currency.toLowerCase()}`]=params.p_price;
      row[`rarity_${prefix==='kv'?'':prefix+'_'}${params.p_currency.toLowerCase()}`]=params.p_rarity;
      return {error:null};
    }});
    install('kv-product-v50017.js');
    install('kv-pricelist-v50017.js');
    category.productRules.KV={currencies:['RMB'],margin:.25};
    await w.KeySuiteKVPriceList.init(w.KEYSUITE_SECURE_DATA,{role:'owner'});
    const modelName='KV 100-20',row=w.document.querySelector(`[data-kv-row="KV:${modelName}"]`);
    assert(row);
    assert.equal(row.querySelectorAll('[data-kv-price]').length,5);
    assert(!pricing.hasPumpSource('KV',modelName));
    const edit=(variant,price,rarity)=>{
      row.querySelector(`[data-kv-price="${variant}"]`).value=price;
      row.querySelector(`[data-kv-rarity="${variant}"]`).value=rarity;
    };
    edit('KVD',230,'rare');
    edit('KV',150,'many');
    await row.querySelector('[data-save-kv]').onclick();
    assert.equal(saves.length,2);
    await w.KeySuiteKVPriceList.init(w.KEYSUITE_SECURE_DATA,{role:'owner'});
    const saved=w.document.querySelector(`[data-kv-row="KV:${modelName}"]`);
    assert.equal(saved.querySelector('[data-kv-price="KVD"]').value,'230.00');
    assert.equal(saved.querySelector('[data-kv-rarity="KVD"]').value,'rare');
    assert.equal(saved.querySelector('[data-kv-price="KVN"]').value,'0.00');
    assert(pricing.hasPumpSource('KV',modelName,{material:'KVD'}));
    assert(pricing.hasPumpSource('KV',modelName,{material:'KV'}));
    assert(!pricing.hasPumpSource('KV',modelName,{material:'KVN'}));
    w.KeySuiteKVProduct.render();
    w.document.querySelector('[data-kv-series="KV 100"]').click();
    assert.equal(get('kvProductModelGrid').querySelectorAll('[data-kv-curve]:disabled').length,17);
    const payload=w.KeySuiteKVProduct.payloadFor(modelName);
    assert.equal(payload.catalogueOnly,true);
    assert.equal(payload.motor_hp,25);
    assert.equal(payload.speed_rpm,undefined);
    assert.equal(payload.pole,undefined);
    assert.equal(payload.keysuite_dimension_override.H,1375);
    w.KeySuiteKVProduct.routeSelection(payload,'quotation');
    w.KeySuiteKVProduct.routeSelection(payload,'assembly');
    assert.equal(capture.length,2);
    assert(capture[0].unitPrice>0);
    assert.match(capture[0].description,/25HP Motor/);
    assert(!/Pole|415V|50Hz/.test(capture[0].description));
    assert.equal(capture[1].assemblyLevel,'COMPLETE_PUMPSET');
    assert.equal(capture[1].pricingSource.product_id,'KV:KV 100-20');
    assert.equal(pricing.findKvPrice(modelName,{bareShaft:true}),null);
    console.log('PASS 19 verified model identities; legacy hydraulics; KV Product, price display and simulated reload, priced/unpriced variants, Quotation and Assembly transfer');
  }finally{dom.window.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});

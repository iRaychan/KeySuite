'use strict';
const {JSDOM}=require('jsdom'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const dom=new JSDOM(read('index.html'),{runScripts:'outside-only',url:'https://keysuite-fixture.invalid/',pretendToBeVisual:true});
const w=dom.window,load=f=>w.eval(read(f)),close=()=>dom.window.close(),customer={id:'fixture',company:'Fixture',pricingCategoryId:'fixture-cat'};
const cat={id:'fixture-cat',name:'Fixture category',productRules:{GWS:{currencies:[],margin:0,normal:.22,rare:.15,transport:100,useCommission:true,useFuelCharge:true},KV:{currencies:['USD'],margin:.168,normal:.038,rare:.038,transport:50,useCommission:true,useFinalDiscount:true,useSetDiscount:true}}};
const data=w.KEYSUITE_SECURE_DATA={categories:[cat],customers:[customer],customerPricingRows:[{customerId:'fixture',commission:.028,finalDiscount:.068,setDiscount:.068}],gwsProducts:[
 {id:'fixed-250',model:'PEB 24LX',pricesByCurrency:{MYR:{SKU:250}},rarityByCurrency:{MYR:{SKU:'fixed'}}},
 {id:'fixed-decimal',model:'Fixed decimal fixture',pricesByCurrency:{MYR:{SKU:253.75}},rarityByCurrency:{MYR:{SKU:'fixed'}}},
 {id:'nonfixed',model:'Nonfixed fixture',pricesByCurrency:{MYR:{SKU:250}},rarityByCurrency:{MYR:{SKU:'common'}}},
 {id:'missing',model:'Missing fixture',pricesByCurrency:{MYR:{SKU:null}},rarityByCurrency:{MYR:{SKU:'fixed'}}}
]};
w.KeySuiteApp={getPricingCustomer:()=>customer,getCustomers:()=>[customer],getPricingCustomerId:()=>customer.id};
w.KeySuiteV391={customerBrandMargin:()=>0};
w.alert=()=>{};
(async()=>{
 try{
  for(const f of ['product-family-registry-v50047.js','customer-selection.js','quotation-description.js','pricing.js','engine-catalogue.js','engine.js','assembly.js','manual-price-v50011.js']){if(f==='assembly.js')w.eval(read(f).replace(/\}\)\(\);\s*$/,'window.qaAssembly={tankDescription,rebuildDescription};})();'));else load(f);}
  const p=w.KeySuitePricing;p.syncPriceListSettings(data);
  assert.equal(p.findGwsPrice('fixed-250',null,{customer,category:cat}).calc.finalPrice,250);
  assert.equal(p.findGwsPrice('nonfixed',null,{customer,category:cat}),null);
  assert.equal(p.findGwsPrice('missing',null,{customer,category:cat}),null);
  w.KeySuiteV391.customerBrandMargin=()=>.3;
  const fixed=p.findGwsPrice('fixed-decimal',null,{customer,category:cat});
  assert.equal(fixed.calc.finalPrice,253.75);assert.equal(fixed.calc.brandMargin,0);assert.equal(fixed.calc.fuelCharge,0);
  const item={id:'fixed',model:'Fixed decimal fixture',qty:3,unitPrice:253.75,pricingSource:p.sourceSnapshot(fixed)};
  const rows=p.priceAssemblyRowsForDisplay([item],{customer,category:cat});
  assert.equal(rows.total,761.25);assert.equal(rows.fuelComparison.nonShared.final,761.25);
  assert.match(p.formula(cat,'GWS','fixed'),/exact selling price/);
  w.KeySuiteV391.customerBrandMargin=()=>0;
  const route= w.KeySuiteManualPrice.quote;let routed;
  w.KeySuiteManualPrice.quote=(line,reason)=>{routed={line,reason};};
  p.addGwsToQuotation('fixed-250',10);assert.equal(routed.line.unitPrice,250);assert.equal(routed.reason,'');
  w.KeySuiteManualPrice.quote=route;
  console.log('PASS Fixed MYR GWS 250 and decimal exact value without enabled currencies or brand add-on; missing/nonfixed unavailable; no rounding in BOM; Product Quote route has no manual-price reason');
  const calc=rarity=>p.calculatePrice({MYR:{KV:14476.8}},'KV',{...cat,productRules:{...cat.productRules,KV:{...cat.productRules.KV,currencies:['MYR']}}},'KV',{rarity,pricingMode:'assembly',customer,convertedSource:true});
  const common=calc('common'),rare=calc('rare');
  assert.equal(common.beforeFuel.toFixed(2),'20021.24');
  assert.equal(rare.beforeFuel.toFixed(2),'20809.92');
  assert.equal((rare.beforeFuel-common.beforeFuel).toFixed(2),'788.68');
  console.log('PASS screenshot arithmetic: Common (one 3.8% stage) = 20,021.24, Rare includes both = 20,809.92; difference 788.68; fixture only');
  const q=w.KeySuiteQuotationDescription;
  assert.equal(q.generated('c/w\t5.50HP 4P IE3 Motor **text**'),'c/w\t5.5HP 4Pole IE3 Motor text');
  assert.equal(q.connectionText('DN80 x DN65','round'),'DN80 x DN65');
  assert.equal(q.connectionText('DN40 (G1½) DN50 (G2½)','oval'),'G1½ x G2½ (Oval Flange)');
  assert.equal(p.chcSealDescription('Silicon V Silicon Carbide (SiC SiC)','Viton'),'Mechanical Seal (SiC v SiC / Viton)');
  console.log('PASS generated HP, asymmetric DN, asymmetric G, Oval Flange, nonstandard selected seals');
  const a=w.KeySuiteAssembly;
  const pump={section:'pump',qty:1,model:'ES 65-20',productFamily:'ES',pricingSource:{product_family:'ES'},description:'B.G.Reich End Suction Pump Model: ES 65-20\nSuction x Discharge: DN80 x DN65\nPump Material: CI / SS / SS / Mech Seal'};
  const motor={section:'motor',qty:1,model:'3BM30-4',description:'c/w\t30.00HP 4Pole IE3 Motor (415V / 3Ph / 50Hz) Model: 3BM30-4',motorData:{hp:30,pole:4}};
  const coupling={section:'coupling',qty:1,model:'FCL 250',couplingData:{model:'FCL 250'}};
  const baseplate={section:'baseplate',qty:1,model:'Baseplate',baseplateData:{family:'ES',sourcePumpModel:'ES 100-32G',referenceMotor:{hp:30,pole:4}}};
  const format=items=>a.formatPumpsetDescription({assembly_type:'pumpset',items,intended_motor:{hp:30,pole:4}});
  const specimens=[
    [[baseplate], 'c/w\tBaseplate for 30HP 4Pole Motor\n\t\tMotor & Flexible Coupling supply by customer'],
    [[coupling], 'c/w\tFlexible Coupling for 30HP 4Pole Motor\n\t\tMotor supply by customer'],
    [[coupling,baseplate], 'c/w\tFlexible Coupling & Baseplate for 30HP 4Pole Motor\n\t\tMotor supply by customer'],
    [[motor], 'c/w\t30HP 4Pole IE3 Motor (415V / 3Ph / 50Hz)'],
    [[motor,coupling], 'c/w\t30HP 4Pole IE3 Motor (415V / 3Ph / 50Hz)\n\t\tFlexible Coupling'],
    [[motor,baseplate], 'c/w\t30HP 4Pole IE3 Motor (415V / 3Ph / 50Hz)\n\t\tBaseplate\n\t\tFlexible Coupling supply by customer']
  ];
  for(const [extra,expect] of specimens){
   const d=format([pump,...extra]);
   assert(d.startsWith('B.G.Reich End Suction Pump Model: ES 65-20\nSuction & Discharge: DN80 x DN65\nPump Material: CI / SS / SS / Mech Seal'),d);
   assert(d.endsWith(expect),d);
   assert(!d.includes('FCL 250')&&!d.includes('3BM30-4'));
  }
  const engine={section:'motor',qty:1,model:'BWC 4T120E',engineData:{hp:120,rpm:3000,cooling:'Water Cooled',batteryVoltage:24}};
  assert.equal(format([engine,coupling,baseplate]),'120HP 3000rpm Water Cooled Engine\nc/w\tFlexible Coupling & Baseplate for ES 100-32G Pump\n\t\t24V Batteries & Cable\n\t\tPump supply by customer');
  console.log('PASS all six approved partial descriptions and engine-only customer pump example');
  const tank=(approved,qty)=>({section:'tank',qty,model:'GWS Fixture 100L',description:'Raw tank model',tankData:{sizeLitres:100,pressureBar:16,jkkpApproved:approved},pricingSource:{product_family:'GWS',product_id:'none'}});
  assert.equal(w.qaAssembly.tankDescription(tank(false,1)),'c/w\t100 litres (16 bar) non-jkkp approved tank @ 1 unit');
  assert.equal(w.qaAssembly.tankDescription(tank(true,2)),'c/w\t100 litres (16 bar) JKKP approved tank @ 2 units');
  assert.equal(w.qaAssembly.tankDescription(tank(undefined,1)),'c/w\t100 litres (16 bar) tank @ 1 unit');
  const system={assembly_type:'system',items:[{section:'pumpset',qty:1,description:format([pump,motor]),pricingSource:{product_family:'ASSEMBLY'}},tank(false,1)],display_capacity:true,capacity_value:'30',capacity_unit:'m³/hr',head_value:'30',head_unit:'Mtr'};
  const systemDescription=w.qaAssembly.rebuildDescription(system);
  assert.match(systemDescription,/Capacity: 30 m³\/hr @ 30 Mtr/);assert.match(systemDescription,/30HP 4Pole IE3 Motor \(415V \/ 3Ph \/ 50Hz\)/);assert.match(systemDescription,/100 litres \(16 bar\) non-jkkp approved tank @ 1 unit/);
  console.log('PASS System generated motor and tank descriptions; approved/non-approved/unknown tank status, quantity and capacity');
  let calls=[],alerts=[];w.alert=x=>alerts.push(x);
  w.KeySuiteV40001CustomerBrandSettings={checkPriceAccess:async(brand,group)=>{calls.push({brand,group});return group!=='ES';}};
  w.KeySuiteEngine.catalogueBrandId=()=> 'BGR';
  const leafs=[{model:'engine',qty:1,pricingSource:{product_family:'ENGINE',v391_brand_id:'BGR',v391_product_family:'ES'}},{model:'baseplate',qty:1,pricingSource:{product_family:'BASEPLATE',v391_product_family:'ES',configuration:{sourcePumpModel:'ES 100-32G'}}},{model:'coupling',qty:1,pricingSource:{product_family:'COUPLING',v391_product_family:'ES'}}];
  assert(await w.KeySuiteManualPrice.check({pricingSource:{assembly_items:leafs}},customer.id));
  assert.deepEqual(calls.map(c=>c.group),['ENGINE','BASEPLATE','COUPLING']);
  assert(!(await w.KeySuiteManualPrice.check({model:'Denied pump',pricingSource:{product_family:'ES',v391_brand_id:'BGR'}},customer.id)));
  assert.match(alerts[0],/Denied pump.*ES/);
  console.log('PASS partial configuration checks supplied Engine/Baseplate/Coupling only; denied actual pump identifies component');
 } finally {close();}
})().catch(e=>{console.error(e);process.exitCode=1});

'use strict';
const {JSDOM}=require('jsdom');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const dom=new JSDOM(read('index.html'),{runScripts:'outside-only',url:'https://keysuite-fixture.invalid'});
const w=dom.window;
const load=file=>w.eval(read(file));
const data=w.KEYSUITE_SECURE_DATA={};
const customer={id:'local',company:'Fixture',pricingCategoryId:'rule'};
const rule={id:'rule',productRules:{MANIFOLD:{currencies:['MYR'],margin:.2,normal:.1,rare:.2,transport:30},GWS:{currencies:['MYR'],margin:.2}}};
const price=(code,value)=>({code,priceMyr:value});
const row=(section,model,variants,rarity='common')=>({id:section+model,section,model,variants,rarity});
const rows=[
 row('branch','DN50',[price('GI_FLANGE_16',100)]),
 row('branch','DN65',[price('GI_FLANGE_16',100)]),
 row('header','GI DN100',[{pumpQty:2,priceMyr:100}]),
 row('tank_fitting','24L',[price('FITTING',100)])
];
const tanks=[{id:'t24',model:'Fixture 24',sizeLitres:24,pressureBar:10,jkkpApproved:false,pricesByCurrency:{MYR:{SKU:100}}},
 {id:'t35',model:'Fixture 35',sizeLitres:35,pressureBar:16,jkkpApproved:true,pricesByCurrency:{MYR:{SKU:250}}}];
Object.assign(data,{gwsProducts:tanks,manifoldProducts:rows,categories:[rule]});
w.KeySuiteApp={getPricingCustomer:()=>customer,getCustomers:()=>[customer],getPricingCustomerId:()=>customer.id};
try{
 for(const file of ['product-family-registry-v50047.js','customer-selection.js','pricing.js','manifold.js','supabase/functions/shared-kv/kv-data.js','kv-tank-recommendations-v50113.js','kv-product-v50017.js'])load(file);
 w.KeySuitePricing.syncPriceListSettings(data);
 w.KeySuiteManifold.init(data,{role:'owner'});
 const config={material:'GI',connection:'FLANGE_16',suctionDn:'DN50',dischargeDn:'DN65',headerDn:'DN100',pumpQty:2,tankSize:'24L',rarity:'many'};
 const find=()=>w.KeySuiteManifold.findConfiguredPrice(config,{customer,category:rule});
 assert.equal(find().calc.rarity,'common');
 assert.equal(find().calc.finalPrice,590);
 rows[0].rarity='many';rows[2].rarity='rare';rows[3].rarity='fixed';
 const result=find();
 assert.equal(result.calc.rarity,'mixed');
 assert.equal(result.calc.finalPrice,570);
 const item=w.KeySuiteManifold.buildConfiguredItem(config,{customer,category:rule,pricingMode:'quotation'});
 assert.equal(item.unitPrice,570);
 assert.equal(w.KeySuitePricing.repriceSource(item.pricingSource,'quotation',{customer,category:rule}).calc.finalPrice,570);
 assert(!w.document.getElementById('manifoldRarity'));
 w.eval(read('assembly.js').replace(/\}\)\(\);\s*$/,'window.fixtureAssembly={syncAutomaticTank,rebuildDescription,blank,normalize,pumpShutoffHead};})();'));
 const assembly=w.fixtureAssembly;
 const draft=assembly.blank();
 const pump={id:'pump',section:'pumpset',model:'KVN 20-30',productFamily:'KV',qty:2,pumpData:{base_model:'KV 20-30',series:'KV 20',motor_kw:5.5},description:'Pump fixture'};
 draft.items.push(pump);
 assert(assembly.pumpShutoffHead(pump)>0);
 assembly.syncAutomaticTank(draft);assembly.syncAutomaticTank(draft);
 let tank=draft.items.find(i=>i.section==='tank');
 assert.equal(draft.items.filter(i=>i.section==='tank').length,1);
 assert.equal(tank.tankData.sizeLitres,24);
 assert.equal(tank.qty,1);
 assert(tank.unitPrice>0);
 assert.match(assembly.rebuildDescription(draft),/24 litres \(10 bar\) non-jkkp approved tank @ 1 unit/);
 tank.tankData.manualOverride=true;tank.tankData.sizeLitres=35;
 const reopened=assembly.normalize(JSON.parse(JSON.stringify(draft)));
 assembly.syncAutomaticTank(reopened);
 assert.match(assembly.rebuildDescription(reopened),/35 litres \(16 bar\) JKKP approved tank @ 1 unit/);
 assert(!assembly.rebuildDescription(reopened).includes('Model:'));
 reopened.auto_suppressed.tank=true;assembly.syncAutomaticTank(reopened);assembly.syncAutomaticTank(reopened);
 assert.equal(reopened.items.filter(i=>i.section==='tank').length,0);
 const catalogue=assembly.blank();catalogue.items.push({...pump,model:'KVN 100-50-1',pumpData:{base_model:'KV 100-50-1',series:'KV 100',motor_kw:37}});
 assembly.syncAutomaticTank(catalogue);
 assert.match(catalogue.tank_recommendation_notice,/100 L.*shut-off/);
 assert.equal(catalogue.items.length,1);
 const kv=w.KeySuiteKVData;
 assert.equal(kv.models.length,297);assert.equal(kv.catalogue_only_models.length,19);
 assert.equal(new Set([...kv.models,...kv.catalogue_only_models].map(row=>row.model)).size,316);
 w.KeySuiteKVProduct.render();
 w.document.querySelector('[data-kv-series="KV 100"]').click();
 assert.equal(w.document.querySelectorAll('#kvProductSeriesList button.active').length,1);
 assert.equal(w.document.querySelectorAll('#kvProductModelGrid button[data-kv-curve]:disabled').length,17);
 w.document.querySelector('[data-kv-series="KV 20"]').click();
 assert.equal(w.document.querySelectorAll('#kvProductModelGrid button[data-kv-curve]:disabled').length,2);
 assert.equal(w.document.querySelectorAll('#kvProductModelGrid button[data-kv-curve]:enabled').length,16);
 const text=w.KeySuitePricing.kvDescription('KV 100-50-1',{}, {catalogueOnly:true,motor_hp:50,connection:'DN100',suction_dn:'DN125'});
 assert.match(text,/50HP Motor/);
 assert.match(text,/DN125 x DN100/);
 assert.doesNotMatch(text,/2Pole|415V/);
 console.log('PASS Manifold Common and mixed Many/Common/Rare/Fixed cost parity, KV tank recommendation, manual persistence and suppression, description and all nineteen catalogue safeguards');
}finally{dom.window.close()}

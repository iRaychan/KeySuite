'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const dom=new JSDOM(read('index.html'),{runScripts:'outside-only',url:'https://keysuite-fixture.invalid/'});
const w=dom.window;
const ds='CI / CI / SS / DS', normal='CI / CI / SS / MS';
const category={id:'fixture',productRules:{ES:{currencies:['MYR'],margin:.10,transport:0,normal:0,rare:0}}};
const customer={id:'customer',company:'Fixture',pricingCategoryId:'fixture'};
const product={id:'fixture-pump',model:'ES 100-26H',rarity:'many',variants:[
  {material:ds,priceUsd:283,priceRmb:1250,priceMyr:1350,rarity:'many'},
  {material:normal,priceUsd:9,priceRmb:10,priceMyr:11,rarity:'many'},
]};
const quote=[],assembly=[],manual=[];
w.KEYSUITE_SECURE_DATA={categories:[category],esProducts:[product],customerPricingRows:[]};
w.KeySuiteApp={
  getPricingCustomer:()=>customer,getPricingCustomerId:()=>customer.id,getCustomers:()=>[customer],
  ensureQuotationPricingContext:()=>true,canEditQuotation:()=>true,
  addExternalQuoteItem:item=>{quote.push(item);return {};},
};
w.KeySuiteAssembly={addItem:item=>assembly.push(item)};
w.KeySuiteManualPrice={offer:(...args)=>manual.push(args)};
w.showPage=()=>{};
w.alert=()=>{};
const plain=value=>JSON.parse(JSON.stringify(value));
try{
  for(const name of ['es-configuration-order.js','product-family-registry-v50047.js',
    'selector-es/es-data.js','component-prices-v50011.js','customer-selection.js','quotation-description.js','pricing.js'])w.eval(read(name));
  const pricing=w.KeySuitePricing;
  pricing.syncPriceListSettings(w.KEYSUITE_SECURE_DATA);
  const staleOptions={sealType:'Mechanical Seal',seal:'Tungsten',elastomer:'EPDM',customer,category};
  for(const pricingMode of ['assembly','quotation']){
    const found=pricing.findEsPrice(product.id,ds,{...staleOptions,pricingMode});
    assert.equal(found.calc.finalPrice,1500);
    assert.deepEqual(plain(found.calc.componentDetails),[]);
    assert.deepEqual(plain(found.sourceExtra),{seal_type:'Dynamic Seal',seal_material:null,elastomer:null});
  }
  for(const route of ['assembly','quotation'])pricing.addEs(product.id,route,ds,staleOptions);
  assert.equal(quote.length,1,JSON.stringify(manual));
  assert.equal(assembly.length,1,JSON.stringify(manual));
  assert.equal(manual.length,0);
  for(const line of [quote[0],assembly[0]]){
    assert.equal(line.unitPrice,1500);
    assert.equal(line.pricingSource.variant,ds);
    assert.equal(line.pricingSource.seal_type,'Dynamic Seal');
    assert.equal(line.pricingSource.seal_material,null);
    assert.equal(line.pricingSource.elastomer,null);
    assert.match(line.description,/Cast Iron \/ Cast Iron \/ SS420 \/ Dynamic Seal/);
    assert.doesNotMatch(line.description,/Tungsten|EPDM|Mech Seal Material/);
  }
  product.variants[0].priceMyr=null;
  pricing.syncPriceListSettings(w.KEYSUITE_SECURE_DATA);
  assert.equal(pricing.findEsPrice(product.id,ds,staleOptions),null);
  assert.equal(pricing.findEsPrice(product.id,normal,{customer,category}).calc.baseMyr,11);
  assert.equal(w.KeySuiteComponents.shaftSize('ES','ES 100-32H'),'32');
  assert.equal(w.KeySuiteComponents.shaftSize('ES','ES 100-32G'),'42');
  console.log('PASS exact DS price in Product Assembly and Quote, no seal or elastomer add-ons, blank DS without standard-price fallback');
}finally{dom.window.close();}

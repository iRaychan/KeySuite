'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const customer={id:'Synthetic Customer',pricingCategoryId:'Synthetic Category'};
const ctx=vm.createContext({console,CustomEvent:function(){},setTimeout,document:{readyState:'loading',getElementById:()=>null,
  querySelectorAll:()=>[],addEventListener(){}},window:{addEventListener(){},dispatchEvent(){},
  KeySuiteApp:{getPricingCustomer:()=>customer,getCustomers:()=>[customer]}}});
const load=file=>vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
for(const file of ['pump-catalogue-v50226.js','product-family-registry-v50047.js','component-prices-v50011.js','pricing.js'])load(file);
const rule={margin:.2,normal:0,rare:0,transport:0,currencies:['MYR','USD','RMB'],useFuelCharge:false};
const category={id:customer.pricingCategoryId,productRules:{CR:rule,CHCA:rule,MOVITEK:rule,MOTOR:rule}};
const products=[{id:'motor-ie3',model:'IE3 test motor',kw:2.2,hp:3,pole:2,efficiencyClass:'IE3',priceMyr:120}];
const api=ctx.window.KeySuitePricing;
ctx.window.KeySuiteHorizontalPumps={
  CHCA:{rates:()=>({MYR:1,USD:5,RMB:0.6})},
  MOVITEK:{rates:()=>({MYR:1,USD:4,RMB:0.5})}
};
const product={id:'test-vertical-10-5',motor_kw:2.2,motor_hp:3};
api.init({categories:[category],motorProducts:products},{role:'owner'});
for(const mode of ['quotation','assembly']){
  for(const family of ['CR','CHCA','MOVITEK']){
    for(const motorPrice of [120,720]){
      products[0].priceMyr=motorPrice;
      const book={MYR:{Standard:1000},USD:{Standard:204},RMB:{Standard:1000}};
      const opts={customer,category,pricingMode:mode,seal:'Sic / Sic',elastomer:'NBR'};
      const raw=api.calculatePrice(book,'Standard',category,family,opts);
      assert(raw);
      if(family==='CHCA')assert.equal(raw.baseMyr,1020);
      if(family==='MOVITEK')assert.equal(raw.baseMyr,1000);
      const complete=api.priceVerticalPackage(raw,product,family,'Synthetic 10-5',300,opts).calc;
      const bare=api.priceVerticalPackage(raw,product,family,'Synthetic 10-5',300,{...opts,bareShaft:true}).calc;
      assert.equal(complete.sealAddon,300);
      assert.equal(bare.sealAddon,300);
      assert.equal(bare.motorReplacement.includedMotorDeduction,motorPrice*0.8);
      assert.equal(bare.finalPrice,Math.ceil(Math.max(complete.finalPrice-motorPrice*0.8,raw.baseMyr)/10)*10);
      assert.match(bare.sealDescription,/SiC v SiC \/ NBR/);
    }
  }
}
api.syncPriceListSettings({motorProducts:[]});
const options={customer,category,bareShaft:true};
const missing=api.priceVerticalPackage(api.calculatePrice({MYR:{Standard:1000}},'Standard',category,'CHCA',options),
  product,'CHCA','Synthetic 10-5',0,options).calc;
assert.match(missing.motorPricingError,/Included motor price is missing/);
console.log('PASS CR, CHCA and Movitek complete/bare costing, currency independence, motor deduction, cost floor, rounding, seal add-on and missing motor protection.');

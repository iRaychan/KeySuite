// V5.01.18 targeted fuel calculation fixture; legacy UI handoff covered separately.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..');
const load=file=>fs.readFileSync(path.join(root,file),'utf8');

(async()=>{
 const dom=new JSDOM(load('index.html'),{url:'https://keysuite.test',runScripts:'outside-only'});
 const w=dom.window,d=w.document;
 try{
  const customer={id:'captured',company:'Fixture',distanceKm:100,pricingCategoryId:'special'};
  const captures=[
   ['pump','ES','ES 40-16',24801.27,149.31,5.5,'USD'],
   ['baseplate','BASEPLATE','ES Baseplate Frame 75',778.87,560.5,1,'MYR'],
   ['motor','MOTOR','ES 3BM7.5-2',931.99,750,.8338,'RMB'],
   ['coupling','COUPLING','F60',281.33,215.34,.818,'RMB']
  ];
  const category={id:'special',productRules:Object.fromEntries(captures.map(([,family,,,,,currency])=>
   [family,{currencies:[currency],useFuelCharge:true,useSetDiscount:true}]))};
  const data={categories:[category],fuel_efficiency:1,fuel_price:.4873,fuel_base_price:0,return_journey:false,customerPricingRows:[{customerId:customer.id,setDiscount:.08}]};
  const quoteRows=[],alerts=[];
  w.KEYSUITE_SECURE_DATA=data;
  w.KeySuiteApp={getCustomers:()=>[customer],getPricingCustomerId:()=>customer.id,getPricingCustomer:()=>customer,showPage:()=>{},
   selectCustomerForQuotation:async()=>true,addExternalQuoteItem:item=>(quoteRows.push(item),item)};
  w.KeySuitePermissions={can:()=>true};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
  w.alert=message=>alerts.push(message);
  for(const file of ['customer-selection.js','quotation-description.js','product-family-registry-v50047.js','component-prices-v50011.js','pricing.js','commercial-identity.js'])w.eval(load(file));
  w.KeySuitePricing.init(data,{role:'owner'});
  const items=captures.map(([section,family,model,before,raw,ratio,currency])=>({
   id:section,section,model,qty:1,description:section==='pump'?'End Suction Pump Model: ES 40-16':'',
   unitPrice:Math.ceil((before+48.73)/10)*10,
   pricingSource:{product_family:family,product_id:section,source_currency:currency,source_price:raw,currency_multiplier:ratio,
    base_myr:raw*ratio,fuel_charge:48.73,unrounded_price:before+48.73,calculated_price:Math.ceil((before+48.73)/10)*10}
  }));
  const price=rows=>w.KeySuitePricing.priceAssemblyRowsForDisplay(rows,{customer,category});
  const full=price(items);
  assert.equal(full.total,26870);
  assert.equal(full.fuelComparison.nonShared.final,27010);
  for(const [key,shared,nonShared] of [['before',26793.46,26793.46],['after',26842.19,26988.38],['rounding',27.81,21.62],['fuel',48.73,194.92]]){
   assert.equal(full.fuelComparison.shared[key].toFixed(2),shared.toFixed(2));
   assert.equal(full.fuelComparison.nonShared[key].toFixed(2),nonShared.toFixed(2));
  }
  assert.equal(full.fuelComparison.sharedPerLine.toFixed(4),'12.1825');
  const qty=price([{...items[0],qty:3},...items.slice(1),{...items[0],id:'zero',qty:0}]).fuelComparison;
  assert.equal(qty.eligibleCount,4);
  assert.equal((qty.details[0].fuelSharePerUnit*3).toFixed(4),'12.1825');
  assert.equal(qty.nonShared.fuel.toFixed(2),'292.38');
  category.productRules.MOTOR.useFuelCharge=false;
  const mixed=price(items).fuelComparison;
  assert.equal(mixed.eligibleCount,3);
  assert.equal(mixed.details.find(row=>row.id==='motor').fuelShare,0);
  for(const rule of Object.values(category.productRules))rule.useFuelCharge=false;
  const noFuel=price(items).fuelComparison;
  assert.equal(noFuel.configured,0);
  assert.equal(noFuel.shared.final,noFuel.nonShared.final);
  for(const rule of Object.values(category.productRules))rule.useFuelCharge=true;
  assert.equal(price( items.map(item=>({...item,qty:0})) ).total,0);
  const individual=w.KeySuitePricing.repriceAssemblyLeaf(items[0],'quotation',{customer,category}).calc;
  assert.equal(individual.includeSetDiscount,true);
  assert.equal(individual.fuelCharge.toFixed(2),'48.73');
  console.log('PASS direct and non-shared fuel calculations: RM26,870 / RM27,010; multiple quantities, mixed fuel eligibility and individual discount');
 }finally{dom.window.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

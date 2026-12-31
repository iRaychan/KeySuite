'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const extract=(file,start,end)=>{
  const source=read(file),a=source.indexOf(start),b=source.indexOf(end,a+start.length);
  assert(a>=0&&b>a,file);
  return source.slice(a,b);
};
for(const family of ['ES','ISO','SO','HSC']){
  const options={seal:'Silicon Carbide',elastomer:'EPDM'};
  const context=vm.createContext({
    window:{},
    isSO:family==='SO',
    commercialModel:model=>family+' '+model,
    isEsDsConfiguration:material=>String(material).includes('DS'),
    esConnectionSizes:()=>({suction:65,discharge:50}),
    dn:value=>String(value||'').split(' ')[0],
    product:{model:family+' 50-20',dimensions:{suction:'DN65 PN16',discharge:'DN50 PN16'}},
    options,
    material:'CI / SS / SS / MS',
    sourceObject:item=>item.pricingSource,
    normalizeDescriptionIndentation:value=>value
  });
  vm.runInContext(read('pump-seal-description-v50229.js'),context);
  const code=family==='ES'
    ?extract('pricing.js','  function esMaterialDescription(','  function defaultPricingBrandForEs(')+'\nesDescription(product,material,options)'
    :family==='HSC'
      ?extract('hsc.js','  function description(','  function makePump(')+'\ndescription(product,material,true,null,{keysuite_seal:options.seal,keysuite_elastomer:options.elastomer})'
      :extract('iso-v50011.js',' function description(',' function assemblyMode(')+'\ndescription(product,material,options)';
  const render=(selection,configuration='CI / SS / SS / MS')=>{
    context.options=selection;
    context.material=configuration;
    return vm.runInContext(code,context);
  };
  assert.match(render({seal:'Carbon Ceramic',elastomer:'Viton'}),/Pump Material: CI \/ SS \/ SS \/ Mechanical Seal\n/);
  assert.match(render(options),/Pump Material: CI \/ SS \/ SS \/ Mechanical Seal \(SiC v SiC \/ EPDM\)\n/);
  for(const selection of [options,{seal:'Tungsten',elastomer:'NBR'}]){
    assert.doesNotMatch(render(selection),/^Mech Seal Material:|^Elastomer:/m);
    const gland=render(selection,'CI / SS / SS / GP');
    assert.match(gland,/Gland Packing/);
    assert.doesNotMatch(gland,/SiC v SiC|TC v TC/);
  }
  assert.match(render({seal:'Tungsten'}),/Mechanical Seal \(TC v TC\)/);
  context.item={description:'Pump Material: CI / SS / SS / Mech Seal\nMech Seal Material: Silicon Carbide\nElastomer: EPDM',
    pricingSource:{seal_material:'Silicon Carbide',elastomer:'EPDM'}};
  const originalSource=JSON.stringify(context.item.pricingSource);
  const assembled=vm.runInContext(extract('assembly.js','function sanitizeEsPumpDescription(','function pumpOptions(')+'\nsanitizeEsPumpDescription(item)',context);
  assert.equal(assembled,'Pump Material: CI / SS / SS / Mechanical Seal (SiC v SiC / EPDM)');
  assert.equal(JSON.stringify(context.item.pricingSource),originalSource);
  console.log('PASS '+family+' product/assembly description generators with default, EPDM, NBR, missing elastomer and gland packing');
}

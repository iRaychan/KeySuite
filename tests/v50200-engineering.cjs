'use strict';
const assert=require('node:assert/strict');
const core=require('../selector-es/es-core');
const isoCore=require('../selector-iso/es-core');
const es=require('../selector-es/es-data');
const iso=require('../selector-iso/iso-data');
const envelope=require('../velocity-envelope');
global.window={};
require('../hsc-data');
const hsc=window.KeySuiteHscData;
const near=(actual,expected,tolerance=1e-8)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} != ${expected}`);
const find=(model,rpm)=>es.pumps.find(pump=>pump.model===model&&pump.rpm===rpm);

assert.equal(es.pumps.filter(pump=>pump.pole===2).length,39);
assert.equal(es.pumps.filter(pump=>pump.pole===4).length,43);
assert.equal(new Set(es.pumps.map(pump=>pump.model)).size,57);
assert.equal(new Set(es.pumps.map(pump=>pump.id)).size,82);
for(const rpm of [1450,2900]){
  const {id:baseId,model:baseName,...base}=find('65-16',rpm);
  const {id:variantId,model:variantName,...variant}=find('65-16H',rpm);
  assert.notEqual(baseId,variantId);
  assert.notEqual(baseName,variantName);
  assert.deepEqual(variant,base);
}
for(const variant of ['100-32','100-32H','100-32G']){
  assert.deepEqual(find(variant,2900).npsh_m,[2.3,2.4,2.5,2.6,2.6,2.6,2.6,2.7,2.8,3,3.2,3.5,4,5.5,5.5,5.5,5.5,5.5,5.5,5.5]);
}
assert.equal(find('125-32',1450).head_m[1],35.9);
assert.equal(es.version,'2.2.0');
assert.deepEqual(require('../supabase/functions/telegram-webhook/es-data'),es);
const revised=find('32-13',2900);
near(revised.efficiency.D[10],57.794871794871796);
const measured=core.performance(revised,revised.impellers[3],2,1);
assert.ok(measured.efficiencyPct>0&&measured.shaftKw>0);
assert.ok(core.sizeMotor(revised,revised.impellers[3],1,measured).motorKw>=measured.shaftKw);
assert.equal(find('32-16',2900).dimensions.max_torque_nm,103);
assert.equal(find('100-32G',2900).dimensions.a_plus_f,666);
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
for(const folder of ['','supabase/functions/telegram-webhook/']){
  const file=name=>path.resolve(__dirname,'..',folder+name);
  const context=vm.createContext({console});
  for(const name of ['v40205-motor-baseplate-data.js','v40205-motor-baseplate.js']){
    vm.runInContext(fs.readFileSync(file(name),'utf8'),context);
  }
  const api=context.KeySuiteMotorBaseplateV40205;
  const dim=api.lookupEsPump('ES 100-32G');
  assert.deepEqual([dim.A,dim.F,dim.AF,dim.shaft,dim.maxTorqueNm],[140,526,666,42,713]);
  assert.equal(dim.source,es.sourceWorkbook);
  assert.equal(api.lookupEsPump('ES 100-32H').shaft,32);
}
for(const pump of es.pumps.filter(p=>p.model.endsWith('H'))){
  const standard=es.pumps.find(p=>p.model===pump.model.slice(0,-1));
  assert.deepEqual(pump.dimensions,standard.dimensions);
}
assert.equal(find('100-26G',2900).dimensions.shaft_mm,42);
assert.notEqual(find('100-26H',2900).dimensions.shaft_mm,42);
for(const rpm of [2900,1450]){
  const pump=find('32-13',rpm), diameter=core.dmax(pump)*.92, ratio=.95, source=core.performance(pump,core.dmax(pump),2,1);
  const actualFlowLps=2*.92**pump.flowMultiplier*ratio;
  const result=core.performance(pump,diameter,actualFlowLps,ratio);
  near(result.flowM3h,actualFlowLps*3.6);
  near(result.referenceFlowLps,2);
  near(result.headM,source.headM*.92**pump.multiplier*ratio**2);
  near(result.shaftKw,9.80665*actualFlowLps/1000*result.headM/(result.efficiencyPct/100));
  assert.ok(core.sizeMotor(pump,diameter,ratio,result).motorKw>=result.shaftKw);
}

const references=[300,290,280,270,260,250];
const raw=d=>new Map([[300,130],[290,115],[280,105],[275,97.5],[270,90],[260,80],[250,70]]).get(d);
for(const [d,q] of [[300,100],[290,96.6666666667],[280,93.3333333333],[275,91.6666666667],[270,90],[260,80],[250,70]]){
  near(envelope.maximum(d,references,raw,100),q);
}
near(envelope.maximum(290,references,raw,150),115);
near(envelope.maximum(290,references,raw,60),60);
assert.equal(envelope.split({min:0,max:130,allowedMax:100}).length,2);
assert.equal(envelope.split({min:0,max:130,allowedMax:100})[1].dash,'2 4');

const cases=[[core,find('65-13',2900)],[isoCore,iso.pumps[0]],[core,hsc.pumps[0]]];
for(const [selector,pump] of cases){
  const diameter=selector.dmax(pump),speed=.96;
  envelope.setEnabled(false);
  const original=selector.allowableFlow(pump,diameter,speed);
  const reference=selector.performance(pump,diameter,original*.8,speed);
  envelope.setEnabled(true);
  const maximum=selector.allowableFlow(pump,diameter,speed);
  const dn=Number(pump.dimensions.discharge.match(/DN(\d+)/)[1]);
  near(maximum,Math.min(original,envelope.flowLimitM3h(dn)/3.6));
  assert.deepEqual(selector.performance(pump,diameter,original*.8,speed),reference);
}
const serverCore=require('../supabase/functions/telegram-webhook/es-core');
const serverPump=find('100-32G',2900);
for(const frequency of [.9,1,1.1]){
  const diameter=serverPump.impellers[2];
  near(serverCore.allowableFlow(serverPump,diameter,frequency),core.allowableFlow(serverPump,diameter,frequency));
  assert.deepEqual(serverCore.performance(serverPump,diameter,20,frequency),core.performance(serverPump,diameter,20,frequency));
}
const actualIso=iso.pumps[0];
const q=isoCore.allowableFlow(actualIso,isoCore.dmax(actualIso),1)*1.02;
const duty=[{totalFlowLps:q,headM:10,pumps:1}];
for(const mode of ['trim','flex','vfd'])assert.equal(isoCore.buildMultiResult(actualIso,mode,duty,{}),null);
assert.equal(isoCore.buildMultiResult(actualIso,'trim',[{...duty[0],totalFlowLps:q*2,pumps:2}],{}),null);
envelope.setEnabled(false);
assert.ok(isoCore.buildMultiResult(actualIso,'trim',duty,{}));
assert.equal(hsc.pumps[0].flow_lps.at(-1)*3.6,1100);
const variants=core.selectPumpsMulti(es,{dutyPoints:[{totalFlowLps:15,headM:25}],rpm:2900}).find(r=>r.pump.model==='100-26G');
assert.deepEqual(variants.eligibleVariants.map(r=>r.pump.model),['100-26G','100-26H','100-26']);
assert.ok(core.selectPumpsMulti(es,{dutyPoints:[{totalFlowLps:4,headM:10}],rpm:1450}).length>0);
assert.ok(envelope.maximumForPump({...actualIso,id:'other-series'},200,()=>900)===900);
console.log('PASS hydraulic identity, corrections, independent exponents and flow conversion, efficiency-to-power and motor rules, variant ranking, all series envelopes, modes, parallel duty rejection, disabling and curve preservation');

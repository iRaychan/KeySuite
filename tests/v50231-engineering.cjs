'use strict';
const assert=require('node:assert/strict');
require('../supabase/functions/shared-cr/cr-selector-core.js');
require('../quick-curve-window.js');
require('../vertical-pump-data-v50231.js');
require('../vertical-pump-performance-v50231.js');

const engine=globalThis.KeySuiteVerticalPerformance;
const close=(actual,expected)=>assert(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);
let count=0,full=0,reduced=0,underpowered=0;
for(const [family,db] of Object.entries(engine.data)){
  for(const model of db.models){
    const curve=db.curves[model.series],q=curve.flow;
    const weighted=(a,b,c)=>a*model.fullImpellers+b*model.smallImpellers+c*model.smallestImpellers;
    const metrics=index=>({
      head:weighted(curve.head_per_stage[index],curve.head_per_stage_2?.[index]??0,curve.head_per_stage_3?.[index]??0),
      eff:weighted(curve.efficiency[index],curve.efficiency_2?.[index]??0,curve.efficiency_3?.[index]??0)/model.stages,
      npsh:curve.npshr[index]
    });
    const unique=[];
    for(let i=7;i<20;i++){
      if(!unique.length||q[i]!==q[unique.at(-1)])unique.push(i);
      else assert.deepEqual(metrics(i),metrics(unique.at(-1)),`conflicting duplicate point for ${model.model}`);
    }
    const first=unique[0],mid=unique[Math.floor((unique.length-1)/2)],next=unique[unique.indexOf(mid)+1],last=unique.at(-1);
    for(const [a,b,weight] of [[first,first,0],[mid,next,0.37],[last,last,0]]){
      const target=q[a]+weight*(q[b]-q[a]),low=metrics(a),high=metrics(b);
      const h=low.head+weight*(high.head-low.head),eff=low.eff+weight*(high.eff-low.eff),npsh=low.npsh+weight*(high.npsh-low.npsh);
      // Hydraulic power in watts at standard water density. Convert to kW and
      // divide by efficiency to independently check the shaft power.
      const kw=(1000*9.81*(target/3600)*h)/(1000*(eff/100));
      const output=engine.evaluateModel(db,model,target,h);
      assert(output,`${model.model} at ${target}`);
      close(output.predHead,h);close(output.eff,eff);close(output.npsh,npsh);close(output.shaft,kw);
      close(engine.fitValue(output.powerFit,target),kw);
      close(engine.fitValue(output.effFit,target),eff);
      if(model.motor_kw<kw)underpowered++;
      count++;
    }
    assert.equal(engine.evaluateModel(db,model,q[first]-0.01,1),null);
    assert.equal(engine.evaluateModel(db,model,q[last]+0.01,1),null);
    if(model.smallImpellers||model.smallestImpellers)reduced++;else full++;
    assert.equal(model.model.split(' ')[0],engine.familyName[family]);
  }
  const first=db.models[0],curve=db.curves[first.series],q=curve.flow[7];
  const invalid={...db,curves:{[first.series]:{...curve,npshr:curve.npshr.map((val,i)=>i===8?null:val)}}};
  assert.equal(engine.evaluateModel(invalid,first,q,1),null);
  for(const nominal of Object.values(db.curves)){
    const flow=(nominal.flow[7]+nominal.flow[19])/2;
    const duty=engine.dashboard(family,flow,5);
    if(!duty)continue;
    for(const row of [duty,...duty.alternatives]){
      const model=db.models.find(m=>m.model===row.model);
      const calc=engine.evaluateModel(db,model,flow,5);
      assert(calc.shaft<=row.motor_kw+1e-9);
      close(row.available_head_m,calc.predHead);
      close(row.efficiency,calc.eff);
      assert(row.head_shortfall_pct<=5+1e-8);
    }
  }
}
assert.equal(full+reduced,436);
assert.equal(engine.dimensions('MOVITEK',engine.data.MOVITEK.models[0],'Standard construction').pumpL,245);
assert.equal(engine.dimensions('CHCA',engine.data.CHCA.models[0],'Standard construction').pumpL,250);
console.log(`PASS ${count} independent duty calculations, ${full} full-stage models, ${reduced} reduced-stage models, range and invalid-data handling.`);
console.log(`${underpowered} sampled points exceed the catalogue motor rating. Selection rejects those motor/duty combinations.`);

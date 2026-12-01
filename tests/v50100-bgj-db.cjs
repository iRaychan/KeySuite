'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {as,rpc}=require('./v50051-db.cjs');
const {fixture}=require('./v50093-db.cjs');
const dir=path.join(__dirname,'../supabase/migrations');
const migration=part=>fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(f=>f.includes(part))),'utf8');

async function run(){
  const db=await fixture();
  try{
    await db.exec('reset role;create schema keysuite_g_private;create table ks_app_settings(id text primary key);grant usage on schema auth to authenticated;');
    await db.exec(migration('_v50098_b_bcp_'));
    await db.exec(migration('_v50100_bgj_catalogue'));
    const tenant='test-links';
    const call=(action,p={})=>rpc(db,action,{config_client:'v104',ledger_client:'v102',stock_client:'v105',request_id:randomUUID(),...p});
    await as(db,'owner',tenant);
    const models=(await db.query('select * from ks_products_bgj order by source_row')).rows;
    assert.equal(models.length,8);
    assert.deepEqual(models.slice(-2).map(r=>[r.model,Number(r.shaft_mm),r.length_mm,r.width_mm]),[
      ['BGJ 12L',50,1163,925],['BGJ 12V',50,1163,925]]);
    const initial=(await db.query('select * from ks_bgj_prices')).rows;
    assert.equal(initial.length,16);
    assert(initial.every(r=>Number(r.price)===0&&r.rarity==='many'));
    await db.exec(`insert into ks_bgj_prices values ('bgj-12l','CI / DI / SS / MS','USD',1000000,'rare'),
      ('bgj-12l','CI / SS / SS / MS','USD',20000,'common')`);
    await as(db,'admin',tenant);
    await assert.rejects(db.exec("insert into ks_bgj_prices values ('bgj-2l','CI / DI / SS / MS','USD',5,'many')"),/row-level security/);
    await as(db,'owner',tenant);
    const state=await call('state');
    const item=state.catalog.find(row=>row.model==='BGJ 12L');
    assert.equal(state.catalog.filter(row=>row.family==='BGJ').length,8);
    assert.equal(state.catalog.filter(row=>row.family==='B'||row.family==='BCP').length,190);
    const material='CI / DI / SS / MS';
    const receipt=(variant,cost)=>call('ledger_receive',{family:'BGJ',supplier_id:state.suppliers[0].id,date:'2026-11-07',
      rows:[{item_key:item.key,location_id:state.locations[0].id,quantity:1,unit_cost_myr:cost,variant,selections:{}}]});
    await assert.rejects(receipt('Other material',40),/exact BGJ pump material/);
    await receipt(material,550);
    await receipt('CI / SS / SS / MS',850);
    const {rows:[{costs}]}=await db.query('select keysuite_quotation_costs_v50088() as costs');
    assert.equal(costs.find(r=>r.item_key===item.key&&r.variant===material).cost,550);
    assert.equal(costs.find(r=>r.item_key===item.key&&r.variant==='CI / SS / SS / MS').cost,850);
    console.log('PASS eight commercial models, 16 unpriced entries, material/rarity separation, Owner-only maintenance, exact KeyStock variants and costs.');
  }finally{await db.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});

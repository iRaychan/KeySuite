'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {as,rpc}=require('./v50051-db.cjs');
const {fixture}=require('./v50093-db.cjs');
const dir=path.join(__dirname,'../supabase/migrations');
const migration=fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(f=>f.includes('_v50098_b_bcp_'))),'utf8');

async function main(){
  const db=await fixture();
  try{
    const tenant='test-links';
    const call=(action,p={})=>rpc(db,action,{config_client:'v104',ledger_client:'v102',stock_client:'v105',request_id:randomUUID(),...p});
    const state=()=>call('state');
    const base=await state();
    await db.exec('reset role;create schema keysuite_g_private;create table ks_app_settings(id text primary key);grant usage on schema auth to authenticated;');
    await db.exec(migration);
    await as(db,'owner',tenant);
    const next=await state(),bc=next.catalog.filter(row=>['B','BCP'].includes(row.family));
    assert.equal(bc.filter(row=>row.family==='B').length,31);
    assert.equal(bc.filter(row=>row.family==='BCP').length,159);
    assert.deepEqual(next.catalog.filter(row=>!bc.includes(row)),base.catalog);
    const product=bc.find(row=>row.model==='B240T');
    const save=(entries)=>db.query("select keysuite_save_bc_prices_v50098('B','B240','MYR',$1::jsonb)",[JSON.stringify(entries)]);
    const entry={id:product.key.slice(2),price:1000000,rarity:'many'};
    await save([entry]);
    await assert.rejects(save([{...entry,id:'b:b240m'}]),/phase is missing/);
    await db.exec('reset role');
    await db.exec(migration);
    await as(db,'owner',tenant);
    assert.equal(Number((await db.query('select price_myr from ks_products_bc where id=$1',[entry.id])).rows[0].price_myr),1000000);
    const receive=(quantity,cost,date)=>call('ledger_receive',{
      family:product.family,supplier_id:next.suppliers[0].id,date,rows:[{item_key:product.key,location_id:next.locations[0].id,
        quantity,unit_cost_myr:cost,variant:'T',selections:{}}]
    });
    await receive(3,500,'2026-11-04');
    await receive(5,700,'2026-11-05');
    const inventory=await state(),position=inventory.ledger.positions[0];
    const costs=()=>db.query('select keysuite_quotation_costs_v50088() as costs').then(r=>r.rows[0].costs);
    assert((await costs()).some(row=>row.item_key===product.key&&row.cost===700&&row.available===8));
    const issue=await call('ledger_issue',{position_id:position.id,source_configuration:position.configuration_id,source_location:next.locations[0].id,
      batch_method:'fifo',quantity:4,date:'2026-11-07',reason:'QA issue',reference:'QA-B240T'});
    const after=await state();
    assert.equal(after.ledger.positions.reduce((n,p)=>n+p.quantity,0),4);
    assert((await costs()).some(row=>row.item_key===product.key&&row.cost===700&&row.available===4));
    assert(issue);
    const customer=randomUUID(),last=after.ledger.positions.find(row=>row.quantity===4);
    await db.exec('reset role');
    await db.query("insert into public.ks_customers(id,company_id,company_name,status) values($1,$2,'Fixture customer','active')",[customer,tenant]);
    await as(db,'owner',tenant);
    await call('ledger_reserve',{position_id:last.id,configuration_id:last.configuration_id,quantity:4,
      customer_id:customer,reason:'QA reservation',reference:'QA-B240T-RES',date:'2026-11-08'});
    await receive(2,400,'2026-11-09');
    assert((await costs()).some(row=>row.item_key===product.key&&row.cost===400&&row.available===2));
    assert((await state()).ledger.reservations.some(row=>row.reference==='QA-B240T-RES'));
    await as(db,'admin',tenant);
    await assert.rejects(save([entry]),/Owner permission/);
    await db.exec('reset role;set role anon');
    await assert.rejects(db.query('select id from ks_products_bc'),/permission denied/);
    console.log('PASS migration replay, 190 exact phase SKUs, existing catalogue, owner price save, denied admin/anon, reservation, eligible stock costs and FIFO issue.');
  }finally{await db.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});

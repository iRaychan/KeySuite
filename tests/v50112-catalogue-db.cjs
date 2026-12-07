'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {as,rpc}=require('./v50051-db.cjs');
const {fixture}=require('./v50093-db.cjs');
require('../supabase/functions/shared-kv/kv-data.js');
const dir=path.join(__dirname,'../supabase/migrations');
const migration=part=>fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(file=>file.includes(part))),'utf8');

async function run(){
  const db=await fixture();
  try{
    const tenant='test-links';
    const state=()=>rpc(db,'state',{config_client:'v104',ledger_client:'v102',stock_client:'v105'});
    const baseline=await state();
    await db.exec(`reset role;
      alter table public.ks_products_kv add primary key (id), add unique (model),
        add column source_row integer, add column source_workbook text, add column updated_at timestamptz default now();
      alter table public.ks_products_kv alter column price_kvd_myr set default 0,
        alter column price_kvsd_myr set default 0;
      create function public.keysuite_is_owner_v50017() returns boolean language sql stable
        as $$select current_setting('test.role',true)='owner'$$;
    `);
    const old=await db.query('select * from ks_products_kv order by id');
    await db.exec(migration('_v50063_kv_duplex_variants'));
    const sql=migration('_v50112_kv_catalogue');
    await db.exec(sql);
    const expected=KeySuiteKVData.catalogue_only_models;
    const inserted=(await db.query("select * from ks_products_kv where source_workbook like '%V1.6.xlsx'")).rows;
    assert.equal(inserted.length,expected.length);
    for(const model of expected){
      const row=inserted.find(product=>product.id===model.id);
      assert.equal(row.model,model.model);
      assert.equal(row.source_row,model.source_row);
    }
    const newId='KV:KV 20-30-1';
    const save=(variant,price,rarity)=>db.query("select keysuite_save_kv_product_price_v50063($1,$2,'USD',$3,$4) as item",
      [newId,variant,price,rarity]);
    await as(db,'admin',tenant,false);
    await assert.rejects(save('KV',100,'many'),/Owner access required/);
    await as(db,'owner',tenant);
    await save('KVD',100,'many');
    const saved=(await save('KVSD',200,'rare')).rows[0].item;
    assert.equal(saved.price_kvd_usd,100);
    assert.equal(saved.rarity_kvd_usd,'many');
    assert.equal(saved.price_kvsd_usd,200);
    assert.equal(saved.rarity_kvsd_usd,'rare');
    assert.equal(saved.price_kvd_myr,0);
    await db.exec('reset role');
    await db.exec(sql);
    assert.deepEqual((await db.query('select to_jsonb(k) item from ks_products_kv k where id=$1',[newId])).rows[0].item,saved);
    const after=(await db.query('select * from ks_products_kv where source_workbook is null order by id')).rows;
    assert.deepEqual(after.map(row=>Object.fromEntries(Object.keys(old.rows[0]).map(key=>[key,row[key]]))),old.rows);
    await as(db,'owner',tenant);
    const current=await state();
    for(const model of expected){
      const row=current.catalog.find(item=>item.key==='KV:'+model.id);
      assert.equal(row.family,'KV');
      assert.equal(row.model,model.model);
      assert.deepEqual(row.choices.map(v=>v.code).sort(),['KV','KVC','KVD','KVN','KVSD']);
    }
    for(const field of ['items','configurations','series_mappings','ledger'])
      assert.deepEqual(current[field],baseline[field]);
    await rpc(db,'ledger_receive',{config_client:'v104',ledger_client:'v102',stock_client:'v105',
      request_id:randomUUID(),family:'KV',supplier_id:current.suppliers[0].id,date:'2026-01-02',
      rows:[{item_key:'KV:'+newId,variant:'KVSD',location_id:current.locations[0].id,quantity:1,unit_cost_myr:0,selections:{}}]});
    const costs=(await db.query('select keysuite_quotation_costs_v50088() as costs')).rows[0].costs;
    const cost=costs.find(item=>item.item_key==='KV:'+newId);
    assert.equal(cost.variant,'KVSD');
    assert.equal(cost.cost,0);
    assert.equal(cost.available,1);
    console.log('PASS 19 incremental SQL inserts, idempotency, existing data, Owner-only price saves, independent KV variants, KeyStock catalogue mapping and zero-cost receipt');
  }finally{await db.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});

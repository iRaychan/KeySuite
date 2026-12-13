'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./v50093-db.cjs');
const {as,rpc}=require('./v50051-db.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../supabase/migrations',name),'utf8');
(async()=>{
  const db=await fixture();
  try{
    const scope='test-links';
    const stock=()=>rpc(db,'state',{config_client:'v104',ledger_client:'v102',stock_client:'v105'});
    await as(db,'owner',scope);
    const oldStock=await stock();
    await db.exec("reset role; update ks_products_es set id='legacy-h-id' where model='ES 100-26H';");
    const rows=async()=>(await db.query('select * from public.ks_products_es order by id')).rows;
    await db.exec("create function public.keysuite_permission_level_textid_v40401(text) returns text language sql stable as $$ select case when public.keysuite_current_role()='owner' then 'full' else 'none' end $$;");
    await db.exec(read('20261206135128_v50110_es_configuration_rarity.sql'));
    const oldRows=await rows();
    const migration=read('20261214100000_v50200_es_catalogue.sql');
    await db.exec(migration);
    const migrated=await rows();
    await db.exec(migration);
    assert.deepEqual(await rows(),migrated);
    const ds='CI / CI / SS / DS';
    for(const old of oldRows){
      const next=migrated.find(row=>row.id===old.id);
      assert.deepEqual({...next,variants:next.variants.filter(v=>v.material!==ds)},old);
      assert.deepEqual(next.variants.at(-1),{material:ds,priceUsd:null,priceRmb:null,priceMyr:null,rarity:'many'});
    }
    assert.equal(migrated.length,oldRows.length+1);
    const model=migrated.find(row=>row.id==='es-es-100-32h');
    assert.equal(model.model,'ES 100-32H');
    assert.ok(model.variants.every(v=>v.priceUsd===null&&v.priceRmb===null&&v.priceMyr===null&&v.rarity==='many'));
    assert.equal(migrated.find(row=>row.model==='ES 100-26H').id,'legacy-h-id');
    assert.equal(migrated.find(row=>row.model==='ES 100-26G').id,'es-es-100-26g');
    await as(db,'owner',scope);
    const nextStock=await stock();
    for(const key of ['ledger','reservations','configurations','items','locations','suppliers','groups','series_mappings','mappings']){
      assert.deepEqual(nextStock[key],oldStock[key],key);
    }
    assert.ok(nextStock.catalog.some(row=>row.key==='ES:es-es-100-32h'&&row.choices.some(c=>c.code===ds)));
    assert.ok(!nextStock.items.some(row=>row.key==='ES:es-es-100-32h'));
    const save=(currency,price,rarity)=>db.query('select public.keysuite_save_es_configurations_v50110($1,$2,$3) saved',
      [model.id,currency,JSON.stringify([{material:ds,price,rarity}])]);
    await save('USD',101.25,'rare');
    await save('RMB',204.5,'common');
    const saved=(await save('MYR',308.75,'fixed')).rows[0].saved;
    assert.deepEqual(saved.find(v=>v.material===ds),{material:ds,priceUsd:101.25,priceRmb:204.5,priceMyr:308.75,rarity:'fixed'});
    assert.deepEqual(saved.filter(v=>v.material!==ds),model.variants.filter(v=>v.material!==ds));
    await db.exec('reset role');
    await db.exec(migration);
    assert.deepEqual((await rows()).find(row=>row.id===model.id).variants,saved);
    console.log('PASS independent DS currency prices and configuration rarity survive migration replay');
    console.log('PASS additive and repeatable DS/ES migration, exact legacy model identity, independent blank variants and preserved fixture stock relationships');
  }finally{await db.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

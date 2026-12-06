'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {as,rpc}=require('./v50051-db.cjs');
const {fixture}=require('./v50093-db.cjs');
require('../engine-catalogue.js');
const dir=path.join(__dirname,'../supabase/migrations');
const migration=part=>fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(f=>f.includes(part))),'utf8');

async function run(){
  const db=await fixture();
  try{
    await db.exec("reset role; create schema keysuite_g_private; create table ks_app_settings(id text primary key); insert into ks_app_settings values ('default'); grant usage on schema auth to authenticated;");
    await db.exec(`create schema keysuite_staff;
      create table auth.users(id uuid primary key,email text,deleted_at timestamptz);
      create table ks_user_selection_scope_v41706(company_id text,email text,selection_scope jsonb);
      create table ks_user_access(email text,company_id text,active boolean,role text);
      create table ks_oem_brands(id uuid,company_id text,active boolean,brand_type text,brand_name text);
      create table ks_oem_brand_family_map(brand_id uuid,company_id text,master_family text,active boolean);`);
    const staff=migration('_v50101_commercial_scope');
    for(const signature of ['oem_price_groups','account_price_keys']){
      const start=staff.indexOf('create function keysuite_staff.'+signature+'(');
      const end=staff.indexOf('$$;',staff.indexOf('as $$',start)+5);
      await db.exec(staff.slice(start,end+3));
    }
    for(const name of ['_v50098_b_bcp_','_v50100_bgj_catalogue','_v50104_engine_catalogue'])await db.exec(migration(name));
    await db.exec("update ks_engine_prices set price=1470, rarity='fixed' where product_id='engine-bwc-3n25g' and currency='USD'");
    await db.exec(migration('_v50105_engine_v11'));
    await db.exec(migration('_v50105_engine_v11'));
    assert.deepEqual((await db.query("select price,rarity from ks_engine_prices where product_id='engine-bwc-3n25g' and currency='USD'")).rows,
      [{price:'1470.00',rarity:'fixed'}]);
    await db.exec("update ks_engine_prices set price=1170, rarity='common' where product_id='engine-bwc-3n25g' and currency='USD'");
    assert((await db.query('select keysuite_staff.oem_price_groups() as groups')).rows[0].groups.includes('ENGINE'));
    const user=randomUUID(),brand=randomUUID();
    await db.query("insert into auth.users(id,email) values ($1,'qa@example.invalid')",[user]);
    await db.exec("insert into ks_user_access values ('qa@example.invalid','test-links',true,'user')");
    await db.query("insert into ks_oem_brands values ($1,'test-links',true,'master','B.G.Reich')",[brand]);
    await db.query("insert into ks_user_selection_scope_v41706 values ('test-links','qa@example.invalid',$1)",
      [JSON.stringify({keys:[brand+'|ENGINE']})]);
    const scope=(await db.query("select keysuite_staff.account_price_keys('test-links',$1) as keys",[user])).rows[0].keys;
    assert.deepEqual(scope,[brand+'|ENGINE']);
    const tenant='test-links';
    await as(db,'owner',tenant);
    const models=(await db.query('select * from ks_engine_catalogue order by source_row')).rows;
    assert.deepEqual(models.map(r=>[r.id,r.model,+r.hp,r.rpm,r.cooling,r.length_mm,r.width_mm,r.weight_kg,+r.shaft_mm,r.tank_size,r.source_row]),
      KeySuiteEngineCatalogue.models.map(r=>[r.id,r.model,r.hp,r.rpm,r.cooling,r.lengthMm,r.widthMm,r.weightKg,r.shaftMm,r.tankSize,r.sourceRow]));
    const prices=(await db.query('select * from ks_engine_prices')).rows;
    assert.equal(prices.filter(r=>r.price>0).length,31);
    assert.equal(prices.filter(r=>r.price===null).length,6);
    assert.equal((await db.query('select * from ks_baseplate_tank_prices where price is null')).rows.length,5);
    await db.exec("update ks_baseplate_tank_prices set price=350 where tank_size='S'");
    await db.exec("update ks_baseplate_tank_prices set price=0 where tank_size='XL'");
    assert.deepEqual((await db.query("select tank_size,price from ks_baseplate_tank_prices where tank_size in ('M','S','XL') order by tank_size")).rows,
      [{tank_size:'M',price:null},{tank_size:'S',price:'350.00'},{tank_size:'XL',price:'0.00'}]);
    await db.exec("insert into ks_engine_prices values ('engine-bwc-3n25g','RMB',9000,'common')");
    await as(db,'admin',tenant,false);
    assert.equal((await db.query('select price from ks_engine_prices')).rows.length,0);
    assert.equal((await db.query('select price from ks_baseplate_tank_prices')).rows.length,0);
    assert.equal((await db.query("update ks_baseplate_tank_prices set price=1 where tank_size='S' returning price")).rows.length,0);
    await assert.rejects(db.exec("insert into ks_engine_prices values ('engine-bac-40','RMB',1,'many')"),/row-level security/);
    await as(db,'owner',tenant);
    const call=(action,p={})=>rpc(db,action,{config_client:'v104',ledger_client:'v102',stock_client:'v105',request_id:randomUUID(),...p});
    const state=await call('state');
    const item=state.catalog.find(row=>row.model==='BWC 3N25G');
    assert.equal(state.catalog.filter(row=>row.family==='ENGINE').length,37);
    assert.equal(item.key,'ENGINE:engine-bwc-3n25g');
    const receive=(variant,price,date)=>call('ledger_receive',{family:'ENGINE',supplier_id:state.suppliers[0].id,date,
      rows:[{item_key:item.key,location_id:state.locations[0].id,quantity:1,unit_cost_myr:price,variant,selections:{}}]});
    await assert.rejects(receive('OTHER',2000,'2026-01-01'),/exact Engine model/);
    await receive('SKU',2200,'2026-01-01');
    await receive('SKU',1800,'2026-01-02');
    const cost=async()=>(await db.query('select keysuite_quotation_costs_v50088() as costs')).rows[0].costs.find(row=>row.item_key===item.key);
    assert.equal((await cost()).cost,2200);
    assert.equal((await cost()).available,2);
    const afterReceive=await call('state');
    const position=afterReceive.ledger.positions.find(row=>afterReceive.ledger.lots.find(l=>l.id===row.lot_id)?.unit_cost_myr===2200);
    assert(position);
    await call('ledger_issue',{position_id:position.id,source_configuration:position.configuration_id,source_location:state.locations[0].id,
      quantity:1,batch_method:'fifo',date:'2026-01-03',reason:'Engine test issue',reference:'QA'});
    assert.equal((await cost()).cost,1800);
    assert.equal((await cost()).available,1);
    console.log('PASS migration on PGlite, independent USD and RMB prices, blank tank entries, Owner writes and Admin restrictions, exact Engine stock receipt, highest remaining cost and FIFO.');
    await db.exec('reset role');
    await db.exec(migration('_v50107_hsc_and_battery_costing'));
    assert.equal((await db.query('select * from ks_hsc_catalogue')).rows.length,63);
    assert.equal((await db.query('select * from ks_engine_catalogue where starting_voltages is not null')).rows.length,0);
    assert((await db.query('select keysuite_staff.oem_price_groups() as groups')).rows[0].groups.includes('HSC'));
    await as(db,'owner',tenant);
    assert.deepEqual((await db.query('select * from ks_engine_battery_prices order by voltage')).rows,
      [{voltage:12,price:null},{voltage:24,price:null}]);
    await db.exec('update ks_engine_battery_prices set price=0 where voltage=12');
    assert.equal((await db.query('select price from ks_engine_battery_prices where voltage=12')).rows[0].price,'0.00');
    assert.equal((await db.query("select price from ks_baseplate_tank_prices where tank_size='S'")).rows[0].price,'350.00');
    await db.exec(`select keysuite_save_hsc_baseplate_panel_v50107('general','{"paintPrice":125}');
      select keysuite_save_hsc_baseplate_panel_v50107('engineGeneral','{"paintPrice":150}');`);
    assert.deepEqual((await db.query('select costing from ks_hsc_baseplate_costing')).rows[0].costing,
      {family:'HSC',general:{paintPrice:125},engineGeneral:{paintPrice:150}});
    const afterHsc=await call('state');
    assert.equal(afterHsc.catalog.filter(row=>row.family==='HSC').length,63);
    const hsc=afterHsc.catalog.find(row=>row.model==='HSC 250-200-520');
    const receiveHsc=(variant,price)=>call('ledger_receive',{family:'HSC',supplier_id:afterHsc.suppliers[0].id,date:'2026-01-03',
      rows:[{item_key:hsc.key,location_id:afterHsc.locations[0].id,quantity:1,unit_cost_myr:price,variant,selections:{}}]});
    await assert.rejects(receiveHsc('OTHER',1000),/exact HSC material/);
    await receiveHsc('CI / SS / SS / MS',3000);
    await receiveHsc('CI / SS / SS / MS',4000);
    const hscCost=(await db.query('select keysuite_quotation_costs_v50088() as costs')).rows[0].costs.find(row=>row.item_key===hsc.key);
    assert.equal(hscCost.cost,4000);
    assert.equal(hscCost.available,2);
    await as(db,'admin',tenant,false);
    assert.equal((await db.query('select * from ks_engine_battery_prices')).rows.length,0);
    await assert.rejects(db.exec(`select keysuite_save_hsc_baseplate_panel_v50107('general','{}');`),/could not be saved/);
    console.log('PASS local V5.01.07 migration, 63 HSC Stock models, exact variant and highest remaining cost, blank/zero Battery prices, Tank preservation, independent HSC panel persistence and role checks.');
    await db.exec(`reset role;
      alter table ks_app_settings add column baseplate_costing jsonb, add column iso_baseplate_costing jsonb;
      create function keysuite_permission_level_textid_v40401(text) returns text language sql stable
        as $$select case when current_setting('test.role',true)='owner' then 'full' else 'none' end$$;
      update ks_app_settings set baseplate_costing='{"cChannels":{"2\\" x 4\\"":{"pricePerStock":0}}}',
        iso_baseplate_costing='{"cChannels":{"2\\" x 4\\"":{"pricePerStock":275}}}';`);
    await assert.rejects(db.exec(migration('_v50109_shared_baseplate_and_accessory_rarity')),/Conflicting legacy C-Channel/);
    await db.exec(`rollback; update ks_app_settings set iso_baseplate_costing=null;`);
    await db.exec(migration('_v50109_shared_baseplate_and_accessory_rarity'));
    const master=(await db.query('select shared_c_channel_costing from ks_app_settings')).rows[0].shared_c_channel_costing;
    assert.deepEqual(master['2" x 4"'],{pricePerStock:0,labour:200,misc:100});
    assert.deepEqual((await db.query("select price,rarity from ks_baseplate_tank_prices where tank_size='S'")).rows,[{price:'350.00',rarity:null}]);
    assert.deepEqual((await db.query('select price,rarity from ks_engine_battery_prices order by voltage')).rows,[{price:'0.00',rarity:null},{price:null,rarity:null}]);
    await as(db,'admin',tenant,false);
    await assert.rejects(db.query('select keysuite_save_shared_c_channel_v50109($1,$2)',[master,master]),/role cannot maintain/);
    await as(db,'owner',tenant);
    const changed=structuredClone(master);
    changed['2" x 4"'].pricePerStock=null;
    assert.deepEqual((await db.query('select keysuite_save_shared_c_channel_v50109($1,$2) as saved',[changed,master])).rows[0].saved,changed);
    await assert.rejects(db.query('select keysuite_save_shared_c_channel_v50109($1,$2)',[master,master]),/changed. Reload/);
    await db.exec("update ks_baseplate_tank_prices set rarity='rare' where tank_size='S'; update ks_engine_battery_prices set rarity='common' where voltage=12;");
    await assert.rejects(db.exec("update ks_engine_battery_prices set rarity='invalid' where voltage=12"),/check constraint/);
    console.log('PASS V5.01.09 shared costing migration, conflict rollback, zero and blank prices, permission checks, stale writes and accessory rarity constraints.');
    await db.exec('reset role');
    const esBefore=(await db.query('select id,rarity,variants from ks_products_es order by id')).rows;
    await db.exec(migration('_v50110_es_configuration_rarity'));
    const esAfter=(await db.query('select id,rarity,variants from ks_products_es order by id')).rows;
    assert.deepEqual(esAfter.map(row=>({...row,variants:row.variants.map(({rarity,...v})=>v)})),esBefore);
    assert(esAfter.every(row=>row.variants.every(v=>v.rarity===(row.rarity||'common'))));
    const target=esAfter.find(row=>row.variants.length>1);
    const edits=target.variants.filter(v=>!['CIBRSSMS','CIBRSSGP','CICISSDYNAMIC'].includes(v.material.toUpperCase().replace(/[^A-Z0-9]/g,''))).map((v,index)=>({material:v.material,price:index===0?0:index===1?null:1000000+index,rarity:['rare','fixed','common','many'][index%4]}));
    const save=()=>db.query("select keysuite_save_es_configurations_v50110($1,'RMB',$2) as saved",[target.id,JSON.stringify(edits)]);
    await as(db,'admin',tenant,false);
    await assert.rejects(save(),/role cannot maintain/);
    await as(db,'owner',tenant);
    const {saved}= (await save()).rows[0];
    assert.deepEqual(saved.filter(v=>edits.some(edit=>edit.material===v.material)).map(v=>({material:v.material,price:v.priceRmb,rarity:v.rarity})),edits);
    assert.deepEqual(saved.map(v=>[v.priceUsd,v.priceMyr]),target.variants.map(v=>[v.priceUsd,v.priceMyr]));
    await assert.rejects(db.query("select keysuite_save_es_configurations_v50110($1,'USD',$2)",[target.id,JSON.stringify([{...edits[0],material:'unknown'}])]),/configuration is unavailable/);
    await db.exec('reset role; set role anon;');
    await assert.rejects(save(),/permission denied/);
    await db.exec('reset role');
    assert.deepEqual((await db.query('select variants from ks_products_es where id=$1',[target.id])).rows[0].variants,saved);
    console.log('PASS V5.01.10 ES rarity backfill, independent configurations and currencies, zero/blank/large prices, role denial and persistence.');
    await db.exec(migration('V41216_SELECTOR_DISPLAY_SETTINGS'));
    await db.exec(migration('V41512_CHC_PRODUCT_DISPLAY_SETTINGS'));
    await db.exec(migration('_v50108_hsc_display_settings'));
    const prefsUser=randomUUID(),otherPrefsUser=randomUUID();
    await db.query('insert into auth.users(id) values ($1),($2)',[prefsUser,otherPrefsUser]);
    await db.exec('set role authenticated');
    await db.query("select set_config('test.uid',$1,false)",[prefsUser]);
    await db.query(`insert into ks_selector_display_settings(user_id,selector_family,settings) values
      ($1,'ES','{"screenBep":true}'),($1,'HSC','{"screenBep":false}')`,[prefsUser]);
    await assert.rejects(db.query("insert into ks_selector_display_settings(user_id,selector_family) values($1,'HSC')",[otherPrefsUser]),/row-level security/);
    const prefs=(await db.query('select selector_family,settings from ks_selector_display_settings order by selector_family')).rows;
    assert.deepEqual(prefs,[{selector_family:'ES',settings:{screenBep:true}},{selector_family:'HSC',settings:{screenBep:false}}]);
    console.log('PASS V5.01.08 HSC settings migration, separate ES and HSC account rows, and RLS isolation.');
  }finally{await db.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});

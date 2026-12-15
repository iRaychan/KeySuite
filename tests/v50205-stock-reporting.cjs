'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {as,rpc}=require('./v50051-db.cjs');
const {fixture}=require('./v50093-db.cjs');
const root=path.resolve(__dirname,'../supabase');
const base=['20261206135128_v50110_es_configuration_rarity.sql',
  '20261210144500_v50115_corrective_candidate.sql','20261211030000_v50116_position_cancellation.sql',
  '20261211103000_v50117_spares_and_batch_numbers.sql'];

(async()=>{
  const db=await fixture();
  const company='test-links';
  const stock=(action,p={})=>rpc(db,action,{config_client:'v104',ledger_client:'v102',stock_client:'v105',request_id:randomUUID(),...p});
  const report=async mode=>(await db.query('select public.keysuite_stock_reporting_v50205($1) as data',[mode])).rows[0].data;
  try{
    await db.exec(`reset role; create table auth.users(id uuid primary key,email text);
      create table public.ks_user_access(email text,company_id text,active boolean,role text,display_name text);
      insert into auth.users values('00000000-0000-4000-8000-000000000001','fixture@example.invalid');
      insert into public.ks_user_access values('fixture@example.invalid','test-links',true,'owner','Fixture Operator');
      alter table ks_customers add column if not exists assigned_user_email text;
      create function public.keysuite_permission_level_textid_v40401(text) returns text language sql stable
        as $$ select case when public.keysuite_current_role()='owner' then 'full' else 'none' end $$;`);
    const access=fs.readFileSync(path.join(root,'migrations/V41803_KEYBOT_ROLE_CUSTOMER_PERMISSION.sql'),'utf8');
    const start=access.indexOf('create or replace function public.keysuite_v41803_keybot_customer_access(');
    await db.exec(access.slice(start,access.indexOf('$$;',start)+3));
    for(const name of base)await db.exec(fs.readFileSync(path.join(root,'migrations',name),'utf8'));
    await as(db,'owner',company);
    const state=await stock('state');
    const item=state.catalog.find(row=>row.family==='ES'&&row.choices.length>=2);
    const variants=item.choices.slice(0,2).map(row=>row.code);
    const location=state.locations[0].id,supplier=state.suppliers[0].id;
    for(const [i,variant] of variants.entries()){
      await stock('ledger_receive',{family:'ES',supplier_id:supplier,date:'2026-12-15',
        rows:[{item_key:item.key,location_id:location,quantity:i+4,unit_cost_myr:100*(i+1),variant,selections:{},serials:[]}]});
    }
    const before=await stock('state');
    const cfg=before.configurations.find(row=>row.item_key===item.key&&row.variant===variants[0]);
    await stock('ledger_reserve',{configuration_id:cfg.id,source_location:location,quantity:1,date:'2026-12-15',customer_name:'Fixture'});
    const reserved=await stock('state');
    const bySeries=reserved.ledger.positions.filter(p=>reserved.configurations.some(c=>c.id===p.configuration_id&&c.item_key.startsWith('ES:')));
    const lots=new Map(reserved.ledger.lots.map(row=>[row.id,row]));
    const expectedValue=bySeries.reduce((n,p)=>n+Number(p.quantity)*Number(lots.get(p.lot_id).unit_cost_myr||0),0);
    const expectedQuantity=bySeries.reduce((n,p)=>n+Number(p.quantity)+Number(p.incomplete||0),0);
    await db.exec('reset role');
    await db.exec(fs.readFileSync(path.join(root,'migrations/20261215090000_v50205_stock_reporting.sql'),'utf8'));
    await as(db,'owner',company);
    const available=(await report('availability')).find(row=>row.key===item.key);
    for(const variant of variants){
      const ids=new Set(reserved.configurations.filter(c=>c.item_key===item.key&&c.variant===variant).map(c=>c.id));
      assert.equal(available.variants[variant],bySeries.filter(p=>ids.has(p.configuration_id)).reduce((n,p)=>n+Number(p.quantity)-Number(p.reserved),0));
    }
    const summary=await report('summary'),card=summary.series.find(row=>row.family==='ES');
    assert.equal(card.value,expectedValue);
    assert.equal(card.quantity,expectedQuantity);
    assert(summary.series.some(row=>row.quantity===0&&row.value===0));
    assert.deepEqual((await stock('state')).ledger,reserved.ledger);
    for(const role of ['admin','user']){
      await as(db,role,company,false);
      await assert.rejects(report('summary'),{code:'42501'});
    }
    await db.exec(`reset role; insert into public.ks_role_permissions(company_id,role,permissions)
      values ('test-links','user','{"view_stock_summary":"full","view_stock":"none"}')
      on conflict(company_id,role) do update set permissions=excluded.permissions;`);
    await as(db,'user',company,false);
    assert.deepEqual(await report('summary'),summary);
    await assert.rejects(report('availability'),{code:'42501'});
    await as(db,'owner','other-tenant');
    assert((await report('summary')).series.every(row=>row.quantity===0));
    await db.exec('reset role;set role anon');
    await assert.rejects(report('summary'),{code:'42501'});
    await db.exec('reset role');
    await db.exec(fs.readFileSync(path.join(root,'rollback_v50205_stock_reporting.sql'),'utf8'));
    await as(db,'owner',company);
    await assert.rejects(report('summary'),{code:'42883'});
    assert.deepEqual((await stock('state')).ledger,reserved.ledger);
    console.log('PASS reporting migration, on-hand allocation reconciliation, landed value, zero series, role/tenant checks and rollback');
  } finally {await db.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});

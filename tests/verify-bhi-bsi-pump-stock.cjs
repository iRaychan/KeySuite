'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const fixtureRoot=process.env.KEYSTOCK_TEST_FIXTURES||__dirname;
const {as,rpc}=require(path.join(fixtureRoot,'v50051-db.cjs'));
const {fixture}=require(path.join(fixtureRoot,'v50093-db.cjs'));
const sql=name=>fs.readFileSync(path.join(__dirname,'../supabase/migrations',name),'utf8');
const section=(source,start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const migration=sql('20261221230000_v50215_bhi_bsi_pump_stock_identity.sql');

async function run(){
  const db=await fixture();
  const tenant='test-links';
  const call=(action,p={})=>rpc(db,action,{config_client:'v104',ledger_client:'v102',stock_client:'v105',request_id:randomUUID(),...p});
  const quick=async()=>(await db.query("select public.keysuite_quick_stock_v50210(array['BSI','BHI']) as data")).rows[0].data;
  try{
    await db.exec('reset role');
    await db.exec(`create table auth.users(id uuid primary key,email text);
      create table public.ks_user_access(email text,company_id text,active boolean,role text,display_name text);
      insert into auth.users values('00000000-0000-4000-8000-000000000001','fixture@example.invalid');
      insert into public.ks_user_access values('fixture@example.invalid','test-links',true,'owner','Fixture Operator');
      alter table ks_customers add column if not exists assigned_user_email text;
      create function public.keysuite_permission_level_textid_v40401(text) returns text language sql stable
      as $$ select case when public.keysuite_current_role()='owner' then 'full' else 'none' end $$;`);
    const access=sql('V41803_KEYBOT_ROLE_CUSTOMER_PERMISSION.sql');
    const authStart=access.indexOf('create or replace function public.keysuite_v41803_keybot_customer_access(');
    await db.exec(access.slice(authStart,access.indexOf('$$;',authStart)+3));
    for(const file of ['20261206135128_v50110_es_configuration_rarity.sql','20261210144500_v50115_corrective_candidate.sql',
      '20261211030000_v50116_position_cancellation.sql','20261211103000_v50117_spares_and_batch_numbers.sql',
      '20261211113000_v50118_stock_workflows.sql','20261215090000_v50205_stock_reporting.sql',
      '20261218190000_v50210_stock_check.sql','20261219064253_v50212_stock_codes.sql']){
      await db.exec(sql(file));
    }
    for(const [family,file,end] of [
      ['bsi','20261220190000_v50214_bsi_option_a.sql','-- BSI-only accounts'],
      ['bhi','20261221173000_v50215_bhi_catalogue.sql','-- BHI-only accounts']
    ]){
      const source=sql(file);
      await db.exec(section(source,'create table public.ks_'+family+'_models','create table public.ks_'+family+'_prices'));
      await db.exec(section(source,'alter function keystock.catalog() rename',end));
    }
    await db.exec("insert into keystock.items(company_id,key,family,model,brand) values ('test-links','BSI:bsi-10-3t','BSI','BSI 10-3T','B.G.Reich')");
    await db.exec("insert into keystock.configurations(company_id,item_key,selections,variant) values ('test-links','BSI:bsi-10-3t','{}','CAR-CER-VITON')");
    await assert.rejects(db.exec(migration),/Stop for a separate inventory reconciliation/);
    await db.exec("rollback; delete from keystock.configurations where item_key='BSI:bsi-10-3t'");
    const original=(await db.query("select jsonb_agg(to_jsonb(t) order by key) as data from keystock.catalog() t where family not in ('BSI','BHI')")).rows[0].data;
    await db.exec(migration);
    assert.deepEqual((await db.query("select jsonb_agg(to_jsonb(t) order by key) as data from keystock.catalog() t where family not in ('BSI','BHI')")).rows[0].data,original);
    const customer=randomUUID();
    await db.query("insert into public.ks_customers(id,company_id,company_name,status) values($1,$2,'Synthetic buyer','active')",[customer,tenant]);
    await as(db,'owner',tenant);
    const before=await call('state'), location=before.locations[0].id,supplier=before.suppliers[0].id;
    const bsi='BSI:bsi-10-3t',bsin='BSI:bsin-10-3t',bhi='BHI:bhi-20-2t';
    const receive=(item_key,variant,quantity=10)=>call('ledger_receive',{
      family:item_key.split(':')[0],supplier_id:supplier,individual_rows:true,date:'2026-12-21',
      rows:[{item_key,variant,quantity,location_id:location,unit_cost_myr:120}]
    });
    await assert.rejects(receive(bsi,'CAR-CER-VITON'),/exact bsi material and phase/i);
    await assert.rejects(receive(bsi,'BSIN:3Ph'),/exact bsi material and phase/i);
    await assert.rejects(receive(bhi,'BHI:1Ph'),/exact bhi material and phase/i);
    await assert.rejects(receive('BHI:bhi-20-100t','BHI:3Ph'),/exact BHI catalogue SKU/);
    await receive(bsi,'BSI:3Ph');
    await receive(bsin,'BSIN:3Ph',4);
    await receive(bhi,'BHI:3Ph');
    const availability=async item=>(await quick()).find(r=>r.key===item).configurations[0].on_hand;
    assert.equal(await availability(bsi),10);
    assert.equal(await availability(bsin),4);
    assert.equal(await availability(bhi),10);
    const received=await call('state'), cfg=received.configurations.find(c=>c.item_key===bsi);
    assert.equal(cfg.variant,'BSI:3Ph');
    assert.deepEqual(cfg.selections,{});
    const stockCodes=async changes=>(await db.query('select public.keysuite_stock_codes_v50212($1) data',[changes])).rows[0].data;
    const identifiers={[bsi]:'FIXTURE-304-T',[bsin]:'FIXTURE-316-T',[bhi]:'FIXTURE-BHI-T'};
    assert.deepEqual(await stockCodes(identifiers),identifiers);
    const position=received.ledger.positions.find(p=>p.configuration_id===cfg.id);
    const reservation=await call('ledger_reserve',{configuration_id:cfg.id,source_location:location,quantity:1,
      date:'2026-12-21',customer_id:customer,customer_name:'Synthetic buyer'});
    assert.equal(await availability(bsi),9);
    assert(reservation);
    const reserved=(await call('state')).ledger.reservations.find(r=>r.configuration_id===cfg.id);
    await call('ledger_fulfill',{quantity:1,date:'2026-12-21',reservation_id:reserved.id});
    const after=await call('state');
    const current=after.ledger.positions.find(p=>p.id===position.id);
    assert.equal(current.quantity,9);
    assert.equal(await availability(bsi),9);
    assert.equal(await availability(bsin),4);
    assert.equal(await availability(bhi),10);
    assert.equal(Number(after.ledger.lots.find(lot=>lot.id===position.lot_id).unit_cost_myr),120);
    const issue=after.ledger.events.find(e=>e.kind==='issue'&&e.source_id===position.id);
    assert.equal(issue.configuration_snapshot,'BSI:3Ph');
    const costs=(await db.query('select public.keysuite_quotation_costs_v50088() as data')).rows[0].data;
    const source=costs.find(r=>r.item_key===bsi);
    assert.equal(source.variant,'BSI:3Ph');
    assert.equal(Number(source.cost),120);
    assert.equal(Number(source.available),9);
    const summary=(await db.query("select public.keysuite_stock_reporting_v50205('summary') as data")).rows[0].data;
    assert.equal(summary.series.find(r=>r.family==='BSI').value,1560);
    assert.equal(summary.series.find(r=>r.family==='BHI').value,1200);
    const bhiCfg=after.configurations.find(c=>c.item_key===bhi);
    const bhiPosition=after.ledger.positions.find(p=>p.configuration_id===bhiCfg.id);
    const receipt=after.ledger.events.find(e=>e.kind==='receive'&&e.destination_id===bhiPosition.id);
    await call('edit_batch',{position:bhiPosition.id,revision:bhiPosition.edit_revision,expected_quantity:10,
      corrected_quantity:11,reason:'Synthetic receiving count correction'});
    const corrected=await call('state');
    assert.equal(await availability(bhi),11);
    assert.deepEqual(corrected.ledger.events.find(e=>e.id===receipt.id),receipt);
    const normal=await call('series_option_save',{series_key:'BHI',kind:'normal',label:'Fixture packaging mark'});
    const normalGroup=(await call('state')).options.find(o=>o.id===normal.id).group_id;
    await call('ledger_reconfigure',{configuration_id:bhiCfg.id,position_id:bhiPosition.id,
      quantity:1,group_id:normalGroup,option_id:normal.id,date:'2026-12-21'});
    const variants=(await quick()).find(r=>r.key===bhi).configurations;
    assert(variants.every(r=>r.variant==='BHI:3Ph'));
    assert.deepEqual(variants.map(r=>r.on_hand).sort((a,b)=>a-b),[1,10]);
    assert.deepEqual(await stockCodes(null),identifiers);
    await db.exec('reset role');
    await db.query('update keystock.positions set quantity=quantity-1 where company_id=$1 and id=$2',[tenant,position.id]);
    await db.query('insert into keystock.incomplete_units_v105(company_id,position_id,configuration_id,location_id) values ($1,$2,$3,$4)',
      [tenant,position.id,cfg.id,location]);
    await as(db,'owner',tenant);
    const incomplete=(await quick()).find(r=>r.key===bsi).configurations[0];
    assert.deepEqual([incomplete.total,incomplete.incomplete,incomplete.on_hand],[9,1,8]);
    await as(db,'owner','other-tenant');
    assert((await quick()).every(r=>!r.configurations.length));
    assert.deepEqual(await stockCodes(null),{});
    console.log('PASS SQL: migration guard, exact SKU/tenant isolation, receive/reject, reserve and issue, history, correction, Normal reconfiguration, acquisition cost, valuation, incomplete stock and Stock Codes.');
  }finally{await db.close();}
}
run().catch(error=>{console.error(error.stack);process.exitCode=1;});

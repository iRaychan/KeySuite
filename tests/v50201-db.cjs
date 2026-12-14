'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {as,rpc}=require('./v50051-db.cjs'),{fixture}=require('./v50093-db.cjs');
const migrations=path.join(__dirname,'../supabase/migrations'),migration='20261211113000_v50118_stock_workflows.sql';
(async()=>{
 const db=await fixture();
 try{
  await db.exec(`reset role; create table auth.users(id uuid primary key,email text); create table public.ks_user_access(email text,company_id text,active boolean,role text,display_name text); insert into auth.users values('00000000-0000-4000-8000-000000000001','fixture@example.invalid'); insert into public.ks_user_access values('fixture@example.invalid','test-links',true,'owner','Fixture Operator'); alter table ks_customers add column if not exists assigned_user_email text;`);
  const access=fs.readFileSync(path.join(migrations,'V41803_KEYBOT_ROLE_CUSTOMER_PERMISSION.sql'),'utf8'),a=access.indexOf('create or replace function public.keysuite_v41803_keybot_customer_access('),b=access.indexOf('$$;',a);await db.exec(access.slice(a,b+3));
  await db.exec("create function public.keysuite_permission_level_textid_v40401(text) returns text language sql stable as $$ select case when public.keysuite_current_role()='owner' then 'full' else 'none' end $$;");
  for(const n of ['20261206135128_v50110_es_configuration_rarity.sql','20261210144500_v50115_corrective_candidate.sql','20261211030000_v50116_position_cancellation.sql','20261211103000_v50117_spares_and_batch_numbers.sql'])await db.exec(fs.readFileSync(path.join(migrations,n),'utf8'));
  const who=randomUUID();await db.query("insert into ks_customers(id,company_id,company_name,status,assigned_user_email) values ($1,'test-links','Fixture Customer','active','fixture@example.invalid')",[who]);
  const load=name=>db.exec(fs.readFileSync(path.join(migrations,name),'utf8'));
  const lookup=part=>fs.readdirSync(migrations).find(name=>name.includes(part));
  await load(migration);
  for(const [part,from,to] of [
    ['_v50068_kv_g_series','create table if not exists public.ks_products_g(','alter table public.ks_products_g enable'],
    ['_v50098_b_bcp_catalogue','create table if not exists public.ks_products_bc','-- Extend the existing owner-only pricing settings'],
    ['_v50100_bgj_catalogue','create table public.ks_products_bgj','-- Extend the existing validated pricing writers']
  ]){
    const sql=fs.readFileSync(path.join(migrations,lookup(part)),'utf8');
    await db.exec(sql.slice(sql.indexOf(from),sql.indexOf(to)));
  }
  await load(lookup('_v50200_es_catalogue'));
  await load(lookup('_v50120_catalogue_order'));
  const beforeAll=(await db.query("select id,variants from public.ks_products_es order by id")).rows;
  const beforeISO=(await db.query("select * from keystock.catalog() where family='ISO' order by key")).rows;
  await load(lookup('_v50201_es_and_stock'));
  if(process.env.KEYSUITE_TEST_V50202){
    await load('V41216_SELECTOR_DISPLAY_SETTINGS.sql');
    await load('V41512_CHC_PRODUCT_DISPLAY_SETTINGS.sql');
    await load('20261205162346_v50108_hsc_display_settings.sql');
    await load(lookup('_v50202_preferences_and_components'));
    if(process.env.KEYSUITE_TEST_V50203)await load(lookup('_v50203_stock_history_corrections'));
  }
  const afterAll=(await db.query("select id,variants from public.ks_products_es where model<>'ES 65-16H' order by id")).rows;
  assert.deepEqual(afterAll,beforeAll);
  assert.deepEqual((await db.query("select * from keystock.catalogue_before_v50201() where family='ISO' order by key")).rows,beforeISO);
  await db.exec("insert into keystock.locations(company_id,label) values ('test-links','Second fixture location')");
  await db.exec("insert into keystock.locations(company_id,label) values ('test-links','Third fixture location')");
  const run=(action,p={})=>rpc(db,action,{config_client:'v104',ledger_client:'v102',stock_client:'v105',request_id:randomUUID(),...p});
  const owner=()=>as(db,'owner','test-links'),state=()=>run('state');
  await owner();
  let s=await state();
  const loc=s.locations[0].id,supplier=s.suppliers[0].id;
  assert(s.catalog.some(i=>i.model==='ES 65-16H'));
  const so=s.catalog.find(i=>i.key==='SO:so-100-65-315');
  assert(so&&so.choices.length===8);
  assert(!s.catalog.find(i=>i.key==='ISO:iso-100-65-315').choices.some(v=>v.code.includes(' / BR / ')));
  const sort=async(scope,codes,revision)=>(await db.query('select public.keysuite_catalogue_order_v50120($1,$2,$3) result',[scope,codes,revision])).rows[0].result;
  const codes=so.choices.map(v=>v.code).reverse();
  await sort('SO',codes,0);
  assert.deepEqual((await sort(null,null,null)).orders.SO.codes,codes);
  const secondLoc=s.locations.find(l=>l.label==='Second fixture location')?.id;
  const thirdLoc=s.locations.find(l=>l.label==='Third fixture location')?.id;
  assert(secondLoc&&thirdLoc);
  await run('ledger_receive',{family:'SO',supplier_id:supplier,date:'2026-12-09',
    rows:[{item_key:so.key,location_id:loc,variant:codes[0],quantity:5,unit_cost_myr:110,selections:{},serials:[]}]});
  s=await state();
  const receiving=s.ledger.events.find(e=>e.kind==='receive'&&e.item_key===so.key);
  await run('edit_movement',{event_id:receiving.id,revision:0,location_id:secondLoc,quantity:4});
  s=await state();
  const pos=s.ledger.positions.find(p=>p.id===receiving.destination_id);
  assert.equal(pos.location_id,secondLoc); assert.equal(Number(pos.quantity),4);
  const issue=(batch_method,serials)=>run('ledger_issue',{position_id:pos.id,source_configuration:pos.configuration_id,
    source_location:secondLoc,batch_method,quantity:serials.length,date:'2026-12-10',serials,customer_name:'Fixture Customer',invoice_no:'SO-TEST'});
  await issue('fifo',['repeat','repeat']);
  await issue('manual',['repeat']);
  const latest=(await state()).ledger.events.filter(e=>e.kind==='issue'&&e.item_key===so.key)
    .find(e=>e.quantity===1);
  await run('edit_movement',{event_id:latest.id,revision:0,quantity:2,serials:['repeat','repeat']});
  assert.equal(Number((await state()).ledger.positions.find(p=>p.id===pos.id)?.quantity??0),0);
  await run('edit_movement',{event_id:latest.id,revision:1,quantity:1,serials:['repeat']});
  s=await state();
  assert.equal(Number(s.ledger.positions.find(p=>p.id===pos.id).quantity),1);
  const issues=s.ledger.events.filter(e=>e.kind==='issue'&&e.item_key===so.key);
  assert.equal(issues.flatMap(e=>e.serials).length,3);
  await run('edit_movement',{event_id:issues[0].id,revision:issues[0].edit_revision,serials:issues[0].serials.map(()=> 'amended'),remark:'Traceability correction'});
  await assert.rejects(run('edit_movement',{event_id:receiving.id,revision:1,quantity:3}),/dependent activity/);
  s=await state();
  assert.equal(Number(s.ledger.positions.find(p=>p.id===pos.id).quantity),1);
  assert.equal(s.ledger.events.find(e=>e.id===issues[0].id).remark,'Traceability correction');
  await assert.rejects(issue('fifo',['extra','stock']),/Insufficient available stock/);
  assert.equal(Number((await state()).ledger.positions.find(p=>p.id===pos.id).quantity),1);
  const part=await run('part_save',{series_key:'SO',label:'Fixture Pump Casing',units_per_pump:1,group_ids:[]});
  await run('ledger_cannibalise',{position_id:pos.id,source_configuration:pos.configuration_id,
    source_location:secondLoc,batch_method:'manual',quantity:1,date:'2026-12-10',part_id:part.id,part_revision:1,
    part_quantity:1,purpose:'customer',customer_id:who,customer_name:'Fixture Customer',invoice_no:'SO-PART'});
  s=await state();
  const cannibalise=s.ledger.events.find(e=>e.kind==='cannibalise'&&e.item_key===so.key);
  assert.equal(cannibalise.invoice_no,'SO-PART');
  assert.equal(cannibalise.customer,'Fixture Customer');
  assert.equal(cannibalise.customer_id,who);
  assert.equal(s.ledger.events.filter(e=>e.kind==='issue'&&e.item_key===so.key).length,2);
  if(process.env.KEYSUITE_TEST_V50202){
    const cover=await run('part_save',{series_key:'SO',label:'Fixture Casing Cover',units_per_pump:1,group_ids:[]});
    const impeller=await run('part_save',{series_key:'SO',label:'Fixture Impeller',units_per_pump:1,group_ids:[]});
    const donor=s.incomplete_units.find(unit=>unit.position_id===pos.id&&!unit.closed_at);
    assert(donor);
    const details=part=>({part_id:part.id,part_revision:1,part_quantity:1});
    const cannibalise=(parts)=>run('ledger_cannibalise',{position_id:pos.id,source_configuration:pos.configuration_id,
      source_location:secondLoc,batch_method:'manual',quantity:1,unit_id:donor.id,date:'2026-12-10',parts,purpose:'customer'});
    await assert.rejects(cannibalise([details(cover),details(part)]),/already missing/);
    await assert.rejects(cannibalise([details(cover),details(cover)]),/only once/);
    const multi=await cannibalise([details(cover),details(impeller)]);
    if(process.env.KEYSUITE_TEST_V50203){
      const correction={event_id:multi.event_id,position_id:pos.id,source_configuration:pos.configuration_id,
        source_location:secondLoc,revision:0,quantity:1,unit_id:donor.id,date:'2026-12-10',purpose:'repair'};
      const before=await state();
      await assert.rejects(run('correct_component_removal',{...correction,parts:[details(part)]}),/already missing/);
      assert.equal((await state()).ledger.events.length,before.ledger.events.length);
      assert.equal((await run('correct_component_removal',{...correction,parts:[details(cover),details(impeller)],remark:'corrected'})).event_id,multi.event_id);
      const after=await state();
      assert.equal(after.ledger.events.length,before.ledger.events.length);
      assert(after.missing_components.filter(x=>x.removed_event===multi.event_id).every(x=>x.purpose==='repair'&&x.unit_id===donor.id));
      await assert.rejects(run('correct_component_removal',{...correction,parts:[details(cover)]}),/Refresh before editing/);
      const receipt=await run('spare_receive',{item_key:so.key,part_id:cover.id,specifications:{},supplier_id:supplier,
        location_id:secondLoc,quantity:3,date:'2026-12-10',reason:'fixture receipt'});
      const spare=(await state()).spare_movements.find(x=>x.id===receipt.movement_id);
      assert(spare);
      assert.equal((await run('edit_spare_movement',{event_id:spare.id,revision:0,quantity:4,remark:'corrected receipt'})).event_id,spare.id);
      const corrected=await state();
      assert.equal(corrected.spare_batches.find(x=>x.id===spare.batch_id).quantity,4);
      assert.equal(corrected.spare_movements.filter(x=>x.batch_id===spare.batch_id).length,1);
      console.log('PASS component correction rollback, stable event and pump IDs, stale revision, and spare receipt quantity reconciliation.');
    }
    let updated=await state();
    assert.equal(updated.incomplete_units.filter(unit=>unit.position_id===pos.id&&!unit.closed_at).length,1);
    const removed=updated.missing_components.filter(record=>record.removed_event===multi.event_id);
    assert.equal(removed.length,2);
    assert(removed.every(record=>record.unit_id===donor.id));
    assert.equal(Number(updated.ledger.positions.find(p=>p.id===pos.id)?.quantity||0),0);
    const restore=record=>run('ledger_restore_parts',{missing_id:record.id,part_id:record.part_id,
      specifications:record.specifications,quantity:record.quantity,replacement_reference:'FIXTURE',
      reason:'Valid replacement fitted',date:'2026-12-11'});
    await restore(removed[0]);
    updated=await state();
    assert(!updated.incomplete_units.find(unit=>unit.id===donor.id)?.closed_at);
    assert.equal(Number(updated.ledger.positions.find(p=>p.id===pos.id)?.quantity||0),0);
    await restore(removed[1]);
    const remaining=(await state()).missing_components.find(record=>record.unit_id===donor.id&&!record.restored_event);
    assert(remaining);
    await restore(remaining);
    updated=await state();
    assert(updated.incomplete_units.find(unit=>unit.id===donor.id)?.closed_at);
    assert.equal(Number(updated.ledger.positions.find(p=>p.id===pos.id)?.quantity),1);
    await assert.rejects(restore(remaining),/outstanding missing quantity|no longer missing/);
    console.log('PASS additional and multiple removals, atomic validation, individual restorations, and restoration of original stock quantity.');

  }
  const delivery=s.ledger.events.find(e=>e.kind==='issue'&&e.item_key===so.key&&e.serials.includes('repeat'));
  await run('ledger_return',{movement_id:delivery.id,location_id:loc,quantity:1,date:'2026-12-11',
    reason:'Fixture return',reference:'SO-RETURN',serials:['repeat']});
  s=await state();
  const returned=s.ledger.events.find(e=>e.return_of===delivery.id&&e.serials[0]==='repeat');
  assert(returned);
  await run('edit_movement',{event_id:returned.id,revision:0,location_id:thirdLoc});
  s=await state();
  const returnPos=s.ledger.positions.find(p=>p.id===returned.destination_id);
  assert.equal(returnPos.location_id,thirdLoc);
  await run('ledger_receive',{family:'SO',supplier_id:supplier,date:'2026-12-11',
    rows:[{item_key:so.key,location_id:loc,variant:codes[0],quantity:6,unit_cost_myr:111,selections:{},serials:[]}]});
  s=await state();
  const batch=s.ledger.events.find(e=>e.kind==='receive'&&e.item_key===so.key&&Number(e.quantity)===6);
  const source=s.ledger.positions.find(p=>p.id===batch.destination_id);
  const move={position_id:source.id,source_configuration:source.configuration_id,source_location:loc,
    batch_method:'manual',date:'2026-12-12'};
  await run('ledger_transfer',{...move,location_id:secondLoc,quantity:2});
  s=await state();
  const transfer=s.ledger.events.find(e=>e.kind==='transfer'&&e.source_id===source.id);
  await run('edit_movement',{event_id:transfer.id,revision:0,quantity:3,location_id:thirdLoc});
  s=await state();
  assert.equal(Number(s.ledger.positions.find(p=>p.id===source.id).quantity),3);
  assert.equal(s.ledger.positions.find(p=>p.id===transfer.destination_id).location_id,thirdLoc);
  await run('ledger_write_off',{...move,quantity:1,reason:'Fixture write-off'});
  s=await state();
  const writeOff=s.ledger.events.find(e=>e.kind==='write_off'&&e.source_id===source.id);
  await run('edit_movement',{event_id:writeOff.id,revision:0,quantity:2});
  assert.equal(Number((await state()).ledger.positions.find(p=>p.id===source.id).quantity),1);
  if(process.env.KEYSUITE_TEST_V50202){
    await run('ledger_reserve',{configuration_id:source.configuration_id,position_id:source.id,quantity:1,
      date:'2026-12-12',customer_name:'Fixture Customer',reference:'Original reservation',serials:[]});
    const original=(await state()).ledger.events.find(event=>event.kind==='reserve'&&event.reference==='Original reservation');
    assert(original);
    await run('edit_movement',{event_id:original.id,revision:0,remark:'Edited reservation',po_no:'PO-22'});
    const saved=await state();
    assert.equal(saved.ledger.events.find(event=>event.id===original.id).remark,'Edited reservation');
    const reservation=saved.ledger.reservations.find(row=>row.id===original.reservation_id);
    assert.equal(reservation.po_no,'PO-22');
    assert.equal(reservation.remark,'Edited reservation');
    assert.equal(Number(reservation.quantity),1);
    assert.equal(Number(saved.ledger.positions.find(p=>p.id===source.id).quantity),1);
  }
  if(process.env.KEYSUITE_TEST_V50203){
    await run('ledger_receive',{family:'SO',supplier_id:supplier,date:'2026-12-12',
      rows:[{item_key:so.key,location_id:loc,variant:codes[0],quantity:10,unit_cost_myr:111,selections:{},serials:[]}]});
    const receipt=(await state()).ledger.events.find(x=>x.kind==='receive'&&Number(x.quantity)===10&&x.item_key===so.key);
    const position=(await state()).ledger.positions.find(x=>x.id===receipt.destination_id);
    const balance=async()=>{const row=(await state()).ledger.positions.find(x=>x.id===position.id);
      return [Number(row.quantity),Number(row.reserved),Number(row.quantity)-Number(row.reserved)];};
    assert.deepEqual(await balance(),[10,0,10]);
    const reserve=quantity=>run('ledger_reserve',{configuration_id:position.configuration_id,position_id:position.id,
      quantity,date:'2026-12-12',customer_name:'Fixture Customer',serials:[]});
    const first=await reserve(3);
    assert.deepEqual(await balance(),[10,3,7]);
    const fulfill=(reservation_id,quantity,request_id)=>run('ledger_fulfill',{reservation_id,quantity,request_id,date:'2026-12-12',serials:[]});
    const sameRequest=randomUUID();
    await fulfill(first.reservation_id,2,sameRequest);
    await fulfill(first.reservation_id,2,sameRequest);
    assert.deepEqual(await balance(),[8,1,7]);
    await run('ledger_release',{reservation_id:first.reservation_id});
    assert.deepEqual(await balance(),[8,0,8]);
    const second=await reserve(1);
    await fulfill(second.reservation_id,1,randomUUID());
    assert.deepEqual(await balance(),[7,0,7]);
    const reservations=(await state()).ledger.reservations;
    assert(reservations.find(x=>x.id===first.reservation_id).released_at);
    assert.equal(Number(reservations.find(x=>x.id===second.reservation_id).fulfilled),1);
    console.log('PASS reservation balances 10/0/10 → 10/3/7 → 8/1/7 → 8/0/8, full fulfilment, and idempotent stock-out.');
    const pump=(await state()).catalog.find(i=>i.family==='ES');
    const a=await run('series_option_save',{series_key:'ES',kind:'normal',label:'Fixture Square',prefix:'S'});
    const b=await run('series_option_save',{series_key:'ES',kind:'normal',label:'Fixture Round',prefix:'R'});
    const group=(await state()).options.find(option=>option.id===a.id).group_id;
    const housing=await run('part_save',{series_key:'ES',label:'Fixture Housing',units_per_pump:1,group_ids:[group],normal_quantity_group:group});
    const receive=async(option,qty,cost)=>{await run('ledger_receive',{family:'ES',supplier_id:supplier,date:'2026-12-11',
      rows:[{item_key:pump.key,location_id:loc,quantity:qty,unit_cost_myr:cost,variant:pump.choices[0].code,selections:{[group]:[option]},serials:[]}]});
      const data=await state();return data.ledger.positions.find(row=>data.ledger.lots.find(lot=>lot.id===row.lot_id)?.unit_cost_myr===cost);};
    const donor=await receive(b.id,1,4801),recipient=await receive(a.id,5,4802);
    const selection=position=>({position_id:position.id,source_configuration:position.configuration_id,source_location:loc,
      batch_method:'manual',date:'2026-12-12',quantity:1,serials:[],reason:'Fixture method correction',
      parts:[{part_id:housing.id,part_revision:1,part_quantity:1}]});
    await run('ledger_cannibalise',{...selection(donor),purpose:'spare'});
    const spare=(await state()).missing_components.find(m=>m.part_id===housing.id&&m.purpose==='spare');
    const removed=await run('ledger_cannibalise',{...selection(recipient),purpose:'customer'});
    const count=(await state()).ledger.events.length;
    const replace={...selection(recipient),event_id:removed.event_id,revision:0,cannibalise_mode:'replace',
      part_id:housing.id,part_revision:1,old_option:a.id,new_option:b.id,spare_source:spare.id};
    await run('correct_component_removal',replace);
    let data=await state();
    assert.equal(data.ledger.events.length,count);
    assert.equal(data.ledger.events.find(x=>x.id===removed.event_id).kind,'reconfigure');
    assert.equal(data.missing_components.find(x=>x.id===spare.id).spare_available,0);
    await run('correct_component_removal',{...selection(recipient),event_id:removed.event_id,revision:1,cannibalise_mode:'remove',purpose:'repair'});
    data=await state();
    assert.equal(data.ledger.events.length,count);
    assert.equal(data.ledger.events.find(x=>x.id===removed.event_id).kind,'cannibalise');
    assert.equal(data.missing_components.find(x=>x.id===spare.id).spare_available,1);
    assert.equal(Number(data.ledger.positions.find(x=>x.id===recipient.id).quantity),4);
    console.log('PASS in-place Remove → Replace → Remove correction, donor reconciliation, and stable event count.');
    const newBatch=await receive(a.id,3,4803);
    await run('correct_component_removal',{...selection(newBatch),event_id:removed.event_id,revision:2,
      cannibalise_mode:'remove',purpose:'customer',quantity:2,
      parts:[{part_id:housing.id,part_revision:1,part_quantity:2}]});
    data=await state();
    assert.equal(data.ledger.events.length,count+1);
    assert.equal(Number(data.ledger.positions.find(x=>x.id===recipient.id).quantity),5);
    assert.equal(Number(data.ledger.positions.find(x=>x.id===newBatch.id).quantity),1);
    assert.equal(data.ledger.events.find(x=>x.id===removed.event_id).source_id,newBatch.id);
    assert.equal(data.missing_components.filter(x=>x.removed_event===removed.event_id).length,2);
    console.log('PASS reassignment to a different batch and corrected pump quantity reconcile both positions.');
  }
  await db.exec('reset role');
  const audit=(await db.query("select detail from keystock.audit where action='movement_edited'")).rows;
  assert.equal(audit.length,process.env.KEYSUITE_TEST_V50203?12:process.env.KEYSUITE_TEST_V50202?8:7);
  assert(audit.every(entry=>entry.detail.before.id===entry.detail.after.id));
  await as(db,'viewer','test-links');
  await assert.rejects(run('edit_movement',{event_id:issues[0].id,revision:1,remark:'unauthorised'}),/permission required|Access denied/);
  if(process.env.KEYSUITE_TEST_V50203){
    await owner();
    const before=await state();
    await db.exec('reset role');
    await db.exec(fs.readFileSync(path.join(__dirname,'../ROLLBACK_V50203.sql'),'utf8'));
    await owner();
    const after=await state();
    assert.deepEqual(after.ledger,before.ledger);
    assert.deepEqual(after.spare_movements,before.spare_movements);
    console.log('PASS rollback restores the V5.02.02 API and preserves stock and transaction rows.');
  }
  console.log('PASS shared SO sorting, ES variant catalogue and original prices, ISO retirement, SO receiving, receipt corrections, FIFO/manual duplicate serials, dependency and permission checks, audit, cannibalisation customer and invoice.');
 }finally{await db.close();}
})().catch(error=>{console.error(error.message,error.where||'',error.stack);process.exitCode=1;});

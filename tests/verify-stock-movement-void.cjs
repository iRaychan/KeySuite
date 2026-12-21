'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require(process.env.BHI_PGLITE||'@electric-sql/pglite');
const read=file=>fs.readFileSync(path.join(__dirname,'../supabase',file),'utf8');
const migration=read('migrations/20261221175000_v50215_stock_movement_void.sql');
const rollback=read('rollback_v50215_stock_movement_void_before_use.sql');
const correction=read('migrations/20261221220000_v50215_independent_stock_out_void.sql');
const correctionRollback=read('rollback_v50215_independent_stock_out_void.sql');
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');

async function run(){
 const pg=new PGlite();
 const exec=sql=>pg.exec(sql);
 const rows=async(sql,args)=>(await pg.query(sql,args)).rows;
 try{
  await exec(`
   create role anon; create role authenticated; create schema auth; create schema keystock;
   create function auth.uid() returns uuid language sql as $$ select '${id(1)}'::uuid $$;
   create function public.keysuite_current_company_id() returns text language sql as $$ select current_setting('test.company') $$;
   create function public.keysuite_current_role() returns text language sql as $$ select current_setting('test.role') $$;
   create function public.keysuite_has_access() returns boolean language sql as $$ select true $$;
   create table public.ks_role_permissions(company_id text,role text,permissions jsonb);
   create function keystock.ledger_permissions(text,text) returns jsonb language sql as
      $$ select '{"view_stock":true,"receive_stock":true,"confirm_stock_out":true,"move_stock":true,"reserve_stock":true}'::jsonb $$;
   create function keystock.allowed_family(text) returns boolean language sql as $$ select true $$;
   create function keystock.bsi_in_scope() returns boolean language sql as $$ select false $$;
   create function keystock.bhi_in_scope() returns boolean language sql as $$ select false $$;
   create table keystock.items(company_id text,key text,family text,model text);
   create table keystock.lots(company_id text,id uuid,serialised boolean,unit_cost_myr numeric);
   create table keystock.positions(company_id text,id uuid,lot_id uuid,configuration_id uuid,location_id uuid,quantity numeric check(quantity>=0));
   create table keystock.reservations(company_id text,id uuid,quantity numeric,fulfilled numeric,released_at timestamptz);
   create table keystock.allocations(company_id text,position_id uuid,reservation_id uuid,remaining numeric);
   create table keystock.incomplete_units_v105(company_id text,position_id uuid,closed_at timestamptz);
   create table keystock.receipt_corrections_v105(company_id text,position_id uuid);
   create table keystock.stock_requests(company_id text,id uuid);
   create table keystock.audit(company_id text,actor uuid,action text,detail jsonb);
   create table keystock.stock_events(
     company_id text,id uuid default gen_random_uuid(),request_id uuid,kind text,effective_on date,
     recorded_at timestamptz default now(),item_key text default 'BFI:example',source_id uuid,destination_id uuid,
     reservation_id uuid,return_of uuid,quantity numeric,serials text[] not null default '{}',customer text default '',
     reference text not null default '',
     edit_revision integer default 0,primary key(company_id,id)
   );
   create table keystock.serial_units(company_id text,lot_id uuid,position_id uuid,issued_by_event uuid,serial text,serial_key text);
   create function keystock.ledger_event(c text,req uuid,kind text,d date,src uuid,dest uuid,q numeric,names text[],
     reserve_id uuid,parent uuid,buyer text,reason text,ref text,remark text) returns uuid language sql as $$
     insert into keystock.stock_events(company_id,request_id,kind,effective_on,source_id,destination_id,quantity,
        serials,reservation_id,return_of,customer)
     values(c,req,kind,d,src,dest,q,names,reserve_id,parent,buyer) returning id $$;
   create function keystock.return_stock(c text,req uuid,p jsonb,d date) returns void language plpgsql as $$
   declare e keystock.stock_events; names text[];
   begin
     select * into strict e from keystock.stock_events where company_id=c and id=(p->>'movement_id')::uuid;
     select array_agg(value) into names from jsonb_array_elements_text(p->'serials');
     if not exists(select 1 from keystock.positions where company_id=c and id=e.source_id
       and location_id=(p->>'location_id')::uuid) then raise exception 'Original location unavailable'; end if;
     update keystock.positions set quantity=quantity+e.quantity where company_id=c and id=e.source_id;
     update keystock.serial_units set position_id=e.source_id,issued_by_event=null
       where company_id=c and issued_by_event=e.id and serial=any(names);
     perform keystock.ledger_event(c,req,'return',d,null,e.source_id,e.quantity,coalesce(names,'{}'),
       null,e.id,e.customer,p->>'reason',p->>'reference','');
   end $$;
   create function keystock.release_stock(c text,req uuid,p jsonb,d date) returns void language plpgsql as $$
   declare a keystock.allocations;
   begin
     select * into strict a from keystock.allocations where company_id=c and reservation_id=(p->>'reservation_id')::uuid;
     perform keystock.ledger_event(c,req,'release',d,a.position_id,null,a.remaining,'{}',a.reservation_id,null,'','release','','');
     update keystock.allocations set remaining=0 where company_id=c and reservation_id=a.reservation_id;
     update keystock.reservations set released_at=now() where company_id=c and id=a.reservation_id;
   end $$;
   insert into keystock.items values ('one','BFI:example','BFI','BFI 1-2T');
   set test.company='one'; set test.role='owner';
  `);
  await exec(migration);
  await exec(rollback);
  await exec(migration);
  await exec(correction);
  await exec(correctionRollback);
  await exec(correction);
  async function position(pos,lot,quantity,serialised=false){
   await rows('insert into keystock.lots values($1,$2,$3,450)',['one',id(lot),serialised]);
   await rows('insert into keystock.positions values($1,$2,$3,$4,$5,$6)',['one',id(pos),id(lot),id(99),id(pos+50),quantity]);
  }
  async function event(n,kind,src,dest,qty,serials=[],reservation=null){
   await rows(`insert into keystock.stock_events(company_id,id,request_id,kind,effective_on,source_id,destination_id,quantity,serials,reservation_id)
     values ('one',$1,$2,$3,'2026-12-21',$4,$5,$6,$7,$8)`,
     [id(n),id(n+300),kind,src&&id(src),dest&&id(dest),qty,serials,reservation&&id(reservation)]);
  }
  const voidEvent=async(n,revision=0,request=n+600)=>
   (await rows('select public.keysuite_void_stock_movement_v50215($1,$2,$3) v',[id(n),revision,id(request)]))[0].v;
  const qty=async n=>Number((await rows('select quantity from keystock.positions where id=$1',[id(n)]))[0].quantity);
  const archived=async n=>(await rows('select voided_at,voided_by,void_reversal_id from keystock.stock_events where id=$1',[id(n)]))[0];

  await position(10,11,22,true);
  await event(101,'issue',10,null,1,['SN-001']);
  await event(108,'issue',10,null,1,['SN-002']);
  await rows('insert into keystock.serial_units values ($1,$2,null,$3,$4,$5)',['one',id(11),id(101),'SN-001','sn-001']);
  await rows('insert into keystock.serial_units values ($1,$2,null,$3,$4,$5)',['one',id(11),id(108),'SN-002','sn-002']);
  const snapshot = async n => (await rows('select to_jsonb(e) as doc from keystock.stock_events e where id=$1',[id(n)]))[0].doc;
  const independent=await snapshot(108);
  await exec("set test.role='staff'; set role authenticated");
  await assert.rejects(voidEvent(101),/Delete Stock Movement permission/);
  await exec("reset role; insert into public.ks_role_permissions values ('one','staff',jsonb_build_object('delete_stock_movement','full')); set role authenticated");
  await assert.rejects(voidEvent(101,5),/changed/);
  const out=await voidEvent(101);
  assert.equal((await voidEvent(101,0,991)).already_voided,true);
  await exec('reset role');
  assert.equal(await qty(10),23);
  assert.deepEqual(await snapshot(108),independent);
  assert.equal((await rows("select issued_by_event from keystock.serial_units where serial='SN-002'"))[0].issued_by_event,id(108));
  assert.deepEqual((await rows('select lot_id,configuration_id,location_id from keystock.positions where id=$1',[id(10)]))[0],
    {lot_id:id(11),configuration_id:id(99),location_id:id(60)});
  assert.equal((await archived(101)).voided_by,id(1));
  assert.equal((await archived(101)).void_reversal_id,out.reversal_id);
  assert.equal((await rows("select position_id from keystock.serial_units where serial='SN-001'"))[0].position_id,id(10));
  assert.equal(Number((await rows('select unit_cost_myr from keystock.lots where id=$1',[id(11)]))[0].unit_cost_myr),450);
  await assert.rejects(rows("update keystock.stock_events set customer='Other' where id=$1",[id(101)]),/cannot be changed/);
  await assert.rejects(rows("insert into keystock.stock_events(company_id,kind,return_of) values ('one','return',$1)",[id(101)]),/voided/);

  await position(20,21,5,true);
  await event(102,'receive',null,20,5,['A','B','C','D','E']);
  await rows(`insert into keystock.serial_units select 'one',$1,$2,null,s,lower(s) from unnest(array['A','B','C','D','E']) s`,[id(21),id(20)]);
  const receipt=await voidEvent(102);
  assert.equal(await qty(20),0);
  assert.equal((await rows('select * from keystock.serial_units where issued_by_event=$1 and position_id is null',[receipt.reversal_id])).length,5);

  await position(30,31,5,true);
  await rows('insert into keystock.positions values ($1,$2,$3,$4,$5,2)',['one',id(32),id(31),id(99),id(82)]);
  await event(103,'transfer',30,32,2,['T-A','T-B']);
  await rows(`insert into keystock.serial_units select 'one',$1,$2,null,s,lower(s) from unnest(array['T-A','T-B']) s`,[id(31),id(32)]);
  await voidEvent(103);
  assert.equal(await qty(30),7);
  assert.equal(await qty(32),0);
  assert.equal((await rows('select * from keystock.serial_units where position_id=$1',[id(30)])).length,2);

  await position(40,41,9);
  await rows("insert into keystock.reservations values ('one',$1,2,0,null)",[id(42)]);
  await rows("insert into keystock.allocations values ('one',$1,$2,2)",[id(40),id(42)]);
  await event(104,'reserve',40,null,2,[],42);
  await voidEvent(104);
  assert.equal(await qty(40),9);
  assert.equal(Number((await rows('select remaining from keystock.allocations where reservation_id=$1',[id(42)]))[0].remaining),0);

  await position(50,51,1);
  await event(105,'receive',null,50,5);
  await assert.rejects(voidEvent(105),/Insufficient stock/);
  assert.equal(await qty(50),1);
  assert.equal((await archived(105)).voided_at,null);
  await position(60,61,2);
  await event(106,'issue',60,null,1);
  await event(107,'adjust',null,60,1);
  await assert.rejects(voidEvent(106),/later movement/);
  await assert.rejects(voidEvent(107),/no verified complete reversal/);
  assert.equal(await qty(60),2);
  await position(70,71,22);
  await event(109,'issue',70,null,1);
  await event(110,'issue',70,null,1);
  await rows('update keystock.stock_events set reference=$1 where id=$2',[id(109),id(110)]);
  await assert.rejects(voidEvent(109),/later movement/);
  await rows("update keystock.stock_events set reference='',serials=array['test-sn'] where id=$1",[id(110)]);
  await rows("update keystock.stock_events set serials=array['TEST-SN'] where id=$1",[id(109)]);
  await assert.rejects(voidEvent(109),/later movement/);
  await rows("update keystock.stock_events set serials='{}' where id in ($1,$2)",[id(109),id(110)]);
  await rows("insert into keystock.allocations values ('one',$1,$2,1)",[id(70),id(73)]);
  await assert.rejects(voidEvent(109),/reservation/);
  await rows('delete from keystock.allocations where position_id=$1',[id(70)]);
  await voidEvent(109);
  assert.equal(await qty(70),23);
  await exec("set test.company='another'; set test.role='owner'");
  await assert.rejects(voidEvent(106),/unavailable/);
  assert.equal((await rows("select * from keystock.audit where action='stock_movement_voided'")).length,5);
  // Reverting the function rule preserves existing voids and their audit records.
  await exec(correctionRollback);
  assert.equal((await rows("select * from keystock.audit where action='stock_movement_voided'")).length,5);
  await assert.rejects(exec(rollback),/Stock voids exist/);
  await exec('rollback');
  console.log('PASS: permission, tenant, revision, serialized Stock Out/receipt/transfer, reservation release, valuation, duplicate protection, conflicts, audit and before-use rollback.');
 }finally{await pg.close();}
}
run().catch(error=>{console.error(error.stack);process.exitCode=1;});

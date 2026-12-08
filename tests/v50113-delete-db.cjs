'use strict';
const {PGlite}=require('@electric-sql/pglite');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const migrations=path.join(__dirname,'../supabase/migrations');
const source=part=>fs.readFileSync(path.join(migrations,fs.readdirSync(migrations).find(file=>file.includes(part))),'utf8');

(async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
   create role anon;
   create role authenticated;
   create table ks_user_access(email text,company_id text,active boolean,role text);
   insert into ks_user_access values ('owner','c',true,'owner'),('staff','c',true,'staff'),('viewer','c',true,'viewer');
   create table ks_role_permissions(company_id text,role text,permissions jsonb);
   insert into ks_role_permissions values ('c','staff','{"delete_quotation_history":"full"}');
   create function keysuite_current_email() returns text language sql stable as $$ select current_setting('fixture.email',true) $$;
   create function keysuite_current_company_id() returns text language sql stable as $$ select 'c'::text $$;
   create function keysuite_permission_level(text) returns text language sql stable as $$ select case public.keysuite_current_email() when 'owner' then 'full' else 'own' end $$;
   create table ks_quotations(company_id text, id text primary key, quotation_no text, quote_data jsonb, updated_at timestamptz);
   create table ks_quotation_archive_v409(company_id text,logical_id text,quotation_no text,quote_data jsonb,updated_at timestamptz,primary key(company_id,logical_id));
   create table ks_quotation_reuse_pool_v50004(company_id text,calendar_year int,running_number int,original_reference text,
     deletion_logical_id text,deleted_by_email text,deleted_at timestamptz,status text,allocated_reference text,
     allocated_logical_id text,allocated_by_email text,allocated_at timestamptz,primary key(company_id,calendar_year,running_number));
  `);
  await db.exec(source('_v50087_quotation_history'));
  const legacy=source('_v50004_ks06_reuse_deleted_quotation_numbers')+'\n'+source('_v50004_ks06_owner_delete_reuse_queue');
  for(const name of ['keysuite_v50004_used_quotation_runnings','keysuite_delete_quotation_v42502']){
   const start=legacy.indexOf('create or replace function public.'+name+'(');
   assert(start>=0);
   const end=legacy.indexOf('$$;',legacy.indexOf('as $$',start)+5);
   await db.exec(legacy.slice(start,end+3));
  }
  await db.exec(source('_v50113_quotation_delete_by_id'));
  await db.exec('grant execute on function public.keysuite_delete_quotation_v42502(text,text,text,text) to authenticated');
  await db.exec(`
   insert into ks_quotations
     select 'c','bulk-'||i,'A-2612-'||lpad(i::text,4,'0'),jsonb_build_object('id','bulk-'||i,'createdByEmail','owner','date','2026-12-08','items',jsonb_build_array(jsonb_build_object('description',repeat(md5(i::text),400)))),now()
     from generate_series(1,9000) i;
   insert into ks_quotations values
     ('c','base','A-2612-9001','{"id":"base","createdByEmail":"owner"}',now()),
     ('c','r1','A-2612-9001-R1','{"id":"r1","createdByEmail":"owner"}',now()),
     ('c','r2','A-2612-9001-R2','{"id":"r2","createdByEmail":"owner"}',now()),
     ('c','staff-id','A-2612-9002','{"id":"staff-id","createdByEmail":"staff"}',now()),
     ('z','other-company','A-2612-9001-R1','{"id":"r1","createdByEmail":"owner"}',now());
   insert into ks_quotation_archive_v409 values ('c','r1','A-2612-9001-R1','{"id":"r1","createdByEmail":"owner"}',now());
   analyze ks_quotations; analyze ks_quotation_history_v50087;
   set role authenticated;
   select set_config('fixture.email','owner',false);
  `);
  const measure=async(name,args)=>{
   const started=performance.now();
   const {rows}=await db.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args);
   return {ms:Math.round((performance.now()-started)*10)/10,result:rows[0].result};
  };
  const before=await measure('keysuite_delete_quotation_v42502',['c','bulk-1','bulk-1','A-2612-0001']);
  const after=await measure('keysuite_delete_quotation_v50113',['c','bulk-2','A-2612-0002']);
  assert.equal(before.result,1);assert.equal(after.result,1);
  assert.equal((await measure('keysuite_delete_quotation_v50113',['c','r1','A-2612-9001-R1'])).result,2);
  assert.equal((await measure('keysuite_history_has_quote_v50113',['c','r1','A-2612-9001-R1'])).result,false);
  assert.equal((await measure('keysuite_history_has_quote_v50113',['c','r2','A-2612-9001-R2'])).result,true);
  assert.equal((await measure('keysuite_delete_quotation_v50113',['c','base','A-2612-9001-R2'])).result,0);
  await db.exec("select set_config('fixture.email','viewer',false)");
  await assert.rejects(()=>measure('keysuite_delete_quotation_v50113',['c','staff-id','A-2612-9002']),/not allowed/);
  await db.exec("select set_config('fixture.email','staff',false)");
  assert.equal((await measure('keysuite_delete_quotation_v50113',['c','staff-id','A-2612-9002'])).result,1);
  await db.exec('reset role');
  assert.deepEqual((await db.query("select running_number,deleted_by_email from ks_quotation_reuse_pool_v50004 order by running_number")).rows,
    [{running_number:1,deleted_by_email:'owner'},{running_number:2,deleted_by_email:'owner'}]);
  assert.equal((await db.query("select count(*)::int as n from ks_quotations where company_id='z' or id in ('base','r2')")).rows[0].n,3);
  const plan=await db.query("explain select source,storage_id from ks_quotation_history_v50087 where company_id='c' and logical_id='r2' and reference_key='A-2612-9001-R2'");
  assert.match(JSON.stringify(plan.rows),/ks_qh50113_logical_lookup/);
  await db.exec(fs.readFileSync(path.join(__dirname,'../ROLLBACK_V50113_QUOTATION_DELETE.sql'),'utf8'));
  console.log(JSON.stringify({fixtureRows:9005,legacyMs:before.ms,byIdMs:after.ms,plan:plan.rows,verified:'Owner, delegated Staff, denied Staff, isolated revision, audit, number reuse, rollback'}));
 }finally{await db.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

'use strict';

// Run with the read-only production catalogue metadata fixture, which contains
// function definitions and column types only. All tenant and inventory rows are synthetic.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {PGlite}=require('@electric-sql/pglite');
const fixture=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const migration=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261230210000_v50228_complete_pumps_and_valuation.sql'),'utf8');

async function main(){
  const db=new PGlite();
  const exec=sql=>db.exec(sql);
  const query=async (sql,params)=> (await db.query(sql,params)).rows;
  const tables=new Map();
  for(const column of fixture.columns){
    const table=column.nspname+'.'+column.relname;
    if(!tables.has(table))tables.set(table,[]);
    tables.get(table).push(column.attname+' '+column.typ);
  }
  await exec(`
    create schema auth;
    create schema keystock;
    create schema keysuite_staff;
    create role anon;
    create role authenticated;
    create role service_role;
    set check_function_bodies=off;
    create table auth.users (id uuid,email text,deleted_at timestamptz);
    create table public.ks_user_access (company_id text,email text,role text,active boolean);
    create table public.ks_oem_brands (id uuid,company_id text,brand_name text,active boolean,brand_key text,brand_type text);
    create table public.ks_oem_brand_family_map (company_id text,brand_id uuid,master_family text,active boolean);
    create table public.ks_customers (id uuid,company_id text,status text,staff_pricing_mode text,staff_pricing_profile_id uuid);
    create table public.ks_customer_brand_price_preference_v41710 (company_id text,customer_id text,selection jsonb);
    create table keysuite_staff.profiles (company_id text,id uuid,user_id uuid);
    create function keysuite_staff.oem_price_groups() returns text[] language sql stable as $$select array[]::text[]$$;
    create table public.ks_user_selection_scope_v41706 (company_id text,email text,selection_scope jsonb);
    create table public.ks_role_permissions (company_id text,role text,permissions jsonb);
    create table public.ks_products_gws (id text,model text,series_code text,pressure_bar numeric,status text);
    create table public.ks_bfia_models (id text,model text);
    create table public.ks_bdx_models (id text,model text);
    create table public.ks_bdx_configurations (model_id text,phase integer);
    create table public.ks_dp_models (id text,family text,model text,phase integer,configuration text);
    create table public.ks_bhi_skus (id text,model text,phase text);
    create table public.ks_brh_models (id text,model text);
    create table keystock.allocations (company_id text,position_id uuid,remaining numeric);
    create table keystock.v50227_function_baseline (signature text,installed_ddl text);
    create function auth.uid() returns uuid language sql stable as
      $$select '00000000-0000-0000-0000-000000000001'::uuid$$;
    create function auth.jwt() returns jsonb language sql stable as
      $$select jsonb_build_object('email',current_setting('test.email'))$$;
    create function public.keysuite_has_access() returns boolean language sql stable as $$select true$$;
    create function public.keysuite_current_company_id() returns text language sql stable as $$select 'tenant'::text$$;
    create function public.keysuite_current_role() returns text language sql stable as $$select current_setting('test.role')$$;
    create function public.keysuite_permission_level_textid_v40401(text) returns text language sql stable as
      $$select case when $1 in ('manage_price_list','create_quotations') and public.keysuite_current_role()<>'owner'
        then 'none' else 'full' end$$;
    create function public.keysuite_can_view_costing_breakdown_v50031() returns boolean language sql stable as
      $$select public.keysuite_current_role()='owner'$$;
    create function keystock.ledger_permissions(text,text) returns jsonb language sql stable as
      $$select jsonb_build_object('view_stock',true,'view_stock_cost',$2='owner')$$;
    create function keystock.catalogue_before_v50215_bhi()
      returns table(key text,family text,model text,brand text,choices jsonb) language sql stable as
      $$values ('CHC_G2:CHCP0316','CHC_G2','CHC 45-10-2','B.G.Reich','[]'::jsonb)$$;
    create function keystock.bfia_in_scope() returns boolean language sql stable as $$select false$$;
    create function keystock.bsi_cost_has_stock(jsonb) returns boolean language sql stable as $$select false$$;
    create function keystock.bsi_can_stock_cost(text) returns boolean language sql stable as $$select false$$;
    create function keystock.quote_cost_scope_v50218(jsonb,text) returns boolean language sql stable as $$select false$$;
    create function keystock.quote_public_value_v50218(jsonb,boolean) returns jsonb language sql stable as $$select $1$$;
    create function keystock.bdx_in_scope() returns boolean language sql stable as $$select false$$;
    create function keystock.brh_in_scope() returns boolean language sql stable as $$select false$$;
    create function keystock.dp_in_scope(text) returns boolean language sql stable as $$select false$$;
    create function keystock.retained_available_v50117(text,uuid) returns numeric language sql stable as $$select 0::numeric$$;
    create function keystock.validate_selections(text,text,jsonb) returns void language plpgsql as $$begin end$$;
  `);
  for(const [table,columns] of tables)await exec(`create table ${table} (${columns.join(',')});`);
  await exec(`
    alter table keystock.items add unique(company_id,key);
    alter table keystock.configurations alter column id set default gen_random_uuid(),
      add unique(company_id,item_key,selections,variant);
    alter table public.ks_horizontal_pump_models alter column max_pressure set not null,
      add constraint pump_family_v50227 check (family is not null);
    alter table public.ks_horizontal_pump_configurations add constraint pump_slot_v50227 check (phase is not null);
    alter table public.ks_horizontal_pump_rates add constraint pump_rate_family_v50227 check (family is not null);
    insert into public.ks_horizontal_pump_configurations(family,model_id,phase)
      select f, f||i,1 from (values ('BGH',75),('BGCH',1),('BSW-G',12),('BWO',13),
        ('DIVERTRON',2),('SLJ',2),('SLK',8),('DRAINAGE',6)) scope(f,n),lateral generate_series(1,n) s(i);
    insert into public.ks_oem_brands values ('00000000-0000-0000-0000-000000000002','tenant','B.G.Reich',true);
    insert into public.ks_user_selection_scope_v41706 values
      ('tenant','wildcard@example.test','{"keys":["00000000-0000-0000-0000-000000000002|*"]}'),
      ('tenant','limited@example.test','{"keys":["00000000-0000-0000-0000-000000000002|BPF"]}');
    insert into public.ks_role_permissions values ('tenant','staff','{"view_stock_summary":"full"}');
  `);
  for(const {signature,ddl,acl} of fixture.functions){
    await exec(ddl);
    await exec(`revoke all on function ${signature} from public,anon,authenticated,service_role;`);
    for(const role of ['authenticated','service_role'])
      if(acl?.includes(role+'=X/'))await exec(`grant execute on function ${signature} to ${role};`);
  }
  await exec(`
    insert into keystock.v50227_function_baseline
    select signature,pg_get_functiondef(to_regprocedure(signature)) from (values
      ('keystock.catalog()'),('keystock.category_rule_v50089(text,text,jsonb,text)'),
      ('keystock.dp_check_commercial(jsonb,text,text)'),('keystock.horizontal_pump_check_commercial(jsonb,jsonb,text,text,text)'),
      ('keystock.horizontal_pump_configuration_guard()'),('keystock.horizontal_pump_family_visible(text)'),
      ('keystock.horizontal_pump_in_scope(text)'),('keystock.receipt_configuration_v102(text,text,jsonb,text)'),
      ('keystock.stock_audit_assembly_value(jsonb,jsonb,jsonb,text,text,boolean)'),
      ('keysuite_staff.account_price_keys(text,uuid)'),('keysuite_staff.customer_price_access(text,text)'),
      ('public.keysuite_quick_stock_v50210(text[])')) definitions(signature);
    alter table public.ks_horizontal_pump_configurations enable row level security;
    create policy catalogue_scope on public.ks_horizontal_pump_configurations to authenticated
      using (keystock.horizontal_pump_in_scope(family));
    grant select on public.ks_horizontal_pump_configurations to authenticated;
    grant usage on schema auth,keystock to authenticated;
    create trigger fixture_configuration_guard before insert or update on keystock.configurations
      for each row execute function keystock.horizontal_pump_configuration_guard();
  `);
  // Match production DDL validation. Only the synthetic fixture setup may skip it.
  await exec('set check_function_bodies=on');
  await exec(migration);
  const counts=async (role,email)=>{
    await query("select set_config('test.role',$1,false),set_config('test.email',$2,false)",[role,email]);
    await exec('set role authenticated');
    try{
      const filter="array['BKP-A','BPF','BSS','JET']";
      return [(await query("select count(*)::integer as n from public.ks_horizontal_pump_configurations where family=any("+filter+")"))[0].n,
        (await query("select public.keysuite_quick_stock_v50210("+filter+") as stock"))[0].stock
          .reduce((n,row)=>n+row.catalogue_variants.length,0)];
    }finally{await exec('reset role');}
  };
  assert.deepEqual(await counts('owner','owner@example.test'),[41,41]);
  assert.deepEqual(await counts('staff','wildcard@example.test'),[41,41]);
  assert.deepEqual(await counts('staff','limited@example.test'),[6,6]);
  assert.deepEqual(await counts('staff','none@example.test'),[0,0]);
  await counts('owner','owner@example.test');
  const receipt=async (model,variant)=> (await query(
    "select keystock.receipt_configuration_v102('tenant',$1,'{}'::jsonb,$2) as id",[model,variant]))[0].id;
  const bss=await receipt('BSS:bss-g200','BSS:MA');
  assert.equal(await receipt('BSS:bss-g200','BSS:MA'),bss);
  await assert.rejects(receipt('BSS:bss-g200','BSS:M'),/exact pump phase/);
  await assert.rejects(receipt('CHC_G2:CHCP0316','CHC'),/retired/);
  await counts('staff','limited@example.test');
  await assert.rejects(receipt('BSS:bss-g200','BSS:MA'),/outside your stock authority/);
  await counts('owner','owner@example.test');
  await query(`
    insert into keystock.lots(company_id,id,supplier_id,supplier,unit_cost_myr) values
      ('tenant','00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000020','Supplier A',3200),
      ('tenant','00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000021','Supplier A',3500),
      ('tenant','00000000-0000-0000-0000-000000000012',null,null,null)
  `);
  await query(`
    insert into keystock.positions(company_id,id,lot_id,configuration_id,quantity)
      values ('tenant',gen_random_uuid(),'00000000-0000-0000-0000-000000000010',$1,2),
             ('tenant',gen_random_uuid(),'00000000-0000-0000-0000-000000000011',$1,3),
             ('tenant',gen_random_uuid(),'00000000-0000-0000-0000-000000000012',$1,1)
  `,[bss]);
  const report=async()=>{
    await exec('set role authenticated');
    try{return (await query("select public.keysuite_stock_reporting_v50205('valuation') as report"))[0].report;}
    finally{await exec('reset role');}
  };
  const full=await report();
  assert.deepEqual(full.series.find(row=>row.family==='BSS'),{family:'BSS',quantity:6,value:16900,unvalued_quantity:1});
  assert.equal(full.suppliers.length,3);
  assert.equal(full.suppliers.filter(row=>row.label==='Supplier A').length,2);
  assert.equal(full.suppliers.find(row=>row.id==='unassigned').quantity,1);
  assert.deepEqual(full.details.map(row=>[row.model,Number(row.cost),row.quantity]),
    [['BSS G200MA',3200,2],['BSS G200MA',3500,3],['BSS G200MA',0,1]]);
  assert.equal(full.details.find(row=>row.quantity===1).cost,null);
  await counts('staff','wildcard@example.test');
  const hidden=await report();
  assert.equal(hidden.series.find(row=>row.family==='BSS').value,null);
  assert.deepEqual(hidden.details,[]);
  await counts('staff','limited@example.test');
  const scoped=await report();
  assert.equal(scoped.series.some(row=>row.family==='BSS'),false);
  assert.deepEqual(scoped.suppliers,[]);
  assert.equal((await query("select has_function_privilege('anon','public.keysuite_stock_reporting_v50205(text)','EXECUTE') allowed"))[0].allowed,false);
  console.log('PASS exact migration on installed function snapshots, synthetic authenticated scope, exact receipt identity and valuation RPC with restricted costs');
  await db.close();
}

main().catch(error=>{console.error(error.message,error.where??'',error.query?.slice(0,800)??'');process.exitCode=1;});

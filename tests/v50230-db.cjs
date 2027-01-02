'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {PGlite} = require('@electric-sql/pglite');
const fixture = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const migration = fs.readFileSync(process.argv[3] || path.join(__dirname,
  '../supabase/migrations/20270101210000_v50230_bpt_bmb_hsc.sql'), 'utf8');
const ident = name => '"' + name.replaceAll('"', '""') + '"';
const owner = '00000000-0000-0000-0000-000000000001';
const brand = '00000000-0000-0000-0000-000000000002';
const customer = '00000000-0000-0000-0000-000000000003';
const key = family => brand+'|'+family;
const quote = text => "'"+String(text).replaceAll("'", "''")+"'";

async function test(){
  const db = new PGlite();
  const exec = sql => db.exec(sql);
  const query = async (sql,params) => (await db.query(sql,params)).rows;
  const one = async (sql,params) => Object.values((await query(sql,params))[0])[0];
  await exec(`
    create schema auth; create schema keystock; create schema keysuite_staff;
    create schema supabase_migrations;
    create table supabase_migrations.schema_migrations(version text primary key,name text);
    insert into supabase_migrations.schema_migrations values ('20261231132719','v50229_brand_mapping_bwd');
    create role anon; create role authenticated; create role service_role;
    grant usage on schema keystock to authenticated;
    set check_function_bodies=off;
    create table auth.users (id uuid,email text,deleted_at timestamptz);
    create table public.ks_user_access (company_id text,email text,role text,active boolean);
    create table public.ks_oem_brands (id uuid,company_id text,brand_name text,active boolean,brand_key text,brand_type text);
    create table public.ks_oem_brand_family_map (id uuid primary key,company_id text,brand_id uuid,
      master_family text,master_series text,selling_series text,active boolean,updated_at timestamptz);
    create table public.ks_oem_brand_series (company_id text,brand_id uuid,product_group text,
      brand_series text,active boolean,updated_at timestamptz);
    create table public.ks_customers (id uuid,company_id text,status text,staff_pricing_mode text,staff_pricing_profile_id uuid);
    create table public.ks_customer_brand_price_preference_v41710 (company_id text,customer_id text,selection jsonb);
    create table public.ks_user_selection_scope_v41706 (company_id text,email text,selection_scope jsonb);
    create table keysuite_staff.profiles (company_id text,id uuid,user_id uuid);
    create function auth.uid() returns uuid language sql stable as $$select '${owner}'::uuid$$;
    create function auth.jwt() returns jsonb language sql stable as $$select '{"email":"synthetic@example.test"}'::jsonb$$;
    create function public.keysuite_has_access() returns boolean language sql stable as $$select true$$;
    create function public.keysuite_current_company_id() returns text language sql stable as $$select 'synthetic-tenant'::text$$;
    create function public.keysuite_current_role() returns text language sql stable as $$select current_setting('fixture.role')$$;
    create function public.keysuite_permission_level_textid_v40401(text) returns text language sql stable as
      $$select case when $1='use_product' or public.keysuite_current_role()='owner' then 'full' else 'none' end$$;
    create function public.keysuite_can_view_costing_breakdown_v50031() returns boolean language sql stable as
      $$select public.keysuite_current_role()='owner'$$;
    create function public.keysuite_permission_level(text) returns text language sql stable as
      $$select public.keysuite_permission_level_textid_v40401($1)$$;
    create function keystock.ledger_permissions(text,text) returns jsonb language sql stable as $$select '{"view_stock":true}'::jsonb$$;
    create function keystock.bfia_in_scope() returns boolean language sql stable as $$select false$$;
    create function keystock.bdx_in_scope() returns boolean language sql stable as $$select false$$;
    create function keystock.brh_in_scope() returns boolean language sql stable as $$select false$$;
    create function keystock.dp_in_scope(text) returns boolean language sql stable as $$select false$$;
    create function keystock.bsi_cost_has_stock(jsonb) returns boolean language sql stable as
      $$select coalesce($1#>>'{pricingSource,currency}'='STOCK',false)$$;
    create function keystock.bsi_can_stock_cost(text) returns boolean language sql stable as
      $$select current_setting('fixture.stock_cost',true)='enabled'$$;
    create function keystock.quote_public_value_v50218(jsonb,boolean) returns jsonb language sql stable as $$select $1-'protected'$$;
    create function keystock.validate_selections(text,text,jsonb) returns void language plpgsql as $$begin end$$;
    create function keystock.catalog_before_hsc()
      returns table(key text,family text,model text,brand text,choices jsonb)
      language sql stable as $$select null::text,null::text,null::text,null::text,null::jsonb where false$$;
  `);
  const columns = new Map();
  for(const c of fixture.columns){
    const relation = c.schema+'.'+c.relation;
    if(!columns.has(relation))columns.set(relation, []);
    columns.get(relation).push(ident(c.column)+' '+c.type);
  }
  for(const [relation, list] of columns)await exec('create table '+relation+' ('+list.join(', ')+')');
  for(const index of fixture.indexes)await exec('alter table keystock.'+index.relation+
    ' add constraint '+ident(index.name)+' '+index.def);
  await exec('alter table keystock.configurations alter column id set default gen_random_uuid()');
  for(const table of fixture.tableMeta){
    const columns = table.cols.map(c => ident(c.column)+' '+c.type+
      (c.default && !c.default.startsWith('keysuite_')?' default '+c.default:
        c.column==='company_id'?' default public.keysuite_current_company_id()':'')+
      (c.required?' not null':''));
    await exec('create table public.'+table.relname+' ('+columns.join(', ')+')');
  }
  for(const table of fixture.tableMeta){
    for(const c of table.constraints.filter(c=>!c.def.startsWith('FOREIGN KEY')))
      await exec('alter table public.'+table.relname+' add constraint '+ident(c.name)+' '+c.def);
  }
  for(const table of fixture.tableMeta){
    for(const c of table.constraints.filter(c=>c.def.startsWith('FOREIGN KEY')))
      await exec('alter table public.'+table.relname+' add constraint '+ident(c.name)+' '+c.def);
  }
  for(const r of fixture.functions.filter(r=>!r.signature.startsWith('keystock.validate_selections(')))await exec(r.def);
  await exec(`
    create function keystock.catalogue_before_v50215_bhi()
      returns table(key text,family text,model text,brand text,choices jsonb)
      language sql stable as $$select * from keystock.catalogue_before_v50120()$$;
    create or replace function keystock.receipt_configuration_before_v50215_bhi(c text,k text,sels jsonb,requested_variant text)
      returns uuid language plpgsql as $$
      declare src record; configuration_id uuid;
      begin
        select * into strict src from keystock.catalog() where key=k;
        if not exists(select 1 from jsonb_array_elements(src.choices) v where v->>'code'=requested_variant)
          then raise exception 'Invalid material and seal configuration'; end if;
        insert into keystock.items(company_id,key,family,model,brand)
          values(c,k,src.family,src.model,src.brand) on conflict do nothing;
        insert into keystock.configurations(company_id,item_key,selections,variant)
          values(c,k,sels,requested_variant) on conflict do nothing;
        select id into strict configuration_id from keystock.configurations
          where company_id=c and item_key=k and selections=sels and variant=requested_variant;
        return configuration_id;
      end $$;
    create trigger horizontal_pump_configuration_guard before insert or update on keystock.configurations
      for each row execute function keystock.horizontal_pump_configuration_guard();
    create trigger horizontal_pump_event_guard before insert or update on keystock.stock_events
      for each row execute function keystock.horizontal_pump_event_guard();
    set fixture.role='owner';
    insert into auth.users values ('${owner}','synthetic@example.test',null);
    insert into public.ks_oem_brands values ('${brand}','synthetic-tenant','B.G.Reich',true,'bgr','master');
    insert into public.ks_user_access values ('synthetic-tenant','synthetic@example.test','owner',true);
    insert into public.ks_customers values ('${customer}','synthetic-tenant','active',null,null);
    insert into public.ks_user_selection_scope_v41706 values ('synthetic-tenant','synthetic@example.test','{"keys":[]}');
  `);
  for(const table of fixture.tableMeta){
    if(table.relrowsecurity)await exec('alter table public.'+table.relname+' enable row level security');
    for(const p of table.policies||[])await exec('create policy '+ident(p.policyname)+' on public.'+table.relname+
      ' for '+p.cmd+' to '+p.roles.map(ident).join(', ')+(p.qual?' using ('+p.qual+')':'')+
      (p.with_check?' with check ('+p.with_check+')':''));
    if(table.relacl?.includes('authenticated='))await exec('grant '+
      (table.relacl.includes('authenticated=arw')?'select, insert, update':'select')+' on public.'+table.relname+' to authenticated');
  }
  for(const [table,records] of [['ks_horizontal_pump_models',fixture.horizontal],
    ['ks_horizontal_pump_configurations',fixture.slots],['ks_hsc_catalogue',fixture.hsc]]){
    const cols=Object.keys(records[0]);
    await db.query('insert into public.'+table+' ('+cols.map(ident).join(',')+') select '+
      cols.map(ident).join(',')+' from jsonb_populate_recordset(null::public.'+table+',$1::jsonb)',[JSON.stringify(records)]);
  }
  const aclSnapshot = () => query(`select oid::regprocedure::text as signature,proacl,proowner,prosecdef
    from pg_proc where pronamespace in ('keystock'::regnamespace,'keysuite_staff'::regnamespace,'public'::regnamespace)
    order by 1`);
  const before = await aclSnapshot();
  const verification = name => fs.readFileSync(path.join(__dirname,'../supabase',name+'_v50230.sql'),'utf8');
  const [preflight]=await query(verification('preflight'));
  assert.equal(preflight.constraints_ok,true);
  assert.equal(Object.values(preflight.function_checks).every(check=>check.definition),true);
  await assert.rejects(exec(migration.replace(/commit;\s*$/i,'select 1/0; commit;')),/division by zero/);
  await exec('rollback');
  assert.equal(await one("select count(*) from public.ks_horizontal_pump_models where family='BMB'"),0);
  assert.equal(await one('select count(*) from public.ks_hsc_catalogue'),63);
  assert.equal(await one("select count(*) from information_schema.columns where table_name='ks_horizontal_pump_models' and column_name='capacity_l'"),0);
  assert.deepEqual(await aclSnapshot(),before);
  await exec(migration);
  assert.deepEqual(await aclSnapshot(),before);
  await exec("insert into supabase_migrations.schema_migrations values ('20270101210000','v50230_bpt_bmb_hsc')");
  const [postflight]=await query(verification('verify'));
  assert.equal(Object.values(postflight.function_checks).every(check=>check.definition),true);
  for(const field of ['catalogue_policy_digest','stock_trigger_digest','prior_configuration_digest',
    'prior_hsc_catalogue_digest','prior_model_digest','prior_pump_price_digest','prior_hsc_price_digest','brand_mapping_digest'])
    assert.equal(postflight[field],preflight[field],field);
  assert.equal(postflight.new_catalogue.length,32);
  assert.equal(postflight.new_hsc_models.length,4);
  assert.equal(postflight.new_source_prices,0);
  await assert.rejects(exec(migration),/function drift/);
  await exec('rollback');
  const counts=await query("select family,count(*) n from public.ks_horizontal_pump_configurations where family in ('BPT','BMB') group by family order by family");
  assert.deepEqual(counts,[{family:'BMB',n:27},{family:'BPT',n:5}]);
  assert.equal(await one("select count(*) from public.ks_horizontal_pump_models where family='BMB'"),14);
  assert.equal(await one("select count(*) from public.ks_horizontal_pump_models where family='BPT' and kw is null and hp is null and capacity_l>0"),5);
  assert.equal(await one("select count(*) from public.ks_horizontal_pump_configurations where family='BMB' and phase=1"),13);
  assert.equal(await one("select count(*) from public.ks_horizontal_pump_rates where family in ('BMB','BPT')"),0);
  assert.equal(await one("select count(*) from public.ks_horizontal_pump_prices where family in ('BMB','BPT')"),0);
  assert.equal(await one("select count(*) from public.ks_hsc_catalogue"),67);
  assert.equal(await one("select sum(jsonb_array_length(choices))::int from keystock.catalog() where key in ('HSC:hsc-150-38','HSC:hsc-200-30','HSC:hsc-200-38','HSC:hsc-250-30')"),24);
  assert.equal(await one("select cardinality(keysuite_staff.oem_price_groups())"),43);
  assert.equal(await one("select keysuite_staff.account_price_keys('synthetic-tenant',$1::uuid) ?& array[$2,$3]",[owner,key('BPT'),key('BMB')]),true);
  await exec("set role authenticated");
  assert.equal(await one("select count(*) from public.ks_horizontal_pump_models where family='BMB'"),14);
  await exec('reset role');
  const quick = await one("select public.keysuite_quick_stock_v50210(array['BMB','BPT','HSC'])");
  assert.equal(quick.filter(row=>row.family==='BPT'&&row.catalogue_variants[0]==='BPT:SKU').length,5);
  const threeOnly=quick.find(row=>row.model==='BMB 25G7-3');
  assert.deepEqual(threeOnly.catalogue_variants,['BMB:T']);
  const receive = (model,variant) => one("select keystock.receipt_configuration_v102('synthetic-tenant',$1,'{}',$2)",[model,variant]);
  const first = await receive('BPT:bpt-24lx','BPT:SKU');
  assert.equal(await receive('BPT:bpt-24lx','BPT:SKU'),first);
  const bmbM=await receive('BMB:bmb-40g3-1.8','BMB:M');
  const bmbT=await receive('BMB:bmb-40g3-1.8','BMB:T');
  assert.notEqual(bmbM,bmbT);
  await assert.rejects(receive('BMB:bmb-25g7-3','BMB:M'),/exact catalogue configuration/);
  await assert.rejects(receive('BPT:bpt-24lx','BPT:1Ph'),/exact catalogue configuration/);
  assert.ok(await receive('HSC:hsc-150-38','CI / SS / SS / MS'));
  const position='00000000-0000-0000-0000-000000000004';
  await query("insert into keystock.positions(company_id,id,configuration_id,quantity) values ('synthetic-tenant',$1,$2,5)",[position,bmbT]);
  await query("insert into keystock.allocations(company_id,position_id,remaining) values ('synthetic-tenant',$1,2)",[position]);
  const stocked=(await one("select public.keysuite_quick_stock_v50210(array['BMB'])")).find(r=>r.model==='BMB 40G3-1.8');
  assert.deepEqual(stocked.configurations.map(({variant,total,reserve,on_hand})=>[variant,total,reserve,on_hand]),
    [['BMB:M',0,0,0],['BMB:T',5,2,3]]);
  const oem='00000000-0000-0000-0000-000000000005';
  await query("insert into public.ks_oem_brands values ($1,'synthetic-tenant','Fixture OEM',true,'fixture-oem','oem')",[oem]);
  const mapping={id:'00000000-0000-0000-0000-000000000006',brand_id:oem,price_group_code:'BPT',
    master_series:'BPT',selling_series:'OEM Tank',brand_series:'OEM Tank'};
  for(const family of ['BPT','BMB','HSC','DRAINAGE','BWD']){
    const saved=await one('select public.keysuite_save_oem_series_mapping_v41503($1::jsonb)',
      [JSON.stringify({...mapping,price_group_code:family,master_series:family})]);
    assert.equal(saved.price_group_code,family);
  }
  await exec(`insert into public.ks_customer_brand_price_preference_v41710 values
    ('synthetic-tenant','${customer}','{"price_keys":["${key('BPT')}","${key('BMB')}"]}')`);
  const source={product_family:'BPT',product_id:'bpt-24lx',variant:'BPT:SKU',stock_variant:'BPT:SKU',
    v41413_price_group_code:'BPT',model:'BPT 24LX',v391_brand_id:brand,customer_id:customer};
  const verifyCommercial = (override,family='BPT') => query(
    "select keystock.horizontal_pump_check_commercial('{}',$1::jsonb,'synthetic-tenant',$2,$3)",
    [JSON.stringify({...source,...override}),customer,family]);
  await verifyCommercial({});
  await verifyCommercial({product_family:'BMB',product_id:'bmb-40g3-1.8',variant:'BMB:M',stock_variant:'BMB:M',
    v41413_price_group_code:'BMB',model:'BMB 40G3-1.8M',pump_material:'CI / CI / CS',motor_phase:'1Ph'},'BMB');
  await assert.rejects(verifyCommercial({motor_phase:'1Ph'}),/customer pricing access is invalid/);
  await assert.rejects(query("select keystock.horizontal_pump_check_commercial($1::jsonb,$2::jsonb,'synthetic-tenant',$3,'BPT')",
    [JSON.stringify({pricingSource:{currency:'STOCK'}}),JSON.stringify(source),customer]),/customer pricing access is invalid/);
  await exec("set fixture.stock_cost='enabled'");
  await query("select keystock.horizontal_pump_check_commercial($1::jsonb,$2::jsonb,'synthetic-tenant',$3,'BPT')",
    [JSON.stringify({pricingSource:{currency:'STOCK'}}),JSON.stringify(source),customer]);
  await exec("update public.ks_customer_brand_price_preference_v41710 set selection='{}'");
  await assert.rejects(verifyCommercial({}),/customer pricing access is invalid/);
  await exec(`set fixture.role='staff'; update public.ks_user_access set role='staff';
    update public.ks_user_selection_scope_v41706 set selection_scope='{"keys":["${key('BGH')}"]}'`);
  assert.equal(await one("select count(*) from keystock.catalog() where family in ('BMB','BPT')"),0);
  await assert.rejects(receive('BPT:bpt-24lx','BPT:SKU'),/outside your stock authority/);
  await assert.rejects(exec("insert into keystock.stock_events(company_id,item_key) values ('synthetic-tenant','BPT:bpt-24lx')"),/outside your stock authority/);
  await exec(`update public.ks_user_selection_scope_v41706 set selection_scope='{"keys":["${brand}|*"]}'`);
  assert.equal(await one("select count(*) from keystock.catalog() where family in ('BMB','BPT')"),19);
  assert.equal(await one("select keysuite_staff.account_price_keys('synthetic-tenant',$1::uuid) ?& array[$2,$3]",[owner,key('BPT'),key('BMB')]),true);
  await exec('set role authenticated');
  assert.equal(await one('select count(*) from public.ks_horizontal_pump_prices'),0);
  await assert.rejects(exec("insert into public.ks_horizontal_pump_prices(family,model_id,phase,currency,price) values ('BPT','bpt-24lx',0,'MYR',80)"),/row-level security/);
  await exec('reset role');
  console.log('PASS exact migration, forced failure rollback, replay guard, ACL preservation, catalogue, receipt identity and scope checks.');
  console.log('PASS database Quick Stock balances, Brand Mapping save, Owner and wildcard, partial receipt/event denial, RLS, protected stock cost and independent customer authorization.');
  const changed=await query(`select p.oid::regprocedure::text signature,md5(pg_get_functiondef(p.oid)) digest
    from pg_proc p where p.prokind='f' and p.pronamespace in ('keystock'::regnamespace,'keysuite_staff'::regnamespace,'public'::regnamespace) order by 1`);
  console.log('FUNCTION_DIGESTS '+JSON.stringify(changed));
  if(process.env.KEYSUITE_TEST_V50231){
    await require('./v50231-db.cjs')({exec,query,one,brand,customer,owner,key,aclSnapshot,quote});
  }
  await db.close();
}
test().catch(error=>{console.error(error);process.exitCode=1;});

'use strict';

// Run with the read-only production catalogue metadata fixture, which contains
// function definitions and column types only. All tenant and inventory rows are synthetic.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {PGlite}=require('@electric-sql/pglite');
const fixture=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const migration=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261230210000_v50228_complete_pumps_and_valuation.sql'),'utf8');
const exportMigration=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261230233000_stock_valuation_export_model.sql'),'utf8');

async function xlsxEntries(blob){
  const bytes=Buffer.from(await blob.arrayBuffer());
  const entries={};
  for(let offset=0;bytes.readUInt32LE(offset)===0x04034b50;){
    assert.equal(bytes.readUInt16LE(offset+8),0); // App writes stored ZIP entries.
    const size=bytes.readUInt32LE(offset+18);
    const nameSize=bytes.readUInt16LE(offset+26);
    const start=offset+30+nameSize+bytes.readUInt16LE(offset+28);
    entries[bytes.toString('utf8',offset+30,offset+30+nameSize)]=bytes.toString('utf8',start,start+size);
    offset=start+size;
  }
  return entries;
}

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
    create table public.ks_bsv_products_v50043 (model text primary key,poles integer);
    create table public.ks_bsv_variant_availability_v50043 (model text,variant text,primary key(model,variant));
    create table public.ks_bsw_variant_availability_v50036 (model text,variant text,primary key(model,variant));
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

  await counts('owner','owner@example.test');
  await exec(`
    insert into public.ks_bsv_products_v50043 values ('BSV 32G05',2);
    insert into public.ks_bsv_variant_availability_v50043 values ('BSV 32G05','MA'),('BSV 32G05','T');
    insert into public.ks_bsw_variant_availability_v50036 values ('BSW 50F15-2H','TA');
    insert into keystock.groups (company_id,id,kind,label,sort_order)
      values ('tenant','00000000-0000-0000-0000-000000000031','normal','Normal Group',1);
    insert into keystock.options (company_id,id,group_id,label) values
      ('tenant','00000000-0000-0000-0000-000000000032','00000000-0000-0000-0000-000000000031','Round Housing'),
      ('tenant','00000000-0000-0000-0000-000000000033','00000000-0000-0000-0000-000000000031','Square Housing');
  `);
  const cases=[
    ['BDX','BDX 70-05','BDX:3Ph','CDC 70/037','BDX 70-05T'],
    ['BDX','2BDX 70-10M','BDX:1Ph','CDC 70/055','2BDX 70-10M'],
    ['BFI','BFI 2-3','BFI:1Ph','','BFI 2-3'],
    ['BFI','BFI 4-4','BFI:3Ph','','BFI 4-4T'],
    ['BFI','BFI 4-5','BFIN:3Ph','','BFIN 4-5T'],
    ['BFI','BFI 4-6E','','BFI:3Ph','BFI 4-6E'],
    ['BFI-A','BFI 2-3A','BFI-A:1Ph','ACMI 2-3AK/2','BFI 2-3A'],
    ['CHC_G2','CHC 45-30','CHC','SVM 45-30','CHC 45-30'],
    ['CHC_G2','CHC 45-30','CHCN','SVM 45-30','CHCN 45-30'],
    ['CHC_G2','CHC 45-30-2','CHCS','SVM 45-30-2','CHCS 45-30-2'],
    ['CR','CR 30-2','CRN','','CRN 30-2'],
    ['KV','KV 1-2','KVC','','KVC 1-2'],
    ['ES','ES 32-13','CI / SS / SS / MS','','ES 32-13 · CI/SS/SS/MS'],
    ['ES','ES 32-13','CI / BZ / SS / MS','','ES 32-13 · CI/BZ/SS/MS'],
    ['ES','ES 32-13','CI / CI / SS / GP','','ES 32-13 · CI/CI/SS/GP'],
    ['ES','ES 32-13','CI / SS / SS / MS','','ES 32-13 · CI/SS/SS/MS'],
    ['ES','ES 32-13','CI / SS / SS / MS','','ES 32-13 · CI/SS/SS/MS'],
    ['ES','ES 65-13H','','CI / SS / SS / MS','ES 65-13H'],
    ['ISO','100-65-315','CI / SS / SS / MS','','ISO 100-65-315 · CI/SS/SS/MS'],
    ['SO','SO 50-32','SS316','','SO 50-32 · SS316'],
    ['HSC','HSC 100-80','Duplex 2205','','HSC 100-80 · Duplex 2205'],
    ['BSI','BSIN 12-4BT','BSIN:3Ph','Plurijet 4/270T','BSIN 12-4BT'],
    ['BHI','BHI 2-3T','BHI:3Ph','','BHI 2-3T'],
    ['GWS','PWB 35LX · PressureWave · 10 Bar','SKU','','PWB 35LX · PressureWave · 10 Bar'],
    ['BSV','BSV 32G05','MA','','BSV 32G05-2MA'],
    ['BSV','BSV 32G05','T','','BSV 32G05-2T'],
    ['BSW','BSW 50F15-2H','TA','','BSW 50F15-2HTA'],
    ['JET','JET 100','JET:T','','JET 100T','JET:jet-100']
  ];
  // The V5.02.28 scope fixtures above deny BDX and BFI-A by default.
  await exec(`
    create or replace function keystock.bdx_in_scope() returns boolean language sql stable as $$select true$$;
    create or replace function keystock.bfia_in_scope() returns boolean language sql stable as $$select true$$;
    drop trigger fixture_configuration_guard on keystock.configurations;
  `);
  for(const [index,[family,model,variant,stockCode,,keyOverride]] of cases.entries()){
    const key=keyOverride||family+':fixture-'+index;
    const option=index===15?'33':'32';
    const selections={'00000000-0000-0000-0000-000000000031':'00000000-0000-0000-0000-0000000000'+option};
    // Same item and cost for Round and Square, plus a different acquisition cost for Round.
    const itemKey=[15,16].includes(index)?'ES:fixture-12':key;
    if(itemKey===key)await query("insert into keystock.items(company_id,key,family,model) values ('tenant',$1,$2,$3)",[key,family,model]);
    if(stockCode)await query("insert into keystock.model_stock_codes(company_id,item_key,stock_code) values ('tenant',$1,$2)",[itemKey,stockCode]);
    if(index!==16)await query("insert into keystock.configurations(company_id,item_key,selections,variant) values ('tenant',$1,$2,$3)",[itemKey,selections,variant]);
    await query(`
      insert into keystock.positions(company_id,id,lot_id,configuration_id,quantity)
      select 'tenant',gen_random_uuid(),$1,id,$2 from keystock.configurations
      where company_id='tenant' and item_key=$3 and selections=$4 and variant=$5
    `,[index===16?'00000000-0000-0000-0000-000000000011':'00000000-0000-0000-0000-000000000010',
      index+1,itemKey,selections,variant]);
  }
  const before=await report();
  await exec(exportMigration);
  await assert.rejects(exec(exportMigration),/Expected the corrected V5.02.28 valuation function/);
  // The deliberate failed migration leaves a failed transaction in this session.
  await exec('rollback');
  const after=await report();
  const stripLabel=({export_model,...row})=>row;
  assert.deepEqual({...after,details:after.details.map(stripLabel)},before);
  assert.equal(after.details.length,cases.length+3);
  const esRows=after.details.filter(row=>row.export_model==='ES 32-13 · CI/SS/SS/MS');
  assert.deepEqual(esRows.map(row=>[Number(row.quantity),Number(row.cost)]).sort((a,b)=>a[0]-b[0]),
    [[13,3200],[16,3200],[17,3500]]);
  for(const [index,testCase] of cases.entries()){
    assert.equal(after.details.find(row=>row.family===testCase[0]&&Number(row.quantity)===index+1)?.export_model,testCase[4]);
  }

  global.window={};
  require('../stock-valuation-v50228.js');
  require('../stock-model-search-v50227.js');
  const valuation=window.KeyStockValuation;
  const search=window.KeyStockModelSearch;
  assert(search.compile('jEt')(['JET 100T','JET']));
  assert(search.compile('jEt')(['BSIN 12-4BT','Plurijet 4/270T']));
  assert(!search.compile('jEt')(['CHCN 45-30','SVM 45-30']));
  for(const [mode,selection] of [
    ['Series',new Set(['ES','BDX','CHC_G2'])],
    ['Supplier',new Set(['id:00000000-0000-0000-0000-000000000020','id:00000000-0000-0000-0000-000000000021'])],
    ['All',null]
  ]){
    const date=new Date('2026-12-31T16:00:00Z');
    const oldReport=valuation.report(before,mode,selection,id=>id);
    const newReport=valuation.report(after,mode,selection,id=>id);
    const oldFile=valuation.workbook(oldReport,date);
    const newFile=valuation.workbook(newReport,date);
    assert.equal(newFile.filename,'270101 0000.xlsx');
    assert.equal(newFile.filename,oldFile.filename);
    const oldEntries=await xlsxEntries(oldFile.blob);
    const newEntries=await xlsxEntries(newFile.blob);
    const sheet='xl/worksheets/sheet1.xml';
    const newSheet=newEntries[sheet];
    assert.match(newSheet,/Generated: 01\/01\/2027 00:00 MYT/);
    assert.match(newSheet,/ES 32-13 · CI\/SS\/SS\/MS/);
    assert.doesNotMatch(newSheet,/Round Housing|Square Housing|CDC 70\/037|SVM 45-30/);
    const modelCells=/(<c r="A\d+" s="0" t="inlineStr"><is><t xml:space="preserve">).*?(<\/t><\/is><\/c>)/g;
    const withoutModelLabels=xml=>xml.replace(modelCells,'$1$2');
    assert.equal(withoutModelLabels(newSheet),withoutModelLabels(oldEntries[sheet]));
    assert.notEqual(newSheet,oldEntries[sheet]);
    for(const name of Object.keys(oldEntries).filter(name=>name!==sheet))assert.equal(newEntries[name],oldEntries[name]);
    console.log(`PASS ${mode} XLSX: ${newReport.quantity} units and ${newReport.value} cents, with identical subtotals, styling and row identities`);
  }
  await counts('staff','wildcard@example.test');
  const afterRestricted=await report();
  assert.deepEqual(afterRestricted.details,[]);
  assert.equal(afterRestricted.can_cost,false);
  assert.equal((await query("select has_function_privilege('anon','public.keysuite_stock_reporting_v50205(text)','EXECUTE') allowed"))[0].allowed,false);
  if(process.argv[3]) await require('./v50229-db-checks.cjs')({query,exec,counts,report,fixturePath:process.argv[3]});
  await db.close();
}

main().catch(error=>{console.error(error.message,error.where??'',error.query?.slice(0,800)??'');process.exitCode=1;});

'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const fixtures=process.env.KEYSTOCK_TEST_FIXTURES||__dirname;
const {as,rpc}=require(path.join(fixtures,'v50051-db.cjs'));
const {fixture}=require(path.join(fixtures,'v50093-db.cjs'));
const sql=name=>fs.readFileSync(path.join(__dirname,'..','supabase',name),'utf8');
const migration='migrations/20261222121626_v50219_brh_catalogue.sql';
const tenant='test-links', key='BFI-A:bfia-2-3a';

async function main(){
  const db=await fixture();
  const query=async(statement,args)=>(await db.query(statement,args)).rows;
  const call=(action,p={})=>rpc(db,action,{config_client:'v104',ledger_client:'v102',
    stock_client:'v105',request_id:randomUUID(),...p});
  try{
    await db.exec(`reset role;
      create schema keysuite_staff;
      create function auth.jwt() returns jsonb language sql stable as $$ select '{"email":"fixture@example.invalid"}'::jsonb $$;
      create function public.keysuite_permission_level_textid_v40401(text) returns text
        language sql stable as $$ select case when public.keysuite_current_role()='owner' then 'full' else 'none' end $$;
      create function public.keysuite_can_view_costing_breakdown_v50031() returns boolean
        language sql stable as $$ select public.keysuite_current_role()='owner' $$;
      create table public.ks_oem_brands(id text,company_id text,active boolean,brand_name text);
      create table public.ks_user_selection_scope_v41706(company_id text,email text,selection_scope jsonb);
      insert into public.ks_oem_brands values ('master','test-links',true,'B.G.Reich'),('other-master','other',true,'B.G.Reich');
      insert into public.ks_user_selection_scope_v41706 values ('test-links','fixture@example.invalid','{"keys":["master|*"]}'),
        ('other','fixture@example.invalid','{"keys":["other-master|BRH"]}');
      create function keysuite_staff.account_price_keys(p_company text,p_user uuid) returns jsonb language sql as $$
        select to_jsonb(array['BHI','BGJ','BSI']) $$;
      create function keysuite_staff.customer_price_access(p_customer text,p_key text) returns boolean language sql as $$
        select (right(p_key,4)='|BSI' or right(p_key,4)='|BHI') $$;
      alter function keystock.category_rule_v50089(text,text,jsonb,text) rename to fixture_category_rule;
      create function keystock.category_rule_v50089(p_category_id text,p_product_code text,p_rule jsonb,p_name text)
        returns boolean language sql as $$ select p_product_code in ('BHI','BGJ','BSI') $$;
      create table public.ks_bhi_skus(id text,model text,phase text);
      alter function keystock.catalog() rename to catalogue_before_v50215_bhi;
      create function keystock.catalog() returns table(key text,family text,model text,brand text,choices jsonb)
        language sql stable set search_path='' as $$
        select * from keystock.catalogue_before_v50215_bhi()
        union all select 'BHI:'||sku.id,'BHI',sku.model,'B.G.Reich','[]'::jsonb from public.ks_bhi_skus sku $$;
      revoke all on function keystock.catalog() from public,anon,authenticated;
    `);
    const bhi=sql('migrations/20261221173000_v50215_bhi_catalogue.sql');
    const receipt=bhi.indexOf('alter function keystock.receipt_configuration_v102');
    const receiptEnd=bhi.indexOf('$$;',bhi.indexOf('create function keystock.receipt_configuration_v102',receipt));
    assert(receipt>=0&&receiptEnd>receipt);
    await db.exec(bhi.slice(receipt,receiptEnd+3));
    await db.exec(sql('migrations/20261218190000_v50210_stock_check.sql'));
    await db.exec(sql(migration));
    await db.exec(`reset role;
      create table if not exists keystock.spare_batches_v50117(
        company_id text,id uuid,item_key text,quantity numeric,unit_cost_myr numeric);
      create or replace function keystock.retained_available_v50117(text,uuid) returns numeric
        language sql stable as $$ select 0::numeric $$;`);
    await db.exec(sql('migrations/20261215090000_v50205_stock_reporting.sql'));

    await db.exec(`reset role;
      create function keystock.receivable_family_v50120(family text) returns boolean
        language sql immutable strict as $$
        select keystock.allowed_family(family) and family not in ('GWS','COUPLING','GENERAL','KEYLAB') $$;
      create table if not exists keystock.catalogue_order_v50120(scope text,codes text[]);
      create table if not exists keystock.model_stock_codes(item_key text);
      alter table public.ks_products_gws add column if not exists series_code text;
      alter table public.ks_products_gws add column if not exists pressure_bar numeric;
      alter table public.ks_products_gws alter column pressure_bar type integer
        using nullif(trim(pressure_bar::text),'')::numeric::integer;
      alter table public.ks_products_gws add column if not exists status text;
      insert into public.ks_products_gws(id,model,status,series_code,pressure_bar)
      values ('00000000-0000-4000-8000-000000000001','8LX','legacy',null,null),
      ('00000000-0000-4000-8000-000000000002','PWB 8LX','active','PWB',10),
      ('00000000-0000-4000-8000-000000000003','PEB 8LX','inactive','PEB',10),
      ('00000000-0000-4000-8000-000000000004','MXB 8LX','active','MXB',16);
      create function keystock.quote_cost_scope_v50218(jsonb,text) returns boolean language sql as $$ select true $$;
      create function keystock.quote_public_value_v50218(jsonb,boolean) returns jsonb language sql as $$ select $1 - 'source_price' $$;
      create table public.ks_assembly_items(pricing_source jsonb,item_data jsonb);
      create table public.ks_assemblies(customer_id text);
      create table public.ks_quotations(quote_data jsonb);
      create table public.ks_quotation_archive_v409(quote_data jsonb);
      create table if not exists public.ks_pricing_categories(product_rules jsonb);
      create function public.keysuite_list_assemblies_v201() returns jsonb language sql stable security definer as $$
        select jsonb_build_object('pricingSource',i.pricing_source,'customer',a.customer_id) from public.ks_assembly_items i cross join public.ks_assemblies a $$;
      create function public.keysuite_list_assemblies_v218() returns jsonb language sql stable security definer as $$
        select jsonb_build_object('pricingSource',i.pricing_source,'pumpsetData',i.item_data->'pumpsetData') from public.ks_assembly_items i cross join public.ks_assemblies a $$;
    `);
    const forward=sql('migrations/20261222225820_v50221_gws_bfia_catalogue.sql');
    const rollback=sql('rollback_v50221_before_use.sql');
    await db.exec(forward);
    await db.exec(rollback);
    assert.equal((await query("select to_regclass('public.ks_bfia_models') relation"))[0].relation,null);
    await db.exec(forward);
    await as(db,'owner',tenant);
    const state=await call('state');
    assert.equal(state.catalog.filter(row=>row.family==='BFI-A').length,5);
    assert.deepEqual(state.catalog.filter(row=>row.family==='GWS').map(row=>row.model).sort(),[
      'MXB 8LX · MXB · 16 Bar','PEB 8LX · PEB · 10 Bar','PWB 8LX · PWB · 10 Bar'
    ]);
    assert.equal((await query("select count(*)::int n from public.ks_bfia_prices"))[0].n,0);
    assert.equal((await query("select count(*)::int n from public.ks_bfia_rates"))[0].n,0);
    const receive=(family,item_key,variant)=>call('ledger_receive',{family,supplier_id:state.suppliers[0].id,
      individual_rows:true,date:'2026-12-23',rows:[{item_key,variant,quantity:2,location_id:state.locations[0].id,unit_cost_myr:90}]});
    const tank='GWS:00000000-0000-4000-8000-000000000002';
    await assert.rejects(receive('GWS','GWS:00000000-0000-4000-8000-000000000001','SKU'));
    await assert.rejects(receive('GWS',tank,'OTHER'));
    await receive('GWS',tank,'SKU');
    await assert.rejects(receive('BFI-A',key,'BFI-A:3Ph'));
    await receive('BFI-A',key,'BFI-A:1Ph');
    const stock=async()=>(await query("select keysuite_quick_stock_v50210(array['BFI-A','GWS']) rows"))[0].rows;
    for(const sku of [tank,key])assert.equal((await stock()).find(row=>row.key===sku).configurations[0].on_hand,2);
    const summary=async()=>(await query("select keysuite_stock_reporting_v50205('summary') report"))[0].report.series;
    for(const family of ['GWS','BFI-A']){
      const totals=(await summary()).find(row=>row.family===family);
      assert.equal(Number(totals.quantity),2);
      assert.equal(Number(totals.value),180);
    }
    await query("insert into ks_bfia_prices(model_id,currency,price,rarity) values ('bfia-2-3a','MYR',220,'fixed')");
    await assert.rejects(query("insert into ks_bfia_prices(model_id,currency,price,rarity) values ('bfia-2-3a','USD',80,'fixed')"));
    await query("insert into ks_bfia_rates(currency,multiplier) values ('USD',5.5)");
    await db.exec(`reset role;
      insert into public.ks_assemblies values ('buyer');
      insert into public.ks_assembly_items values ('{"product_family":"BFI-A","source_price":500}','{}');`);
    await as(db,'viewer',tenant);
    assert.equal((await query('select count(*)::int n from ks_bfia_prices'))[0].n,0);
    assert.equal((await query("select keysuite_list_assemblies_v218()->'pricingSource'->>'source_price' value"))[0].value,null);
    await as(db,'owner',tenant);
    assert.equal((await query("select keysuite_list_assemblies_v218()->'pricingSource'->>'source_price' value"))[0].value,'500');
    await db.exec(`reset role; update ks_user_selection_scope_v41706
      set selection_scope='{"keys":["master|BFI"]}' where company_id='test-links'`);
    await as(db,'owner',tenant);
    assert.equal((await query('select count(*)::int n from ks_bfia_models'))[0].n,0);
    assert.equal((await query('select count(*)::int n from ks_bfia_prices'))[0].n,0);
    assert((await stock()).every(row=>row.family!=='BFI-A'));
    assert((await summary()).every(row=>row.family!=='BFI-A'));
    await db.exec('reset role');
    await assert.rejects(db.exec(rollback),/dependent business records/);
    await db.exec('rollback');
    console.log('PASS local SQL: GWS exact receiving and preservation, BFI-A separate stock, price, rate, RLS, assembly redaction and guarded rollback.');
  }finally{await db.close();}
}
main().catch(error=>{console.error(error.message,error.where||'');process.exitCode=1;});

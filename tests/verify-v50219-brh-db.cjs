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
const tenant='test-links', key='BRH:brh-4-3';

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
        language sql stable as $$ select case when public.keysuite_current_role()='owner' then 'full' else 'view' end $$;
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
    await db.exec(sql('rollback_v50219_brh_before_use.sql'));
    assert.equal((await query("select to_regclass('public.ks_brh_models') relation"))[0].relation,null);
    await db.exec(sql(migration));
    await as(db,'owner',tenant);
    assert.equal((await query('select count(*)::int n from ks_brh_models'))[0].n,5);
    assert.equal((await query('select count(*)::int n from ks_brh_rates'))[0].n,0);
    assert.equal((await query('select count(*)::int n from ks_brh_prices'))[0].n,0);
    const before=await call('state');
    assert.equal(before.catalog.filter(row=>row.family==='BRH').length,5);
    const receive=variant=>call('ledger_receive',{family:'BRH',supplier_id:before.suppliers[0].id,
      individual_rows:true,date:'2026-12-22',rows:[{item_key:key,variant,quantity:2,location_id:before.locations[0].id,unit_cost_myr:90}]});
    await assert.rejects(receive('BRH:3Ph'));
    await receive('BRH:1Ph');
    const stock=async()=>(await query("select keysuite_quick_stock_v50210(array['BRH']) rows"))[0].rows;
    assert.equal((await stock()).find(row=>row.key===key).configurations[0].on_hand,2);
    await query("insert into ks_brh_prices(model_id,currency,price,rarity) values ('brh-4-3','MYR',220,'fixed')");
    await assert.rejects(query("insert into ks_brh_prices(model_id,currency,price,rarity) values ('brh-4-3','USD',80,'fixed')"));
    await query("insert into ks_brh_rates(currency,multiplier) values ('USD',5.5)");
    await as(db,'owner','other');
    assert.equal((await query('select count(*)::int n from ks_brh_models'))[0].n,5);
    assert.equal((await query('select count(*)::int n from ks_brh_prices'))[0].n,0);
    await assert.rejects(query("insert into ks_brh_rates(company_id,currency,multiplier) values ('test-links','RMB',.6)"),/row-level security/);
    assert((await stock()).every(row=>!row.configurations.length));
    await db.exec(`reset role; update ks_user_selection_scope_v41706
      set selection_scope='{"keys":["master|BHI"]}' where company_id='test-links'`);
    await as(db,'owner',tenant);
    assert.equal((await query('select count(*)::int n from ks_brh_models'))[0].n,0);
    assert.equal((await query('select count(*)::int n from ks_brh_prices'))[0].n,0);
    assert.deepEqual(await stock(),[]);
    await db.exec('reset role');
    await assert.rejects(db.exec(sql('rollback_v50219_brh_before_use.sql')),/BRH already has commercial or stock records/);
    await db.exec('rollback');
    console.log('PASS BRH SQL: catalogue, empty prices and rates, valid and invalid receipt, stock read, wildcard and partial assignments, tenant isolation, MYR Fixed restriction and rollback guard.');
  }finally{await db.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});

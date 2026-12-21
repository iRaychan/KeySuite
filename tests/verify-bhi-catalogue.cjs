'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {PGlite} = require(process.env.BHI_PGLITE || '@electric-sql/pglite');

const sqlFile = name => fs.readFileSync(path.join(__dirname,'../supabase',name),'utf8');
const migration = sqlFile('migrations/20261221173000_v50215_bhi_catalogue.sql');
const commercial = sqlFile('migrations/20261221174000_v50215_bhi_commercial.sql');
const commercialRollback = sqlFile('rollback_v50215_bhi_commercial_before_use.sql');
const rollback = sqlFile('rollback_v50215_bhi_catalogue_before_use.sql');

async function run() {
  const db = new PGlite();
  const rows = async (sql,params) => (await db.query(sql,params)).rows;
  const exec = sql => db.exec(sql);
  try {
    await exec(`
      create role authenticated;
      create role anon;
      create role service_role;
      create schema auth;
      create schema keystock;
      create schema keysuite_staff;
      grant usage on schema keystock to authenticated;
      create function auth.uid() returns uuid language sql stable as
        $$ select '00000000-0000-0000-0000-000000000001'::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as
        $$ select jsonb_build_object('email',current_setting('fixture.email')) $$;
      create function public.keysuite_has_access() returns boolean language sql stable as $$ select true $$;
      create function public.keysuite_current_company_id() returns text language sql stable as
        $$ select current_setting('fixture.company') $$;
      create function public.keysuite_permission_level_textid_v40401(text) returns text language sql stable as
        $$ select case when \$1='use_product' then 'view' else current_setting('fixture.manage') end $$;
      create function public.keysuite_can_view_costing_breakdown_v50031() returns boolean language sql stable as
        $$ select coalesce(current_setting('fixture.cost',true),'false')::boolean $$;
      create function public.keysuite_permission_level(text) returns text language sql stable as $$ select 'full'::text $$;
      create table public.ks_oem_brands(id text, company_id text, active boolean, brand_name text);
      insert into public.ks_oem_brands values ('brand','one',true,'B.G.Reich');
      create table public.ks_user_selection_scope_v41706(company_id text,email text,selection_scope jsonb);
      insert into public.ks_user_selection_scope_v41706 values
        ('one','owner@example.test','{"keys":["brand|*"]}'),
        ('one','assigned@example.test','{"keys":["brand|BHI"]}'),
        ('one','bsi@example.test','{"keys":["brand|BSI"]}');
      create table keystock.items(company_id text,key text,family text,model text,brand text,primary key(company_id,key));
      create table keystock.configurations(company_id text,id uuid default gen_random_uuid(),
        item_key text,variant text,selections jsonb,unique(company_id,item_key,selections,variant));
      create function keystock.catalog() returns table(key text,family text,model text,brand text,choices jsonb)
        language sql stable as $$ values ('BSI:old'::text,'BSI'::text,'BSI 10-3'::text,'B.G.Reich'::text,'[]'::jsonb),
          ('BFI:old','BFI','BFI 10-3','B.G.Reich','[]'::jsonb) $$;
      create function keystock.receipt_configuration_v102(text,text,jsonb,text) returns uuid
        language sql as $$ select '00000000-0000-0000-0000-000000000002'::uuid $$;
      create function keystock.validate_selections(text,text,jsonb) returns void language sql as $$ select $$;
      create function keystock.category_rule_v50089(text,text,jsonb,text) returns text[] language sql as
        $$ select array['BFI','BGJ','BSI','BSV'] $$;
      create function keysuite_staff.account_price_keys(text,uuid) returns text[] language sql as
        $$ select array['BGJ','BSI','BSV'] $$;
      create function keystock.allowed_family(text) returns boolean language sql as $$ select true $$;
      create function keystock.bsi_in_scope() returns boolean language sql as $$ select true $$;
      create function keystock.quotation_costs_v50088() returns integer language sql as
        $$ select count(*)::int from keystock.items i where true and keystock.allowed_family(i.family) and (i.family<>'BSI' or keystock.bsi_in_scope()) $$;
      create function keysuite_staff.customer_price_access(customer text,p_key text) returns boolean language sql as
        $$ select case when right(p_key,4)='|BSI' and customer='fixture' then true else false end $$;
      create function keystock.bsi_source(item jsonb) returns jsonb language sql as
        $$ select coalesce(item->'pricingSource','{}') $$;
      create function keystock.bsi_cost_has_stock(item jsonb) returns boolean language sql as
        $$ select coalesce(item->>'source_currency'='STOCK',false) $$;
      create function keystock.bsi_can_stock_cost(text) returns boolean language sql as $$ select false $$;
      create table public.ks_quotations(id text,company_id text,customer_id text,quotation_no text,quote_data jsonb);
      create table public.ks_quotation_archive_v409(logical_id text,company_id text,quotation_no text,
        created_by_email text,quote_data jsonb);
      create function public.keysuite_history_document_v50087(text,text,text) returns jsonb language sql as
        $$ select jsonb_build_object('row_data',quote_data) from public.ks_quotation_archive_v409
           where company_id=\$1 and logical_id=\$2 and quotation_no=\$3 $$;
      revoke execute on function keystock.catalog(), keystock.receipt_configuration_v102(text,text,jsonb,text)
        from public,anon,authenticated;
      create table keystock.bsi_function_baseline(signature text,installed_ddl text,installed_acl aclitem[],installed_owner oid);
      insert into keystock.bsi_function_baseline
        select signature,pg_get_functiondef(p.oid),p.proacl,p.proowner
        from unnest(array['keystock.catalog()','keystock.receipt_configuration_v102(text,text,jsonb,text)',
          'keystock.category_rule_v50089(text,text,jsonb,text)','keysuite_staff.account_price_keys(text,uuid)',
          'keysuite_staff.customer_price_access(text,text)','keystock.quotation_costs_v50088()']) signature
        join pg_proc p on p.oid=to_regprocedure(signature);
    `);
    for (const name of ['keystock.model_stock_codes','keystock.opening_balances','keystock.mappings',
      'keystock.series_mappings','keystock.groups','keystock.options','keystock.catalogue_order_v50120',
      'keystock.stock_events',
      'public.ks_customer_brand_price_preference_v41710','public.ks_customer_brand_scope_v41708',
      'public.ks_customer_brand_assignments','keysuite_staff.profiles','public.ks_pricing_categories']) {
      await exec(`create table ${name}(payload jsonb)`);
    }
    await exec(migration);
    const models = await rows('select id,series,hp,inlet,outlet from public.ks_bhi_models order by source_row');
    assert.equal(models.length,41);
    assert.deepEqual([...new Set(models.map(model=>model.series))],['2','4','8','8B','12','12B','16','20']);
    assert.deepEqual(models.find(model=>model.id==='20-2'),{id:'20-2',series:'20',hp:'2.5',inlet:'G2',outlet:'G2'});
    const variants = await rows('select model_id,phase,model from public.ks_bhi_skus');
    assert.equal(variants.length,76);
    assert.equal(variants.filter(sku=>sku.phase==='1Ph').length,35);
    assert.equal(variants.filter(sku=>sku.phase==='3Ph').length,41);
    assert(!variants.some(sku=>sku.phase==='1Ph' && Number(models.find(model=>model.id===sku.model_id).hp)>3));
    assert(variants.some(sku=>sku.model==='BHI 8-20-1T'));
    assert(variants.some(sku=>sku.model==='BHI 12-4BT'));
    assert.equal((await rows('select * from public.ks_bhi_prices')).length,0);
    const seals = await rows('select * from public.ks_bhi_seals order by code');
    assert.equal(seals.length,9);
    for (const face of ['Car/Cer','SiC/SiC','TC/TC']) {
      assert.deepEqual(seals.filter(s=>s.face===face).map(s=>s.elastomer).sort(),['EPDM','NBR','Viton']);
    }
    assert.deepEqual(seals.filter(seal=>seal.standard).map(seal=>seal.code),['CAR-CER-VITON']);

    const catalogue = await rows('select * from keystock.catalog() order by key');
    assert.equal(catalogue.length,78);
    assert(catalogue.filter(item=>item.family==='BHI').every(item=>item.choices.length===9));
    assert.deepEqual(catalogue.filter(item=>item.family!=='BHI').map(item=>item.key).sort(),['BFI:old','BSI:old']);
    assert.equal((await rows("select keystock.receipt_configuration_v102('one','BSI:old','{}','') as id"))[0].id,
      '00000000-0000-0000-0000-000000000002');
    const register = async code => (await rows(
      "select keystock.receipt_configuration_v102('one','BHI:bhi-20-2t','{}',$1) as id",[code]))[0].id;
    assert.notEqual(await register('CAR-CER-VITON'),await register('CAR-CER-EPDM'));
    await assert.rejects(register('CAR-SIC-EPDM'),/exact BHI seal/);
    await assert.rejects(exec(rollback),/persistent data/);
    await exec('rollback');
    await exec("delete from keystock.configurations where item_key like 'BHI:%'; delete from keystock.items where family='BHI'");

    await exec("set fixture.company='one'; set fixture.email='bsi@example.test'; set fixture.manage='none'; set role authenticated");
    assert.equal((await rows('select * from public.ks_bhi_models')).length,0);
    await exec("set fixture.email='assigned@example.test'");
    assert.equal((await rows('select * from public.ks_bhi_models')).length,41);
    await assert.rejects(exec("insert into public.ks_bhi_prices(sku_id,currency,price) values ('bhi-20-2t','MYR',100)"),/row-level security/);
    await exec("set fixture.email='owner@example.test'; set fixture.manage='full'");
    assert.equal((await rows('select * from public.ks_bhi_models')).length,41);
    await exec("insert into public.ks_bhi_prices(sku_id,currency,price) values ('bhi-20-2t','MYR',100)");
    assert.deepEqual(await rows('select rarity from public.ks_bhi_prices'),[{rarity:'many'}]);
    await exec("set fixture.company='two'");
    assert.equal((await rows('select * from public.ks_bhi_prices')).length,0);
    await exec('reset role');
    await exec("delete from public.ks_user_selection_scope_v41706 where email='assigned@example.test'");
    await assert.rejects(exec(rollback),/commercial data exists/);
    await exec('rollback; delete from public.ks_bhi_prices');
    await exec(rollback);
    assert.equal((await rows('select * from keystock.catalog()')).length,2);
    console.log('PASS: 41 models, 76 SKUs, nine seals, exact stock routing, BSI/BFI passthrough, scope and price RLS, safe rollback.');

    await exec(migration);
    await exec(commercial);
    const payload = {
      customerId:'fixture',pricingCustomerId:'fixture',total:100,items:[{
        model:'BHI 20-2T',productFamily:'BHI',qty:1,unitPrice:100,
        pricingSource:{product_family:'BHI',product_id:'bhi-20-2t',pump_material:'SS304',
          motor_phase:'3Ph',variant:'SIC-SIC-EPDM',seal_faces:'SiC/SiC',seal_elastomer:'EPDM',
          v391_brand_id:'brand',source_currency:'MYR',source_price:27}
      }]
    };
    await exec("set fixture.company='one'; set fixture.email='owner@example.test'; set fixture.manage='full'; set fixture.cost='false'");
    const insert = quote => rows(`insert into public.ks_quotation_archive_v409
      values ('quote','one','test-1','owner@example.test',$1) returning quote_data`,[quote]);
    await assert.rejects(insert(payload),/require Costing/);
    await exec("set fixture.cost='true'");
    const badSeal = structuredClone(payload);
    badSeal.items[0].pricingSource.seal_elastomer='NBR';
    await assert.rejects(insert(badSeal),/Invalid BHI quotation configuration/);
    const stock = structuredClone(payload);
    stock.items[0].pricingSource.source_currency='STOCK';
    await assert.rejects(insert(stock),/applicable permissions/);
    const [archived] = await insert(payload);
    const saved = archived.quote_data.items[0].pricingSource;
    assert.equal(saved.source_price,undefined);
    assert(saved.bhi_audit_ref);
    assert.equal((await rows("select public.keysuite_bhi_quote_cost_v50215($1) cost",[saved.bhi_audit_ref]))[0].cost.source_price,27);
    await exec("set fixture.cost='false'");
    await assert.rejects(rows("select public.keysuite_bhi_quote_cost_v50215($1)",[saved.bhi_audit_ref]),/Costing permission/);
    await assert.rejects(exec(commercialRollback),/commercial data or assignments/);
    await exec('rollback; delete from public.ks_quotation_archive_v409; delete from keystock.bhi_quote_cost_evidence');
    await exec(commercialRollback);
    await exec(rollback);
    console.log('PASS: BHI commercial archive sanitization, exact quotation seal pairing, Costing and stock-cost checks, private evidence retrieval and both rollbacks.');
  } finally {
    await db.close();
  }
}

run().catch(error=>{console.error(error.stack);process.exitCode=1;});

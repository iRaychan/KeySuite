'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');

async function main(){
  const db=new PGlite();
  const query=async(sql,params)=>(await db.query(sql,params)).rows;
  try{
    await db.exec(`
      create role authenticated; create role anon; create role service_role;
      create schema keystock; create schema auth; create schema keysuite_staff;
      create function auth.uid() returns uuid language sql as $$select '00000000-0000-4000-8000-000000000001'::uuid$$;
      create function public.keysuite_current_company_id() returns text language sql as $$select current_setting('fixture.tenant')$$;
      create function public.keysuite_can_view_costing_breakdown_v50031() returns boolean language sql as $$select current_setting('fixture.cost')='true'$$;
      create function keystock.bsi_cost_has_stock(item jsonb) returns boolean language sql as $$select jsonb_path_exists(item,'$.** ? (@ == "STOCK")')$$;
      create function keystock.bsi_can_stock_cost(text) returns boolean language sql as $$select current_setting('fixture.stock')='true'$$;
      create function keysuite_staff.customer_price_access(customer text,scope text) returns boolean language sql as $$
        select customer='customer1' and scope=any(string_to_array(current_setting('fixture.scope'),','))$$;
      create function public.keysuite_bhi_quote_cost_v50215(uuid) returns jsonb language sql as $$select '{"base_myr":99}'::jsonb$$;
      create function public.keysuite_bsi_quote_cost_v50214(uuid) returns jsonb language sql as $$select '{"base_myr":89}'::jsonb$$;
      create table fixture_documents(id text primary key, tenant text, document jsonb);
      create function public.keysuite_history_document_v50087(p_company_id text,p_id text,p_no text default '')
      returns jsonb language plpgsql stable security definer set search_path='' as $$
      declare doc jsonb;
      begin
        select document into doc from public.fixture_documents where id=p_id and tenant=p_company_id;
        if doc is null or current_setting('fixture.tenant')<>p_company_id then
          raise exception 'Quotation access denied' using errcode='42501';
        end if;
        return jsonb_build_object('row_data',doc);
      end $$;
      create function public.keysuite_list_quotations_v409(p_company_id text) returns table(row_data jsonb)
      language sql stable security definer as $$select document from public.fixture_documents where tenant=p_company_id$$;
      create function public.keysuite_list_quotations_v42919(p_company_id text) returns setof jsonb
      language sql stable security definer as $$select jsonb_build_object('row_data',document) from public.fixture_documents where tenant=p_company_id$$;
      create function public.keysuite_save_quotation_v50037(p_company_id text,p_quotation jsonb) returns jsonb
      language plpgsql security definer set search_path='' as $$
      begin
        if p_company_id<>current_setting('fixture.tenant') then raise exception 'Forbidden'; end if;
        insert into public.fixture_documents values (p_quotation->>'id',p_company_id,p_quotation)
          on conflict (id) do update set document=excluded.document;
        return jsonb_build_object('status','saved','saved',p_quotation);
      end $$;
      revoke all on function public.keysuite_history_document_v50087(text,text,text),
        public.keysuite_list_quotations_v409(text),public.keysuite_list_quotations_v42919(text),
        public.keysuite_save_quotation_v50037(text,jsonb) from public,anon;
      grant execute on function public.keysuite_history_document_v50087(text,text,text),
        public.keysuite_list_quotations_v409(text),public.keysuite_list_quotations_v42919(text),
        public.keysuite_save_quotation_v50037(text,jsonb) to authenticated;
    `);
    const leaf=(family,brand='brand1',currency='MYR')=>({model:family,quoteItemId:family,qty:1,unitPrice:1250,
      description:'Historical description',pricingSource:{product_family:family,v391_brand_id:brand,customer_id:'customer1',
        source_price:7438,base_myr:7438,source_currency:currency,calculated_price:1250}});
    const document={id:'q1',no:'QA-2612-0001',status:'sealed',pricingCustomerId:'customer1',total:3400,discount:200,sst:0,
      items:[leaf('ES'),{model:'Pumpset',pricingSource:{product_family:'ASSEMBLY',assembly_items:[leaf('ES'),leaf('MOTOR')],
        fuel_comparison:{details:[{unitPrice:7438}]}}},leaf('ES','brand1','STOCK'),{model:'Manual',manualItem:true,unitPrice:50}]};
    await query('insert into fixture_documents values ($1,$2,$3::jsonb)',['q1','tenant1',JSON.stringify(document)]);
    const sql=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261222090425_v50218_saved_quotation_cost.sql'),'utf8');
    await db.exec(sql);
    await db.exec(`set role authenticated; set fixture.tenant='tenant1'; set fixture.cost='false';
      set fixture.stock='false'; set fixture.scope='brand1|ES,brand1|MOTOR';`);
    const [history]=await query("select keysuite_history_document_v50087('tenant1','q1') result");
    const safe=history.result.row_data;
    const cost=i=>query("select keysuite_quote_item_cost_v50218('q1','QA-2612-0001',$1) result",[i]);
    assert.equal(safe.items[0].costingRecord.index,0);
    assert.equal(safe.total,3400);
    assert.equal(safe.items[1].pricingSource.assembly_items.length,2);
    assert(!JSON.stringify(history).includes('7438'));
    for(const fn of ['keysuite_list_quotations_v409','keysuite_list_quotations_v42919']){
      assert(!JSON.stringify(await query(`select * from ${fn}('tenant1')`)).includes('7438'));
    }
    await assert.rejects(cost(0),/Costing permission/);
    await assert.rejects(query("select * from keystock.keysuite_history_document_v50087_raw_v50218('tenant1','q1','')"),/permission denied/);
    await db.exec("set fixture.cost='true'");
    assert.equal((await cost(0))[0].result.item.pricingSource.source_price,7438);
    assert.equal((await cost(1))[0].result.item.pricingSource.fuel_comparison.details[0].unitPrice,7438);
    assert.equal((await cost(3))[0].result,null);
    await assert.rejects(cost(2),/Costing permission/);
    await db.exec("set fixture.stock='true'; set fixture.scope='brand1|ES'");
    assert.equal((await cost(2))[0].result.item.pricingSource.source_currency,'STOCK');
    await assert.rejects(cost(1),/Costing permission/);
    await db.exec("set fixture.tenant='tenant2'");
    await assert.rejects(cost(0),/Quotation access denied/);
    await db.exec("set fixture.tenant='tenant1'; set fixture.cost='false'");
    const revision={...safe,id:'q2',no:'QA-2612-0001-R1',revisionOf:'q1',status:'saved'};
    const after=await query("select keysuite_save_quotation_v50037('tenant1',$1) result",[JSON.stringify(revision)]);
    assert(!JSON.stringify(after).includes('7438'));
    await db.exec('reset role');
    const saved=await query("select document from fixture_documents order by id");
    assert.deepEqual(saved[0].document,document);
    assert.deepEqual(saved[1].document.items,document.items);
    assert.equal(saved[1].document.total,3400);
    const rollback=fs.readFileSync(path.join(__dirname,'../supabase/rollback_v50218_saved_quotation_cost.sql'),'utf8');
    await db.exec(rollback);
    assert.deepEqual(await query("select document from fixture_documents order by id"),saved);
    assert.equal((await query("select to_regprocedure('public.keysuite_quote_item_cost_v50218(text,text,integer)') old"))[0].old,null);
    console.log('PASS local database: scoped saved Costing RPC, redacted list/open/save, tenant and stock permissions, sealed source unchanged, revision retains evidence, and schema rollback leaves documents intact.');
  }finally{await db.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1});

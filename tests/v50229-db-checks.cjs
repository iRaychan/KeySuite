'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

module.exports=async ({query,exec,counts,report,fixturePath})=>{
  const fixture=JSON.parse(fs.readFileSync(fixturePath,'utf8'));
  const sql=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261231210000_v50229_brand_mapping_bwd.sql'),'utf8');
  await exec(`
    create table public.ks_oem_brand_series(id uuid default gen_random_uuid(),company_id text,brand_id uuid,
      product_group text,brand_series text,active boolean,updated_at timestamptz,unique(company_id,brand_id,product_group));
    alter table public.ks_oem_brand_family_map add column id uuid primary key,
      add column master_series text,add column selling_series text,add column updated_at timestamptz;
    insert into public.ks_oem_brands (id,company_id,brand_name,active,brand_key,brand_type)
    values ('00000000-0000-0000-0000-000000000004','tenant','Synthetic OEM',true,'test','oem'),
           ('00000000-0000-0000-0000-000000000005','another','Another OEM',true,'test','oem');
    insert into public.ks_user_access values ('tenant','owner@example.test','owner',true),
      ('tenant','limited@example.test','staff',true),('tenant','wildcard@example.test','staff',true);
    insert into auth.users values
      ('00000000-0000-0000-0000-000000000001','owner@example.test',null),
      ('00000000-0000-0000-0000-000000000006','wildcard@example.test',null),
      ('00000000-0000-0000-0000-000000000007','limited@example.test',null);
    insert into public.ks_customers values ('00000000-0000-0000-0000-000000000008','tenant','active',null,null);
    create trigger fixture_configuration_guard before insert or update on keystock.configurations
      for each row execute function keystock.horizontal_pump_configuration_guard();
  `);
  for(const f of fixture.functions)await exec(f.ddl);
  await exec('revoke all on function keysuite_staff.oem_price_groups() from public,anon,authenticated');
  await exec('revoke all on function public.keysuite_save_oem_series_mapping_v41503(jsonb) from public,anon');
  await exec('grant execute on function public.keysuite_save_oem_series_mapping_v41503(jsonb) to authenticated');
  for(const c of fixture.constraints)
    await exec(`alter table public.${c.name} drop constraint ${c.detail}, add constraint ${c.detail} ${c.definition}`);
  // The older fixture seeds the V5.02.27 slots without their associated model rows.
  await exec(`
    insert into public.ks_horizontal_pump_models(family,id,model,product_group,kw,hp,max_pressure)
    select distinct on(c.family) c.family,c.model_id,c.family||' Fixture',c.family,1,1,5
    from public.ks_horizontal_pump_configurations c
    where not exists(select 1 from public.ks_horizontal_pump_models m where m.family=c.family)
    order by c.family,c.model_id;
  `);
  await counts('owner','owner@example.test');
  const baselineReport=await report();
  const stable=await query("select md5(pg_get_functiondef('keystock.reporting_v50205(text)'::regprocedure)) as hash");
  const oldSlots=await query("select * from public.ks_horizontal_pump_configurations order by family,model_id,phase");
  const signatures=Array.from(sql.matchAll(/\('([a-z0-9_.]+\([^']*\))','([0-9a-f]{32})',\d\)/g),m=>m[1]);
  const authority=async()=>await query(`
    select p.oid::regprocedure::text fn,p.proacl,p.proowner,p.prosecdef
    from pg_proc p where p.oid in (select to_regprocedure(s) from unnest($1::text[]) q(s))
    order by fn
  `,[signatures]);
  const beforeAuthority=await authority();
  assert.equal(beforeAuthority.length,13);
  const fail=sql.replace(/commit;\s*$/,()=>"do $$ begin raise exception 'synthetic abort after all DDL'; end $$; commit;");
  await assert.rejects(exec(fail),error=> {
    if(!/synthetic abort after all DDL/.test(error.message)){
      throw new Error([error.message,error.where,error.position&&fail.slice(Number(error.position)-55,Number(error.position)+55)].filter(Boolean).join('\n'));
    }
    return true;
  });
  await exec('rollback');
  assert.deepEqual(await query("select * from public.ks_horizontal_pump_configurations order by family,model_id,phase"),oldSlots);
  assert.equal((await query("select 'BWD'=any(keysuite_staff.oem_price_groups()) as present"))[0].present,false);
  await exec(sql);
  assert.deepEqual(await authority(),beforeAuthority);
  assert.deepEqual(await query("select md5(pg_get_functiondef('keystock.reporting_v50205(text)'::regprocedure)) as hash"),stable);
  await exec('create schema supabase_migrations; create table supabase_migrations.schema_migrations(name text,version text)');
  const verification=fs.readFileSync(path.join(__dirname,'../supabase/verify_v50229.sql'),'utf8');
  const verified=(await query(verification))[0];
  assert.equal(Object.keys(verified.installed_function_checks).length,13);
  assert(Object.values(verified.installed_function_checks).every(Boolean));
  assert.deepEqual(await query("select * from public.ks_horizontal_pump_configurations where family<>'BWD' order by family,model_id,phase"),oldSlots);
  assert.deepEqual(await query("select id,model,kw,hp,max_pressure,inlet,outlet,stages,weight_kg from public.ks_horizontal_pump_models where family='BWD' order by id"),
    [['270','0.20','0.27','G¾',2,'10'],['550','0.40','0.55','G1',3,'10.5'],['750','0.55','0.75','G1',4,'12']].map(([n,kw,hp,port,stages,weight_kg])=>
      ({id:'bwd-'+n,model:'BWD '+n,kw,hp,max_pressure:'5',inlet:port,outlet:port,stages,weight_kg})));
  const bwdScope=async(role,email)=>{
    await counts(role,email);
    await exec('set role authenticated');
    try{
      const visible=await query("select count(*)::integer as n from public.ks_horizontal_pump_configurations where family='BWD'");
      const rpc=await query("select public.keysuite_quick_stock_v50210(array['BWD']) as rows");
      return [visible[0].n,rpc[0].rows.map(row=>[row.model,row.catalogue_variants])];
    }finally{await exec('reset role');}
  };
  const bwdModels=['270','550','750'].map(n=>['BWD '+n,['BWD:1Ph']]);
  assert.deepEqual(await bwdScope('owner','owner@example.test'),[3,bwdModels]);
  assert.deepEqual(await bwdScope('staff','wildcard@example.test'),[3,bwdModels]);
  assert.deepEqual(await bwdScope('staff','limited@example.test'),[0,[]]);
  await assert.rejects(query("select keystock.receipt_configuration_v102('tenant','BWD:bwd-270','{}','BWD:1Ph')"),/outside your stock authority/);
  await counts('owner','owner@example.test');
  const receipt=async variant=>(await query("select keystock.receipt_configuration_v102('tenant','BWD:bwd-270','{}',$1) as id",[variant]))[0].id;
  const configId=await receipt('BWD:1Ph');
  assert.equal(await receipt('BWD:1Ph'),configId);
  await assert.rejects(receipt('BWD:3Ph'),/exact pump phase/);
  await assert.rejects(query("insert into public.ks_horizontal_pump_configurations values ('BWD','bwd-270',3)"),/pump_slot_v50228/);
  const pricedReport=await report();
  assert.deepEqual(pricedReport.details,baselineReport.details);
  assert.deepEqual(pricedReport.suppliers,baselineReport.suppliers);
  const masterKey='00000000-0000-0000-0000-000000000002|BWD';
  const customer='00000000-0000-0000-0000-000000000008';
  const keys=async user=>(await query('select keysuite_staff.account_price_keys($1,$2) as keys',['tenant',user]))[0].keys;
  assert((await keys('00000000-0000-0000-0000-000000000001')).includes(masterKey));
  assert((await keys('00000000-0000-0000-0000-000000000006')).includes(masterKey));
  assert(!(await keys('00000000-0000-0000-0000-000000000007')).includes(masterKey));
  const customerAccess=async()=>(await query('select keysuite_staff.customer_price_access($1,$2) entitled',[customer,masterKey]))[0].entitled;
  assert.equal(await customerAccess(),false);
  await query("insert into public.ks_customer_brand_price_preference_v41710 values ('tenant',$1,$2)",[customer,{price_keys:[masterKey]}]);
  assert.equal(await customerAccess(),true);
  await query(`
    insert into keystock.positions(company_id,id,lot_id,configuration_id,quantity)
    values ('tenant',gen_random_uuid(),'00000000-0000-0000-0000-000000000010',$1,2)
  `,[configId]);
  const bwdValuation=await report();
  assert.deepEqual(bwdValuation.details.filter(row=>row.family==='BWD').map(row=>[row.export_model,Number(row.quantity),Number(row.cost),Number(row.value)]),
    [['BWD 270',2,3200,6400]]);

  require('../product-family-registry-v50047.js');
  const registry=window.KeySuiteProductFamilies.list().map(row=>row.code).filter(code=>!['DPV_A','DPV_B','DPHM','DRV','HU2'].includes(code)).sort();
  const current=(await query('select keysuite_staff.oem_price_groups() as groups'))[0].groups;
  assert.deepEqual([...current].sort(),registry);
  const brandId='00000000-0000-0000-0000-000000000004';
  const mapping=async(group,id,extra={})=>{
    await exec('set role authenticated');
    try{return (await query("select public.keysuite_save_oem_series_mapping_v41503($1) as mapping",[{
      id,brand_id:brandId,price_group_code:group,brand_series:'MAIN '+group,master_series:group,selling_series:'OEM '+group,...extra
    }]))[0].mapping;}
    finally{await exec('reset role');}
  };
  for(const [i,group] of registry.entries()){
    const id='00000000-0000-0000-0000-'+String(i+100).padStart(12,'0');
    assert.equal((await mapping(group,id)).price_group_code,group);
    await mapping(group,id,{selling_series:'Revised '+group});
    assert.deepEqual(await query('select selling_series from public.ks_oem_brand_family_map where id=$1',[id]),[{selling_series:'Revised '+group}]);
  }
  const oemKey=brandId+'|BWD';
  const commercial=async selling=>query("select keystock.horizontal_pump_check_commercial('{}',$1,'tenant',$2,'BWD')",[
    {product_family:'BWD',product_id:'bwd-270',variant:'BWD:1Ph',stock_variant:'BWD:1Ph',
      motor_phase:'1Ph',pump_material:'Technopolymer (CS)',v41413_price_group_code:'BWD',
      v391_brand_id:selling,customer_id:customer,model:'BWD 270'},customer
  ]);
  const masterId=masterKey.split('|')[0];
  await commercial(masterId);
  await assert.rejects(commercial(brandId),/customer pricing access is invalid/);
  await query("insert into public.ks_user_selection_scope_v41706 values ('tenant','owner@example.test',$1)",[{keys:[oemKey]}]);
  await assert.rejects(commercial(brandId),/customer pricing access is invalid/);
  await query("update public.ks_customer_brand_price_preference_v41710 set selection=$1 where customer_id=$2",[{price_keys:[masterKey,oemKey]},customer]);
  await commercial(brandId);
  await query("update public.ks_oem_brand_family_map set master_series='Other Models' where master_family='BWD'");
  await assert.rejects(commercial(brandId),/customer pricing access is invalid/);
  await query("update public.ks_oem_brand_family_map set master_series='BWD' where master_family='BWD'");
  const id='00000000-0000-0000-0000-000000000199';
  await assert.rejects(mapping('DPV_A',id),/Unsupported Price Group/);
  await assert.rejects(mapping('BWD',id,{brand_id:'00000000-0000-0000-0000-000000000005'}),/outside your company/);
  await counts('staff','limited@example.test');
  await assert.rejects(mapping('BWD',id),/Owner\/Admin permission/);
  const noCost=await report();
  assert.equal(noCost.can_cost,false);
  assert.deepEqual(noCost.details,[]);
  if(process.env.KEYSUITE_V50229_FUNCTION_HASHES)console.log(JSON.stringify(await query(`
    select s as signature,md5(pg_get_functiondef(to_regprocedure(s))) as fingerprint
    from unnest($1::text[]) as targets(s) order by s
  `,[signatures])));
  console.log(`PASS V5.02.29 exact transaction, injected rollback, ${registry.length} Brand Mapping groups saved and independently reloaded, BWD Owner/wildcard access, separate customer pricing, restricted denial, exact receipt and valuation`);
};

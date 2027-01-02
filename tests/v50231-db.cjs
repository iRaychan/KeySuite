'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const file=path.join(__dirname,'../supabase/migrations/20270102213000_v50231_pump_catalogues.sql');
const families="'POOL','PM','CHCA','MOVITEK'";

module.exports=async function test({exec,query,one,brand,customer,key,quote}){
  const migration=fs.readFileSync(process.env.KEYSUITE_TEST_V50231_SQL || file,'utf8');
  const expectations=fs.readFileSync(path.join(__dirname,'../supabase/verify_v50230.sql'),'utf8');
  // The baseline fixture executes the installed definitions. Mirror production's
  // explicit function grants before exercising the migration's ACL guard.
  for(const [,name,acl] of expectations.matchAll(/\('([^']+)','[0-9a-f]+','postgres','\{([^}]+)\}'\)/g)){
    await exec(`revoke all on function ${name} from public, authenticated, service_role;`);
    for(const entry of acl.split(',')){
      const role=entry.split('=')[0];
      await exec(`grant execute on function ${name} to ${role};`);
    }
  }
  const current=async()=>JSON.stringify(await query(expectations));
  const before=await current();
  assert.equal(JSON.parse(before)[0].functions_ok,true);
  const verification=name=>fs.readFileSync(path.join(__dirname,'../supabase',name+'_v50231.sql'),'utf8');
  const [preflight]=await query(verification('preflight'));
  assert.equal(preflight.functions_ok,true);
  assert.equal(preflight.constraints_ok,true);
  assert.equal(preflight.target_models,0);
  await assert.rejects(exec(migration.replace(/commit;\s*$/i,'select 1/0; commit;')),/division by zero/);
  await exec('rollback');
  assert.equal(await current(),before);
  await exec(migration);
  await assert.rejects(exec(migration),/function drift/);
  await exec('rollback');
  const [postflight]=await query(verification('verify'));
  assert.equal(postflight.functions_ok,true);
  assert.equal(postflight.seal_rls,true);
  assert.equal(postflight.seal_anon_denied,true);
  assert.equal(postflight.new_price_rows,0);
  assert.equal(postflight.new_rate_rows,0);
  for(const field of ['prior_models','prior_configurations','prior_hsc','prior_prices','prior_rates','prior_brand_mapping',
    'catalogue_policy_digest','stock_trigger_digest'])assert.equal(postflight[field],preflight[field],field);
  const existing=JSON.parse(await current())[0], baseline=JSON.parse(before)[0];
  for(const name of ['catalogue_policy_digest','stock_trigger_digest','prior_hsc_catalogue_digest','brand_mapping_digest'])
    assert.equal(existing[name],baseline[name]);
  const catalogue=await query(`select m.family,count(distinct m.id)::int as models,count(*)::int as slots
    from public.ks_horizontal_pump_models m join public.ks_horizontal_pump_configurations c
      on (m.family,m.id)=(c.family,c.model_id)
    where m.family in (${families}) group by m.family order by m.family`);
  assert.deepEqual(catalogue,[
    {family:'CHCA',models:398,slots:1194},{family:'MOVITEK',models:38,slots:114},
    {family:'PM',models:12,slots:12},{family:'POOL',models:13,slots:18}
  ]);
  await exec("set fixture.role='owner'; update public.ks_user_access set role='owner'");
  const receive=(k,v)=>one("select keystock.receipt_configuration_v102('synthetic-tenant',$1,'{}',$2)",[k,v]);
  const accepted=[
    ['POOL:pool-300','POOL:M','Pool 300M','1Ph','Technopolymer'],
    ['PM:sil-100-32pm','PM:3Ph','SIL 100-32PM','3Ph','CI / CI / SS'],
    ['CHCA:chca-1-2','CHCA:CHCAS','CHCAS 1-2','3Ph','Stainless Steel 304'],
    ['MOVITEK:movitek-10-5','MOVITEK:MOVITEKN','MovitekN 10-5','3Ph','Stainless Steel 316']
  ];
  await exec(`update public.ks_customer_brand_price_preference_v41710 set selection=
    ${quote(JSON.stringify({price_keys:accepted.map(r=>key(r[0].split(':')[0]))}))}`);
  for(const [item,variant,model,phase,material] of accepted){
    const [family,id]=item.split(':');
    const config=await receive(item,variant);
    assert.equal(await receive(item,variant),config);
    const source={product_family:family,product_id:id,model,variant,stock_variant:variant,
      v41413_price_group_code:family,v391_brand_id:brand,customer_id:customer,pump_material:material,motor_phase:phase};
    await query("select keystock.horizontal_pump_check_commercial('{}',$1,'synthetic-tenant',$2,$3)",
      [JSON.stringify(source),customer,family]);
    assert((await one('select public.keysuite_quick_stock_v50210(array[$1])',[family]))
      .some(row=>row.key===item&&row.catalogue_variants.includes(variant)));
  }
  await assert.rejects(receive('POOL:xl-pool-655','POOL:M'),/exact catalogue configuration/);
  await assert.rejects(receive('PM:sil-100-32pm','PM:1Ph'),/exact catalogue configuration/);
  await assert.rejects(receive('MOVITEK:movitek-10-5','CHCA:CHCAS'),/exact catalogue configuration/);
  await exec(`set fixture.role='staff'; update public.ks_user_access set role='staff';
    update public.ks_user_selection_scope_v41706 set selection_scope='{"keys":["${key('BMB')}"]}'`);
  await exec('set role authenticated');
  assert.equal(await one(`select count(*) from public.ks_horizontal_pump_models where family in (${families})`),0);
  assert.equal(await one('select count(*) from public.ks_vertical_seal_prices_v50231'),0);
  await exec('reset role');
  await assert.rejects(receive('POOL:pool-300','POOL:M'),/outside your stock authority/);
  await exec(`update public.ks_user_selection_scope_v41706 set selection_scope='{"keys":["${brand}|*"]}'`);
  assert.equal(await one(`select count(*) from keystock.catalog() where family in (${families})`),461);
  await exec("set fixture.role='owner'; update public.ks_user_access set role='owner'; set role authenticated");
  assert.equal(await one('select count(*) from public.ks_vertical_seal_prices_v50231'),6);
  assert.equal((await query("update public.ks_vertical_seal_prices_v50231 set sic_sic=0 where company_id='' returning company_id")).length,0);
  await exec(`insert into public.ks_vertical_seal_prices_v50231 (family,seal_group,ca_sic,sic_sic,tc_tic)
    values ('MOVITEK','8–20',0,333,444)`);
  assert.equal(Number(await one("select sic_sic from public.ks_vertical_seal_prices_v50231 where family='MOVITEK' and company_id='synthetic-tenant'")),333);
  await exec('reset role');
  const updated=await query(`select p.oid::regprocedure::text signature,md5(pg_get_functiondef(p.oid)) digest
    from pg_proc p where p.prokind='f' and p.pronamespace in ('keystock'::regnamespace,'keysuite_staff'::regnamespace,'public'::regnamespace) order by 1`);
  if(process.env.KEYSUITE_DUMP_V50231_DIGESTS)console.log('V50231_FUNCTION_DIGESTS '+JSON.stringify(updated));
  console.log('PASS V5.02.31 migration, rollback, replay, catalogue, exact receipt configurations, Quick Stock, commercial identity, scope and seal RLS.');
};

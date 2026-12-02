'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');

const dir=path.join(__dirname,'../supabase/migrations');
const migration=part=>fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(f=>f.includes(part))),'utf8');
const owner='10000000-0000-4000-8000-000000000001';
const mk='10000000-0000-4000-8000-000000000002';
const aaa='10000000-0000-4000-8000-000000000003';
const brand='10000000-0000-4000-8000-000000000004';
const other='10000000-0000-4000-8000-000000000005';
const ok='10000000-0000-4000-8000-000000000006';
const fresh='10000000-0000-4000-8000-000000000007';

async function run(){
  const db=new PGlite();
  try{
    await db.exec(`
      create role anon;create role authenticated;create role service_role;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as
        $$ select jsonb_build_object('email',current_setting('request.jwt.claim.email',true)) $$;
      create table auth.users(id uuid primary key,email text,deleted_at timestamptz);
      create table public.ks_user_access(email text primary key,company_id text,display_name text,active boolean,role text);
      create table public.ks_pricing_categories(id text primary key,category_name text,is_active boolean);
      create table public.ks_oem_brands(id uuid primary key,company_id text,brand_name text,active boolean,brand_type text);
      create table public.ks_oem_brand_family_map(id uuid primary key,company_id text,brand_id uuid,
        master_family text,master_series text,selling_series text,active boolean,updated_at timestamptz);
      create table public.ks_oem_brand_series(company_id text,brand_id uuid,product_group text,
        brand_series text,active boolean,updated_at timestamptz,primary key(company_id,brand_id,product_group));
      create table public.ks_customers(id uuid primary key,company_id text,company_name text,status text,
        pricing_category_id text,assigned_user_email text,created_by_email text,
        business_registration_no text,tin_number text,contacts jsonb default '[]');
      grant select,insert,update on public.ks_customers to authenticated;
      create table public.ks_customer_pricing_settings(customer_id uuid primary key,commission numeric default 0,
        set_discount numeric default 0,final_discount numeric default 0,updated_at timestamptz,updated_by text);
      create table public.ks_customer_brand_margins(company_id text,customer_id text,brand_id uuid,margin numeric,
        updated_at timestamptz,primary key(company_id,customer_id,brand_id));
      create function public.keysuite_current_email() returns text language sql stable as $$select lower(auth.jwt()->>'email')$$;
      create function public.keysuite_current_company_id() returns text language sql stable security definer set search_path=''
        as $$select company_id from public.ks_user_access where email=public.keysuite_current_email() and active$$;
      create function public.keysuite_current_role() returns text language sql stable security definer set search_path=''
        as $$select role from public.ks_user_access where email=public.keysuite_current_email() and active$$;
      create function public.keysuite_role_permission_v40407(text) returns text language sql stable as
        $$select case when public.keysuite_current_role()='owner' then 'full' else 'none' end$$;
      create function public.keysuite_assign_customer_pricing_category_v124(text,text) returns void
        language sql security definer set search_path='' as $$
        update public.ks_customers set pricing_category_id=$2 where id::text=$1 and company_id=public.keysuite_current_company_id()
      $$;
      create function public.keysuite_get_customer_pricing_v222() returns void language sql security definer set search_path='' as $$
        insert into public.ks_customer_pricing_settings(customer_id)
          select id from public.ks_customers where company_id=public.keysuite_current_company_id() on conflict do nothing
      $$;
      create function public.keysuite_save_customer_pricing_v222(uuid,numeric,numeric,numeric) returns void
        language sql security definer set search_path='' as $$
        update public.ks_customer_pricing_settings set commission=$2,set_discount=$3,final_discount=$4 where customer_id=$1
      $$;
      insert into auth.users values ('${owner}','owner@fixture.invalid'),('${mk}','mk@fixture.invalid');
      insert into public.ks_user_access values
        ('owner@fixture.invalid','test','Owner',true,'owner'),('mk@fixture.invalid','test','Mee Kwan',true,'user');
      insert into public.ks_pricing_categories values ('ok','O.K.Pumps',true),('other','Other',true);
      insert into public.ks_oem_brands values
        ('${brand}','test','B.G.Reich',true,'master'),('${other}','test','-',true,'oem'),('${ok}','test','O.K. Pump',true,'oem');
    `);
    await db.exec(migration('V41710_GENERIC_CUSTOMER_PRICE_PREFERENCE'));
    await db.exec(migration('_v50095_staff_profiles'));
    await db.exec(migration('_v50099_pricing_profile_foundation'));
    await db.exec(migration('_v50100_staff_customer_inheritance'));
    const role=async(id,email)=>db.exec(`reset role;set role authenticated;
      set request.jwt.claim.sub='${id}';set request.jwt.claim.email='${email}@fixture.invalid'`);
    const profile={user_id:mk,staff_name:'MK / Mee Kwan',category_id:'ok',commission:.018,set_discount:.018,
      final_discount:.018,fuel_charge_rm:null,brand_margins:{[brand]:.18,[other]:0,[ok]:0},price_keys:[brand+'|BGJ']};
    const call=async(action,id,revision,p)=>(await db.query(
      'select keysuite_staff_profiles_v50099($1,$2,$3,$4) as result',[action,id,revision,JSON.stringify(p)])).rows[0].result;
    const amend=(action,p={})=>db.query('select keysuite_manage_staff_customer_pricing_v50100($1,$2,$3)',[aaa,action,JSON.stringify(p)]);
    await role(owner,'owner');
    const staff=await call('add',null,null,profile);
    await role(mk,'mk');
    await db.query("insert into public.ks_customers(id,company_id,company_name,status,pricing_category_id,assigned_user_email) values($1,'test','AAA','active','other','mk@fixture.invalid')",[aaa]);
    await assert.rejects(amend('edit',{category:'other'}),/Only the Owner/);
    await assert.rejects(db.query("update public.ks_customers set pricing_category_id='other' where id=$1",[aaa]),/confirmation/);
    const inspect=async()=>{
      await db.exec('reset role');
      const {rows:[c]}=await db.query(`select c.staff_pricing_mode,c.pricing_category_id,c.staff_fuel_charge_rm,
        s.commission,s.set_discount,s.final_discount,p.selection,(select jsonb_object_agg(brand_id,margin)
        from ks_customer_brand_margins where customer_id=c.id::text) as margins
        from ks_customers c join ks_customer_pricing_settings s on s.customer_id=c.id
        join ks_customer_brand_price_preference_v41710 p on p.customer_id=c.id::text where c.id=$1`,[aaa]);
      return c;
    };
    const initial=await inspect();
    assert.equal(initial.staff_pricing_mode,'live');
    assert.equal(initial.pricing_category_id,'ok');
    assert.equal(initial.staff_fuel_charge_rm,null);
    for(const field of ['commission','set_discount','final_discount'])assert.equal(Number(initial[field]),.018);
    assert.deepEqual(initial.selection.price_keys,profile.price_keys);
    assert.deepEqual(initial.margins,profile.brand_margins);
    await role(owner,'owner');
    await db.query('select public.keysuite_get_customer_pricing_v222()');
    await amend('edit',{rates:{commission:.04}});
    const fixed=await inspect();
    assert.equal(fixed.staff_pricing_mode,'fixed');
    assert.equal(Number(fixed.commission),.04);
    assert.equal(Number(fixed.set_discount),.018);
    assert.equal(Number(fixed.final_discount),.018);
    assert.deepEqual(fixed.margins,initial.margins);
    assert.deepEqual(fixed.selection,initial.selection);
    await role(owner,'owner');
    await call('edit',staff.id,staff.revision,{...profile,commission:.025,fuel_charge_rm:30,price_keys:[]});
    assert.deepEqual(await inspect(),fixed);
    await role(mk,'mk');
    await assert.rejects(amend('restore'),/Only the Owner/);
    await role(owner,'owner');
    await amend('restore');
    const live=await inspect();
    assert.equal(live.staff_pricing_mode,'live');
    assert.equal(Number(live.commission),.025);
    assert.equal(Number(live.staff_fuel_charge_rm),30);
    assert.deepEqual(live.selection.price_keys,[]);
    console.log('PASS MK / AAA staff link, category/rates/fuel/zero and nonzero margins, preference, Fixed snapshot, subsequent staff edit, Owner-only Restore.');
    if(process.argv.includes('--phase3')||process.argv.includes('--v50103'))await phase3(db,role,amend,inspect);
    if(process.argv.includes('--v50103'))await require('./v50103-staff-retirement.cjs')({db,role,amend,call,migration,owner,mk,aaa,fresh});
  }finally{await db.close();}
}

async function phase3(db,role,amend,inspect){
  await db.exec('reset role');
  await db.exec(migration('V41706_KEYLARGO_ROLE_SCOPE_PERSISTENCE'));
  await db.exec(migration('_v50047_product_family_registry'));
  const scopes=[brand+'|*',brand+'|G','KEYLARGO|*',ok+'|*'];
  const setScope=keys=>db.query("select keysuite_set_user_selection_scope_v41706('mk@fixture.invalid',$1)",[JSON.stringify({keys})]);
  await role(owner,'owner');
  await setScope(scopes);
  const saveMapping=(group,mappingId,selling=group,brandId=other,master=group)=>db.query(
    'select keysuite_save_oem_series_mapping_v41503($1)',[JSON.stringify({
      id:mappingId,brand_id:brandId,price_group_code:group,brand_series:group,master_series:master,selling_series:selling
    })]);
  const mappingIds=Array.from({length:7},(_,i)=>'20000000-0000-4000-8000-00000000000'+(i+1));
  for(const [i,group] of ['ES','BFI','CHC_G1','CHC_G2'].entries())await saveMapping(group,mappingIds[i],group,ok);
  await assert.rejects(saveMapping('BGJ',mappingIds[4]),/Unsupported Price Group/);
  await db.exec('reset role');
  await db.exec(migration('_v50101_commercial_scope'));
  await db.exec(migration('_v50101_refresh_existing_live_preferences'));
  await role(owner,'owner');
  for(const [i,group] of ['BGJ','B','BCP'].entries())await saveMapping(group,mappingIds[i+4]);
  await saveMapping('BGJ',mappingIds[4],'XYZ');
  await assert.rejects(saveMapping('UNKNOWN',mappingIds[4]),/Unsupported Price Group/);
  await role(mk,'mk');
  await assert.rejects(saveMapping('BGJ',mappingIds[4]),/Owner\/Admin/);
  await db.exec('reset role');
  const {rows}=await db.query('select master_family,selling_series from ks_oem_brand_family_map where brand_id=$1 order by master_family',[other]);
  assert.deepEqual(rows.map(row=>[row.master_family,row.selling_series]),[['B','B'],['BCP','BCP'],['BGJ','XYZ']]);
  console.log('PASS 001a/b/d: reproduced BGJ rejection, then verified persist/edit for brandless BGJ/B/BCP and rejection of unknown group/non-manager.');
  const expected=[
    ...['B','BCP','BFI','BGF','BGJ','BSV','BSW','CHC_G1','CHC_G2','CR','ES','G','ISO','KV','MOTOR'].map(g=>brand+'|'+g),
    ...['BASEPLATE','COUPLING','KEYPLC','MANIFOLD'].map(g=>'KEYLARGO|'+g),
    ...['ES','BFI','CHC_G1','CHC_G2'].map(g=>ok+'|'+g)
  ].sort();
  assert.deepEqual((await inspect()).selection.price_keys,expected);
  await role(mk,'mk');
  await db.query("insert into ks_customers(id,company_id,company_name,status,assigned_user_email) values($1,'test','AAB fixture','active','mk@fixture.invalid')",[fresh]);
  const read=async id=>(await db.query('select keysuite_get_customer_price_preference_v41710($1) as pref',[id])).rows[0].pref.price_keys;
  const allowed=async key=>(await db.query('select keysuite_customer_price_access_v50101($1,$2) as ok',[aaa,key])).rows[0].ok;
  assert.deepEqual(await read(fresh),expected);
  assert.equal(await allowed(brand+'|BGJ'),true);
  assert.equal(await allowed(other+'|BGJ'),false);
  await role(owner,'owner');
  await setScope([brand+'|BGJ','KEYLARGO|COUPLING']);
  const changed=await inspect();
  assert.deepEqual(changed.selection.price_keys,[brand+'|BGJ','KEYLARGO|COUPLING'].sort());
  assert.equal(changed.pricing_category_id,'ok');
  assert.equal(Number(changed.commission),.025);
  assert.equal(Number(changed.set_discount),.018);
  assert.equal(Number(changed.final_discount),.018);
  assert.equal(Number(changed.staff_fuel_charge_rm),30);
  assert.equal(Number(changed.margins[brand]),.18);
  await role(owner,'owner');
  await amend('edit',{rates:{commission:.045}});
  await setScope([brand+'|CR']);
  const fixed=await inspect();
  assert.equal(fixed.staff_pricing_mode,'fixed');
  assert.deepEqual(fixed.selection,changed.selection);
  await role(mk,'mk');
  assert.equal(await allowed(brand+'|BGJ'),false);
  assert.equal(await allowed(brand+'|CR'),false);
  await assert.rejects(amend('restore'),/Only the Owner/);
  await role(owner,'owner');
  await amend('restore');
  assert.deepEqual((await inspect()).selection.price_keys,[brand+'|CR']);
  console.log('PASS 003a–e: existing Live repair, new registration inherits exact 23 keys, role updates, complete Fixed snapshot, server intersection, Owner-only Restore and existing financial inheritance.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});

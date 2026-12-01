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
      create table public.ks_oem_brands(id uuid primary key,company_id text,brand_name text,active boolean);
      create table public.ks_customers(id uuid primary key,company_id text,company_name text,status text,
        pricing_category_id text,assigned_user_email text,created_by_email text);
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
      insert into public.ks_oem_brands values ('${brand}','test','B.G.Reich',true),('${other}','test','Other',true);
    `);
    await db.exec(migration('V41710_GENERIC_CUSTOMER_PRICE_PREFERENCE'));
    await db.exec(migration('_v50095_staff_profiles'));
    await db.exec(migration('_v50099_pricing_profile_foundation'));
    await db.exec(migration('_v50100_staff_customer_inheritance'));
    const role=async(id,email)=>db.exec(`reset role;set role authenticated;
      set request.jwt.claim.sub='${id}';set request.jwt.claim.email='${email}@fixture.invalid'`);
    const profile={user_id:mk,staff_name:'MK / Mee Kwan',category_id:'ok',commission:.018,set_discount:.018,
      final_discount:.018,fuel_charge_rm:null,brand_margins:{[brand]:.18,[other]:0},price_keys:[brand+'|BGJ']};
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
  }finally{await db.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});

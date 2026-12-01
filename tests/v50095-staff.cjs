'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {PGlite} = require('@electric-sql/pglite');
const {JSDOM} = require('jsdom');
const root = path.join(__dirname, '..');
const staffMigration = path.join(root, 'supabase/migrations/20261127142209_v50095_staff_profiles.sql');

async function run() {
  const db = new PGlite();
  const owner = '00000000-0000-4000-8000-000000000001';
  const salesperson = '00000000-0000-4000-8000-000000000002';
  const otherOwner = '00000000-0000-4000-8000-000000000003';
  const manager = '00000000-0000-4000-8000-000000000004';
  const brand = '00000000-0000-4000-8000-000000000010';
  const otherBrand = '00000000-0000-4000-8000-000000000011';
  const claims = (role, id, email) => db.exec(`reset role;set role ${role};
    set request.jwt.claim.sub='${id}';set request.jwt.claim.email='${email}'`);
  const actingOwner = () => claims('authenticated',owner,'owner@fixture.invalid');
  const call = async (action, id = null, revision = null, profile = null) =>
    (await db.query('select public.keysuite_staff_profiles_v50095($1,$2,$3,$4) as result',
      [action,id,revision,profile===null?null:JSON.stringify(profile)])).rows[0].result;
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as
        $$ select jsonb_build_object('email',current_setting('request.jwt.claim.email',true)) $$;
      create table auth.users (id uuid primary key, email text, deleted_at timestamptz);
      create table public.ks_user_access (email text primary key, company_id text, display_name text, active boolean, role text);
      create table public.ks_role_permissions (company_id text, role text, permissions jsonb, primary key(company_id,role));
      create table public.ks_pricing_categories (id text primary key, category_name text, is_active boolean);
      create table public.ks_oem_brands (id uuid primary key, company_id text, brand_name text, active boolean);
      create table public.ks_customers (id text primary key, pricing_category_id text);
      create table public.ks_quotations (id text primary key, amount numeric);
      insert into auth.users(id,email) values
        ('${owner}','owner@fixture.invalid'),('${salesperson}','sales@fixture.invalid'),
        ('${otherOwner}','other@fixture.invalid'),('${manager}','manager@fixture.invalid');
      insert into public.ks_user_access values
        ('owner@fixture.invalid','company-a','Owner',true,'owner'),
        ('sales@fixture.invalid','company-a','Salesperson',true,'user'),
        ('other@fixture.invalid','company-b','Other Company',true,'owner'),
        ('manager@fixture.invalid','company-a','Read-only Manager',true,'manager');
      insert into public.ks_role_permissions values ('company-a','manager','{"view_staff":"full"}');
      insert into public.ks_pricing_categories values ('contractor','Contractor',true),('dealer','Dealer',true);
      insert into public.ks_oem_brands values
        ('${brand}','company-a','B.G.Reich',true),('${otherBrand}','company-b','Other Brand',true);
      insert into ks_customers values ('existing','dealer');
      insert into ks_quotations values ('saved',12345);
      create function public.keysuite_current_company_id() returns text language sql stable security definer set search_path = ''
      as $$ select company_id from public.ks_user_access where email=auth.jwt()->>'email' and active $$;
      create function public.keysuite_role_permission_v40407(p_permission text) returns text language sql stable security definer set search_path = ''
      as $$ select coalesce(r.permissions->>p_permission,case when u.role='owner' then 'full' else 'none' end)
        from public.ks_user_access u left join public.ks_role_permissions r on u.company_id=r.company_id and u.role=r.role
        where u.email=auth.jwt()->>'email' and u.active $$;
    `);
    await db.exec(fs.readFileSync(staffMigration, 'utf8'));
    await claims('anon', owner, 'owner@fixture.invalid');
    await assert.rejects(call('list'), /permission denied/);
    await actingOwner();
    const profile = {user_id:salesperson,staff_name:'Salesperson',category_id:'contractor',commission:.05,
      set_discount:.05,final_discount:.03,fuel_charge_rm:50,brand_margins:{[brand]:0}};
    const created = await call('add',null,null,profile);
    await assert.rejects(call('add',null,null,profile), /already has a Staff profile/);
    await assert.rejects(call('add',null,null,{...profile,user_id:otherOwner}), /active KeySuite account/);
    await assert.rejects(call('edit',created.id,1,{...profile,brand_margins:{[otherBrand]:.1}}), /company brands/);
    const {profiles,users,brands,categories} = await call('list');
    assert.equal(users.length,3);
    assert.deepEqual(brands.map(b => b.id),[brand]);
    assert.deepEqual(categories.map(c => c.name),['Contractor','Dealer']);
    assert.equal(profiles.length,1);
    for(const [key,value] of Object.entries(profile)) assert.deepEqual(profiles[0][key],value,key);
    const edited = await call('edit',created.id,1,{...profile,brand_margins:{[brand]:.15}});
    assert.equal(Number(edited.revision),2);
    await assert.rejects(call('edit',created.id,1,profile), /profile changed/);
    await claims('authenticated',salesperson,'sales@fixture.invalid');
    for (const action of ['list','add','edit','delete']) {
      await assert.rejects(call(action,created.id,2,profile), /Staff access denied/);
    }
    await assert.rejects(db.query('select * from keysuite_staff.profiles'), /permission denied/);
    await assert.rejects(db.query('select * from keysuite_staff.profile_audit'), /permission denied/);
    await assert.rejects(db.query("select keysuite_staff.manage_profile('list',null,null,null)"), /Staff access denied/);
    await claims('authenticated',salesperson,'owner@fixture.invalid');
    await assert.rejects(call('list'), /Staff access denied/);
    await claims('authenticated',otherOwner,'other@fixture.invalid');
    assert.deepEqual((await call('list')).profiles,[]);
    await assert.rejects(call('delete',created.id,2), /profile unavailable/);
    await claims('authenticated',manager,'manager@fixture.invalid');
    assert.equal((await call('list')).profiles[0].id,created.id);
    await assert.rejects(call('edit',created.id,2,profile), /action denied/);

    await actingOwner();
    const dom = new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'),{runScripts:'outside-only',url:'https://keysuite.test/'});
    try {
      const w = dom.window;
      const node = id => w.document.getElementById(id);
      let level = 'full', rpcCount = 0, pending;
      w.KeySuitePermissions = {level: () => level};
      w.KeySuiteAuth = {getClient: () => ({rpc: (_, args) => {
        ++rpcCount;
        pending = call(args.p_action,args.p_id,args.p_revision,args.p_profile).then(data => ({data}));
        return pending;
      }})};
      w.eval(fs.readFileSync(path.join(root,'staff-v50095.js'),'utf8'));
      node('staffManagement').classList.add('active');
      const open = () => w.dispatchEvent(new w.CustomEvent('KEYSUITE_PAGE_CHANGED',{detail:{page:'staffManagement'}}));
      open(); await pending; await new Promise(resolve => setImmediate(resolve));
      assert.match(node('staffProfileList').textContent,/Salesperson/);
      node('staffProfileList').querySelector('[data-staff-edit]').click();
      const form = node('staffProfileForm');
      assert.equal(form.elements['brand_'+brand].value,'15');
      assert.equal(form.elements.fuel_charge_rm.value,'50');
      const before = rpcCount;
      level = 'none';
      w.dispatchEvent(new w.Event('keysuite-permissions-changed'));open();
      assert.equal(node('staffProfileList').textContent,'');
      assert.equal(node('staffProfileEditor').textContent,'');
      assert.equal(node('staffAdd').hidden,true);
      assert.equal(rpcCount,before);
      assert.equal(w.localStorage.length,0);
    } finally { dom.window.close(); }

    await call('delete',created.id,2);
    assert.deepEqual((await call('list')).profiles,[]);
    await db.exec('reset role');
    const audit = (await db.query('select action, previous_profile, current_profile from keysuite_staff.profile_audit')).rows;
    assert.deepEqual(audit.map(row=>row.action).sort(),['add','delete','edit']);
    assert.equal(audit.find(row=>row.action==='edit').previous_profile.brand_margins[brand],0);
    assert.equal(audit.find(row=>row.action==='edit').current_profile.brand_margins[brand],.15);
    assert.equal((await db.query("select pricing_category_id from ks_customers where id='existing'")).rows[0].pricing_category_id,'dealer');
    assert.equal(Number((await db.query("select amount from ks_quotations where id='saved'")).rows[0].amount),12345);
    console.log('PASS Staff staging migration, CRUD, 0% and 15% margins, audit records, role and tenant denial, editor clearance, unchanged existing fixture rows.');

    await actingOwner();
    const originalProfile = await call('add',null,null,profile);
    await db.exec('reset role');
    const migration = fs.readFileSync(path.join(root,'supabase/migrations/20261201071354_v50099_pricing_profile_foundation.sql'),'utf8');
    await db.exec(migration);
    await db.exec(migration);
    const manage = async (action, id = null, revision = null, input = null) =>
      (await db.query('select public.keysuite_staff_profiles_v50099($1,$2,$3,$4) as result',
        [action,id,revision,input===null?null:JSON.stringify(input)])).rows[0].result;
    await actingOwner();
    assert.equal((await manage('list')).price_preferences_available,true);
    assert.equal((await manage('list')).profiles[0].price_keys,null);
    const keys = [brand+'|B',brand+'|BCP','KEYLARGO|KEYPLC'];
    await manage('edit',originalProfile.id,1,{...profile,price_keys:[...keys,keys[0]]});
    assert.deepEqual((await manage('list')).profiles[0].price_keys,[...keys].sort());
    await assert.rejects(manage('edit',originalProfile.id,1,{...profile,price_keys:[]}),/profile changed/);
    await assert.rejects(manage('edit',originalProfile.id,2,{...profile,price_keys:[otherBrand+'|B']}),/Invalid company/);
    assert.equal((await manage('list')).profiles[0].revision,2);
    assert.deepEqual((await manage('list')).profiles[0].price_keys,[...keys].sort());
    await manage('edit',originalProfile.id,2,{...profile,price_keys:[]});
    assert.deepEqual((await manage('list')).profiles[0].price_keys,[]);
    await claims('authenticated',salesperson,'sales@fixture.invalid');
    await assert.rejects(manage('list'),/Staff access denied/);
    await assert.rejects(db.query('select price_keys from keysuite_staff.profiles'),/permission denied/);
    await claims('authenticated',otherOwner,'other@fixture.invalid');
    assert.deepEqual((await manage('list')).profiles,[]);
    await claims('anon',owner,'owner@fixture.invalid');
    await assert.rejects(manage('list'),/permission denied/);
    await db.exec('reset role');
    const storedAudit=(await db.query("select current_profile->'price_keys' as keys from keysuite_staff.profile_audit where action='edit' and (current_profile->>'revision')::int=3")).rows;
    assert.deepEqual(storedAudit,[{keys:[]}]);
    await db.exec(fs.readFileSync(path.join(root,'supabase/rollback_v50099_staff_preferences.sql'),'utf8'));
    await actingOwner();
    assert.deepEqual((await call('list')).profiles[0].price_keys,[]);
    await assert.rejects(manage('list'),/does not exist/);
    console.log('PASS V5.00.99 preference migration replay, null versus empty, B/BCP persistence, tenant and actor checks, stale revisions, atomic rejection and preference audit.');
  } finally { await db.close(); }
}

run().catch(error => { console.error(error); process.exitCode = 1; });

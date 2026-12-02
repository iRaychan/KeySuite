'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const {JSDOM} = require('jsdom');
const read = file => fs.readFileSync(require.resolve('../'+file),'utf8');

module.exports = async ({db,role,amend,call,migration,owner,mk,aaa,fresh}) => {
  await db.exec('reset role');
  const migrationSql = migration('_v50103_customer_identity_staff_retirement');
  await db.exec(migrationSql);
  const rollback = read('supabase/rollback_v50103_before_use.sql');
  await db.exec(rollback);
  await db.exec(migrationSql);
  await db.exec(migrationSql);
  const snapshot = async () => (await db.query(`
    select c.id,c.company_id,c.company_name,c.assigned_user_email,c.created_by_email,c.contacts,
      c.pricing_category_id,c.staff_fuel_charge_rm,s.commission,s.set_discount,s.final_discount,p.selection,
      (select jsonb_object_agg(brand_id,margin) from ks_customer_brand_margins where customer_id=c.id::text) margins
    from ks_customers c join ks_customer_pricing_settings s on s.customer_id=c.id
    join ks_customer_brand_price_preference_v41710 p on p.customer_id=c.id::text
    where c.id in ($1,$2) order by c.id`,[aaa,fresh])).rows;
  const retire = async (id,revision,confirmation=null) => (await db.query(
    'select keysuite_retire_staff_profile_v50103($1,$2,$3) as result',[id,revision,confirmation]
  )).rows[0].result;
  const authUsers = async () => (await db.query('select count(*)::int from auth.users')).rows[0].count;

  await db.query(`update ks_customers set business_registration_no='AB-0123',tin_number='C 99',
    contacts='[{"name":"Fixture contact"}]' where id in ($1,$2)`,[aaa,fresh]);
  await db.exec(`create table fixture_quotations(id int primary key, customer_id uuid references ks_customers(id), body text);
    insert into fixture_quotations values(1,'${aaa}','original quotation description 50HP 2P');`);
  const quotation = (await db.query('select * from fixture_quotations')).rows;
  const userCount = await authUsers();
  await role(owner,'owner');
  const staff = (await call('list')).profiles[0];
  assert.equal((await retire(staff.id,staff.revision)).customers.every(row=>row.mode==='live'),true);
  await amend('edit',{rates:{commission:.15},fuel_charge_rm:0});
  const before = await retire(staff.id,staff.revision);
  assert.equal(before.count,2);
  assert.deepEqual(before.customers.map(row=>row.mode).sort(),['fixed','live']);
  await assert.rejects(call('delete',staff.id,staff.revision),/deletion confirmation/);
  await assert.rejects(retire(staff.id,staff.revision,'stale confirmation'),/Linked customers changed/);
  await role(mk,'mk');
  await assert.rejects(retire(staff.id,staff.revision),/authorized Owner/);
  await db.exec('reset role; set role anon');
  await assert.rejects(retire(staff.id,staff.revision),/permission denied/);
  await db.exec('reset role');
  const original = await snapshot();
  const keys = (await db.query('select distinct customer_entity_key from ks_customers where id in ($1,$2)',[aaa,fresh])).rows;
  assert.equal(keys.length,1);
  await assert.rejects(db.query(`insert into ks_customers(id,company_id,company_name,status,assigned_user_email,
    business_registration_no,tin_number) values (gen_random_uuid(),'test','Same registered company','active','MK@fixture.invalid','AB0123','C-99')`),
  /active customer account already exists/);
  await role(owner,'owner');
  await db.exec('reset role');
  const namesake = (await db.query(`insert into ks_customers(id,company_id,company_name,status,assigned_user_email,
    business_registration_no,tin_number) values (gen_random_uuid(),'test','AAA','active','owner@fixture.invalid','OTHER','C-99')
    returning customer_entity_key`)).rows[0];
  assert.notEqual(namesake.customer_entity_key,keys[0].customer_entity_key);
  await db.exec(`create function fixture_fail_retirement() returns trigger language plpgsql as $$
    begin raise exception 'forced failure after customers were processed'; end $$;
    create trigger zz_fixture_fail before delete on keysuite_staff.profiles for each row execute function fixture_fail_retirement();`);
  await role(owner,'owner');
  await assert.rejects(retire(staff.id,staff.revision,before.confirmation),/forced failure/);
  await db.exec('reset role');
  assert.deepEqual(await snapshot(),original);
  assert.equal((await db.query('select count(*)::int from ks_customers where staff_pricing_profile_id=$1',[staff.id])).rows[0].count,2);
  await db.exec('drop trigger zz_fixture_fail on keysuite_staff.profiles');
  await role(owner,'owner');
  assert.deepEqual(await retire(staff.id,staff.revision,before.confirmation),{deleted:true,count:2});
  await db.exec('reset role');
  const final = await snapshot();
  assert.deepEqual(final,original);
  const dom = new JSDOM(read('index.html'), {url:'https://fixture.invalid',runScripts:'outside-only'});
  for(const file of ['product-family-registry-v50047.js','customer-selection.js','pricing.js'])dom.window.eval(read(file));
  const price = row => {
    const customer={id:row.id,pricingCategoryId:row.pricing_category_id,staffFuelChargeRm:row.staff_fuel_charge_rm==null?null:Number(row.staff_fuel_charge_rm)};
    const category={id:row.pricing_category_id,productRules:{ES:{currencies:['MYR'],margin:.1}}};
    dom.window.KeySuiteV391={customerBrandMargin:()=>Number(Object.values(row.margins).find(value=>value>0)||0)};
    dom.window.KeySuitePricing.init({categories:[category],customerPricingRows:[{...row,customerId:row.id}]},{role:'owner'});
    return dom.window.KeySuitePricing.calculatePrice({MYR:{CI:1000}},'CI',category,'ES',{customer}).finalPrice;
  };
  const prices = original.map(price);
  assert(prices.every(price=>price>0));
  assert.deepEqual(final.map(price),prices);
  assert.notEqual(prices[0],prices[1]);
  dom.window.close();
  assert.equal(await authUsers(),userCount);
  assert.deepEqual((await db.query('select * from fixture_quotations')).rows,quotation);
  assert.equal((await db.query(`select count(*)::int from ks_customers
    where id in ($1,$2) and staff_pricing_mode='fixed' and staff_pricing_profile_id is null`,[aaa,fresh])).rows[0].count,2);
  await assert.rejects(db.exec(rollback),/Detached Fixed pricing exists/);
  await db.exec('rollback');
  await role(owner,'owner');
  const replacement = await call('add',null,null,{user_id:mk,staff_name:'Replacement',category_id:'ok',
    commission:0,set_discount:0,final_discount:0,brand_margins:{}});
  const unlinked = await retire(replacement.id,replacement.revision);
  assert.equal(unlinked.count,0);
  assert.equal((await retire(replacement.id,replacement.revision,unlinked.confirmation)).deleted,true);
  for(const mode of ['live','fixed']){
    const profile = await call('add',null,null,{user_id:mk,staff_name:mode,category_id:'ok',
      commission:.04,set_discount:.02,final_discount:.03,brand_margins:{}});
    await role(mk,'mk');
    const row=(await db.query(`insert into ks_customers(id,company_id,company_name,status,assigned_user_email)
      values(gen_random_uuid(),'test','Isolated '||$1,'active','mk@fixture.invalid') returning id`,[mode])).rows[0];
    await role(owner,'owner');
    if(mode==='fixed')await db.query("select keysuite_manage_staff_customer_pricing_v50100($1,'edit','{\"rates\":{\"commission\":0.1}}')",[row.id]);
    const preview=await retire(profile.id,profile.revision);
    assert.equal(preview.count,1);
    assert.equal(preview.customers[0].mode,mode);
    await retire(profile.id,profile.revision,preview.confirmation);
    const saved=(await db.query('select staff_pricing_mode,staff_pricing_profile_id from ks_customers where id=$1',[row.id])).rows[0];
    assert.deepEqual(saved,{staff_pricing_mode:'fixed',staff_pricing_profile_id:null});
  }
  await db.exec("reset role; reset request.jwt.claim.sub; reset request.jwt.claim.email");
  // Exercise the evidence guard with synthetic tax identifiers.
  const hash = value => createHash('md5').update(value).digest('hex').slice(0,10);
  const reconciliation = read('supabase/reconcile_keylargo_contacts_v50103.sql')
    .replace('9624d9c827',hash('FIXTUREREG')).replace('1229206f6c',hash('FIXTURETIN'));
  await db.exec(`
    insert into public.ks_user_access values
      ('mee@fixture.invalid','COID00001','Mee Kwan',true,'user'),
      ('karen@fixture.invalid','COID00001','Karen',true,'user');
    insert into ks_customers(id,company_id,company_name,status,assigned_user_email,business_registration_no,tin_number,contacts)
    values
      ('d84e5b1d-b62d-4322-8daf-8ad7a9b69d1f','COID00001','Keylargo Industrial Sdn Bhd','active','ray@fixture.invalid','FIXTURE-REG','FIXTURE-TIN','[{"name":"Ray Chan"}]'),
      ('c2aac315-36c0-4027-a22e-eb98c9145823','COID00001','Keylargo Industrial Sdn Bhd','active','mee@fixture.invalid','FIXTURE-REG','FIXTURE-TIN','[]'),
      ('83c793e3-b933-4b50-8654-90d6e44dddc4','COID00001','Keylargo Industrial Sdn Bhd','active','karen@fixture.invalid','FIXTURE-REG','FIXTURE-TIN','[]');`);
  const contacts = async () => (await db.query(`select count(*)::int as accounts,
    count(distinct customer_entity_key)::int as companies,sum(jsonb_array_length(contacts))::int as contacts
    from ks_customers where company_id='COID00001'`)).rows[0];
  assert.deepEqual(await contacts(),{accounts:3,companies:1,contacts:1});
  await db.exec(reconciliation);
  await db.exec(reconciliation);
  assert.deepEqual(await contacts(),{accounts:3,companies:1,contacts:3});
  await db.exec(read('supabase/validate_v50103.sql'));
  console.log('PASS migration reapply, company identity, mixed and unlinked deletion, owner-only, stale confirmation, atomic rollback, pricing snapshots and selling-price parity, contacts, accounts and quotation references.');
};

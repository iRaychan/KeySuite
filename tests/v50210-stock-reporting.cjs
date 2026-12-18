'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {as,rpc}=require('./v50051-db.cjs');
const {fixture}=require('./v50093-db.cjs');
const root=path.resolve(__dirname,'../supabase');

(async()=>{
  const db=await fixture();
  const company='test-links';
  const stock=(action,p={})=>rpc(db,action,{config_client:'v104',ledger_client:'v102',stock_client:'v105',request_id:randomUUID(),...p});
  const report=async(families)=>(await db.query('select public.keysuite_quick_stock_v50210($1) data',[families])).rows[0].data;
  try{
    const customerId=randomUUID();
    await db.exec('reset role');
    await db.query("insert into public.ks_customers(id,company_id,company_name,status) values ($1,$2,'Fixture','active')",[customerId,company]);
    await as(db,'owner',company);
    const {catalog,locations,suppliers}=await stock('state');
    const item=catalog.find(model=>model.family==='ES'&&model.choices.length>=2);
    const [initial,other]=item.choices.map(choice=>choice.code);
    const location=locations[0].id;
    const receive=(variant,quantity)=>stock('ledger_receive',{
      family:'ES',supplier_id:suppliers[0].id,date:'2026-12-18',
      rows:[{item_key:item.key,location_id:location,quantity,unit_cost_myr:120,variant,selections:{},serials:[]}]
    });
    await receive(initial,7);
    await receive(other,3);
    const before=await stock('state');
    const configuration=before.configurations.find(row=>row.item_key===item.key&&row.variant===initial);
    await stock('ledger_reserve',{configuration_id:configuration.id,source_location:location,quantity:2,date:'2026-12-18',customer_id:customerId,customer_name:'Fixture',reason:'Fixture verification'});
    const reserved=await stock('state');
    const position=reserved.ledger.positions.find(row=>row.configuration_id===configuration.id);
    await db.exec('reset role');
    await db.query('update keystock.positions set quantity=quantity-1 where company_id=$1 and id=$2',[company,position.id]);
    await db.query('insert into keystock.incomplete_units_v105(company_id,position_id,configuration_id,location_id) values ($1,$2,$3,$4)',
      [company,position.id,configuration.id,location]);
    await db.exec(fs.readFileSync(path.join(root,'migrations/20261218190000_v50210_stock_check.sql'),'utf8'));
    await as(db,'owner',company);
    const ledger=await stock('state');
    const rows=await report(['ES']);
    assert.ok(rows.every(row=>row.family==='ES'));
    const configs=rows.find(row=>row.key===item.key).configurations;
    const counts=row=>[row.total,row.reserve,row.incomplete,row.on_hand];
    assert.deepEqual(counts(configs.find(row=>row.variant===initial)),[7,2,1,4]);
    assert.deepEqual(counts(configs.find(row=>row.variant===other)),[3,0,0,3]);
    assert.ok(rows.some(row=>!row.configurations.length));
    assert.doesNotMatch(JSON.stringify(rows),/supplier|cost|unit_cost/);
    assert.deepEqual((await stock('state')).ledger,ledger.ledger);
    await db.exec(`reset role;
      insert into public.ks_role_permissions(company_id,role,permissions)
        values ('test-links','user','{"view_stock":"none"}')
        on conflict(company_id,role) do update set permissions=excluded.permissions;`);
    await as(db,'user',company,false);
    await assert.rejects(report(['ES']),{code:'42501'});
    await as(db,'owner','other-tenant');
    assert.ok((await report(['ES'])).every(row=>!row.configurations.length));
    await db.exec('reset role; set role anon');
    await assert.rejects(report(['ES']),{code:'42501'});
    await db.exec('reset role');
    await db.exec(fs.readFileSync(path.join(root,'rollback_v50210_stock_check.sql'),'utf8'));
    await as(db,'owner',company);
    await assert.rejects(report(['ES']),{code:'42883'});
    assert.deepEqual((await stock('state')).ledger,ledger.ledger);
    console.log('Stock migration passed configuration, reserve, incomplete, authority, tenancy, read-only and rollback checks.');
  }finally{await db.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

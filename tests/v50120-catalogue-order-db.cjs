'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {as,rpc}=require('./v50051-db.cjs');
const {fixture}=require('./v50093-db.cjs');
const files=path.join(__dirname,'../supabase/migrations');
const read=part=>fs.readFileSync(path.join(files,fs.readdirSync(files).find(file=>file.includes(part))),'utf8');

(async()=>{
  const db=await fixture();
  try {
    await db.exec('reset role');
    const gSql=read('_v50068_kv_g_series');
    await db.exec(gSql.slice(gSql.indexOf('create table if not exists public.ks_products_g('),gSql.indexOf('alter table public.ks_products_g enable')));
    const bcSql=read('_v50098_b_bcp_catalogue');
    await db.exec(bcSql.slice(bcSql.indexOf('create table if not exists public.ks_products_bc'),bcSql.indexOf('-- Extend the existing owner-only pricing settings')));
    const bgjSql=read('_v50100_bgj_catalogue');
    await db.exec(bgjSql.slice(bgjSql.indexOf('create table public.ks_products_bgj'),bgjSql.indexOf('-- Extend the existing validated pricing writers')));
    await as(db,'owner','test-links');
    const stock=()=>rpc(db,'state',{config_client:'v104',ledger_client:'v102',stock_client:'v105'});
    const before=await stock();
    const priorIso=before.catalog.find(row=>row.key==='ISO:iso-100-65-315');
    await rpc(db,'ledger_receive',{request_id:randomUUID(),config_client:'v104',stock_client:'v105',
      family:'ISO',supplier_id:before.suppliers[0].id,date:'2026-12-08',
      rows:[{item_key:priorIso.key,location_id:before.locations[0].id,variant:priorIso.choices[0].code,
        quantity:3,unit_cost_myr:135,selections:{},serials:[]}]});
    const baseline=await stock();
    await db.exec('reset role');
    const commercial=await db.query('select * from public.ks_bgj_prices order by product_id, material, currency');
    await db.exec(read('_v50120_catalogue_order'));
    const run=async(scope=null,codes=null,revision=null)=>
      (await db.query('select public.keysuite_catalogue_order_v50120($1,$2,$3) result',[scope,codes,revision])).rows[0].result;
    const all=async()=>{
      await db.exec('reset role');
      const sets=await db.query(`select family,array_agg(distinct choice->>'code' order by choice->>'code') codes
        from keystock.catalog() c cross join lateral jsonb_array_elements(c.choices) choice group by family order by family`);
      await as(db,'owner','test-links');
      return Object.fromEntries(sets.rows.map(row=>[row.family,row.codes]));
    };
    const catalogue=await all();
    const initial=await run();
    assert.deepEqual(initial.orders,{});
    assert(initial.defaults['@series'].includes('G'));
    for (const key of ['ES','ISO','CHC_G1','CHC_G2','CR','KV','BSV','BSW','MOTOR','BGF','BFI','B','BCP','BGJ','G']) {
      assert(initial.receivable.includes(key),key);
      assert(catalogue[key].length,key);
    }
    for (const key of ['GENERAL','KEYLAB','COUPLING','GWS','KEYPLC','MANIFOLD','BASEPLATE']) assert(!initial.receivable.includes(key),key);
    assert.equal(new Set(initial.receivable).size,initial.receivable.length);
    const data=await stock();
    for (const key of ['items','configurations','options','groups','mappings','series_mappings','reservations','ledger','locations','suppliers']) {
      assert.deepEqual(data[key],baseline[key],key);
    }
    const iso=data.catalog.find(row=>row.key==='ISO:iso-100-65-315');
    const isoShort=data.catalog.find(row=>row.key==='ISO:iso-100-65-315s');
    assert.equal(iso.model,'100-65-315');
    assert.deepEqual(iso.choices.map(option=>option.code).sort(),catalogue.ISO);
    assert.deepEqual(isoShort.choices.map(option=>option.code),['CI / SS / SS / MS']);
    const isoRanks=[...catalogue.ISO].reverse();
    const seriesRanks=Object.keys(catalogue).reverse();
    assert.deepEqual((await run('ISO',isoRanks,0)).orders.ISO,{codes:isoRanks,revision:1});
    await run('@series',seriesRanks,0);
    await assert.rejects(run('ISO',isoRanks,0),/Another user/);
    await assert.rejects(run('ISO',[...isoRanks.slice(1),isoRanks[1]],1),/Catalogue changed/);
    await assert.rejects(run('ISO',[...isoRanks.slice(1),'invented'],1),/Catalogue changed/);

    await as(db,'viewer','test-links');
    assert.deepEqual((await run()).orders.ISO.codes,isoRanks);
    await assert.rejects(run('ISO',isoRanks,1),/permission required/);
    await assert.rejects(db.query('select * from keystock.catalogue_order_v50120'),/permission denied/);
    await as(db,'owner','another-company');
    assert.deepEqual((await run()).orders,{});
    await db.exec('reset role;set role anon');
    await assert.rejects(run(),/permission denied/);

    await db.exec('reset role');
    await db.query("insert into keystock.static_refs values ('QA:pump','QA','QA Pump','Fixture',$1)",[JSON.stringify([{code:'Q1',label:'Fixture variant'}])]);
    await as(db,'owner','test-links');
    const extended=await run();
    assert(extended.receivable.includes('QA'));
    assert.deepEqual(extended.orders['@series'].codes,seriesRanks);
    assert(!extended.defaults['@series'].includes('QA'));
    const now=await stock();
    assert(now.catalog.some(row=>row.key==='QA:pump'));
    assert(!now.items.some(row=>row.key==='QA:pump'));
    await run('@series',[...seriesRanks,'QA'],1);
    const receive=async (model,variant)=>rpc(db,'ledger_receive',{
      request_id:randomUUID(),config_client:'v104',stock_client:'v105',
      family:model.family,supplier_id:now.suppliers[0].id,date:'2026-12-09',
      rows:[{item_key:model.key,location_id:now.locations[0].id,variant,quantity:1,unit_cost_myr:100,selections:{},serials:[]}]
    });
    const bgj=now.catalog.find(row=>row.family==='BGJ');
    assert(bgj.key.startsWith('BGJ:'));
    await assert.rejects(receive(bgj,'invented'),/BGJ pump material/);
    await receive(bgj,bgj.choices[0].code);
    const g=now.catalog.find(row=>row.family==='G');
    await assert.rejects(receive(g,g.choices[0].code==='M'?'T':'M'),/exact close-coupled pump SKU/);
    await receive(g,g.choices[0].code);
    await receive(now.catalog.find(row=>row.key==='QA:pump'),'Q1');
    const after=await stock();
    for (const item of [bgj.key,g.key,'QA:pump']) assert(after.configurations.some(c=>c.item_key===item));
    await db.exec('reset role');
    assert.deepEqual((await db.query('select * from public.ks_bgj_prices order by product_id, material, currency')).rows,commercial.rows);
    console.log('PASS tenant scope, authorized shared reads, role and anonymous checks, stale revisions, duplicate and invented codes, exact ISO variants, catalogue versus physical stock, BGJ/G receipts, new registration, price and stock preservation');
  } finally {
    await db.close();
  }
})().catch(error=>{console.error(error.message);process.exitCode=1;});

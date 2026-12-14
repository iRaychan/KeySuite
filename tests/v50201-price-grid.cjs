'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
(async()=>{
  const dom=new JSDOM(read('index.html'),{url:'https://fixture.invalid',runScripts:'outside-only'});
  const {window:w}=dom,{document:doc}=w;
  const calls=[];
  w.structuredClone=structuredClone;
  w.ResizeObserver=class {observe(){}};
  w.requestAnimationFrame=task=>task();
  w.KEYSUITE_ACCESS={role:'owner'};
  const orders={};
  w.KeySuiteAuth={getClient:()=>({
    rpc:async()=>({data:{orders,receivable:[],defaults:{}}}),
    from:()=>({
      select:async()=>({data:[]}),
      upsert:records=>({select:async()=>{calls.push(records);return {data:records};}})
    })
  })};
  w.KeySuitePricing={refreshQuotePrices(){}};
  for(const asset of ['iso-products-v50011.js','catalogue-order-v50120.js','configuration-price-grid.js','iso-v50011.js'])w.eval(read(asset));
  w.eval(read('product-family-registry-v50047.js'));
  assert.deepEqual(['B','BCP','G'].map(code=>w.KeySuiteProductFamilies.label(code)),['B','BCP','G']);
  w.eval(read('v40407-role-authority.js'));
  w.KeySuiteAuthority.state.scope={keys:['fixture-brand|SO']};
  assert(w.KeySuiteAuthority.canOpenPage('productSo'));
  assert(w.KeySuiteAuthority.canOpenPage('soPriceList'));
  assert(!w.KeySuiteAuthority.canOpenPage('productIso'));
  w.KeySuiteAuthority.state.scope={keys:['fixture-brand|ISO']};
  assert(!w.KeySuiteAuthority.canOpenPage('productSo'));
  assert(w.KeySuiteAuthority.canOpenPage('productIso'));
  doc.dispatchEvent(new w.Event('DOMContentLoaded'));
  await w.KeySuiteISO.init();await w.KeySuiteSO.init();
  const first='CI / SS / SS / MS',second='CI / SS / SS / GP';
  const cells=prefix=>[...doc.querySelectorAll('#'+prefix+'PriceRows tr:first-child [data-material]')].map(e=>e.dataset.material);
  assert.deepEqual(cells('iso').slice(0,2),[first,second]);
  assert.equal(cells('iso').length,8);assert.equal(cells('so').length,8);
  assert.equal(doc.querySelectorAll('#isoPriceRows tr').length,39);
  assert.equal(doc.querySelectorAll('#soPriceRows tr').length,39);
  const iso=w.KeySuiteISO.findProduct('ISO 50-32-160'),so=w.KeySuiteSO.findProduct('SO 50-32-160');
  assert.equal(iso.variants.find(v=>v.material===first).priceUsd,260.39);
  assert(iso.variants.some(v=>v.material.includes(' / BR / ')));
  assert.equal(so.id,'so-50-32-160');
  assert(so.variants.every(v=>v.priceUsd===null&&v.priceRmb===null&&v.priceMyr===null&&v.rarity==='many'));
  assert.match(w.KeySuiteSO.description(so,first),/B.G.Reich Semi-Open Pump Model: SO 50-32-160/);
  assert.equal(doc.querySelectorAll('#productSo iframe,#productSo [data-curve]').length,0);
  const cell=doc.querySelector('#isoPriceRows tr:first-child [data-material="'+first+'"]');
  cell.querySelector('input').value='0';
  orders.ISO={codes:[second,first,...cells('iso').slice(2)],revision:1};
  await w.KeySuiteCatalogueOrder.refresh();
  assert.deepEqual(cells('iso').slice(0,2),[second,first]);
  assert.deepEqual(cells('so').slice(0,2),[first,second]);
  assert.equal(cell.querySelector('input').value,'0');
  doc.querySelector('#isoPriceRows tr:first-child [data-save-iso-row]').click();
  assert.equal(calls[0].length,1);
  assert.equal(calls[0][0].material,first);
  assert.equal(calls[0][0].price_usd,0);
  assert.equal(calls[0][0].price_rmb,null);
  await Promise.resolve();
  assert.equal(so.variants.find(v=>v.material===first).priceUsd,null);
  dom.window.close();
  console.log('PASS ISO/SO horizontal grids, isolated ordering, preserved unsaved cell values, exact zero and blank persistence, SO description and empty Curve position.');
})().catch(error=>{console.error(error);process.exitCode=1;});

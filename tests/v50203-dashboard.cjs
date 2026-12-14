'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');

const dom=new JSDOM('<div id="ksV39442Results"></div><div id="ksDutyStatus"></div>',{runScripts:'outside-only'});
try{
  const {window}=dom;
  const fixture={key:'fixture-es',family:'ES',productGroup:'ES',brand:{id:'fixture',brand_name:'B.G.Reich'}};
  window.fixture=fixture;
  window.KeySuitePricing={hasPumpSource:(_family,model)=>model==='ES 80-20'};
  const script=fs.readFileSync(path.join(__dirname,'../v40201-quick-selection.js'),'utf8')
    .replace('const selectedEntries=()=>customerPriceScope().entries.filter(e=>state.savedKeys.has(e.key));',
      'const selectedEntries=()=>[window.fixture];')
    .replace('function customerPriceScope(){','function customerPriceScope(){return {entries:[window.fixture]};')
    .replace(/let attempts=0;function boot\(\).*(?=\n\}\)\(\);)/,
      'window.fixtureDashboard={state,renderResults,applyDashboardStockPriority};');
  window.eval(script);
  const {state,renderResults,applyDashboardStockPriority}=window.fixtureDashboard;
  const normal={model:'ES 80-20',motor_kw:30,pole:2},exceeded={model:'ES 65-20G',velocity_exceeded:true,motor_kw:30,pole:2};
  const render=data=>{
    const ranked=applyDashboardStockPriority(fixture,data);
    state.results[fixture.key]={suitable:!!ranked,data:ranked};
    renderResults(true);
    return window.document.getElementById('ksV39442Results');
  };
  let host=render({...exceeded,alternatives:[normal]});
  assert.match(host.querySelector('.ks39442-rec').textContent,/ES 80-20/);
  assert.match(host.textContent,/Least Favourable — Velocity Exceeded.*ES 65-20G.*Velocity exceeded/s);
  assert(!host.querySelector('.ks39442-rec').textContent.includes('ES 65-20G'));
  host=render(exceeded);
  assert(!host.querySelector('.ks39442-rec'));
  assert.match(host.textContent,/Least Favourable — Velocity Exceeded/);
  host=render({...normal,alternatives:[{...exceeded,velocity_exceeded:false}]});
  assert.doesNotMatch(host.textContent,/Velocity exceeded/i);
  console.log('PASS Dashboard lists hydraulically eligible over-limit results after recommendations, including cold and over-limit-only results.');
}finally{dom.window.close();}

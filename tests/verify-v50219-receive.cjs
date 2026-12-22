'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require(process.env.BHI_PLAYWRIGHT||'playwright');
const candidate=path.join(__dirname,'..');
const baseline=process.env.KEYSUITE_BASELINE||path.resolve(candidate,'../development-v50218-phase01');
const models=[
  {family:'BFI',model:'BFI 1-3',key:'BFI:bfi-1-3',choices:['BFI:1Ph','BFI:3Ph','BFIN:1Ph','BFIN:3Ph']},
  {family:'BFI',model:'BFI 20-3',key:'BFI:bfi-20-3',choices:['BFI:3Ph','BFIN:3Ph']},
  {family:'BHI',model:'BHI 2-2',key:'BHI:bhi-2-2',choices:['BHI:1Ph']},
  {family:'BHI',model:'BHI 2-2T',key:'BHI:bhi-2-2t',choices:['BHI:3Ph']},
  {family:'BSI',model:'BSIN 1-2T',key:'BSI:bsin-1-2t',choices:['BSIN:3Ph']},
  {family:'BSI',model:'BSI 1-2',key:'BSI:bsi-1-2',choices:['BSI:1Ph']},
  {family:'BHIN',model:'BHIN 2-2T',key:'BHIN:bhin-2-2t',choices:['BHIN:3Ph']},
  {family:'BRH',model:'BRH 4-3',key:'BRH:brh-4-3',choices:['BRH:1Ph']},
  ...Array.from({length:3267},(_,i)=>({family:i<100?'BHI':i<300?'BSI':i<450?'ES':'OTHER',model:'Pump '+i,key:'fixture-'+i,choices:['SKU']}))
].map(m=>({...m,brand:'B.G.Reich',choices:m.choices.map(code=>({code,label:code}))}));
const groups=Array.from({length:12},(_,i)=>({id:'option-'+i,series_key:'ES',kind:'normal',label:'Option '+i}));
const method=process.argv.includes('--webkit')?'WebKit':'Chrome';

async function exercise(browser,root,verify){
  const page=await browser.newPage();
  await page.route('https://reference.invalid/',route=>route.fulfill({contentType:'text/html',body:'<main id="stockContent"></main>'}));
  await page.goto('https://reference.invalid/');
  await page.evaluate(({models,groups})=>{
    window.KeySuitePermissions={level:()=> 'full'};
    window.KeySuiteAuth={getClient:()=>({rpc:async()=>({data:[]})})};
    window.fixture={config_version:'v105',stock_workflows_version:'v50118',catalog:models,items:[],
      groups:[...groups,{id:'bfi-material',series_key:'BFI',label:'Material',kind:'linked'}],
      options:[{id:'304',group_id:'bfi-material',label:'SS304'},{id:'316',group_id:'bfi-material',label:'SS316'}],
      mappings:[],series_mappings:['BFI:1Ph','BFI:3Ph','BFIN:1Ph','BFIN:3Ph'].map(variant=>({
        series_key:'BFI',variant,selections:{'bfi-material':variant.startsWith('BFIN')?'316':'304'}})),
      suppliers:[{id:'supplier',label:'Supplier'}],locations:[{id:'location',label:'Location'}],
      configurations:[],opening_balances:[],critical_quantities:[],ledger:{events:[],positions:[],lots:[],reservations:[]}};
  },{models,groups});
  const source=fs.readFileSync(path.join(root,'keystock-v100.js'),'utf8');
  const phaseScript=path.join(root,'stock-phase-display.js');
  if(fs.existsSync(phaseScript))await page.addScriptTag({path:phaseScript});
  const entry="  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();";
  assert.ok(source.includes(entry));
  await page.addScriptTag({content:source.replace(entry,`  window.fixtureUI={
    start(){state=window.fixture;$('stockContent').innerHTML=receiveView();bindReceive();},
    check(term){state=window.fixture;tab='check';query=term;return stockCheckResults();},
    codes(){codeSeries='BFI';codeQuery='PART-013';stockCodes={'BFI:bfi-1-3':'PART-013'};return stockCodePage();}
  };`)});
  const timing=await page.evaluate(async ()=>{
    const output=[];
    for(let repeat=0;repeat<3;repeat++){
      fixtureUI.start();
      const control=document.getElementById('stockReceiveSeries');
      const status=document.getElementById('receiptCompatibility');
      for(const series of ['BHI','BSI','ES','BHI']){
        const start=performance.now();
        control.value=series;control.dispatchEvent(new Event('change'));
        const response=performance.now()-start;
        while(status.textContent==='Loading configuration…'){
          if(performance.now()-start>5000)throw Error('configuration timed out');
          await new Promise(requestAnimationFrame);
        }
        output.push({series,response:Math.round(response*10)/10,loaded:Math.round((performance.now()-start)*10)/10});
      }
    }
    return output;
  });
  if(verify){
    await page.evaluate(()=>{
      fixtureUI.start();
      const series=document.getElementById('stockReceiveSeries');
      series.value='BHI';series.dispatchEvent(new Event('change'));
      series.value='BSI';series.dispatchEvent(new Event('change'));
    });
    await page.waitForFunction(()=>document.querySelector('#receiptCompatibility').textContent!=='Loading configuration…');
    assert.deepEqual((await page.locator('#receiptVariant option').allTextContents()).slice(1),['BSI:1Ph','BSIN:3Ph']);
    await page.evaluate(()=>{
      fixture.options.push(null);
      fixtureUI.start();
      const series=document.getElementById('stockReceiveSeries');
      series.value='BFI';series.dispatchEvent(new Event('change'));
    });
    const retry=page.locator('#receiptCompatibility button');
    await retry.waitFor();
    assert(await page.getByRole('button',{name:'Save Receiving'}).isDisabled());
    await page.evaluate(()=>fixture.options.pop());
    await retry.click();
    await page.waitForFunction(()=>document.querySelector('#receiptCompatibility').textContent==='');
    await page.locator('#stockReceiveSeries').selectOption('BFI');
    await page.waitForFunction(()=>document.querySelector('#receiptCompatibility').textContent!=='Loading configuration…');
    const row=page.locator('[data-receipt-row]').first(), model=row.locator('[name=model]');
    await model.fill('BFI 1-3');
    await page.getByRole('button',{name:'BFI 1-3T',exact:true}).click();
    assert.deepEqual((await row.locator('[name=configuration] option').allTextContents()).slice(1),['BFI:3Ph','BFIN:3Ph']);
    await model.fill('BFI 20-3');
    assert.equal(await page.getByRole('button',{name:'BFI 20-3',exact:true}).count(),0);
    await page.evaluate(()=>{
      fixture.configurations=[
        {id:'c1',item_key:'BFI:bfi-1-3',variant:'BFI:1Ph',selections:{}},
        {id:'c2',item_key:'BFI:bfi-1-3',variant:'BFIN:3Ph',selections:{}},
        {id:'c3',item_key:'BFI:bfi-1-3',variant:'',selections:{}}];
      fixture.ledger.lots=[{id:'lot'}];
      fixture.ledger.positions=[{id:'p1',configuration_id:'c1',lot_id:'lot',quantity:7,reserved:1,incomplete:1},
        {id:'p2',configuration_id:'c2',lot_id:'lot',quantity:4,reserved:2},
        {id:'p3',configuration_id:'c3',lot_id:'lot',quantity:3}];
      document.querySelector('main').innerHTML=fixtureUI.check('BFI 1-3');
    });
    const quantities=await page.locator('table[aria-label="Stock Check results"] tbody tr').evaluateAll(rows=>rows.map(row=>
      [row.querySelector('button').textContent,...[...row.cells].slice(1).map(cell=>cell.textContent)]));
    assert.deepEqual(quantities,[['BFI 1-3','8','1','1','6'],['BFI 1-3T','4','2','0','2']]);
    assert.match(await page.locator('main').textContent(),/2 models shown/);
    const historical=page.getByRole('table',{name:'Historical stock requiring phase review',includeHidden:true});
    assert.deepEqual(await historical.locator('tbody td').allTextContents().then(cells=>cells.slice(1)),['3','0','0','3']);
    await page.evaluate(()=>{
      fixture.ledger.positions.pop();
      document.querySelector('main').innerHTML=fixtureUI.check('BFI 1-3');
    });
    assert.equal(await historical.count(),0,'an empty configuration must not create a review row');
    await page.evaluate(()=>document.querySelector('main').innerHTML=fixtureUI.check('BHI 2-2'));
    assert.equal(await page.locator('tbody button').count(),2);
    assert.equal(await page.locator('tbody details').count(),0);
    for(const [search,expected] of [
      ['BFI 20-3',['BFI 20-3T']],['BHIN 2-2',['BHIN 2-2T']],
      ['BSI 1-2',['BSI 1-2']],['BSIN 1-2',['BSIN 1-2T']],['BRH',['BRH 4-3']]
    ]){
      await page.evaluate(term=>document.querySelector('main').innerHTML=fixtureUI.check(term),search);
      assert.deepEqual(await page.locator('tbody button').allTextContents(),expected);
    }
    await page.evaluate(()=>document.querySelector('main').innerHTML=fixtureUI.codes());
    assert.deepEqual(await page.locator('.stock-code-table tbody th').allTextContents(),['BFI 1-3']);
    assert.deepEqual(await page.locator('.stock-code-value').allTextContents(),['PART-013']);
  }
  await page.close();
  return timing;
}

(async()=>{
  const browser=method==='WebKit'?await webkit.launch():await chromium.launch({
    executablePath:process.env.KEYSUITE_CHROMIUM||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try{
    const before=await exercise(browser,baseline,false);
    const after=await exercise(browser,candidate,true);
    console.log(JSON.stringify({method,before,after}));
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

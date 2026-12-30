'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');

async function main() {
  const browser=await webkit.launch();
  try {
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const html=read('index.html');
    const prefixes=['bgh','bgch','bswg','bwo','divertron','slj','slk','drainage','bkpa','bpf','bss','jet'];
    const sections=prefixes.flatMap(prefix=>['product'+prefix[0].toUpperCase()+prefix.slice(1),prefix+'PriceList']).map(id=>
      html.match(new RegExp('<section id="'+id+'"[\\s\\S]*?</section>'))[0]
    );
    const css=[...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
    await page.route('http://localhost/',route=>route.fulfill({contentType:'text/html',
      body:'<style>'+css+read('phase01-v50210.css')+'</style><main id="appView">'+sections.join('')+
        '</main><div id="check"></div><div id="location"></div><table><tbody id="quickStockRows"></tbody></table><p id="quickStockStatus"></p>'}));
    await page.goto('http://localhost/');
    const source=read('supabase/migrations/20261230100000_v50227_slk_and_c6_retirement.sql');
    const models=[...source.matchAll(/\((\d{4}),(0\.\d+),(0\.\d+)\)/g)].map(([,size,kw,hp])=>({
      id:'slk-'+size,model:'SLK '+size,kw:+kw,hp:+hp,outlet:'G¾ • G1 • G1¼',product_group:'SLK'
    }));
    assert.deepEqual(models.map(m=>m.model),[2000,2500,4000,4500,5000,6000,6500,7000].map(x=>'SLK '+x));
    assert.deepEqual(models.map(m=>m.hp.toFixed(2)),['0.03','0.04','0.06','0.08','0.09','0.11','0.13','0.16']);
    await page.evaluate(models=>{
      window.allowed=true;
      window.KEYSUITE_SECURE_DATA={categories:[{id:'C'}]};
      window.KeySuiteAuthority={isBrandSeriesAllowed:()=>window.allowed};
      window.KeySuiteV391={state:{brands:[{id:'B',brand_name:'B.G.Reich'}]}};
      window.KeySuitePermissions={level:()=>window.allowed?'full':'none'};
      window.KeySuiteAuth={getClient:()=>({from(table){return {select(){return {eq:()=>Promise.resolve({
        data:table.endsWith('models')?models:table.endsWith('configurations')?models.map(m=>({model_id:m.id,phase:1})):[]})}}}}})};
      window.KeySuitePriceList={renderBrhSettings:()=>window.KeySuiteHorizontalPumps.SLK.renderPrices()};
    },models);
    for(const file of ['pump-catalogue-v50226.js','stock-phase-display.js','stock-model-search-v50227.js'])
      await page.addScriptTag({path:path.join(root,file)});
    const expose=(file,marker,code)=>page.addScriptTag({content:read(file).replace(marker,code+'\n'+marker)});
    await expose('v40001-multibrand.js','  const catalogueSeriesOrder','  window.testSortSidebar=sortMasterSidebar;');
    const sorted=await page.evaluate(()=>{
      const host=document.createElement('div');
      for(const name of ['SLK','BGH','CHC C6','SO','Divertron','BGCH','SLJ','CHC C4','B']){
        const button=document.createElement('button');
        button.textContent=name;
        button.classList.toggle('active',name==='SLK');
        host.append(button);
      }
      window.testSortSidebar(host);
      return [...host.children].map(node=>[node.textContent,node.className]);
    });
    assert.deepEqual(sorted.map(([name])=>name),['B','BGCH','BGH','CHC C4','CHC C6','Divertron','SLJ','SLK','SO']);
    assert.deepEqual(sorted.find(([name])=>name==='SLK'),['SLK','active']);
    await page.evaluate(()=>{window.KeySuiteV391={state:{brands:[{id:'B',brand_name:'B.G.Reich'}]}};});
    await expose('phase01-stock.js','  function paintDialog','  window.quickFixture=(rows,codes,q)=>paintDialog(stockSummary(rows,codes),q);');
    await expose('keystock-v100.js','  function stockCheckResults',`  window.stockFixture=(fixture,codes,q,locationId,selectedFamily='')=>{
      state=fixture;stockCodes=codes;query=q;family=selectedFamily;location=locationId;tab='check';
      document.getElementById('check').innerHTML=stockCheckResults();
      tab='location';document.getElementById('location').innerHTML=table();
    };`);
    await page.addScriptTag({path:path.join(root,'horizontal-pumps-v50225.js')});
    await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
    async function open(id){
      await page.evaluate(async id=>{
        document.querySelectorAll('.page').forEach(n=>n.classList.toggle('active',n.id===id));
        await window.KeySuiteHorizontalPumps.SLK.pageShown(id);
      },id);
    }
    await open('productSlk');
    const rows=page.locator('#slkProductGrid .slk-model-row');
    assert.equal(await rows.count(),8);
    assert.equal(await rows.getByRole('button',{name:'Curve'}).count(),0);
    assert.equal(await rows.first().locator('.product-action-slots').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),5);
    assert.match(await rows.last().innerText(),/0\.118 kW \/ 0\.16 HP/);
    assert.equal(await rows.first().evaluate(row=>{
      const info=row.querySelector('h3').getBoundingClientRect();
      const cost=row.querySelector('[data-product-action-slot=cost]').getBoundingClientRect();
      return info.height>0&&Math.abs((info.top+info.height/2)-(cost.top+cost.height/2))<4;
    }),true);
    const description=await page.evaluate(m=>window.KeySuitePumpCatalogue.description('SLK',m,1),models.at(-1));
    assert.equal(description,'B.G.Reich Submersible Pump Model: SLK 7000\nc/w\t0.16HP Motor (240V / 1Ph / 50Hz)\nDischarge: G¾ • G1 • G1¼\nMaterial: SS304 (Technopolymer) / Cer / Cer / Mechanical Seal');
    await open('slkPriceList');
    assert.equal(await page.locator('#slkPriceRows input[data-horizontal-pump-price]').count(),8);
    assert.deepEqual(await page.locator('#slkPriceRows input[data-horizontal-pump-price]').evaluateAll(nodes=>nodes.map(n=>n.value)),Array(8).fill(''));

    const chc={key:'C6:45-30',model:'CHC 45-30',brand:'B.G.Reich',family:'CHC_G2',choices:[]};
    const other={key:'OEM:45-30',model:'PUMP 45-30',brand:'Other OEM',family:'OTHER',choices:[]};
    const modelsWithStock=[chc,other];
    const specs=[[chc,'CHC','1','L1',2,0,0],[chc,'CHCN','2','L1',2,0,0],[other,'Stainless','3','L2',3,1,1]];
    const fixture={catalog:modelsWithStock,items:[],options:[],groups:[],opening_balances:[],config_version:'v105',
      critical_quantities:[],locations:[{id:'L1',label:'A-1'},{id:'L2',label:'B-1'}],suppliers:[],
      configurations:specs.map(([model,variant,id])=>({id,item_key:model.key,variant,selections:{}})),
      ledger:{lots:specs.map(([, ,id])=>({id:'lot'+id})),positions:specs.map(([, ,id,loc,quantity,reserved,incomplete])=>
        ({id:'position'+id,lot_id:'lot'+id,configuration_id:id,location_id:loc,quantity,reserved,incomplete}))}};
    const quick=modelsWithStock.map(model=>({...model,configurations:specs.filter(([m])=>m===model)
      .map(([,variant,id,,amount,reserve,incomplete])=>({variant,id,total:amount+incomplete,reserve,incomplete,on_hand:amount-reserve}))}));
    const codes={[chc.key]:'SVM 45-30',[other.key]:'OEM-4530'};
    for(const [search,total,quickCount] of [['CHCN',2,1],['CHCN 45-30',2,1],['chcn45–30',2,1],
      ['CHC 45-30',4,2],['SVM 45-30',4,2],['45-30',4,3],['Stainless 45-30',4,1]]){
      await page.evaluate(({fixture,codes,quick,search})=>{
        window.stockFixture(fixture,codes,search,search.startsWith('Stainless')?'L2':'L1');
        window.quickFixture(quick,codes,search);
      },{fixture,codes,quick,search});
      const resultCells=await page.locator('#check tbody tr').first().locator('td').allTextContents();
      assert.equal(Number(resultCells[1]),total,search);
      assert.equal(await page.locator('#quickStockRows tr').count(),quickCount,search);
      assert.match(await page.locator('#location .stock-model-row').first().innerText(),
        new RegExp('Physical On Hand\\s*'+total),search);
      if(total===2)assert.deepEqual(resultCells.slice(1).map(Number),[2,0,0,2]);
    }
    const scale=await page.evaluate(({quick})=>{
      const rows=Array.from({length:3500},(_,n)=>({...quick[0],key:'Synthetic:'+n,model:'CHC '+(10000+n)+'-30'}));
      const started=performance.now();
      window.quickFixture(rows,{},'CHCN');
      return {elapsed:performance.now()-started,rows:document.getElementById('quickStockRows').rows.length,
        status:document.getElementById('quickStockStatus').textContent};
    },{quick});
    assert.equal(scale.rows,150);
    assert.match(scale.status,/Showing 150 of 3500/);
    console.log('Synthetic Quick Stock render of 3,500 matched configurations: '+Math.round(scale.elapsed)+' ms, capped at 150 rows.');
    console.log('PASS WebKit SLK Product and Pricelist, single-row layout and description, and synthetic multi-brand Stock Check, Stock by Location, Quick Stock matching and totals');
  } finally {
    await browser.close();
  }
}

main().catch(error=>{console.error(error);process.exitCode=1;});

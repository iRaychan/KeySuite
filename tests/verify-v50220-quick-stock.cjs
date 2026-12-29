'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.join(__dirname,'..');
const config=(id,variant,total,reserve=0,incomplete=0)=>({
  id,variant,total,reserve,incomplete,on_hand:total-reserve-incomplete,
  dimensions:{material:{values:['Test material']}}
});
const row=(family,model,configurations=[])=>({key:family+':'+model,family,model,configurations});
const one=config('one','BFI:1Ph',12,2,1);
const stock=[
  row('BFI','BFI 10-4',[config('larger','BFI:3Ph',0)]),row('BFI','BFI 4-4',[one,one,config('three','BFI:3Ph',9),config('316','BFIN:3Ph',7)]),
  row('BFI','BFI 20-3'),row('BHI','BHI 2-2T'),row('BHI','BHI 2-2'),
  row('BHIN','BHIN 2-2T'),row('BSI','BSI 2-2'),row('BSI','BSIN 2-2T'),
  row('BRH','BRH 4-3'),row('ES','ES 65-20',[config('es','CI',4)])
];

(async()=>{
  const browser=process.argv.includes('--webkit')?await webkit.launch():await chromium.launch({
    executablePath:process.env.KEYSUITE_CHROMIUM||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  });
  try{
    const page=await browser.newPage();
    await page.setContent(`<main id="appView">${['dash','product','selection','quotation'].map(id=>
      `<section class="page" id="${id}"><button class="page-note-access">Notes</button><input value="${id} draft"></section>`).join('')}</main>
      <dialog id="quickStockDialog"><button id="quickStockClose">Close</button><input id="quickStockSearch">
      <p id="quickStockStatus"></p><table><tbody id="quickStockRows"></tbody></table></dialog>`);
    await page.evaluate(stock=>{
      window.KEYSUITE_SECURE_DATA={};
      window.KeySuitePermissions={level:()=>window.stockPermission?'full':'none'};
      window.stockPermission=true;
      window.calls=0;
      window.KeySuiteAuth={getClient:()=>({rpc:async(name,args)=>{
        window.calls++;
        if(name!=='keysuite_quick_stock_v50210'||args.p_families!==null)throw Error('Unexpected RPC');
        return {data:stock};
      }})};
      window.KeyStock={fetchStockCodes:async()=>({'BFI:BFI 4-4':'PUMP-304'})};
    },stock);
    for(const name of ['bfi-data-v42302.js','pump-catalogue-v50226.js','stock-phase-display.js','stock-model-search-v50227.js','phase01-stock.js'])
      await page.addScriptTag({path:path.join(root,name)});
    await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
    const search=page.locator('#quickStockSearch');
    const visible=async term=>{
      await search.fill(term);
      return page.locator('#quickStockRows tr').evaluateAll(rows=>rows.map(r=>[...r.cells].map(c=>c.textContent)));
    };
    for(const id of ['dash','product','selection','quotation']){
      await page.evaluate(id=>{
        document.querySelectorAll('.page').forEach(node=>{node.hidden=node.id!==id;node.classList.toggle('active',!node.hidden);});
      },id);
      await page.locator('#'+id).getByRole('button',{name:'Quick Stock Check'}).click();
      await page.waitForFunction(()=>document.querySelector('#quickStockRows').children.length>0);
      assert.deepEqual(await visible('BFI 4-4'),[
        ['BFI 4-4','BFI:1Ph','12','2','1','9'],['BFI 4-4T','BFI:3Ph','9','0','0','9']
      ]);
      assert.deepEqual((await visible('BFI 4-4T')).map(r=>r[0]),['BFI 4-4T']);
      await page.locator('#quickStockClose').click();
      assert.equal(await page.locator('#'+id+' input').inputValue(),id+' draft');
    }
    await page.locator('#quotation').getByRole('button',{name:'Quick Stock Check'}).click();
    await page.waitForFunction(()=>document.querySelector('#quickStockRows').children.length>0);
    assert.deepEqual((await visible('BFIN 4-4T'))[0],['BFIN 4-4T','BFIN:3Ph','7','0','0','7']);
    assert.equal((await visible('PUMP-304')).length,4);
    assert.deepEqual((await visible('Test material ES 65-20')).map(r=>r[0]),['ES 65-20']);
    const models=(await visible('BFI')).map(r=>r[0]);
    assert.ok(models.includes('BFI 10-4T')&&models.indexOf('BFI 4-4T')<models.indexOf('BFI 10-4T'));
    assert.deepEqual((await visible('BFI 20-3')).map(r=>r[0]),['BFI 20-3T']);
    assert.deepEqual((await visible('BHI 2-2')).map(r=>r[0]),['BHI 2-2','BHI 2-2T']);
    assert.deepEqual((await visible('BHI 2')).map(r=>r[0]),['BHI 2-2','BHI 2-2T','BHIN 2-2T']);
    for(const model of ['BHIN 2-2T','BSI 2-2','BSIN 2-2T','BRH 4-3'])
      assert.deepEqual((await visible(model)).map(r=>r[0]),[model]);
    assert.equal((await visible('BRH 4-3T')).length,0);
    await page.locator('#quickStockClose').click();
    const calls=await page.evaluate(()=>window.calls);
    await page.evaluate(()=>{window.stockPermission=false;});
    await page.locator('#quotation').getByRole('button',{name:'Quick Stock Check'}).click();
    assert.equal(await page.locator('#quickStockStatus').textContent(),'Stock viewing permission is required.');
    assert.equal(await page.evaluate(()=>window.calls),calls);
    console.log('PASS Quick Stock Check on four page surfaces, phase naming, counts, deduplication, search, sorting, permission and page state');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

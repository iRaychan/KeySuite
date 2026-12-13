window.addEventListener('load',async()=>{
  const $=s=>document.querySelector(s), wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const list=(s,key)=>[...document.querySelectorAll(s)].map(key);
  const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify(a)+' != '+JSON.stringify(b));};
  const ok=(condition,message)=>{if(!condition)throw Error(message);};
  const click=s=>$(s).click(), tab=name=>click('[data-tab="'+name+'"]');
  const change=(s,value)=>{const el=$(s);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));};
  const f=fixture;
  const results=[];
  async function check(name,test){
    try{await test();results.push({name,pass:true});}
    catch(error){results.push({name,pass:false,error:error.message});}
  }
  $('#appView').classList.remove('hidden');
  $('#loginView').classList.add('hidden');
  $('#keyStock').classList.add('active');
  await KeyStock.refresh();
  KeySuitePriceList.init({esProducts:[{id:'fixture-es',model:'ES Fixture Model',
    variants:f.esCodes.map((material,i)=>({material,priceUsd:100+i,rarity:i?'common':'rare'}))}]},KEYSUITE_ACCESS);
  await check('ISO commercial names and configuration order across Product, Pricelist, and Add Stock',()=>{
    ok(list('#isoProductSeriesList button',b=>b.textContent).every(text=>text.startsWith('ISO ')),'ISO group labels');
    ok(list('#isoPriceRows tr td:first-child',b=>b.textContent).includes('ISO 100-65-315'),'ISO price model prefix');
    eq(list('#isoMaterial option',o=>o.value).slice(0,3),f.orders.ISO.codes);
    const priceRow='#isoPriceRows [data-id="iso-100-65-315"]';
    eq(list(priceRow+' [data-iso-material] option',o=>o.value).slice(0,3),f.orders.ISO.codes);
    tab('receive');change('#stockReceiveSeries','ISO');
    ok(list('#stockReceiptModels option',o=>o.value).includes('ISO 100-65-315'),'ISO receipt name');
    eq(list('#receiptVariant option',o=>o.textContent).slice(1,4),f.orders.ISO.codes);
  });
  await check('Stock Check, Movement and Reservations keep only available ISO configurations in master order',()=>{
    const expected=f.orders.ISO.codes.filter(code=>f.stockedISO.some(c=>c.variant===code));
    tab('check');click('[data-stock-detail="'+f.iso.key+'"]');
    eq(list('[data-bucket]',b=>b.textContent.replace(/^[^ ]+ /,'')),expected);
    tab('reservations');change('#stockReservationForm [name=series]','ISO');
    change('#stockReservationForm select[name=model]',f.iso.key);
    eq(list('#stockReservationForm [name=configuration_id] option',o=>o.textContent).slice(1),expected);
    change('#stockReservationForm [name=configuration_id]',f.stockedISO[0].id);
    eq($('#stockReservationForm [name=available]').value,'4');
    tab('movement');
    change('#stockMovementForm [name=series]','ISO');
    change('#stockMovementForm select[name=model]',f.iso.key);
    eq(list('#stockMovementForm [name=configuration] option',o=>o.textContent).slice(1),expected);
  });
  await check('BGJ catalogue without inventory, and relative series ordering',()=>{
    tab('receive');
    eq(list('#stockReceiveSeries option',o=>o.value).slice(1,4),['BGJ','ISO','ES']);
    change('#stockReceiveSeries','BGJ');
    eq(list('#stockReceiptModels option',o=>o.value),[f.bgj.model]);
    tab('reservations');
    ok(!list('#stockReservationForm select[name=series] option',o=>o.value).includes('BGJ'),'Unstocked BGJ cannot be reserved');
  });
  await check('ES matrix follows order while input and rarity remain on their stable codes',async()=>{
    const cells=()=>list('#esPriceRows tr td[data-material]',o=>o.dataset.material).slice(0,2);
    eq(cells(),[...f.esCodes].reverse());
    const cell=()=>[...document.querySelectorAll('#esPriceRows tr td[data-material]')].find(x=>x.dataset.material===f.esCodes[0]);
    const original=cell(),input=original.querySelector('input'),rarity=original.nextElementSibling.querySelector('select');
    input.value='123.45';rarity.value='fixed';
    await KeySuiteCatalogueOrder.save('ES',f.esCodes);
    eq(cells(),f.esCodes);
    ok(original===cell(),'Cell identity changed');
    eq(input.value,'123.45');eq(rarity.value,'fixed');
  });
  await check('Hold 3s unlock, save changed ISO order, refresh and reflect across modules',async()=>{
    tab('dropdowns');click('[data-series="ISO"]');
    const form='[data-catalogue-scope="ISO"]';
    ok($(form+' [data-order-step="1"]').disabled,'Sorting must start locked');
    const button=$('#stockEdit');
    button.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true}));
    await wait(3200);
    eq($('#stockEdit').textContent,'Done Editing');
    $(form).closest('details').open=true;
    click(form+' [data-order-step="1"]');
    click(form+' [type=submit]');
    await wait(80);
    eq(calls.at(-1).p_scope,'ISO');
    eq(calls.at(-1).p_codes.slice(0,3),[f.variants[0],f.variants[2],f.variants[1]]);
    await KeyStock.refresh();
    eq(list(form+' li',li=>li.dataset.code),calls.at(-1).p_codes);
    eq(list('#isoMaterial option',o=>o.value).slice(0,3),calls.at(-1).p_codes.slice(0,3));
  });
  await check('ISO Selection uses the same shared configuration order in its iframe',async()=>{
    const frame=document.createElement('iframe');
    const loaded=new Promise(resolve=>frame.onload=resolve);
    frame.src='/selector-iso/index.html';
    document.body.append(frame);
    await loaded;
    eq([...frame.contentDocument.querySelectorAll('#material option')].slice(0,3).map(o=>o.text),fixture.orders.ISO.codes.slice(0,3));
    frame.remove();
  });
  const report={userAgent:navigator.userAgent,results,errors};
  document.body.dataset.qa=JSON.stringify(report);
  document.title='Stage 1 QA '+results.filter(result=>result.pass).length+'/'+results.length;
  await fetch('/qa-report',{method:'POST',body:JSON.stringify(report)});
});

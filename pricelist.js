(() => {
  'use strict';

  window.KeySuiteCatalogueOrder?.subscribe(()=>reorderEsPriceColumns());
  function reorderEsPriceColumns(){
    const body=el('esPriceRows');
    if(!body?.querySelector('td[data-material]'))return;
    const materials=window.KeySuiteCatalogueOrder.sort('ES',esMaterials());
    window.KeySuiteConfigurationPriceGrid.reorder(body,materials,normMaterial);
  }
  let access=null;
  let secureData={products:[],chcG1Products:[],chcSealAddons:[],esProducts:[],gwsProducts:[],keyplcProducts:[],productMultipliers:{CHC:{USD:5.8,RMB:.65,MYR:1},CHC_G1:{USD:5.8,RMB:.65,MYR:1},CHC_G2:{USD:5.8,RMB:.65,MYR:1},BFI:{USD:1,RMB:1,MYR:1},ES:{USD:5.8,RMB:.65,MYR:1},ISO:{USD:5.8,RMB:.65,MYR:1},GWS:{USD:5.8,RMB:.65,MYR:1},KEYPLC:{USD:5.8,RMB:.65,MYR:1}}};
  let selectedChcGeneration='G2';
  let bound=false;
  const unlockedMultipliers=new Set();
  const originalMultiplierValues=new Map();

  const el=id=>document.getElementById(id);
  const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const permissionLevel=()=>window.KeySuitePermissions?.level?.('manage_price_list',String(access?.role||window.KEYSUITE_ACCESS?.role||'viewer').toLowerCase())||'none';
  const managedRates=prefix=>['b','bcp','bgf','bgj','g'].includes(prefix);
  const canEditMultiplier=prefix=>['bfia','bdx','bgh','bgch','bswg','bwo','divertron','slj','slk','drainage','bkpa','bpf','bss','jet','bwd','bmb','bpt','pool','pm','chca','movitek'].includes(prefix)?window.KeySuitePermissions?.level('manage_price_list')==='full':isOwner()&&(!managedRates(prefix)||String(access?.role).toLowerCase()==='owner');
  const canView=()=>permissionLevel()!=='none';
  const isOwner=()=>permissionLevel()==='full';
  const chcG2Products=()=>secureData.products||[];
  const chcG1Products=()=>secureData.chcG1Products||[];
  const chcProducts=()=>selectedChcGeneration==='G1'?chcG1Products():chcG2Products();
  const gwsProducts=()=>secureData.gwsProducts||[];
  const esProducts=()=>{
    const rows=secureData.esProducts||[];
    const variant=rows.find(row=>row.model==='ES 65-16H');
    if(!variant||!rows.some(row=>row.model==='ES 65-16'))return rows;
    return rows.flatMap(row=>row===variant?[]:row.model==='ES 65-16'?[row,variant]:[row]);
  };
  const keyplcProducts=()=>secureData.keyplcProducts||[];
  const validCurrency=value=>['USD','RMB','MYR'].includes(String(value||'').toUpperCase())?String(value).toUpperCase():'USD';
  const validRarity=value=>['common','many','rare','fixed'].includes(String(value||'').toLowerCase())?String(value).toLowerCase():'common';
  const currencyStorageKey=prefix=>prefix==='chc'?`ks_chc_${selectedChcGeneration.toLowerCase()}_price_currency`:`ks_${prefix}_price_currency`;
  const currentCurrency=prefix=>validCurrency(el(`${prefix}PriceCurrency`)?.value||localStorage.getItem(currencyStorageKey(prefix))||(prefix==='chc'&&selectedChcGeneration==='G2'?localStorage.getItem('ks_chc_price_currency'):'')||'USD');
  const familyCode=prefix=>{if(prefix==='bkpa')return 'BKP-A';if(prefix==='bfia')return 'BFI-A';if(prefix==='bswg')return 'BSW-G';const family=String(prefix||'chc').toUpperCase();return ['CHC','B','BCP','BDX','BFI','BGF','BGH','BGJ','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK','BRH','G','BSV','BSW','ES','ISO','GWS','KEYPLC'].includes(family)?family:'CHC'};
  const multiplierFamilyCode=prefix=>prefix==='chc'?(selectedChcGeneration==='G1'?'CHC_G1':'CHC_G2'):familyCode(prefix);
  const multiplierFamilyLabel=prefix=>prefix==='chc'?`CHC ${selectedChcGeneration}`:familyCode(prefix);
  const multiplierStateKey=(prefix,currency)=>prefix==='chc'?`chc:${selectedChcGeneration}:${currency}`:`${prefix}:${currency}`;
  const ES_MATERIALS=window.KeySuiteESConfigurationOrder?.codes||['CI / SS / SS / MS','CI / SS / SS / GP','CI / CI / SS / MS','CI / CI / SS / GP','CI / BZ / SS / MS','CI / BZ / SS / GP','SS304','SS316','Duplex 2205','Duplex 2507','CI / CI / SS / DS'];
  const esMaterials=()=>[...new Map([...ES_MATERIALS,...esProducts().flatMap(product=>(product.variants||[]).map(variant=>variant.material))].map(material=>[normMaterial(material),material])).values()];
  const esPriceField=currency=>({USD:'priceUsd',RMB:'priceRmb',MYR:'priceMyr'})[validCurrency(currency)];
  const keyplcPriceField=esPriceField;
  const normMaterial=value=>String(value||'').toUpperCase().replace(/[^A-Z0-9]+/g,'');
  const countId=prefix=>`${prefix}PriceListCount`;
  const isFilled=value=>value!==null&&value!==''&&Number.isFinite(Number(value))&&Number(value)>0;
  const CHC_SEAL_DEFAULTS=[
    {groupCode:'1_5',minSeries:1,maxSeries:5,sicSicMyr:250,tcTcMyr:350},
    {groupCode:'8_20',minSeries:8,maxSeries:20,sicSicMyr:300,tcTcMyr:400},
    {groupCode:'32_90',minSeries:32,maxSeries:90,sicSicMyr:500,tcTcMyr:600},
    {groupCode:'120_200',minSeries:120,maxSeries:200,sicSicMyr:800,tcTcMyr:900}
  ];
  function sealRows(generation=selectedChcGeneration){
    return CHC_SEAL_DEFAULTS.map(fallback=>{const saved=(secureData.chcSealAddons||[]).find(row=>String(row.generation||row.generation_code||'').toUpperCase()===generation&&String(row.groupCode||row.group_code||'')===fallback.groupCode);return {...fallback,...(saved||{}),generation,groupCode:saved?.groupCode||saved?.group_code||fallback.groupCode,minSeries:Number(saved?.minSeries??saved?.min_series??fallback.minSeries),maxSeries:Number(saved?.maxSeries??saved?.max_series??fallback.maxSeries),sicSicMyr:Number(saved?.sicSicMyr??saved?.sic_sic_myr??fallback.sicSicMyr),tcTcMyr:Number(saved?.tcTcMyr??saved?.tc_tc_myr??fallback.tcTcMyr)}});
  }

  function storedInputValue(prefix,input,currency){
    if(prefix==='chc'){
      const product=chcProducts().find(item=>String(item.id)===String(input.dataset.priceProduct));
      return currencyPrices(product,currency)?.[input.dataset.priceVariant];
    }
    if(prefix==='gws'){
      const product=gwsProducts().find(item=>String(item.id)===String(input.dataset.priceProduct));
      return currencyPrices(product,currency)?.SKU;
    }
    if(prefix==='es'){
      const product=esProducts().find(item=>String(item.id)===String(input.dataset.esPrice));
      const variant=(product?.variants||[]).find(item=>normMaterial(item.material)===normMaterial(input.dataset.esMaterial));
      return variant?.[esPriceField(currency)];
    }
    if(prefix==='keyplc'){
      const product=keyplcProducts().find(item=>String(item.id)===String(input.dataset.keyplcPrice));
      const qty=Number(input.dataset.keyplcPump),variant=(product?.variants||[]).find(item=>Number(item.pumpQty||item.pump_qty||String(item.label||'').match(/\d+/)?.[0]||0)===qty);
      return variant?.[keyplcPriceField(currency)];
    }
    return null;
  }

  function completion(prefix,currency){
    let total=0,filled=0;
    if(prefix==='chc'){
      total=chcProducts().length*3;
      chcProducts().forEach(product=>['CHC','CHCS','CHCN'].forEach(variant=>{if(isFilled(currencyPrices(product,currency)?.[variant]))filled++}));
    }else if(prefix==='es'){
      total=esProducts().length*esMaterials().length;
      esProducts().forEach(product=>esMaterials().forEach(material=>{const variant=(product.variants||[]).find(item=>normMaterial(item.material)===normMaterial(material));if(isFilled(variant?.[esPriceField(currency)]))filled++}));
    }else if(prefix==='gws'){
      total=gwsProducts().length;
      gwsProducts().forEach(product=>{if(isFilled(currencyPrices(product,currency)?.SKU))filled++});
    }else if(prefix==='keyplc'){
      total=keyplcProducts().length*6;
      keyplcProducts().forEach(product=>{for(let qty=1;qty<=6;qty++){const variant=(product.variants||[]).find(item=>Number(item.pumpQty||item.pump_qty||String(item.label||'').match(/\d+/)?.[0]||0)===qty);if(isFilled(variant?.[keyplcPriceField(currency)]))filled++}});
    }
    if(currency===currentCurrency(prefix)){
      const selectors={chc:'#chcPriceRows [data-price-product]',es:'#esPriceRows [data-es-price]',gws:'#gwsPriceRows [data-price-product]',keyplc:'#keyplcPriceRows [data-keyplc-price]'};
      document.querySelectorAll(selectors[prefix]||'__none__').forEach(input=>{filled+=Number(isFilled(input.value))-Number(isFilled(storedInputValue(prefix,input,currency)))});
    }
    return {filled:Math.max(0,filled),total};
  }

  function completionText(prefix){return ['USD','RMB','MYR'].map(currency=>{const result=completion(prefix,currency);return `${currency} ${result.filled.toLocaleString('en-MY')}/${result.total.toLocaleString('en-MY')}`}).join(' · ')}
  function updateCompletionLabel(prefix){const node=el(countId(prefix));if(!node)return;node.innerHTML=`${esc(node.dataset.baseText||'')} · <span class="price-completion-indicator">${esc(completionText(prefix))}</span>`}
  function setCountLabel(prefix,text){const node=el(countId(prefix));if(!node)return;node.dataset.baseText=text;updateCompletionLabel(prefix)}
  function bindCompletionInputs(prefix,body){body?.querySelectorAll('input[type="number"],[data-es-price]').forEach(input=>input.addEventListener('input',()=>updateCompletionLabel(prefix)))}

  function message(prefix,text,type='info'){
    const box=el(`${prefix}PriceListMessage`);if(!box)return;
    box.textContent=text||'';
    box.className=text?`auth-message show ${type}`:'auth-message';
  }

  function ratesFor(prefix){
    if(prefix==='brh')return window.KeySuiteBRH?.rates()||{MYR:1};
    if(prefix==='bfia')return window.KeySuiteBFIA?.rates()||{MYR:1};
    if(['bgh','bgch','bswg','bwo','divertron','slj','slk','drainage','bkpa','bpf','bss','jet','bwd','bmb','bpt','pool','pm','chca','movitek'].includes(prefix))return window.KeySuiteHorizontalPumps?.[familyCode(prefix)]?.rates()||{MYR:1,STOCK:1};
    if(prefix==='bdx')return window.KeySuiteBDX?.rates()||{MYR:1,STOCK:1};
    const family=multiplierFamilyCode(prefix),book=secureData.productMultipliers||{};
    const rates=book[family]||((family==='CHC_G1'||family==='CHC_G2')?book.CHC:null)||{};
    return {USD:Number(rates.USD??secureData.usd_multiplier??5.8),RMB:Number(rates.RMB??secureData.rmb_multiplier??.65),MYR:1};
  }

  function currencyPrices(product,currency){return product?.pricesByCurrency?.[currency]||{}}
  function currencyRarities(product,currency){return product?.rarityByCurrency?.[currency]||{}}
  function rarityFor(product,currency,variant){return validRarity(currencyRarities(product,currency)?.[variant])}

  function rarityOptions(selected){
    return [['common','Common'],['many','Many'],['rare','Rare'],['fixed','Fixed']].map(([value,label])=>`<option value="${value}" ${value===selected?'selected':''}>${label}</option>`).join('');
  }

  function priceEditor(currency,value,variant,id){
    const shown=value===null||value===''||!Number.isFinite(Number(value))?'':Number(value).toFixed(2);
    return `<div class="currency-price-input"><span>${esc(currency)}</span><input type="number" min="0" step="0.01" value="${esc(shown)}" data-price-product="${esc(id)}" data-price-variant="${esc(variant)}" aria-label="${esc(variant)} price"></div>`;
  }

  function rarityEditor(selected,variant,id){
    return `<select data-rarity-product="${esc(id)}" data-rarity-variant="${esc(variant)}" aria-label="${esc(variant)} rarity">${rarityOptions(validRarity(selected))}</select>`;
  }
  function readOnlyPrice(currency,value){
    const shown=value===null||value===''||!Number.isFinite(Number(value))?'—':Number(value).toFixed(2);
    return `<div class="chc-price-readonly" aria-label="Inherited G2 price"><span>${esc(currency)}</span><strong>${esc(shown)}</strong></div>`;
  }

  function readOnlyRarity(value){
    if(value===null||value===undefined||value==='')return '<span class="chc-rarity-readonly">—</span>';
    const code=validRarity(value),label=({common:'Common',many:'Many',rare:'Rare',fixed:'Fixed'})[code]||'Common';
    return `<span class="chc-rarity-readonly">${esc(label)}</span>`;
  }

  function multiplierInputId(prefix,currency){return `${prefix}${currency==='USD'?'Usd':'Rmb'}Multiplier`}

  function setMultiplierUnlocked(prefix,currency,on){
    const key=multiplierStateKey(prefix,currency);
    if(on)unlockedMultipliers.add(key);else unlockedMultipliers.delete(key);
    const group=el(`${prefix}MultiplierLock_${currency}`);
    const input=el(multiplierInputId(prefix,currency));
    if(group){
      group.classList.toggle('unlocked',on);
      group.classList.toggle('locked',!on);
      group.classList.remove('holding');
      const feedback=group.querySelector('.multiplier-hold-feedback');
      if(feedback)feedback.textContent=on?'(Unlocked — Save or Cancel)':'(Hold 3s to edit)';
      group.querySelector('.multiplier-actions')?.classList.toggle('show',on);
    }
    if(input){
      input.readOnly=!on;
      input.setAttribute('aria-readonly',String(!on));
    }
  }

  function renderMultiplierInputs(prefix){
    const rates=ratesFor(prefix);
    const usd=el(`${prefix}UsdMultiplier`),rmb=el(`${prefix}RmbMultiplier`);
    const formatted=rate=>rate==null?'':Number(rate).toFixed(['brh','bfia','bdx','bgh','bgch','bswg','bwo','divertron','slj','slk','drainage','bkpa','bpf','bss','jet','bwd','bmb','bpt','pool','pm','chca','movitek'].includes(prefix)?6:4);
    if(usd&&document.activeElement!==usd&&!unlockedMultipliers.has(multiplierStateKey(prefix,'USD')))usd.value=formatted(rates.USD);
    if(rmb&&document.activeElement!==rmb&&!unlockedMultipliers.has(multiplierStateKey(prefix,'RMB')))rmb.value=formatted(rates.RMB);
    ['USD','RMB'].forEach(currency=>setMultiplierUnlocked(prefix,currency,unlockedMultipliers.has(multiplierStateKey(prefix,currency))));
  }

  function displayedPriceModel(family,group=family){
    const brands=window.KeySuiteV391;
    const context=brands?.brandContext?.(brands.state?.selectedBrandId,family,'',group);
    return model=>context?brands.displayModelAlias(model,context):model;
  }
  function renderChcRows(){
    const body=el('chcPriceRows');if(!body)return;
    const search=String(el('chcPriceSearch')?.value||'').trim().toLowerCase();
    const currency=currentCurrency('chc'),isG1=selectedChcGeneration==='G1';
    const allRows=window.KeySuitePumpCatalogue.sort('CHC',chcProducts());
    const display=displayedPriceModel('CHC','CHC_'+selectedChcGeneration);
    const rows=allRows.filter(product=>!search||[product.model,display(product.model)].some(model=>String(model||'').toLowerCase().includes(search)));
    body.innerHTML=rows.map(product=>{
      const prices=currencyPrices(product,currency),rarities=currencyRarities(product,currency);
      return `<tr data-chc-pricelist-row="${esc(product.id)}">
        <td><b>${esc(display(product.model))}</b><span class="chc-price-source">${isG1?'CHC G1 · OWN PRICE LIST':'CHC G2'}</span></td>
        <td>${priceEditor(currency,prices.CHC,'CHC',product.id)}</td><td>${rarityEditor(rarities.CHC,'CHC',product.id)}</td>
        <td>${priceEditor(currency,prices.CHCS,'CHCS',product.id)}</td><td>${rarityEditor(rarities.CHCS,'CHCS',product.id)}</td>
        <td>${priceEditor(currency,prices.CHCN,'CHCN',product.id)}</td><td>${rarityEditor(rarities.CHCN,'CHCN',product.id)}</td>
        <td class="pricelist-row-actions"><button class="btn icon-save-button" type="button" data-save-chc-row="${esc(product.id)}" title="Save ${esc(product.model)}" aria-label="Save ${esc(product.model)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h12l2 2v14H5z"></path><path d="M8 4v6h8V4"></path><path d="M8 20v-6h8v6"></path></svg></button></td>
      </tr>`;
    }).join('')||`<tr><td colspan="8" class="muted">No matching CHC ${esc(selectedChcGeneration)} Price List models.</td></tr>`;
    const mode=isOwner()?`Editing ${currency}`:'View only';
    setCountLabel('chc',`Showing ${rows.length.toLocaleString('en-MY')} of ${allRows.length.toLocaleString('en-MY')} CHC ${selectedChcGeneration} price models · ${mode}`);
    bindCompletionInputs('chc',body);
    body.querySelectorAll('[data-save-chc-row]').forEach(button=>button.addEventListener('click',()=>saveChcRow(button.dataset.saveChcRow,button)));
    const note=el('chcGenerationPriceNote');
    if(note){
      note.classList.toggle('g1',isG1);
      note.textContent=isG1
        ?'CHC G1 has its own independent Price List, Currency Selection, USD multiplier and RMB multiplier. CHC G2 rates are not used.'
        :'CHC G2 has its own independent Currency Selection, USD multiplier and RMB multiplier. CHC G1 rates are not used.';
    }
  }

  function renderChcSealAddons(){
    const body=el('chcSealAddonRows'),title=el('chcSealAddonTitle'),note=el('chcSealAddonNote');if(!body)return;
    if(title)title.textContent=`CHC ${selectedChcGeneration} Mechanical Seal Add-On`;
    if(note)note.textContent=`Independent ${selectedChcGeneration} add-on values in MYR. Ca SiC remains the standard seal at RM 0.00.`;
    body.innerHTML=sealRows().map(row=>`<tr data-chc-seal-group="${esc(row.groupCode)}"><td><b>CHC ${row.minSeries}–${row.maxSeries}</b></td><td class="num">RM 0.00</td><td class="seal-price-cell"><div class="currency-price-input"><span>MYR</span><input type="number" min="0" step="0.01" value="${esc(row.sicSicMyr.toFixed(2))}" data-chc-seal-sic aria-label="CHC ${row.minSeries} to ${row.maxSeries} SiC SiC add-on"></div></td><td class="seal-price-cell"><div class="currency-price-input"><span>MYR</span><input type="number" min="0" step="0.01" value="${esc(row.tcTcMyr.toFixed(2))}" data-chc-seal-tc aria-label="CHC ${row.minSeries} to ${row.maxSeries} TC TC add-on"></div></td><td class="pricelist-row-actions"><button class="btn icon-save-button" type="button" data-save-chc-seal="${esc(row.groupCode)}" title="Save seal add-on" aria-label="Save CHC ${row.minSeries} to ${row.maxSeries} seal add-on"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h12l2 2v14H5z"></path><path d="M8 4v6h8V4"></path><path d="M8 20v-6h8v6"></path></svg></button></td></tr>`).join('');
    body.querySelectorAll('[data-save-chc-seal]').forEach(button=>button.addEventListener('click',()=>saveChcSealAddon(button.dataset.saveChcSeal,button)));
  }

  let renderedEs=null;

  function renderEsRows(){

    const body=el('esPriceRows');if(!body)return;
    const q=String(el('esPriceSearch')?.value||'').trim().toLowerCase();
    const currency=currentCurrency('es'),field=esPriceField(currency);
    const materials=window.KeySuiteCatalogueOrder?.sort('ES',esMaterials())||esMaterials();
    const source=secureData.esProducts;
    const signature=JSON.stringify([q,currency,materials,isOwner()]);
    const wrap=el('esPriceTableWrap');
    if(renderedEs?.source===source&&renderedEs.signature===signature&&body.firstElementChild){
      window.KeySuiteConfigurationPriceGrid.bind(el('esPriceTopScroll'),wrap);
      return;
    }
    const rows=esProducts().filter(x=>!q||String(x.model||'').toLowerCase().includes(q));
    body.innerHTML=rows.map(product=>{
      const variants=new Map((product.variants||[]).map(variant=>[normMaterial(variant.material),variant]));
      const grid=window.KeySuiteConfigurationPriceGrid;
      const configurations=materials.map(material=>{
        const variant=variants.get(normMaterial(material));
        return grid.cells(product.model,variant?.material||material,currency,variant?.[field],variant?.rarity||product.rarity,!!variant&&isOwner())
          .replace('data-es-price','data-es-price="'+esc(product.id)+'" data-es-material="'+esc(material)+'"');
      });
      return `<tr data-es-pricelist-row="${esc(product.id)}"><td><b>${esc(product.model)}</b></td><td class="pricelist-row-actions"><button class="btn icon-save-button" type="button" data-save-es-row="${esc(product.id)}" aria-label="Save ${esc(product.model)}" ${isOwner()?'':'disabled'}>${grid.saveIcon}</button></td>${configurations.join('')}</tr>`;
    }).join('')||'<tr><td colspan="'+(2+2*materials.length)+'" class="muted">No matching ES models.</td></tr>';
    setCountLabel('es',`Showing ${rows.length.toLocaleString('en-MY')} of ${esProducts().length.toLocaleString('en-MY')} ES models · Editing ${currency}`);
    bindCompletionInputs('es',body);
    window.KeySuiteConfigurationPriceGrid.headings(body.closest('table'),materials);
    window.KeySuiteConfigurationPriceGrid.bind(el('esPriceTopScroll'),el('esPriceTableWrap'));
    renderedEs={source,signature};
    body.querySelectorAll('[data-save-es-row]').forEach(button=>button.addEventListener('click',()=>saveEsRow(button.dataset.saveEsRow,button)));
  }
  function renderGwsRows(){
    const body=el('gwsPriceRows');if(!body)return;
    const search=String(el('gwsPriceSearch')?.value||'').trim().toLowerCase();
    const currency=currentCurrency('gws');
    const rows=gwsProducts().filter(product=>{
      const hay=[product.seriesName,product.model,product.sizeCode,product.pressureBar].join(' ').toLowerCase();
      return !search||hay.includes(search);
    });
    body.innerHTML=rows.map(product=>{
      const prices=currencyPrices(product,currency),rarities=currencyRarities(product,currency);
      return `<tr data-gws-pricelist-row="${esc(product.id)}">
        <td>${esc(product.seriesName||'-')}</td>
        <td><b>${esc(product.model)}</b></td>
        <td>${esc(product.sizeCode||'-')}</td>
        <td>${esc(product.pressureBar)} Bar</td>
        <td>${priceEditor(currency,prices.SKU,'SKU',product.id)}</td>
        <td>${rarityEditor(rarities.SKU,'SKU',product.id)}</td>
        <td class="pricelist-row-actions"><button class="btn icon-save-button" type="button" data-save-gws-row="${esc(product.id)}" title="Save ${esc(product.model)}" aria-label="Save ${esc(product.model)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h12l2 2v14H5z"></path><path d="M8 4v6h8V4"></path><path d="M8 20v-6h8v6"></path></svg></button></td>
      </tr>`;
    }).join('')||'<tr><td colspan="7" class="muted">No matching GWS Tank SKUs.</td></tr>';
    setCountLabel('gws',`Showing ${rows.length.toLocaleString('en-MY')} valid GWS Tank SKU${rows.length===1?'':'s'} · Editing ${currency}`);
    bindCompletionInputs('gws',body);
    body.querySelectorAll('[data-save-gws-row]').forEach(button=>button.addEventListener('click',()=>saveGwsRow(button.dataset.saveGwsRow,button)));
  }

  function renderKeyplcRows(){
    const body=el('keyplcPriceRows');if(!body)return;
    const search=String(el('keyplcPriceSearch')?.value||'').trim().toLowerCase();
    const currency=currentCurrency('keyplc'),field=keyplcPriceField(currency);
    const rows=keyplcProducts().filter(product=>!search||String(product.model||'').toLowerCase().includes(search)).sort((a,b)=>Number(a.motorKw||String(a.model||'').replace(/[^0-9.]/g,'')||0)-Number(b.motorKw||String(b.model||'').replace(/[^0-9.]/g,'')||0));
    body.innerHTML=rows.map(product=>{
      const variants=product.variants||[];
      const cells=Array.from({length:6},(_,index)=>{const qty=index+1,variant=variants.find(v=>Number(v.pumpQty||v.pump_qty||String(v.label||'').match(/\d+/)?.[0]||0)===qty),value=variant?.[field];return `<td><div class="currency-price-input"><span>${esc(currency)}</span><input type="number" min="0" step="0.01" value="${esc(value===null||value===''||!Number.isFinite(Number(value))?'':Number(value).toFixed(2))}" data-keyplc-price="${esc(product.id)}" data-keyplc-pump="${qty}" aria-label="${esc(product.model)} ${qty} pump ${esc(currency)} price"></div></td>`}).join('');
      return `<tr data-keyplc-pricelist-row="${esc(product.id)}"><td><b>${esc(product.model)}</b></td><td><select data-keyplc-rarity aria-label="${esc(product.model)} rarity">${rarityOptions(validRarity(product.rarity))}</select></td>${cells}<td class="pricelist-row-actions"><button class="btn icon-save-button" type="button" data-save-keyplc-row="${esc(product.id)}" title="Save ${esc(product.model)}" aria-label="Save ${esc(product.model)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h12l2 2v14H5z"></path><path d="M8 4v6h8V4"></path><path d="M8 20v-6h8v6"></path></svg></button></td></tr>`;
    }).join('')||'<tr><td colspan="9" class="muted">No matching KeyPLC panel models.</td></tr>';
    setCountLabel('keyplc',`Showing ${rows.length.toLocaleString('en-MY')} of ${keyplcProducts().length.toLocaleString('en-MY')} KeyPLC models · Editing ${currency}`);
    bindCompletionInputs('keyplc',body);
    body.querySelectorAll('[data-save-keyplc-row]').forEach(button=>button.addEventListener('click',()=>saveKeyplcRow(button.dataset.saveKeyplcRow,button)));
  }

  function renderSettings(prefix){
    const select=el(`${prefix}PriceCurrency`);
    if(select){const fallback=prefix==='chc'&&selectedChcGeneration==='G2'?localStorage.getItem('ks_chc_price_currency'):'';const saved=validCurrency(localStorage.getItem(currencyStorageKey(prefix))||fallback||(managedRates(prefix)||['brh','bfia','bdx','bgh','bgch','bswg','bwo','divertron','slj','slk','drainage','bkpa','bpf','bss','jet','bwd','bmb','bpt','pool','pm','chca','movitek'].includes(prefix)?'MYR':prefix==='bsw'?'RMB':'USD'));select.value=saved}
    renderMultiplierInputs(prefix);
  }

  function readPositive(id,label){
    const value=Number(el(id)?.value);
    if(!Number.isFinite(value)||value<=0)throw new Error(`${label} must be greater than zero.`);
    return value;
  }

  async function saveMultiplier(prefix,currency){
    if(!canEditMultiplier(prefix)){message(prefix,'Your role is not allowed to maintain Price List settings.','error');return}
    const key=multiplierStateKey(prefix,currency);
    if(!unlockedMultipliers.has(key))return;
    let value;
    try{value=readPositive(multiplierInputId(prefix,currency),`${currency} rate`)}catch(error){message(prefix,error.message,'error');return}
    const client=window.KeySuiteAuth?.getClient?.();if(!client){message(prefix,'Supabase is not connected.','error');return}
    const family=multiplierFamilyCode(prefix),familyLabel=multiplierFamilyLabel(prefix);
    message(prefix,`Saving ${familyLabel} ${currency} rate…`,'info');
    try{
      if(['BRH','BFI-A','BDX','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK'].includes(family)){
        await ({BRH:window.KeySuiteBRH,'BFI-A':window.KeySuiteBFIA,BDX:window.KeySuiteBDX,...window.KeySuiteHorizontalPumps})[family].saveRate(currency,value);
        originalMultiplierValues.delete(key);setMultiplierUnlocked(prefix,currency,false);
        el(multiplierInputId(prefix,currency)).value=value.toFixed(6);
        message(prefix,`${family} ${currency} rate saved.`,'info');
        return;
      }
      const result=family==='BFI'
        ? await client.rpc('keysuite_save_bfi_multiplier_v42302',{p_currency:currency,p_multiplier:value})
        : (family==='CHC_G1'||family==='CHC_G2')
          ? await client.rpc('keysuite_save_chc_generation_multiplier_v42502',{p_generation:selectedChcGeneration,p_currency:currency,p_multiplier:value})
          : await client.rpc(managedRates(prefix)?'keysuite_save_bgf_g_multiplier_v50071':['BSV','BSW'].includes(family)?'keysuite_save_submersible_multiplier_v50044':'keysuite_save_product_pricelist_multiplier_v119',{p_product_code:family,p_currency:currency,p_multiplier:value});
      const {data,error}=result;if(error)throw error;
      const saved=Array.isArray(data)?data[0]:data||{};
      secureData.productMultipliers=secureData.productMultipliers||{};
      if(family==='BFI')secureData.productMultipliers[family]={...ratesFor(prefix),[currency]:value,MYR:1};
      else secureData.productMultipliers[family]={USD:Number(saved.usd_multiplier??(currency==='USD'?value:ratesFor(prefix).USD)),RMB:Number(saved.rmb_multiplier??(currency==='RMB'?value:ratesFor(prefix).RMB)),MYR:1};
      if(family==='CHC_G2')secureData.productMultipliers.CHC={...secureData.productMultipliers.CHC_G2};
      if(window.KEYSUITE_SECURE_DATA)window.KEYSUITE_SECURE_DATA.productMultipliers=secureData.productMultipliers;
      originalMultiplierValues.delete(key);setMultiplierUnlocked(prefix,currency,false);renderMultiplierInputs(prefix);
      window.KeySuitePricing?.syncPriceListSettings?.({productMultipliers:secureData.productMultipliers});
      window.KeySuiteCategories?.render?.();
      message(prefix,`${familyLabel} ${currency} saved: MYR ${Number(currency==='USD'?secureData.productMultipliers[family].USD:secureData.productMultipliers[family].RMB).toFixed(4)}.`,'info');
    }catch(error){console.error(error);message(prefix,String(error.message||error),'error')}
  }

  function cancelMultiplier(prefix,currency){
    const key=multiplierStateKey(prefix,currency);
    const input=el(multiplierInputId(prefix,currency));
    if(input)input.value=String(originalMultiplierValues.get(key)??ratesFor(prefix)[currency]??'').replace(/,/g,'');
    originalMultiplierValues.delete(key);setMultiplierUnlocked(prefix,currency,false);renderMultiplierInputs(prefix);
    message(prefix,`${multiplierFamilyLabel(prefix)} ${currency} change cancelled.`,'info');
  }

  function beginMultiplierUnlock(prefix,currency){
    const key=multiplierStateKey(prefix,currency);if(!canEditMultiplier(prefix)||unlockedMultipliers.has(key))return;
    const input=el(multiplierInputId(prefix,currency));
    originalMultiplierValues.set(key,input?.value||ratesFor(prefix)[currency]);
    setMultiplierUnlocked(prefix,currency,true);
    message(prefix,`${multiplierFamilyLabel(prefix)} ${currency} rate unlocked. Edit the value, then press Save or Cancel.`,'info');
    input?.focus();input?.select();
  }

  function bindLongHold(target,callback){
    let timer=null,progress=null,start=0,completed=false;
    const group=target.closest('.pricelist-multiplier-lock')||target;
    const feedback=()=>group.querySelector?.('.multiplier-hold-feedback');
    const reset=()=>{
      if(timer)clearTimeout(timer);if(progress)clearInterval(progress);timer=progress=null;
      group.classList.remove('holding');
      if(!group.classList.contains('unlocked')){const label=feedback();if(label)label.textContent='(Hold 3s to edit)'}
    };
    const startHold=event=>{
      if(event.pointerType==='mouse'&&event.button!==0)return;
      if(group.classList.contains('unlocked'))return;
      event.preventDefault();completed=false;start=Date.now();group.classList.add('holding');
      const label=feedback();if(label)label.textContent='Unlock in 3…';
      progress=setInterval(()=>{
        const remaining=Math.max(1,Math.ceil((3000-(Date.now()-start))/1000));
        const hint=feedback();if(hint)hint.textContent=`Unlock in ${remaining}…`;
      },150);
      timer=setTimeout(()=>{completed=true;reset();callback();},3000);
      try{target.setPointerCapture?.(event.pointerId)}catch(_){ }
    };
    const stop=event=>{if(completed)return;reset();try{if(event?.pointerId!==undefined)target.releasePointerCapture?.(event.pointerId)}catch(_){ }};
    target.addEventListener('pointerdown',startHold);
    ['pointerup','pointercancel','lostpointercapture'].forEach(type=>target.addEventListener(type,stop));
    target.addEventListener('contextmenu',event=>event.preventDefault());
  }

  function nullablePrice(value,label){
    const text=String(value??'').trim();if(text==='')return null;
    const number=Number(text);if(!Number.isFinite(number)||number<0)throw new Error(`${label} must be blank or zero and above.`);
    return number;
  }

  function rowRarity(row,variant){return validRarity(row.querySelector(`[data-rarity-variant="${CSS.escape(variant)}"]`)?.value||'common')}

  async function saveChcRow(productId,button){
    if(!isOwner()){message('chc','Your role is not allowed to maintain product prices.','error');return}
    const row=document.querySelector(`[data-chc-pricelist-row="${CSS.escape(productId)}"]`);if(!row)return;
    const currency=currentCurrency('chc');
    let chc,chcs,chcn;
    try{
      chc=nullablePrice(row.querySelector('[data-price-variant="CHC"]')?.value,'CHC Price');
      chcs=nullablePrice(row.querySelector('[data-price-variant="CHCS"]')?.value,'CHCS Price');
      chcn=nullablePrice(row.querySelector('[data-price-variant="CHCN"]')?.value,'CHCN Price');
    }catch(error){message('chc',error.message,'error');return}
    const rarities={CHC:rowRarity(row,'CHC'),CHCS:rowRarity(row,'CHCS'),CHCN:rowRarity(row,'CHCN')};
    const client=window.KeySuiteAuth?.getClient?.();if(!client){message('chc','Supabase is not connected.','error');return}
    const original=button.innerHTML;button.disabled=true;button.textContent='…';message('chc','');
    try{
      const rpcName=selectedChcGeneration==='G1'?'keysuite_save_chc_g1_product_price_v41410':'keysuite_save_chc_product_price_v120';
      const {error}=await client.rpc(rpcName,{
        p_product_id:productId,p_currency:currency,p_chc_price:chc,p_chcs_price:chcs,p_chcn_price:chcn,
        p_chc_rarity:rarities.CHC,p_chcs_rarity:rarities.CHCS,p_chcn_rarity:rarities.CHCN
      });
      if(error)throw error;
      const product=chcProducts().find(item=>item.id===productId);
      if(product){
        product.pricesByCurrency=product.pricesByCurrency||{};product.pricesByCurrency[currency]={CHC:chc,CHCS:chcs,CHCN:chcn};
        product.rarityByCurrency=product.rarityByCurrency||{};['USD','RMB','MYR'].forEach(code=>{product.rarityByCurrency[code]={...product.rarityByCurrency[code],...rarities}});
      }
      window.KeySuitePricing?.syncPriceListSettings?.({chcG1Products:secureData.chcG1Products,products:secureData.products});window.KeySuitePricing?.render?.();message('chc',`${selectedChcGeneration} ${product?.model||'CHC model'} ${currency} prices and rarity saved.`,'info');
    }catch(error){console.error(error);const text=String(error.message||error);message('chc',/rarity|fixed/i.test(text)?`${text}. Run V40602_SUPABASE_MIGRATION.sql.`:text,'error')}
    finally{button.disabled=false;button.innerHTML=original}
  }

  async function saveChcSealAddon(groupCode,button){
    if(!isOwner()){message('chc','Your role is not allowed to maintain Mechanical Seal Add-On values.','error');return}
    const row=document.querySelector(`[data-chc-seal-group="${CSS.escape(groupCode)}"]`),client=window.KeySuiteAuth?.getClient?.();if(!row||!client){message('chc','Supabase is not connected.','error');return}
    let sic,tc;try{sic=nullablePrice(row.querySelector('[data-chc-seal-sic]')?.value,'SiC SiC Add-On');tc=nullablePrice(row.querySelector('[data-chc-seal-tc]')?.value,'TC TC Add-On');if(sic===null||tc===null)throw new Error('Mechanical Seal Add-On values cannot be blank.')}catch(error){message('chc',error.message,'error');return}
    const original=button.innerHTML;button.disabled=true;button.textContent='…';message('chc','');
    try{
      const {data,error}=await client.rpc('keysuite_save_chc_mechanical_seal_addon_v42857',{p_generation:selectedChcGeneration,p_group_code:groupCode,p_sic_sic_myr:sic,p_tc_tc_myr:tc});if(error)throw error;
      const saved=Array.isArray(data)?data[0]:data,defaults=CHC_SEAL_DEFAULTS.find(item=>item.groupCode===groupCode),normalized={generation:selectedChcGeneration,groupCode,minSeries:Number(saved?.min_series??defaults.minSeries),maxSeries:Number(saved?.max_series??defaults.maxSeries),sicSicMyr:Number(saved?.sic_sic_myr??sic),tcTcMyr:Number(saved?.tc_tc_myr??tc)};
      secureData.chcSealAddons=(secureData.chcSealAddons||[]).filter(item=>!(String(item.generation||item.generation_code).toUpperCase()===selectedChcGeneration&&String(item.groupCode||item.group_code)===groupCode));secureData.chcSealAddons.push(normalized);
      if(window.KEYSUITE_SECURE_DATA)window.KEYSUITE_SECURE_DATA.chcSealAddons=secureData.chcSealAddons;
      window.KeySuitePricing?.syncPriceListSettings?.({chcSealAddons:secureData.chcSealAddons});message('chc',`${selectedChcGeneration} CHC ${normalized.minSeries}–${normalized.maxSeries} Mechanical Seal Add-On saved.`,'info');
    }catch(error){console.error(error);message('chc',`${error.message||error}. Run the V4.28.57 database migration first.`,'error')}
    finally{button.disabled=false;button.innerHTML=original}
  }

  async function saveEsRow(productId,button){
    if(!isOwner()){message('es','Your role is not allowed to maintain ES prices.','error');return}
    const row=button.closest('[data-es-pricelist-row]'),currency=currentCurrency('es');
    let edits;
    try{edits=window.KeySuiteConfigurationPriceGrid.read(row);}catch(error){message('es',error.message,'error');return;}
    if(!edits.length){message('es','No changes to save.');return;}
    const client=window.KeySuiteAuth?.getClient?.();
    if(!client){message('es','Supabase is not connected.','error');return}
    const original=button.innerHTML;
    button.disabled=true;button.textContent='…';message('es','');
    try{
      const {data,error}=await client.rpc('keysuite_save_es_configurations_v50110',{p_product_id:productId,p_currency:currency,p_edits:edits});
      if(error)throw error;
      const product=esProducts().find(item=>item.id===productId);
      if(product&&Array.isArray(data)){
        const active=new Set(product.variants.map(variant=>variant.material));
        product.variants=data.filter(variant=>active.has(variant.material));
        window.KeySuiteConfigurationPriceGrid.commit(row,edits);
        updateCompletionLabel('es');
      }
      window.KeySuitePricing?.syncPriceListSettings?.({esProducts:secureData.esProducts});
      message('es',`${product?.model||'ES model'} ${currency} prices and rarity saved.`,'info');
    }catch(error){message('es',error.message||String(error),'error')}
    finally{button.disabled=!isOwner();button.innerHTML=original}
  }


  async function saveGwsRow(productId,button){
    if(!isOwner()){message('gws','Your role is not allowed to maintain product prices.','error');return}
    const row=document.querySelector(`[data-gws-pricelist-row="${CSS.escape(productId)}"]`);if(!row)return;
    const currency=currentCurrency('gws');
    let price;
    try{price=nullablePrice(row.querySelector('[data-price-variant="SKU"]')?.value,'GWS Price')}catch(error){message('gws',error.message,'error');return}
    const rarity=rowRarity(row,'SKU');
    const client=window.KeySuiteAuth?.getClient?.();if(!client){message('gws','Supabase is not connected.','error');return}
    const original=button.innerHTML;button.disabled=true;button.textContent='…';message('gws','');
    try{
      const {error}=await client.rpc('keysuite_save_gws_sku_price_v120',{p_product_id:productId,p_currency:currency,p_price:price,p_rarity:rarity});
      if(error)throw error;
      const product=gwsProducts().find(item=>item.id===productId);
      if(product){
        product.pricesByCurrency=product.pricesByCurrency||{};product.pricesByCurrency[currency]={SKU:price};
        product.rarityByCurrency=product.rarityByCurrency||{};['USD','RMB','MYR'].forEach(code=>{product.rarityByCurrency[code]={SKU:rarity}});
      }
      window.KeySuitePricing?.render?.();message('gws',`${product?.model||'GWS Tank'} ${currency} price and rarity saved.`,'info');
    }catch(error){console.error(error);const text=String(error.message||error);message('gws',/rarity|fixed/i.test(text)?`${text}. Run V40602_SUPABASE_MIGRATION.sql.`:text,'error')}
    finally{button.disabled=false;button.innerHTML=original}
  }

  async function saveKeyplcRow(productId,button){
    if(!isOwner()){message('keyplc','Your role is not allowed to maintain KeyPLC prices.','error');return}
    const row=document.querySelector(`[data-keyplc-pricelist-row="${CSS.escape(productId)}"]`);if(!row)return;
    const currency=currentCurrency('keyplc'),field=keyplcPriceField(currency),prices={};
    try{for(let qty=1;qty<=6;qty++)prices[String(qty)]=nullablePrice(row.querySelector(`[data-keyplc-pump="${qty}"]`)?.value,`${qty} Pump Price`)}catch(error){message('keyplc',error.message,'error');return}
    const rarity=validRarity(row.querySelector('[data-keyplc-rarity]')?.value||'common');
    const client=window.KeySuiteAuth?.getClient?.();if(!client){message('keyplc','Supabase is not connected.','error');return}
    const original=button.innerHTML;button.disabled=true;button.textContent='…';message('keyplc','');
    try{
      const {error}=await client.rpc('keysuite_save_keyplc_product_price_v208',{p_product_id:productId,p_currency:currency,p_prices:prices,p_rarity:rarity});
      if(error)throw error;
      const product=keyplcProducts().find(item=>item.id===productId);
      if(product){product.rarity=rarity;product.variants=product.variants||[];for(let qty=1;qty<=6;qty++){let variant=product.variants.find(v=>Number(v.pumpQty||v.pump_qty||String(v.label||'').match(/\d+/)?.[0]||0)===qty);if(!variant){variant={pumpQty:qty,label:`${qty} ${qty===1?'Pump':'Pumps'}`,priceUsd:null,priceRmb:null,priceMyr:null};product.variants.push(variant)}variant[field]=prices[String(qty)]}}
      window.KeySuitePricing?.syncPriceListSettings?.({keyplcProducts:secureData.keyplcProducts});message('keyplc',`${product?.model||'KeyPLC model'} ${currency} prices and rarity saved.`,'info');
    }catch(error){console.error(error);message('keyplc',`${error.message||error}. Run V208_SUPABASE_MIGRATION.sql first.`,'error')}
    finally{button.disabled=false;button.innerHTML=original}
  }

  function bindCurrency(prefix,renderRows){
    el(`${prefix}PriceCurrency`)?.addEventListener('change',event=>{
      const value=validCurrency(event.target.value);localStorage.setItem(currencyStorageKey(prefix),value);if(prefix==='chc'&&selectedChcGeneration==='G2')localStorage.setItem('ks_chc_price_currency',value);renderRows();
    });
  }

  function bindMultiplierGroup(group){
    const prefix=group.dataset.multiplierPrefix,currency=group.dataset.multiplierCurrency;
    const input=group.querySelector('.multiplier-hold-input')||group.querySelector('input');
    if(input)bindLongHold(input,()=>beginMultiplierUnlock(prefix,currency));
    group.querySelector('[data-multiplier-save]')?.addEventListener('click',()=>saveMultiplier(prefix,currency));
    group.querySelector('[data-multiplier-cancel]')?.addEventListener('click',()=>cancelMultiplier(prefix,currency));
  }

  function bind(){
    if(bound)return;bound=true;
    el('chcPriceGeneration')?.addEventListener('change',event=>{
      ['G1','G2'].forEach(g=>['USD','RMB'].forEach(currency=>{unlockedMultipliers.delete(`chc:${g}:${currency}`);originalMultiplierValues.delete(`chc:${g}:${currency}`)}));
      selectedChcGeneration=String(event.target.value||'G2').toUpperCase()==='G1'?'G1':'G2';
      localStorage.setItem('ks_chc_price_generation',selectedChcGeneration);
      message('chc','');renderSettings('chc');renderChcRows();renderChcSealAddons();applyAuthorityMode();applyChcGenerationMode();try{window.dispatchEvent(new CustomEvent('keysuite-chc-price-generation-changed',{detail:{generation:selectedChcGeneration}}))}catch(_){}
    });
    el('chcPriceSearch')?.addEventListener('input',renderChcRows);
    el('gwsPriceSearch')?.addEventListener('input',renderGwsRows);
    el('esPriceSearch')?.addEventListener('input',renderEsRows);
    el('keyplcPriceSearch')?.addEventListener('input',renderKeyplcRows);
    bindCurrency('chc',renderChcRows);bindCurrency('es',renderEsRows);bindCurrency('bsv',()=>window.KeySuiteBSV?.renderPrices());bindCurrency('bsw',()=>window.KeySuiteBSWPricing?.render());bindCurrency('iso',()=>window.KeySuiteISO?.renderPrices?.());bindCurrency('gws',renderGwsRows);bindCurrency('keyplc',renderKeyplcRows);
    bindCurrency('bgf',()=>window.KeySuiteBGF?.render());
    bindCurrency('bgj',()=>window.KeySuiteBGJ?.renderPrices());
    bindCurrency('brh',()=>window.KeySuiteBRH?.renderPrices());
    bindCurrency('bfia',()=>window.KeySuiteBFIA?.renderPrices());
    for(const prefix of ['bgh','bgch','bswg','bwo','divertron','slj','slk','drainage','bkpa','bpf','bss','jet','bwd','bmb','bpt','pool','pm','chca','movitek'])bindCurrency(prefix,()=>window.KeySuiteHorizontalPumps?.[familyCode(prefix)]?.renderPrices());
    bindCurrency('bdx',()=>window.KeySuiteBDX?.renderPrices());
    bindCurrency('g',()=>window.KeySuiteG?.renderPrices());
    document.querySelectorAll('.pricelist-multiplier-lock').forEach(bindMultiplierGroup);
    window.addEventListener('keysuite-price-list-rendered',applyAuthorityMode);
    window.addEventListener('keysuite-permissions-changed',applyAuthorityMode);
  }

  function applyAuthorityMode(visiblePage){
    for(const prefix of ['b','bcp','bgf','bgj','brh','bfia','bdx','bgh','bgch','bswg','bwo','divertron','slj','slk','drainage','bkpa','bpf','bss','jet','bwd','bmb','bpt','pool','pm','chca','movitek','g']){
      document.querySelectorAll(`#${prefix}PriceList .multiplier-hold-input`).forEach(input=>input.disabled=!canEditMultiplier(prefix));
    }
    const editable=isOwner();
    ['chcPriceList','bfiPriceList','esPriceList','isoPriceList','gwsPriceList','keyplcPriceList'].forEach(pageId=>{
      if(typeof visiblePage==='string'&&visiblePage!==pageId)return;
      const page=el(pageId);if(!page)return;
      page.querySelectorAll('.pricelist-table input,.pricelist-table select').forEach(control=>{
        control.disabled=!editable||control.hasAttribute('data-configuration-unavailable');
      });
      page.querySelectorAll('[data-save-chc-row],[data-save-chc-seal],[data-bfi-save],[data-save-es-row],[data-save-iso-row],[data-save-gws-row],[data-save-keyplc-row]').forEach(button=>button.style.display=editable?'grid':'none');
      page.querySelectorAll('.multiplier-hold-input').forEach(input=>{if(!editable){input.readOnly=true;input.disabled=true}else input.disabled=false});
      page.querySelectorAll('.multiplier-actions').forEach(actions=>{if(!editable)actions.style.display='none'});
    });
  }

  function applyChcGenerationMode(){
    const page=el('chcPriceList');if(!page)return;
    const generation=el('chcPriceGeneration');if(generation)generation.value=selectedChcGeneration;
    const currencyLabel=el('chcCurrencySettingLabel'),usdLabel=el('chcUsdMultiplierLabel'),rmbLabel=el('chcRmbMultiplierLabel'),rateNote=el('chcGenerationRateNote');
    if(currencyLabel)currencyLabel.textContent=`CHC ${selectedChcGeneration} Currency Selection`;
    if(usdLabel)usdLabel.textContent=`CHC ${selectedChcGeneration} · USD → MYR`;
    if(rmbLabel)rmbLabel.textContent=`CHC ${selectedChcGeneration} · RMB → MYR`;
    if(rateNote)rateNote.textContent=`CHC ${selectedChcGeneration} Currency Selection and multipliers are independent from CHC ${selectedChcGeneration==='G1'?'G2':'G1'}. Press and hold a locked USD or RMB input for 3 seconds to edit.`;
    ['USD','RMB'].forEach(currency=>{
      const input=el(multiplierInputId('chc',currency));if(input)input.disabled=!isOwner();
      const group=el(`chcMultiplierLock_${currency}`);if(group){
        const actions=group.querySelector('.multiplier-actions');if(actions)actions.style.display=isOwner()?'':'none';
        const feedback=group.querySelector('.multiplier-hold-feedback');
        if(feedback&&!unlockedMultipliers.has(multiplierStateKey('chc',currency)))feedback.textContent='(Hold 3s to edit)';
      }
    });
    page.querySelectorAll('[data-save-chc-row],[data-save-chc-seal]').forEach(button=>button.style.display=isOwner()?'grid':'none');
    page.querySelectorAll('#chcPriceRows input,#chcPriceRows select,#chcSealAddonRows input').forEach(control=>control.disabled=!isOwner());
  }

  const pageRenderers={
    chcPriceList:['chc',()=>{renderChcRows();renderChcSealAddons();applyChcGenerationMode()}],
    bfiPriceList:['bfi'], bsvPriceList:['bsv'], bswPriceList:['bsw'],
    esPriceList:['es',renderEsRows], isoPriceList:['iso',()=>window.KeySuiteISO?.renderPrices?.()],
    gwsPriceList:['gws',renderGwsRows], keyplcPriceList:['keyplc',renderKeyplcRows],
    bPriceList:['b'], bcpPriceList:['bcp'], bgfPriceList:['bgf'], bgjPriceList:['bgj'], gPriceList:['g']
  };
  function render(pageId=document.querySelector('.page.active')?.id){
    if(!canView())return;
    const active=pageRenderers[pageId];
    if(active){
      const [prefix,renderRows]=active;
      renderSettings(prefix);
      renderRows?.();
      applyAuthorityMode(pageId);
    }
    const notice=el('priceListAccessNotice');if(notice)notice.innerHTML=`Signed in as <b>${esc(access?.display_name||access?.email||'user')}</b>. Each product family keeps its own USD/RMB rates. CHC and GWS rarity is stored per currency. ES uses material and seal rarity. KeyPLC uses model rarity.${isOwner()?'':' View-only access.'}`;
  }

  function init(data,userAccess){
    renderedEs=null;
    secureData={...secureData,...(data||{})};access=userAccess||access;
    selectedChcGeneration=String(localStorage.getItem('ks_chc_price_generation')||'G2').toUpperCase()==='G1'?'G1':'G2';
    const generation=el('chcPriceGeneration');if(generation)generation.value=selectedChcGeneration;
    bind();render();
  }
  function pageShown(id){if(id==='priceListDashboard'||pageRenderers[id])render(id)}

  window.KeySuitePriceList={init,pageShown,render,renderBrhSettings(prefix='brh'){
    for(const currency of ['USD','RMB']){
      const key=multiplierStateKey(prefix,currency);
      originalMultiplierValues.delete(key);setMultiplierUnlocked(prefix,currency,false);
    }
    renderSettings(prefix);
    applyAuthorityMode(prefix+'PriceList');
    ({bfia:window.KeySuiteBFIA,bdx:window.KeySuiteBDX,brh:window.KeySuiteBRH})[prefix]?.renderPrices();
    window.KeySuiteHorizontalPumps?.[familyCode(prefix)]?.renderPrices();
  }};
})();

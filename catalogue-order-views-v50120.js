(() => {
  'use strict';
  const order=window.KeySuiteCatalogueOrder;
  if (!order) return;
  const $=id=>document.getElementById(id);
  const phases=['1Ph','3Ph'];
  const phaseCode=phase=>phase==='1Ph'?'M':'T';

  for (const family of ['B','BCP']) {
    const phase=document.querySelector('#product'+family+' [data-phase]');
    watch(phase,()=>order.sortSelect(phase,family,o=>phaseCode(o.value)));
  }

  function place(container, original, ordered) {
    if (ordered.some((node,i)=>node!==original[i])) {
      const end=original.at(-1)?.nextSibling || null;
      for (const node of ordered) container.insertBefore(node,end);
    }
  }

  function watch(target, update, options={childList:true}) {
    if (!target) return;
    const observer=new MutationObserver(update);
    observer.observe(target,options);
    order.subscribe(update);
    window.addEventListener('KEYSUITE_PAGE_CHANGED',update);
    update();
  }

  function priceTable(body, family, codes, start, width, headerWidths, identity=code=>code) {
    if (!body) return;
    const identities=new WeakMap();
    function reorder(row, offset, span, scope) {
      const cells=[...row.cells].slice(offset,offset+codes.length*span);
      if (cells.length!==codes.length*span) return;
      cells.forEach((cell,i)=>{
        if(!identities.has(cell)) identities.set(cell,codes[Math.floor(i/span)]);
      });
      const arranged=order.sort(scope,cells,cell=>identity(identities.get(cell)));
      place(row,cells,arranged);
    }
    watch(body,()=>{
      const scope=family();
      [...body.closest('table').tHead.rows].forEach((row,i)=>reorder(row,i===0?start:0,headerWidths[i],scope));
      for (const row of body.rows) reorder(row,start,width,scope);
    });
  }

  const currentChc=()=> $('chcPriceGeneration')?.value==='G1'?'CHC_G1':'CHC_G2';
  priceTable($('chcPriceRows'),currentChc,['CHC','CHCS','CHCN'],1,2,[1,2]);
  priceTable($('crPriceRows'),()=> 'CR',['CR','CRS','CRN'],1,2,[1,2]);
  priceTable($('kvPriceRows'),()=> 'KV',['KVC','KV','KVN','KVD','KVSD'],3,2,[1,2]);
  priceTable($('bsvPriceRows'),()=> 'BSV',['MA','T'],1,2,[2]);
  priceTable($('bswPriceRows'),()=> 'BSW',['M','MA','T','TA'],1,1,[1]);
  priceTable(document.querySelector('#bgjPriceList tbody'),()=> 'BGJ',
    ['CI / DI / SS / MS','CI / SS / SS / MS'],1,1,[1]);
  for (const family of ['B','BCP']) {
    priceTable(document.querySelector('#'+family.toLowerCase()+'PriceList .bc-prices tbody'),
      ()=>family,['M','T'],1,1,[1]);
  }
  priceTable($('gPriceRows'),()=> 'G',['M','T'],1,1,[1]);
  priceTable($('bfiPriceRows'),()=> 'BFI',phases,1,1,[1],
    phase=>($('bfiPriceMaterial')?.value==='SS316'?'BFIN':'BFI')+':'+phase);

  for (const [id,family,identity] of [
    ['productMaterial',()=>window.KeySuiteProduct?.getChcGeneration?.()==='G1'?'CHC_G1':'CHC_G2',
      o=>({'SS304 (Cast Iron Connection)':'CHC',SS304:'CHCS',SS316:'CHCN'})[o.value]],
    ['pumpMaterial',()=>window.KeySuiteCHCSelection?.getGeneration?.()==='G1'?'CHC_G1':'CHC_G2',
      o=>({'SS304 (Cast Iron Connection)':'CHC',SS304:'CHCS',SS316:'CHCN'})[o.value]],
    ['crProductMaterial',()=> 'CR'],['crPumpMaterial',()=> 'CR'],
    ['kvProductMaterial',()=> 'KV'],['kvPumpMaterial',()=> 'KV'],
    ['bgjMaterial',()=> 'BGJ'],['gProductPhase',()=> 'G',o=>phaseCode(o.value)],
    ['bsvProductPhase',()=> 'BSV',o=>o.value==='1Ph'?'MA':'T'],
    ['bswProductPhase',()=> 'BSW',o=>phaseCode(o.value)+($('bswProductFloat')?.value==='Yes'?'A':'')],
    ['gPhase',()=> 'G',o=>phaseCode(o.value)],
    ['bfiProductPhase',()=> 'BFI',o=>($('bfiProductMaterial')?.value==='SS316'?'BFIN':'BFI')+':'+o.value]
  ]) {
    const select=$(id);
    watch(select,()=>order.sortSelect(select,family(),identity));
  }
  $('bswProductFloat')?.addEventListener('change',()=>order.sortSelect($('bswProductPhase'),'BSW',
    o=>phaseCode(o.value)+($('bswProductFloat').value==='Yes'?'A':'')));
  $('bfiProductMaterial')?.addEventListener('change',()=>order.sortSelect($('bfiProductPhase'),'BFI',
    o=>($('bfiProductMaterial').value==='SS316'?'BFIN':'BFI')+':'+o.value));

  const dashboard=document.querySelector('#priceListDashboard .pricelist-dashboard-grid');
  const priceCardFamily=card=>{
    const match=card.dataset.go?.match(/^(.+)PriceList$/);
    if(!match || match[1]==='keyLab') return '';
    return match[1]==='chc'?'CHC_G2':match[1].toUpperCase();
  };
  watch(dashboard,()=>{
    const cards=[...dashboard.children];
    const productCards=cards.filter(priceCardFamily);
    const ranked=order.sort(order.seriesScope,productCards,priceCardFamily);
    if(ranked.every((card,i)=>card===productCards[i])) return;
    let index=0;
    dashboard.append(...cards.map(card=>priceCardFamily(card)?ranked[index++]:card));
  });
})();

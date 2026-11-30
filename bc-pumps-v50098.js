/* Workbook-backed complete pumps using the G Series pricing and descriptions. */
(() => {
  'use strict';
  const phases=['1Ph','3Ph'];
  const labels={'1Ph':'1 Phase','3Ph':'3 Phase'};
  const rarityOptions=['Many','Common','Rare','Fixed'];
  const format=new Intl.NumberFormat('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let rows=window.KeySuiteBCData.map(row=>({...row})),access={};
  const models=family=>rows.filter(row=>row.family===family);
  const isOwner=()=>String(access.role).toLowerCase()==='owner';
  async function rpc(name,args){
    const client=window.KeySuiteAuth?.getClient?.();
    if(!client)throw new Error('Sign in to save prices.');
    const result=await client.rpc(name,args);
    if(result.error)throw result.error;
    return result.data;
  }
  async function action(p,route,note){
    const pricing=window.KeySuitePricing;
    const found=pricing.findCloseCoupledPrice(p.family,p.id,{pricingMode:route==='assembly'?'assembly':'quotation'});
    const identity=window.KeySuiteCommercialIdentity?.captureSelection({family:p.family,model:p.model,base_model:p.model})?.commercialIdentity;
    const description=window.KeySuiteG.description(p);
    const line={model:identity?.model||p.model,qty:1,unit:'unit',productFamily:p.family,commercialIdentity:identity,
      description:identity?window.KeySuiteCommercialIdentity.description(description,identity):description,
      pricingSource:found?pricing.sourceSnapshot(found):{product_family:p.family,product_id:p.id,model:p.model,variant:p.phase==='1Ph'?'M':'T'},
      unitPrice:found?.calc.finalPrice||0};
    if(route==='cost'){window.KeySuiteCostingAudit?.open(line,p.model+' Costing Audit');return;}
    const error=pricing.quoteBlockReason(found?.calc);
    if(error){
      if(route==='quote')void window.KeySuiteManualPrice?.offer(line,error);
      else note.textContent=error;
      return;
    }
    if(route==='quote'){
      if(window.KeySuiteApp?.addExternalQuoteItem(line))document.querySelector('[data-page="quotation"]')?.click();
      return;
    }
    try{
      if(await window.KeySuiteAssembly?.addItem({...line,assemblyLevel:'COMPLETE_PUMPSET',assemblySection:'pumpset'},{type:'system',section:'pumpset'}))
        note.textContent=p.model+' added to Assembly.';
    }catch(error){note.textContent=error.message;}
  }
  const speedField=family=>family==='BCP'?'<label>Speed<select data-speed><option value="2">2 Pole</option><option value="4">4 Pole</option></select></label>':'';
  function mountProduct(page,family){
    page.innerHTML=`<div class="page-title-row"><h1>B.G.Reich · ${family} Series</h1></div>
      <div class="card product-toolbar g-product-toolbar bc-toolbar">
        <label>Model Search<input data-search></label>${speedField(family)}<label>Supply<select data-phase></select></label>
      </div><div class="product-layout">
        <div class="card"><h2>${family} Series</h2><div data-families class="product-series-list"></div></div>
        <div class="card"><h2>${family} Models</h2><p data-count class="muted"></p><div data-grid class="product-model-grid"></div></div>
      </div><p data-message role="status"></p>`;
    const speed=page.querySelector('[data-speed]'),supply=page.querySelector('[data-phase]'),groups=page.querySelector('[data-families]');
    const search=page.querySelector('[data-search]'),grid=page.querySelector('[data-grid]'),note=page.querySelector('[data-message]');
    let group='';
    function render(){
      const previous=supply.value||'3Ph';
      const base=models(family).filter(p=>p.pole===Number(speed?.value||2));
      const available=phases.filter(phase=>base.some(p=>p.phase===phase));
      supply.innerHTML=available.map(p=>`<option value="${p}">${labels[p]}</option>`).join('');
      if(available.includes(previous))supply.value=previous;
      const matches=base.filter(p=>p.phase===supply.value&&p.model.toLowerCase().includes(search.value.trim().toLowerCase()));
      const families=[...new Set(matches.map(p=>p.group))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
      if(!families.includes(group))group='';
      groups.innerHTML=['',...families].map(key=>`<button type="button" class="product-series-button${group===key?' active':''}" aria-pressed="${group===key}" data-group="${escape(key)}">${escape(key||'All '+family)}</button>`).join('');
      groups.querySelectorAll('button').forEach(button=>button.onclick=()=>{group=button.dataset.group;render();groups.querySelector('.active')?.focus();});
      const shown=matches.filter(p=>!group||p.group===group);
      page.querySelector('[data-count]').textContent=shown.length+' models';
      grid.replaceChildren();
      for(const p of shown){
        const row=document.createElement('div');
        row.className='product-model-row g-product-row';
        row.innerHTML=`<div><h3>${escape(p.model)}</h3><div class="muted">${p.kw} kW / ${p.hp} HP · ${p.pole} Pole · ${p.phase} · ${escape(p.inlet)} × ${escape(p.outlet)}</div></div>
          <div class="product-model-actions g-product-actions bc-actions">
            <button type="button" class="btn keysuite-cost-button product-action-button" data-action="cost">Cost</button>
            <button type="button" class="btn action-assembly product-action-button" data-action="assembly">Assembly</button>
            <button type="button" class="btn action-quote product-action-button" data-action="quote">Quote</button>
          </div>`;
        row.querySelectorAll('[data-action]').forEach(button=>button.onclick=()=>action(p,button.dataset.action,note));
        grid.append(row);
      }
    }
    search.oninput=render;
    supply.onchange=render;
    if(speed)speed.onchange=render;
    render();
    return render;
  }
  function mountPriceList(page,family){
    const prefix=family.toLowerCase();
    const ratesPanel=document.querySelector('#gPriceList .pricelist-currency-panel').outerHTML
      .replace(/\bg(?=PriceCurrency|MultiplierLock|UsdMultiplier|RmbMultiplier)/g,prefix)
      .replaceAll('data-multiplier-prefix="g"',`data-multiplier-prefix="${prefix}"`);
    page.innerHTML=`<div class="key-back-row"><button class="btn secondary" type="button" data-go="priceListDashboard">← Price List</button></div>
      <div class="page-title-row"><h1>${family} Series Price List</h1></div>
      ${ratesPanel}<div role="status" id="${prefix}PriceListMessage" class="auth-message"></div>
      <p role="status" data-message></p>
      <div class="card"><div class="page-title-row"><h2>${family} Models</h2>${speedField(family)}</div>
      <div class="table-wrap"><table class="pricelist-table bc-prices"><thead><tr><th>Model</th><th>1 Phase · Price / Rarity</th><th>3 Phase · Price / Rarity</th><th>Save</th></tr></thead><tbody></tbody></table></div></div>`;
    const speed=page.querySelector('[data-speed]'),currency=document.getElementById(prefix+'PriceCurrency'),body=page.querySelector('tbody'),note=page.querySelector('[data-message]');
    page.querySelector('[data-go]').onclick=()=>window.KeySuiteApp?.showPage?.('priceListDashboard');
    const parse=value=>value.trim()?Number(value.replace(/,/g,'')):NaN;
    function render(){
      const cur=currency.value,field='price_'+cur.toLowerCase(),rarity='rarity_'+cur.toLowerCase(),pairs=new Map();
      for(const p of models(family).filter(p=>p.pole===Number(speed?.value||2))){
        if(!pairs.has(p.base))pairs.set(p.base,{});
        pairs.get(p.base)[p.phase]=p;
      }
      body.replaceChildren();
      for(const [base,pair] of pairs){
        const tr=document.createElement('tr');
        const cell=phase=>{
          const p=pair[phase],lock=p&&isOwner()?'':'disabled';
          return `<td><div class="bfi-price-pair"><div class="currency-price-input"><span>${cur}</span>
          <input inputmode="decimal" data-price="${phase}" aria-label="${escape(base)} ${labels[phase]} price" value="${p?format.format(p[field]||0):''}" ${lock}></div>
          <select data-rarity="${phase}" aria-label="${escape(base)} ${labels[phase]} rarity" ${lock}>
          ${p?rarityOptions.map(r=>`<option value="${r.toLowerCase()}">${r}</option>`).join(''):'<option>Unavailable</option>'}
          </select></div></td>`;
        };
        tr.innerHTML=`<td><b>${escape(base)}</b></td>${phases.map(cell).join('')}<td>${isOwner()?'<button type="button" class="btn" data-save>Save</button>':''}</td>`;
        const controls=phases.filter(phase=>pair[phase]).map(phase=>{
          const input=tr.querySelector(`[data-price="${phase}"]`),select=tr.querySelector(`[data-rarity="${phase}"]`);
          select.value=pair[phase][rarity]||'many';
          const color=()=>{
            const positive=parse(input.value)>0;
            input.classList.toggle('ks-positive-price',positive);
            input.parentElement.classList.toggle('ks-positive-price-wrap',positive);
          };
          input.oninput=color;
          input.onblur=()=>{const value=parse(input.value);if(Number.isFinite(value)&&value>=0)input.value=format.format(value);color();};
          color();
          return {input,select,phase};
        });
        const save=tr.querySelector('[data-save]');
        if(save)save.onclick=async()=>{
          const entries=controls.map(({input,select,phase})=>({id:pair[phase].id,price:parse(input.value),rarity:select.value}));
          if(entries.some(entry=>!Number.isFinite(entry.price)||entry.price<0)){note.textContent='Enter valid non-negative phase prices.';return;}
          save.disabled=true;
          try{
            await rpc('keysuite_save_bc_prices_v50098',{p_family:family,p_base:base,p_currency:cur,p_entries:entries});
            for(const entry of entries)Object.assign(rows.find(row=>row.id===entry.id),{[field]:entry.price,[rarity]:entry.rarity});
            note.textContent=base+' prices saved.';
          }catch(error){note.textContent=error.message;}
          finally{save.disabled=false;}
        };
        body.append(tr);
      }
    }
    currency.onchange=()=>{
      localStorage.setItem(`ks_${prefix}_price_currency`,currency.value);
      render();
    };
    if(speed)speed.onchange=render;
    render();
    return render;
  }
  const redraw=[];
  function init(db,profile){
    access=profile||{};
    const byId=new Map((db?.bcProducts||[]).map(row=>[row.id,row]));
    rows=window.KeySuiteBCData.map(row=>({...row,...byId.get(row.id)}));
    redraw.forEach(render=>render());
  }
  for(const family of ['B','BCP']){
    redraw.push(mountProduct(document.getElementById('product'+family),family));
    redraw.push(mountPriceList(document.getElementById(family.toLowerCase()+'PriceList'),family));
  }
  window.KeySuiteBC={init,models};
})();

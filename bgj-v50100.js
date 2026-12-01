(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const product = $('productBGJ'), pricePage = $('bgjPriceList');
  const materials = ['CI / DI / SS / MS', 'CI / SS / SS / MS'];
  const fullMaterial = material => material.replace(/MS$/, 'Mechanical Seal');
  const drives = [['pulley','Pulley & Belt'],['flexible','Flexible Coupling'],['pin_bush','Pin & Bush Coupling'],['tyre','Tyre Coupling']];
  const currencies = ['USD','RMB','MYR'];
  const rarities = ['many','common','rare','fixed'];
  const format = new Intl.NumberFormat('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
  const key = (id,material,currency) => JSON.stringify([id,material,currency]);
  const secure = () => window.KEYSUITE_SECURE_DATA || {};
  const customer = () => window.KeySuiteApp?.getPricingCustomer?.();
  const master = () => window.KeySuiteV391?.state?.brands?.find(b => /^b\.g\.reich$/i.test(b.brand_name));
  let models = [], prices = new Map(), loaded = false, session = 0;

  function description(model, material, {motorLine='',drive='',baseplate=false} = {}) {
    const accessory = [baseplate?'Baseplate':'',drive].filter(Boolean).join(' with ');
    return [
      'B.G.Reich Self Priming Pump Model: '+model.model,
      motorLine,
      accessory?'c/w\t'+accessory:'',
      `Suction & Discharge: ${model.inlet} x ${model.outlet}`,
      'Pump Material: '+fullMaterial(material),
      !motorLine&&!accessory?'(Bare shaft pump only)':''
    ].filter(Boolean).join('\n');
  }

  function findPrice(id,material,options={}) {
    const model = models.find(row => row.id===id), c = options.customer || customer();
    const category = options.category || secure().categories?.find(row => row.id===c?.pricingCategoryId);
    if (!model || !materials.includes(material) || !c || !category) return null;
    const book = {}, rarityBook = {};
    for (const currency of currencies) {
      const value = prices.get(key(id,material,currency));
      book[currency] = {[material]: value?.price ?? 0};
      rarityBook[currency] = {[material]: value?.rarity ?? 'many'};
    }
    const calc = window.KeySuitePricing.calculatePrice(book,material,category,'BGJ',{
      ...options, customer:c, stockProductId:id, stockModel:model.model, stockVariant:material,
      rarityBook, perCurrencyRarity:true, useSelectedBrand:false, v391_brand_id:master()?.id
    });
    return calc?{family:'BGJ',product:model,material,variant:material,customer:c,category,calc}:null;
  }

  function pumpItem(model,material,found) {
    const brand = master();
    const commercialIdentity = window.KeySuiteCommercialIdentity?.captureSelection({
      family:'BGJ',model:model.model,base_model:model.model,keysuite_brand_id:brand?.id
    })?.commercialIdentity;
    return {model:model.model,qty:1,unit:'unit',productFamily:'BGJ',commercialIdentity,
      section:'pump',assemblySection:'pump',assemblyLevel:'PUMPSET_COMPONENT',
      description:description(model,material),unitPrice:found?.calc.finalPrice||0,
      pumpData:{family:'BGJ',model:model.model,shaft_mm:Number(model.shaft_mm),material},
      pricingSource:found?window.KeySuitePricing.sourceSnapshot(found):{product_family:'BGJ',product_id:model.id,material,variant:material}
    };
  }

  async function permitted() {
    if(!window.KeySuiteApp.ensureQuotationPricingContext('price a BGJ pump'))return false;
    const c=customer(), brand=master();
    const preferences=window.KeySuiteV40001CustomerBrandSettings;
    if (preferences && brand) await preferences.loadPreference(c.id,{force:true});
    if(!brand || (preferences && !preferences.isPriceAllowed(brand.id,'BGJ',c.id))){
      $('bgjProductStatus').textContent='BGJ pricing is unavailable for this customer.';
      return false;
    }
    return true;
  }

  async function productAction(model, type) {
    const material=$('bgjMaterial').value;
    if(!await permitted())return;
    const found=findPrice(model.id,material,{pricingMode:type==='assembly'?'assembly':'quotation'});
    const item=pumpItem(model,material,found);
    if(type==='cost'){
      window.KeySuiteCostingAudit?.open(item,model.model+' Costing Audit');
      return;
    }
    if(type==='assembly'){openAssembly(model,material);return;}
    const problem=window.KeySuitePricing.quoteBlockReason(found?.calc);
    if(problem){$('bgjProductStatus').textContent=problem;return;}
    if(window.KeySuiteApp.addExternalQuoteItem(item))window.KeySuiteApp.showPage('quotation');
  }

  function openAssembly(model,material) {
    const dialog=$('bgjAssemblyDialog');
    const motorOptions=(secure().motorProducts||[]).filter(row=>row.model);
    dialog.innerHTML=`<h2>${escape(model.model)} Assembly</h2>
      <p>${escape(fullMaterial(material))}</p>
      <label><input type="checkbox" checked disabled> Pump</label>
      <label><input type="checkbox" data-motor> Motor</label>
      <label>Motor model<select data-motor-model><option value="">Select Motor</option>
        ${motorOptions.map((m,i)=>`<option value="${i}">${escape(m.model)}</option>`).join('')}</select></label>
      <label><input type="checkbox" data-baseplate> Baseplate</label>
      <label><input type="checkbox" data-drive> Drive</label>
      <label>Drive Type<select data-drive-type>${drives.map(([code,label])=>`<option value="${code}">${escape(label)}</option>`).join('')}</select></label>
      <pre data-description></pre><div data-bom></div><p data-status role="status"></p>
      <div class="actions"><button class="btn secondary" data-close>Close</button>
        <button class="btn action-assembly" data-add>Add to Pumpset</button><button class="btn action-quote" data-quote>Quote</button></div>`;
    const control=name=>dialog.querySelector('[data-'+name+']');
    let items=[],result,desc;
    function update() {
      const engine=window.KeySuitePricing, found=findPrice(model.id,material,{pricingMode:'assembly'});
      const base=pumpItem(model,material,found), problems=[], selected=[];
      items=[base];
      if(engine.quoteBlockReason(found?.calc))problems.push('Pump source price is unavailable.');
      const motorOn=control('motor').checked, driveOn=control('drive').checked, baseplate=control('baseplate').checked;
      const driveType=control('drive-type').value, drive=driveOn?drives.find(([code])=>code===driveType)[1]:'';
      const couplingOn=driveOn&&driveType!=='pulley';
      control('drive-type').disabled=!driveOn;
      control('motor-model').disabled=!motorOn&&!couplingOn;
      const record=control('motor-model').value===''?null:motorOptions[Number(control('motor-model').value)];
      const motor=record&&window.KeySuiteMotor.parseMotorModel(record.model);
      const details=String(record?.description||motor?.description||'').match(/\((\d+)V\s*\/\s*(\dPh)\s*\/\s*(\d+)Hz\)/i);
      const supply=details?{voltage:Number(details[1]),phase:details[2],frequency:Number(details[3])}:{};
      if(motorOn&&motor) {
        const priced=window.KeySuiteMotor.findPrice(record.id,{pricingMode:'assembly',associated_pump_brand_id:master()?.id});
        if(engine.quoteBlockReason(priced?.calc))problems.push('Motor source price is unavailable.');
        else items.push({model:motor.model,qty:1,unitPrice:priced.calc.finalPrice,section:'motor',productFamily:'MOTOR',
          description:window.KeySuiteMotor.assemblyMotorLine({...motor,...supply}),
          assemblySection:'motor',motorData:{...motor,supply},pricingSource:{...engine.sourceSnapshot(priced),associated_pump_brand_id:master()?.id}});
      } else if(motorOn)problems.push('Select a Motor model.');
      if(motorOn)selected.push(motor?.model||'Motor');
      if(baseplate){selected.push('Baseplate');problems.push('BGJ baseplate costing is pending.');}
      if(driveOn){
        selected.push(drive);
        if(driveType==='pulley')problems.push('Pulley & Belt sizing and costing rules are pending.');
        else if(!motor)problems.push('Select a matching Motor to determine the motor shaft and coupling rating.');
        else {
          const coupling=window.KeySuiteCoupling.buildAssemblyItem(driveType,{
            pumpModel:model.model,pumpShaft:Number(model.shaft_mm),motorHp:motor.hp,motorPole:motor.pole
          });
          if(!coupling || !(Number(coupling.unitPrice)>0))problems.push(drive+' has no verified suitable priced configuration.');
          else items.push({...coupling,description:'c/w\t'+drive});
        }
      }
      desc=description(model,material,{motorLine:motorOn&&motor?window.KeySuiteMotor.assemblyMotorLine({...motor,...supply}):'',drive,baseplate});
      if(motorOn&&!motor&&!baseplate&&!drive)desc=desc.replace(/\n\(Bare shaft pump only\)$/,'');
      control('description').textContent=desc;
      control('bom').textContent='BOM · '+[model.model,...selected].join(' + ');
      result=problems.length?null:engine.priceAssemblyForQuotation(items,{customer:customer(),category:found?.category});
      control('status').textContent=problems.join(' ')||result?.error||format.format(result?.total||0)+' MYR';
      control('add').disabled=control('quote').disabled=!!problems.length||!!result?.error||!(result?.total>0);
    }
    dialog.onchange=update;
    control('close').onclick=()=>dialog.close();
    control('quote').onclick=()=>{
      if(!result?.total||control('quote').disabled)return;
      const line={...items[0],description:desc,unit:items.length===1?'unit':'set',unitPrice:result.total,
        pricingSource:items.length===1?items[0].pricingSource:result.source};
      if(window.KeySuiteApp.addExternalQuoteItem(line)){dialog.close();window.KeySuiteApp.showPage('quotation');}
    };
    control('add').onclick=async()=>{
      control('add').disabled=true;
      try {
        if(!await window.KeySuiteAssembly.addItem(items[0],{type:'pumpset',section:'pump',replacePumpset:true,components:items.slice(1)}))return;
        dialog.close();
      } catch(error){control('status').textContent=error.message;}
      finally{update();}
    };
    update();
    dialog.showModal();
  }

  function renderProduct() {
    const term=$('bgjSearch').value.toLowerCase().trim(), grid=$('bgjModels');
    const matched=models.filter(model=>model.model.toLowerCase().includes(term));
    grid.innerHTML=matched.map(model=>`<div class="product-model-row"><h3>${escape(model.model)}</h3>
      <div class="product-model-actions g-product-actions bc-actions">${[['cost','keysuite-cost-button','Cost'],['assembly','action-assembly','Assembly'],['quote','action-quote','Quote']].map(([type,cls,label])=>
        `<button class="btn ${cls} product-action-button" data-id="${model.id}" data-bgj-action="${type}">${label}</button>`).join('')}</div></div>`).join('');
    grid.querySelectorAll('button').forEach(button=>{
      button.hidden=button.dataset.bgjAction==='cost'&&!window.KeySuitePermissions?.can?.('view_costing_breakdown');
      button.onclick=()=>productAction(models.find(model=>model.id===button.dataset.id),button.dataset.bgjAction)
        .catch(error=>{$('bgjProductStatus').textContent=error.message;});
    });
  }

  function renderPrices() {
    const currency=$('bgjPriceCurrency').value;
    const body=pricePage.querySelector('tbody');
    const editable=loaded&&window.KEYSUITE_ACCESS?.role==='owner';
    body.innerHTML=models.map(model=>`<tr data-model="${model.id}"><th scope="row">${escape(model.model)}</th>
      ${materials.map(material=>{
        const value=prices.get(key(model.id,material,currency));
        return `<td><div class="bfi-price-pair"><div class="currency-price-input"><span>${currency}</span>
          <input aria-label="${escape(model.model+' '+material+' price')}" inputmode="decimal" value="${format.format(value?.price||0)}" ${editable?'':'disabled'}></div>
          <select aria-label="${escape(model.model+' '+material+' rarity')}" ${editable?'':'disabled'}>${rarities.map(r=>`<option value="${r}" ${r===(value?.rarity||'many')?'selected':''}>${r[0].toUpperCase()+r.slice(1)}</option>`).join('')}</select></div></td>`;
      }).join('')}<td>${editable?'<button class="btn" data-save>Save</button>':''}</td></tr>`).join('');
    const parse=value=>value.trim()===''?NaN:Number(value.replaceAll(',',''));
    const sample=body.querySelector('input');
    if(sample){
      const style=getComputedStyle(sample), canvas=document.createElement('canvas').getContext('2d');
      canvas.font=`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const slots=[format.format(1000000),...[...body.querySelectorAll('input')].map(input=>input.value)];
      const extras=['paddingLeft','paddingRight','borderLeftWidth','borderRightWidth']
        .reduce((sum,property)=>sum+parseFloat(style[property]),0);
      body.style.setProperty('--bgj-price-input-width',Math.ceil(Math.max(...slots.map(value=>canvas.measureText(value).width))+extras+1)+'px');
    }
    for(const input of body.querySelectorAll('input')) {
      const color=()=>{
        input.classList.toggle('ks-positive-price',parse(input.value)>0);
        input.parentElement.classList.toggle('ks-positive-price-wrap',parse(input.value)>0);
      };
      input.oninput=color;
      input.onblur=()=>{const value=parse(input.value);if(Number.isFinite(value)&&value>=0)input.value=format.format(value);color();};
      color();
    }
    for(const button of body.querySelectorAll('[data-save]'))button.onclick=async()=>{
      const row=button.closest('tr'), model=row.dataset.model, status=$('bgjPriceListMessage');
      const entries=[...row.querySelectorAll('.bfi-price-pair')].map((group,i)=>({
        product_id:model,material:materials[i],currency,price:parse(group.querySelector('input').value),rarity:group.querySelector('select').value
      }));
      status.className='auth-message show';
      if(entries.some(r=>!Number.isFinite(r.price)||r.price<0)){status.textContent='Enter valid non-negative prices.';return;}
      button.disabled=true;
      try{
        const {error}=await window.KeySuiteAuth.getClient().from('ks_bgj_prices').upsert(entries,{onConflict:'product_id,material,currency'});
        if(error)throw error;
        for(const r of entries)prices.set(key(r.product_id,r.material,r.currency),r);
        status.textContent='BGJ prices and rarity saved.';
      }catch(error){status.textContent=error.message;}
      finally{button.disabled=false;}
    };
  }

  async function load() {
    const client=window.KeySuiteAuth?.getClient?.(), token=++session;
    if(!client)return;
    const [catalogue,saved]=await Promise.all([client.from('ks_products_bgj').select('*').order('source_row'),
      client.from('ks_bgj_prices').select('*')]);
    if(token!==session)return;
    if(catalogue.error||saved.error)throw catalogue.error||saved.error;
    models=catalogue.data||[];
    prices=new Map((saved.data||[]).map(row=>[key(row.product_id,row.material,row.currency),row]));
    loaded=true;
    renderProduct();
    renderPrices();
  }

  $('bgjMaterial').innerHTML=materials.map(material=>`<option value="${material}">${fullMaterial(material)}</option>`).join('');
  $('bgjSearch').oninput=renderProduct;
  const rates=document.querySelector('#bcpPriceList .pricelist-currency-panel');
  pricePage.querySelector('[data-bgj-rates]').outerHTML=rates.outerHTML.replaceAll('bcp','bgj');
  window.addEventListener('KEYSUITE_AUTH_CONTEXT_READY',()=>load().catch(error=>{
    $('bgjProductStatus').textContent='BGJ catalogue unavailable. '+error.message;
  }));
  window.addEventListener('KEYSUITE_PAGE_CHANGED',event=>{
    if(event.detail?.page==='productBGJ')renderProduct();
    if(event.detail?.page==='bgjPriceList')renderPrices();
  });
  window.KeySuiteBGJ={description,findPrice,renderPrices,load};
})();

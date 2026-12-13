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
  function sellingContext(){
    const api=window.KeySuiteV391, state=api?.state;
    const id=state?.selectedFamily==='BGJ'?state.selectedBrandId:master()?.id;
    const ctx=id&&api.brandContext(id,'BGJ','','BGJ');
    return ctx?.id===String(id)?ctx:null;
  }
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
    const sellingBrand=options.v391_brand_id||sellingContext()?.id;
    if(!sellingBrand)return null;
    const calc = window.KeySuitePricing.calculatePrice(book,material,category,'BGJ',{
      ...options, customer:c, stockProductId:id, stockModel:model.model, stockVariant:material,
      rarityBook, perCurrencyRarity:true, useSelectedBrand:false, v391_brand_id:sellingBrand
    });
    return calc?{family:'BGJ',product:model,material,variant:material,customer:c,category,calc}:null;
  }

  function pumpItem(model,material,found,context) {
    const commercialIdentity = window.KeySuiteCommercialIdentity?.captureSelection({
      family:'BGJ',model:model.model,base_model:model.model,product_id:model.id
    },null,context)?.commercialIdentity;
    return window.KeySuiteCommercialIdentity.stamp({model:model.model,qty:1,unit:'unit',productFamily:'BGJ',commercialIdentity,
      section:'pump',assemblySection:'pump',assemblyLevel:'PUMPSET_COMPONENT',
      description:description(model,material),unitPrice:found?.calc.finalPrice??null,
      pumpData:{family:'BGJ',model:model.model,base_model:model.model,shaft_mm:Number(model.shaft_mm),material},
      pricingSource:{...(found?window.KeySuitePricing.sourceSnapshot(found):{product_family:'BGJ',product_id:model.id,material,variant:material}),
        v391_brand_id:context.id,v41413_price_group_code:'BGJ'}
    });
  }

  async function permitted() {
    if(!window.KeySuiteApp.ensureQuotationPricingContext('price a BGJ pump'))return false;
    const c=customer(), brand=sellingContext();
    const preferences=window.KeySuiteV40001CustomerBrandSettings;
    if (preferences && brand) await preferences.loadPreference(c.id,{force:true});
    if(!brand || !await preferences?.checkPriceAccess(brand.id,'BGJ',c.id)){
      $('bgjProductStatus').textContent='BGJ pricing is unavailable for this customer.';
      return false;
    }
    return brand;
  }

  async function productAction(model, type) {
    const material=$('bgjMaterial').value;
    const context=await permitted();
    if(!context)return;
    const found=findPrice(model.id,material,{v391_brand_id:context.id,pricingMode:type==='assembly'?'assembly':'quotation'});
    const item=pumpItem(model,material,found,context);
    if(type==='cost'){
      window.KeySuiteCostingAudit?.open(item,model.model+' Costing Audit');
      return;
    }
    if(type==='assembly'){openAssembly(model,material,context);return;}
    const problem=window.KeySuitePricing.quoteBlockReason(found?.calc);
    await window.KeySuiteManualPrice.quote(item,problem);
  }

  function openAssembly(model,material,context) {
    const dialog=$('bgjAssemblyDialog');
    const motorOptions=(secure().motorProducts||[]).filter(row=>row.model);
    dialog.innerHTML=`<h2>${escape(model.model)} Assembly</h2>
      <p>${escape(fullMaterial(material))}</p>
      <label><input type="checkbox" checked disabled> Pump</label>
      <label><input type="checkbox" data-motor> Motor</label>
      <label><input type="checkbox" data-engine> Engine</label>
      <label>Engine model<select data-engine-model><option value="">Select Engine</option>
        ${window.KeySuiteEngineCatalogue.models.map(row=>`<option value="${row.id}">${escape(row.model)} · ${row.hp} HP · ${row.rpm} rpm</option>`).join('')}</select></label>
      <label>Motor model<select data-motor-model><option value="">Select Motor</option>
        ${motorOptions.map((m,i)=>`<option value="${i}">${escape(m.model)}</option>`).join('')}</select></label>
      <label><input type="checkbox" data-baseplate> Baseplate</label>
      <label><input type="checkbox" data-drive> Drive</label>
      <label>Drive Type<select data-drive-type>${drives.map(([code,label])=>`<option value="${code}">${escape(label)}</option>`).join('')}</select></label>
      <pre data-description></pre><div data-bom></div><p data-status role="status"></p>
      <div class="actions"><button class="btn secondary" data-close>Close</button>
        <button class="btn action-assembly" data-add>Add to Pumpset</button><button class="btn action-quote" data-quote>Quote</button></div>`;
    const control=name=>dialog.querySelector('[data-'+name+']');
    let items=[],result,desc,missing=[],quoteProblem='';
    function update() {
      const engine=window.KeySuitePricing, found=findPrice(model.id,material,{pricingMode:'assembly',v391_brand_id:context.id});
      const base=pumpItem(model,material,found,context), problems=[], selected=[];
      missing=[];
      items=[base];
      if(engine.quoteBlockReason(found?.calc))problems.push('Pump source price is unavailable.');
      const motorOn=control('motor').checked,engineOn=control('engine').checked,
        driveOn=control('drive').checked, baseplate=control('baseplate').checked;
      const driveType=control('drive-type').value, drive=driveOn?drives.find(([code])=>code===driveType)[1]:'';
      const couplingOn=driveOn&&driveType!=='pulley';
      control('drive-type').disabled=!driveOn;
      control('motor-model').disabled=!motorOn&&!couplingOn;
      control('engine-model').disabled=!engineOn;
      const record=control('motor-model').value===''?null:motorOptions[Number(control('motor-model').value)];
      const motor=record&&window.KeySuiteMotor.parseMotorModel(record.model);
      const details=String(record?.description||motor?.description||'').match(/\((\d+)V\s*\/\s*(\dPh)\s*\/\s*(\d+)Hz\)/i);
      const supply=details?{voltage:Number(details[1]),phase:details[2],frequency:Number(details[3])}:{};
      const driver=engineOn?window.KeySuiteEngine.makeItem(control('engine-model').value,{associated_pump_brand_id:context.id}):null;
      if(engineOn){
        if(driver){items.push(driver);selected.push(driver.model);}
        if(!driver)problems.push('Select an Engine model.');
        else{
          if(driver.unitPrice==null)problems.push('Engine source price is unavailable.');
          if(!driver.engineData.shaftMm)problems.push('Verified Engine shaft diameter is unavailable for Flexible Coupling.');
          problems.push('Verified BGJ Engine baseplate dimensions and frame rules are unavailable.');
        }
      }
      if(motorOn&&motor) {
        const priced=window.KeySuiteMotor.findPrice(record.id,{pricingMode:'assembly',associated_pump_brand_id:context.id});
        const problem=engine.quoteBlockReason(priced?.calc);
        if(problem)problems.push('Motor source price is unavailable.');
        items.push({model:motor.model,qty:1,unitPrice:problem?null:priced.calc.finalPrice,section:'motor',productFamily:'MOTOR',brandId:context.id,
          description:window.KeySuiteMotor.assemblyMotorLine({...motor,...supply}),
          assemblySection:'motor',motorData:{...motor,supply},
          pricingSource:{...(priced?engine.sourceSnapshot(priced):{product_family:'MOTOR',product_id:record.id}),associated_pump_brand_id:context.id}});
      } else if(motorOn)problems.push('Select a Motor model.');
      if(motorOn)selected.push(motor?.model||'Motor');
      if(baseplate){selected.push('Baseplate');problems.push('BGJ baseplate costing is pending.');missing.push({model:'Baseplate',section:'baseplate',productFamily:'BASEPLATE'});}
      if(driveOn){
        selected.push(drive);
        if(driveType==='pulley'){problems.push('Pulley & Belt sizing and costing rules are pending.');missing.push({model:drive,section:'drive',technicalOnly:true});}
        else if(!motor)problems.push('Select a matching Motor to determine the motor shaft and coupling rating.');
        else {
          const coupling=window.KeySuiteCoupling.buildAssemblyItem(driveType,{
            pumpModel:model.model,pumpShaft:Number(model.shaft_mm),motorHp:motor.hp,motorPole:motor.pole
          });
          if(!coupling || !(Number(coupling.unitPrice)>0)){problems.push(drive+' has no verified suitable priced configuration.');missing.push({model:drive,section:'coupling',productFamily:'COUPLING',couplingData:coupling?.couplingData});}
          else items.push({...coupling,description:'c/w\t'+drive});
        }
      }
      desc=window.KeySuiteCommercialIdentity.description(description(model,material,{motorLine:driver?.description||(motorOn&&motor?window.KeySuiteMotor.assemblyMotorLine({...motor,...supply}):''),drive,baseplate}),base.commercialIdentity);
      if(motorOn&&!motor&&!baseplate&&!drive)desc=desc.replace(/\n\(Bare shaft pump only\)$/,'');
      control('description').textContent=desc;
      control('bom').textContent='BOM · '+[model.model,...selected].join(' + ');
      result=problems.length?null:engine.priceAssemblyForQuotation(items,{customer:customer(),category:found?.category});
      quoteProblem=problems.join(' ')||result?.error||(!(result?.total>0)?engine.quoteBlockReason(null):'');
      control('status').textContent=quoteProblem||format.format(result.total)+' MYR';
      control('add').disabled=engineOn?!driver:!!quoteProblem;
      control('quote').disabled=engineOn||(motorOn||couplingOn)&&!motor;
    }
    dialog.onchange=event=>{
      if(event.target===control('engine')&&control('engine').checked)control('motor').checked=false;
      if(event.target===control('motor')&&control('motor').checked)control('engine').checked=false;
      update();
    };
    control('close').onclick=()=>dialog.close();
    control('quote').onclick=async()=>{
      if(control('quote').disabled)return;
      const parts=[...items,...missing], grouped=parts.length>1;
      const line={...items[0],description:desc,unit:grouped?'set':'unit',unitPrice:result?.total,
        pricingSource:grouped?{...result?.source,product_family:'ASSEMBLY',assembly_items:parts,
          bom_cost_status:quoteProblem?'incomplete':'priced',bgj_drive:control('drive').checked?control('drive-type').value:null}:items[0].pricingSource};
      dialog.close();
      const added=await window.KeySuiteManualPrice.quote(line,quoteProblem);
      if(!added&&product.classList.contains('active')&&!dialog.open)dialog.showModal();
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
    const context=sellingContext();
    grid.innerHTML=matched.map(model=>`<div class="product-model-row"><h3>${escape(context?window.KeySuiteCommercialIdentity.resolve(window.KeySuiteV391.commercialModelContext(context,model.model),model.model).model:model.model)}</h3>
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
        return `<td data-config-code="${material}"><div class="bfi-price-pair"><div class="currency-price-input"><span>${currency}</span>
          <input aria-label="${escape(model.model+' '+material+' price')}" inputmode="decimal" value="${value?.price==null ? '' : format.format(value.price)}" ${editable?'':'disabled'}></div>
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
      const entries=[...row.querySelectorAll('.bfi-price-pair')].map(group=>({
        product_id:model,material:group.closest('td').dataset.configCode,currency,price:group.querySelector('input').value.trim()===''?null:parse(group.querySelector('input').value),rarity:group.querySelector('select').value
      }));
      status.className='auth-message show';
      if(entries.some(r=>r.price!==null&&(!Number.isFinite(r.price)||r.price<0))){status.textContent='Enter valid non-negative prices.';return;}
      const priced=entries.filter(r=>r.price!==null);
      if(!priced.length){status.textContent='Enter a source price to save this row.';return;}
      button.disabled=true;
      try{
        const {error}=await window.KeySuiteAuth.getClient().from('ks_bgj_prices').upsert(priced,{onConflict:'product_id,material,currency'});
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

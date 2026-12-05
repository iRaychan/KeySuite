(() => {
  'use strict';
  const data=window.KeySuiteHscData, geometry=window.KeySuiteHscGeometry;
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=new Intl.NumberFormat('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
  const defaultMaterial='CI / SS / SS / MS';
  const customer=()=>window.KeySuiteApp.getPricingCustomer();
  const db=()=>window.KeySuiteAuth.getClient();
  const canMaintain=()=>window.KeySuitePermissions?.level?.('manage_price_list')==='full';
  const currencies=['USD','RMB','MYR'];
  const key=(id,material,currency)=>[id,material,currency].join('|');
  let overrides=new Map(), priceListReady=false,loadId=0;
  function source(product,material,currency){
    return overrides.get(key(product.id,material,currency))||{
      rarity:product.rarity,price:currency==='USD'?product.usd[material]:null
    };
  }
  function brand(payload={}){
    const api=window.KeySuiteV40001;
    const id=payload.keysuite_brand_id||api?.defaultPricingBrand?.('HSC')||window.KeySuiteEngine.catalogueBrandId();
    return api?.brandContext?.(id,'HSC','','HSC')||{id,name:'B.G.Reich'};
  }
  function findPrice(id,material,options={}){
    const product=geometry.pumpFor(id),c=options.customer||customer();
    const category=options.category||window.KEYSUITE_SECURE_DATA?.categories?.find(row=>String(row.id)===String(c?.pricingCategoryId));
    if(!product||!data.materials.includes(material)||!c||!category||!priceListReady)return null;
    const book={},rarity={};
    for(const currency of currencies){
      const row=source(product,material,currency);
      book[currency]={[material]:row.price};
      rarity[currency]={[material]:row.rarity};
    }
    const calc=window.KeySuitePricing.calculatePrice(book,material,category,'HSC',{
      ...options,customer:c,stockProductId:product.id,stockVariant:material,
      v391_brand_id:options.v391_brand_id||brand().id,rarityBook:rarity,perCurrencyRarity:true
    });
    return calc?{product,customer:c,category,material,variant:material,calc,family:'HSC'}:null;
  }
  const dn=value=>String(value||'').split(' ')[0];
  function description(product,material,bare,identity){
    const d=product.dimensions,packing=material.endsWith('GP');
    return [`${identity?.brand&&identity.brand!=='-'?identity.brand+' ':''}Horizontal Split Case Pump Model: ${identity?.model||product.model}`,
      `Suction & Discharge: ${dn(d.suction)} x ${dn(d.discharge)}`,
      `Pump Material: ${material.slice(0,-3)} ${packing?'Gland Packing':'Mechanical Seal'}`,
      bare?'(Bare shaft pump only)':''].filter(Boolean).join('\n');
  }
  function makePump(payload,pricingMode){
    const product=geometry.pumpFor(payload.hsc_product_id||payload.model);
    if(!product)return null;
    const context=brand(payload);
    const commercialIdentity=window.KeySuiteCommercialIdentity.resolve(context,product.model);
    const material=data.materials.includes(payload.keysuite_material)?payload.keysuite_material:defaultMaterial;
    const bare=payload.keysuite_bare_shaft!==false&&payload.driver_type!=='engine';
    const found=findPrice(product.id,material,{v391_brand_id:context.id,pricingMode});
    const cap=Number(payload.required_flow_m3h)>0&&Number(payload.required_head_m)>0?esSelectionCapacity(payload):null;
    const pumpData={...payload,commercialIdentity,model:product.model,product:'HSC',base_model:product.model,
      shaft_mm:product.dimensions.shaft_mm};
    const note=description(product,material,bare,commercialIdentity);
    const item={commercialIdentity,model:commercialIdentity.model||product.model,description:note,
      qty:1,unit:bare?'unit':'set',productFamily:'HSC',assemblyLevel:'PUMPSET_COMPONENT',assemblySection:'pump',
      section:'pump',brandId:context.id,brand:commercialIdentity.brand,pumpData,...(cap||{}),
      unitPrice:found?.calc.finalPrice,pricingSource:{
        ...(found?window.KeySuitePricing.sourceSnapshot(found):{product_family:'HSC',product_id:product.id,material,variant:material}),
        ...window.KeySuitePricing.assemblySellingBrand(context,'HSC')
      }};
    return {item,found,cap,bare,context};
  }
  async function route(payload,target){
    if(!window.KeySuiteApp.ensureQuotationPricingContext('price an HSC pump'))return;
    const result=makePump(payload,payload.keysuite_bare_shaft&&target==='quotation'?'quotation':'assembly');
    if(!result)return;
    const {item,found,cap,bare,context}=result;
    if(!await window.KeySuiteV40001CustomerBrandSettings.checkPriceAccess(context.id,'HSC',customer()?.id))
      return alert('Your Brand / Series assignment and the selected customer’s Price Preference must both allow HSC.');
    const issue=window.KeySuitePricing.quoteBlockReason(found?.calc);
    const audit=driver=>window.KeySuiteCostingAudit.open(driver?window.KeySuiteAssembly.previewEngineSet(item,driver):item,item.model+' Costing Audit');
    if(target==='cost'&&bare)return audit();
    if(issue){
      if(bare&&target==='quotation')return window.KeySuiteManualPrice.offer(item,issue);
      return alert(issue);
    }
    if(payload.driver_type==='engine'){
      if(target==='cost')return audit(window.KeySuiteEngine.makeItem(payload.engine_id,{batteryVoltage:payload.battery_voltage,associated_pump_brand_id:context.id}));
      return window.KeySuiteEngine.routeSet(item,payload,target,cap);
    }
    let motor=null;
    if(!bare){
      const supply={voltage:payload.motor_voltage,phase:payload.motor_phase,frequency:payload.frequency_hz};
      const motorData={hp:payload.motor_hp,pole:payload.pole,efficiencyClass:payload.motor_efficiency_class,supply};
      const configured=window.KeySuiteMotor.configureAssemblyItem({qty:1,section:'motor',assemblySection:'motor',
        assemblyLevel:'PUMPSET_COMPONENT',motorData}, {...motorData,...supply,associated_pump_brand_id:context.id});
      if(!configured?.item)return alert(configured?.error||'Motor price unavailable.');
      motor=configured.item;
    }
    if(target==='cost')return audit(motor);
    if(target==='assembly')return window.KeySuiteAssembly.addItem(item,{type:'pumpset',section:'pump',
      replacePumpset:true,components:motor?[motor]:[],couplingMode:'flexible'});
    if(motor)return window.KeySuiteAssembly.quotePumpsetSelection([item,motor],{model:item.model,
      capacity:cap,pumpData:item.pumpData,couplingMode:'flexible',qty:1});
    return window.KeySuiteManualPrice.quote(item,'');
  }
  function openCurve(product){
    const frame=$('selectorHscFrame');
    const send=()=>frame.contentWindow.postMessage({type:'KEYSUITE_PRODUCT_MODEL',model:product.model,
      options:{pole:data.pumps.find(p=>geometry.modelKey(p.model)===geometry.modelKey(product.model))?.pole,
      material:$('hscMaterial').value.slice(0,-5),sealType:$('hscMaterial').value.endsWith('GP')?'Gland Packing':'Mechanical Seal'}},location.origin);
    const ready=typeof frame.contentWindow?.__KEYSUITE_CURRENT_SELECTION==='function';
    if(!ready)frame.addEventListener('load',send,{once:true});
    window.KeySuiteApp.showPage('selectorHsc');
    if($('selectorHsc').classList.contains('active')&&frame.getAttribute('src')==='about:blank'){
      frame.src=frame.dataset.src;
    }else if(ready)send();
  }
  function renderProducts(){
    const filter=$('hscSearch').value.trim().toUpperCase(),material=$('hscMaterial').value;
    const host=$('hscProducts');
    host.innerHTML=data.products.filter(p=>p.model.includes(filter)).map(p=>{
      const curve=data.pumps.some(row=>row.model===geometry.modelKey(p.model));
      return `<div class="product-model-row"><strong>${esc(p.model)}</strong>
        <span>${esc(dn(p.dimensions.suction)+' x '+dn(p.dimensions.discharge))}</span>
        <div class="actions">${(curve?['Curve']:[]).concat(['Cost','Assembly','Quote']).map(action=>
          `<button type="button" class="btn secondary" data-action="${action}" data-id="${esc(p.id)}">${action}</button>`).join('')}</div></div>`;
    }).join('');
    host.onclick=event=>{
      const button=event.target.closest('[data-action]');
      if(!button)return;
      const product=geometry.pumpFor(button.dataset.id),action=button.dataset.action.toLowerCase();
      if(action==='curve')return openCurve(product);
      void route({hsc_product_id:product.id,keysuite_material:material,keysuite_bare_shaft:true},action==='quote'?'quotation':action);
    };
  }
  function renderPrices(){
    const currency=$('hscCurrency').value,material=$('hscPriceMaterial').value,body=$('hscPriceRows');
    const query=$('hscPriceSearch').value.trim().toUpperCase(),perm=canMaintain()&&priceListReady,stock=currency==='STOCK';
    body.innerHTML=data.products.filter(p=>p.model.includes(query)).map(p=>{
      const row=source(p,material,currency),stockRow=stock&&window.KeySuiteStockCost?.lookup('HSC',material,
        {stockProductId:p.id,stockVariant:material},brand().id);
      return `<tr data-id="${esc(p.id)}"><td>${esc(p.model)}</td><td>${stock?(stockRow?'MYR '+money.format(stockRow.cost):'Unavailable'):
        `<div class="currency-price-input"><span>${currency}</span><input inputmode="decimal" aria-label="${esc(p.model)} price" value="${row.price==null?'':money.format(row.price)}" ${perm?'':'disabled'} style="text-align:right;background:${row.price>0?'#C1F0C8':''}"></div>`}</td>
        <td><select aria-label="Rarity" ${perm&&!stock?'':'disabled'}>${['many','common','rare','fixed'].map(value=>`<option ${row.rarity===value?'selected':''}>${value}</option>`).join('')}</select></td>
        <td>${stock?'':`<button class="btn" type="button" ${perm?'':'disabled'}>Save</button>`}</td></tr>`;
    }).join('');
    body.onclick=async event=>{
      const button=event.target.closest('button');
      if(!button||button.disabled||!canMaintain())return;
      const tr=button.closest('tr'),raw=tr.querySelector('input').value.replaceAll(',','').trim();
      const price=raw===''?null:Number(raw);
      if(price!==null&&(!Number.isFinite(price)||price<0))return alert('Enter a non-negative source price.');
      const row={product_id:tr.dataset.id,material,currency,price,rarity:tr.querySelector('select').value};
      button.disabled=true;button.textContent='Saving…';
      try{
        const {error}=await db().from('ks_hsc_price_overrides').upsert(row,{onConflict:'product_id,material,currency'});
        if(error)throw error;
        overrides.set(key(row.product_id,material,currency),row);
        $('hscPriceStatus').textContent='HSC price and rarity saved.';
        renderPrices();
      }catch(error){$('hscPriceStatus').textContent=error.message;button.disabled=false;button.textContent='Save';}
    };
  }
  async function load(){
    const generation=++loadId,client=db();
    priceListReady=false;overrides.clear();
    if(!client)return;
    const [price,settings]=await Promise.all([
      client.from('ks_hsc_price_overrides').select('product_id,material,currency,price,rarity'),
      client.from('ks_hsc_baseplate_costing').select('costing').eq('id','default').maybeSingle()
    ]);
    if(generation!==loadId)return;
    if(!price.error){
      overrides=new Map(price.data.map(row=>[key(row.product_id,row.material,row.currency),row]));
      priceListReady=true;
    }
    $('hscPriceStatus').textContent=price.error?.message||'';
    if(!settings.error)window.KeySuiteBaseplate.setHscCosting(settings.data?.costing);
    renderPrices();
  }
  for(const id of ['hscMaterial','hscPriceMaterial']){
    $(id).innerHTML=data.materials.map(m=>`<option>${esc(m)}</option>`).join('');
    $(id).value=defaultMaterial;
  }
  $('hscSearch').oninput=$('hscMaterial').onchange=renderProducts;
  $('hscPriceSearch').oninput=$('hscPriceMaterial').onchange=$('hscCurrency').onchange=renderPrices;
  window.addEventListener('KEYSUITE_AUTH_CONTEXT_READY',()=>void load().catch(error=>{$('hscPriceStatus').textContent=error.message;}));
  window.addEventListener('KEYSUITE_PAGE_CHANGED',event=>{
    if(event.detail?.page==='productHSC')renderProducts();
    if(event.detail?.page==='hscPriceList')renderPrices();
    if(event.detail?.page==='selectorHsc'&&$('selectorHscFrame').getAttribute('src')==='about:blank')
      $('selectorHscFrame').src=$('selectorHscFrame').dataset.src;
  });
  window.addEventListener('message',event=>{
    const frame=$('selectorHscFrame');
    if(event.origin!==location.origin||event.source!==frame.contentWindow)return;
    if(event.data?.type==='KEYSUITE_ADD_SELECTION')void route(event.data.payload,event.data.route||'quotation');
    if(event.data?.type==='KEYSUITE_SELECTOR_HEIGHT')frame.style.height=Math.ceil(Number(event.data.height)||1800)+'px';
  });
  window.KeySuiteHSC={findPrice,makePump,route,description,load};
})();

(() => {
  'use strict';
  let pendingDialog=false;
  const scope=()=>window.KeySuiteV40001CustomerBrandSettings;
  const isMissingCost=reason=>/^Cannot quote: No enabled costing source is available\b/i.test(reason);
  function identity(item){
    const s=item.pricingSource||item.pricing_source||item.source||{},pump=item.pumpData||{};
    const actual=String(s.product_family||item.productFamily||'').toUpperCase();
    const component=['BASEPLATE','COUPLING','KEYPLC','MANIFOLD','GWS','ENGINE','MOTOR'].includes(actual);
    const family=component?actual:String(s.v391_product_family||actual||pump.family||'').toUpperCase();
    let group=family==='HSC'?'HSC':s.v41413_price_group_code||s.v41413_product_group_code||pump.keysuite_price_group_code||pump.keysuite_product_group_code||family;
    if(group==='CHC')group=String(s.generation_code||pump.generation_code||pump.keysuite_generation_code).toUpperCase()==='G1'?'CHC_G1':'CHC_G2';
    if(group==='TANK')group='GWS';
    if(component)group=actual;
    const active=window.KeySuiteV391?.state;
    let brand=item.commercialIdentity?.brandId||item.brandId||s.v391_brand_id||pump.keysuite_brand_id||(group==='MOTOR'?window.KeySuiteV391?.defaultPricingBrand?.('MOTOR'):'')||
      (family===String(active?.selectedFamily||'').toUpperCase()?active.selectedBrandId:'');
    if(group==='MOTOR'&&s.associated_pump_brand_id!=null)brand=s.associated_pump_brand_id;
    if(['BASEPLATE','COUPLING','KEYPLC','MANIFOLD'].includes(group))brand='KEYLARGO';
    if(group==='GWS')brand='GWS';
    if(String(s.product_family||item.productFamily||family).toUpperCase()==='ENGINE'){
      group='ENGINE';
      // The BOM slot and associated pump brand are not the Engine's price-access identity.
      brand=s.v391_brand_id||item.commercialIdentity?.brandId||window.KeySuiteEngine?.catalogueBrandId?.();
    }
    if(actual==='SO'){
      group='ISO';
      brand=brand||window.KeySuiteV391?.defaultPricingBrand?.('ISO');
    }
    return {brand,group};
  }
  async function authorized(item,customerId){
    const api=scope();
    if(!api?.checkPriceAccess)return false;
    const parts=item.pricingSource?.assembly_items||item.pumpsetData?.bom;
    if(parts?.length){
      const leaves=window.KeySuitePricing?.flattenAssemblyItems?.(parts,1,[],true)||parts;
      const verdicts=await Promise.all(leaves.filter(part=>Number(part.qty??1)>0).map(part=>authorized(part,customerId)));
      return verdicts.every(Boolean);
    }
    const {brand,group}=identity(window.KeySuiteCommercialIdentity?.stamp(item)||item);
    if(group==='MANUAL'||item.technicalOnly===true)return true;
    const allowed=await api.checkPriceAccess(brand,group,customerId);
    if(!allowed)throw new Error(`Pricing access denied for ${item.model||item.bomDescription||group} (${group}). Check staff Brand / Series assignment and customer Price Preference.`);
    return true;
  }
  async function check(item,customerId){
    try{
      if(await authorized(item,customerId))return true;
      alert('Your Brand / Series assignment and the selected customer’s Price Preference must both allow this item.');
    }catch(error){alert(error.message||'Pricing authorization could not be verified.');}
    return false;
  }
  async function checkHscComponents(items,customerId){
    const leaves=window.KeySuitePricing?.flattenAssemblyItems?.(items,1,[],true)||items;
    for(const item of leaves){
      if(Number(item.qty??1)>0&&identity(item).group==='HSC'&&!await check(item,customerId))return false;
    }
    return true;
  }
  function checkComponents(items,customerId){
    return check({pricingSource:{assembly_items:items}},customerId);
  }
  async function offer(item, reason='Automatic pricing is unavailable.', options={}) {
    const app=window.KeySuiteApp;
    if(pendingDialog||!app?.canEditQuotation?.(true))return null;
    if(/Category Margin is 0%|Brand Margin must be a valid/i.test(reason)){alert(reason);return null;}
    // A price edit is not a description edit. Capture generated identity before
    // opening the asynchronous dialog, while the originating selection is known.
    item=structuredClone(window.KeySuiteCommercialIdentity?.stamp(item)||item);
    const originalCustomer=app.getPricingCustomerId?.(),customerId=options.customerId||originalCustomer;
    if(!customerId||(!options.customerId&&!app.ensureQuotationPricingContext('enter a manual selling price')))return null;
    pendingDialog=true;
    if(!await check(item,customerId)||app.getPricingCustomerId?.()!==originalCustomer||
      !app.canEditQuotation?.()){pendingDialog=false;return null;}
    const dialog=document.createElement('dialog');
    dialog.style.cssText='max-width:620px;width:90%;border:0;border-radius:16px;padding:24px';
    dialog.innerHTML='<form><h2>Enter selling price</h2><p class="reason"></p><pre style="white-space:pre-wrap;max-height:260px;overflow:auto"></pre><label>Unit selling price (MYR)<input name="price" type="number" min="0.01" step="0.01" required placeholder="Enter price" style="display:block;width:100%;margin:12px 0"></label><p>This price will remain unchanged when categories or price lists refresh.</p><button class="btn" type="submit">Add to quotation</button> <button class="btn secondary" type="button">Cancel</button></form>';
    dialog.querySelector('.reason').textContent=reason;
    if(options.addToAssembly)dialog.querySelector('[type=submit]').textContent='Add to Assembly';
    dialog.querySelector('pre').textContent=[item.model,item.description].filter(Boolean).join('\n');
    document.body.appendChild(dialog);
    return new Promise(resolve=>{
      let result=null;
      dialog.addEventListener('close',()=>{pendingDialog=false;dialog.remove();resolve(result)},{once:true});
      dialog.querySelector('button[type=button]').onclick=()=>dialog.close();
      dialog.querySelector('form').onsubmit=async event=>{
        event.preventDefault();
        const price=Number(dialog.querySelector('input').value);
        if(!Number.isFinite(price)||price<=0||!dialog.open)return;
        const submit=dialog.querySelector('[type=submit]');
        if(submit.disabled)return;
        submit.disabled=true;
        if(app.getPricingCustomerId?.()!==originalCustomer||!app.canEditQuotation(true)||!await check(item,customerId)){
          if(dialog.open)dialog.close();return;
        }
        if(!dialog.open)return;
        if(options.customerId&&customerId!==originalCustomer&&await app.selectCustomerForQuotation(customerId)===false){
          if(dialog.open)dialog.close();return;
        }
        if(!dialog.open)return;
        const priced={...item,unitPrice:price,pricingSource:{...(item.pricingSource||{}),
          product_family:item.pricingSource?.product_family||item.productFamily||'MANUAL',
          manual_override:true,manual_price_reason:reason,calculated_price:price}};
        result=options.addToAssembly?await options.addToAssembly(priced):app.addExternalQuoteItem(priced);
        if(result&&!options.addToAssembly)app.showPage('quotation');
        dialog.close();
      };
      dialog.showModal();dialog.querySelector('input').focus();
    });
  }
  document.addEventListener('focusin',event=>{
    const row=event.target.closest?.('.quote-item');if(!row||row.querySelector('.manual-reprice'))return;
    let source={};try{source=JSON.parse(row.dataset.pricingSource||'{}')}catch(_){}
    if(!source.manual_override)return;
    const button=document.createElement('button');button.type='button';button.className='btn secondary manual-reprice';button.textContent='Reprice automatically';
    button.onclick=async()=>{
      if(!window.KeySuiteApp.canEditQuotation(true))return;
      let source={};try{source=JSON.parse(row.dataset.pricingSource||'{}')}catch(_){}
      let item={};try{item=JSON.parse(row.dataset.quoteItemPayload||'{}')}catch(_){}
      if(!await check({...item,pricingSource:source},window.KeySuiteApp.getPricingCustomerId?.()))return;
      const found=window.KeySuitePricing.repriceSource({...source,manual_override:false});
      if(!found||window.KeySuitePricing.quoteBlockReason(found.calc)){alert('Automatic pricing is still unavailable. Your manual price is unchanged.');return;}
      row.querySelector('.item-price').value=found.calc.finalPrice.toFixed(2);row.dataset.pricingSource=JSON.stringify(window.KeySuitePricing.sourceSnapshot(found));delete row.dataset.pricingValidationError;row.querySelector('.item-price').dispatchEvent(new Event('input',{bubbles:true}));button.remove();
    };row.appendChild(button);
  });
  async function quote(item,reason='',options={}){
    if(pendingDialog)return null;
    if(reason)return offer(item,reason,options);
    const app=window.KeySuiteApp;
    if(!app?.canEditQuotation?.(true))return null;
    if(!options.customerId&&!app.ensureQuotationPricingContext('price the selected item'))return null;
    const originalCustomer=app.getPricingCustomerId?.(),customerId=options.customerId||originalCustomer;
    if(!customerId||!await check(item,customerId)||app.getPricingCustomerId?.()!==originalCustomer)return null;
    if(options.customerId&&customerId!==originalCustomer&&await app.selectCustomerForQuotation(customerId)===false)return null;
    if(!app.canEditQuotation?.()||app.getPricingCustomerId?.()!==customerId)return null;
    const row=app.addExternalQuoteItem(item);
    if(row)app.showPage('quotation');
    return row;
  }
  window.KeySuiteManualPrice={offer,quote,check,checkComponents,checkHscComponents,isMissingCost};
})();

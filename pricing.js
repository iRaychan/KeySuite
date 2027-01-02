(() => {
  'use strict';

  let secureData={
    companies:[],users:[],categories:[],products:[],kvProducts:[],kvAddonPricing:{series_code:'KV1',material_sicsic:0,material_tctc:0,oring_epdm:0,oring_nbr:0},bfiProducts:[],esProducts:[],gwsProducts:[],keyplcProducts:[],manifoldProducts:[],motorProducts:[],couplingProducts:[],
    productMultipliers:{CHC:{USD:5.8,RMB:.65,MYR:1},CHC_G1:{USD:5.8,RMB:.65,MYR:1},CHC_G2:{USD:5.8,RMB:.65,MYR:1},CR:{USD:5.8,RMB:.65,MYR:1},KV:{USD:5.8,RMB:.65,MYR:1},BFI:{USD:1,RMB:1,MYR:1},BGF:{USD:5.8,RMB:.65,MYR:1},BSV:{USD:5.8,RMB:.65,MYR:1},BSW:{USD:5.8,RMB:.65,MYR:1},ES:{USD:5.8,RMB:.65,MYR:1},ISO:{USD:5.8,RMB:.65,MYR:1},GWS:{USD:5.8,RMB:.65,MYR:1},KEYPLC:{USD:5.8,RMB:.65,MYR:1},MANIFOLD:{USD:5.8,RMB:.65,MYR:1},MOTOR:{USD:5.8,RMB:.65,MYR:1},COUPLING:{USD:5.8,RMB:.65,MYR:1},BASEPLATE:{USD:1,RMB:1,MYR:1}},chcSealAddons:[],crSealAddons:[],
    fuel_price:2,fuel_base_price:2,fuel_efficiency:6.3,return_journey:true,customerPricing:null,customerPricingRows:[]
  };
  let access=null;
  let companyId='';
  let categoryId='';
  let visibleRows=[];
  let bound=false;
  let selectedPricingFamily='CHC_G2';
  let pricingFormulaVisible=false;
  let selectedFactorMode='quotation';

  const byId=id=>document.getElementById(id);
  const e=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const n=(value,d=2)=>Number(value||0).toLocaleString('en-MY',{minimumFractionDigits:d,maximumFractionDigits:d});
  const cash=value=>`RM ${n(value,2)}`;
  const percent=value=>`${n(Number(value||0)*100,1)}%`;
  const role=()=>String(access?.role||window.KEYSUITE_ACCESS?.role||'viewer').toLowerCase();
  const permissionLevel=key=>window.KeySuitePermissions?.level?.(key,role())||(role()==='owner'?'full':'none');
  const canViewPricing=()=>permissionLevel('company_pricing')!=='none';
  const canEditPricing=()=>permissionLevel('company_pricing')==='full';
  const canChangeFuel=()=>permissionLevel('change_fuel_price')==='full';
  const roundUp10=value=>Math.ceil((Number(value||0)-1e-9)/10)*10;
  const usesBarePackageFormula=family=>['CHC_G1','CHC_G2','CR','KV','CHCA','MOVITEK'].includes(family);
  const normalizeRarity=value=>['common','many','rare','fixed'].includes(String(value||'').toLowerCase())?String(value).toLowerCase():'common';
  const rarityLabel=value=>({common:'Common',many:'Many',rare:'Rare',fixed:'Fixed'})[normalizeRarity(value)];
  const normMaterial=value=>String(value||'').toUpperCase().replace(/[^A-Z0-9]+/g,'');

  function customersList(){return window.KeySuiteApp?.getCustomers?.()||[]}
  function company(){return customersList().find(x=>x.id===companyId)||null}
  function category(){return secureData.categories.find(x=>x.id===categoryId)||null}
  function quotationCustomer(){return window.KeySuiteApp?.getPricingCustomer?.()||window.KeySuiteApp?.getSelectedCustomer?.()||null}
  function selectedCustomer(){return quotationCustomer()||company()}
  function categoryForCustomer(customer){return secureData.categories.find(x=>x.id===customer?.pricingCategoryId)||null}
  function assignedCategoryName(customer){
    if(!customer)return null;
    if(!customer.pricingCategoryId)return 'Not Assigned';
    return categoryForCustomer(customer)?.name??null;
  }
  function pricingCategory(options={},customer=selectedCustomer()){
    const supplied=options?.category;
    // Product catalogue rows historically used `category` for labels such as
    // "CHC C6". Only accept a real pricing-category object here; otherwise
    // resolve the customer's assigned category. This prevents a product label
    // from shadowing the pricing rules and stopping a valid calculation.
    return supplied&&typeof supplied==='object'&&supplied.id&&supplied.productRules
      ?supplied
      :categoryForCustomer(customer);
  }
  function context(options={}){
    const customer=options.customer||selectedCustomer();
    const efficiency=Number(options.fuelEfficiency??secureData.fuel_efficiency??6.3);
    const returnJourney=options.returnJourney??secureData.return_journey??true;
    return {customer,distanceKm:Math.max(0,Number(options.distanceKm??customer?.distanceKm??0)),fuelPrice:Math.max(0,Number(options.fuelPrice??secureData.fuel_price??2)),fuelBasePrice:Math.max(0,Number(options.fuelBasePrice??secureData.fuel_base_price??2)),fuelEfficiency:Number.isFinite(efficiency)&&efficiency>0?efficiency:6.3,returnJourney:returnJourney!==false};
  }

  function customerFuelCharge(priceContext,journeyMultiplier){
    const override=priceContext.customer?.staffFuelChargeRm;
    if(override!=null&&Number.isFinite(Number(override))&&Number(override)>=0)return Number(override);
    return (priceContext.distanceKm*journeyMultiplier/priceContext.fuelEfficiency)*Math.max(priceContext.fuelPrice-priceContext.fuelBasePrice,0);
  }

  const familyLabel=family=>family==='CHC_G1'?'CHC G1':family==='CHC_G2'?'CHC G2':String(family||'');
  function productGroupRegistry(){
    return (window.KeySuiteProductFamilies?.list?.()||[]).map(({code,label})=>({code,label})).sort((a,b)=>a.label.localeCompare(b.label,undefined,{numeric:true,sensitivity:'base'}));
  }
  function syncPricingFamilyTabs(){
    const host=byId('pricingFamilyTabs');if(!host)return;
    const groups=productGroupRegistry();
    host.innerHTML=groups.map(group=>`<button type="button" class="pricing-family-tab ${group.code===selectedPricingFamily?'active':''}" data-pricing-family="${e(group.code)}" role="tab">${e(group.label)}</button>`).join('');
  }
  const normalizedFamily=family=>window.KeySuiteProductFamilies?.get?.(family)?.code||'CHC_G2';
  function multipliers(family='CHC_G2'){
    const raw=normalizedFamily(family),code=raw==='CHC'?'CHC_G2':raw;
    const book=secureData.productMultipliers||{};
    if(code==='BSI'&&window.KeySuiteBSI)return window.KeySuiteBSI.rates();
    if(code==='BHI'&&window.KeySuiteBHI)return window.KeySuiteBHI.rates();
    if(code==='BRH'&&window.KeySuiteBRH)return window.KeySuiteBRH.rates();
    if(window.KeySuitePumpCatalogue.isFamily(code))return window.KeySuiteHorizontalPumps?.[code]?.rates()||{MYR:1};
    if(code==='BDX')return window.KeySuiteBDX?.rates()||{MYR:1};
    if(code==='BFI-A')return window.KeySuiteBFIA?.rates()||{MYR:1};
    if(window.KeySuiteDP?.isFamily(code))return window.KeySuiteDP.rates();
    const rates=book[code]||(code==='CHC_G2'?book.CHC:null)||{};
    return {USD:Number(rates.USD??(code==='HSC'?window.KeySuiteHscData?.usdMultiplier:null)??secureData.usd_multiplier??5.8),RMB:Number(rates.RMB??secureData.rmb_multiplier??.65),MYR:1};
  }

  const normalizePricingMode=value=>String(value||'quotation').toLowerCase()==='assembly'?'assembly':'quotation';
  function normalizeRule(raw={},family='CHC',cat=null){
    const fallback={margin:.38,normal:0,rare:0,transport:30,useCommission:true,useSetDiscount:true,useFinalDiscount:true,useFuelCharge:true};
    const bool=(value,defaultValue=true)=>value===undefined||value===null?defaultValue:!!value;
    return {margin:Number(raw.margin??(family==='CHC'?(cat?.margins?.CHC??cat?.factors?.CHC):fallback.margin)??fallback.margin),normal:Number(raw.normal??fallback.normal),rare:Number(raw.rare??fallback.rare),trimming:Number(raw.trimming??0),transport:Number(raw.transport??cat?.transport??fallback.transport),useCommission:bool(raw.useCommission??raw.use_commission??raw.includeCommission??raw.include_commission,fallback.useCommission),useSetDiscount:bool(raw.useSetDiscount??raw.use_set_discount??raw.includeSetDiscount??raw.include_set_discount,fallback.useSetDiscount),useFinalDiscount:bool(raw.useFinalDiscount??raw.use_final_discount??raw.includeFinalDiscount??raw.include_final_discount,fallback.useFinalDiscount),useFuelCharge:bool(raw.useFuelCharge??raw.use_fuel_charge??raw.includeFuelCharge??raw.include_fuel_charge,fallback.useFuelCharge),currencies:[...new Set((Array.isArray(raw.currencies)?raw.currencies:[]).map(v=>String(v||'').toUpperCase()).filter(v=>['USD','RMB','MYR','STOCK'].includes(v)))]};
  }
  function categoryRule(cat,family='CHC_G2'){
    const code=normalizedFamily(family);
    if(code==='CHC_G1')return normalizeRule(cat?.productRules?.CHC_G1||{},code,null);
    if(code==='CHC_G2')return normalizeRule(cat?.productRules?.CHC_G2||cat?.productRules?.CHC||{},code,cat);
    if(code==='CHC')return normalizeRule(cat?.productRules?.CHC_G2||cat?.productRules?.CHC||{},'CHC_G2',cat);
    return normalizeRule(cat?.productRules?.[code]||{},code,null);
  }
  function customerPricingFor(customer=selectedCustomer()){
    const id=String(customer?.id||'');
    const rows=secureData.customerPricingRows||window.KEYSUITE_SECURE_DATA?.customerPricingRows||[];
    return rows.find(row=>String(row.customerId||row.customer_id||'')===id)||((String(secureData.customerPricing?.customerId||'')===id)?secureData.customerPricing:null)||{};
  }
  function companyFactors(mode='quotation',cat=category(),family='CHC',customer=selectedCustomer()){
    const pricingMode=normalizePricingMode(mode),master=customerPricingFor(customer),quotation=master.quotation||{},rule=categoryRule(cat,family);
    const commission=Number(master.commission??quotation.commission??0),setDiscount=pricingMode==='quotation'?Number(master.setDiscount??master.set_discount??quotation.setDiscount??0):0,finalDiscount=Number(master.finalDiscount??master.final_discount??quotation.finalDiscount??0);
    return {customerId:String(customer?.id||''),commission,setDiscount,finalDiscount,includeCommission:!!rule.useCommission,includeSetDiscount:pricingMode==='quotation'&&!!rule.useSetDiscount,includeFinalDiscount:!!rule.useFinalDiscount,includeFuelCharge:!!rule.useFuelCharge};
  }
  function formula(cat=category(),family='CHC',rarity='many',mode='quotation',customer=selectedCustomer()){
    const rule=categoryRule(cat,family),company=companyFactors(mode,cat,family,customer),level=normalizeRarity(rarity),pricingMode=normalizePricingMode(mode);
    const selected=rule.currencies||[];if(level==='fixed')return `${familyLabel(family)} Fixed · ${pricingMode==='assembly'?'Assembly':'Quotation'} = Valid Fixed MYR → exact selling price regardless of enabled sources, no commercial adjustments or rounding`;if(!selected.length)return `${familyLabel(family)} · ${pricingMode==='assembly'?'Assembly':'Quotation'} = No Price List Source selected → Price unavailable`;const sourceText=selected.length===1?(selected[0]==='STOCK'?'STOCK × 1.000':selected[0]==='MYR'?'MYR':`${selected[0]} × ${selected[0]} rate`):`Highest of ${selected.map(v=>v==='STOCK'?'STOCK × 1.000':v==='MYR'?'MYR':`(${v} × ${v} rate)`).join(', ')}`;
    if(level==='fixed')return `${familyLabel(family)} Fixed · ${pricingMode==='assembly'?'Assembly':'Quotation'} = ${sourceText} → Fixed final selling price (no Margin / Normal / Rare / Transport / Commission / Set Discount / Final Discount / Fuel / RM10 rounding)`;
    const parts=[sourceText,'÷ (1 − Brand Margin)','÷ (1 − Margin)'];
    if(level==='common'||level==='rare')parts.push('÷ (1 − Normal)');if(level==='rare')parts.push('÷ (1 − Rare)');if(['ES','ISO'].includes(normalizedFamily(family)))parts.push('+ Trimming');parts.push('+ Transport');if(company.includeCommission)parts.push('÷ (1 − Customer Commission)');if(pricingMode==='quotation'&&company.includeSetDiscount)parts.push('÷ (1 − Customer Set Discount)');if(company.includeFinalDiscount)parts.push('÷ (1 − Customer Final Discount)');if(company.includeFuelCharge)parts.push('+ Fuel Charge');parts.push('Round up to RM10');
    return `${familyLabel(family)} ${rarityLabel(level)} · ${pricingMode==='assembly'?'Assembly':'Quotation'} = ${parts.join(' → ')}`;
  }

  function hasPricingContext(customer=quotationCustomer()){return !!(customer&&customer.pricingCategoryId&&secureData.categories.some(x=>x.id===customer.pricingCategoryId))}

  const priceIsPopulated=value=>value!==null&&value!==undefined&&String(value).trim()!==''&&Number.isFinite(Number(value));
  function hasSourcePrice(book, variant, family, stockIdentity) {
    if (['USD', 'RMB', 'MYR'].some(currency => {
      const price = book?.[currency]?.[variant];
      return priceIsPopulated(price) && Number(price) > 0;
    })) return true;
    const stock = window.KeySuiteStockCost?.lookup(family, variant, stockIdentity, '', {requireAvailable:true});
    return priceIsPopulated(stock?.cost) && Number(stock.cost) >= 0 && Number(stock.available) > 0;
  }

  // Dashboard and selector badges use source presence, never a selling-price calculation.
  function hasPumpSource(family, model, options={}) {
    const wanted = String(model ?? '').trim().toLowerCase();
    const matches = (rows, key=wanted) => (rows || []).find(row =>
      [row.id, row.model].some(value => value != null && String(value).trim().toLowerCase() === key));
    const material = String(options.material || '').trim();
    let product, variant, book, stockVariant;
    switch (family) {
      case 'HSC':
        return window.KeySuiteHSC?.hasSourcePrice(options.productId || model, material || 'CI / SS / SS / MS') === true;
      case 'SO':
      case 'ISO':
      case 'ES': {
        const id = options.productId;
        product = family === 'ISO'||family==='SO' ? window['KeySuite'+family]?.findProduct(id || model)
          : findEsProduct(id)||findEsProduct(model);
        variant = product?.variants?.find(row => normMaterial(row.material) === normMaterial(window.KeySuiteESConfigurationOrder?.pricingKey(material,options.sealType)||material||'CI / SS / SS / MS'))?.material;
        if (!variant) return false;
        book = esPriceBook(product);
        break;
      }
      case 'CHC': {
        const identity = chcPriceIdentity(model, options);
        family = identity.family;
        product = identity.product;
        variant = identity.material;
        break;
      }
      case 'CR': {
        const resolved = crPriceIdentity(model, options);
        product = resolved.product;
        variant = resolved.identity.material;
        break;
      }
      case 'KV': {
        if (material && !['KV','KVC','KVN','KVD','KVSD'].includes(material.toUpperCase())) return false;
        const resolved = kvPriceIdentity(model, options);
        product = resolved.product;
        variant = resolved.variant;
        break;
      }
      case 'BFI': {
        const resolved = bfiCatalogueIdentity(model, options.phase, options);
        product = resolved.product;
        variant = resolved.identity.phase;
        if (!resolved.available.includes(variant)) return false;
        book = resolved.priceBook;
        stockVariant = (resolved.identity.material === 'SS316' ? 'BFIN:' : 'BFI:') + variant;
        break;
      }
      case 'BSW': {
        const api = window.KeySuiteBSWPricing;
        const {base, variant:sku} = api?.identity(model, {
          variant:options.variant, motor_phase:options.phase, float_switch:options.floatSwitch
        }) || {};
        const record = api?.record(base?.model, sku);
        return !!record && hasSourcePrice(flatPumpBook(record, sku), sku, family, {stockModel:base.model});
      }
      case 'BGF':
        product = matches(window.KeySuiteBGF?.models?.() || secureData.bgfProducts);
        variant = 'BGF';
        stockVariant = 'SKU';
        book = flatPumpBook(product, variant);
        break;
      case 'G':
        product = matches(window.KeySuiteG?.models?.() || secureData.gProducts);
        variant = product?.phase === '1Ph' ? 'M' : 'T';
        book = flatPumpBook(product, variant);
        break;
      default:
        return false;
    }
    return !!product && hasSourcePrice(book ?? product.pricesByCurrency, variant, family, {
      stockProductId:product.id, stockVariant
    });
  }

  function flatPumpBook(product, variant) {
    return Object.fromEntries(['USD', 'RMB', 'MYR'].map(currency =>
      [currency, {[variant]:product?.['price_' + currency.toLowerCase()]}]));
  }
  const rarityPriority=Object.freeze({common:1,many:2,rare:3,fixed:4});
  function resolveModelRarity(priceBook={},rarityBook={},variant){
    const rows=['USD','RMB','MYR'].map(currency=>({currency,price:priceBook?.[currency]?.[variant],rarity:normalizeRarity(rarityBook?.[currency]?.[variant])}));
    const all=[...new Set(rows.map(row=>row.rarity))];
    if(all.length===1)return all[0];
    // A stored zero is useful for the "Models With Price" completeness counter,
    // but it is not a quoteable price and must not win a legacy rarity conflict.
    const priced=rows.filter(row=>priceIsPopulated(row.price)&&Number(row.price)>0);
    if(!priced.length)return 'common';
    return priced.reduce((best,row)=>(rarityPriority[row.rarity]||0)>(rarityPriority[best]||0)?row.rarity:best,'common');
  }
  function currencyCandidates(priceBook={},rarityBook={},variant,family='CHC',perCurrencyRarity=false){
    const rates=multipliers(family);
    const modelRarity=resolveModelRarity(priceBook,rarityBook,variant);
    return ['USD','RMB','MYR'].map(currency=>{
      const raw=priceBook?.[currency]?.[variant],valid=raw!==null&&raw!==''&&Number.isFinite(Number(raw))&&Number(raw)>0;
      return valid?{currency,sourcePrice:Number(raw),multiplier:rates[currency],baseMyr:Number(raw)*rates[currency],rarity:perCurrencyRarity?normalizeRarity(rarityBook[currency]?.[variant]):modelRarity}:null;
    }).filter(Boolean);
  }

  // Costing Audit must be able to show catalogue costs without a customer.
  // This deliberately stops at converted MYR: customer/category rules are not
  // guessed, and no zero selling price is substituted.
  function sourceCostOnly(family,id,preferredVariant='',options={}){
    if(String(family).toUpperCase()==='BSW'){const api=window.KeySuiteBSWPricing,identity=api?.identity(id,options),r=api?.record(identity?.base?.model,identity?.variant);if(!r)return null;const variant=identity.variant,book=Object.fromEntries(['USD','RMB','MYR'].map(c=>[c,{[variant]:r['price_'+c.toLowerCase()]}])),candidates=currencyCandidates(book,{},variant,'BSW'),chosen=candidates.reduce((best,c)=>!best||c.baseMyr>best.baseMyr?c:best,null);return chosen?{...chosen,baseMyr:chosen.baseMyr,adjustedBase:chosen.baseMyr,sourceCurrency:chosen.currency,multiplier:chosen.multiplier,sourcePrice:chosen.sourcePrice,availableCandidates:candidates,candidates,pricingContextMissing:true,finalPrice:null}:null}
    const requested=normalizedFamily(family),code=requested==='CHC'&&String(options.generation_code||options.generation||'G2').toUpperCase()==='G1'?'CHC_G1':requested,wanted=String(id||'').trim().toLowerCase().replace(/^(?:kvc|kvn|kvd|kvsd)\b/,'kv');
    const pools={CHC_G1:secureData.chcG1Products,CHC_G2:secureData.products,CHC:secureData.products,CR:secureData.crProducts,KV:secureData.kvProducts,BFI:secureData.bfiProducts,BGF:secureData.bgfProducts,G:secureData.gProducts,B:window.KeySuiteBC?.models('B'),BCP:window.KeySuiteBC?.models('BCP'),BSW:secureData.bswProducts,ES:secureData.esProducts,ISO:secureData.isoProducts,GWS:secureData.gwsProducts,KEYPLC:secureData.keyplcProducts,MANIFOLD:secureData.manifoldProducts,MOTOR:secureData.motorProducts,COUPLING:secureData.couplingProducts};
    const catalogue=code==='ISO'?[window.KeySuiteISO?.findProduct?.(id)].filter(Boolean):(pools[code]||[]),product=catalogue.find(row=>[row?.id,row?.model,row?.base_model].some(value=>String(value||'').replace(/^ISO\s+/i,'').trim().toLowerCase()===wanted.replace(/^iso\s+/,'')));
    if(!product)return null;
    let book=product.pricesByCurrency||{},rarityBook=product.rarityByCurrency||{},variant=String(preferredVariant||options.material||options.keysuite_material||'').trim();
    if(code==='ES'&&['CIBRSSMS','CIBRSSGP','CICISSDYNAMIC'].includes(variant.toUpperCase().replace(/[^A-Z0-9]/g,'')))return null;
    if(code==='ISO'||code==='ES'||code==='KEYPLC'||code==='MANIFOLD')book=esPriceBook(product);
    if(code==='BFI'&&/316|BFIN/i.test(String(options.material||variant)))book=product.bfinPricesByCurrency||book;
    if(!Object.keys(book.USD||{}).length&&!Object.keys(book.RMB||{}).length&&!Object.keys(book.MYR||{}).length){
      const key=variant||String(product.material||product.variant||code);book={USD:{[key]:product.price_usd??product.priceUsd},RMB:{[key]:product.price_rmb??product.priceRmb},MYR:{[key]:product.price_myr??product.priceMyr}};variant=key;
    }
    const variants=[...new Set(['USD','RMB','MYR'].flatMap(currency=>Object.keys(book[currency]||{})))];
    if(code==='KV'&&!variant)variant=String(id||'').trim().match(/^(KVC|KVN|KVD|KVSD|KV)\b/i)?.[1]?.toUpperCase()||'KV';
    if(!variant||!variants.some(value=>normMaterial(value)===normMaterial(variant)))variant=code==='KV'?variant:(variants.find(value=>['USD','RMB','MYR'].some(currency=>Number(book[currency]?.[value])>0))||variants[0]||'');
    const matched=variants.find(value=>normMaterial(value)===normMaterial(variant))||variant,candidates=currencyCandidates(book,rarityBook,matched,code);
    const chosen=candidates.reduce((best,row)=>!best||row.baseMyr>best.baseMyr?row:best,null);
    // Without a category the original catalogue preview is retained, and
    // mapped stock is displayed as evidence without becoming a pricing input.
    const stockVariant=options.stock_variant||(code==='GWS'?'SKU':code==='BFI'?
      (/316|BFIN/i.test(String(options.material||variant))?'BFIN:':'BFI:')+matched:matched);
    const stock=window.KeySuiteStockCost?.inspect?.(code,matched,{stockProductId:product.id,stockVariant});
    if(stock?.row)candidates.push({currency:'STOCK',sourcePrice:stock.row.cost,baseMyr:stock.row.cost,multiplier:1});
    return {family:code,variant:matched,availableCandidates:candidates,
      candidates:candidates.filter(row=>row.currency!=='STOCK'),pricingContextMissing:true,finalPrice:null,
      ...(chosen?{rarity:chosen.rarity,sourceCurrency:chosen.currency,sourcePrice:chosen.sourcePrice,
        multiplier:chosen.multiplier,baseMyr:chosen.baseMyr,adjustedBase:chosen.baseMyr,motorSourceAdjustment:0}:{})};
  }

  function selectedPricingBrand(family,options={}){
    const api=window.KeySuiteV391,code=normalizedFamily(family);
    const group=options.keysuite_product_group_code||options.assembly_selling_product_group||family;
    const explicit=options.commercialIdentity?.brandId||options.sellingBrand?.id||options.v391_brand_id||options.keysuite_brand_id;
    if(explicit)return explicit;
    const active=api?.state?.selectedFamily,activeGroup=api?.state?.selectedProductGroup;
    if(options.useSelectedBrand===false||!active)return '';
    const matches=normalizedFamily(active)===code||/^CHC_G[12]$/.test(code)&&active==='CHC'&&(!activeGroup||normalizedFamily(activeGroup)===code);
    return matches?api.brandContext?.(api.state.selectedBrandId,active,'',group)?.id||'':'';
  }
  function resolvePricingBrand(family,options={}){
    return selectedPricingBrand(family,options)||window.KeySuiteV391?.defaultPricingBrand?.(family)||'';
  }
  function marginPricingBrand(family,options={}){
    return ['MOTOR','ENGINE'].includes(normalizedFamily(family))&&options.associated_pump_brand_id!=null
      ? options.associated_pump_brand_id : resolvePricingBrand(family,options);
  }
  function brandMarginStage(base,rate){
    if(!Number.isFinite(rate)||rate<0||rate>=1)return null;
    const afterBrand=base/(1-rate);
    return Number.isFinite(afterBrand)?afterBrand:null;
  }
  function rarityStages(value,rarity,rule){
    const afterNormal=(rarity==='common'||rarity==='rare')?value/Math.max(.0001,1-rule.normal):value;
    return {afterNormal,afterRare:rarity==='rare'?afterNormal/Math.max(.0001,1-rule.rare):afterNormal};
  }
  function accessoryRarityCost(amount,rarity,cat,family,componentRarity){
    if(!rarity||!cat)return amount;
    const rule=categoryRule(cat,family);
    return rarityStages(amount,normalizeRarity(rarity),rule).afterRare/
      rarityStages(1,normalizeRarity(componentRarity),rule).afterRare;
  }
  function calculatePrice(priceBook,variant,cat=category(),family='CHC',options={}){
    // A Fixed price still bypasses category pricing and downstream charges.
    // Detect Fixed before applying category currency filters.
    // Brand Margin applies to the converted source in both pricing modes.
    // Normal/Many/Rare pricing still follows the category's selected currencies.
    
    const rule=categoryRule(cat,family);
    const sources=new Set(rule.currencies);
    const allCandidates=currencyCandidates(priceBook,options.rarityBook||{},variant,family,options.perCurrencyRarity);
    if(!allCandidates.length&&!sources.has('STOCK')&&!options.auditOnly)return null;
    const pricingMode=normalizePricingMode(options.pricingMode),requested=String(options.rarity||'').toLowerCase();
    const priceContext=context(options),sellingBrandId=selectedPricingBrand(family,options);
    const pricingBrandId=marginPricingBrand(family,options);
    const configuredRate=window.KeySuiteV391?.customerBrandMargin?.(priceContext.customer?.id,pricingBrandId)??0;
    const brandMarginError='Cannot quote: Brand Margin must be a valid percentage from 0% to below 100%.';
    const fixedMyrCandidate=allCandidates.find(row=>row.currency==='MYR'&&row.sourcePrice>0&&(normalizeRarity(options.rarityBook?.MYR?.[variant])==='fixed'||requested==='fixed'||(row.rarity==='fixed'&&!options.rarityBook?.MYR?.[variant])));
    const fixedBare=!!fixedMyrCandidate&&usesBarePackageFormula(family)&&(options.bareShaft===true||options.keysuite_bare_shaft===true);
    const stockEnabled=(!fixedMyrCandidate||fixedBare)&&sources.has('STOCK')&&!options.convertedSource;
    const stockFamily=options.stockFamily==='SO'?'SO':family;
    const stockApi=window.KeySuiteStockCost;
    const stock=options.convertedSource?null:stockApi?.inspect?.(stockFamily,variant,options);
    const row=stock?.row??(!options.convertedSource&&!stockApi?.inspect?stockApi?.lookup(stockFamily,variant,options,pricingBrandId):null);
    if(row)allCandidates.push({currency:'STOCK',sourcePrice:Number(row.cost),baseMyr:Number(row.cost),multiplier:1,
      rarity:options.stockRarity||resolveModelRarity(priceBook,options.rarityBook,variant)});
    if(!fixedMyrCandidate&&brandMarginStage(1,configuredRate)==null){
      return {family,variant,pricingMode,pricingBrandId,brandMarginError,availableCandidates:allCandidates,finalPrice:null};
    }
    const stockMessages={
      'no-stock':'No stock on hand for this exact product and configuration.',
      'no-cost':'Stock is on hand without a valid acquisition cost.',
      mismatch:'Stock exists, but its configuration does not match this Pricelist Link.'
    };
    let stockWarning=stockMessages[stock?.status]||'';
    let stockAvailable=row?.available??stock?.available??null,stockCheck=null;
    if(stockEnabled&&stock?.status!=='restricted'&&stock?.status!=='unknown'){
      stockCheck={family:stockFamily,variant,brandId:pricingBrandId,stockProductId:options.stockProductId,stockModel:options.stockModel,stockVariant:options.stockVariant,stockConfigurationId:options.stockConfigurationId,observed:row?.cost??null};
      if(row&&Number(options.qty??options.quantity??1)>stockAvailable)stockWarning='Insufficient stock. Available quantity: '+stockAvailable;
      if(!options.auditOnly)stockApi?.notice(stockWarning);
    }
    // A positive, explicitly Fixed MYR record is a final selling price, not a cost source.
    const fixedMyr=fixedMyrCandidate;
    const enabled=fixedMyr?[fixedMyr]:allCandidates.filter(row=>sources.has(row.currency)||options.convertedSource===true);
    const chosen=enabled.reduce((best,row)=>!best||row.baseMyr>best.baseMyr?row:best,null);
    if(!chosen)return options.auditOnly
      ?{family,variant,pricingMode,availableCandidates:allCandidates,candidates:[],stockWarning,pricingContextMissing:true,finalPrice:null}:null;
    // The Fixed MYR row is selling-price evidence only. Resolve the floor from
    // the same enabled source pool, excluding that row and any other Fixed rows.
    const fixedPackageCost=fixedBare?allCandidates.filter(row=>row!==fixedMyr&&sources.has(row.currency)
      &&Number.isFinite(row.baseMyr)&&row.baseMyr>0
      &&String(options.rarityBook?.[row.currency]?.[variant]||'').trim().toLowerCase()!=='fixed')
      .reduce((best,row)=>!best||row.baseMyr>best.baseMyr?row:best,null):null;
    const accessory=options.sourceAccessory;
    const isFixedAccessory=normalizeRarity(accessory?.rarity)==='fixed';
    const sourceParts=options.sourceParts?.[chosen.currency];
    const mixedParts=sourceParts?.length&&new Set(sourceParts.map(part=>part.rarity)).size>1?sourceParts:null;
    const fixedParts=mixedParts?.filter(part=>part.rarity==='fixed')||[];
    const mixedFixedMyr=fixedParts.reduce((sum,part)=>sum+part.price*chosen.multiplier,0);
    const fixedAddon=(isFixedAccessory?Math.max(0,Number(accessory.amount)||0):0)+mixedFixedMyr;
    const commercialAddon=isFixedAccessory?0:Number(accessory?.amount)||0;
    const fixedFields={fixedAddon,fixedAddonLabel:accessory?.label,...(fixedPackageCost?{fixedPackageCost}:{})};
    if(requested==='fixed'||chosen.rarity==='fixed'){
      const adjustedBase=Math.max(0,chosen.baseMyr+(options.sourceCostAdjustmentMyr||0)+accessoryRarityCost(commercialAddon,accessory?.rarity,cat,family,'fixed'));
      const finalPrice=fixedMyr?fixedMyr.sourcePrice:brandMarginStage(adjustedBase,configuredRate);
      if(finalPrice==null)return {family,variant,pricingMode,pricingBrandId,brandMarginError,finalPrice:null};
      return {...fixedFields,stockCheck,stockAvailable,stockWarning,family,variant,rarity:'fixed',pricingMode,fixedPrice:true,pricingBrandId,sellingBrandId,brandMargin:fixedMyr?0:configuredRate,adjustedBase:fixedMyr?fixedMyr.sourcePrice:adjustedBase,afterBrand:finalPrice,availableCandidates:allCandidates,candidates:enabled,sourceCurrency:chosen.currency,sourcePrice:chosen.sourcePrice,multiplier:fixedMyr?1:chosen.multiplier,baseMyr:fixedMyr?fixedMyr.sourcePrice:chosen.baseMyr,margin:0,normal:0,rare:0,transport:0,commission:0,setDiscount:0,finalDiscount:0,includeCommission:false,includeSetDiscount:false,includeFinalDiscount:false,includeFuelCharge:false,marginPrice:finalPrice,afterNormal:finalPrice,afterRare:finalPrice,withTransport:finalPrice,afterCommission:finalPrice,afterSetDiscount:finalPrice,beforeFuel:finalPrice,distanceKm:priceContext.distanceKm,fuelPrice:priceContext.fuelPrice,fuelBasePrice:priceContext.fuelBasePrice,fuelEfficiency:priceContext.fuelEfficiency,returnJourney:priceContext.returnJourney,journeyMultiplier:priceContext.returnJourney?2:1,fuelCharge:0,unroundedPrice:finalPrice,finalPrice:finalPrice+fixedAddon};
    }
    if(!cat)return null;
    const allowed=new Set(rule.currencies||[]);if(!allowed.size)return null;
    const candidates=enabled;
    const company=companyFactors(pricingMode,cat,family,priceContext.customer),rarity=normalizeRarity(options.rarity||chosen.rarity),fixedPrice=false;
    const addon=accessoryRarityCost(commercialAddon,accessory?.rarity,cat,family,rarity);
    const adjustedBase=Math.max(0,chosen.baseMyr-mixedFixedMyr+(Number.isFinite(options.sourceCostAdjustmentMyr)?options.sourceCostAdjustmentMyr:0)+addon);
    const afterBrand=brandMarginStage(adjustedBase,configuredRate);
    if(afterBrand==null)return {family,variant,pricingMode,pricingBrandId,brandMarginError,finalPrice:null};
    const marginPrice=afterBrand/Math.max(.0001,1-rule.margin);
    let {afterNormal,afterRare}=rarityStages(marginPrice,rarity,rule);
    if(mixedParts){
      const stages=mixedParts.filter(part=>part.rarity!=='fixed').map(part=>
        rarityStages(part.price*chosen.multiplier/(1-configuredRate)/Math.max(.0001,1-rule.margin),part.rarity,rule));
      afterNormal=stages.reduce((sum,part)=>sum+part.afterNormal,0);
      afterRare=stages.reduce((sum,part)=>sum+part.afterRare,0);
    }

    const trimming=['ES','ISO','BSV','BSW'].includes(normalizedFamily(family))?Math.max(0,Number(rule.trimming)||0):0;
    const withTrimming=afterRare+trimming;
    const withTransport=withTrimming+rule.transport;
    const afterCommission=company.includeCommission?withTransport/Math.max(.0001,1-company.commission):withTransport;
    const afterSetDiscount=pricingMode==='quotation'&&company.includeSetDiscount?afterCommission/Math.max(.0001,1-company.setDiscount):afterCommission;
    const beforeFuel=company.includeFinalDiscount?afterSetDiscount/Math.max(.0001,1-company.finalDiscount):afterSetDiscount;
    const journeyMultiplier=priceContext.returnJourney?2:1;
    const fuelCharge=company.includeFuelCharge?customerFuelCharge(priceContext,journeyMultiplier):0;
    const unroundedPrice=beforeFuel+fuelCharge,finalPrice=roundUp10(unroundedPrice)+fixedAddon;
    return {...fixedFields,sourceAccessoryAdjustment:addon,stockCheck,stockAvailable,stockWarning,family,variant,rarity,pricingMode,fixedPrice:false,pricingBrandId,sellingBrandId,brandMargin:configuredRate,adjustedBase,afterBrand,availableCandidates:allCandidates,candidates,sourceCurrency:chosen.currency,sourcePrice:chosen.sourcePrice,multiplier:chosen.multiplier,baseMyr:chosen.baseMyr,margin:rule.margin,normal:rule.normal,rare:rule.rare,trimming,withTrimming,transport:rule.transport,commission:company.commission,setDiscount:company.setDiscount,finalDiscount:company.finalDiscount,includeCommission:company.includeCommission,includeSetDiscount:company.includeSetDiscount,includeFinalDiscount:company.includeFinalDiscount,includeFuelCharge:company.includeFuelCharge,marginPrice,afterNormal,afterRare,withTransport,afterCommission,afterSetDiscount,beforeFuel,distanceKm:priceContext.distanceKm,fuelPrice:priceContext.fuelPrice,fuelBasePrice:priceContext.fuelBasePrice,fuelEfficiency:priceContext.fuelEfficiency,returnJourney:priceContext.returnJourney,journeyMultiplier,fuelCharge,unroundedPrice,finalPrice};
  }

  function calculate(sourceOrBook,material='CHC',cat=category(),options={}){
    if(sourceOrBook&&typeof sourceOrBook==='object')return calculatePrice(sourceOrBook,material,cat,options.productFamily||'CHC',options);
    return calculatePrice({USD:{[material]:sourceOrBook},RMB:{},MYR:{}},material,cat,options.productFamily||'CHC',options);
  }

  function calculateManual(sourcePrice,currency='USD',rarity='common',cat=category(),family='CHC',options={}){
    const code=['USD','RMB','MYR'].includes(String(currency||'').toUpperCase())?String(currency).toUpperCase():'USD';
    const value=Number(sourcePrice);if(!cat||!Number.isFinite(value)||value<=0)return null;
    const variant='MANUAL',book={USD:{},RMB:{},MYR:{}};book[code][variant]=value;
    return calculatePrice(book,variant,cat,family,{...options,rarity:normalizeRarity(rarity)});
  }

  function quoteBlockReason(calc){
    if(calc?.brandMarginError)return calc.brandMarginError;
    if(calc?.componentPricingError)return String(calc.componentPricingError);
    if(calc?.motorPricingError)return String(calc.motorPricingError);
    if(calc?.snapshotFallback&&Number(calc.beforeFuel)>0)return '';
    if(!calc||(!(Number(calc.baseMyr)>0)&&!(calc.sourceCurrency==='STOCK'&&calc.baseMyr===0)))return 'Cannot quote: No enabled costing source is available.';
    if(calc.fixedPrice||normalizeRarity(calc.rarity)==='fixed')return '';
    if(!(Number(calc.margin)>0))return 'Cannot quote: Category Margin is 0%.';
    return '';
  }
  function ensureQuoteableCalculation(calc,label='item'){
    const reason=quoteBlockReason(calc);if(!reason)return true;
    alert(`${reason}${label?`\n\nItem: ${label}`:''}`);return false;
  }
  function pricingSourceBlockReason(source={}){
    if(source.manual_override===true)return '';
    const family=String(source.product_family||source.family||'CHC').toUpperCase();
    if(family==='MANUAL'||source.manual_override===true||(family==='BSI'&&source.bsi_audit_ref)||(family==='BHI'&&source.bhi_audit_ref))return '';
    if(family==='ASSEMBLY'){
      if(source.carried_final_price===true||String(source.pricing_mode||'').toLowerCase()==='carried_final')return '';
      for(const entry of source.assembly_items||[]){
        const reason=pricingSourceBlockReason(entry?.pricingSource||entry?.source||entry||{});if(reason)return reason;
      }
      return '';
    }
    const customer=quotationCustomer(),invalid=pricingSourceBrandMarginError(source,customer);
    if(invalid&&source.fixed_price!==true&&normalizeRarity(source.rarity)!=='fixed')return invalid;
    const cat=(secureData.categories||[]).find(row=>String(row.id)===String(source.category_id||''))||categoryForCustomer(customer)||category();
    const rule=cat?categoryRule(cat,family):null;
    const multiplier=Number(source.currency_multiplier??source.multiplier??1),sourcePrice=Number(source.source_price??0);
    const baseMyr=Number(source.base_myr??source.baseMyr??(sourcePrice*multiplier));
    const margin=Number(source.margin??rule?.margin??0),fixedPrice=source.fixed_price===true||normalizeRarity(source.rarity)==='fixed';
    // Older quotations can contain the old complete-item C1 snapshot, whose
    // base amount is zero even when the separately stored pump and motor are
    // both priceable. Re-resolve that snapshot before marking a free-text row
    // red; editing Model / Item or Description must not invalidate its price.
    if(!(baseMyr>0)&&!(source.source_currency==='STOCK'&&source.base_myr===0)){
      const refreshed=repriceSource(source,'quotation',{customer,category:cat});
      if(refreshed?.calc)return quoteBlockReason(refreshed.calc);
      if(family==='CHC')return chcPriceProblem(source.product_id||source.model||'CHC item',{
        motor_hp:Number(source.motor_hp||0),motor_kw:Number(source.motor_kw||0),pole:Number(source.motor_pole||2),
        motor_efficiency_class:source.selected_motor_efficiency_class||source.default_motor_efficiency_class||'IE3',
        bareShaft:source.bare_shaft===true
      });
      return 'Cannot quote: No enabled costing source is available.';
    }
    if(fixedPrice)return '';
    if(!(margin>0))return 'Cannot quote: Category Margin is 0%.';
    return '';
  }
  function pricingSourceMarginBlockReason(input={}){
    const source=input?.pricingSource||input?.pricing_source||input?.source||input||{},family=String(source.product_family||source.family||input?.productFamily||'').toUpperCase();
    if(family==='ASSEMBLY'&&(source.carried_final_price===true||String(source.pricing_mode||'').toLowerCase()==='carried_final'))return '';
    const nested=source.assembly_items||source.items||[];if(nested.length){for(const entry of nested){const reason=pricingSourceMarginBlockReason(entry);if(reason)return reason}if(family==='ASSEMBLY'||family==='MANUAL'||!family)return ''}
    if(source.manual_override===true||!family||family==='MANUAL')return '';
    const invalid=pricingSourceBrandMarginError(source,quotationCustomer());
    if(invalid&&source.fixed_price!==true&&normalizeRarity(source.rarity)!=='fixed')return invalid;
    if(source.fixed_price===true||normalizeRarity(source.rarity)==='fixed')return '';
    const customer=quotationCustomer(),cat=categoryForCustomer(customer)||(secureData.categories||[]).find(row=>String(row.id)===String(source.category_id||''))||category(),rule=cat?categoryRule(cat,family):null,margin=Number(rule?.margin??source.margin??0);
    return margin>0?'':'Margin is blank or 0%. Please update the Category Pricing Rule before adding this item.';
  }
  function pricingSourceBrandMarginError(source,customer){
    const id=marginPricingBrand(source.product_family||source.family,{...source,useSelectedBrand:false});
    const rate=window.KeySuiteV391?.customerBrandMargin?.(customer?.id||source.customer_id,id)??0;
    return brandMarginStage(1,rate)==null?'Cannot quote: Brand Margin must be a valid percentage from 0% to below 100%.':'';
  }

  function variants(includeUnpriced=false){
    const result=[];
    for(const product of secureData.products||[])for(const material of ['CHC','CHCS','CHCN']){
      const candidates=currencyCandidates(product.pricesByCurrency||{},product.rarityByCurrency||{},material,'CHC');if(candidates.length||includeUnpriced)result.push({product,material,priced:!!candidates.length});
    }
    return result;
  }

  function modelStatistics(){
    const models=new Map();
    const add=(family,product,priced)=>{const model=String(product?.model||product?.id||'').trim();if(!model)return;const key=`${family}:${model.toUpperCase()}`,old=models.get(key);models.set(key,{family,model,priced:!!priced||!!old?.priced})};
    const bookHasPrice=book=>['USD','RMB','MYR'].some(currency=>Object.values(book?.[currency]||{}).some(priceIsPopulated));
    const positiveBook=book=>['USD','RMB','MYR'].some(currency=>Object.values(book?.[currency]||{}).some(value=>Number(value)>0));
    const variantHasPrice=product=>(product?.variants||[]).some(variant=>['priceUsd','priceRmb','priceMyr','price_usd','price_rmb','price_myr'].some(field=>priceIsPopulated(variant?.[field])));
    (secureData.chcG1Products||[]).forEach(product=>add('CHC_G1',product,bookHasPrice(product.pricesByCurrency)));
    (secureData.products||[]).forEach(product=>add('CHC_G2',product,bookHasPrice(product.pricesByCurrency)));
    // CR imports use database zero as the workbook's blank/unpriced sentinel.
    (secureData.crProducts||[]).forEach(product=>add('CR',product,positiveBook(product.pricesByCurrency)));
    (secureData.kvProducts||[]).forEach(product=>add('KV',product,positiveBook(product.pricesByCurrency)));
    (secureData.bfiProducts||[]).forEach(product=>add('BFI',product,positiveBook(product.pricesByCurrency)||positiveBook(product.bfinPricesByCurrency)));
    (secureData.esProducts||[]).forEach(product=>add('ES',product,variantHasPrice(product)));
    (secureData.gwsProducts||[]).forEach(product=>add('GWS',product,bookHasPrice(product.pricesByCurrency)));
    for(const family of ['B','BCP']){
      for(const product of window.KeySuiteBC?.models(family)||[]){
        add(family,product,['usd','rmb','myr'].some(currency=>Number(product['price_'+currency])>0));
      }
    }
    (secureData.keyplcProducts||[]).forEach(product=>add('KEYPLC',product,variantHasPrice(product)));
    (secureData.manifoldProducts||[]).forEach(product=>add('MANIFOLD',product,variantHasPrice(product)));
    (secureData.motorProducts||[]).forEach(product=>add('MOTOR',product,positiveBook(motorProductPriceBook(product))));
    (secureData.couplingProducts||[]).forEach(product=>add('COUPLING',product,positiveBook(product.pricesByCurrency)));
    const rows=[...models.values()];return {models:rows.length,modelsWithPrice:rows.filter(row=>row.priced).length,rows};
  }

  function syncCompanyCategory(){categoryId=company()?.pricingCategoryId||'';if(byId('pricingCategorySelect'))byId('pricingCategorySelect').value=categoryId}

  function fillSelects(){
    const cs=byId('pricingCompanySelect'),cats=byId('pricingCategorySelect'),list=customersList();
    if(cs){
      const selection=window.KeySuiteCustomerSelection;
      selection.mountAccountPicker(cs,list,list.some(x=>x.id===companyId)?companyId:'',row=>
        (selection.owner(row)||row.company)+(categoryForCustomer(row)?'':' — ⚠ Not assigned'));
      const unassigned=!!company()&&!categoryForCustomer(company());
      cs.previousElementSibling.querySelector('select').classList.toggle('pricing-customer-unassigned',unassigned);
      cs.previousElementSibling.title=unassigned?'Alert: this customer has no Pricing Category assigned.':'';
    }
    if(cats){cats.innerHTML='<option value="">No pricing category assigned</option>'+(secureData.categories||[]).map(x=>`<option value="${e(x.id)}">${e(x.name)}</option>`).join('');cats.value=categoryId;cats.disabled=!canEditPricing()||!company()}
    const save=byId('savePricingCategory');if(save){save.style.display=canEditPricing()?'inline-block':'none';save.disabled=!company()}
  }

  function renderFuelSetting(){
    const input=byId('pricingFuelPrice'),efficiency=byId('pricingFuelEfficiency'),journey=byId('pricingReturnJourney'),button=byId('saveFuelPrice'),message=byId('pricingFuelMessage');if(!input||!efficiency||!journey||!button||!message)return;
    if(document.activeElement!==input)input.value=Number(secureData.fuel_price??2).toFixed(2);if(document.activeElement!==efficiency)efficiency.value=Number(secureData.fuel_efficiency??6.3).toFixed(2);if(document.activeElement!==journey)journey.value=(secureData.return_journey??true)?'yes':'no';[input,efficiency,journey].forEach(control=>control.disabled=!canChangeFuel());button.disabled=!canChangeFuel();button.style.display=canChangeFuel()?'inline-block':'none';message.textContent=canChangeFuel()?`Saved globally until changed. Base fuel price: ${cash(secureData.fuel_base_price??2)}/L`:`Current settings: ${cash(secureData.fuel_price??2)}/L · ${n(secureData.fuel_efficiency??6.3,2)} km/L · Return ${(secureData.return_journey??true)?'Yes':'No'}`;
  }

  function ruleSummary(cat,family,mode=selectedFactorMode,customer=company()||quotationCustomer()){
    const rule=categoryRule(cat,family),rates=multipliers(family),company=companyFactors(mode,cat,family,customer),rows=[[`${family} Margin`,percent(rule.margin)],['Normal',percent(rule.normal)],['Rare',percent(rule.rare)],['Transport',cash(rule.transport)]];
    if(company.includeCommission)rows.push(['Commission',percent(company.commission)]);
    if(normalizePricingMode(mode)==='quotation'&&company.includeSetDiscount)rows.push(['Set Discount',percent(company.setDiscount)]);
    if(company.includeFinalDiscount)rows.push(['Final Discount',percent(company.finalDiscount)]);
    if(company.includeFuelCharge)rows.push(['Fuel Charge','Distance × journey ÷ fuel efficiency × fuel price variance']);
    rows.push([`${family} Currency`,`USD (MYR ${n(rates.USD,2)}) · RMB (MYR ${n(rates.RMB,3)}) · MYR (MYR 1.000)`]);return rows;
  }

  function renderPricingManualQuote(){
    const valueBox=byId('pricingManualQuotedValue'),detail=byId('pricingManualBreakdown');if(!valueBox||!detail)return;
    const source=Number(byId('pricingManualCost')?.value),currency=String(byId('pricingManualCurrency')?.value||'USD').toUpperCase(),rarity=String(byId('pricingManualRarity')?.value||'common').toLowerCase();
    const c=company()||quotationCustomer(),cat=category()||categoryForCustomer(c);
    if(!c||!cat){valueBox.textContent='RM 0.00';detail.textContent='Select a customer with a Pricing Category.';return}
    if(!Number.isFinite(source)||source<=0){valueBox.textContent='RM 0.00';detail.textContent='Enter a cost figure to calculate.';return}
    const calc=calculateManual(source,currency,rarity,cat,selectedPricingFamily,{customer:c,pricingMode:selectedFactorMode});
    if(!calc){valueBox.textContent='RM 0.00';detail.textContent='Unable to calculate with the selected rule.';detail.style.color='';return}
    const blocked=quoteBlockReason(calc);if(blocked){valueBox.textContent='RM 0.00';detail.textContent=blocked;detail.style.color='#b91c1c';return}
    detail.style.color='';valueBox.textContent=cash(calc.finalPrice);detail.textContent=calc.fixedPrice?`${currency} ${n(source,2)} × ${n(calc.multiplier,4)} = ${cash(calc.baseMyr)} · Fixed final selling price · no margin / discounts / fuel / RM10 rounding`:`${currency} ${n(source,2)} × ${n(calc.multiplier,4)} = ${cash(calc.baseMyr)} · ${rarityLabel(rarity)} · ${selectedFactorMode==='assembly'?'Assembly':'Quote'} factors · Fuel ${cash(calc.fuelCharge)} · rounded up to RM10`;
  }

  const pricingPageVisible=()=>byId('companyPricing')?.classList.contains('active');
  function renderSummary(){
    if(!pricingPageVisible())return;
    const c=company(),cat=category(),quoteCustomer=quotationCustomer(),ctx=context({customer:c||quoteCustomer}),stats=modelStatistics(),customerList=customersList();byId('pricingCompanyCount').textContent=customerList.length;byId('pricingCategoryCount').textContent=customerList.filter(customer=>!!categoryForCustomer(customer)).length;byId('pricingModelCount').textContent=stats.models;byId('pricingVariantCount').textContent=stats.modelsWithPrice;
    let notice=`Signed in as <b>${e(access?.display_name||access?.email||'approved user')}</b>. `;if(!quoteCustomer)notice+='No quotation pricing customer selected.';else if(!hasPricingContext(quoteCustomer))notice+=`Quotation pricing customer: <b>${e(quoteCustomer.company)}</b>. No Pricing Category is assigned.`;else notice+=`Quotation pricing customer: <b>${e(quoteCustomer.company)}</b> · Category: <b>${e(categoryForCustomer(quoteCustomer)?.name||'-')}</b> · Distance: <b>${n(quoteCustomer.distanceKm,1)} km</b>.`;
    byId('pricingAccessNotice').innerHTML=notice;byId('pricingAccessNotice').classList.add('active-customer');
    byId('pricingCompanySummary').innerHTML=c?[[ 'Customer Name',c.company],['Classification',c.classification||'Other'],['Pricing Category',categoryForCustomer(c)?.name||'Not assigned'],['Assigned User',typeof customerOwnerName==='function'?customerOwnerName(c.assignedUserEmail):(c.assignedUserEmail||'-')],['Phone',c.companyPhone||'-'],['Payment Term',window.KeySuiteApp?.formatCustomerTerms?.(c.terms)||c.terms||'-'],['TIN',c.tinNumber||'-'],['Business Registration No.',c.brnNumber||'-'],['SST No.',c.sstNumber||'-'],['Address',c.address||'-'],['Distance',`${n(c.distanceKm,1)} km`]].map(([k,v])=>`<div class="pricing-kv"><b>${e(k)}</b><span>${e(v)}</span></div>`).join(''):'<p class="muted">Select a customer to view its saved details.</p>';
    document.querySelectorAll('[data-pricing-family]').forEach(button=>{const active=button.dataset.pricingFamily===selectedPricingFamily;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active))});
    const otherRows=[['Current Fuel Price',`${cash(ctx.fuelPrice)}/L`],['Fuel Efficiency',`${n(ctx.fuelEfficiency,2)} km/L`],['Return Journey',ctx.returnJourney?'Yes':'No'],['Customer Distance',`${n(ctx.distanceKm,1)} km`]];
    byId('pricingCategorySummary').innerHTML=cat?[['Category Name',cat.name],['Factor View',selectedFactorMode==='assembly'?'Assembly':'Quote'],...ruleSummary(cat,selectedPricingFamily,selectedFactorMode),...otherRows].map(([k,v])=>`<div class="pricing-kv"><b>${e(k)}</b><span>${e(v)}</span></div>`).join(''):'<p class="muted">No pricing category is assigned to this customer.</p>';
    document.querySelectorAll('[data-pricing-factor-mode]').forEach(button=>{const active=button.dataset.pricingFactorMode===selectedFactorMode;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active))});
    const formulaBox=byId('pricingFormula'),formulaToggle=byId('togglePricingFormula');
    if(formulaBox){formulaBox.textContent=cat?[formula(cat,selectedPricingFamily,'many',selectedFactorMode,c||quoteCustomer),formula(cat,selectedPricingFamily,'common',selectedFactorMode,c||quoteCustomer),formula(cat,selectedPricingFamily,'rare',selectedFactorMode,c||quoteCustomer),formula(cat,selectedPricingFamily,'fixed',selectedFactorMode,c||quoteCustomer)].join('\n'):'';formulaBox.style.display=pricingFormulaVisible&&cat?'block':'none'}
    if(formulaToggle){formulaToggle.textContent=pricingFormulaVisible?'Hide Formula':'Show Formula';formulaToggle.setAttribute('aria-expanded',String(pricingFormulaVisible));formulaToggle.disabled=!cat}
    renderFuelSetting();fillSelects();renderPricingManualQuote();
  }

  function renderTable(){
    if(!pricingPageVisible()||!byId('pricingRows'))return;
    const search=(byId('pricingModelSearch').value||'').trim().toLowerCase(),material=byId('pricingMaterialFilter').value,showUnpriced=byId('pricingShowUnpriced').checked;
    visibleRows=variants(showUnpriced).filter(row=>(material==='ALL'||row.material===material)&&(!search||row.product.model.toLowerCase().includes(search)||row.material.toLowerCase().includes(search)));
    const c=company(),cat=category(),currencyRule=cat?categoryRule(cat,selectedPricingFamily):null,selectedCurrencies=currencyRule?.currencies||[];byId('pricingSourceCurrencyHeader').textContent=selectedCurrencies.length===0?'Source':selectedCurrencies.length===1?selectedCurrencies[0]:'Highest Selected';
    byId('pricingRows').innerHTML=visibleRows.map((row,index)=>{
      const calc=c&&cat?calculatePrice(row.product.pricesByCurrency||{},row.material,cat,'CHC',{customer:c,stockProductId:row.product.id,rarityBook:row.product.rarityByCurrency||{}}):null;
      return `<tr><td><b>${e(row.product.model)}</b></td><td><span class="pricing-badge ${calc?'ok':'warn'}">${e(row.material)}</span></td><td><span class="pricing-badge">${e(calc?rarityLabel(calc.rarity):'-')}</span></td><td class="num">${calc?`${e(calc.sourceCurrency)} ${n(calc.sourcePrice,2)}`:'-'}</td><td class="num">${calc?cash(calc.baseMyr):'-'}</td><td class="num">${calc?percent(calc.margin):'-'}</td><td class="num">${calc?cash(calc.marginPrice):'-'}</td><td class="num">${calc?cash(calc.withTransport):'-'}</td><td class="num">${calc?cash(calc.beforeFuel):'-'}</td><td class="num">${calc?cash(calc.fuelCharge):'-'}</td><td class="num"><b>${calc?cash(calc.finalPrice):'-'}</b></td><td>${calc?`<button type="button" class="btn green" data-pricing-add="${index}">Add to Quotation</button>`:''}</td></tr>`;
    }).join('')||'<tr><td colspan="12" class="muted">No matching products.</td></tr>';
    const contextText=!c?'Select a customer in Key.':!cat?'Assign a Pricing Category to generate prices.':'Normal pricing uses the highest converted currency and rounds upward to RM10. Fixed pricing uses the Fixed record as the final selling price with no margin, discounts, fuel factor or RM10 rounding.';byId('pricingCount').textContent=`Showing ${visibleRows.length.toLocaleString('en-MY')} variants. ${contextText}`;document.querySelectorAll('[data-pricing-add]').forEach(button=>button.addEventListener('click',()=>addToQuotation(Number(button.dataset.pricingAdd))));
  }

  const CHC_SEAL_ADDONS=[
    {min:1,max:5,sic:250,tc:350},
    {min:8,max:20,sic:300,tc:400},
    {min:32,max:90,sic:500,tc:600},
    {min:120,max:200,sic:800,tc:900}
  ];
  function chcSeriesNumber(model){const m=String(model||'').toUpperCase().match(/\bCHC[SN]?\s*(\d+)\s*-/);return m?Number(m[1]):0}
  function normalizeChcSealFaces(value){
    const raw=String(value||'Car/Cer').trim(),n=raw.toLowerCase().replace(/[\/_-]+/g,' ').replace(/\s+/g,' ').trim();
    if(!n||n==='car cer'||n==='car sic'||n==='ca sic'||n.includes('carbon'))return 'Ca SiC';
    if(n==='sic sic'||n.includes('silicon carbide'))return 'SiC SiC';
    if(n==='tc tc'||n==='tuc tic'||n.includes('tungsten'))return 'TC TC';
    return raw.replace(/[\/]+/g,' ').replace(/\s+/g,' ').trim();
  }
  function chcSealAddon(model,seal,generation='G2'){
    const series=chcSeriesNumber(model),faces=normalizeChcSealFaces(seal),g=CHC_SEAL_ADDONS.find(x=>series>=x.min&&series<=x.max);
    if(!g||faces==='Ca SiC')return 0;
    const generationCode=String(generation||'G2').toUpperCase()==='G1'?'G1':'G2';
    const saved=(secureData.chcSealAddons||[]).find(row=>String(row.generation||row.generation_code||'').toUpperCase()===generationCode&&series>=Number(row.minSeries??row.min_series)&&series<=Number(row.maxSeries??row.max_series));
    if(faces==='SiC SiC')return Number(saved?.sicSicMyr??saved?.sic_sic_myr??g.sic);
    if(faces==='TC TC')return Number(saved?.tcTcMyr??saved?.tc_tc_myr??g.tc);
    return 0;
  }
  function chcSealDescription(seal='Car/Cer',elastomer='Viton'){
    const faces=normalizeChcSealFaces(seal),e=String(elastomer||'Viton').trim()||'Viton';
    const details=[faces==='Ca SiC'?'':faces==='SiC SiC'?'SiC v SiC':faces==='TC TC'?'TC v TC':faces,e&&(faces!=='Ca SiC'||!/^viton$/i.test(e))?e:''].filter(Boolean);
    return details.length?`Mechanical Seal (${details.join(' / ')})`:'Mechanical Seal';
  }
  function applyChcSealAddon(calc,model,options={}){
    if(!calc||calc.fixedPrice)return calc;
    const seal=options.seal??options.keysuite_seal??options.sealFaces??'Car/Cer';
    const elastomer=options.elastomer??options.keysuite_elastomer??'Viton';
    const addon=chcSealAddon(model,seal,options.generation_code||options.generation||'G2'),baseFinal=Number(calc.baseFinalPrice??calc.finalPrice??0);
    return window.KeySuiteComponents.apply({...calc,componentBasePrice:undefined,baseFinalPrice:baseFinal,sealAddon:addon,sealFaces:normalizeChcSealFaces(seal),sealElastomer:String(elastomer||'Viton'),sealDescription:chcSealDescription(seal,elastomer),finalPrice:baseFinal+addon},'CHC',model,{...options,seal,elastomer});
  }

  function motorProductPriceBook(product){return product?.pricesByCurrency||{USD:{MOTOR:Number(product?.priceUsd??product?.price_usd??0)},RMB:{MOTOR:Number(product?.priceRmb??product?.price_rmb??0)},MYR:{MOTOR:Number(product?.priceMyr??product?.price_myr??0)}}}
  function motorProductRarityBook(product){const rarity=normalizeRarity(product?.rarity||'common');return product?.rarityByCurrency||{USD:{MOTOR:rarity},RMB:{MOTOR:rarity},MYR:{MOTOR:rarity}}}
  const positivePrice=(book,currency,key)=>{const value=Number(book?.[currency]?.[key]);return Number.isFinite(value)&&value>0?value:null};
  const normalizedEfficiency=value=>{const m=String(value||'').trim().toUpperCase().replace(/\s+/g,'').match(/^IE([1-5])$/);return m?`IE${m[1]}`:''};
  const efficiencyRank=value=>Number((normalizedEfficiency(value).match(/\d+/)||[])[0]||0);
  function motorCalculationSnapshot(calc={}){
    return {stock_check:calc.stockCheck,source_currency:calc.sourceCurrency,source_price:calc.sourcePrice,currency_multiplier:calc.multiplier,available_candidates:calc.availableCandidates||calc.candidates,fixed_price:!!calc.fixedPrice,rarity:calc.rarity,base_myr:Number(calc.baseMyr||0),margin:Number(calc.margin||0),normal:Number(calc.normal||0),rare:Number(calc.rare||0),transport:Number(calc.transport||0),commission:Number(calc.commission||0),set_discount:Number(calc.setDiscount||0),final_discount:Number(calc.finalDiscount||0),include_commission:calc.includeCommission!==false,include_set_discount:calc.includeSetDiscount!==false,include_final_discount:calc.includeFinalDiscount!==false,include_fuel_charge:calc.includeFuelCharge!==false,fuel_charge:Number(calc.fuelCharge||0),unrounded_price:Number(calc.unroundedPrice||0),calculated_price:Number(calc.finalPrice||0)};
  }
  function motorMatchesSpec(product,{hp,kw,pole,efficiency}){
    const hpMatch=Number(hp)>0&&Math.abs(Number(product?.hp||0)-Number(hp))<.001;
    const kwMatch=Number(kw)>0&&Math.abs(Number(product?.kw??product?.motor_kw??0)-Number(kw))<.001;
    // Older motor rows contain HP only; use the standard HP-to-kW equivalence as a
    // compatibility fallback, never a nearest-size substitution.
    const derivedKwMatch=Number(kw)>0&&Number(product?.hp)>0&&Math.abs(Number(product.hp)*.746-Number(kw))<.06;
    return normalizedEfficiency(product?.efficiencyClass||product?.efficiency_class)===efficiency&&Number(product?.pole||0)===Number(pole)&&((Number(hp)>0&&(hpMatch||kwMatch))||(Number(kw)>0&&(kwMatch||derivedKwMatch)));
  }
  function exactPricedMotor(spec={}){
    const normalized={hp:Number(spec.hp||0),kw:Number(spec.kw||0),pole:Number(spec.pole||2)||2,efficiency:normalizedEfficiency(spec.efficiency)};
    if(!normalized.efficiency||(!(normalized.hp>0)&&!(normalized.kw>0)))return null;
    return (secureData.motorProducts||[]).find(product=>motorMatchesSpec(product,normalized)&&currencyCandidates(motorProductPriceBook(product),motorProductRarityBook(product),'MOTOR','MOTOR').length)||null;
  }
  function applyPumpMotorReplacement(calc,options={},defaultEfficiency='IE3'){
    if(!calc||calc.brandMarginError)return calc;
    const bareShaft=options.bareShaft===true||options.keysuite_bare_shaft===true;
    const selected=String(options.motor_efficiency_class||options.motorEfficiencyClass||options.motor_efficiency||defaultEfficiency).toUpperCase(),included=String(defaultEfficiency||'IE3').toUpperCase();
    const hp=Number(options.motor_hp??options.motorHp),kw=Number(options.motor_kw??options.motorKw);
    const originalHp=Number(options.includedMotorHp??hp),originalKw=Number(options.includedMotorKw??kw);
    const sizeChanged=originalHp>0&&hp>0?Math.abs(originalHp-hp)>.001:
      originalKw>0&&kw>0&&Math.abs(originalKw-kw)>.001;
    if(!bareShaft&&selected===included&&!sizeChanged){const product=exactPricedMotor({hp:options.motor_hp??options.motorHp,kw:options.motor_kw??options.motorKw,pole:options.pole||2,efficiency:included}),candidates=product?currencyCandidates(motorProductPriceBook(product),motorProductRarityBook(product),'MOTOR','MOTOR'):[];return {...calc,motorDetails:{included:true,efficiency:included,hp:options.motor_hp??options.motorHp,kw:options.motor_kw??options.motorKw,pole:options.pole||2,model:product?.model||'',id:product?.id||'',candidates,adjustment:0,missing:!product}};}
    const pole=Number(options.pole||2)||2,customer=options.customer||quotationCustomer(),cat=pricingCategory(options,customer);if((!(hp>0)&&!(kw>0))||!customer||!cat)return null;
    // Each applicable pump list price already includes its series-standard
    // motor. A bare shaft removes that motor's raw Price List cost. Any actual
    // IE substitution removes the included raw cost, then adds the selected
    // motor calculated with the MOTOR pricing rule.
    const motorSpec=(efficiency,hp,kw)=>`${hp>0?`${hp} HP`:`${kw} kW`}, ${pole}-pole ${efficiency}`;
    function pricedMotor(efficiency,hp,kw){
      const matches=(secureData.motorProducts||[]).filter(product=>motorMatchesSpec(product,{hp,kw,pole,efficiency}));
      // Prefer the exact HP record. kW equivalence supports older catalogue records.
      const exact=matches.filter(product=>Math.abs(Number(product.hp)-hp)<.001);
      for(const product of exact.length?exact:matches){
        const motorCalc=calculatePrice(motorProductPriceBook(product),'MOTOR',cat,'MOTOR',{
          ...options,customer,associated_pump_brand_id:calc.pricingBrandId,
          stockProductId:product.id,stockVariant:'SKU',rarityBook:motorProductRarityBook(product),rarity:product.rarity||'common'
        });
        if(motorCalc&&motorCalc.baseMyr>0&&!motorCalc.brandMarginError)return {product,calc:motorCalc};
      }
      return null;
    }
    const includedMatch=pricedMotor(included,originalHp,originalKw);if(!includedMatch)return {...calc,motorPricingError:`Cannot quote: Included motor price is missing for ${motorSpec(included,originalHp,originalKw)}. Update the Motor Price List before using bare-shaft or motor-substitution pricing.`};
    const replacementMatch=bareShaft?includedMatch:pricedMotor(selected,hp,kw);if(!replacementMatch)return {...calc,motorPricingError:`Cannot quote: Replacement motor price is missing for ${motorSpec(selected,hp,kw)}. Update the Motor Price List before quoting this motor substitution.`};
    const includedMotor=includedMatch.product,replacementMotor=replacementMatch.product,includedCalc=includedMatch.calc,replacementCalc=replacementMatch.calc;
    const includedMotorRawPriceMyr=Number(includedCalc.baseMyr||0),includedMotorQuotedPrice=Number(includedCalc.finalPrice||0),replacementMotorRawPriceMyr=bareShaft?0:Number(replacementCalc.baseMyr||0),replacementMotorQuotedPrice=bareShaft?0:Number(replacementCalc.finalPrice||0),preMotorReplacementPrice=Number(calc.finalPrice||0);
    if(options.repriceMotorPackage&&!bareShaft){
      const delta=replacementMotorRawPriceMyr-includedMotorRawPriceMyr;
      const adjusted=calculatePrice({MYR:{[calc.variant]:calc.baseMyr}},calc.variant,cat,calc.family,{
        ...options,customer,convertedSource:true,rarity:calc.rarity,
        sourceCostAdjustmentMyr:delta
      });
      if(!adjusted)return {...calc,motorPricingError:'Cannot resolve the adjusted pump package price.'};
      return {...adjusted,sourceCurrency:calc.sourceCurrency,sourcePrice:calc.sourcePrice,multiplier:calc.multiplier,
        candidates:calc.candidates,availableCandidates:calc.availableCandidates,stockCheck:calc.stockCheck,
        stockAvailable:calc.stockAvailable,stockWarning:calc.stockWarning,motorSourceAdjustment:delta,
        preMotorReplacementPrice,motorReplacement:{
          includedEfficiency:included,selectedEfficiency:selected,requestedHp:hp,requestedKw:kw,pole,
          includedMotorHp:originalHp,includedMotorKw:originalKw,includedMotorId:includedMotor.id,
          includedMotorModel:includedMotor.model,includedMotorRawPriceMyr,includedMotorDeduction:includedMotorRawPriceMyr,
          includedMotorPricingSource:motorCalculationSnapshot(includedCalc),
          replacementMotorId:replacementMotor.id,replacementMotorModel:replacementMotor.model,
          replacementMotorHp:hp,replacementMotorRawPriceMyr,
          replacementMotorPricingSource:motorCalculationSnapshot(replacementCalc),
          includedMotorQuotedPrice,replacementMotorQuotedPrice,barePackageCostMyr:calc.baseMyr-includedMotorRawPriceMyr,
          priceAdjustmentBeforeRounding:adjusted.unroundedPrice-calc.unroundedPrice,
          priceAdjustmentFinal:adjusted.finalPrice-preMotorReplacementPrice
        }};
    }
    if(bareShaft){
      if(usesBarePackageFormula(calc.family)){
        const motorCategoryMargin=Number(cat.productRules?.MOTOR?.margin);
        const completePumpSourceCost=calc.fixedPrice?calc.fixedPackageCost?.baseMyr:calc.baseMyr;
        if(!(completePumpSourceCost>0&&Number.isFinite(completePumpSourceCost)))return {...calc,
          barePricingReview:true,motorPricingError:'Manual review required: no independent complete pump source cost is available.',finalPrice:null};
        if(cat.productRules?.MOTOR?.margin==null||cat.productRules.MOTOR.margin===''||
           !Number.isFinite(motorCategoryMargin)||motorCategoryMargin<0||motorCategoryMargin>=1)return {...calc,
          barePricingReview:true,motorPricingError:'Manual review required: configure a valid MOTOR margin in the applicable Pricing Category.',finalPrice:null};
        return {...calc,motorReplacement:{
          bareShaft:true,approvedBareFormula:true,formulaVersion:50213,includedEfficiency:included,
          motorCategoryMargin,completePumpSourceCost,completePumpCostSource:calc.fixedPackageCost||null,
          requestedHp:hp,requestedKw:kw,pole,includedMotorHp:originalHp,includedMotorKw:originalKw,
          includedMotorId:includedMotor.id,includedMotorModel:includedMotor.model,
          includedMotorPricingSource:motorCalculationSnapshot(includedCalc),includedMotorRawPriceMyr
        }};
      }
      const adjusted=calculatePrice({MYR:{[calc.variant||'CHC']:Number(calc.baseMyr)}},calc.variant||'CHC',cat,calc.family,{...options,customer,pricingMode:calc.pricingMode,rarity:calc.rarity,convertedSource:true,sourceCostAdjustmentMyr:-includedMotorRawPriceMyr});
      // Re-run the pump rule from its adjusted converted source; never subtract a motor retail price.
      if(!adjusted)return {...calc,motorPricingError:'Cannot resolve the pump source for bare-shaft pricing.'};
      Object.assign(adjusted,{stockCheck:calc.stockCheck,stockAvailable:calc.stockAvailable,stockWarning:calc.stockWarning});
      return {...adjusted,availableCandidates:calc.availableCandidates||calc.candidates,candidates:calc.candidates,sourceCurrency:calc.sourceCurrency,sourcePrice:calc.sourcePrice,multiplier:calc.multiplier,baseMyr:calc.baseMyr,motorSourceAdjustment:-includedMotorRawPriceMyr,motorReplacement:{bareShaft:true,pendingCommercialRule:['CHC_G1','CHC_G2','CR','KV'].includes(calc.family)?(calc.fixedPrice?'Fixed MYR':'Stock purchase cost'):undefined,includedEfficiency:included,requestedHp:hp,requestedKw:kw,pole,includedMotorHp:originalHp,includedMotorKw:originalKw,includedMotorId:includedMotor.id,includedMotorModel:includedMotor.model,includedMotorPricingSource:motorCalculationSnapshot(includedCalc),includedMotorRawPriceMyr,priceAdjustmentFinal:adjusted.finalPrice-preMotorReplacementPrice}};
    }
    const higherEfficiency=!bareShaft&&!sizeChanged&&efficiencyRank(selected)>efficiencyRank(included);
    const sameOrLowerSourcePrice=higherEfficiency&&replacementMotorRawPriceMyr<=includedMotorRawPriceMyr+1e-9;
    // Complete-pump motor substitutions use like-for-like quoted motor values:
    // existing pump quote - included motor final + replacement motor final.
    // Bare-shaft pricing retains the historic raw-cost deduction.
    const includedMotorDeduction=bareShaft?includedMotorRawPriceMyr:includedMotorQuotedPrice;
    const priceAdjustmentBeforeRounding=replacementMotorQuotedPrice-includedMotorDeduction,unrounded=Math.max(0,preMotorReplacementPrice+priceAdjustmentBeforeRounding);
    let finalPrice=roundUp10(unrounded),minimumUpgradeStepApplied=false;
    // A genuine higher-efficiency motor with a higher source cost must create a
    // visible quotation change even when both totals land in the same RM10 band.
    if(higherEfficiency&&!sameOrLowerSourcePrice&&finalPrice<=preMotorReplacementPrice){finalPrice=roundUp10(preMotorReplacementPrice+.01);minimumUpgradeStepApplied=true}
    const motorPricingError=sameOrLowerSourcePrice
      ?`Cannot quote: ${selected} motor ${replacementMotor.model} does not have a higher source price than included ${included} motor ${includedMotor.model}. Update the Motor Price List before quoting this efficiency upgrade.`
      :'';
    return {...calc,beforeFuel:Number(calc.beforeFuel??calc.finalPrice)+finalPrice-preMotorReplacementPrice,...(motorPricingError?{motorPricingError}:{}),preMotorReplacementPrice,motorReplacement:{bareShaft,includedEfficiency:included,selectedEfficiency:bareShaft?'':selected,requestedHp:hp,requestedKw:kw,pole,includedMotorId:includedMotor.id,includedMotorModel:includedMotor.model,includedMotorHp:originalHp,includedMotorKw:originalKw,includedMotorRawPriceMyr,includedMotorQuotedPrice,includedMotorDeduction,includedMotorPricingSource:motorCalculationSnapshot(includedCalc),replacementMotorId:bareShaft?'':replacementMotor.id,replacementMotorModel:bareShaft?'':replacementMotor.model,replacementMotorHp:bareShaft?0:Number(replacementMotor.hp||0),replacementMotorRawPriceMyr,replacementMotorQuotedPrice,replacementMotorPricingSource:bareShaft?null:motorCalculationSnapshot(replacementCalc),priceAdjustmentBeforeRounding,priceAdjustmentFinal:finalPrice-preMotorReplacementPrice,minimumUpgradeStepApplied,unroundedPrice:unrounded},unroundedPrice:unrounded,finalPrice};
  }
  function finishBarePumpPrice(calc){
    if(calc?.barePricingReview)return {...calc,finalPrice:null};
    const motor=calc?.motorReplacement;
    if(!motor?.approvedBareFormula)return calc;
    const {completePumpSourceCost,motorCategoryMargin}=motor;
    const completePumpSellingPrice=calc.finalPrice;
    const includedMotorDeduction=motor.includedMotorRawPriceMyr*(1-motorCategoryMargin);
    const calculatedBareSellingPrice=completePumpSellingPrice-includedMotorDeduction;
    const protectedBareSellingPrice=Math.max(calculatedBareSellingPrice,completePumpSourceCost);
    const finalPrice=roundUp10(protectedBareSellingPrice);
    return {...calc,finalPrice,unroundedPrice:protectedBareSellingPrice,beforeFuel:finalPrice-calc.fuelCharge,
      componentBaseBeforeFuel:undefined,
      motorReplacement:{...motor,completePumpSellingPrice,protectedBareSellingPrice,bareRounding:finalPrice-protectedBareSellingPrice,
        completePumpAudit:{
          commercialBeforeFuel:calc.componentBaseBeforeFuel??calc.beforeFuel,
          baseSellingPrice:calc.fixedPrice?calc.finalPrice-(calc.fixedAddon||0):calc.baseFinalPrice??calc.finalPrice
        },
        includedMotorDeduction,calculatedBareSellingPrice,minimumProtectionApplied:protectedBareSellingPrice>calculatedBareSellingPrice,
        finalBareSellingPrice:finalPrice,priceAdjustmentFinal:finalPrice-completePumpSellingPrice}};
  }
  function pumpDefaultMotorEfficiency(hp,normal){const value=Number(hp||0);return value>0&&value<=0.75+1e-9?'IE1':String(normal||'IE3').toUpperCase()}

  function chcPriceIdentity(model,options){
    const generation=String(options.generation_code||options.generation||'G2').toUpperCase()==='G1'?'G1':'G2';
    const text=String(model||'').trim();const requested=String(options.material||options.keysuite_material||'');let material=/CHCN|SS\s*316/i.test(requested)?'CHCN':/CHCS/i.test(requested)||(/SS\s*304/i.test(requested)&&!/Cast Iron|\bCI\b/i.test(requested))?'CHCS':'CHC',base=text;if(/^CHCS\b/i.test(text)){material='CHCS';base=text.replace(/^CHCS\b/i,'CHC')}else if(/^CHCN\b/i.test(text)){material='CHCN';base=text.replace(/^CHCN\b/i,'CHC')}
    const catalogue=generation==='G1'?(secureData.chcG1Products||[]):(secureData.products||[]);
    const product=catalogue.find(p=>String(p.model).toLowerCase()===base.toLowerCase());
    return {generation,material,base,product,family:generation==='G1'?'CHC_G1':'CHC_G2'};
  }
  function findPrice(model,options={}){
    const customer=options.customer||quotationCustomer(),cat=pricingCategory(options,customer);if(!customer)return null;
    const {generation,material,base,product,family:pricingFamily}=chcPriceIdentity(model,options);if(!product)return null;
    const motorHp=Number(options.motor_hp??options.motorHp??product.motor_hp??product.hp),motorKw=Number(options.motor_kw??options.motorKw??product.motor_kw??product.kw),pole=Number(options.pole??product.pole??2)||2;
    const defaultMotorEfficiency=(generation==='G1'?'IE2':'IE3'),selectedMotorEfficiency=defaultMotorEfficiency==='IE1'?'IE1':(normalizedEfficiency(options.motor_efficiency_class||options.motorEfficiencyClass||options.motor_efficiency||defaultMotorEfficiency)||defaultMotorEfficiency);
    // Pump price records are complete packages: C4/G1 includes IE2 and C6/G2
    // includes IE3. Only a non-standard IE class uses MOTOR substitution.
    const rawCalc=calculatePrice(product.pricesByCurrency||{},material,cat,pricingFamily,{...options,customer,stockProductId:product.id,rarityBook:product.rarityByCurrency||{}});
    const catalogueMotor=generation==='G1'?window.KeySuiteCHCG1ProductData?.byModel?.(product.model):null;
    const equipment=generation==='G1'?options.chc_g1_motor:options.chc_g2_motor;
    const includedHp=catalogueMotor?.hp??equipment?.originalHp??product.motor_hp??product.hp;
    const includedKw=catalogueMotor?.kw??equipment?.originalKw??product.motor_kw??product.kw;
    const replacedCalc=applyPumpMotorReplacement(rawCalc,{
      ...options,customer,category:cat,motor_hp:motorHp,motor_kw:motorKw,pole,
      motor_efficiency_class:selectedMotorEfficiency,includedMotorHp:includedHp,includedMotorKw:includedKw,
      repriceMotorPackage:true
    },defaultMotorEfficiency);
    const calc=finishBarePumpPrice(applyChcSealAddon(replacedCalc,base,{...options,generation_code:generation}));
    const seal=options.seal??options.keysuite_seal??options.sealFaces??'Car/Cer',elastomer=options.elastomer??options.keysuite_elastomer??'Viton';
    const sourceExtra={seal_faces:normalizeChcSealFaces(seal),seal_elastomer:String(elastomer||'Viton'),seal_addon_myr:Number(calc?.sealAddon||0),base_final_price:Number(calc?.baseFinalPrice||calc?.finalPrice||0),seal_description:calc?.sealDescription,default_motor_efficiency_class:defaultMotorEfficiency,selected_motor_efficiency_class:selectedMotorEfficiency,motor_hp:motorHp,motor_kw:motorKw,motor_pole:pole,bare_shaft:!!(options.bareShaft||options.keysuite_bare_shaft),package_price_includes_motor:true,...(calc?.motorReplacement?{motor_replacement:calc.motorReplacement}: {})};
    sourceExtra.generation_code=generation;
    if(equipment)sourceExtra[generation==='G1'?'chc_g1_motor':'chc_g2_motor']=equipment;
    return calc?{product,material,rarity:calc.rarity,calc,category:cat,customer,family:'CHC',sourceExtra}:null;
  }
  function chcPriceProblem(model,options={}){
    const generation=String(options.generation_code||options.generation||'G2').toUpperCase()==='G1'?'G1':'G2',catalogue=generation==='G1'?(secureData.chcG1Products||[]):(secureData.products||[]),text=String(model||'').trim().replace(/^CHCS\b/i,'CHC').replace(/^CHCN\b/i,'CHC'),product=catalogue.find(row=>String(row.model||'').toLowerCase()===text.toLowerCase());
    if(!product)return `Pump price not found: ${model}.`;
    const material=/^CHCS\b/i.test(String(model))?'CHCS':/^CHCN\b/i.test(String(model))?'CHCN':'CHC',pumpCandidates=currencyCandidates(product.pricesByCurrency||{},product.rarityByCurrency||{},material,generation==='G1'?'CHC_G1':'CHC_G2');
    if(!pumpCandidates.length)return `Pump price not found: ${model} (${material}).`;
    const included=generation==='G1'?'IE2':'IE3',hp=Number(options.motor_hp??options.motorHp??product.motor_hp??product.hp),kw=Number(options.motor_kw??options.motorKw??product.motor_kw??product.kw),pole=Number(options.pole??product.pole??2)||2,eff=normalizedEfficiency(options.motor_efficiency_class||options.motorEfficiencyClass||options.motor_efficiency||included)||included;
    if(options.bareShaft||options.keysuite_bare_shaft)return `Included motor price not found for bare-shaft deduction: ${kw>0?`${kw} kW / `:''}${hp>0?`${hp} HP / `:''}${pole}P / ${included}.`;
    if(eff===included)return 'CHC package pricing is unavailable for this customer or Category Pricing Rule.';
    return `Motor replacement price not found: ${kw>0?`${kw} kW / `:''}${hp>0?`${hp} HP / `:''}${pole}P / ${included} or ${eff}.`;
  }

  function crModelIdentity(model){
    const raw=String(model||'').trim(),material=/^CRS\b/i.test(raw)?'CRS':/^CRN\b/i.test(raw)?'CRN':'CR',base=raw.replace(/^CR[SN]?\b/i,'CR');
    return {raw,material,base};
  }
  function crMaterialDescription(material='CR',seal='Car / Sic',elastomer='Viton'){
    const code=String(material||'CR').trim().toUpperCase(),construction=code==='CRN'?'SS316':code==='CRS'?'SS304':'SS304 (Cast Iron Connection)';
    return `${construction} / ${chcSealDescription(seal,elastomer)}`;
  }
  function crDescription(model,product={},options={}){
    const identity=crModelIdentity(model),bare=options.bareShaft===true||options.keysuite_bare_shaft===true,hp=Number(options.motor_hp??options.motorHp??product.motor_hp??product.hp),pole=Number(options.pole??product.pole??2)||2,efficiency=normalizedEfficiency(options.motor_efficiency_class||options.motorEfficiencyClass||'IE3')||'IE3';
    const voltage=Number(options.motor_voltage||415)||415,phase=String(options.motor_phase||'3Ph'),frequency=Number(options.frequency_hz||50)||50,connection=String(options.connection||product.connection||'-');
    return [`B.G.Reich Vertical Multistage Pump Model: ${identity.raw||identity.base}`,bare?'(Bare shaft pump only)':`c/w\t${hp>0?(Number(hp.toFixed(2))):'-'}HP ${pole}Pole ${efficiency} Motor (${voltage}V / ${phase} / ${frequency}Hz)`,`Suction & Discharge: ${window.KeySuiteQuotationDescription?.connectionText(connection,options.connectionType||options.keysuite_connection_type,options.suction_dn,options.discharge_dn)||connection}`,`Material: ${crMaterialDescription(identity.material,options.seal||options.keysuite_seal,options.elastomer||options.keysuite_elastomer)}`].join('\n');
  }
  function crLegacyPriceModel(model){
    return String(model||'').replace(/^CR\s+155-(\d+)0(?=-|$)/i,(_,stage)=>`CR 155-${stage}`);
  }
  function crSealGroup(model){const series=Number((String(model||'').match(/^CR\s+(\d+)/i)||[])[1]||0);if(series<=5)return 'CR 1 to CR 5';if(series<=20)return 'CR 8 to CR 20';if(series<=90)return 'CR 32 to CR 90';if(series<=200)return 'CR 120to 200';return 'CR 320'}
  function crSealAddon(model,seal){
    const normalized=String(seal||'Car / Sic').toLowerCase().replace(/[^a-z0-9]+/g,'');
    const wanted=normalized.includes('tungsten')||normalized.includes('tctc')||normalized.includes('tuctic')||normalized.includes('tuctuc')?'tctc':normalized.includes('sicsic')||normalized.includes('siliconsilicon')?'sicsic':'carsic';
    const rows=secureData.crSealAddons?.length?secureData.crSealAddons:(window.KeySuiteCRPriceData?.seals||[]),row=rows.find(item=>{const key=String(item.material||'').toLowerCase().replace(/[^a-z0-9]+/g,'');return wanted==='tctc'?key.includes('tctc')||key.includes('tuctic')||key.includes('tungsten'):wanted==='sicsic'?key.includes('sicsic')||key.includes('silicon'):key.includes('carsic')||key.includes('carbon')});
    return Number(row?.prices?.[crSealGroup(model)]||0);
  }
  function crPriceIdentity(model,options){
    const requestedMaterial=String(options.material||options.keysuite_material||'').toUpperCase(),identity=crModelIdentity(['CRS','CRN'].includes(requestedMaterial)?String(model).replace(/^CR[SN]?\b/i,requestedMaterial):model),catalogue=(secureData.crProducts?.length?secureData.crProducts:(window.KeySuiteCRPriceData?.models||[]));
    const lookup=[identity.base,crLegacyPriceModel(identity.base)].map(value=>String(value).toLowerCase());
    const product=catalogue.find(row=>lookup.includes(String(row.model||'').toLowerCase()));
    return {identity,product};
  }
  function findCrPrice(model,options={}){
    const customer=options.customer||quotationCustomer(),cat=pricingCategory(options,customer);if(!customer||!cat)return null;
    const {identity,product}=crPriceIdentity(model,options);if(!product)return null;
    const rawCalc=calculatePrice(product.pricesByCurrency||{},identity.material,cat,'CR',{...options,customer,stockProductId:product.id,rarityBook:product.rarityByCurrency||{}});if(!rawCalc)return null;
    const seal=options.seal??options.keysuite_seal??'Car / Sic';
    const priced=priceVerticalPackage(rawCalc,product,'CR',identity.base,crSealAddon(identity.base,seal),{...options,customer,category:cat});
    if(!priced)return null;
    return {product,material:identity.material,variant:identity.material,rarity:priced.calc.rarity,calc:priced.calc,category:cat,customer,family:'CR',
      sourceExtra:{technical_model:identity.base,price_model:product.model,material_description:crMaterialDescription(identity.material,priced.source.seal_faces,priced.source.seal_elastomer),...priced.source}};
  }
  function priceVerticalPackage(rawCalc,product,family,baseModel,sealAddon,options={}){
    const hp=Number(options.motor_hp??options.motorHp??product.motor_hp??product.hp),kw=Number(options.motor_kw??options.motorKw??product.motor_kw??product.kw),pole=Number(options.pole??product.pole??2)||2,defaultMotorEfficiency='IE3',selectedMotorEfficiency=normalizedEfficiency(options.motor_efficiency_class||options.motorEfficiencyClass||defaultMotorEfficiency)||defaultMotorEfficiency;
    const crMotor=options.cr_motor;
    const motorCalc=applyPumpMotorReplacement(rawCalc,{...options,motor_hp:hp,motor_kw:kw,pole,
      motor_efficiency_class:selectedMotorEfficiency,includedMotorHp:crMotor?.includedHp??product.motor_hp??product.hp,
      includedMotorKw:crMotor?.includedKw??product.motor_kw??product.kw,repriceMotorPackage:true},defaultMotorEfficiency);if(!motorCalc)return null;
    const seal=options.seal??options.keysuite_seal??'Car / Sic',elastomer=options.elastomer??options.keysuite_elastomer??'Viton',addon=motorCalc.fixedPrice?0:sealAddon,calc=finishBarePumpPrice(window.KeySuiteComponents.apply({...motorCalc,baseFinalPrice:Number(motorCalc.finalPrice||0),sealAddon:addon,sealDescription:chcSealDescription(seal,elastomer),finalPrice:Number(motorCalc.finalPrice||0)+addon},family,baseModel,{...options,seal,elastomer}));
    return {calc,source:{seal_faces:String(seal),seal_elastomer:String(elastomer),seal_addon_myr:addon,seal_description:calc.sealDescription,default_motor_efficiency_class:defaultMotorEfficiency,selected_motor_efficiency_class:selectedMotorEfficiency,motor_hp:hp,motor_kw:kw,motor_pole:pole,bare_shaft:!!(options.bareShaft||options.keysuite_bare_shaft),package_price_includes_motor:true,...(crMotor?{cr_motor:{includedHp:crMotor.includedHp,includedKw:crMotor.includedKw}}:{}),...(calc.motorReplacement?{motor_replacement:calc.motorReplacement}:{})}};
  }
  function buildCrAssemblyItem(model,options={}){
    const found=findCrPrice(model,{...options,pricingMode:'assembly'});if(!found)return null;const shown=String(model||found.product.model),bare=!!(options.bareShaft||options.keysuite_bare_shaft);
    return {model:shown,description:crDescription(shown,found.product,{...options,bareShaft:bare}),qty:1,unitPrice:found.calc.finalPrice,pricingSource:sourceSnapshot(found),productFamily:'CR',assemblyLevel:bare?'PUMPSET_COMPONENT':'COMPLETE_PUMPSET',assemblySection:bare?'pump':'pumpset'};
  }

  function kvMaterialDescription(material='KV'){
    const code=String(material||'KV').trim().toUpperCase();
    return (window.KeySuiteKVV50026?.materials||{})[code]||window.KeySuiteKVV50026?.materials?.KV||'Stainless Steel 304 / Mechanical Seal';
  }
  function kvAddonPrice(seal='Carbon V Silicon Carbide (Ca SiC)',elastomer='Viton'){
    const row=secureData.kvAddonPricing||{},faces=normalizeChcSealFaces(seal),ring=String(elastomer||'Viton').trim().toUpperCase();
    const materialAddon=faces==='TC TC'?Number(row.material_tctc||0):faces==='SiC SiC'?Number(row.material_sicsic||0):0;
    const oringAddon=ring==='EPDM'?Number(row.oring_epdm||0):ring==='NBR'?Number(row.oring_nbr||0):0;
    return {materialAddon,oringAddon,total:materialAddon+oringAddon};
  }
  function kvDescription(model,product={},options={}){
    const bare=options.bareShaft===true||options.keysuite_bare_shaft===true,hp=Number(options.motor_hp??options.motorHp??product.motor_hp??product.hp),pole=Number(options.pole??product.pole??2)||2,efficiency=normalizedEfficiency(options.motor_efficiency_class||options.motorEfficiencyClass||'IE3')||'IE3',voltage=Number(options.motor_voltage||415)||415,phase=String(options.motor_phase||'3Ph'),frequency=Number(options.frequency_hz||50)||50,connection=String(options.connection||product.connection||'-');
    const variant=String(options.material||options.keysuite_material||'KV').toUpperCase();
    const quoteMaterials={KVC:'SS304 (Cast Iron Connection)',KV:'SS304',KVN:'SS316',KVD:'Duplex 2205',KVSD:'Duplex 2507'};
    const verifiedPole=Number(options.pole??product.pole);
    const verifiedEff=normalizedEfficiency(options.motor_efficiency_class||options.motorEfficiencyClass||product.motor_efficiency_class);
    const verifiedVoltage=Number(options.motor_voltage??product.motor_voltage);
    const verifiedPhase=options.motor_phase||product.motor_phase;
    const verifiedFrequency=Number(options.frequency_hz??product.frequency_hz);
    const verifiedElectrical=[verifiedVoltage>0?`${verifiedVoltage}V`:'',verifiedPhase,verifiedFrequency>0?`${verifiedFrequency}Hz`:''].filter(Boolean);
    const catalogueMotor=[hp>0?`${hp}HP`:'',verifiedPole>0?`${verifiedPole}Pole`:'',verifiedEff,'Motor'].filter(Boolean).join(' ');
    const motor=options.catalogueOnly||product.catalogueOnly
      ? (hp>0?`c/w\t${catalogueMotor}${verifiedElectrical.length?' ('+verifiedElectrical.join(' / ')+')':''}`:'')
      : `c/w\t${hp>0?(Number(hp.toFixed(2))):'-'}HP ${pole}Pole ${efficiency} Motor (${voltage}V / ${phase} / ${frequency}Hz)`;
    const connectionSides=connection.split(/\s+[x×]\s+/i);
    const suction=options.suction_dn||product.suction_dn||connectionSides[0];
    const discharge=options.discharge_dn||product.discharge_dn||connectionSides[1]||connectionSides[0];
    return [`B.G.Reich Vertical Multistage Pump Model: ${String(model||product.model||'KV')}`,bare?'(Bare shaft pump only)':motor,`Suction & Discharge: ${window.KeySuiteQuotationDescription?.connectionText(connection,options.connectionType||options.keysuite_connection_type,suction,discharge)||suction+' x '+discharge}`,`Material: ${quoteMaterials[variant]||quoteMaterials.KV} / ${chcSealDescription(options.seal||options.keysuite_seal,options.elastomer||options.keysuite_elastomer)}`].filter(Boolean).join('\n');
  }
  function kvPriceIdentity(model,options){
    const catalogue=secureData.kvProducts?.length?secureData.kvProducts:(window.KeySuiteKVPriceData?.models||[]),rawModel=String(model||'').trim(),wanted=rawModel.replace(/^(?:KVC|KVN|KVSD|KVD|KV)\b/i,'KV').toLowerCase(),product=catalogue.find(row=>String(row.model||'').trim().toLowerCase()===wanted);
    const material=String(options.material||options.keysuite_material||rawModel.match(/^(KVC|KVN|KVSD|KVD|KV)\b/i)?.[1]||'KV').toUpperCase(),variant=['KVC','KV','KVN','KVD','KVSD'].includes(material)?material:'KV';
    return {product,variant};
  }
  function findKvPrice(model,options={}){
    const customer=options.customer||quotationCustomer(),cat=pricingCategory(options,customer);if(!customer||!cat)return null;
    const {product,variant}=kvPriceIdentity(model,options);if(!product)return null;
    const rawCalc=calculatePrice(product.pricesByCurrency||{},variant,cat,'KV',{...options,customer,stockProductId:product.id,rarityBook:product.rarityByCurrency||{}});if(!rawCalc)return null;
    const catalogueOnly=product.catalogueOnly===true;
    if(catalogueOnly&&(options.bareShaft||options.keysuite_bare_shaft))return null;
    const hp=Number(options.motor_hp??options.motorHp??product.motor_hp??product.hp),kw=Number(options.motor_kw??options.motorKw??product.motor_kw??product.kw),pole=Number(options.pole??product.pole??2)||2,defaultMotorEfficiency='IE3',selectedMotorEfficiency=normalizedEfficiency(options.motor_efficiency_class||options.motorEfficiencyClass||defaultMotorEfficiency)||defaultMotorEfficiency;
    const motorCalc=catalogueOnly?rawCalc:applyPumpMotorReplacement(rawCalc,{...options,customer,category:cat,motor_hp:hp,motor_kw:kw,pole,motor_efficiency_class:selectedMotorEfficiency},defaultMotorEfficiency);if(!motorCalc)return null;
    const seal=options.seal||options.keysuite_seal||'Carbon V Silicon Carbide (Ca SiC)',elastomer=options.elastomer||options.keysuite_elastomer||'Viton',addons=motorCalc.fixedPrice?{materialAddon:0,oringAddon:0,total:0}:kvAddonPrice(seal,elastomer),calc=finishBarePumpPrice({...motorCalc,baseFinalPrice:Number(motorCalc.finalPrice||0),kvMaterialAddon:addons.materialAddon,kvOringAddon:addons.oringAddon,finalPrice:Number(motorCalc.finalPrice||0)+addons.total});
    const motorSource=catalogueOnly?{}:{default_motor_efficiency_class:defaultMotorEfficiency,selected_motor_efficiency_class:selectedMotorEfficiency,motor_pole:pole};
    return {product,material:variant,variant,rarity:calc.rarity,calc,category:cat,customer,family:'KV',sourceExtra:{technical_model:product.model,price_model:product.model,material_variant:variant,material_description:kvMaterialDescription(variant),seal_faces:String(seal),seal_elastomer:String(elastomer),kv_material_addon_myr:addons.materialAddon,kv_oring_addon_myr:addons.oringAddon,base_final_price:calc.baseFinalPrice,...motorSource,motor_hp:hp,motor_kw:kw,bare_shaft:!!(options.bareShaft||options.keysuite_bare_shaft),package_price_includes_motor:true,...(calc.motorReplacement?{motor_replacement:calc.motorReplacement}:{})}};
  }
  function buildKvAssemblyItem(model,options={}){
    const found=findKvPrice(model,{...options,pricingMode:'assembly'});if(!found)return null;const shown=String(model||found.product.model),bare=!!(options.bareShaft||options.keysuite_bare_shaft);
    return {model:shown,description:kvDescription(shown,found.product,{...options,bareShaft:bare}),qty:1,unitPrice:found.calc.finalPrice,pricingSource:sourceSnapshot(found),productFamily:'KV',assemblyLevel:bare?'PUMPSET_COMPONENT':'COMPLETE_PUMPSET',assemblySection:bare?'pump':'pumpset'};
  }


  function normalizeBfiPriceIdentity(model,phase=''){
    const raw=String(model||'').trim(),tail=(raw.match(/[TE]+$/i)||[''])[0],suffix=/E/i.test(tail)?'E':(/T/i.test(tail)?'T':'');
    const material=/^BFIN\b/i.test(raw)?'SS316':'SS304',withoutVariant=raw.replace(/^BFIN\b/i,'BFI');
    const base=tail?withoutVariant.slice(0,-tail.length).trim():withoutVariant;
    const requested=suffix==='E'||suffix==='T'?'3Ph':(String(phase||'').trim()||'3Ph');
    return {raw,base,suffix,material,phase:requested==='1Ph'?'1Ph':'3Ph'};
  }
  function bfiCatalogueIdentity(model,phase,options){
    const identity=normalizeBfiPriceIdentity(model,phase);
    if(/316|BFIN/i.test(String(options.material||options.keysuite_material||options.material_variant||'')))identity.material='SS316';
    const wanted=identity.base.toLowerCase(),catalogue=(secureData.bfiProducts&&secureData.bfiProducts.length)?secureData.bfiProducts:(window.KeySuiteBFIProductData?.models||[]);
    const product=catalogue.find(p=>String(p.id||'').toLowerCase()===String(identity.raw||'').toLowerCase()||String(p.id||'').toLowerCase()===wanted||String(p.model||'').toLowerCase()===wanted);
    const available=Array.isArray(product?.phases)&&product.phases.length?product.phases:['1Ph','3Ph'];
    const priceBook=(identity.material==='SS316'?product?.bfinPricesByCurrency:product?.pricesByCurrency)||{};
    const rarityBook=(identity.material==='SS316'?product?.bfinRarityByCurrency:product?.rarityByCurrency)||{};
    return {identity,product,available,priceBook,rarityBook};
  }
  function bfiPriceStatus(model,phase='3Ph',options={}){
    const customer=options.customer||quotationCustomer(),cat=pricingCategory(options,customer);
    const {identity,product,available,priceBook,rarityBook}=bfiCatalogueIdentity(model,phase,options);
    if(!customer)return {ok:false,reason:'NO_CUSTOMER',identity};
    if(!cat)return {ok:false,reason:'NO_CATEGORY',identity,customer};
    if(!product)return {ok:false,reason:'MODEL_NOT_FOUND',identity,customer,category:cat};
    const variant=available.includes(identity.phase)?identity.phase:(available.includes('3Ph')?'3Ph':available[0]);
    const allCandidates=currencyCandidates(priceBook,rarityBook,variant,'BFI');
    if(!allCandidates.length&&!categoryRule(cat,'BFI').currencies.includes('STOCK'))return {ok:false,reason:'NO_SOURCE_PRICE',identity,product,variant,customer,category:cat,priceBook,rarityBook,allCandidates:[],allowedCurrencies:[]};
    const rule=categoryRule(cat,'BFI'),allowedCurrencies=[...new Set(rule.currencies||[])],allowed=new Set(allowedCurrencies),fixedCandidates=String(options.rarity||'').toLowerCase()==='fixed'?allCandidates:allCandidates.filter(row=>row.rarity==='fixed'),allowedCandidates=fixedCandidates.length?fixedCandidates:allCandidates.filter(row=>allowed.has(row.currency));
    if(!allowed.has('STOCK')&&!fixedCandidates.length&&(!allowed.size||!allowedCandidates.length))return {ok:false,reason:'CURRENCY_NOT_ENABLED',identity,product,variant,customer,category:cat,allCandidates,allowedCurrencies,allowedCandidates};
    return {ok:true,reason:'OK',identity,product,variant,customer,category:cat,priceBook,rarityBook,allCandidates,allowedCurrencies,allowedCandidates,fixedCandidates};
  }
  function bfiPriceProblem(model,phase='3Ph',options={}){
    const status=bfiPriceStatus(model,phase,options);if(status.ok)return '';
    const label=status.product?.model||status.identity?.base||String(model||'BFI'),variant=status.variant||status.identity?.phase||phase;
    const priceSeries=status.identity?.material==='SS316'?'BFIN':'BFI';
    if(status.reason==='NO_SOURCE_PRICE')return `No positive ${priceSeries} source price is entered for ${label.replace(/^BFI\b/i,priceSeries)} (${variant}). Enter MYR, USD or RMB under Key → Price List → BFI / BFIN.`;
    if(status.reason==='CURRENCY_NOT_ENABLED'){
      const priced=(status.allCandidates||[]).map(row=>row.currency).join(', ')||'none',enabled=(status.allowedCurrencies||[]).join(', ')||'none';
      return `${priceSeries} source price exists for ${label.replace(/^BFI\b/i,priceSeries)} (${variant}) in: ${priced}. This customer's BFI Category Pricing currently enables: ${enabled}. Enable at least one priced currency under Key → Category Pricing → BFI.`;
    }
    if(status.reason==='NO_CATEGORY')return 'This customer has no Pricing Category assigned for BFI pricing.';
    if(status.reason==='MODEL_NOT_FOUND')return `BFI price model could not be matched for ${String(model||'')}.`;
    return 'BFI pricing is unavailable for the selected customer.';
  }
  function findBfiPrice(model,phase='3Ph',options={}){
    const status=bfiPriceStatus(model,phase,options);if(!status.ok)return null;
    const {product,variant,customer,category:cat}=status,baseCalc=calculatePrice(status.priceBook||{},variant,cat,'BFI',{...options,customer,stockProductId:product.id,stockVariant:(status.identity.material==='SS316'?'BFIN:':'BFI:')+variant,rarityBook:status.rarityBook||{}}),defaultMotorEfficiency=pumpDefaultMotorEfficiency(options.motor_hp??product.motor_hp,variant==='1Ph'?'IE1':'IE2'),selectedMotorEfficiency=defaultMotorEfficiency==='IE1'?'IE1':String(options.motor_efficiency_class||options.motorEfficiencyClass||options.motor_efficiency||defaultMotorEfficiency).toUpperCase(),calc=applyPumpMotorReplacement(baseCalc,{...options,customer,category:cat,motor_hp:Number((options.motor_hp??product.motor_hp)||0),pole:Number(options.pole||2),motor_efficiency_class:selectedMotorEfficiency},defaultMotorEfficiency);
    const pumpMaterial=/316/.test(String(options.material||status.identity?.material||''))?'SS316':'SS304';
    return calc?{product,material:pumpMaterial,variant,rarity:calc.rarity,calc,category:cat,customer,family:'BFI',sourceExtra:{motor_phase:variant,pump_material:pumpMaterial,material_variant:pumpMaterial==='SS316'?'BFIN':'BFI',bfi_identity_suffix:status.identity?.suffix||'',default_motor_efficiency_class:defaultMotorEfficiency,selected_motor_efficiency_class:selectedMotorEfficiency,motor_hp:Number((options.motor_hp??product.motor_hp)||0),motor_pole:Number(options.pole||2),...(calc.motorReplacement?{motor_replacement:calc.motorReplacement}: {})}}:null;
  }

  // Diagnostics only: use the existing shared engine, including its fixed-price bypass.
  function bgfPriceProblem(model,found){
    const customer=quotationCustomer(),cat=categoryForCustomer(customer),product=(window.KeySuiteBGF?.models?.()||secureData.bgfProducts||[]).find(p=>p.id===model||p.model===model);
    if(!product)return 'Pricing lookup error: BGF model was not found.';
    if(!customer)return 'Select a quotation pricing customer.';
    if(found?.calc?.fixedPrice)return Number.isFinite(found.calc.finalPrice)&&found.calc.finalPrice>0?'':'Pricing lookup error: invalid fixed-price result.';
    if(!cat)return 'No pricing category is assigned to the quotation customer.';
    if(!cat.productRules?.BGF)return 'The assigned pricing category has no BGF pricing rules.';
    const rule=categoryRule(cat,'BGF');
    if(!rule.currencies?.length)return 'No source currency is enabled in the BGF category rules.';
    if(found?.calc?.sourceCurrency!=='STOCK'&&!rule.currencies.some(c=>Number(product['price_'+c.toLowerCase()])>0))return 'No positive model price is saved in the enabled BGF currencies: '+rule.currencies.join(', ')+'.';
    if(!(rule.margin>0))return 'The BGF category margin is missing or 0%.';
    if(!found?.calc||!Number.isFinite(found.calc.finalPrice)||found.calc.finalPrice<=0)return 'Pricing lookup error: the configured source could not produce a valid price. Check currency conversion and pricing settings.';
    return quoteBlockReason(found.calc);
  }
  function findBgfPrice(model,options={}){
    const customer=options.customer||quotationCustomer(),cat=pricingCategory(options,customer);
    const product=(window.KeySuiteBGF?.models?.()||secureData.bgfProducts||[]).find(p=>[p.id,p.model].some(v=>String(v).toLowerCase()===String(model).toLowerCase()));
    if(!product||!customer)return null;
    const book={},rarity={};for(const c of ['USD','RMB','MYR']){book[c]={BGF:Number(product['price_'+c.toLowerCase()]||0)};rarity[c]={BGF:product['rarity_'+c.toLowerCase()]||'common'};}
    const calc=calculatePrice(book,'BGF',cat,'BGF',{...options,customer,stockProductId:product.id,stockVariant:'SKU',rarityBook:rarity});
    return calc?{product,material:'BGF',variant:'BGF',calc,category:cat,customer,family:'BGF'}:null;
  }
  function findGPrice(model,options={}){
    return findCloseCoupledPrice('G',model,options);
  }
  function findCloseCoupledPrice(family,model,options={}){
    const customer=options.customer||quotationCustomer(),cat=pricingCategory(options,customer);
    const catalogue=family==='G'?(window.KeySuiteG?.models?.()||secureData.gProducts||[]):window.KeySuiteBC?.models(family)||[];
    const product=catalogue.find(p=>[p.id,p.model].some(v=>String(v).toLowerCase()===String(model).toLowerCase()));
    if(!product||!customer||!cat)return null;
    const variant=product.phase==='1Ph'?'M':'T',book={},rarity={};
    for(const cur of ['USD','RMB','MYR']){book[cur]={[variant]:Number(product['price_'+cur.toLowerCase()]||0)};rarity[cur]={[variant]:product['rarity_'+cur.toLowerCase()]||'many'}}
    const calc=calculatePrice(book,variant,cat,family,{...options,customer,stockProductId:product.id,rarityBook:rarity});
    const sourceExtra=family==='G'?undefined:{
      motor_efficiency_assumption:'IE1',motor_phase:product.phase,motor_hp:product.hp,motor_kw:product.kw,
      motor_pole:product.pole,material_description:product.material
    };
    return calc?{product,material:variant,variant,calc,category:cat,customer,family,sourceExtra}:null;
  }
  function gPriceProblem(model,found){
    const customer=quotationCustomer(),cat=categoryForCustomer(customer);
    const product=(window.KeySuiteG?.models?.()||secureData.gProducts||[]).find(p=>p.id===model||p.model===model);
    if(!product)return 'G model not found.';
    if(!customer)return 'Select a quotation pricing customer.';
    if(found?.calc?.fixedPrice)return Number(found.calc.finalPrice)>0?'':'Invalid G fixed price.';
    if(!cat?.productRules?.G)return 'The assigned pricing category has no G pricing rule.';
    const rule=categoryRule(cat,'G');
    if(!rule.currencies?.some(c=>Number(product['price_'+c.toLowerCase()])>0))return 'No positive G source price is saved in the enabled currencies.';
    if(!(rule.margin>0))return 'G category margin is missing or 0%.';
    if(!found?.calc||!(found.calc.finalPrice>0))return 'G price cannot be calculated with current settings.';
    return quoteBlockReason(found.calc);
  }
  function findGwsPrice(model,pressure,options={}){
    const customer=options.customer||quotationCustomer(),cat=pricingCategory(options,customer);if(!customer)return null;
    const wanted=String(model||'').toLowerCase(),product=(secureData.gwsProducts||[]).find(p=>String(p.id).toLowerCase()===wanted||String(p.model).toLowerCase()===wanted);if(!product)return null;
    const calc=calculatePrice(product.pricesByCurrency||{},'SKU',cat,'GWS',{...options,customer,stockProductId:product.id,rarityBook:product.rarityByCurrency||{}});return calc?{product,material:'SKU',variant:'SKU',rarity:calc.rarity,calc,category:cat,customer,family:'GWS'}:null;
  }

  function findAutoGwsTank(sizeLitres,minimumPressureBar=0,options={}){
    const customer=options.customer||quotationCustomer(),cat=pricingCategory(options,customer);if(!customer||!cat)return null;
    const size=Number(sizeLitres),minimum=Math.max(0,Number(minimumPressureBar)||0);
    const candidates=(secureData.gwsProducts||[]).filter(product=>Number(product.sizeLitres||0)===size&&Number(product.pressureBar||0)>minimum+1e-9).sort((a,b)=>Number(a.pressureBar||0)-Number(b.pressureBar||0)||String(a.seriesCode||'').localeCompare(String(b.seriesCode||'')));
    for(const product of candidates){const found=findGwsPrice(product.id,null,{...options,customer,category:cat});if(found)return found}
    return null;
  }

  function findBaseplatePrice(configuration={},options={}){
    const customer=options.customer||quotationCustomer(),cat=pricingCategory(options,customer);if(!customer||!cat)return null;
    const config={...(configuration||{})},family=['ISO','HSC'].includes(String(config.family).toUpperCase())?String(config.family).toUpperCase():'ES',raw=window.KeySuiteBaseplate?.calculateCost?.({...config,family});if(!raw?.available||!(Number(raw.total)>0))return null;
    const tankConfig=config.engineProductId?window.KeySuiteEngine?.getTankAccessory(config.engineProductId,config.tankSizeOverride):{amount:0};
    const tank=tankConfig?.amount??null;
    const fixedTank=normalizeRarity(tankConfig?.rarity)==='fixed';
    const total=Number(raw.total)+(fixedTank?0:accessoryRarityCost(tank??0,tankConfig?.rarity,cat,'BASEPLATE','many'));
    const calc=calculateManual(total,'MYR','many',cat,'BASEPLATE',{...options,sourceAccessory:fixedTank?tankConfig:null,customer,pricingMode:options.pricingMode||'quotation'});if(!calc)return null;
    const frame=config.frame??config.baseplateFrame??'',label=frame?`${family} Baseplate Frame ${frame}`:`${family} Baseplate`;
    return {product:{id:`BASEPLATE-${family}`,model:label},material:'BASEPLATE',variant:family,calc,category:cat,customer,family:'BASEPLATE',sourceExtra:{configuration:{...config,family},raw_cost_myr:total,baseplate_frame:frame,source_price_book:`${family} Baseplate`,
      ...(config.engineProductId?{fabrication_cost_myr:Number(raw.total),tank_cost_myr:tank??null,incomplete_baseplate_cost:tank==null}:{})}};
  }

  function sourceSnapshot(found){const stock=found.calc.availableCandidates?.find(row=>row.currency==='STOCK');return {available_candidates:stock?found.calc.availableCandidates:null,stock_check:found.calc.stockCheck??null,...(found.calc.stockAvailable!=null?{stock_available:found.calc.stockAvailable}:{}),...(found.calc.stockWarning?{stock_warning:found.calc.stockWarning}:{}),fixed_price:!!found.calc.fixedPrice,fixed_addon_myr:found.calc.fixedAddon||0,fixed_addon_label:found.calc.fixedAddonLabel,source_accessory_adjustment:found.calc.sourceAccessoryAdjustment||0,pricing_brand_id:found.calc.pricingBrandId||'',...(found.calc.sellingBrandId?{v391_brand_id:found.calc.sellingBrandId}:{}),brand_margin:found.calc.brandMargin,brand_margin_error:found.calc.brandMarginError,adjusted_base_myr:found.calc.adjustedBase,after_brand_margin_price:found.calc.afterBrand,component_addon_myr:found.calc.componentAddon??null,component_details:found.calc.componentDetails||[],motor_details:found.calc.motorDetails||null,product_family:found.family||found.calc.family||'CHC',product_id:found.product.id,material:found.material,variant:typeof found.variant==='string'?found.variant:found.variant?.material||found.material,rarity:found.calc.rarity,pricing_mode:found.calc.pricingMode||'quotation',customer_id:found.customer?.id||'',category_id:found.category?.id||'',source_currency:found.calc.sourceCurrency,currency_multiplier:found.calc.multiplier,source_price:found.calc.sourcePrice,motor_source_adjustment:found.calc.motorSourceAdjustment||0,base_myr:found.calc.baseMyr,margin:found.calc.margin,normal:found.calc.normal,rare:found.calc.rare,trimming:found.calc.trimming||0,transport:found.calc.transport,commission:found.calc.commission,set_discount:found.calc.setDiscount,final_discount:found.calc.finalDiscount,include_final_discount:found.calc.includeFinalDiscount,include_commission:found.calc.includeCommission,include_set_discount:found.calc.includeSetDiscount,include_fuel_charge:found.calc.includeFuelCharge,margin_price:found.calc.marginPrice,after_normal:found.calc.afterNormal,after_rare:found.calc.afterRare,with_trimming:found.calc.withTrimming,with_transport:found.calc.withTransport,after_commission:found.calc.afterCommission,after_set_discount:found.calc.afterSetDiscount,before_fuel:found.calc.componentBaseBeforeFuel??found.calc.beforeFuel,distance_km:found.calc.distanceKm,fuel_price:found.calc.fuelPrice,fuel_base_price:found.calc.fuelBasePrice,fuel_efficiency:found.calc.fuelEfficiency,return_journey:found.calc.returnJourney,journey_multiplier:found.calc.journeyMultiplier,fuel_charge:found.calc.fuelCharge,unrounded_price:found.calc.unroundedPrice,calculated_price:found.calc.finalPrice,...(found.enclosure?{panel_type:found.enclosure,enclosure_surcharge:Number(found.calc.enclosureSurcharge||0)}:{}),...(found.sourceExtra||{})}}
  function assemblySellingBrand(brand,group){
    if(!brand?.id)return {};
    return {v391_brand_id:brand.id,v391_brand_name:brand.name||'',
      assembly_brand_margin_enabled:true,assembly_selling_product_group:group};
  }

  // Use the component's recorded selling identity, including an explicit 0% rate.
  function applyAssemblyBrandMargin(found,source={},customer=found?.customer){
    if(!found?.calc||!source.v391_brand_id||source.manual_override===true)return found;
    const identity=assemblySellingBrand({id:source.v391_brand_id,name:source.v391_brand_name},source.assembly_selling_product_group);
    const priced=String(found.calc.pricingBrandId)===String(source.v391_brand_id)?found:
      repriceSource({...sourceSnapshot(found),...source},found.calc.pricingMode,{customer,category:found.category});
    return priced?{...priced,sourceExtra:{...priced.sourceExtra,...identity}}:null;
  }


  function repriceSource(source={},mode='quotation',options={}){
    options={...options,useSelectedBrand:false,v391_brand_id:source.v391_brand_id||source.keysuite_brand_id||options.v391_brand_id};
    const pricingMode=normalizePricingMode(mode),customer=options.customer||customersList().find(row=>String(row.id)===String(source.customer_id||''))||quotationCustomer(),cat=options.category||secureData.categories.find(row=>String(row.id)===String(source.category_id||''))||categoryForCustomer(customer);if(!customer||!cat)return null;
    const family=String(source.product_family||source.family||'CHC').toUpperCase();
    if(family==='MOTOR')options.associated_pump_brand_id=source.associated_pump_brand_id??options.associated_pump_brand_id;
    if(family==='CR'){const material=source.material||source.variant||'CR',base=source.technical_model||String(source.price_model||source.model||'').replace(/^CR[SN]\b/i,'CR'),model=material==='CR'?base:base.replace(/^CR\b/i,material);return findCrPrice(model,{...options,customer,category:cat,pricingMode,seal:source.seal_faces||source.seal||'Car / Sic',elastomer:source.seal_elastomer||source.elastomer||'Viton',cr_motor:source.cr_motor,motor_hp:Number(source.motor_hp||0),motor_kw:Number(source.motor_kw||0),pole:Number(source.motor_pole||2),motor_efficiency_class:source.selected_motor_efficiency_class||source.default_motor_efficiency_class,bareShaft:!!source.bare_shaft})}
    if(family==='KV'){const model=source.technical_model||source.price_model||source.model;return findKvPrice(model,{...options,customer,category:cat,pricingMode,material:source.material_variant||source.variant||source.material||'KV',seal:source.seal_faces||source.seal||'Carbon V Silicon Carbide (Ca SiC)',elastomer:source.seal_elastomer||source.elastomer||'Viton',motor_hp:Number(source.motor_hp||0),motor_kw:Number(source.motor_kw||0),pole:Number(source.motor_pole||2),motor_efficiency_class:source.selected_motor_efficiency_class||source.default_motor_efficiency_class,bareShaft:!!source.bare_shaft})}
    if(family==='BSV')return window.KeySuiteBSV?.findPrice(source.technical_model||source.product_id,source.variant,{...options,customer,category:cat,pricingMode});
    if(family==='BSW')return window.KeySuiteBSW?.findPrice?.(source.technical_model||source.model||source.product_id,{...options,customer,category:cat,pricingMode,variant:source.variant||source.material});
    if(family==='BGJ')return window.KeySuiteBGJ?.findPrice(source.product_id,source.material,{...options,customer,category:cat,pricingMode,v391_brand_id:source.v391_brand_id});
    if(family==='HSC')return window.KeySuiteHSC?.findPrice(source.product_id,source.material,{...options,customer,category:cat,pricingMode});
    if(family==='ISO'||family==='SO')return window['KeySuite'+family]?.findPrice(source.product_id,source.material,{...options,allowRetired:true,customer,category:cat,pricingMode,sealType:source.seal_type,seal:source.seal_material,elastomer:source.elastomer});
    if(family==='BGF')return findBgfPrice(source.product_id||source.model,{...options,customer,category:cat,pricingMode});
    if(family==='G')return findGPrice(source.product_id||source.model,{...options,customer,category:cat,pricingMode});
    if(family==='B'||family==='BCP')return findCloseCoupledPrice(family,source.product_id||source.model,{...options,customer,category:cat,pricingMode});
    if(family==='BSI')return window.KeySuiteBSI?.findPrice(source.product_id,{...options,customer,category:cat,pricingMode,sealCode:source.variant});
    if(family==='BHI')return window.KeySuiteBHI?.findPrice(source.product_id,{...options,customer,category:cat,pricingMode,sealCode:source.variant});
    if(family==='BRH')return window.KeySuiteBRH?.findPrice(source.product_id,{...options,customer,category:cat,pricingMode,v391_brand_id:source.v391_brand_id});
    if(window.KeySuitePumpCatalogue.isFamily(family))return window.KeySuiteHorizontalPumps?.[family]?.findPrice(source.product_id,source.variant,{...options,customer,category:cat,pricingMode,v391_brand_id:source.v391_brand_id,
      ...(window.KeySuitePumpCatalogue.families[family].vertical?{bareShaft:source.bare_shaft,seal:source.seal_faces,elastomer:source.seal_elastomer,motor_hp:source.motor_hp,motor_kw:source.motor_kw,motor_efficiency_class:source.selected_motor_efficiency_class}:{})});
    if(family==='BDX')return window.KeySuiteBDX?.findPrice(source.product_id,source.variant,{...options,customer,category:cat,pricingMode,v391_brand_id:source.v391_brand_id});
    if(family==='BFI-A')return window.KeySuiteBFIA?.findPrice(source.product_id,{...options,customer,category:cat,pricingMode});
    if(window.KeySuiteDP?.isFamily(family))return window.KeySuiteDP.findPrice(source.product_id,{...options,customer,category:cat,pricingMode});
    if(family==='BFI')return findBfiPrice(source.product_id||source.model,source.motor_phase||source.variant||'3Ph',{...options,customer,category:cat,pricingMode,material:source.pump_material||source.material_variant||source.material,bareShaft:source.bare_shaft===true,motor_hp:source.motor_hp?Number(source.motor_hp):undefined,pole:Number(source.motor_pole||2),motor_efficiency_class:source.selected_motor_efficiency_class||source.default_motor_efficiency_class});
    if(family==='GWS')return findGwsPrice(source.product_id||source.model,null,{...options,customer,category:cat,pricingMode});
    if(family==='ES')return findEsPrice(source.product_id,source.variant||source.material,{...options,customer,category:cat,pricingMode,sealType:source.seal_type,seal:source.seal_material,elastomer:source.elastomer});
    if(family==='KEYPLC'){
      const qty=Math.max(1,Number(String(source.variant||source.material||'1').replace(/\D/g,''))||1);
      return findKeyplcPrice(source.product_id,qty,{...options,customer,category:cat,pricingMode,enclosure:source.panel_type||'indoor'});
    }
    if(family==='MANIFOLD')return window.KeySuiteManifold?.findConfiguredPrice?.(source.configuration||{}, {...options,customer,category:cat,pricingMode})||null;
    if(family==='ENGINE')return window.KeySuiteEngine?.findPrice(source.product_id,{...options,customer,category:cat,pricingMode,v391_brand_id:source.v391_brand_id,associated_pump_brand_id:source.associated_pump_brand_id,batteryVoltage:source.battery_voltage})||null;
    if(family==='MOTOR')return window.KeySuiteMotor?.findPrice?.(source.product_id||source.model,{...options,customer,category:cat,pricingMode})||null;
    if(family==='COUPLING')return window.KeySuiteCoupling?.findConfiguredPrice?.(source.configuration||{}, {...options,customer,category:cat,pricingMode})||null;
    if(family==='BASEPLATE')return findBaseplatePrice(source.configuration||{}, {...options,customer,category:cat,pricingMode})||null;
    const generation=String(source.generation_code||'G2').toUpperCase()==='G1'?'G1':'G2';
    const catalogue=generation==='G1'?(secureData.chcG1Products||[]):(secureData.products||[]);
    const product=catalogue.find(row=>String(row.id)===String(source.product_id));if(!product)return null;
    const material=source.material||source.variant||'CHC',model=material==='CHC'?product.model:product.model.replace(/^CHC\b/,material);
    return findPrice(model,{...options,customer,category:cat,pricingMode,generation_code:generation,seal:source.seal_faces||source.seal||'Car/Cer',elastomer:source.seal_elastomer||source.elastomer||'Viton',bareShaft:source.bare_shaft===true,chc_g1_motor:source.chc_g1_motor,chc_g2_motor:source.chc_g2_motor,motor_kw:source.motor_kw||undefined,motor_hp:source.motor_hp?Number(source.motor_hp):undefined,pole:Number(source.motor_pole||2),motor_efficiency_class:source.selected_motor_efficiency_class||source.default_motor_efficiency_class});
  }

  function assemblyItemSource(item){
    const source=item?.pricingSource||item?.pricing_source||{};
    if(typeof source!=='string')return source;
    try{return JSON.parse(source)||{}}catch(_){return {}}
  }
  function componentPricingSource(item){
    const source=assemblyItemSource(item);
    const brandId=source.v391_brand_id||item?.brandId||item?.pumpData?.keysuite_brand_id;
    return brandId?{...source,v391_brand_id:brandId,v391_brand_name:source.v391_brand_name||item.brand||item.pumpData?.keysuite_brand_name}:source;
  }
  function pumpBrandByItem(items){
    const pumps=new Map();
    for(const item of items){
      const source=componentPricingSource(item);
      if(Number(item.qty??1)<=0||!(item.section==='pump'||item.assemblySection==='pump'||item.pumpData&&String(source.product_family).toUpperCase()!=='MOTOR'))continue;
      const family=source.product_family||item.productFamily;
      if(!family)continue;
      const identity=item.commercialIdentity||item.pumpData?.commercialIdentity;
      pumps.set(item.id??item,identity?.brandId??resolvePricingBrand(family,{...source,useSelectedBrand:false}));
    }
    return pumps;
  }
  function motorPricingSource(item,source,pumps){
    if(String(source.product_family).toUpperCase()!=='MOTOR')return source;
    const brands=new Set(pumps.values());
    const brand=pumps.get(item.associatedPumpId??source.associated_pump_item_id)??(brands.size===1?brands.values().next().value:undefined);
    return brand==null?source:{...source,associated_pump_brand_id:brand};
  }
  function flattenAssemblyItems(items=[],multiplier=1,result=[],resolveBomBrands=false,pumps=resolveBomBrands?pumpBrandByItem(items):new Map()){
    for(const item of items||[]){
      const source=componentPricingSource(item);
      const qty=Math.max(0,Number(item?.qty??1))*Math.max(0,Number(multiplier)||0),nested=source.assembly_items||source.items||[];
      if(nested.length){flattenAssemblyItems(nested.map(entry=>({...entry,qty:entry?.qty??1,pricingSource:entry?.pricingSource||entry?.pricing_source||entry?.source||entry})),qty,result,resolveBomBrands);continue}
      result.push({...item,qty,pricingSource:motorPricingSource(item,source,pumps)});
    }
    return result;
  }

  function calculationFromSnapshot(item={},source={},cat,customer,mode='quotation'){
    const pricingMode=normalizePricingMode(mode);
    const family=String(source.product_family||source.family||'').toUpperCase(),fixed=source.fixed_price===true||normalizeRarity(source.rarity)==='fixed';
    const brandMarginError=pricingSourceBrandMarginError(source,customer);
    if(brandMarginError&&!fixed)return {family,pricingMode,brandMarginError,finalPrice:null};
    const pricingBrandId=marginPricingBrand(family,{...source,useSelectedBrand:false});
    const brandMargin=window.KeySuiteV391?.customerBrandMargin?.(customer.id,pricingBrandId)??0;
    const fixedAddon=Math.max(0,Number(source.fixed_addon_myr)||0);
    const fixedFields={fixedAddon,fixedAddonLabel:source.fixed_addon_label};
    const storedFuel=Math.max(0,Number(source.fuel_charge)||0),storedUnrounded=Number(source.unrounded_price),storedFinal=Math.max(0,Number(source.calculated_price??item.unitPrice)||0);
    if(fixed){
      const adjustedBase=Number(source.base_myr)||(storedFinal-fixedAddon)*(1-Number(source.brand_margin||0));
      const afterBrand=storedFinal-fixedAddon;
      if(!Number.isFinite(afterBrand)||afterBrand<=0)return {family,pricingMode,brandMarginError:'Cannot apply Brand Margin without a usable component cost. Reselect the BOM item.',finalPrice:null};
      const finalPrice=afterBrand;
      return {...fixedFields,family,brandMargin:0,pricingBrandId,adjustedBase:afterBrand,afterBrand,variant:source.variant||source.material||'',rarity:'fixed',pricingMode,fixedPrice:true,transport:0,commission:0,setDiscount:0,finalDiscount:0,includeCommission:false,includeSetDiscount:false,includeFinalDiscount:false,includeFuelCharge:false,beforeFuel:finalPrice,fuelCharge:0,unroundedPrice:finalPrice,finalPrice:finalPrice+fixedAddon,snapshotFallback:true};
    }
    let withTransport=(Number.isFinite(storedUnrounded)&&storedUnrounded>0?storedUnrounded-storedFuel:storedFinal-storedFuel-fixedAddon);if(!(withTransport>0))return null;
    if(source.include_final_discount===true)withTransport*=Math.max(.0001,1-Number(source.final_discount||0));
    if(source.include_set_discount===true)withTransport*=Math.max(.0001,1-Number(source.set_discount||0));
    if(source.include_commission===true)withTransport*=Math.max(.0001,1-Number(source.commission||0));
    const factors=companyFactors(pricingMode,cat,family,customer),afterCommission=factors.includeCommission?withTransport/Math.max(.0001,1-factors.commission):withTransport;
    const afterSetDiscount=factors.includeSetDiscount?afterCommission/Math.max(.0001,1-factors.setDiscount):afterCommission,beforeFuel=factors.includeFinalDiscount?afterSetDiscount/Math.max(.0001,1-factors.finalDiscount):afterSetDiscount;
    const priceContext=context({customer}),journeyMultiplier=priceContext.returnJourney?2:1,fuelCharge=factors.includeFuelCharge?customerFuelCharge(priceContext,journeyMultiplier):0,unroundedPrice=beforeFuel+fuelCharge;
    const base=Number(source.base_myr)+Number(source.motor_source_adjustment||0)+Number(source.source_accessory_adjustment||0),afterBrand=brandMarginStage(base,brandMargin);
    if(brandMargin!==Number(source.brand_margin??0)){
      const adjusted=window.KeySuiteV391?.calculateWithBrandMargin?.({...source,commission:factors.commission,set_discount:factors.setDiscount,final_discount:factors.finalDiscount,include_commission:factors.includeCommission,include_set_discount:factors.includeSetDiscount,include_final_discount:factors.includeFinalDiscount,include_fuel_charge:factors.includeFuelCharge,fuel_charge:fuelCharge},brandMargin);
      if(!adjusted)return {family,pricingMode,brandMarginError:'Cannot apply Brand Margin without a usable component cost. Reselect the BOM item.',finalPrice:null};
      return {...adjusted,...fixedFields,family,pricingMode,brandMargin,pricingBrandId,baseMyr:Number(source.base_myr),motorSourceAdjustment:Number(source.motor_source_adjustment||0),beforeFuel:adjusted.unrounded-fuelCharge,unroundedPrice:adjusted.unrounded,finalPrice:adjusted.final,snapshotFallback:true,...factors};
    }
    return {...fixedFields,family,brandMargin,pricingBrandId,baseMyr:Number.isFinite(base)?Number(source.base_myr):null,adjustedBase:Number.isFinite(base)?base:null,afterBrand,variant:source.variant||source.material||'',rarity:normalizeRarity(source.rarity),pricingMode,fixedPrice:false,transport:Number(source.transport||0),commission:factors.commission,setDiscount:factors.setDiscount,finalDiscount:factors.finalDiscount,includeCommission:factors.includeCommission,includeSetDiscount:factors.includeSetDiscount,includeFinalDiscount:factors.includeFinalDiscount,includeFuelCharge:factors.includeFuelCharge,beforeFuel,distanceKm:priceContext.distanceKm,fuelPrice:priceContext.fuelPrice,fuelBasePrice:priceContext.fuelBasePrice,fuelEfficiency:priceContext.fuelEfficiency,returnJourney:priceContext.returnJourney,journeyMultiplier,fuelCharge,unroundedPrice,finalPrice:roundUp10(unroundedPrice)+fixedAddon,snapshotFallback:true};
  }
  function repriceAssemblyLeaf(item,mode,{customer,category,auditOnly=false}){
    const source=componentPricingSource(item);
    const found=repriceSource(source,mode,{customer,category,qty:item.qty,auditOnly});
    if(found)return found;
    if(window.KeySuiteDP?.isFamily(source.product_family))return null;
    if(source.motor_replacement?.approvedBareFormula)return null;
    if(categoryRule(category,source.product_family).currencies.includes('STOCK')&&source.manual_override!==true)return null;
    const calc=customer&&category&&calculationFromSnapshot(item,source,category,customer,mode);
    return calc?{product:{id:source.product_id||item.id||'',model:item.model||''},material:source.material||source.variant||'',variant:source.variant||source.material||'',calc,category,customer,family:source.product_family,sourceExtra:{snapshot_fallback:true}}:null;
  }

  function consolidateAssemblyPricing(components=[],allocatedFuel){
    let beforeFuelTotal=0,transportTotal=0,maxFuelCharge=0,fixedAddonTotal=0,fixedUnitTotal=0;
    for(const component of components||[]){
      const qty=Math.max(0,Number(component?.qty||0)),calc=component?.calc||{},fixed=calc.fixedPrice===true;
      if(!qty)continue;
      const beforeFuel=Number(fixed?calc.finalPrice:(calc.beforeFuel??calc.unroundedPrice??calc.finalPrice)||0);
      const fixedAddon=Number(calc.fixedAddon)||0;
      fixedAddonTotal+=qty*fixedAddon;
      if(fixed)fixedUnitTotal+=qty*Math.max(0,beforeFuel-fixedAddon);
      beforeFuelTotal+=qty*Math.max(0,beforeFuel-(fixed?fixedAddon:0));transportTotal+=qty*Math.max(0,Number(calc.transport)||0);maxFuelCharge=Math.max(maxFuelCharge,Math.max(0,Number(calc.fuelCharge)||0));
    }
    const fuel=allocatedFuel??maxFuelCharge;
    const unroundedPrice=beforeFuelTotal+fuel;
    const bareUnits=new Map();
    const eligibleQty=components.reduce((sum,{qty,calc})=>sum+(calc.includeFuelCharge===true?qty:0),0);
    let bareRawTotal=0,bareFinalTotal=0,bareFixedAddon=0,bareFixedUnit=0;
    for(const component of components){
      const {qty,calc}=component,motor=calc.motorReplacement;
      if(!qty||motor?.formulaVersion!==50213)continue;
      const fuelPerUnit=eligibleQty>0&&calc.includeFuelCharge===true?fuel/eligibleQty:0;
      const raw=Math.max(motor.calculatedBareSellingPrice-(Number(calc.fuelCharge)||0)+fuelPerUnit,motor.completePumpSourceCost);
      const unit=roundUp10(raw);
      bareUnits.set(component,unit);
      bareFinalTotal+=qty*unit;
      const addon=Number(calc.fixedAddon)||0;
      const contribution=Math.max(0,calc.fixedPrice?calc.finalPrice-addon:calc.beforeFuel||0);
      bareRawTotal+=qty*(contribution+fuelPerUnit);
      bareFixedAddon+=qty*addon;
      if(calc.fixedPrice)bareFixedUnit+=qty*contribution;
    }
    const otherFixedUnit=fixedUnitTotal-bareFixedUnit;
    const total=bareFinalTotal+roundUp10(Math.max(0,unroundedPrice-bareRawTotal-otherFixedUnit))
      +otherFixedUnit+fixedAddonTotal-bareFixedAddon;
    return {beforeFuelTotal,transportTotal,maxFuelCharge,unroundedPrice,fixedAddonTotal,fixedUnitTotal,total,bareUnits};
  }

  function priceAssemblyForQuotation(items=[],options={}){
    const customer=options.customer||quotationCustomer(),cat=pricingCategory(options,customer);if(!customer||!cat)return {error:'Select a quotation customer with a Pricing Category first.',total:0,items:[]};
    const priced=[],components=[],leaves=flattenAssemblyItems(items,1,[],true);
    const displayedComponentTotal=leaves.reduce((sum,item)=>sum+Math.max(0,Number(item?.qty||0))*Math.max(0,Number(item?.unitPrice||0)),0);
    for(const item of leaves){
      const source=typeof item?.pricingSource==='string'?(()=>{try{return JSON.parse(item.pricingSource)}catch(_){return {}}})():item?.pricingSource||{};
      if(source.manual_override===true||!source.product_family||String(source.product_family).toUpperCase()==='MANUAL'){
        const qty=Math.max(0,Number(item?.qty||0)),unitPrice=Math.max(0,Number(item?.unitPrice||0));priced.push({id:item?.id||'',model:item?.model||'',qty,unitPrice,pricingSource:{product_family:'MANUAL',pricing_mode:'quotation'}});components.push({qty,calc:{fixedPrice:true,finalPrice:unitPrice,transport:0,fuelCharge:0}});continue;
      }
      const found=repriceAssemblyLeaf(item,'quotation',{customer,category:cat});
      if(!found)return {error:`No Quotation price is available for ${item?.model||'a BOM item'}.`,total:0,items:priced};
      if(found.sourceExtra?.incomplete_baseplate_cost)return {error:'Configure the Engine tank price before quoting.',total:0,items:priced};
      const blocked=quoteBlockReason(found.calc);if(blocked)return {error:`${blocked}

BOM item: ${item?.model||'Unnamed item'}`,total:0,items:priced};
      const qty=Math.max(0,Number(item?.qty||0));const snapshot={...source,...sourceSnapshot(found)};
      if(String(snapshot.product_family).toUpperCase()==='ES'&&!isEsDsConfiguration(found.material)){snapshot.seal_material=source.seal_material||ES_DEFAULT_SEAL;snapshot.elastomer=source.elastomer||ES_DEFAULT_ELASTOMER}
      if(source.auto_sized_panel)snapshot.auto_sized_panel=true;if(source.auto_sized_manifold)snapshot.auto_sized_manifold=true;if(source.auto_sized_tank)snapshot.auto_sized_tank=true;
      snapshot.consolidated_fuel_excluded=true;snapshot.set_discount_retained=true;
      priced.push({id:item?.id||'',model:item?.model||'',qty,unitPrice:Number(found.calc.fixedPrice?found.calc.finalPrice-(found.calc.fixedAddon||0):found.calc.beforeFuel||0),pricingSource:snapshot});components.push({qty,calc:found.calc});
    }
    const consolidated=consolidateAssemblyPricing(components),total=consolidated.total;
    priced.forEach((item,index)=>{
      const allocatedUnit=consolidated.bareUnits.get(components[index]);
      if(allocatedUnit!==undefined)item.pricingSource.consolidated_bare_unit_price=allocatedUnit;
    });
    return {total,items:priced,displayedComponentTotal,transportTotal:consolidated.transportTotal,fuelCharge:consolidated.maxFuelCharge,source:{product_family:'ASSEMBLY',pricing_mode:'quotation',customer_id:customer.id||'',category_id:cat.id||'',assembly_items:priced,displayed_component_total:displayedComponentTotal,transport_total:consolidated.transportTotal,fuel_charge:consolidated.maxFuelCharge,before_fuel_total:consolidated.beforeFuelTotal,fixed_addon_total:consolidated.fixedAddonTotal,fixed_unit_total:consolidated.fixedUnitTotal,unrounded_price:consolidated.unroundedPrice,calculated_price:total,pricing_rule:'COMPONENT_SET_DISCOUNT_SUM_TRANSPORT_MAX_FUEL'}};
  }

  function priceAssemblyForDisplay(items=[],options={}){
    const customer=options.customer||quotationCustomer(),cat=pricingCategory(options,customer);if(!customer||!cat)return {error:'Select a customer with a Pricing Category first.',total:0,items:[]};
    const priced=[],components=[],leaves=flattenAssemblyItems(items,1,[],true,options.pumps),displayedComponentTotal=leaves.reduce((sum,item)=>sum+Math.max(0,Number(item?.qty||0))*Math.max(0,Number(item?.unitPrice||0)),0);
    for(const item of leaves){
      const source=typeof item?.pricingSource==='string'?(()=>{try{return JSON.parse(item.pricingSource)}catch(_){return {}}})():item?.pricingSource||{};
      if(source.manual_override===true||!source.product_family||String(source.product_family).toUpperCase()==='MANUAL'){
        const qty=Math.max(0,Number(item?.qty||0)),unitPrice=Math.max(0,Number(item?.unitPrice||0));priced.push({id:item?.id||'',model:item?.model||'',qty,unitPrice,pricingSource:{product_family:'MANUAL',pricing_mode:'assembly'}});components.push({qty,calc:{fixedPrice:true,finalPrice:unitPrice,transport:0,fuelCharge:0}});continue;
      }
      const found=repriceAssemblyLeaf(item,'assembly',{customer,category:cat});
      if(!found)return {error:`No Assembly price is available for ${item?.model||'a BOM item'}.`,total:0,items:priced};
      const blocked=quoteBlockReason(found.calc);if(blocked)return {error:`${blocked}\n\nBOM item: ${item?.model||'Unnamed item'}`,total:0,items:priced};
      const qty=Math.max(0,Number(item?.qty||0)),snapshot={...source,...sourceSnapshot(found),consolidated_fuel_excluded:true};
      priced.push({id:item?.id||'',model:item?.model||'',qty,unitPrice:Number(found.calc.fixedPrice?found.calc.finalPrice-(found.calc.fixedAddon||0):found.calc.beforeFuel||0),pricingSource:snapshot});components.push({qty,calc:found.calc});
    }
    const consolidated=consolidateAssemblyPricing(components),total=consolidated.total;
    return {total,items:priced,displayedComponentTotal,transportTotal:consolidated.transportTotal,fuelCharge:consolidated.maxFuelCharge,
      priceWithSharedFuel:consolidated.bareUnits.size?fuel=>consolidateAssemblyPricing(components,fuel).total:undefined,
      fuelEligible:components.some(({qty,calc})=>qty>0&&!calc.fixedPrice&&calc.includeFuelCharge!==false),
      source:{product_family:'ASSEMBLY',pricing_mode:'assembly',customer_id:customer.id||'',category_id:cat.id||'',assembly_items:priced,displayed_component_total:displayedComponentTotal,transport_total:consolidated.transportTotal,fuel_charge:consolidated.maxFuelCharge,before_fuel_total:consolidated.beforeFuelTotal,fixed_addon_total:consolidated.fixedAddonTotal,fixed_unit_total:consolidated.fixedUnitTotal,unrounded_price:consolidated.unroundedPrice,calculated_price:total,pricing_rule:'COMPONENT_BEFORE_SET_DISCOUNT_SUM_TRANSPORT_MAX_FUEL'}};
  }

  function compareAssemblyFuel(rows){
    const active=rows.filter(row=>row.qty>0);
    const eligible=active.filter(row=>row.fuelEligible);
    const configured=eligible.reduce((max,row)=>Math.max(max,row.fuelCharge),0);
    const sharedPerLine=eligible.length?configured/eligible.length:0;
    const before=active.reduce((sum,row)=>sum+row.beforeFuelLine,0);
    const shared={fuel:0,final:0},nonShared={fuel:0,final:0};
    const details=active.map(row=>{
      const unitBeforeFuel=row.beforeFuelLine/row.qty;
      const fuelShare=row.fuelEligible?sharedPerLine:0;
      const fuelSharePerUnit=fuelShare/row.qty;
      const fullFuelPerUnit=row.fuelEligible?row.fuelCharge:0;
      const fuelMembers=row.engineMembers?.filter(member=>member.fuelEligible).length||0;
      const roundedUnit=fuel=>{
        if(row.priceWithSharedFuel)return row.priceWithSharedFuel(fuel*row.qty)/row.qty;
        if(!row.engineMembers){const fixed=(row.fixedUnitTotal||0)/row.qty;return roundUp10(unitBeforeFuel-fixed+fuel)+fixed+(row.fixedAddonTotal||0)/row.qty;}
        return row.engineMembers.reduce((sum,member)=>{
          const lineFuel=member.fuelEligible?fuel/fuelMembers:0;
          return sum+member.qty*((member.fixed?member.unitBeforeFuel:roundUp10(member.unitBeforeFuel+lineFuel/member.qty))+member.fixedAddon);
        },0);
      };
      const unitPrice=roundedUnit(fuelSharePerUnit);
      const fullUnitPrice=roundedUnit(fullFuelPerUnit);
      const lineTotal=unitPrice*row.qty,fullLineTotal=fullUnitPrice*row.qty;
      shared.fuel+=fuelShare;
      shared.final+=lineTotal;
      nonShared.fuel+=fullFuelPerUnit*row.qty;
      nonShared.final+=fullLineTotal;
      return {...row,unitBeforeFuel,fuelShare,fuelSharePerUnit,unitPrice,lineTotal,fullFuelPerUnit,fullLineTotal};
    });
    for(const column of [shared,nonShared]){
      column.before=before;
      column.after=before+column.fuel;
      column.fixedAddon=active.reduce((sum,row)=>sum+(Number(row.fixedAddonTotal)||0),0);
      column.rounding=column.final-column.after-column.fixedAddon;
    }
    return {configured,eligibleCount:eligible.length,sharedPerLine,uniformFullFuel:eligible.every(row=>row.fuelCharge===configured),shared,nonShared,details};
  }

  function priceAssemblyRowsForDisplay(items=[],options={}){
    const roots=[],leaves=[];
    const pumps=pumpBrandByItem(items);
    for(const item of items||[]){
      const qty=Math.max(0,Number(item?.qty??1));
      if(!qty)continue;
      const result=priceAssemblyForDisplay([item],{...options,pumps});if(result.error)return result;
      leaves.push(...result.items);
      const engineGroup=item.section==='pumpset'&&result.items.some(part=>part.pricingSource?.product_family==='ENGINE');
      // A transferred Engine set retains the per-component rounding of its Pumpset BOM.
      // Distribute the System fuel share over eligible members before rounding.
      const engineMembers=engineGroup?result.items.filter(part=>part.qty>0).map(part=>({
        qty:part.qty/qty,unitBeforeFuel:part.unitPrice,fixed:part.pricingSource.fixed_price===true||part.pricingSource.product_family==='MANUAL',fixedAddon:Number(part.pricingSource.fixed_addon_myr)||0,
        fuelEligible:part.pricingSource.pricing_mode==='assembly'&&part.pricingSource.include_fuel_charge===true&&!part.pricingSource.fixed_price
      })):undefined;
      roots.push({id:item?.id||'',model:item?.bomDescription||item?.model||'',qty,beforeFuelLine:Number(result.source?.before_fuel_total||0),fuelCharge:Number(result.fuelCharge||0),fuelEligible:result.fuelEligible,fixedAddonTotal:Number(result.source?.fixed_addon_total)||0,fixedUnitTotal:Number(result.source?.fixed_unit_total)||0,transportTotal:Number(result.transportTotal||0),engineMembers});
      roots[roots.length-1].priceWithSharedFuel=result.priceWithSharedFuel;
    }
    const fuelComparison=compareAssemblyFuel(roots);
    const {configured:fuelCharge,sharedPerLine:fuelSharePerBom,eligibleCount:bomCount}=fuelComparison;
    const rows=Object.fromEntries(fuelComparison.details.map(row=>[row.id,row]));
    const total=fuelComparison.shared.final,transportTotal=roots.reduce((sum,row)=>sum+row.transportTotal,0);
    const pricingRule='VISIBLE_BOM_EQUAL_FUEL_SHARE_ROUND_EACH_UNIT';
    return {total,rows,fuelCharge,fuelSharePerBom,bomCount,transportTotal,pricingRule,fuelComparison,source:{
      product_family:'ASSEMBLY',pricing_mode:'assembly',assembly_items:leaves,transport_total:transportTotal,
      fuel_charge:fuelCharge,calculated_price:total,pricing_rule:pricingRule
    }};
  }

  function applyPriceToQuoteRow(row,model,options={}){if(window.KeySuiteApp?.canEditQuotation&&!window.KeySuiteApp.canEditQuotation(true))return false;const found=options.productFamily==='GWS'?findGwsPrice(model,options.pressure,options):findPrice(model,options);if(!found){if(options.productFamily!=='GWS')alert(chcPriceProblem(model,options));return false}if(!row||!ensureQuoteableCalculation(found.calc,model))return false;const input=row.querySelector('.item-price');if(!input)return false;input.value=found.calc.finalPrice.toFixed(2);row.dataset.pricingSource=JSON.stringify(sourceSnapshot(found));if(typeof calcTotal==='function')calcTotal();return true}

  function refreshQuotePrices(){
    if(window.KeySuiteApp?.isQuotationSealed?.())return;
    const customer=quotationCustomer(),cat=categoryForCustomer(customer);if(!customer||!cat)return;
    for(const row of [...document.querySelectorAll('.quote-item[data-pricing-source]')]){
      let source={};try{source=JSON.parse(row.dataset.pricingSource||'{}')}catch(_){ }
      if(source.manual_override===true||source.quotation_manual_unit_price!=null||row.dataset.restoredQuotationItem==='true'||source.bsi_audit_ref)continue;
      if(String(source.product_family||'').toUpperCase()==='ASSEMBLY'){
        // V4.28.71 Assembly/System quotations carry the already-final assembly
        // unit price. Customer/category refresh must not re-run leaf pricing or Fuel.
        if(source.carried_final_price===true||String(source.pricing_mode||'').toLowerCase()==='carried_final'){
          delete row.dataset.pricingValidationError;continue;
        }
        const result=priceAssemblyForQuotation((source.assembly_items||[]).map(entry=>({id:entry.id,model:entry.model,qty:entry.qty,pricingSource:entry.pricingSource||entry.source||entry})),{customer,category:cat});
        if(result.error){row.dataset.pricingValidationError=result.error;continue}
        delete row.dataset.pricingValidationError;row.querySelector('.item-price').value=Number(result.total||0).toFixed(2);row.dataset.pricingSource=JSON.stringify(result.source);continue;
      }
      const found=repriceSource(source,'quotation',{customer,category:cat});if(!found)continue;
      const blocked=quoteBlockReason(found.calc);if(blocked){row.dataset.pricingValidationError=blocked;continue}
      delete row.dataset.pricingValidationError;row.querySelector('.item-price').value=found.calc.finalPrice.toFixed(2);const refreshed={...source,...sourceSnapshot(found)};if(source.product_family==='ES'&&!isEsDsConfiguration(found.material)){refreshed.seal_material=source.seal_material||ES_DEFAULT_SEAL;refreshed.elastomer=source.elastomer||ES_DEFAULT_ELASTOMER}row.dataset.pricingSource=JSON.stringify(refreshed);
    }
    if(typeof calcTotal==='function')calcTotal();
  }

  function quoteRowForNewItem(){const rows=[...document.querySelectorAll('.quote-item')],first=rows[0],empty=rows.length===1&&first&&!first.querySelector('.item-model').value&&!first.querySelector('.item-description').value&&!Number(first.querySelector('.item-price').value||0);return empty?first:quoteItemRow({})}

  function addToQuotation(index){
    if(window.KeySuiteApp?.canEditQuotation&&!window.KeySuiteApp.canEditQuotation(true))return;
    const customer=quotationCustomer();if(!customer){if(typeof showPage==='function')showPage('quotation');alert('Select a pricing customer before adding an item.');return}
    const cat=categoryForCustomer(customer);if(!cat){alert(`No Pricing Category is assigned to ${customer.company}.`);return}
    const row=visibleRows[index];if(!row)return;
    const shownModel=row.material==='CHC'?row.product.model:row.product.model.replace(/^CHC\b/,row.material),description=`B.G.Reich Vertical Multistage Pump Model: ${shownModel}`;
    const found=findPrice(shownModel,{customer,category:cat,generation_code:row.product.generation_code||'G2'});
    if(!found||quoteBlockReason(found.calc)){void window.KeySuiteManualPrice.offer({model:shownModel,description,productFamily:'CHC',pricingSource:{product_family:'CHC',product_id:row.product.id,material:row.material,generation_code:row.product.generation_code||'G2'}},quoteBlockReason(found?.calc));return;}
    const quoteRow=window.KeySuiteApp?.addExternalQuoteItem?.({model:shownModel,qty:1,unitPrice:found.calc.finalPrice,description,pricingSource:sourceSnapshot(found),productFamily:'CHC'});if(quoteRow)showPage('quotation');
  }

  function gwsQuoteTitle(product){const litres=Number(product?.sizeLitres||String(product?.sizeCode||'').replace(/\D/g,'')||0);return `${litres.toLocaleString('en-MY')} Litres (${Number(product?.pressureBar||0)} Bar)`}
  function gwsDescription(product){
    const model=product?.model||'',pressure=Number(product?.pressureBar||0),series=String(product?.seriesCode||'').toUpperCase(),lines=[];
    if(series==='PEB')lines.push(`E-Wave Series (${pressure} Bar)`,`GWS E-Wave Tank Model: ${model}`);else if(series==='PWB')lines.push(`Pressure Wave Series (${pressure} Bar)`,`GWS Pressure Wave Tank Model: ${model}`);else if(series==='MXB')lines.push(`Max Series (${pressure} Bar)`,`GWS Max Tank Model: ${model}`);else if(series==='UMB')lines.push(`Ultra Max Series (${pressure} Bar)`,`GWS Ultra Max Tank Model: ${model}`);else if(series==='GCB')lines.push('Challenger Series',`Challenger Series Model: ${model}`);else if(['SFB','SMB','SUB'].includes(series))lines.push(`Superflow Series Model: ${model}`);else lines.push(`GWS Tank Model: ${model}`);
    if(product?.systemConnection)lines.push(`${series==='GCB'?'System Connection':'Standard System Connection'}: ${product.systemConnection}`);if(product?.prechargeText)lines.push(`Tank precharge: ${product.prechargeText}`);if(product?.maxWorkingPressureText)lines.push(`Maximum Working Pressure: ${product.maxWorkingPressureText}`);if(product?.maxWorkingTemperatureText)lines.push(`Maximum Working Temperature: ${product.maxWorkingTemperatureText}`);return lines.join('\n');
  }

  function addGwsToQuotation(model,pressure){
    if(window.KeySuiteApp?.canEditQuotation&&!window.KeySuiteApp.canEditQuotation(true))return;
    const customer=quotationCustomer();if(!customer){if(typeof showPage==='function')showPage('quotation');alert('Select a pricing customer before adding a GWS Tank.');return}
    const found=findGwsPrice(model,pressure,{customer});
    const product=found?.product||(secureData.gwsProducts||[]).find(row=>[row.id,row.model].some(value=>String(value).toLowerCase()===String(model).toLowerCase()));
    if(!product)return;
    return window.KeySuiteManualPrice.quote({model:gwsQuoteTitle(product),qty:1,unitPrice:found?.calc.finalPrice,
      description:gwsDescription(product),pricingSource:found?sourceSnapshot(found):{product_family:'GWS',product_id:product.id,variant:'SKU'},
      productFamily:'GWS',tankData:{sizeLitres:Number(product.sizeLitres||0),pressureBar:Number(product.pressureBar||0)}},
      quoteBlockReason(found?.calc));
  }

  async function savePricingCategory(){
    if(!canEditPricing()){alert('Your role is not allowed to assign a Pricing Category.');return}
    const c=company(),message=byId('pricingCategoryMessage'),button=byId('savePricingCategory');if(!c){alert('Select a customer first.');return}
    const next=byId('pricingCategorySelect')?.value||'';button.disabled=true;button.textContent='Saving…';try{await window.KeySuiteApp?.updateCustomerPricingCategory?.(c.id,next);categoryId=next;if(message)message.textContent=next?`Pricing Category saved for ${c.company}.`:`Pricing Category removed from ${c.company}.`;renderSummary();renderTable();refreshQuotePrices()}catch(error){console.error(error);alert(`Pricing Category could not be saved: ${error.message||error}`)}finally{button.disabled=false;button.textContent='Save Category'}
  }

  async function saveFuelPrice(){
    if(!canChangeFuel()){alert('Your role is not allowed to change Fuel Price.');return}
    const input=byId('pricingFuelPrice'),efficiencyInput=byId('pricingFuelEfficiency'),journeyInput=byId('pricingReturnJourney'),button=byId('saveFuelPrice'),message=byId('pricingFuelMessage'),value=Number(input?.value),efficiency=Number(efficiencyInput?.value),returnJourney=journeyInput?.value!=='no';if(!Number.isFinite(value)||value<0){alert('Enter a valid Fuel Price.');return}if(!Number.isFinite(efficiency)||efficiency<=0){alert('Fuel Efficiency must be greater than zero.');return}
    const client=window.KeySuiteAuth?.getClient?.();if(!client){alert('Supabase is not connected.');return}
    const originalButton=button.innerHTML;button.disabled=true;button.textContent='…';try{const {data,error}=await client.rpc('keysuite_save_fuel_settings_v42906',{p_fuel_price:value,p_fuel_efficiency:efficiency,p_return_journey:returnJourney});if(error)throw error;const saved=Array.isArray(data)?data[0]:data||{};secureData.fuel_price=Number(saved?.fuel_price??value);secureData.fuel_base_price=Number(saved?.fuel_base_price??secureData.fuel_base_price??2);secureData.fuel_efficiency=Number(saved?.fuel_efficiency??efficiency);secureData.return_journey=saved?.return_journey??returnJourney;if(window.KEYSUITE_SECURE_DATA){window.KEYSUITE_SECURE_DATA.fuel_price=secureData.fuel_price;window.KEYSUITE_SECURE_DATA.fuel_base_price=secureData.fuel_base_price;window.KEYSUITE_SECURE_DATA.fuel_efficiency=secureData.fuel_efficiency;window.KEYSUITE_SECURE_DATA.return_journey=secureData.return_journey}message.textContent=`Saved: ${cash(secureData.fuel_price)}/L · ${n(secureData.fuel_efficiency,2)} km/L · Return ${secureData.return_journey?'Yes':'No'}`;renderSummary();renderTable();refreshQuotePrices()}catch(error){console.error(error);alert(`Fuel settings could not be saved: ${error.message||error}. Run the included Supabase migration.`)}finally{button.disabled=!canChangeFuel();button.innerHTML=originalButton}
  }

  function exportCsv(){
    const rows=[['Customer','Category','Model','Variant','Rarity','Source Currency','Source Price','Base MYR','Margin','Normal','Rare','Transport','Fuel Charge','Final Price']],c=company(),cat=category();
    for(const row of visibleRows){const calc=c&&cat?calculatePrice(row.product.pricesByCurrency||{},row.material,cat,'CHC',{customer:c,stockProductId:row.product.id,rarityBook:row.product.rarityByCurrency||{}}):null;if(calc)rows.push([c.company,cat.name,row.product.model,row.material,rarityLabel(calc.rarity),calc.sourceCurrency,calc.sourcePrice,calc.baseMyr,calc.margin,calc.normal,calc.rare,calc.transport,calc.fuelCharge,calc.finalPrice])}
    const csv=rows.map(r=>r.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\r\n'),link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));link.download='KeySuite_V1.20_Visible_Pricing.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }

  function selectCustomer(id,rerender=true){companyId=id||'';syncCompanyCategory();if(rerender){fillSelects();renderSummary();renderTable()}}
  function refreshCustomers(){const list=customersList(),quoteId=quotationCustomer()?.id||'';if(quoteId&&list.some(x=>x.id===quoteId))companyId=quoteId;else if(companyId&&!list.some(x=>x.id===companyId))companyId='';if(!companyId&&list.length)companyId=list[0].id;syncCompanyCategory();fillSelects();renderSummary();renderTable()}

  function bind(){
    if(bound)return;bound=true;
    syncPricingFamilyTabs();
    byId('pricingCompanySelect')?.addEventListener('change',event=>selectCustomer(event.target.value));
    byId('pricingCategorySelect')?.addEventListener('change',event=>{categoryId=event.target.value;renderSummary();renderTable()});
    byId('savePricingCategory')?.addEventListener('click',savePricingCategory);
    byId('saveFuelPrice')?.addEventListener('click',saveFuelPrice);
    ['pricingManualCost','pricingManualCurrency','pricingManualRarity'].forEach(id=>{byId(id)?.addEventListener('input',renderPricingManualQuote);byId(id)?.addEventListener('change',renderPricingManualQuote)});
    document.querySelectorAll('[data-pricing-family]').forEach(button=>button.addEventListener('click',()=>{selectedPricingFamily=normalizedFamily(button.dataset.pricingFamily);renderSummary()}));
    document.querySelectorAll('[data-pricing-factor-mode]').forEach(button=>button.addEventListener('click',()=>{selectedFactorMode=button.dataset.pricingFactorMode==='assembly'?'assembly':'quotation';renderSummary()}));
    byId('togglePricingFormula')?.addEventListener('click',()=>{pricingFormulaVisible=!pricingFormulaVisible;renderSummary()});
  }

  function syncPriceListSettings(next={}){secureData={...secureData,...next};renderSummary();renderTable();refreshQuotePrices()}
  function init(data,userAccess){secureData={...secureData,...(data||{})};access=userAccess||access;window.addEventListener('keysuite-customer-pricing-changed',()=>{secureData.customerPricingRows=window.KEYSUITE_SECURE_DATA?.customerPricingRows||secureData.customerPricingRows;secureData.customerPricing=window.KEYSUITE_SECURE_DATA?.customerPricing||secureData.customerPricing;renderSummary();renderTable();refreshQuotePrices()});const list=customersList(),quoteId=quotationCustomer()?.id||'';companyId=(quoteId&&list.some(x=>x.id===quoteId))?quoteId:(list[0]?.id||'');syncCompanyCategory();fillSelects();bind();renderSummary();renderTable()}



  function esPriceBook(product){
    const book={USD:{},RMB:{},MYR:{}};
    (product?.variants||[]).forEach(variant=>{
      const material=String(variant.material||'').trim();if(!material)return;
      book.USD[material]=variant.priceUsd===null||variant.priceUsd===''?null:Number(variant.priceUsd);
      book.RMB[material]=variant.priceRmb===null||variant.priceRmb===''?null:Number(variant.priceRmb);
      book.MYR[material]=variant.priceMyr===null||variant.priceMyr===''?null:Number(variant.priceMyr);
    });
    return book;
  }

  function isEsDsConfiguration(material){return normMaterial(material)==='CICISSDS';}
  function esSealSource(material,options={}){
    if(isEsDsConfiguration(material))return {seal_type:'Dynamic Seal',seal_material:null,elastomer:null};
    return {seal_type:options.sealType||(/\bGP\b/i.test(material)?'Gland Packing':'Mechanical Seal'),
      seal_material:normalizeEsSeal(options.seal||options.keysuite_seal),
      elastomer:options.elastomer||options.keysuite_elastomer||ES_DEFAULT_ELASTOMER};
  }
  function findEsProduct(identity){
    const wanted=String(identity??'').trim();
    if(!wanted)return null;
    const products=secureData.esProducts||[];
    const modelKey=value=>String(value||'').trim().replace(/^ES\s+/i,'').toUpperCase();
    return products.find(row=>String(row.id)===wanted)||products.find(row=>modelKey(row.model)===modelKey(wanted))||null;
  }
  function findEsPrice(id,material=null,options={}){
    options={...options,...window.KeySuiteComponents.pumpOptions(options)};
    const product=findEsProduct(id);if(!product)return null;
    if(material)material=window.KeySuiteESConfigurationOrder?.pricingKey(material,options.sealType)||material;
    const customer=options.customer||selectedCustomer(),cat=pricingCategory(options,customer);if(!cat)return null;
    const variants=product.variants||[];
    const variant=material?variants.find(v=>normMaterial(v.material)===normMaterial(material)):variants.find(v=>!isEsDsConfiguration(v.material)&&['priceUsd','priceRmb','priceMyr'].some(key=>Number(v[key])>0));
    if(!variant)return null;
    const calc=window.KeySuiteComponents.apply(calculatePrice(esPriceBook(product),variant.material,cat,'ES',{...options,customer,stockProductId:product.id,stockVariant:variant.material,rarity:variant.rarity||product.rarity||'common'}),'ES',product.model,{...options,material:variant.material});
    return calc?{product,variant,material:variant.material,calc,category:cat,customer,family:'ES',sourceExtra:esSealSource(variant.material,options)}:null;
  }

  const ES_DEFAULT_SEAL='Carbon Ceramic (Ca Ce)';
  const ES_DEFAULT_ELASTOMER='Viton';
  function normalizeEsSeal(value){
    const raw=String(value||'').trim();
    if(!raw||/^Carbon\s*Ceramic(?:\s*\(Ca\s*Ce\))?$/i.test(raw)||/^Car\s*\/\s*Cer$/i.test(raw))return ES_DEFAULT_SEAL;
    if(/^Silicon\s*Carbide(?:\s*\(Sic\s*Sic\))?$/i.test(raw))return 'Silicon Carbide';
    if(/^Tungsten(?:\s*\(Tuc\s*Tuc\))?$/i.test(raw))return 'Tungsten';
    return raw;
  }
  function esModelName(model){return String(model||'').replace(/^ES\s+/i,'').trim()}
  function esConnectionSizes(model){
    const discharge=Number((esModelName(model).match(/^(\d+)/)||[])[1]||0),suctionMap={32:50,40:65,50:65,65:80,80:100,100:125,125:150,150:200,200:250,250:300};
    return {suction:suctionMap[discharge]||discharge,discharge};
  }
  function esMaterialDescription(material){
    if(isEsDsConfiguration(material))return window.KeySuiteESConfigurationOrder?.dynamic.description||'Cast Iron / Cast Iron / SS420 / Dynamic Seal';
    const raw=String(material||'').trim(),parts=raw.split('/').map(x=>x.trim()).filter(Boolean);
    if(parts.length>=4){const ending=/^GP$/i.test(parts[3])?'Gland Packing':'Mechanical Seal';return `${parts[0]} / ${parts[1]} / ${parts[2]} / ${ending}`}
    if(/^SS\s*304$/i.test(raw))return 'SS304';if(/^SS\s*316$/i.test(raw))return 'SS316';
    return raw.replace(/\bMS\b/gi,'Mechanical Seal').replace(/\bGP\b/gi,'Gland Packing');
  }
  function esDescription(product,material,options={}){
    const sizes=esConnectionSizes(product?.model);
    let materialText=esMaterialDescription(material);
    if(!isEsDsConfiguration(material)&&!/\b(?:GP|Gland Packing)\b/i.test(String(material||''))){
      const seal=window.KeySuitePumpSealDescription.mechanicalSeal(options.seal,options.elastomer);
      materialText=/Mechanical Seal$/i.test(materialText)?materialText.replace(/Mechanical Seal$/i,seal):[materialText,seal].filter(Boolean).join(' / ');
    }
    const lines=[`${window.KeySuiteCommercialIdentity?.cleanBrand(options.commercialIdentity?.brand??options.sellingBrand?.name??'')||''} End Suction Pump Model: ${String(product?.model||'').trim()}`.trim(),`Suction & Discharge: DN${sizes.suction} x DN${sizes.discharge}`,`Pump Material: ${materialText}`];
    if(options.bareShaft!==false)lines.push('(Bare shaft pump only)');return lines.join('\n');
  }
  function defaultPricingBrandForEs(){
    const api=window.KeySuiteV391;
    return api?.state?.selectedFamily==='ES'?api.state.selectedBrandId:api?.defaultPricingBrand?.('ES');
  }
  async function addEs(id,route='quotation',material='CI / SS / SS / MS',options={}){
    material=window.KeySuiteESConfigurationOrder?.pricingKey(material,options.sealType)||material;
    if(['CIBRSSMS','CIBRSSGP','CICISSDYNAMIC'].includes(String(material).toUpperCase().replace(/[^A-Z0-9]/g,''))){alert('This ES configuration is retired.');return}
    if(!window.KeySuiteApp?.ensureQuotationPricingContext?.(`add an ES pump to the ${route==='assembly'?'Assembly':'quotation'}`))return;
    const product=findEsProduct(id);
    if(!product)return;
    const identity=window.KeySuiteCommercialIdentity?.captureSelection({...options,family:'ES',model:product.model}).commercialIdentity;
    const customer=window.KeySuiteApp?.getPricingCustomer?.();
    const brandId=identity?.brandId||defaultPricingBrandForEs();
    const authority=window.KeySuiteV40001CustomerBrandSettings;
    if(authority?.checkPriceAccess){
      let allowed;
      try{allowed=await authority.checkPriceAccess(brandId,'ES',customer?.id)}
      catch(error){alert(error.message||'Pricing authorization could not be verified.');return}
      if(customer?.id!==window.KeySuiteApp?.getPricingCustomer?.()?.id)return;
      if(!allowed){alert('Your Brand / Series assignment and the selected customer’s Price Preference must both allow ES.');return}
    }
    const found=findEsPrice(product.id,material,{...options,customer,commercialIdentity:identity,v391_brand_id:brandId,pricingMode:route==='assembly'?'assembly':'quotation'});
    const sealSource=esSealSource(material,options),description=esDescription(product,material,{seal:sealSource.seal_material,elastomer:sealSource.elastomer});
    if(!found||quoteBlockReason(found.calc)){void window.KeySuiteManualPrice.offer({commercialIdentity:identity,model:product.model,description,productFamily:'ES',pricingSource:{product_family:'ES',product_id:product.id,material,variant:material,...sealSource}},quoteBlockReason(found?.calc));return;}
    const {variant,calc}=found;
    const pricingSource={...sourceSnapshot(found),...sealSource};const brand=window.KeySuiteV40001?.brandContext?.(brandId,'ES','','ES');const item={commercialIdentity:identity,model:product.model,description,qty:1,unitPrice:calc.finalPrice,pricingSource,brandId:identity?.brandId||brand?.id,brand:identity?.brand??brand?.name,assemblyLevel:'PUMPSET_COMPONENT',assemblySection:'pump'};
    if(route==='assembly'&&brand?.id){Object.assign(pricingSource,assemblySellingBrand(brand,'ES'));const adjusted=applyAssemblyBrandMargin(found,pricingSource,found.customer);item.unitPrice=adjusted.calc.finalPrice;item.pricingSource={...pricingSource,...sourceSnapshot(adjusted)};}
    if(route==='assembly'){window.KeySuiteAssembly?.addItem?.(item);return}
    if(window.KeySuiteApp?.canEditQuotation&&!window.KeySuiteApp.canEditQuotation(true))return;
    const row=window.KeySuiteApp?.addExternalQuoteItem?.({...item,productFamily:'ES'});if(row)showPage('quotation');
  }
  function buildChcAssemblyItem(model,options={}){
    const found=findPrice(model,{...options,pricingMode:'assembly'});if(!found)return null;
    const shownModel=found.material==='CHC'?found.product.model:found.product.model.replace(/^CHC\b/,found.material);
    const brand=options.sellingBrand,context=assemblySellingBrand(brand,options.generation_code==='G1'?'CHC_G1':'CHC_G2');
    const priced=applyAssemblyBrandMargin(found,context,found.customer);
    return {model:shownModel,description:`B.G.Reich Vertical Multistage Pump Model: ${shownModel}`,qty:1,unitPrice:priced.calc.finalPrice,
      pricingSource:{...sourceSnapshot(priced),...context},brandId:brand?.id,brand:brand?.name,productFamily:'CHC'};
  }
  function gwsAssemblyDescription(product,qty=1){
    const litres=Number(product?.sizeLitres||String(product?.sizeCode||'').replace(/\D/g,'')||0);
    const pressureBar=Number(product?.pressureBar||0);
    const quantity=Math.max(0,Number(qty)||1);
    const clean=value=>Number.isInteger(value)?value.toFixed(0):String(value);
    const approval=product?.jkkpApproved===true?'jkkp approved ':'non-jkkp approved ';
    return `c/w\t${clean(litres)} litres (${clean(pressureBar)} bar) ${approval}tank @ ${clean(quantity)} ${quantity===1?'unit':'units'}`;
  }
  function buildGwsAssemblyItem(model,pressure,options={}){
    const found=findGwsPrice(model,pressure,{...options,pricingMode:'assembly'});if(!found)return null;
    return {model:gwsQuoteTitle(found.product),description:gwsAssemblyDescription(found.product,1),qty:1,unitPrice:found.calc.finalPrice,pricingSource:sourceSnapshot(found),productFamily:'GWS',tankData:{sizeLitres:Number(found.product?.sizeLitres||0),pressureBar:Number(found.product?.pressureBar||0),jkkpApproved:found.product?.jkkpApproved}};
  }

  function keyplcPriceBook(product){
    const book={USD:{},RMB:{},MYR:{}};
    (product?.variants||[]).forEach(variant=>{
      const qty=Math.max(1,Math.min(6,Number(variant.pumpQty||variant.pump_qty||String(variant.label||'').match(/\d+/)?.[0]||0)));if(!qty)return;
      const key=`P${qty}`;
      book.USD[key]=variant.priceUsd===null||variant.priceUsd===''?null:Number(variant.priceUsd);
      book.RMB[key]=variant.priceRmb===null||variant.priceRmb===''?null:Number(variant.priceRmb);
      book.MYR[key]=variant.priceMyr===null||variant.priceMyr===''?null:Number(variant.priceMyr);
    });
    return book;
  }

  function normalizePanelType(value){return /^shelter/i.test(String(value||''))?'sheltered':'indoor'}
  function keyplcPanelLabel(value){return normalizePanelType(value)==='sheltered'?'Sheltered':'Indoor Type'}

  function findKeyplcPrice(id,pumpQty=1,options={}){
    const product=(secureData.keyplcProducts||[]).find(x=>String(x.id)===String(id)||String(x.model).toLowerCase()===String(id||'').toLowerCase());if(!product)return null;
    const customer=options.customer||quotationCustomer(),cat=pricingCategory(options,customer);if(!customer||!cat)return null;
    const qty=Math.max(1,Math.min(6,Number(pumpQty)||1)),variant=`P${qty}`,enclosure=normalizePanelType(options.enclosure);
    const baseCalc=calculatePrice(keyplcPriceBook(product),variant,cat,'KEYPLC',{...options,customer,rarity:product.rarity||'common'});if(!baseCalc)return null;
    const enclosureSurcharge=enclosure==='sheltered'?1000:0;
    const calc={...baseCalc,indoorPrice:baseCalc.finalPrice,enclosureSurcharge,beforeFuel:Number(baseCalc.beforeFuel??baseCalc.finalPrice)+enclosureSurcharge,unroundedPrice:Number(baseCalc.unroundedPrice||0)+enclosureSurcharge,finalPrice:Number(baseCalc.finalPrice||0)+enclosureSurcharge};
    return {product,material:variant,variant,rarity:calc.rarity,pumpQty:qty,enclosure,calc,category:cat,customer,family:'KEYPLC'};
  }

  function keyplcTitle(product,pumpQty,enclosure='indoor'){const qty=Math.max(1,Number(pumpQty)||1);return `KeyPLC ${product?.model||''} · ${qty} ${qty===1?'Pump':'Pumps'} · ${keyplcPanelLabel(enclosure)}`}
  function keyplcDescription(product,pumpQty,enclosure='indoor',options={}){
    const qty=Math.max(1,Math.min(6,Number(pumpQty)||1)),numberWord=qty===1?'no':'nos',includeCw=!!options.includeCw,indent=includeCw?'\t\t':'';
    const first=`${includeCw?'c/w\t':''}KeyPLC Control Panel (${keyplcPanelLabel(enclosure)})`;
    return `${first}
${indent}Pump Controller & HMI Touch Screen @ 1 Lot
${indent}${product?.model||''} VFD @ ${qty} ${numberWord} & Pressure Transmitter @ 1 no
${indent}Wiring for pumps & pressure transmitter within pump skid @ 1 Lot`;
  }

  function addKeyplc(id,pumpQty=1,route='quotation',enclosure='indoor'){
    if(!window.KeySuiteApp?.ensureQuotationPricingContext?.(`add a KeyPLC panel to the ${route==='assembly'?'Assembly':'quotation'}`))return;
    const found=findKeyplcPrice(id,pumpQty,{enclosure,pricingMode:route==='assembly'?'assembly':'quotation'});
    const product=found?.product||(secureData.keyplcProducts||[]).find(row=>String(row.id)===String(id));
    if(!product)return;
    const qty=found?.pumpQty??Math.max(1,Math.min(6,Number(pumpQty)||1)),panel=found?.enclosure??normalizePanelType(enclosure);
    const problem=quoteBlockReason(found?.calc);
    const item={model:keyplcTitle(product,qty,panel),description:keyplcDescription(product,qty,panel,{includeCw:route==='assembly'}),
      qty:1,unitPrice:found?.calc.finalPrice,pricingSource:found?sourceSnapshot(found):{product_family:'KEYPLC',product_id:product.id,variant:'P'+qty,panel_type:panel},
      productFamily:'KEYPLC',assemblyLevel:'SYSTEM_COMPONENT',assemblySection:'control_panel',
      keyplcData:{productId:product.id,motorRating:product.model,pumpQty:qty,enclosure:panel,indoorUnitPrice:found?.calc.indoorPrice,shelteredSurcharge:1000}};
    if(route==='assembly'){if(problem)alert(problem);else window.KeySuiteAssembly?.addItem?.(item);return;}
    return window.KeySuiteManualPrice.quote(item,problem);
  }

  window.KeySuitePricing={assignedCategoryName,findEsProduct,hasPumpSource,hasSourcePrice,accessoryRarityCost,findCloseCoupledPrice,bgfPriceProblem,findBgfPrice,gPriceProblem,findGPrice,init,calculate,calculatePrice,calculateManual,companyFactors,formula,resolveModelRarity,modelStatistics,quoteBlockReason,pricingSourceBlockReason,pricingSourceMarginBlockReason,ensureQuoteableCalculation,sourceSnapshot,sourceCostOnly,repriceSource,repriceAssemblyLeaf,assemblySellingBrand,applyAssemblyBrandMargin,flattenAssemblyItems,consolidateAssemblyPricing,priceAssemblyForDisplay,priceAssemblyRowsForDisplay,priceAssemblyForQuotation,findPrice,chcPriceProblem,findCrPrice,priceVerticalPackage,crSealAddon,crMaterialDescription,crDescription,findKvPrice,kvMaterialDescription,kvDescription,findBfiPrice,bfiPriceStatus,bfiPriceProblem,findGwsPrice,findAutoGwsTank,findKeyplcPrice,applyPriceToQuoteRow,refreshQuotePrices,addGwsToQuotation,addEs,esDescription,addKeyplc,keyplcDescription,keyplcTitle,normalizePanelType,findEsPrice,findBaseplatePrice,buildChcAssemblyItem,buildCrAssemblyItem,buildKvAssemblyItem,buildGwsAssemblyItem,chcSealAddon,chcSealDescription,normalizeChcSealFaces,selectCustomer,refreshCustomers,hasPricingContext,syncPriceListSettings,render:()=>{renderSummary();renderTable()}};
})();

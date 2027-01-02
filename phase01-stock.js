(() => {
  'use strict';

  const FAMILY = {
    productChc:'CHC_G2',productEs:'ES',productBfi:'BFI',productBsi:'BSI',productBhi:'BHI',productBgf:'BGF',productBsv:'BSV',
    productBsw:'BSW',productCr:'CR',productKv:'KV',productIso:'ISO',productSo:'SO',
    productHSC:'HSC',productG:'G',productB:'B',productBCP:'BCP',productBGJ:'BGJ',productBrh:'BRH',productBfia:'BFI-A',productBdx:'BDX',productBgh:'BGH',productBgch:'BGCH',productBswg:'BSW-G',productBwo:'BWO',productDivertron:'DIVERTRON',productSlj:'SLJ',productSlk:'SLK',productDrainage:'DRAINAGE',productBkpa:'BKP-A',productBpf:'BPF',productBss:'BSS',productJet:'JET',productBwd:'BWD',productBmb:'BMB',productBpt:'BPT',productPool:'POOL',productPm:'PM',productChca:'CHCA',productMovitek:'MOVITEK',
    productDpva:'DPV_A',productDpvb:'DPV_B',productDphm:'DPHM',productDrv:'DRV',productHu2:'HU2',
    productGws:'GWS',productMotor:'MOTOR',productEngine:'ENGINE',productCoupling:'COUPLING',
    productBaseplate:'BASEPLATE',productManifold:'MANIFOLD',productKeyplc:'KEYPLC'
  };
  const ASSEMBLY = new Set(['ASSEMBLY','PUMPSET','SYSTEM']);
  const COMPONENTS = new Set(['MOTOR','ENGINE','COUPLING','BASEPLATE','GWS','MANIFOLD','KEYPLC']);
  const badgeQuery = '.phase-stock-badge';
  const selectedProducts = {
    MOTOR:['motorSelectedAssembly','motorSelectedModel'],
    ENGINE:['engineAssembly','engineSelectedModel','engineProductModel'],
    COUPLING:['couplingSelectedAssembly','couplingSelectedModel']
  };
  const id = name => document.getElementById(name);
  const value = name => id(name)?.value;
  const normalize = value => String(value??'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const modelKey = (family,model) => {
    let key=normalize(model);
    if(family==='BFI')key=key.replace(/^BFIN/,'BFI').replace(/[TE]$/,'');
    if(family==='CHC_G1'||family==='CHC_G2')key=key.replace(/^CHC[SN](?=\d)/,'CHC');
    if(['ES','ISO','SO','HSC'].includes(family))key=key.replace(new RegExp('^'+family+'(?=\\d)'), '');
    return key;
  };
  const allowed = () => !!window.KEYSUITE_SECURE_DATA &&
    !!window.KeySuitePermissions && window.KeySuitePermissions.level('view_stock')!=='none';
  let requests = new Map();
  let generation = 0;
  let scheduled = false;
  let pendingPaint = 0;

  function stockData(families=null) {
    if(!allowed())return Promise.resolve([]);
    const auth=window.KEYSUITE_SECURE_DATA;
    const client=window.KeySuiteAuth?.getClient?.();
    if(!client)return Promise.resolve([]);
    const key=families?[...new Set(families)].sort().join(','):'*';
    const full=requests.get('*'), previous=requests.get(key);
    const reusable=entry=>entry?.auth===auth&&(!entry.at||Date.now()-entry.at<12000);
    if(reusable(full))return full.promise;
    if(reusable(previous))return previous.promise;
    if(families)for(const [scope,entry] of requests){
      if(reusable(entry)&&families.every(family=>scope.split(',').includes(family)))return entry.promise;
    }
    const current=requests;
    const entry={auth,at:0};
    entry.promise=(async()=>{
      try{
        const {data,error}=await client.rpc('keysuite_quick_stock_v50210',{p_families:families});
        if(error||!Array.isArray(data))throw error||new Error('Stock response unavailable');
        if(current!==requests||auth!==window.KEYSUITE_SECURE_DATA||!allowed())return [];
        entry.at=Date.now();
        return data;
      }catch(error){
        if(current.get(key)===entry)current.delete(key);
        console.warn('Quick Stock Check unavailable',error?.message||error);
        return [];
      }
    })();
    requests.set(key,entry);
    return entry.promise;
  }

  function canonicalFamily(family,generation) {
    return family==='CHC'?(generation==='G1'?'CHC_G1':'CHC_G2'):family;
  }
  function variantFor(family,material,phase) {
    if(family!=='BFI')return material;
    if(!phase)return '';
    return (['SS316','BFIN'].includes(normalize(material))?'BFIN':'BFI')+':'+phase;
  }
  function esKey(material,type) {
    return window.KeySuiteESConfigurationOrder?.pricingKey(material,type)||material;
  }
  function configurationOptions(family) {
    const es=window.KeySuiteProduct?.esProductChoices();
    const controls={
      CHC_G1:['productMaterial','productSeal','productElastomer','productConnection'],
      CHC_G2:['productMaterial','productSeal','productElastomer','productConnection'],
      BFI:['bfiProductMaterial','bfiProductSeal','bfiProductElastomer','','bfiProductPhase'],
      CR:['crProductMaterial','crProductSeal','crProductElastomer','crProductConnection'],
      KV:['kvProductMaterial','kvProductSeal','kvProductElastomer'],
      ISO:['isoMaterial','isoSeal','isoElastomer','','','isoSealType'],
      SO:['soMaterial','soSeal','soElastomer','','','soSealType'],
      HSC:['hscMaterial','hscSeal','hscElastomer','','','hscSealType'],
      BGJ:['bgjMaterial'],G:['','','','','gProductPhase'],
      BSW:['','','','','bswProductPhase','','bswProductFloat'],
      BSV:['','','','','bsvProductPhase','','bsvProductFloat']
    }[family]||[];
    const [material,seal,elastomer,connection,phase,type,floatSwitch]=controls.map(value);
    const optionLabels=Object.fromEntries(['material','seal','elastomer','connection','phase','type','floatSwitch'].map(
      (name,index)=>[name,id(controls[index])?.selectedOptions?.[0]?.text]).filter(([,value])=>value));
    if(family==='ES')return {variant:es?.pricingMaterial,material:es?.material,seal:es?.sealMaterial,type:es?.sealType,elastomer:es?.elastomer};
    const variant=['ISO','SO','HSC'].includes(family)?esKey(material,type):variantFor(family,material,phase);
    return {variant,material,seal,type,elastomer,connection,phase,floatSwitch,optionLabels};
  }

  function productReference(row,actions,family) {
    if(family==='CHC_G2'&&row.querySelector('[data-product-g1-view]'))family='CHC_G1';
    const direct=row.querySelector('[data-product-g1-view],[data-product-view]');
    const heading=row.querySelector('h3,th[scope=row],td b,td strong')||row.querySelector('td:first-child');
    let model=row.dataset.stockModel||direct?.dataset.productG1View||direct?.dataset.productView||heading?.dataset.model||heading?.textContent?.trim();
    if(['BSI','BHI','BRH','BFI-A','BDX','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK'].includes(family)||window.KeySuiteDP?.isFamily(family))return {family,model,productId:row.dataset.stockProductId,variant:row.dataset.stockVariant};
    const config=configurationOptions(family);
    let productId=row.dataset.stockProductId||row.dataset.esProductRow;
    if(family==='BFI'){
      model=actions.querySelector('[data-bfi-model]')?.dataset.bfiModel||model;
      config.phase=row.dataset.bfiStockPhase||config.phase;
      config.variant=variantFor(family,config.material,config.phase);
      delete config.optionLabels.phase;
    }
    if(family==='BSW'){
      const identity=window.KeySuiteBSWPricing?.identity(model,{motor_phase:config.phase,float_switch:config.floatSwitch==='Yes'});
      if(identity?.base){model=identity.base.model;config.variant=identity.variant}
    }
    if(family==='BSV'){
      const base=actions.querySelector('[data-model]')?.dataset.model;
      const variant=config.phase==='1Ph'?'MA':'T';
      model=base||model?.replace(new RegExp(variant+'$','i'),'').trim();
      config.variant=variant;
    }
    if(['CHC_G1','CHC_G2'].includes(family)){
      config.variant=({'SS304 (Cast Iron Connection)':'CHC',SS304:'CHCS',SS316:'CHCN'})[config.material]||config.variant;
    }
    if(family==='GWS')config.variant=row.dataset.stockVariant;
    if(family==='KEYPLC')productId=actions.querySelector('[data-keyplc-quote]')?.dataset.keyplcQuote;
    if(family==='BGF')config.variant='SKU';
    return model||productId?{family,model,productId,...config}:null;
  }

  function itemSource(item) {
    const source=item.pricingSource||item.pricing_source||item.source||{};
    if(typeof source==='object')return source;
    try{return JSON.parse(source)||{}}catch{return {}}
  }

  function quotationReference(item) {
    const source=itemSource(item);
    const pump=item.pumpData||{};
    const family=canonicalFamily(source.product_family||item.productFamily||pump.product,source.generation_code||pump.generation_code);
    if(item.manualItem||!family||family==='MANUAL')return null;
    const children=source.assembly_items||item.pumpsetData?.bom||item.items||[];
    if(ASSEMBLY.has(family)){
      const references=children.map(quotationReference).filter(Boolean);
      const pumps=references.filter(ref=>!COMPONENTS.has(ref.family));
      // One pump in a set is authoritative. Distinct pumps in a system need a delivery rule.
      const unique=new Map(pumps.map(ref=>[JSON.stringify(ref),ref]));
      if(unique.size===1)return unique.values().next().value;
      if(family==='ASSEMBLY'&&!pumps.length&&references.length===1)return references[0];
      return null;
    }
    const phase=source.motor_phase||pump.motor_phase;
    const productId=source.stock_check?.stockProductId||source.product_id||pump.es_product_id||pump.iso_product_id;
    if(['BSI','BHI'].includes(family)){
      // Historical quotations retain their commercial variant. Derive the physical
      // reference from the immutable SKU without rewriting the quotation snapshot.
      const sku=String(productId||'').replace(/^(BSI|BHI):/i,'').match(/^(bhi|bsin?)-[0-9][a-z0-9-]*$/i);
      if(!sku||(family==='BHI')!==(sku[1].toUpperCase()==='BHI'))return null;
      return {family,productId,model:source.model||item.model,variant:sku[1].toUpperCase()+':'+(/t$/i.test(productId)?'3Ph':'1Ph')};
    }
    let variant=source.stock_check?.stockVariant||source.material_variant||source.variant||source.material||pump.keysuite_material;
    if(family==='BFI'&&!String(variant||'').includes(':'))variant=variantFor(family,source.pump_material||variant,phase);
    const type=source.seal_type||pump.keysuite_seal_type;
    if(['ES','ISO','SO','HSC'].includes(family))variant=esKey(variant,type);
    return {
      family,productId,
      configurationId:source.stock_check?.stockConfigurationId||source.stock_configuration_id||source.configuration?.stock_configuration_id,
      model:source.stock_check?.stockModel||source.technical_model||source.price_model||pump.base_model||pump.model||source.model||item.model,
      variant,material:source.pump_material||source.material||pump.keysuite_material,
      seal:source.seal_material||source.seal_faces||source.seal||pump.keysuite_seal,type,
      elastomer:source.elastomer||source.seal_elastomer||pump.keysuite_elastomer,
      connection:source.connection||pump.connection||pump.keysuite_connection,phase,
      floatSwitch:source.float_switch??pump.float_switch
    };
  }

  const optionKey = input => {
    const normalized=normalize(input);
    return ({
      CARCER:'CARBONCERAMIC',CARBONCERAMICCACE:'CARBONCERAMIC',
      SILICONCARBIDESICSIC:'SILICONCARBIDE',SICSIC:'SILICONCARBIDE',
      TUNGSTENTUCTUC:'TUNGSTEN',MECHSEAL:'MECHANICALSEAL',MS:'MECHANICALSEAL',
      GP:'GLANDPACKING',STAINLESSSTEEL304:'SS304',STAINLESSSTEEL316:'SS316',
      TRUE:'YES',FALSE:'NO',SINGLEPHASE:'1PH',THREEPHASE:'3PH'
    })[normalized]||normalized;
  };
  function dimensionField(label) {
    return ({
        MATERIAL:'material',PUMPMATERIAL:'material',SEALTYPE:'type',SEALMATERIAL:'seal',
        SEALTYRE:'type',MECHANICALSEAL:'seal',SEALFACES:'seal',SEALELASTOMER:'elastomer',
        ELASTOMER:'elastomer',ORING:'elastomer',CONNECTION:'connection',
        CONNECTIONTYPE:'connection',PHASE:'phase',SUPPLY:'phase',FLOATSWITCH:'floatSwitch'
      })[normalize(label)];
  }
  function configurationMatches(configuration,reference,tracked) {
    const dimensions=Object.values(configuration.dimensions||{});
    if([...tracked].some(field=>reference[field]&&!dimensions.some(d=>dimensionField(d.label)===field)))return false;
    return dimensions.every(({label,values})=>{
      const field=dimensionField(label);
      if(!field||reference[field]==null||reference[field]==='')return true;
      const choices=[reference[field],reference.optionLabels?.[field]];
      if(field==='material')choices.push(reference.variant);
      return values.some(v=>choices.some(choice=>choice!=null&&optionKey(v)===optionKey(choice)));
    });
  }
  function findQuantity(rows,reference) {
    if(!reference)return null;
    const {family,model,productId,configurationId,variant}=reference;
    const candidates=rows.filter(row=>row.family===family);
    const exactKey=productId&&(String(productId).startsWith(family+':')?productId:family+':'+productId);
    const byId=candidates.filter(row=>row.key===exactKey);
    const models=byId.length||['BFI-A','BDX','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK'].includes(family)||window.KeySuiteDP?.isFamily(family)?byId:candidates.filter(row=>modelKey(family,row.model)===modelKey(family,model));
    if(models.length!==1)return null;
    let configurations=models[0].configurations||[];
    if(family==='BRH'&&byId.length===1&&variant==='BRH:1Ph'&&!configurationId&&!configurations.length)return 0;
    if(['BDX','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK'].includes(family)&&!configurationId&&(models[0].catalogue_variants||models[0].bdx_variants)?.includes(variant)&&
      !configurations.some(c=>c.variant===variant))return 0;
    if(configurationId)configurations=configurations.filter(c=>c.id===configurationId);
    else {
      if(variant){
        const exact=configurations.filter(c=>normalize(c.variant)===normalize(variant));
        // Some catalogues track an unqualified configuration with no price-list link.
        // Never substitute an unlinked configuration when the model has variant links.
        if(['BSI','BHI','BRH','BFI-A','BDX','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK'].includes(family)||window.KeySuiteDP?.isFamily(family)||exact.length||configurations.some(c=>c.variant))configurations=exact;
      }else if(configurations.some(c=>c.variant)&&configurations.length!==1)return null;
      const tracked=new Set(configurations.flatMap(c=>Object.values(c.dimensions||{}).map(d=>dimensionField(d.label))).filter(Boolean));
      // A caller with no selection for a tracked dimension cannot choose between
      // configurations that disagree on that dimension.
      for(const field of tracked){
        if(reference[field])continue;
        const signatures=configurations.map(c=>Object.values(c.dimensions||{})
          .filter(d=>dimensionField(d.label)===field).flatMap(d=>d.values.map(optionKey)).sort().join('|'));
        if(new Set(signatures).size>1)return null;
      }
      configurations=configurations.filter(c=>configurationMatches(c,reference,tracked));
    }
    if(!configurations.length||(!configurationId&&!variant&&configurations.length!==1))return null;
    if(['BSI','BHI'].includes(family)&&new Set(configurations.map(c=>c.id)).size>1)return null;
    const seen=new Set();
    let quantity=0;
    for(const {id,on_hand:raw} of configurations){
      if(id&&seen.has(id))continue;
      if(id)seen.add(id);
      if(raw==null||raw===''||!Number.isFinite(Number(raw))||Number(raw)<0)return null;
      quantity+=Number(raw);
    }
    return quantity;
  }

  function paintBadge(badge,count) {
    const text=count==null?'—':String(count);
    if(badge.textContent!==text)badge.textContent=text;
    badge.dataset.stockState=count==null?'unknown':count>0?'available':'zero';
    badge.setAttribute('aria-label',count==null?'On Hand unavailable':`${count} On Hand`);
  }
  function badge() {
    const element=document.createElement('span');
    element.className='phase-stock-badge no-print';
    paintBadge(element,null);
    return element;
  }

  function productBadges(page,family) {
    const output=[];
    const selected=selectedProducts[family];
    const selectedActions=selected&&id(selected[0])?.parentElement;
    const actionGroups=[...page.querySelectorAll('.product-model-actions,.route-actions')];
    if(selectedActions)actionGroups.push(selectedActions);
    for(const actions of actionGroups){
      const row=actions.closest('.product-model-row,tr');
      if(!row&&actions!==selectedActions)continue;
      const reference=actions!==selectedActions?productReference(row,actions,family):{
        family,model:id(selected[1])?.textContent?.trim(),
        productId:selected[2]?value(selected[2]):null,
        variant:family==='COUPLING'?null:'SKU'
      };
      actions.classList.add('product-action-slots');
      for(const button of actions.querySelectorAll(':scope > button')) {
        const action=button.matches('.keysuite-cost-button')?'cost':
          button.matches('.action-assembly')?'assembly':
          button.matches('.action-quote')?'quote':
          button.textContent.trim().toLowerCase();
        if(['cost','curve','assembly','quote'].includes(action))button.dataset.productActionSlot=action;
        else if(button.disabled&&/^[—–-]$/.test(action))button.dataset.productActionSlot='unavailable';
        if(action==='assembly'&&button.textContent.trim()==='Add to Assembly')button.textContent='Assembly';
      }
      let element=actions.querySelector(badgeQuery);
      if(!element){element=badge();actions.prepend(element)}
      if(reference)output.push([element,reference]);
    }
    return output;
  }

  async function paintActive() {
    const page=document.querySelector('.page.active');
    if(!page)return;
    const token=++pendingPaint;
    const gen=generation;
    const productFamily=FAMILY[page.id];
    const entries=productFamily?productBadges(page,productFamily):[];
    if(page.id==='quotation'){
      for(const row of page.querySelectorAll('.quote-item')){
        const data=window.getQuoteItemData?.(row);
        const anchor=row.querySelector(badgeQuery);
        if(anchor&&data)entries.push([anchor,quotationReference(data),row]);
      }
    }
    if(!entries.length)return;
    if(!allowed()){
      for(const [element] of entries)paintBadge(element,null);
      return;
    }
    const families=[...new Set(entries.map(([,ref])=>ref?.family).filter(Boolean))];
    const rows=families.length?await stockData(families):[];
    if(token!==pendingPaint||gen!==generation||!page.classList.contains('active'))return;
    for(const [element,reference,row] of entries){
      if(!element.isConnected)continue;
      const count=findQuantity(rows,reference);
      paintBadge(element,count);
      if(row)window.KeySuiteItemDelivery?.setStock(row,count);
    }
  }

  function schedule() {
    if(scheduled)return;
    scheduled=true;
    requestAnimationFrame(()=>{
      scheduled=false;
      void paintActive();
    });
  }

  function invalidate() {
    ++generation;
    requests=new Map();
    document.querySelectorAll(badgeQuery).forEach(node=>paintBadge(node,null));
    schedule();
    if(id('quickStockDialog')?.open)void loadDialog();
  }

  function stockSummary(rows,codes) {
    const phaseDisplay=window.KeyStockPhaseDisplay;
    const bfiCatalogue=new Map((window.KeySuiteBFIProductData?.models||
      window.KEYSUITE_SECURE_DATA?.bfiProducts||[]).map(model=>[
      phaseDisplay.searchKey(phaseDisplay.bfiBase(model.model)),model.phases
    ]));
    const groups=new Map();
    const quantityFields=['total','reserve','incomplete','on_hand'];
    for(const row of rows){
      const bfi=['BFI','BFIN'].includes(row.family);
      const recorded=row.configurations||[];
      const phases=bfi?bfiCatalogue.get(phaseDisplay.searchKey(phaseDisplay.bfiBase(row.model))):null;
      const configs=bfi?recorded.filter(config=>phaseDisplay.configuration(config.variant)||Number(config.total)>0):
        ['BDX','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK'].includes(row.family)?[...recorded,...(row.catalogue_variants||row.bdx_variants||[])
          .filter(variant=>!recorded.some(config=>config.variant===variant))
          .map(variant=>({variant,total:0,reserve:0,incomplete:0,on_hand:0}))]:
          recorded.length?recorded:[null];
      if(phases){
        const variants=new Set(configs.map(config=>String(config.variant).trim().toUpperCase()));
        for(const series of ['BFI','BFIN'])for(const phase of phases){
          const variant=series+':'+phase;
          if(!variants.has(variant.toUpperCase()))configs.push({variant,placeholder:true});
        }
      }
      for(const [index,config] of configs.entries()){
        const variant=String(config?.variant??'').trim();
        const phase=bfi||['BDX','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK'].includes(row.family)?phaseDisplay.configuration(variant):null;
        const model=phase?phaseDisplay.bfiName(row.model,phase.phase,phase.series,phase.slot):
          bfi?row.model+' (historical phase review)':row.model;
        const preferred=phase?(phase.slot!==undefined?variant:phase.series+':'+phase.phase):['BSI','BHI'].includes(row.family)?config?.id:variant;
        const key=JSON.stringify([row.key||[row.family,row.model],preferred||config?.id||index]);
        if(!groups.has(key))groups.set(key,{
          model,family:row.family,variant,
          entries:[],
          modelKey:phaseDisplay.searchKey(model),stockCode:codes?.[row.key]
        });
        const group=groups.get(key);
        const dimensions=Object.values(config?.dimensions||{}).flatMap(({values})=>values||[]);
        const material=phase?.series==='BFI'?'SS304':phase?.series==='BFIN'?'SS316':'';
        group.entries.push({
          base:[row.model, model, row.family, row.family==='BSI'?'B.G.Reich':row.brand, codes?.[row.key]],
          configuration:[variant,material,...dimensions], id:config?.id??index,
          placeholder:config?.placeholder, variant,
          quantities:quantityFields.map(field=>{
            const raw=config?.[field];
            const count=raw==null||raw===''?NaN:Number(raw);
            return Number.isFinite(count)?count:null;
          })
        });
      }
    }
    return [...groups.values()].sort((a,b)=>window.KeySuitePumpCatalogue.compare(a.family===b.family?a.family:'',a.model,b.model)||phaseDisplay.compare(a.variant,b.variant));
  }

  function paintDialog(rows,search='',hasStockData=true) {
    const match=window.KeyStockModelSearch.compile(search);
    const phaseModel=search.trim().match(/^(BFIN?|BHIN?|BSIN?|BRH|BGH|BGCH)\s*\d+(?:-\d+)+[A-Z]*$/i);
    const key=window.KeyStockPhaseDisplay.searchKey(search.trim());
    const exactVariant=rows.some(row=>window.KeySuitePumpCatalogue.isFamily(row.family)&&row.modelKey===key&&
      /(?:MA|M|T)$/i.test(row.model));
    const exactModel=phaseModel&&window.KeyStockPhaseDisplay.searchKey(phaseModel[0]);
    const fragment=document.createDocumentFragment();
    const limit=150;
    let matches=0;
    for(const row of rows){
        if(exactVariant){
          if(row.modelKey!==key)continue;
        }else if(exactModel){
          if(row.modelKey!==exactModel&&row.modelKey!==exactModel+'T'&&
             String(row.stockCode??'').trim().toUpperCase()!==search.trim().toUpperCase())continue;
        }
        const entries=row.entries.filter(entry=>match(entry.base,entry.configuration));
        if(!entries.length)continue;
        if(++matches>limit)continue;
        const unique=[...new Map(entries.filter(entry=>!entry.placeholder).map(entry=>[entry.id,entry])).values()];
        const quantities=[0,1,2,3].map(column=>
          unique.length&&unique.every(entry=>entry.quantities[column]!=null)
            ?unique.reduce((sum,entry)=>sum+entry.quantities[column],0):null
        );
        const element=document.createElement('tr');
        for(const [index,text] of [row.model,unique.at(-1)?.variant||'—',...quantities].entries()){
          const cell=element.insertCell();
          cell.textContent=text==null?'—':String(text);
          if(index===5)cell.dataset.stockState=text==null?'unknown':Number(text)>0?'available':'zero';
        }
        fragment.append(element);
    }
    id('quickStockRows').replaceChildren(fragment);
    id('quickStockStatus').textContent=!hasStockData?'Stock information is unavailable.':
      !matches?'No stock matches this search.':matches>limit?'Showing '+limit+' of '+matches+' configurations. Refine the search.':'';

  }
  async function loadDialog() {
    const gen=generation;
    const dialog=id('quickStockDialog');
    id('quickStockStatus').textContent=allowed()?'Loading stock…':'Stock viewing permission is required.';
    id('quickStockRows').replaceChildren();
    id('quickStockSearch').oninput=null;
    if(!allowed())return;
    const [rows,codes]=await Promise.all([stockData(),window.KeyStock?.fetchStockCodes?.().catch(()=>null)]);
    if(!dialog.open||gen!==generation)return;
    id('quickStockStatus').textContent=rows.length?'':'Stock information is unavailable.';
    const search=id('quickStockSearch'), summary=stockSummary(rows,codes);
    search.oninput=()=>paintDialog(summary,search.value,rows.length>0);
    search.oninput();
  }
  function openDialog(){
    const dialog=id('quickStockDialog');
    if(!dialog||dialog.open)return;
    dialog.showModal();
    id('quickStockSearch').focus();
    void loadDialog();
  }
  function quickStockButton(){
    const button=document.createElement('button');
    button.type='button';
    button.className='dashboard-tool-button phase-quick-stock-button no-print';
    button.title='Quick Stock Check';
    button.setAttribute('aria-label',button.title);
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5l7-3 7 3-7 3zM3 5v10l7 4v-11m7-3v5"></path><circle cx="16" cy="15" r="4"></circle><path d="m19 18 3 3"></path></svg>';
    button.addEventListener('click',openDialog);
    return button;
  }
  function install(){
    for(const note of document.querySelectorAll('#dashboardNotesButton,.page-note-access')){
      note.closest('.page')?.querySelector('.phase-stock-tools')?.remove();
      if(!note.previousElementSibling?.classList.contains('phase-quick-stock-button'))note.before(quickStockButton());
    }
    const page=document.querySelector('.page.active');
    if(!page||page.querySelector('.phase-quick-stock-button'))return;
    const header=page.querySelector(':scope > .page-title-row,:scope > .dashboard-page-title');
    const toolbar=document.createElement('div');
    toolbar.className='page-note-tools phase-stock-tools no-print';
    toolbar.append(quickStockButton());
    if(header)header.append(toolbar);
    else page.prepend(toolbar);
  }
  function initialize(){
    install();
    id('quickStockClose')?.addEventListener('click',()=>id('quickStockDialog').close());
    const observer=new MutationObserver(records=>{
      const relevant=records.some(({target,type,addedNodes})=>
        type==='attributes'?target.matches('section.page'):
          [...addedNodes].some(node=>node.nodeType===1&&
            (node.matches('.product-model-row,.quote-item,.page-note-access,.route-actions,tr,.keysuite-cost-button')||
              node.querySelector('.product-model-row,.quote-item,.page-note-access,.route-actions'))));
      if(relevant){install();schedule()}
    });
    observer.observe(id('appView'),{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
    document.addEventListener('change',event=>{
      const page=event.target.closest('.page.active');
      if(page?.id in FAMILY){
        ++pendingPaint;
        page.querySelectorAll(badgeQuery).forEach(node=>paintBadge(node,null));
        schedule();
      }
    });
    window.addEventListener('focus',schedule);
    for(const type of ['KEYSUITE_STOCK_REFRESHED','KEYSUITE_AUTH_CONTEXT_READY','KEYSUITE_AUTH_CONTEXT_CLEARED','keysuite-permissions-changed'])
      window.addEventListener(type,invalidate);
    schedule();
  }
  document.addEventListener('DOMContentLoaded',initialize,{once:true});
  window.KeySuitePhaseStock={badge,schedule,quotationReference,findQuantity,stockData};
})();

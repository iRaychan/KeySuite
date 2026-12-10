/* KeySuite V4.09.03.01 - ES Baseplate Product + Pricelist
   Source: 010 - Baseplate (Pricelist) - 260813 - V1.1.xlsx
*/
(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const number=v=>{const n=Number(String(v??'').replace(/,/g,''));return Number.isFinite(n)?n:0};
  const clone=v=>{try{return structuredClone(v)}catch(_){return JSON.parse(JSON.stringify(v))}};
  const C_CHANNELS=['1½" x 3"','2" x 4"','2½" x 5"','3" x 6"','3½" x 7"','3½" x 8"'];
  function normalizeChannel(v){const key=String(v||'').trim().replace(/\s*[xX×]\s*/g,' x ').replace(/\s+/g,' ');return C_CHANNELS.find(row=>row.toLowerCase()===key.toLowerCase())||''}
  const DEFAULTS={
    version:2,
    source:'010 - Baseplate (Pricelist) - 260813 - V1.1.xlsx',
    family:'ES',
    cChannels:{
      '1½" x 3"':{pricePerStock:205,labour:150,misc:50},
      '2" x 4"':{pricePerStock:270,labour:200,misc:100},
      '2½" x 5"':{pricePerStock:390,labour:250,misc:150},
      '3" x 6"':{pricePerStock:540,labour:300,misc:200},
      '3½" x 7"':{pricePerStock:950,labour:350,misc:250},
      '3½" x 8"':{pricePerStock:1080,labour:400,misc:300}
    },
    general:{
      materialRounding:10,wasteFactor:1.33,stockLengthMm:6000,l3Members:2,w1Members:5,
      paintPrice:150,paintCoverage:10,thinnerPrice:100,thinnerCoverage:20,weldingRod:0,weldingRodCoverage:1,
      drillingUnitPrice:5,defaultDrillingQty:22,boltNutUnitPrice:5,defaultBoltNutQty:20,
      oxygenPrice:500,oxygenCoverage:50
    }
  };
  const fabricationPriceFields=['paintPrice','thinnerPrice','weldingRod','drillingUnitPrice','boltNutUnitPrice','oxygenPrice'];
  const fabricationConflicts=book=>book.family==='HSC'?[]:fabricationPriceFields.filter(key=>book.general[key]!==book.engineGeneral[key]);
  const channelFields=['pricePerStock','labour','misc'];
  let savedChannels=null, channelConflicts=[];
  const legacyBooks={};
  function configuredChannel(value){
    return value==null||value===''||!Number.isFinite(Number(value))||Number(value)<0?null:Number(value);
  }
  function sharedChannels(){
    channelConflicts=[];
    return Object.fromEntries(C_CHANNELS.map(size=>[size,Object.fromEntries(channelFields.map(field=>{
      if(savedChannels)return [field,configuredChannel(savedChannels[size]?.[field])];
      const snake=field==='pricePerStock'?'price_per_stock':field;
      const entries=Object.entries(legacyBooks).flatMap(([family,book])=>{
        const row=(book?.cChannels||book?.c_channels)?.[size];
        const value=configuredChannel(row?.[field]??row?.[snake]);
        return value==null?[]:[[family,value]];
      });
      if(new Set(entries.map(([,value])=>value)).size>1){
        channelConflicts.push(size+' '+field+' ('+entries.map(([family,value])=>family+' '+money(value)).join(', ')+')');
        return [field,null];
      }
      return [field,entries[0]?.[1]??DEFAULTS.cChannels[size][field]];
    }))]));
  }
  const ISO_DEFAULTS=clone(DEFAULTS);ISO_DEFAULTS.family='ISO';ISO_DEFAULTS.source='ISO Baseplate independent price book';
  Object.values(ISO_DEFAULTS.cChannels).forEach(row=>{row.pricePerStock=0;row.labour=0;row.misc=0});
  ['paintPrice','thinnerPrice','weldingRod','drillingUnitPrice','boltNutUnitPrice','oxygenPrice'].forEach(key=>{ISO_DEFAULTS.general[key]=0});
  ['l3Members','w1Members','defaultDrillingQty','defaultBoltNutQty'].forEach(key=>{ISO_DEFAULTS.general[key]=0});
  const unconfiguredIsoInputs=Object.keys(ISO_DEFAULTS.general).filter(key=>ISO_DEFAULTS.general[key]===0);
  const HSC_DEFAULTS=clone(ISO_DEFAULTS);
  HSC_DEFAULTS.family='HSC';HSC_DEFAULTS.source='HSC independent fabrication costing';
  let hscSettings=normalize({family:'HSC'});
  const bookFor=family=>family==='HSC'?hscSettings:family==='ISO'?isoSettings:esSettings;
  let esSettings=normalize(DEFAULTS),isoSettings=normalize({family:'ISO'}),settings=esSettings,priceFamily='ES',access=null,bound=false,generalEditing=false,channelEditing=false,saving=false,lastEsSignature='',productBaseplateFamily='',productRecommendationCollapsed=true;

  function permissionLevel(key){return window.KeySuitePermissions?.level?.(key)||((String(access?.role||'').toLowerCase()==='owner')?'full':'none')}
  const canEdit=()=>permissionLevel('manage_price_list')==='full';
  function normalize(raw){
    raw=raw&&typeof raw==='object'?raw:{};const defaults=raw.family==='HSC'?HSC_DEFAULTS:String(raw.family||'').toUpperCase()==='ISO'?ISO_DEFAULTS:DEFAULTS,out=clone(defaults);out.version=2;out.source=defaults.source;out.family=defaults.family;
    const channels=raw.cChannels||raw.c_channels||{};
    C_CHANNELS.forEach(size=>{const src=channels[size]||{};['pricePerStock','labour','misc'].forEach(k=>{const rawValue=src[k]??src[k.replace(/[A-Z]/g,m=>'_'+m.toLowerCase())];if(out.family==='HSC'&&rawValue==null){out.cChannels[size][k]=null;return;}const v=Number(rawValue);if(Number.isFinite(v)&&v>=0)out.cChannels[size][k]=v})});
    const general=raw.general||{};
    Object.keys(out.general).forEach(k=>{const snake=k.replace(/[A-Z]/g,m=>'_'+m.toLowerCase()),value=general[k]??general[snake],v=Number(value);if(out.family==='HSC'&&unconfiguredIsoInputs.includes(k)&&value==null){out.general[k]=null;return;}if(Number.isFinite(v)&&v>=0)out.general[k]=v});
    out.general.stockLengthMm=6000;
    if(!(out.general.weldingRodCoverage>0))out.general.weldingRodCoverage=1;
    // Legacy Engine costing used the corresponding family's effective Motor values.
    // Capture that baseline before any edit, then persist both sets independently.
    out.engineGeneral={...out.general};
    for(const key of Object.keys(out.engineGeneral)){
      const snake=key.replace(/[A-Z]/g,m=>'_'+m.toLowerCase());
      const value=raw.engineGeneral?.[key];
      if((Object.hasOwn(raw.engineGeneral||{},key)&&value==null)||
        (out.family==='ISO'&&unconfiguredIsoInputs.includes(key)&&
          general[key]==null&&general[snake]==null))out.engineGeneral[key]=null;
      if(value!=null&&value!==''&&Number.isFinite(Number(value))&&Number(value)>=0)
        out.engineGeneral[key]=Number(value);
    }
    out.engineGeneral.stockLengthMm=6000;
    return out;
  }
  function roundUpTo(value,step){value=number(value);step=number(step);return step>0?Math.ceil(value/step)*step:value}
  function calculateCost(input={}){
    const family=String(input.family||input.settings?.family||'ES').toUpperCase(),s=normalize(input.settings||bookFor(family)),engine=!!input.engineProductId,g=engine?s.engineGeneral:s.general,size=normalizeChannel(input.cChannel);
    if(!size)return {available:false,total:0,settings:s};
    const row=(input.channelPreview||sharedChannels())[size],l3=Math.max(0,number(input.L3??input.l3)),w1=Math.max(0,number(input.W1??input.w1));
    const lengths=engine||family==='HSC'?input.l3Members??g.l3Members:g.l3Members;
    const widths=engine||family==='HSC'?input.w1Members??g.w1Members:g.w1Members;
    if(Object.values(row).some(value=>value==null))return {available:false,total:0,message:'Configure shared C-Channel Price, Labour and MISC.',settings:s};
    if((engine||family==='HSC')&&Object.entries(g).some(([key,value])=>value==null&&
      ({l3Members:input.l3Members,w1Members:input.w1Members,defaultDrillingQty:input.drillingQty,
        defaultBoltNutQty:input.boltNutQty})[key]==null))
      return {available:false,total:0,message:'Complete unconfigured Engine inputs in the Baseplate Price List.',settings:s};
    if((engine||family==='HSC')&&(!(l3>0&&w1>0&&lengths>0&&widths>0)||
      positiveGeneral.some(key=>!(g[key]>0))))
      return {available:false,total:0,message:'Configure Engine fabrication inputs and provide positive dimensions and member quantities.',settings:s};
    if(family==='ISO'&&(!(l3>0&&w1>0&&lengths>0&&widths>0)))return {available:false,total:0,message:'ISO verified dimensions and fabrication quantities are required.',settings:s};
    const drillingQty=Math.max(0,number(input.drillingQty??input.drilling_qty??g.defaultDrillingQty));
    const boltNutQty=Math.max(0,number(input.boltNutQty??input.bolt_nut_qty??g.defaultBoltNutQty));
    const rawMaterial=((l3*lengths+w1*widths)*g.wasteFactor*row.pricePerStock)/(g.stockLengthMm||1);
    const material=roundUpTo(rawMaterial,g.materialRounding),paint=g.paintCoverage>0?g.paintPrice/g.paintCoverage:0,thinner=g.thinnerCoverage>0?g.thinnerPrice/g.thinnerCoverage:0;
    const welding=g.weldingRodCoverage>0?g.weldingRod/g.weldingRodCoverage:0,drilling=drillingQty*g.drillingUnitPrice,boltNut=boltNutQty*g.boltNutUnitPrice,oxygen=g.oxygenCoverage>0?g.oxygenPrice/g.oxygenCoverage:0;
    const labour=row.labour,misc=row.misc,total=material+paint+thinner+welding+drilling+boltNut+oxygen+labour+misc;
    return {available:true,source:s.source,cChannel:size,L3:l3,W1:w1,drillingQty,boltNutQty,rawMaterial,material,paint,thinner,welding,drilling,boltNut,oxygen,labour,misc,total,settings:s};
  }
  function calculateForPumpset(result,input={}){
    if(!result?.available)return {available:false,message:'A valid ES pumpset result is required.'};
    const cChannel=result.baseplate?.cChannel||input.cChannel,L3=result.dimensions?.longitudinal?.L3,W1=result.dimensions?.width?.W1;
    if(!cChannel||!Number.isFinite(Number(L3))||!Number.isFinite(Number(W1)))return {available:false,message:'Baseplate C-channel, L and W are required.'};
    return calculateCost({settings:esSettings,cChannel,L3,W1,drillingQty:input.drillingQty,boltNutQty:input.boltNutQty});
  }
  function money(v){return `RM ${number(v).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2})}`}
  function message(text,type='info'){const box=$('baseplatePriceMessage');if(!box)return;box.textContent=text||'';box.className=text?`auth-message show ${type}`:'auth-message'}
  function style(){
    if(document.getElementById('keysuiteBaseplateStyle'))return;const el=document.createElement('style');el.id='keysuiteBaseplateStyle';el.textContent=`
      #baseplatePriceList .baseplate-adjustable-title,#baseplatePriceList .baseplate-channel-title{justify-content:flex-start!important;gap:14px!important}
      #baseplatePriceList .baseplate-channel-title>.actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:0}
      #baseplatePriceList .baseplate-adjustable-title>div,#baseplatePriceList .baseplate-channel-title>div{flex:0 1 auto!important}
      #baseplatePriceList .baseplate-adjustable-title>.actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:0}
      #baseplatePriceList .baseplate-input-grid{display:grid;gap:8px;max-width:900px}
      #baseplatePriceList .baseplate-input-row{display:grid;grid-template-columns:minmax(0,440px) minmax(0,440px);gap:14px;align-items:start}
      #baseplatePriceList .baseplate-input-row.single{grid-template-columns:minmax(0,440px)}
      #baseplatePriceList .baseplate-field{display:grid;grid-template-columns:145px 155px minmax(0,1fr);gap:6px;align-items:center;min-height:40px}
      #baseplatePriceList .baseplate-field label{margin:0;font-weight:700}
      #baseplatePriceList .baseplate-field input{width:100%;box-sizing:border-box}
      #baseplatePriceList .baseplate-field .muted{font-size:11px;line-height:1.25;margin:0}
      #baseplatePriceList .baseplate-adjustable{background:#fff2cc!important}
      #baseplatePriceList .baseplate-general-locked .baseplate-adjustable{background:#f3f4f6!important;color:#6b7280!important;cursor:not-allowed}
      #baseplatePriceList .baseplate-cost-table .currency-price-input{width:132px;min-width:132px;display:inline-flex}
      #baseplatePriceList .baseplate-cost-table .currency-price-input input{width:92px;min-width:92px;max-width:92px}
      #baseplatePriceList .baseplate-channel-value{display:inline-block;min-width:112px;font-variant-numeric:tabular-nums;font-weight:700;color:#334155}
      #baseplatePriceList .baseplate-channel-editing .baseplate-adjustable{background:#fff2cc!important}
      [data-costing-hold].holding{background:#fff7ed;border-color:#f59e0b;color:#92400e}
      #baseplatePriceList .baseplate-calculator-grid,#productBaseplate .baseplate-calculator-grid{display:grid;grid-template-columns:repeat(5,minmax(130px,1fr));gap:12px;align-items:end}
      #productBaseplate .baseplate-product-editable-grid{grid-template-columns:repeat(3,minmax(170px,240px));justify-content:start}
      #productBaseplate .baseplate-es-reference-grid{display:grid;grid-template-columns:repeat(4,minmax(150px,1fr));gap:12px;align-items:end;margin-bottom:14px}
      #productBaseplate .baseplate-es-reference-grid[hidden]{display:none}
      #productBaseplate .baseplate-es-reference-grid>div{min-width:0}
      #productBaseplate .baseplate-es-reference-grid label{display:block;margin-bottom:5px;font-weight:800;color:#17365d}
      #productBaseplate .baseplate-es-reference-grid select{width:100%;box-sizing:border-box}
      #productBaseplate .baseplate-fixed-title{margin-top:18px;margin-bottom:8px;font-weight:800;color:#17365d}
      #productBaseplate .baseplate-fixed-grid{display:grid;grid-template-columns:repeat(4,minmax(150px,210px));gap:12px;align-items:end}
      #productBaseplate .baseplate-fixed-grid input[readonly]{background:#f3f4f6!important;color:#475569!important;cursor:not-allowed}
      #productBaseplate .baseplate-recommendation{border:1px solid #dbe4ee;border-radius:10px;padding:14px;background:#f8fbff}
      #productBaseplate .baseplate-recommendation-head{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:start}
      #productBaseplate .baseplate-recommendation-current{padding:10px 12px;border-radius:8px;background:#eaf2f8;color:#17365d;font-weight:800;margin:0}
      #productBaseplate .baseplate-recommendation-toggle{min-width:42px;height:42px;padding:0 10px}
      #productBaseplate .baseplate-recommendation-body{margin-top:12px}
      #productBaseplate .baseplate-recommendation.is-collapsed .baseplate-recommendation-body{display:none}
      #productBaseplate .baseplate-recommendation-grid{display:grid;grid-template-columns:repeat(2,minmax(260px,1fr));gap:16px}
      #productBaseplate .baseplate-recommendation-grid h3{margin:0 0 7px;font-size:14px;color:#17365d}
      #productBaseplate .baseplate-recommendation-table{width:100%;border-collapse:collapse;background:#fff}
      #productBaseplate .baseplate-recommendation-table td{padding:7px 9px;border-bottom:1px solid #e5e7eb}
      #productBaseplate .baseplate-recommendation-table td:last-child{text-align:right;font-weight:800}
      #productBaseplate .baseplate-recommendation-table tr.is-recommended td{background:#C1F0C8!important}
      #baseplatePriceList .baseplate-calc-modified,#productBaseplate .baseplate-calc-modified{background:#ffd6e7!important;border-color:#e879a7!important;box-shadow:0 0 0 1px rgba(232,121,167,.16)}
      #baseplatePriceList .baseplate-total,#productBaseplate .baseplate-total{font-size:20px;font-weight:800;color:#17365d}
      #baseplatePriceList .baseplate-breakdown td:last-child,#baseplatePriceList .baseplate-breakdown th:last-child,#productBaseplate .baseplate-breakdown td:last-child,#productBaseplate .baseplate-breakdown th:last-child{text-align:right}
      @media(max-width:1050px){#baseplatePriceList .baseplate-input-row{grid-template-columns:minmax(0,440px)}#baseplatePriceList .baseplate-field{grid-template-columns:145px 155px minmax(0,1fr)}#productBaseplate .baseplate-fixed-grid{grid-template-columns:repeat(2,minmax(150px,240px))}}
      @media(max-width:900px){#baseplatePriceList .baseplate-calculator-grid,#productBaseplate .baseplate-calculator-grid{grid-template-columns:repeat(2,minmax(150px,1fr))}#productBaseplate .baseplate-es-reference-grid{grid-template-columns:repeat(2,minmax(150px,1fr))}#productBaseplate .baseplate-product-editable-grid{grid-template-columns:repeat(2,minmax(150px,240px))}#productBaseplate .baseplate-recommendation-grid{grid-template-columns:1fr}}
      @media(max-width:620px){#baseplatePriceList .baseplate-field{grid-template-columns:1fr}#baseplatePriceList .baseplate-calculator-grid,#productBaseplate .baseplate-calculator-grid,#productBaseplate .baseplate-es-reference-grid,#productBaseplate .baseplate-product-editable-grid,#productBaseplate .baseplate-fixed-grid{grid-template-columns:1fr}}
    `;(document.head||document.documentElement).appendChild(el)
  }
  function channelCell(size,field){
    const value=sharedChannels()[size][field];
    if(!channelEditing)return `<span class="baseplate-channel-value">${value==null?'Unconfigured':money(value)}</span>`;
    return `<div class="currency-price-input" data-ks-price-group="1"><span>RM</span><input class="baseplate-adjustable" data-ks-price-field="1" data-bp-channel-field="${field}" type="number" min="0" step="0.01" value="${value==null?'':number(value).toFixed(2)}"></div>`;
  }
  function channelRows(){return C_CHANNELS.map(size=>`<tr data-bp-channel="${esc(size)}"><td><b>${esc(size)}</b></td><td>${channelCell(size,'pricePerStock')}</td><td>${channelCell(size,'labour')}</td><td>${channelCell(size,'misc')}</td></tr>`).join('')}
  const FIELD={
    materialRounding:['Rounding','RM','Round C-channel material upward'],wasteFactor:['Waste Factor','Multiplier','C-channel material allowance'],l3Members:['Length','pcs','Longitudinal C-channel pieces'],w1Members:['Width','pcs','Cross / width C-channel pieces'],
    paintPrice:['Paint Price','RM / tin','Current paint purchase price'],paintCoverage:['Paint Coverage','baseplates / tin','Coverage per tin'],thinnerPrice:['Thinner Price','RM / tin','Current thinner purchase price'],thinnerCoverage:['Thinner Coverage','baseplates / tin','Coverage per tin'],
    weldingRod:['Welding Rod Price','RM / Ctn (20kg)','Current welding rod purchase price'],weldingRodCoverage:['Welding Rod Coverage','Baseplate / Ctn (20kg)','Coverage per carton'],drillingUnitPrice:['Drilling Unit Price','RM / hole','Current drilling rate'],defaultDrillingQty:['Default Drilling Qty','holes / baseplate','Default fabrication quantity'],
    boltNutUnitPrice:['Bolt & Nut Unit Price','RM / set','Current bolt & nut rate'],defaultBoltNutQty:['Default Bolt & Nut Qty','sets / baseplate','Default fabrication quantity'],oxygenPrice:['Oxygen Price','RM / cylinder','Current oxygen purchase price'],oxygenCoverage:['Oxygen Coverage','baseplates / cylinder','Coverage per cylinder']
  };
  const GENERAL_ROWS=[['materialRounding'],['wasteFactor'],['l3Members','w1Members'],['paintPrice','paintCoverage'],['thinnerPrice','thinnerCoverage'],['weldingRod','weldingRodCoverage'],['drillingUnitPrice','defaultDrillingQty'],['boltNutUnitPrice','defaultBoltNutQty'],['oxygenPrice','oxygenCoverage']];
  const positiveGeneral=['wasteFactor','materialRounding','paintCoverage','thinnerCoverage','weldingRodCoverage','oxygenCoverage'];
  let engineEditing=false;
  function generalField(key,engine=false){const id=(engine?'bp_engine_':'bp_')+key,field=engine?'data-bp-engine-general':'data-bp-general',value=(engine?settings.engineGeneral:settings.general)[key];const [label,unit,purpose]=FIELD[key],moneyFields=new Set(['paintPrice','thinnerPrice','weldingRod','drillingUnitPrice','boltNutUnitPrice','oxygenPrice']),isMoney=moneyFields.has(key),control=isMoney?`<div class="currency-price-input baseplate-general-price" data-ks-price-group="1"><span>RM</span><input id="${id}" class="baseplate-adjustable" data-ks-price-field="1" ${field}="${key}" type="number" min="0" step="any" value="${value}"></div>`:`<input id="${id}" class="baseplate-adjustable" ${field}="${key}" type="number" min="0" step="any" value="${value}">`;return `<div class="baseplate-field"><label for="${id}">${esc(label)}</label>${control}<div class="muted">${esc(unit)} · ${esc(purpose)}</div></div>`}
  function generalRows(engine=false){return GENERAL_ROWS.map(keys=>`<div class="baseplate-input-row ${keys.length===1?'single':''}">${keys.map(key=>generalField(key,engine)).join('')}</div>`).join('')}
  function setChannelEditing(on){channelEditing=!!on&&canEdit();renderChannels()}
  function renderChannels(){
    if(!canEdit())channelEditing=false;
    sharedChannels();
    const conflict=$('baseplateChannelConflict');
    if(conflict)conflict.textContent=channelConflicts.length?'Conflicting saved C-Channel values: '+channelConflicts.join('; '):'';
    const rows=$('baseplateChannelRows'),btn=$('baseplateUnlockChannels');
    if(rows){rows.innerHTML=channelRows();rows.closest('.baseplate-cost-table')?.classList.toggle('baseplate-channel-editing',channelEditing)}
    if(btn){btn.disabled=!canEdit();btn.textContent=channelEditing?'Editing Enabled':'Hold 3s to Edit'}
  }
  function setGeneralEditing(on){generalEditing=!!on&&canEdit();renderGeneralLock()}
  function renderGeneralLock(){
    const host=$('baseplateGeneralInputs'),btn=$('baseplateUnlockGeneral'),editable=canEdit()&&generalEditing;if(host)host.classList.toggle('baseplate-general-locked',!editable);
    document.querySelectorAll('[data-bp-general]').forEach(input=>{input.readOnly=!editable;input.disabled=!canEdit()});if(btn){btn.disabled=!canEdit();btn.textContent=editable?'Editing Enabled':'Hold 3s to Edit'}
    const engineHost=$('baseplateEngineGeneralInputs'),engineButton=$('baseplateUnlockEngineGeneral');
    const unlocked=canEdit()&&engineEditing;
    engineHost?.classList.toggle('baseplate-general-locked',!unlocked);
    engineHost?.querySelectorAll('input').forEach(input=>{input.readOnly=!unlocked;input.disabled=!canEdit()});
    if(engineButton){engineButton.disabled=!canEdit();engineButton.textContent=unlocked?'Editing Enabled':'Hold 3s to Edit';}
  }
  function esResult(){const r=window.KEYSUITE_LAST_ES_MOTOR_BASEPLATE;return r?.available?r:null}
  function esSignature(r){if(!r)return '';return [r.pump?.model||r.model||'',r.motor?.kw||'',r.baseplate?.cChannel||'',r.dimensions?.longitudinal?.L3||'',r.dimensions?.width?.W1||'',esSettings.general.defaultDrillingQty,esSettings.general.defaultBoltNutQty].join('|')}
  const CALC_IDS=['baseplateCalcChannel','baseplateCalcL3','baseplateCalcW1','baseplateCalcDrillingQty','baseplateCalcBoltQty'];
  function setCalcDefault(el,value){if(!el)return;el.value=value;el.dataset.defaultValue=String(value??'');delete el.dataset.touched;el.classList.remove('baseplate-calc-modified')}
  function updateCalculatorModifiedState(){CALC_IDS.forEach(id=>{const el=$(id);if(!el)return;const baseline=String(el.dataset.defaultValue??''),current=String(el.value??'');let modified=false;if(baseline!==''){if(el.tagName==='SELECT')modified=current!==baseline;else{const a=Number(current),b=Number(baseline);modified=!(Number.isFinite(a)&&Number.isFinite(b))||Math.abs(a-b)>1e-9}}el.classList.toggle('baseplate-calc-modified',modified)})}
  function clearCalculator(){CALC_IDS.forEach(id=>{const el=$(id);if(el){el.value='';el.dataset.defaultValue='';delete el.dataset.touched;el.classList.remove('baseplate-calc-modified')}});lastEsSignature=''}
  function populateCalculator(r,{force=false}={}){
    if(!r?.available){clearCalculator();return}
    const sig=esSignature(r);if(!force&&sig===lastEsSignature)return;lastEsSignature=sig;
    const values={baseplateCalcChannel:normalizeChannel(r.baseplate?.cChannel)||'',baseplateCalcL3:r.dimensions?.longitudinal?.L3??'',baseplateCalcW1:r.dimensions?.width?.W1??'',baseplateCalcDrillingQty:esSettings.general.defaultDrillingQty,baseplateCalcBoltQty:esSettings.general.defaultBoltNutQty};
    Object.entries(values).forEach(([id,value])=>setCalcDefault($(id),value));updateCalculatorModifiedState();
  }
  function renderCalculatorState(){
    const r=priceFamily==='ES'?esResult():null,manual=priceFamily!=='ES',content=$('baseplateCalcContent'),empty=$('baseplateCalcEmpty'),help=$('baseplateCalcHelp');if(content)content.hidden=!r&&!manual;if(empty)empty.hidden=!!r||manual;if(help)help.textContent=manual?`Enter verified ${priceFamily} Baseplate Size, Length and Width for a costing preview.`:r?'Inputs are populated from the selected ES pumpset. You may modify them for costing preview.':'Select an ES pump first. The calculator inputs will populate from the selected ES pumpset.';
    if(r)populateCalculator(r);else if(!manual)clearCalculator();updateCalculator();
  }
  const PRODUCT_CALC_IDS=['productBaseplateCalcChannel','productBaseplateCalcL3','productBaseplateCalcW1'];
  const ENGINE_QTY_FIELDS={
    l3Members:'productBaseplateCalcLengthQty',w1Members:'productBaseplateCalcWidthQty',
    defaultDrillingQty:'productBaseplateCalcDrillingQty',defaultBoltNutQty:'productBaseplateCalcBoltQty'
  };
  const productBook=()=>bookFor(productBaseplateFamily);
  const productEngine=()=>$('productBaseplateEngine')?.checked===true;
  const enginePick=suffix=>$('productBaseplateEngine'+suffix);
  const selectedEngine=()=>window.KeySuiteEngine?.model(enginePick('Model')?.value);
  let engineGeometry=null;
  let motorDimensions=null;
  const productEngineKey=()=>{
    const user=window.KEYSUITE_ACCESS;
    return user?.company_id&&(user.user_id||user.email)&&
      `ks_engine_baseplate_${user.company_id}_${user.user_id||user.email}_${productBaseplateFamily}`;
  };
  function saveProductEngine(){
    if(!productEngine()||!productCalcReady())return;
    const key=productEngineKey();
    if(key)try{localStorage.setItem(key,JSON.stringify(productBaseplateConfiguration()));}catch(_){}
  }
  function reopenProductEngine(){
    const key=productEngineKey();
    let config;
    try{config=key&&JSON.parse(localStorage.getItem(key));}catch(_){return false}
    const engine=window.KeySuiteEngine?.model(config?.engineProductId);
    const existing=productReferenceSelection().model;
    if(!engine||(existing&&existing!==config.sourcePumpModel))return false;
    if(!existing){
      $('productBaseplateEsSeries').value=esSeriesFromModel(config.sourcePumpModel);
      renderEsReferenceSelectors({seriesChanged:true});
      $('productBaseplateEsModel').value=config.sourcePumpModel;
    }
    enginePick('Type').value=engine.cooling;
    updateEngineOptions();
    enginePick('Rpm').value=String(engine.rpm);
    updateEngineOptions();
    enginePick('Hp').value=String(engine.hp);
    updateEngineOptions();
    enginePick('Model').value=engine.id;
    applyProductEngineGeometry(true);
    for(const [id,value] of [['productBaseplateCalcChannel',config.cChannel],['productBaseplateCalcL3',config.L3],
      ['productBaseplateCalcW1',config.W1],['productBaseplateCalcLengthQty',config.l3Members],
      ['productBaseplateCalcWidthQty',config.w1Members],['productBaseplateCalcDrillingQty',config.drillingQty],
      ['productBaseplateCalcBoltQty',config.boltNutQty],['productBaseplateEngineTank',config.tankSizeOverride]])
      if(value!=null)$(id).value=String(value);
    updateProductCalculator();
    return true;
  }

  function updateEngineOptions(){
    const type=enginePick('Type'),hp=enginePick('Hp'),rpm=enginePick('Rpm'),model=enginePick('Model');
    const byType=window.KeySuiteEngineCatalogue.models.filter(row=>row.cooling===type.value);
    const values=(rows,key)=>[...new Set(rows.map(row=>row[key]))].sort((a,b)=>a-b);
    const use=(field,rows,previous,label)=>{
      fillSelect(field,rows,previous,'Select',label);
      if(!field.value&&rows.length)field.value=String(rows[0]);
      return field.value;
    };
    const selectedRpm=use(rpm,values(byType,'rpm'),rpm.value,value=>value+' rpm');
    const byRpm=byType.filter(row=>row.rpm===Number(selectedRpm));
    const selectedHp=use(hp,values(byRpm,'hp'),hp.value,value=>value+' HP');
    const matches=byRpm.filter(row=>row.hp===Number(selectedHp));
    use(model,matches.map(row=>row.id),model.value,id=>matches.find(row=>row.id===id).model);
  }
  function applyProductEngineGeometry(resetQuantities=false){
    const engine=selectedEngine(),ref=productReferenceSelection(),tank=enginePick('Tank');
    engineGeometry=engine&&ref.model?window.KeySuiteEngine.baseplateGeometry({
      model:ref.model,productFamily:productBaseplateFamily
    },engine):null;
    for(const [id,value] of [['productBaseplateCalcChannel',normalizeChannel(engineGeometry?.cChannel)],
      ['productBaseplateCalcL3',engineGeometry?.L3],['productBaseplateCalcW1',engineGeometry?.W1]])
      setProductCalcDefault($(id),value??'');
    const water=engine?.cooling==='Water Cooled';
    enginePick('TankField').hidden=!water;
    fillSelect(tank,water?window.KeySuiteEngine.tankSizes:[],engine?.tankSize,'Select');
    setProductCalcDefault(tank,water?engine?.tankSize??'':'');
    if(resetQuantities)for(const [key,id] of Object.entries(ENGINE_QTY_FIELDS))
      setProductCalcDefault($(id),productBook().engineGeneral[key]);
    $('productBaseplateRecommendationCurrent').textContent=engineGeometry?.error||
      (engineGeometry?`Recommended Baseplate · Frame ${engineGeometry.frame}`:'Select a pump model and Engine.');
    updateProductCalculator();
  }
  function setProductEngineMode(){
    const isEngine=productEngine();
    const motorFields=productBaseplateFamily==='HSC'
      ?[...PRODUCT_CALC_IDS,...Object.values(ENGINE_QTY_FIELDS)]:PRODUCT_CALC_IDS;
    for(const id of ['productBaseplateEsMotorHp','productBaseplateEsPole'])$(id).closest('div').hidden=isEngine;
    enginePick('Fields').hidden=!isEngine;
    $('productBaseplateRecommendationBody').hidden=isEngine;
    $('productBaseplateRecommendationToggle').hidden=isEngine;
    if(isEngine)$('productBaseplateCalcHelp').textContent='Select the pump and Engine to calculate the Baseplate. Adjust dimensions, quantities or tank size for this configuration.';
    else $('productBaseplateCalcHelp').textContent=productBaseplateFamily==='ISO'?
      'Select the pump and Motor, then enter verified ISO Baseplate dimensions.':
      'Select the pump and Motor to fill the Baseplate size automatically. Manual changes are highlighted.';
    Object.values(ENGINE_QTY_FIELDS).forEach(id=>{
      const input=$(id),adjustable=isEngine||productBaseplateFamily==='HSC';input.readOnly=!adjustable;
      input.tabIndex=adjustable?0:-1;
      input.min=id.endsWith('LengthQty')||id.endsWith('WidthQty')?'1':'0';
      input.step='1';
      input.toggleAttribute('data-product-bp-calculator',adjustable);
      if(!isEngine)input.classList.remove('baseplate-calc-modified');
    });
    if(isEngine){
      motorDimensions=motorFields.map(id=>({value:$(id).value,defaultValue:$(id).dataset.defaultValue}));
      updateEngineOptions();
      if(!reopenProductEngine())applyProductEngineGeometry(true);
    }else if(motorDimensions){
      motorFields.forEach((id,i)=>{
        setProductCalcDefault($(id),motorDimensions[i].defaultValue??'');
        $(id).value=motorDimensions[i].value;
      });
      motorDimensions=null;
      renderProductRecommendation();
      updateProductCalculator();
    }
  }
  function bindProductEngine(){
    enginePick('')?.addEventListener('change',setProductEngineMode);
    for(const name of ['Type','Hp','Rpm','Model'])enginePick(name)?.addEventListener('change',()=>{
      updateEngineOptions(name);
      applyProductEngineGeometry();
      saveProductEngine();
    });
  }
  function setProductCalcDefault(el,value){if(!el)return;el.value=value;el.dataset.defaultValue=String(value??'');delete el.dataset.touched;el.classList.remove('baseplate-calc-modified')}
  function updateProductCalculatorModifiedState(){PRODUCT_CALC_IDS.forEach(id=>{const el=$(id);if(!el)return;const baseline=String(el.dataset.defaultValue??''),current=String(el.value??'');let modified=false;if(baseline!==''){if(el.tagName==='SELECT')modified=current!==baseline;else{const a=Number(current),b=Number(baseline);modified=!(Number.isFinite(a)&&Number.isFinite(b))||Math.abs(a-b)>1e-9}}el.classList.toggle('baseplate-calc-modified',modified)})}
  function setProductFixedFields(){
    if(productEngine()||productBaseplateFamily==='HSC')return;
    const book=productBook(),values={productBaseplateCalcLengthQty:book.general.l3Members,productBaseplateCalcWidthQty:book.general.w1Members,productBaseplateCalcDrillingQty:book.general.defaultDrillingQty,productBaseplateCalcBoltQty:book.general.defaultBoltNutQty};
    Object.entries(values).forEach(([id,value])=>{const el=$(id);if(el)el.value=number(value)});
  }
  function clearProductCalculator(){PRODUCT_CALC_IDS.forEach(id=>{const el=$(id);if(el){el.value='';el.dataset.defaultValue='';delete el.dataset.touched;el.classList.remove('baseplate-calc-modified')}});setProductFixedFields()}
  function esReferenceData(){return window.KeySuiteMotorBaseplateV40205?.data||window.KeySuiteMotorBaseplateDataV40205||{}}
  function esDimensionMap(){return productBaseplateFamily==='ISO'?{}:esReferenceData()?.es?.dimensions||{}}
  function frameForChannel(channel){
    const wanted=normalizeChannel(channel),frames=productBaseplateFamily==='HSC'?window.KeySuiteHscData.frames:esReferenceData()?.baseplate?.frames||{};
    const match=Object.entries(frames).find(([,row])=>normalizeChannel(row?.cChannel)===wanted);
    return match?Number(match[0]):0
  }
  function normalizeEsReferenceModel(value){return String(value||'').replace(/^ES\s+/i,'').trim()}
  function naturalModelSort(a,b){return String(a).localeCompare(String(b),undefined,{numeric:true,sensitivity:'base'})}
  function esReferenceModels(){
    if(productBaseplateFamily==='HSC')return window.KeySuiteHscData.products.map(row=>window.KeySuiteHscGeometry.modelKey(row.model)).sort(naturalModelSort);
    if(productBaseplateFamily==='ISO')return [...new Set([...(window.KEYSUITE_SECURE_DATA?.isoProducts||[]),...(window.KEYSUITE_ISO_PRODUCTS||[])].map(row=>String(row?.model||'').replace(/^ISO\s+/i,'').trim()).filter(model=>/^\d+-\d+-\d+[A-Za-z]?$/.test(model)))].sort(naturalModelSort);
    const dims=esDimensionMap(),fromDims=Object.keys(dims||{}),fromSecure=(window.KEYSUITE_SECURE_DATA?.esProducts||[]).map(row=>normalizeEsReferenceModel(row.model)).filter(Boolean);
    const hasDims=fromDims.length>0,rows=[...new Set([...fromDims,...fromSecure])].filter(model=>!hasDims||dims[model]||dims[normalizeEsReferenceModel(model)]).sort(naturalModelSort);
    return rows;
  }
  function esSeriesFromModel(model){if(productBaseplateFamily==='HSC')return String(window.KeySuiteHscGeometry.dischargeSize(model)||'');const hit=normalizeEsReferenceModel(model).match(productBaseplateFamily==='ISO'?/^\d+-(\d+)-\d+/:/^(\d+)/);return hit?hit[1]:''}
  function esReferenceSeries(){return [...new Set(esReferenceModels().map(esSeriesFromModel).filter(Boolean))].sort((a,b)=>Number(a)-Number(b))}
  function motorHpValuesForPole(pole){
    pole=Number(pole)||2;const secure=(window.KEYSUITE_SECURE_DATA?.motorProducts||[]).filter(row=>Number(row.pole)===pole).map(row=>number(row.hp)).filter(hp=>hp>0);
    if(secure.length)return [...new Set(secure)].sort((a,b)=>a-b);
    const data=esReferenceData()?.motor||{},tables=data.tables||{},fromTables=[];
    Object.entries(tables).forEach(([key,rows])=>{if(new RegExp(`^${pole}Pole\\b`,'i').test(key))(rows||[]).forEach(row=>{const hp=number(row.hp);if(hp>0)fromTables.push(hp)})});
    const fallback=(data.hpMaster||[]).map(row=>number(row.hp)).filter(hp=>hp>0);
    return [...new Set(fromTables.length?fromTables:fallback)].sort((a,b)=>a-b);
  }
  function fillSelect(select,rows,current,placeholder,formatter){
    if(!select)return '';current=String(current??'');select.innerHTML=`<option value="">${esc(placeholder)}</option>`+rows.map(row=>{const value=String(row),label=formatter?formatter(row):value;return `<option value="${esc(value)}" ${value===current?'selected':''}>${esc(label)}</option>`}).join('');
    if(current&&rows.map(String).includes(current))select.value=current;else select.value='';return select.value;
  }
  function renderEsReferenceSelectors({seriesChanged=false,poleChanged=false}={}){
    const seriesEl=$('productBaseplateEsSeries'),modelEl=$('productBaseplateEsModel'),hpEl=$('productBaseplateEsMotorHp'),poleEl=$('productBaseplateEsPole');if(!seriesEl||!modelEl||!hpEl||!poleEl)return;
    let pole=Number(poleEl.value)||2;if(!['2','4'].includes(String(pole)))pole=2;poleEl.value=String(pole);
    const oldSeries=String(seriesEl.value||''),oldModel=seriesChanged?'':normalizeEsReferenceModel(modelEl.value),oldHp=String(hpEl.value||'');
    const series=fillSelect(seriesEl,esReferenceSeries(),oldSeries,'Select',v=>v);
    const models=series?esReferenceModels().filter(model=>esSeriesFromModel(model)===series):[];
    fillSelect(modelEl,models,oldModel,series?'Select Pump Model':'Select Series First',model=>`${productBaseplateFamily} ${model}`);modelEl.disabled=!series;
    const hps=motorHpValuesForPole(pole),hpAvailable=!oldHp||hps.map(String).includes(oldHp);
    fillSelect(hpEl,hps,oldHp,'Select',hp=>`${Number.isInteger(hp)?hp:Math.round(hp*100)/100} HP`);
    if(oldHp&&!hpAvailable){
      const opt=document.createElement('option');opt.value=oldHp;opt.textContent=`${oldHp} HP (not available for ${pole} Pole)`;opt.selected=true;opt.dataset.unavailable='1';hpEl.appendChild(opt);hpEl.value=oldHp;
    }
    if(seriesChanged)clearProductCalculator();
    renderProductRecommendation();
  }
  function productReferenceSelection(){
    const model=normalizeEsReferenceModel($('productBaseplateEsModel')?.value),hp=number($('productBaseplateEsMotorHp')?.value),pole=number($('productBaseplateEsPole')?.value)||2,dims=esDimensionMap(),dimension=dims[model]||null,shaft=number(dimension?.shaft);
    return {series:esSeriesFromModel(model)||String($('productBaseplateEsSeries')?.value||''),model,hp,pole,shaft,dimension};
  }
  function recommendationFor(shaft,hp){
    shaft=number(shaft);hp=number(hp);if(!(shaft>0)||!(hp>0))return null;
    if(hp>420)return {shaft,hp,size:'',rule:'manual'};
    if(shaft<=42){
      if(hp<=10)return {shaft,hp,size:'1½" x 3"',rule:'le42-10'};
      if(hp<=30)return {shaft,hp,size:'2" x 4"',rule:'le42-30'};
      if(hp<=75)return {shaft,hp,size:'2½" x 5"',rule:'le42-75'};
      if(hp<=175)return {shaft,hp,size:'3" x 6"',rule:'le42-175'};
      if(hp<=270)return {shaft,hp,size:'3½" x 7"',rule:'le42-270'};
      return {shaft,hp,size:'3½" x 8"',rule:'le42-420'};
    }
    if(hp<=30)return {shaft,hp,size:'2½" x 5"',rule:'gt42-30'};
    if(hp<=175)return {shaft,hp,size:'3" x 6"',rule:'gt42-175'};
    if(hp<=270)return {shaft,hp,size:'3½" x 7"',rule:'gt42-270'};
    return {shaft,hp,size:'3½" x 8"',rule:'gt42-420'};
  }

  function productReferencePumpsetResult(){
    const ref=productReferenceSelection();if(!ref.model||!(ref.hp>0))return null;
    const hpEl=$('productBaseplateEsMotorHp');if(hpEl?.selectedOptions?.[0]?.dataset?.unavailable==='1')return {available:false,code:'MOTOR_HP_NOT_AVAILABLE',message:`${ref.hp}HP is not available for ${ref.pole} Pole.`};
    return referencePumpsetGeometry({family:productBaseplateFamily,...ref});
  }
  // Reference motor dimensions use the same verified catalogue lookup for Product and partial Pumpset.
  // The reference class is an engineering dimension source only, never a claim that a motor is supplied.
  function referencePumpsetGeometry({family='ES',model,hp,pole}){
    if(family==='HSC')return window.KeySuiteHscGeometry.motorDimensions(model,{hp,pole,efficiencyClass:'IE3',voltage:415,phase:'3Ph',hz:50});
    const engine=window.KeySuiteMotorBaseplateV40205?.calculateEsPumpset||window.KEYSUITE_ES_PUMPSET_DIMENSION;if(typeof engine!=='function')return null;
    let last=null;for(const efficiencyClass of ['IE3','IE1','IE2','IE4','IE5']){try{const result=engine({family,model,motorHp:hp,pole,efficiencyClass,voltage:415,phase:'3Ph',hz:50});last=result;if(result?.available)return result}catch(_){}}
    return last;
  }
  function autoFillProductBaseplate(){
    const ref=productReferenceSelection();
    if(!ref.model||!(ref.hp>0)){clearProductCalculator();updateProductCalculator();return null}
    const result=productReferencePumpsetResult();
    if(!result?.available){clearProductCalculator();updateProductCalculator();return result}
    setProductCalcDefault($('productBaseplateCalcChannel'),normalizeChannel(result.baseplate?.cChannel)||'');
    setProductCalcDefault($('productBaseplateCalcL3'),result.dimensions?.longitudinal?.[productBaseplateFamily==='HSC'?'L6':'L3']??'');
    setProductCalcDefault($('productBaseplateCalcW1'),result.dimensions?.width?.W1??'');
    updateProductCalculator();return result;
  }
  function handleProductReferenceChange(options={}){
    if(options.seriesChanged||options.poleChanged)renderEsReferenceSelectors(options);else renderProductRecommendation();
    if(productEngine()){applyProductEngineGeometry();saveProductEngine();return;}
    const result=productBaseplateFamily==='ISO'?(updateProductCalculator(),null):autoFillProductBaseplate();
    if(result&&!result.available){const host=$('productBaseplateRecommendationCurrent'),ref=productReferenceSelection();if(host&&ref.model&&ref.hp>0)host.textContent=`ES ${ref.model} · Motor ${ref.hp} HP · ${ref.pole} Pole → ${result.message||'Automatic Baseplate dimensions are unavailable. Please select Size / Length / Width manually.'}`}
  }
  function renderProductRecommendation(){
    document.querySelectorAll('#productBaseplate [data-bp-rule]').forEach(row=>row.classList.remove('is-recommended'));
    const host=$('productBaseplateRecommendationCurrent');if(!host)return;const ref=productReferenceSelection();
    if(!ref.model){host.textContent='Select Pump Series and Pump Model, then choose Motor HP to show the recommended Baseplate Size.';return}
    if(productBaseplateFamily==='HSC'){
      const frame=window.KeySuiteHscGeometry.frameForHp(ref.hp);
      host.textContent=frame?`HSC ${ref.model} · Recommended Baseplate Frame ${frame.frame}`:'Select an HSC model and supported Motor HP.';
      return;
    }
    if(!(ref.shaft>0)){host.textContent=`${productBaseplateFamily} ${ref.model}: verified pump shaft and dimensions are unavailable. Select Baseplate Size, Length and Width manually.`;return}
    if(!(ref.hp>0)){host.textContent=`ES ${ref.model} · Shaft ${ref.shaft} mm · ${ref.pole} Pole → Select Motor HP to show the recommended Baseplate Size.`;return}
    const rec=recommendationFor(ref.shaft,ref.hp),hp=Number.isInteger(ref.hp)?String(ref.hp):String(Math.round(ref.hp*10)/10);
    if(!rec?.size){host.textContent=`ES ${ref.model} · Shaft ${ref.shaft} mm · Motor ${hp} HP · ${ref.pole} Pole → Manual Selection Required (above 420 HP).`;return}
    host.textContent=`ES ${ref.model} · Shaft ${ref.shaft} mm · Motor ${hp} HP · ${ref.pole} Pole → Recommended Baseplate: ${rec.size.replace(/ x /g,' × ')}`;
    document.querySelector(`#productBaseplate [data-bp-rule="${rec.rule}"]`)?.classList.add('is-recommended');
  }
  function setProductRecommendationCollapsed(collapsed){
    productRecommendationCollapsed=!!collapsed;const panel=$('productBaseplateRecommendation'),toggle=$('productBaseplateRecommendationToggle');
    panel?.classList.toggle('is-collapsed',productRecommendationCollapsed);
    if(toggle){toggle.textContent=productRecommendationCollapsed?'▼':'▲';toggle.setAttribute('aria-expanded',productRecommendationCollapsed?'false':'true');toggle.title=productRecommendationCollapsed?'Expand recommendation guide':'Collapse recommendation guide'}
  }
  function productBaseplateConfiguration(){
    const cChannel=normalizeChannel($('productBaseplateCalcChannel')?.value),frame=frameForChannel(cChannel);
    const family=productBaseplateFamily||'ES',book=bookFor(family);
    const dimensions={family,frame:family==='ES'?frame:0,baseplateFrame:family==='ES'?frame:0,cChannel,L3:number($('productBaseplateCalcL3')?.value),W1:number($('productBaseplateCalcW1')?.value),drillingQty:number(book.general.defaultDrillingQty),boltNutQty:number(book.general.defaultBoltNutQty),manualFrame:family==='ISO',manualFabrication:['productBaseplateCalcChannel','productBaseplateCalcL3','productBaseplateCalcW1'].some(id=>$(id)?.classList.contains('baseplate-calc-modified'))};
    if(!productEngine())return family==='HSC'?{...dimensions,frame,baseplateFrame:frame,sourcePumpModel:productReferenceSelection().model,
      ...Object.fromEntries(Object.entries(ENGINE_QTY_FIELDS).map(([key,id])=>[({defaultDrillingQty:'drillingQty',defaultBoltNutQty:'boltNutQty'})[key]||key,$(id).value===''?null:number($(id).value)]))}:dimensions;
    const engine=selectedEngine(),qty=key=>number($(ENGINE_QTY_FIELDS[key]).value);
    const tank=enginePick('Tank').value;
    return {...engineGeometry,...dimensions,frame,baseplateFrame:frame,engineProductId:engine?.id,
      sourcePumpModel:productReferenceSelection().model,manualFrame:cChannel!==normalizeChannel(engineGeometry?.cChannel),
      l3Members:qty('l3Members'),w1Members:qty('w1Members'),drillingQty:qty('defaultDrillingQty'),
      boltNutQty:qty('defaultBoltNutQty'),tankSizeOverride:engine?.cooling==='Water Cooled'&&tank!==engine.tankSize?tank||null:null};
  }
  function buildProductBaseplateItem(pricingMode='quotation'){
    const family=productBaseplateFamily||'ES';
    if(!productCalcReady()){alert(`Select the Baseplate Size and enter both Length and Width before adding the ${family} Baseplate.`);return}
    const config=productBaseplateConfiguration(),found=window.KeySuitePricing?.findBaseplatePrice?.(config,{pricingMode});
    const engine=productEngine()?selectedEngine():null;
    const tankSize=engine?.cooling==='Water Cooled'?config.tankSizeOverride||engine.tankSize:null;
    const tankPrice=engine?window.KeySuiteEngine.getTankPrice(engine.id,config.tankSizeOverride):0;
    const tankIssue=tankPrice==null?'Configure the selected Engine tank price before quoting this Baseplate.':'';
    if(tankIssue&&pricingMode==='quotation'){alert(tankIssue);return;}
    const problem=window.KeySuitePricing.quoteBlockReason(found?.calc);
    if(problem&&pricingMode==='assembly'){alert(problem);return;}
    const channel=config.cChannel.replace(/ x /g,' × '),length=Number.isInteger(config.L3)?config.L3:Math.round(config.L3*10)/10,width=Number.isInteger(config.W1)?config.W1:Math.round(config.W1*10)/10;
    const standalone=pricingMode==='quotation';
    const reference=productReferenceSelection();
    const hasReference=reference?.model&&reference.hp>0&&reference.pole>0&&!$('productBaseplateEsMotorHp')?.selectedOptions[0]?.dataset.unavailable;
    const description=engine?`Baseplate for ${family} ${productReferenceSelection().model} c/w ${window.KeySuiteEngineCatalogue.description(engine)}`:
      hasReference?`Baseplate for ${family} ${reference.model} c/w ${reference.hp}HP ${window.KeySuiteQuotationDescription.pole(reference.pole)}`
      :`${family} Baseplate\nC-Channel: ${channel}\nBaseplate Size: ${length} mm (L) × ${width} mm (W)`;
    return {model:`${family} Baseplate ${channel}`,bomDescription:`${family} Baseplate ${channel}`,description,qty:1,unitPrice:found?.calc.finalPrice,
      ...(standalone?{componentQuote:true}:{}),
      pricingSource:found?window.KeySuitePricing.sourceSnapshot(found):{product_family:'BASEPLATE',configuration:config},
      productFamily:'BASEPLATE',assemblyLevel:'PUMPSET_COMPONENT',assemblySection:'baseplate',
      baseplateData:{...config,sourcePumpModel:reference?.model||config.sourcePumpModel,referenceMotor:hasReference?{hp:reference.hp,pole:reference.pole}:null,defaultFrame:config.frame,configuration:config,
        ...(engine?{tankRequired:engine.cooling==='Water Cooled',tankSize,tankPrice,
          fabricationCost:found?.sourceExtra?.fabrication_cost_myr,pricingIssue:tankIssue}:{})},priceProblem:problem};
  }
  function quoteProductBaseplate(){
    if(!window.KeySuiteApp?.ensureQuotationPricingContext?.(`add the ${productBaseplateFamily} Baseplate to the quotation`))return;
    const item=buildProductBaseplateItem('quotation');if(!item)return;
    const {priceProblem,...line}=item;
    return window.KeySuiteManualPrice.quote(line,priceProblem);
  }
  function assembleProductBaseplate(){
    if(!window.KeySuiteApp?.ensureQuotationPricingContext?.(`add the ${productBaseplateFamily} Baseplate to Assembly`))return;
    const item=buildProductBaseplateItem('assembly');if(item)window.KeySuiteAssembly?.addItem?.(item,{type:'pumpset',section:'baseplate'});
  }
  function productCalcReady(){
    const channel=normalizeChannel($('productBaseplateCalcChannel')?.value),L3=number($('productBaseplateCalcL3')?.value),W1=number($('productBaseplateCalcW1')?.value);
    return !!channel&&L3>0&&W1>0&&(!productEngine()||
      (!!selectedEngine()&&!!productReferenceSelection().model&&Object.values(ENGINE_QTY_FIELDS).every(id=>$(id).value!==''&&$(id).checkValidity())));
  }
  function initStandaloneProductCalculator(){setProductFixedFields();if(['ES','HSC'].includes(productBaseplateFamily)){renderEsReferenceSelectors();renderProductRecommendation();autoFillProductBaseplate()}else{renderEsReferenceSelectors();clearProductCalculator();renderProductRecommendation();updateProductCalculator()}}
  function updateProductCalculator(){
    updateProductCalculatorModifiedState();setProductFixedFields();
    const ready=productCalcReady();
    if(!ready){if($('productBaseplateQuote'))$('productBaseplateQuote').disabled=true;if($('productBaseplateAssembly'))$('productBaseplateAssembly').disabled=true;if($('productBaseplateCalcBreakdown'))$('productBaseplateCalcBreakdown').innerHTML='';if($('productBaseplateCalcTotal'))$('productBaseplateCalcTotal').textContent='—';return}
    const config=productBaseplateConfiguration(),calc=calculateCost(config);
    const engine=productEngine()?selectedEngine():null;
    const tank=engine?window.KeySuiteEngine.getTankPrice(engine.id,config.tankSizeOverride):0;
    for(const id of [...Object.values(ENGINE_QTY_FIELDS),'productBaseplateEngineTank']){
      const input=$(id);
      input.classList.toggle('baseplate-calc-modified',(!!engine||productBaseplateFamily==='HSC')&&input.value!==input.dataset.defaultValue);
    }
    if($('productBaseplateQuote'))$('productBaseplateQuote').disabled=!calc.available;if($('productBaseplateAssembly'))$('productBaseplateAssembly').disabled=!calc.available;
    if(!calc.available){
      const host=$('productBaseplateCalcBreakdown');
      if(host)host.innerHTML=calc.message?`<tr><td colspan="2">${esc(calc.message)}</td></tr>`:'';
      if($('productBaseplateCalcTotal'))$('productBaseplateCalcTotal').textContent='—';
      return;
    }
    const rows=[['C-Channel Material',calc.material],['Paint',calc.paint],['Thinner',calc.thinner],['Welding Rod',calc.welding],['Drilling',calc.drilling],['Bolt & Nut',calc.boltNut],['Oxygen',calc.oxygen],['Labour',calc.labour],['MISC',calc.misc]];
    if(engine?.cooling==='Water Cooled')rows.push(['Tank Cost',tank]);
    const host=$('productBaseplateCalcBreakdown');
    if(host)host.innerHTML=rows.map(([label,value])=>`<tr><td>${esc(label)}</td><td>${value==null?'Configure tank price':money(value)}</td></tr>`).join('');
    $('productBaseplateCalcTotal').textContent=tank==null?
      `${money(calc.total)} fabrication · costing incomplete`:money(calc.total+tank);
  }
  function showProductBaseplateFamily(family){
    if(productEngine()){
      enginePick('').checked=false;
      setProductEngineMode();
    }
    productBaseplateFamily=['ES','ISO','HSC'].includes(String(family||'').toUpperCase())?String(family).toUpperCase():'';
    if(productBaseplateFamily&&enginePick('Type')){
      enginePick('Type').value='Water Cooled';
      for(const key of ['Hp','Rpm','Model','Tank'])enginePick(key).value='';
    }
    if(productBaseplateFamily==='ES')setProductRecommendationCollapsed(true);
    renderProductCalculatorState();
  }
  function renderProductCalculatorState(){
    const chooser=$('productBaseplateFamilyChooser'),panel=$('productBaseplateEsPanel'),total=$('productBaseplateCalcTotal'),isEs=productBaseplateFamily==='ES',isHsc=productBaseplateFamily==='HSC',isIso=productBaseplateFamily==='ISO';
    if(chooser)chooser.hidden=!!productBaseplateFamily;if(panel)panel.hidden=!productBaseplateFamily;if(total)total.hidden=!productBaseplateFamily;if($('productBaseplateIsoPanel'))$('productBaseplateIsoPanel').hidden=true;
    panel?.classList.toggle('iso-baseplate-mode',false);if($('productBaseplateFamilyTitle'))$('productBaseplateFamilyTitle').textContent=`${productBaseplateFamily} Baseplate`;
    if($('productBaseplateFixedTitle'))$('productBaseplateFixedTitle').textContent=`${productBaseplateFamily} Fabrication Quantities`;
    if($('productBaseplateFormulaHelp'))$('productBaseplateFormulaHelp').textContent=`Formula: C-channel material uses Length × No. of Length + Width × No. of Width, waste factor, source price and 6000 mm stock length, rounded upward by the ${productBaseplateFamily} price book. Fabrication quantities come from the same book.`;
    if(!productBaseplateFamily)return;
    if(!isHsc&&!productEngine())for(const id of Object.values(ENGINE_QTY_FIELDS)){
      $(id).readOnly=true;$(id).tabIndex=-1;$(id).removeAttribute('data-product-bp-calculator');
    }
    const select=$('productBaseplateCalcChannel');if(select&&!select.options.length)select.innerHTML='<option value="">Select</option>'+C_CHANNELS.map(x=>`<option value="${esc(x)}">${esc(x.replace(/ x /g,' × '))}</option>`).join('');
    const help=$('productBaseplateCalcHelp');if(help)help.textContent=isHsc?'Select the HSC pump and driver or enter verified fabrication dimensions.':isEs?'Select Pump Series / Pump Model / Motor HP / Pole. KeySuite fills Baseplate Size / Length / Width automatically; manual changes are highlighted. ES fabrication quantities stay fixed.':'Select ISO Pump Series / Pump Model / Motor HP / Pole, then enter verified ISO Baseplate Size, Length and Width. ISO costing remains independent.';
    if(productEngine()){updateProductCalculator();return;}
    initStandaloneProductCalculator();
    if(isHsc){for(const [key,id] of Object.entries(ENGINE_QTY_FIELDS)){setProductCalcDefault($(id),hscSettings.general[key]??'');$(id).readOnly=false;$(id).tabIndex=0;$(id).setAttribute('data-product-bp-calculator','');}}
    updateProductCalculator();
  }
  function render(){
    style();renderChannels();const gen=$('baseplateGeneralInputs');if(gen)gen.innerHTML=generalRows();const engineGen=$('baseplateEngineGeneralInputs');if(engineGen)engineGen.innerHTML=generalRows(true);if($('baseplatePriceFamilyTitle'))$('baseplatePriceFamilyTitle').textContent=`Baseplate · ${priceFamily}`;if($('baseplatePriceFamilyHelp'))$('baseplatePriceFamilyHelp').textContent=priceFamily!=='ES'?`Independent ${priceFamily} fabrication costing. Enter verified prices and quantities.`:'Adjustable ES fabrication costing from 010 - Baseplate (Pricelist) - 260813 - V1.1.xlsx.';
    const select=$('baseplateCalcChannel');if(select){const previous=select.value;select.innerHTML='<option value="">Select</option>'+C_CHANNELS.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('');if(C_CHANNELS.includes(previous))select.value=previous}
    document.querySelectorAll('[data-baseplate-save]').forEach(save=>save.disabled=!canEdit());renderGeneralLock();renderCalculatorState();renderProductCalculatorState();
    const conflicts=fabricationConflicts(settings);
    if(conflicts.length)message('Saved fabrication prices differ (Motor / Engine): '+conflicts.map(key=>`${key} ${settings.general[key]??'blank'} / ${settings.engineGeneral[key]??'blank'}`).join(', ')+'. Review both panels before saving the approved shared prices.','error');
  }
  function readUi(){
    const next=clone(settings);
    next.cChannels=sharedChannels();
    if(channelEditing)document.querySelectorAll('[data-bp-channel]').forEach(tr=>{
      tr.querySelectorAll('[data-bp-channel-field]').forEach(input=>{
        next.cChannels[tr.dataset.bpChannel][input.dataset.bpChannelField]=input.value===''?null:Math.max(0,number(input.value));
      });
    });
    if(generalEditing)document.querySelectorAll('[data-bp-general]').forEach(input=>{
      next.general[input.dataset.bpGeneral]=priceFamily==='HSC'&&input.value===''?null:Math.max(0,number(input.value));
    });
    if(engineEditing)document.querySelectorAll('[data-bp-engine-general]').forEach(input=>{
      next.engineGeneral[input.dataset.bpEngineGeneral]=priceFamily==='HSC'&&input.value===''?null:Math.max(0,number(input.value));
    });
    return next;
  }
  function updateCalculator(){
    updateCalculatorModifiedState();
    if(priceFamily==='ES'&&!esResult()){if($('baseplateCalcBreakdown'))$('baseplateCalcBreakdown').innerHTML='';if($('baseplateCalcTotal'))$('baseplateCalcTotal').textContent='—';return}
    const preview=readUi(),calc=calculateCost({settings:preview,channelPreview:preview.cChannels,cChannel:$('baseplateCalcChannel')?.value,L3:$('baseplateCalcL3')?.value,W1:$('baseplateCalcW1')?.value,drillingQty:$('baseplateCalcDrillingQty')?.value,boltNutQty:$('baseplateCalcBoltQty')?.value});
    if(!calc.available){if($('baseplateCalcBreakdown'))$('baseplateCalcBreakdown').innerHTML='';if($('baseplateCalcTotal'))$('baseplateCalcTotal').textContent='—';return}
    const host=$('baseplateCalcBreakdown');if(host)host.innerHTML=[['C-Channel Material',calc.material],['Paint',calc.paint],['Thinner',calc.thinner],['Welding Rod',calc.welding],['Drilling',calc.drilling],['Bolt & Nut',calc.boltNut],['Oxygen',calc.oxygen],['Labour',calc.labour],['MISC',calc.misc]].map(([label,value])=>`<tr><td>${esc(label)}</td><td>${money(value)}</td></tr>`).join('');if($('baseplateCalcTotal'))$('baseplateCalcTotal').textContent=money(calc.total)
  }
  const panels={
    saveBaseplatePricingChannel:{unlock:'baseplateUnlockChannels',field:'[data-bp-channel-field]',
      editing:()=>channelEditing,lock:()=>setChannelEditing(false),open:()=>setChannelEditing(true),key:'cChannels'},
    saveBaseplatePricing:{unlock:'baseplateUnlockGeneral',field:'[data-bp-general]',
      editing:()=>generalEditing,lock:()=>setGeneralEditing(false),open:()=>setGeneralEditing(true),key:'general'},
    saveEngineBaseplatePricing:{unlock:'baseplateUnlockEngineGeneral',field:'[data-bp-engine-general]',
      editing:()=>engineEditing,lock:()=>{engineEditing=false;renderGeneralLock();},
      open:()=>{engineEditing=true;renderGeneralLock();},key:'engineGeneral'},
  };
  async function save(event){
    const button=event.currentTarget,panel=panels[button.id];
    if(saving||!canEdit()||!panel?.editing())return;
    const fields=[...document.querySelectorAll(panel.field)];
    const next=clone(settings), family=priceFamily;
    if(fields.some(input=>!input.checkValidity()||(panel.key!=='cChannels'&&family!=='HSC'&&input.value===''))){
      message('Enter a valid non-negative number in each field of this panel.','error');return;
    }
    next[panel.key]=readUi()[panel.key];
    if(family!=='HSC'&&panel.key!=='cChannels'){
      const conflicts=fabricationConflicts(settings);
      if(conflicts.length){
        const detail=conflicts.map(key=>`${key}: Motor ${settings.general[key]??'blank'}, Engine ${settings.engineGeneral[key]??'blank'}, proposed ${next[panel.key][key]}`).join('\n');
        if(!window.confirm(`Apply these shared fabrication prices for ${family}?\n\n${detail}`))return;
      }
      for(const key of fabricationPriceFields){
        next.general[key]=next[panel.key][key];
        delete next.engineGeneral[key];
      }
    }
    if(panel.key!=='cChannels'){
      const legacy=legacyBooks[family]?.cChannels||legacyBooks[family]?.c_channels;
      if(legacy)next.cChannels=clone(legacy);
      else delete next.cChannels;
    }
    if(panel.key!=='cChannels'&&positiveGeneral.some(key=>!(next[panel.key][key]>0))){
      message('Waste Factor, Rounding and all coverage values must be greater than zero.','error');return;
    }
    const client=window.KeySuiteAuth?.getClient?.();
    if(!client){message('Supabase is not connected.','error');return;}
    saving=true;
    const buttons=[...document.querySelectorAll('[data-baseplate-save]')],label=button.textContent;
    buttons.forEach(control=>control.disabled=true);
    fields.forEach(field=>field.readOnly=true);
    button.textContent='Saving…';
    message('Saving Baseplate costing…');
    try{
      if(panel.key==='cChannels'){
        if(channelConflicts.length)throw new Error('Resolve the listed legacy C-Channel costing conflicts before saving.');
        const {data,error}=await client.rpc('keysuite_save_shared_c_channel_v50109',{
          p_costing:next.cChannels,p_expected:savedChannels});
        if(error)throw error;
        savedChannels=clone(data);
        if(window.KEYSUITE_SECURE_DATA)window.KEYSUITE_SECURE_DATA.sharedCChannelCosting=clone(data);
        panel.lock();
        updateCalculator();
        updateProductCalculator();
        message('Shared C-Channel costing saved.');
        window.dispatchEvent(new CustomEvent('keysuite-baseplate-costing-changed'));
        return;
      }
      const rpc=family==='ISO'?'keysuite_save_iso_baseplate_costing_v50064':'keysuite_save_baseplate_costing_v40401';
      const {data,error}=family==='HSC'
        ?await client.rpc('keysuite_save_hsc_baseplate_panel_v50107',{p_panel:panel.key,p_values:next[panel.key]})
        :await client.rpc(rpc,{p_costing:next});
      if(error)throw error;
      const saved=normalize({...next,...(data||{})});
      if(family==='HSC')hscSettings=saved;
      else if(family==='ISO')isoSettings=saved;
      else esSettings=saved;
      const secure=window.KEYSUITE_SECURE_DATA;
      if(secure&&family!=='HSC')secure[family==='ISO'?'isoBaseplateCosting':'baseplateCosting']=clone(saved);
      if(family===priceFamily){
        settings=saved;
        panel.lock();
        updateCalculator();
        if(family!=='HSC')render();
        if(productBaseplateFamily===family)updateProductCalculator();
        message(`${family} Baseplate costing saved.`);
      }
      window.dispatchEvent(new CustomEvent('keysuite-baseplate-costing-changed',{detail:{family,settings:clone(saved)}}));
    }catch(error){
      fields.forEach(field=>field.readOnly=false);
      if(family===priceFamily)message(`Unable to save ${family} Baseplate costing. ${error.message||error}`,'error');
    }finally{
      saving=false;
      button.textContent=label;
      buttons.forEach(control=>control.disabled=!canEdit());
    }
  }
  function bind(){if(bound)return;bound=true;$('productBaseplateHscButton')?.addEventListener('click',()=>showProductBaseplateFamily('HSC'));bindProductEngine();for(const panel of Object.values(panels))window.KeySuiteCostingHold($(panel.unlock),()=>canEdit()&&!saving&&!panel.editing(),panel.open);document.querySelectorAll('[data-baseplate-family]').forEach(button=>button.addEventListener('click',()=>window.KeySuiteBaseplate.setPriceFamily(button.dataset.baseplateFamily)));document.querySelectorAll('[data-baseplate-save]').forEach(button=>button.addEventListener('click',save));document.getElementById('baseplatePriceList')?.addEventListener('input',event=>{if(event.target?.matches?.('[data-bp-general],[data-bp-channel-field],[data-bp-calculator]')){if(event.target.matches('[data-bp-calculator]'))event.target.dataset.touched='1';updateCalculator()}});document.getElementById('baseplatePriceList')?.addEventListener('change',event=>{if(event.target?.matches?.('[data-bp-calculator]')){event.target.dataset.touched='1';updateCalculator()}});document.getElementById('productBaseplate')?.addEventListener('input',event=>{if(event.target?.matches?.('[data-product-bp-calculator]')){event.target.dataset.touched='1';updateProductCalculator();saveProductEngine()}});document.getElementById('productBaseplate')?.addEventListener('change',event=>{if(event.target?.matches?.('[data-product-bp-calculator]')){event.target.dataset.touched='1';updateProductCalculator();saveProductEngine()}});$('productBaseplateEsButton')?.addEventListener('click',()=>showProductBaseplateFamily('ES'));$('productBaseplateIsoButton')?.addEventListener('click',()=>showProductBaseplateFamily('ISO'));$('productBaseplateIsoBack')?.addEventListener('click',()=>showProductBaseplateFamily(''));$('productBaseplateBack')?.addEventListener('click',()=>showProductBaseplateFamily(''));$('productBaseplateRecommendationToggle')?.addEventListener('click',()=>setProductRecommendationCollapsed(!productRecommendationCollapsed));$('productBaseplateAssembly')?.addEventListener('click',assembleProductBaseplate);$('productBaseplateQuote')?.addEventListener('click',quoteProductBaseplate);$('productBaseplateEsSeries')?.addEventListener('change',()=>handleProductReferenceChange({seriesChanged:true}));$('productBaseplateEsModel')?.addEventListener('change',()=>handleProductReferenceChange());$('productBaseplateEsMotorHp')?.addEventListener('change',()=>handleProductReferenceChange());$('productBaseplateEsPole')?.addEventListener('change',()=>handleProductReferenceChange({poleChanged:true}))}
  function init(data,userAccess){access=userAccess||access;legacyBooks.ES=data?.baseplateCosting;legacyBooks.ISO=data?.isoBaseplateCosting;const master=data?.sharedCChannelCosting;savedChannels=master&&Object.keys(master).length?master:null;esSettings=normalize(data?.baseplateCosting||esSettings);isoSettings=normalize({...(data?.isoBaseplateCosting||{}),family:'ISO'});settings=bookFor(priceFamily);bind();render()}
  function pageShown(id){if(id==='baseplatePriceList')render();if(id==='productBaseplate'){style();setProductRecommendationCollapsed(true);showProductBaseplateFamily('')}}
  function decoratePumpsetResult(result){if(!result?.available)return result;try{result.baseplateCost=calculateForPumpset(result)}catch(_){}return result}
  document.addEventListener('KEYSUITE_MOTOR_BASEPLATE_RESULT',event=>{const result=event?.detail?.result;if(result?.available){decoratePumpsetResult(result);window.KEYSUITE_LAST_ES_BASEPLATE_COST=result.baseplateCost;populateCalculator(result,{force:true});renderCalculatorState()}});
  document.addEventListener('KEYSUITE_V40205_READY',()=>{if(productBaseplateFamily==='ES'){renderEsReferenceSelectors();renderProductRecommendation()}});
  window.KeySuiteBaseplate={referencePumpsetGeometry,getProductConfiguration:productBaseplateConfiguration,init,pageShown,render,calculateCost,calculateForPumpset,decoratePumpsetResult,backToChooser:()=>{if(!productBaseplateFamily)return false;showProductBaseplateFamily('');return true},setHscCosting:data=>{legacyBooks.HSC=data;hscSettings=normalize({...data,family:'HSC'});if(priceFamily==='HSC'){settings=hscSettings;render();}},getSettings:family=>clone({...bookFor(String(family||'ES').toUpperCase()),cChannels:sharedChannels()}),defaults:()=>clone(DEFAULTS),setPriceFamily:family=>{priceFamily=['ISO','HSC'].includes(String(family).toUpperCase())?String(family).toUpperCase():'ES';settings=bookFor(priceFamily);generalEditing=false;engineEditing=false;channelEditing=false;clearCalculator();render()}};
})();

(() => {
  'use strict';
  if(window.__KEYSUITE_AUTH_V42918_ACTIVE__)return;
  window.__KEYSUITE_AUTH_V42918_ACTIVE__=true;
  // A just-activated service worker can briefly expose a cached pre-V4.29.18
  // shell. Retire its client before this cache-busted Auth runtime takes over.
  try{window.KeySuiteAuth?.getClient?.()?.auth?.dispose?.()}catch(_){}
  const el=id=>document.getElementById(id);
  let client=null;
  let session=null;
  let access=null;
  let profile=null;
  let pendingSignatureData=null;
  let removeSignatureRequested=false;
  const AUTH_REQUEST_TIMEOUT_MS=6000;
  const AUTH_STARTUP_TIMEOUT_MS=8000;
  const SECURE_DATA_TIMEOUT_MS=20000;
  const MODULE_INIT_TIMEOUT_MS=12000;
  let authSubscription=null;
  let signInPending=false;
  let accessWatchTimer=0,accessWatchRunning=false;

  function timeoutError(label='Authentication'){
    const error=new Error(`${label} timed out. Please try again.`);error.code='KEYSUITE_AUTH_TIMEOUT';return error;
  }
  function withDeadline(promise,label,timeoutMs=AUTH_STARTUP_TIMEOUT_MS){
    let timer=0;
    return Promise.race([
      Promise.resolve(promise),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(timeoutError(label)),timeoutMs)})
    ]).finally(()=>clearTimeout(timer));
  }
  function timeoutFetch(input,init={},timeoutMs){
    const url=String(typeof input==='string'?input:input?.url||'');
    const requestTimeout=Number(timeoutMs)||(/\/auth\/v1\//i.test(url)?AUTH_REQUEST_TIMEOUT_MS:SECURE_DATA_TIMEOUT_MS);
    const controller=new AbortController();
    const upstream=init?.signal;
    const abort=()=>controller.abort(upstream?.reason);
    if(upstream){if(upstream.aborted)abort();else upstream.addEventListener('abort',abort,{once:true})}
    const label=/\/auth\/v1\//i.test(url)?'Authentication request':'Secure data request';
    const timer=setTimeout(()=>controller.abort(timeoutError(label)),requestTimeout);
    return fetch(input,{...init,signal:controller.signal}).catch(error=>{
      if(controller.signal.aborted&&!upstream?.aborted)throw timeoutError(label);
      throw error;
    }).finally(()=>{
      clearTimeout(timer);
      if(upstream)upstream.removeEventListener?.('abort',abort);
    });
  }
  function createAuthClient(){
    const cfg=window.KEYSUITE_CONFIG;
    return window.supabase.createClient(cfg.supabaseUrl.trim(),cfg.supabaseAnonKey.trim(),{
      global:{fetch:timeoutFetch},
      auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
    });
  }
  function disposeAuthClient(){
    try{authSubscription?.unsubscribe?.()}catch(_){}
    authSubscription=null;
    try{client?.auth?.dispose?.()}catch(_){}
  }
  function readInitialSession(authClient=client,timeoutMs=AUTH_STARTUP_TIMEOUT_MS){
    return withDeadline(authClient.auth.getSession(),'Session check',timeoutMs);
  }
  function installAuthListener(){
    if(authSubscription)return;
    const result=client.auth.onAuthStateChange((event,nextSession)=>{
      if(event==='PASSWORD_RECOVERY'){
        authFlowMode='recovery';
        recoveryFlowPending=true;
        inviteFlowPending=false;
        if(nextSession)session=nextSession;
      }
      if(event==='SIGNED_OUT'){clearSecureContext();showLogin()}
    });
    authSubscription=result?.data?.subscription||result||true;
  }

  function initialAuthFlow(){
    try{
      const url=new URL(location.href);
      const explicit=String(url.searchParams.get('keysuite_auth')||'').toLowerCase();
      if(explicit==='invite'||explicit==='recovery')return explicit;
    }catch(_){}
    if(/(?:[?#&])type=recovery(?:&|$)/i.test(location.href)||/type=recovery/i.test(location.hash))return 'recovery';
    if(/(?:[?#&])type=invite(?:&|$)/i.test(location.href)||/type=invite/i.test(location.hash))return 'invite';
    return '';
  }
  let authFlowMode=initialAuthFlow();
  let inviteFlowPending=authFlowMode==='invite';
  let recoveryFlowPending=authFlowMode==='recovery';

  function authRedirectUrl(mode=''){
    const cfg=window.KEYSUITE_CONFIG||{};
    let base=String(cfg.authRedirectUrl||'').trim();
    if(!/^https:\/\//i.test(base)){
      base=(location.hostname==='localhost'||location.hostname==='127.0.0.1')
        ?'https://iraychan.github.io/KeySuite/'
        :`${location.origin}${location.pathname}`;
    }
    try{
      const url=new URL(base,location.href);
      if(mode)url.searchParams.set('keysuite_auth',mode);
      return url.toString();
    }catch(_){return base}
  }

  function clearAuthCallbackUrl(){
    try{
      const url=new URL(location.href);
      ['keysuite_auth','code','type'].forEach(key=>url.searchParams.delete(key));
      url.hash='';
      history.replaceState(null,'',`${url.pathname}${url.search}`);
    }catch(_){}
  }

  function configReady(){
    const cfg=window.KEYSUITE_CONFIG||{};
    return /^https:\/\/.+\.supabase\.co\/?$/i.test(String(cfg.supabaseUrl||'').trim())&&String(cfg.supabaseAnonKey||'').trim().length>20&&!String(cfg.supabaseAnonKey).includes('PASTE_');
  }
  function setView(name){el('loginView').classList.toggle('hidden',name!=='login');el('loadingView').classList.toggle('hidden',name!=='loading');el('appView').classList.toggle('hidden',name!=='app')}
  function message(text,type='error'){const box=el('loginMessage');box.textContent=text||'';box.className=text?`auth-message show ${type}`:'auth-message'}
  function busy(on){el('loginButton').disabled=on;el('loginButton').textContent=on?'Signing in…':'Sign in';el('loginEmail').disabled=on;el('loginPassword').disabled=on}
  function stopAccessWatch(){if(accessWatchTimer)clearInterval(accessWatchTimer);accessWatchTimer=0}
  function showLogin(text='',type='error'){stopAccessWatch();const key=el('keyButton');if(key){key.hidden=true;key.style.display='none'}setView('login');busy(false);message(text,type);el('loginPassword').value='';lockSelector()}
  function showLoading(text){el('loadingText').textContent=text||'Checking secure access…';setView('loading')}
  function friendly(error){const text=String(error?.message||'').toLowerCase();if(text.includes('invalid login credentials'))return 'The email or password is incorrect.';if(text.includes('email not confirmed'))return 'This email account has not been confirmed yet.';if(text.includes('rate limit'))return 'Too many attempts. Please try again later.';return error?.message||'Unable to sign in.'}
  function unlockSelector(){window.KeySuiteSelectorFirstOpen?.prewarm?.()}
  function lockSelector(){/* V3.8.5: keep CHC/ES selector engines loaded. The authenticated app view is already hidden at login, and blanking both iframes caused the shared Selection launch regression. */for(const id of ['productSelectorFrame','productCrSelectorFrame','productBfiSelectorFrame']){const frame=el(id);if(frame&&frame.getAttribute('src')!=='about:blank')frame.src='about:blank'}}

  async function verify(email){
    const {data,error}=await client.from('ks_user_access').select('email,employee_id,company_id,role,display_name,active').eq('email',String(email||'').toLowerCase()).limit(1);
    if(error)throw new Error(`Access check failed: ${error.message}`);
    return data?.[0]?.active?data[0]:null;
  }
  async function checkAccessStillActive(){
    if(accessWatchRunning||!client||!session?.user?.email)return true;accessWatchRunning=true;
    try{
      const current=await verify(session.user.email);if(current)return true;
      try{await client.auth.signOut({scope:'local'})}catch(_){}
      clearSecureContext();showLogin('This account has been archived. Contact the Owner if access should be restored.');return false;
    }catch(error){console.warn('Approved-user status could not be refreshed.',error);return true}
    finally{accessWatchRunning=false}
  }
  function startAccessWatch(){stopAccessWatch();accessWatchTimer=setInterval(checkAccessStillActive,30000)}
  async function loadData(userAccess=null){
    const optional=async(label,query)=>{
      try{
        const result=await query;if(result.error)throw result.error;return result;
      }catch(error){console.warn(label+' unavailable',error);return {data:[]}}
    };
    const optionalCatalogue=Promise.all([
      optional('CHC C4 Price List',client.from('ks_products_chc_g1').select('*').order('source_row')),
      optional('CHC Seal Add-ons',client.from('ks_chc_mechanical_seal_addons').select('*').order('generation_code').order('min_series')),
      optional('BFI Price List',client.from('ks_products_bfi').select('*').eq('status','active').order('source_row')),
      optional('B/BCP Price List',client.from('ks_products_bc').select('*').eq('active',true).order('source_row')),
      optional('G Price List',client.from('ks_products_g').select('*').eq('active',true).order('source_row')),
      optional('BGF Price List',client.from('ks_products_bgf').select('*').eq('status','active').order('source_row')),
      optional('Customer pricing',client.rpc('keysuite_get_customer_pricing_v222'))
    ]);

    const [companies,users,categories,products,esProducts,gwsProducts,keyplcProducts,manifoldProducts,motorProducts,couplingProducts,settings]=await Promise.all([
      client.from('ks_companies').select('*').order('company_name'),
      client.from('ks_company_users').select('*').order('full_name'),
      client.from('ks_pricing_categories').select('*').order('category_name'),
      client.from('ks_products_chc').select('*').order('source_row'),
      client.from('keysuite_active_es_v50088').select('*').order('source_row'),
      client.from('ks_products_gws').select('*').eq('status','active').order('source_row'),
      client.from('ks_products_keyplc').select('*').eq('status','active').order('source_row'),
      client.from('ks_products_manifold').select('*').eq('status','active').order('section').order('source_row'),
      client.from('ks_products_motor').select('*').eq('active',true).order('efficiency_class').order('hp').order('pole'),
      client.from('ks_products_coupling').select('*').eq('active',true).order('component_type').order('source_row'),
      client.from('ks_app_settings').select('*').eq('id','default').limit(1)
    ]);
    const failed=[companies,users,categories,products,esProducts,gwsProducts,keyplcProducts,manifoldProducts,motorProducts,couplingProducts,settings].find(x=>x.error);if(failed?.error)throw new Error(failed.error.message);
    const [chcG1Products,chcSealAddons,bfiProducts,bcProducts,gProducts,bgfProducts,customerPricing]=await optionalCatalogue;
    const customerPricingRows=Array.isArray(customerPricing.data)?customerPricing.data:
      customerPricing.data?[customerPricing.data]:[];
    const setting=settings.data?.[0]||{};
    const parseJson=value=>{if(!value)return{};if(typeof value==='object')return value;try{return JSON.parse(value)}catch(_){return{}}};
    const baseplateCosting=parseJson(setting.baseplate_costing),isoBaseplateCosting=parseJson(setting.iso_baseplate_costing);
    const chcG2UsdMultiplier=Number(setting.chc_g2_usd_multiplier??setting.chc_usd_multiplier??setting.usd_multiplier??5.8);
    const chcG2RmbMultiplier=Number(setting.chc_g2_rmb_multiplier??setting.chc_rmb_multiplier??setting.rmb_multiplier??.65);
    const chcG1UsdMultiplier=Number(setting.chc_g1_usd_multiplier??chcG2UsdMultiplier);
    const chcG1RmbMultiplier=Number(setting.chc_g1_rmb_multiplier??chcG2RmbMultiplier);
    const chcUsdMultiplier=chcG2UsdMultiplier;
    const chcRmbMultiplier=chcG2RmbMultiplier;
    const gwsUsdMultiplier=Number(setting.gws_usd_multiplier??setting.usd_multiplier??5.8);
    const gwsRmbMultiplier=Number(setting.gws_rmb_multiplier??setting.rmb_multiplier??.65);
    const bfiUsdMultiplier=Number(setting.bfi_usd_multiplier??1);
    const bfiRmbMultiplier=Number(setting.bfi_rmb_multiplier??1);
    const esUsdMultiplier=Number(setting.es_usd_multiplier??setting.usd_multiplier??5.8);
    const esRmbMultiplier=Number(setting.es_rmb_multiplier??setting.rmb_multiplier??.65);
    const isoUsdMultiplier=Number(setting.iso_usd_multiplier??setting.es_usd_multiplier??setting.usd_multiplier??5.8);
    const isoRmbMultiplier=Number(setting.iso_rmb_multiplier??setting.es_rmb_multiplier??setting.rmb_multiplier??.65);
    const keyplcUsdMultiplier=Number(setting.keyplc_usd_multiplier??setting.usd_multiplier??5.8);
    const keyplcRmbMultiplier=Number(setting.keyplc_rmb_multiplier??setting.rmb_multiplier??.65);
    const manifoldUsdMultiplier=Number(setting.manifold_usd_multiplier??setting.usd_multiplier??5.8);
    const manifoldRmbMultiplier=Number(setting.manifold_rmb_multiplier??setting.rmb_multiplier??.65);
    const motorUsdMultiplier=Number(setting.motor_usd_multiplier??setting.usd_multiplier??5.8);
    const motorRmbMultiplier=Number(setting.motor_rmb_multiplier??setting.rmb_multiplier??.65);
    const couplingUsdMultiplier=Number(setting.coupling_usd_multiplier??setting.usd_multiplier??5.8);
    const couplingRmbMultiplier=Number(setting.coupling_rmb_multiplier??setting.rmb_multiplier??.65);
    const crUsdMultiplier=Number(setting.cr_usd_multiplier??setting.usd_multiplier??5.8);
    const crRmbMultiplier=Number(setting.cr_rmb_multiplier??setting.rmb_multiplier??.65);
    const kvUsdMultiplier=Number(setting.kv_usd_multiplier??setting.cr_usd_multiplier??setting.usd_multiplier??5.8);
    const kvRmbMultiplier=Number(setting.kv_rmb_multiplier??setting.cr_rmb_multiplier??setting.rmb_multiplier??.65);
    const parseRules=value=>{if(!value)return{};if(typeof value==='object')return value;try{return JSON.parse(value)}catch(_){return{}}};
    const bool=(value,fallback=true)=>value===undefined||value===null?fallback:!!value;
    const normalizeRule=(raw={},fallback={})=>({margin:Number(raw.margin??fallback.margin??.38),normal:Number(raw.normal??fallback.normal??0),rare:Number(raw.rare??fallback.rare??0),trimming:Number(raw.trimming??fallback.trimming??0),transport:Number(raw.transport??fallback.transport??30),useCommission:bool(raw.useCommission??raw.use_commission??raw.includeCommission??raw.include_commission,fallback.useCommission??true),useSetDiscount:bool(raw.useSetDiscount??raw.use_set_discount??raw.includeSetDiscount??raw.include_set_discount,fallback.useSetDiscount??true),useFinalDiscount:bool(raw.useFinalDiscount??raw.use_final_discount??raw.includeFinalDiscount??raw.include_final_discount,fallback.useFinalDiscount??true),useFuelCharge:bool(raw.useFuelCharge??raw.use_fuel_charge??raw.includeFuelCharge??raw.include_fuel_charge,fallback.useFuelCharge??true),currencies:[...new Set((Array.isArray(raw.currencies)?raw.currencies:(Array.isArray(fallback.currencies)?fallback.currencies:[])).map(v=>String(v||'').toUpperCase()).filter(v=>['USD','RMB','MYR','STOCK'].includes(v)))]});
    const normalizedCustomerRows=window.KeySuiteCustomerSettings?.normalizeRows?.(customerPricingRows)||window.KeySuiteCompanySettings?.normalizeRows?.(customerPricingRows)||customerPricingRows.map(row=>window.KeySuiteCompanySettings?.normalizeRow?.(row)||row);
    return {
      version:'3.1',release_date:'2026-08-07',currency:setting.currency||'MYR',
      usd_multiplier:chcUsdMultiplier,rmb_multiplier:chcRmbMultiplier,myr_multiplier:1,
      productMultipliers:{...Object.fromEntries(['ENGINE','BGF','BGJ','G','B','BCP'].map(f=>[f,{USD:Number(setting[f.toLowerCase()+'_usd_multiplier']??chcG2UsdMultiplier),RMB:Number(setting[f.toLowerCase()+'_rmb_multiplier']??chcG2RmbMultiplier),MYR:1}])),...Object.fromEntries(['BSV','BSW'].map(f=>[f,{USD:Number(setting[f.toLowerCase()+'_usd_multiplier']??chcUsdMultiplier),RMB:Number(setting[f.toLowerCase()+'_rmb_multiplier']??chcRmbMultiplier),MYR:1}])),CHC:{USD:chcG2UsdMultiplier,RMB:chcG2RmbMultiplier,MYR:1},CHC_G1:{USD:chcG1UsdMultiplier,RMB:chcG1RmbMultiplier,MYR:1},CHC_G2:{USD:chcG2UsdMultiplier,RMB:chcG2RmbMultiplier,MYR:1},CR:{USD:crUsdMultiplier,RMB:crRmbMultiplier,MYR:1},KV:{USD:kvUsdMultiplier,RMB:kvRmbMultiplier,MYR:1},BFI:{USD:bfiUsdMultiplier,RMB:bfiRmbMultiplier,MYR:1},ES:{USD:esUsdMultiplier,RMB:esRmbMultiplier,MYR:1},ISO:{USD:isoUsdMultiplier,RMB:isoRmbMultiplier,MYR:1},GWS:{USD:gwsUsdMultiplier,RMB:gwsRmbMultiplier,MYR:1},KEYPLC:{USD:keyplcUsdMultiplier,RMB:keyplcRmbMultiplier,MYR:1},MANIFOLD:{USD:manifoldUsdMultiplier,RMB:manifoldRmbMultiplier,MYR:1},MOTOR:{USD:motorUsdMultiplier,RMB:motorRmbMultiplier,MYR:1},COUPLING:{USD:couplingUsdMultiplier,RMB:couplingRmbMultiplier,MYR:1},BASEPLATE:{USD:1,RMB:1,MYR:1}},
      fuel_price:Number(setting.fuel_price??2),fuel_base_price:Number(setting.fuel_base_price??2),fuel_efficiency:Number(setting.fuel_efficiency??6.3),return_journey:setting.return_journey!==false,baseplateCosting:baseplateCosting,isoBaseplateCosting:isoBaseplateCosting,sharedCChannelCosting:parseJson(setting.shared_c_channel_costing),keylabConfig:parseJson(setting.keylab_config),customerPricing:null,customerPricingRows:normalizedCustomerRows,
      companies:(companies.data||[]).map(c=>({id:c.id,name:c.company_name,category:c.pricing_category,delivery_distance:Number(c.delivery_distance||0),phone:c.company_phone,term_days:c.term_days,address:c.address,tin:c.tin_number,business_registration_no:c.business_registration_no,sst_no:c.sst_no,msic_code:c.msic_code,business_activities:c.business_activities})),
      users:(users.data||[]).map(u=>({id:u.id,company_id:u.company_id,source_company_id:u.source_company_id,prefix:u.prefix,name:u.full_name,phone:u.phone,email:u.email})),
      categories:(categories.data||[]).map(c=>{
        const rules=parseRules(c.product_rules),chcFallback={margin:Number(c.chc_margin??c.chc_factor??.38),normal:0,rare:0,transport:Number(c.transport??30),useCommission:true,useSetDiscount:true,useFinalDiscount:true,useFuelCharge:true,currencies:[]},otherFallback={margin:0,normal:0,rare:0,transport:0,useCommission:true,useSetDiscount:true,useFinalDiscount:true,useFuelCharge:true,currencies:[]};
        return {id:c.id,name:c.category_name,productRules:{CHC:normalizeRule(rules.CHC,chcFallback),CHC_G1:normalizeRule(rules.CHC_G1,otherFallback),CHC_G2:normalizeRule(rules.CHC_G2||rules.CHC,chcFallback),CR:normalizeRule(rules.CR,otherFallback),KV:normalizeRule(rules.KV,otherFallback),BFI:normalizeRule(rules.BFI,otherFallback),BDX:normalizeRule(rules.BDX,otherFallback),BGH:normalizeRule(rules.BGH,otherFallback),BGCH:normalizeRule(rules.BGCH||rules.BGSH,otherFallback),'BSW-G':normalizeRule(rules['BSW-G'],otherFallback),'BWO':normalizeRule(rules['BWO'],otherFallback),'DIVERTRON':normalizeRule(rules['DIVERTRON'],otherFallback),'SLJ':normalizeRule(rules['SLJ'],otherFallback),'SLK':normalizeRule(rules['SLK'],otherFallback),'BKP-A':normalizeRule(rules['BKP-A'],otherFallback),'BPF':normalizeRule(rules['BPF'],otherFallback),'BSS':normalizeRule(rules['BSS'],otherFallback),'JET':normalizeRule(rules['JET'],otherFallback),'BWD':normalizeRule(rules['BWD'],otherFallback),BMB:normalizeRule(rules.BMB,otherFallback),BPT:normalizeRule(rules.BPT,otherFallback),POOL:normalizeRule(rules.POOL,otherFallback),PM:normalizeRule(rules.PM,otherFallback),CHCA:normalizeRule(rules.CHCA,otherFallback),MOVITEK:normalizeRule(rules.MOVITEK,otherFallback),'DRAINAGE':normalizeRule(rules['DRAINAGE'],otherFallback),'BFI-A':normalizeRule(rules['BFI-A'],otherFallback),DPV_A:normalizeRule(rules.DPV_A,otherFallback),DPV_B:normalizeRule(rules.DPV_B,otherFallback),DPHM:normalizeRule(rules.DPHM,otherFallback),DRV:normalizeRule(rules.DRV,otherFallback),HU2:normalizeRule(rules.HU2,otherFallback),BSI:normalizeRule(rules.BSI,otherFallback),BHI:normalizeRule(rules.BHI,otherFallback),BGF:normalizeRule(rules.BGF,otherFallback),HSC:normalizeRule(rules.HSC,otherFallback),ENGINE:normalizeRule(rules.ENGINE,otherFallback),BGJ:normalizeRule(rules.BGJ,otherFallback),BRH:normalizeRule(rules.BRH,otherFallback),B:normalizeRule(rules.B,otherFallback),BCP:normalizeRule(rules.BCP,otherFallback),BSV:normalizeRule(rules.BSV,otherFallback),BSW:normalizeRule(rules.BSW,otherFallback),ISO:normalizeRule(rules.ISO,otherFallback),ES:normalizeRule(rules.ES,otherFallback),GWS:normalizeRule(rules.GWS,otherFallback),KEYPLC:normalizeRule(rules.KEYPLC,otherFallback),MANIFOLD:normalizeRule(rules.MANIFOLD,otherFallback),MOTOR:normalizeRule(rules.MOTOR,otherFallback),COUPLING:normalizeRule(rules.COUPLING,otherFallback),BASEPLATE:normalizeRule(rules.BASEPLATE,otherFallback)},margins:{CHC:chcFallback.margin,CHC_G2:chcFallback.margin},factors:{CHC:chcFallback.margin,CHC_G2:chcFallback.margin},transport:chcFallback.transport};
      }),
      products:(products.data||[]).filter(p=>String(p.id)!=='CHCP0316'&&p.model!=='CHC 45-10-2').map(p=>({
        id:p.id,productCategory:p.product_category,model:p.model,source_row:p.source_row,
        pricesByCurrency:{
          USD:{CHC:p.chc_usd===null?null:Number(p.chc_usd),CHCS:p.chcs_usd===null?null:Number(p.chcs_usd),CHCN:p.chcn_usd===null?null:Number(p.chcn_usd)},
          RMB:{CHC:p.chc_rmb===null?null:Number(p.chc_rmb),CHCS:p.chcs_rmb===null?null:Number(p.chcs_rmb),CHCN:p.chcn_rmb===null?null:Number(p.chcn_rmb)},
          MYR:{CHC:p.chc_myr===null?null:Number(p.chc_myr),CHCS:p.chcs_myr===null?null:Number(p.chcs_myr),CHCN:p.chcn_myr===null?null:Number(p.chcn_myr)}
        },
        rarityByCurrency:{
          USD:{CHC:String(p.chc_rarity_usd||'common').toLowerCase(),CHCS:String(p.chcs_rarity_usd||'common').toLowerCase(),CHCN:String(p.chcn_rarity_usd||'common').toLowerCase()},
          RMB:{CHC:String(p.chc_rarity_rmb||'common').toLowerCase(),CHCS:String(p.chcs_rarity_rmb||'common').toLowerCase(),CHCN:String(p.chcn_rarity_rmb||'common').toLowerCase()},
          MYR:{CHC:String(p.chc_rarity_myr||'common').toLowerCase(),CHCS:String(p.chcs_rarity_myr||'common').toLowerCase(),CHCN:String(p.chcn_rarity_myr||'common').toLowerCase()}
        }
      })),
      chcG1Products:(chcG1Products.data||[]).map(p=>({
        id:p.id,generation:'G1',productCategory:p.product_category||'CHC C4',model:p.model,source_row:p.source_row,
        pricesByCurrency:{
          USD:{CHC:p.chc_usd===null?null:Number(p.chc_usd),CHCS:p.chcs_usd===null?null:Number(p.chcs_usd),CHCN:p.chcn_usd===null?null:Number(p.chcn_usd)},
          RMB:{CHC:p.chc_rmb===null?null:Number(p.chc_rmb),CHCS:p.chcs_rmb===null?null:Number(p.chcs_rmb),CHCN:p.chcn_rmb===null?null:Number(p.chcn_rmb)},
          MYR:{CHC:p.chc_myr===null?null:Number(p.chc_myr),CHCS:p.chcs_myr===null?null:Number(p.chcs_myr),CHCN:p.chcn_myr===null?null:Number(p.chcn_myr)}
        },
        rarityByCurrency:{
          USD:{CHC:String(p.chc_rarity_usd||'common').toLowerCase(),CHCS:String(p.chcs_rarity_usd||'common').toLowerCase(),CHCN:String(p.chcn_rarity_usd||'common').toLowerCase()},
          RMB:{CHC:String(p.chc_rarity_rmb||'common').toLowerCase(),CHCS:String(p.chcs_rarity_rmb||'common').toLowerCase(),CHCN:String(p.chcn_rarity_rmb||'common').toLowerCase()},
          MYR:{CHC:String(p.chc_rarity_myr||'common').toLowerCase(),CHCS:String(p.chcs_rarity_myr||'common').toLowerCase(),CHCN:String(p.chcn_rarity_myr||'common').toLowerCase()}
        }
      })),
      chcSealAddons:(chcSealAddons.data||[]).map(row=>({generation:String(row.generation_code||'G2').toUpperCase(),groupCode:row.group_code,minSeries:Number(row.min_series),maxSeries:Number(row.max_series),sicSicMyr:Number(row.sic_sic_myr),tcTcMyr:Number(row.tc_tc_myr)})),
      bfiProducts:(()=>{
        const staticRows=window.KeySuiteBFIProductData?.models||[];
        const byModel=new Map((bfiProducts.data||[]).map(r=>[String(r.model||'').toLowerCase(),r]));
        return staticRows.map(base=>{const r=byModel.get(String(base.model||'').toLowerCase())||{};const rarity=(k)=>String(r[k]||'common').toLowerCase(),value=k=>r[k]===null||r[k]===undefined?0:Number(r[k]);return {...base,id:r.id||base.id,source_row:r.source_row||base.source_row,pricesByCurrency:{USD:{'1Ph':r.price_usd_1ph===null||r.price_usd_1ph===undefined?base.pricesByCurrency?.USD?.['1Ph']:Number(r.price_usd_1ph),'3Ph':r.price_usd_3ph===null||r.price_usd_3ph===undefined?base.pricesByCurrency?.USD?.['3Ph']:Number(r.price_usd_3ph)},RMB:{'1Ph':r.price_rmb_1ph===null||r.price_rmb_1ph===undefined?base.pricesByCurrency?.RMB?.['1Ph']:Number(r.price_rmb_1ph),'3Ph':r.price_rmb_3ph===null||r.price_rmb_3ph===undefined?base.pricesByCurrency?.RMB?.['3Ph']:Number(r.price_rmb_3ph)},MYR:{'1Ph':r.price_myr_1ph===null||r.price_myr_1ph===undefined?base.pricesByCurrency?.MYR?.['1Ph']:Number(r.price_myr_1ph),'3Ph':r.price_myr_3ph===null||r.price_myr_3ph===undefined?base.pricesByCurrency?.MYR?.['3Ph']:Number(r.price_myr_3ph)}},rarityByCurrency:{USD:{'1Ph':rarity('rarity_usd_1ph'),'3Ph':rarity('rarity_usd_3ph')},RMB:{'1Ph':rarity('rarity_rmb_1ph'),'3Ph':rarity('rarity_rmb_3ph')},MYR:{'1Ph':rarity('rarity_myr_1ph'),'3Ph':rarity('rarity_myr_3ph')}},bfinPricesByCurrency:{USD:{'1Ph':value('price_bfin_usd_1ph'),'3Ph':value('price_bfin_usd_3ph')},RMB:{'1Ph':value('price_bfin_rmb_1ph'),'3Ph':value('price_bfin_rmb_3ph')},MYR:{'1Ph':value('price_bfin_myr_1ph'),'3Ph':value('price_bfin_myr_3ph')}},bfinRarityByCurrency:{USD:{'1Ph':rarity('rarity_bfin_usd_1ph'),'3Ph':rarity('rarity_bfin_usd_3ph')},RMB:{'1Ph':rarity('rarity_bfin_rmb_1ph'),'3Ph':rarity('rarity_bfin_rmb_3ph')},MYR:{'1Ph':rarity('rarity_bfin_myr_1ph'),'3Ph':rarity('rarity_bfin_myr_3ph')}}};});
      })(),
      bgfProducts:(bgfProducts.data||[]),bcProducts:bcProducts.data||[],gProducts:(gProducts.data||[]),
      esProducts:(esProducts.data||[]).map(p=>({id:p.id,model:p.model,source_row:p.source_row,rarity:String(p.rarity||'common').toLowerCase(),variants:(Array.isArray(p.variants)?p.variants:[]).filter(v=>!['CIBRSSMS','CIBRSSGP','CICISSDYNAMIC'].includes(String(v.material).toUpperCase().replace(/[^A-Z0-9]/g,'')))})),
      gwsProducts:(gwsProducts.data||[]).map(p=>({
        id:p.id,model:p.model,source_row:p.source_row,seriesCode:p.series_code||'',seriesName:p.series_name||'',sizeCode:p.size_code||p.model,sizeLitres:Number(p.size_litres||String(p.size_code||p.model).replace(/\D/g,'')||0),pressureBar:Number(p.pressure_bar||0),
        systemConnection:p.system_connection||'',prechargeText:p.precharge_text||'',maxWorkingPressureText:p.max_working_pressure_text||'',maxWorkingTemperatureText:p.max_working_temperature_text||'',
        jkkpApproved:typeof p.jkkp_approved==='boolean'?p.jkkp_approved:null,
        pricesByCurrency:{USD:{SKU:p.price_usd===null?null:Number(p.price_usd)},RMB:{SKU:p.price_rmb===null?null:Number(p.price_rmb)},MYR:{SKU:p.price_myr===null?null:Number(p.price_myr)}},
        rarityByCurrency:{USD:{SKU:String(p.rarity_usd||'common').toLowerCase()},RMB:{SKU:String(p.rarity_rmb||'common').toLowerCase()},MYR:{SKU:String(p.rarity_myr||'common').toLowerCase()}}
      })),
      keyplcProducts:(keyplcProducts.data||[]).map(p=>({id:p.id,model:p.model,motorKw:Number(p.motor_kw||String(p.model||'').replace(/[^0-9.]/g,'')||0),source_row:p.source_row,rarity:String(p.rarity||'common').toLowerCase(),variants:Array.isArray(p.variants)?p.variants:(typeof p.variants==='object'?p.variants:[])})),
      manifoldProducts:(manifoldProducts.data||[]).map(p=>({id:p.id,section:p.section,model:p.model,source_row:p.source_row,rarity:String(p.rarity||'common').toLowerCase(),variants:Array.isArray(p.variants)?p.variants:(typeof p.variants==='object'?p.variants:[])})),
      motorProducts:(motorProducts.data||[]).map(p=>({id:p.id,model:p.model,efficiencyClass:p.efficiency_class,modelPrefix:p.model_prefix,hp:Number(p.hp),pole:Number(p.pole),description:p.description,sourceSheet:p.source_sheet,sourceRow:p.source_row,priceUsd:Number(p.price_usd||0),priceRmb:Number(p.price_rmb||0),priceMyr:Number(p.price_myr||0),rarity:String(p.rarity||'common').toLowerCase(),active:p.active!==false,pricesByCurrency:{USD:{MOTOR:Number(p.price_usd||0)},RMB:{MOTOR:Number(p.price_rmb||0)},MYR:{MOTOR:Number(p.price_myr||0)}},rarityByCurrency:{USD:{MOTOR:String(p.rarity||'common').toLowerCase()},RMB:{MOTOR:String(p.rarity||'common').toLowerCase()},MYR:{MOTOR:String(p.rarity||'common').toLowerCase()}}})),
      couplingProducts:(couplingProducts.data||[]).map(p=>({id:p.id,componentType:p.component_type,model:p.model,torqueNm:Number(p.torque_nm||0),maxSpeedRpm:Number(p.max_speed_rpm||0),maxShaftMm:Number(p.max_shaft_mm||0),pumpBush:p.pump_bush||'',motorBush:p.motor_bush||'',sourceSheet:p.source_sheet,sourceRow:p.source_row,priceUsd:Number(p.price_usd||0),priceRmb:Number(p.price_rmb||0),priceMyr:Number(p.price_myr||0),rarity:String(p.rarity||'common').toLowerCase(),active:p.active!==false,pricesByCurrency:{USD:{COUPLING:Number(p.price_usd||0)},RMB:{COUPLING:Number(p.price_rmb||0)},MYR:{COUPLING:Number(p.price_myr||0)}},rarityByCurrency:{USD:{COUPLING:String(p.rarity||'common').toLowerCase()},RMB:{COUPLING:String(p.rarity||'common').toLowerCase()},MYR:{COUPLING:String(p.rarity||'common').toLowerCase()}}}))
    };
  }

  async function loadRolePermissions(){
    try{
      let result=await client.rpc('keysuite_get_role_permissions_v40512');
      if(result.error)result=await client.rpc('keysuite_get_role_permissions');
      const {data,error}=result;if(error)throw error;
      window.KeySuitePermissions?.setMatrix?.(data||[]);
      return data||[];
    }catch(error){
      console.warn('Custom role permissions are not available yet',error);
      window.KeySuitePermissions?.setMatrix?.(window.KeySuitePermissions?.DEFAULTS||{});
      return [];
    }
  }

  async function loadUserProfile(email){
    try{
      const {data,error}=await client.from('ks_user_profiles').select('*').eq('email',String(email||'').toLowerCase()).maybeSingle();
      if(error){
        if(String(error.code||'')==='PGRST205'||String(error.message||'').toLowerCase().includes('schema cache'))return {};
        throw error;
      }
      return data||{};
    }catch(error){console.warn('User profile settings are not available yet',error);return {}}
  }
  function buildProfile(s,userAccess,data,saved={}){
    const meta=s?.user?.user_metadata||{};
    const directory=(data?.users||[]).find(u=>String(u.email||'').toLowerCase()===String(s?.user?.email||'').toLowerCase())||{};
    return {
      display_name:String(saved.display_name||meta.display_name||userAccess?.display_name||directory.name||s?.user?.email||'').trim(),
      designation:String(saved.designation||meta.designation||'').trim(),
      phone:String(saved.phone||meta.phone||directory.phone||'').trim(),
      signatory_name:String(saved.signatory_name||meta.signatory_name||'').trim(),
      signature_image:String(saved.signature_image||'').trim(),
      quotation_prefix:String(saved.quotation_prefix||'').trim().toUpperCase(),
      email:String(s?.user?.email||userAccess?.email||'').toLowerCase(),
      role:userAccess?.role||'user',
      company_id:userAccess?.company_id||''
    };
  }
  function applyProfile(next){
    profile=next||profile||{};window.KEYSUITE_PROFILE=profile;
    el('sessionUserName').textContent=profile.display_name||profile.email||'Signed in';
    el('sessionUserEmail').textContent=`${profile.email||''}${profile.role?` · ${profile.role}`:''}`;
    window.KeySuiteApp?.applyProfile?.(profile);
  }
  async function enter(s){
    showLoading('Verifying approved user…');
    try{
      const userAccess=await withDeadline(verify(s?.user?.email||''),'Approved-user verification',MODULE_INIT_TIMEOUT_MS);
      if(!userAccess){await withDeadline(client.auth.signOut({scope:'local'}),'Local sign-out',2000);showLogin('This account is valid, but it is not approved for KeySuite.');return}
      showLoading('Loading protected company and pricing data…');
      const [data,savedProfile]=await Promise.all([withDeadline(loadData(userAccess),'Secure data loading',SECURE_DATA_TIMEOUT_MS),withDeadline(loadUserProfile(s?.user?.email||''),'Profile loading',MODULE_INIT_TIMEOUT_MS)]);if(!data.companies.length)throw new Error('No company data was returned. Check the database and RLS policies.');
      session=s;access=userAccess;window.KEYSUITE_ACCESS=access;await withDeadline(loadRolePermissions(),'Permission loading',MODULE_INIT_TIMEOUT_MS);await withDeadline(window.KeySuiteAuthority?.init?.(access),'Authority initialization',MODULE_INIT_TIMEOUT_MS);profile=buildProfile(s,access,data,savedProfile);
      window.KEYSUITE_SECURE_DATA=data;
      try{await withDeadline(window.KeySuiteStockCost?.refresh(),'Stock cost loading',MODULE_INIT_TIMEOUT_MS)}catch(error){console.warn(error)}
      window.KeySuiteKeyLab?.applyData?.(data);applyProfile(profile);
      try{window.dispatchEvent(new CustomEvent('KEYSUITE_AUTH_CONTEXT_READY',{detail:{company_id:profile?.company_id||userAccess?.company_id||'',email:profile?.email||'',role:profile?.role||''}}))}catch(_){}
      await window.KeySuiteComponents?.init?.();window.KeySuitePricing?.init(data,access);await window.KeySuiteISO?.init?.();await window.KeySuiteSO?.init?.();window.KeySuiteCategories?.init(data,access);window.KeySuiteCompanySettings?.init(data,access);window.KeySuitePriceList?.init(data,access);window.KeySuiteCRPriceList?.init(data,access);window.KeySuiteKVPriceList?.init(data,access);window.KeySuiteBFI?.init?.(data,access);window.KeySuiteBGF?.init?.(data,access);window.KeySuiteG?.init?.(data,access);window.KeySuiteBC?.init?.(data,access);window.KeySuiteManifold?.init(data,access);window.KeySuiteMotor?.init(data,access);window.KeySuiteCoupling?.init(data,access);window.KeySuiteBaseplate?.init(data,access);window.KeySuiteRoles?.init(access);window.KeySuiteKeyAI?.init?.(access);await withDeadline(window.KeySuiteTemplates?.init?.(access),'Quotation template initialization',MODULE_INIT_TIMEOUT_MS);await withDeadline(window.KeySuiteQuotationReferences?.init?.(profile),'Quotation reference initialization',MODULE_INIT_TIMEOUT_MS);window.KeySuiteApp?.refreshNewQuotationReference?.();unlockSelector();
      showLoading('Loading your customer access…');
      const load=async (store,label)=>{
        try{await withDeadline(store?.load?.(),label,MODULE_INIT_TIMEOUT_MS)}
        catch(error){console.warn(label,error)}
      };
      await Promise.all([load(window.KeySuiteCustomerStore,'Customer loading'),load(window.KeySuiteNoteStore,'Global Note loading')]);
      refreshAll();setView('app');unlockSelector();startAccessWatch();
      // History can refresh its authorized view after the Dashboard is usable.
      void load(window.KeySuiteQuotationStore,'Quotation history loading');
      if(session===s)withDeadline(window.KeySuiteKeyHQ?.setPresence?.('online'),'Presence update',MODULE_INIT_TIMEOUT_MS).catch(console.warn);
      if(inviteFlowPending||recoveryFlowPending)setTimeout(openInvitePassword,250);
    }catch(error){console.error(error);try{await withDeadline(client.auth.signOut({scope:'local'}),'Local sign-out',2000)}catch(_){ }showLogin(`Secure data could not be loaded: ${error.message}`)}
  }
  async function signIn(event){
    event.preventDefault();if(signInPending)return;
    message('');if(!client){message('Supabase is not configured. Keep your working config.js in the repository.','info');return}
    const email=el('loginEmail').value.trim().toLowerCase(),password=el('loginPassword').value;if(!email||!password){message('Enter both email and password.');return}
    signInPending=true;busy(true);
    try{const {data,error}=await client.auth.signInWithPassword({email,password});if(error||!data?.session){busy(false);message(friendly(error));return}await enter(data.session)}
    catch(error){busy(false);message(friendly(error))}
    finally{signInPending=false}
  }
  function clearSecureContext(){
    session=null;access=null;profile=null;
    window.KEYSUITE_SECURE_DATA=null;window.KEYSUITE_ACCESS=null;window.KEYSUITE_PROFILE=null;
    window.KeySuitePermissions?.setMatrix?.(window.KeySuitePermissions?.DEFAULTS||{});
    window.KeySuiteAuthority?.reset?.();
    window.dispatchEvent(new Event('KEYSUITE_AUTH_CONTEXT_CLEARED'));
  }
  async function signOut(){el('logoutButton').disabled=true;try{await window.KeySuiteKeyHQ?.setPresence?.('offline');await client?.auth.signOut()}catch(error){console.warn(error)}clearSecureContext();el('logoutButton').disabled=false;showLogin('You have signed out.','info')}
  async function refreshSecure(){if(!session)return;await enter(session)}

  function invitePasswordMessage(text,type='error'){
    const box=el('invitePasswordMessage');if(!box)return;box.textContent=text||'';box.className=text?`auth-message show ${type}`:'auth-message';
  }

  function forgotPasswordMessage(text,type='error'){
    const box=el('forgotPasswordMessage');if(!box)return;box.textContent=text||'';box.className=text?`auth-message show ${type}`:'auth-message';
  }

  function openForgotPassword(){
    forgotPasswordMessage('');
    el('forgotPasswordEmail').value=String(el('loginEmail')?.value||'').trim().toLowerCase();
    el('forgotPasswordDialog')?.showModal();
    setTimeout(()=>el('forgotPasswordEmail')?.focus(),50);
  }

  function closeForgotPassword(){el('forgotPasswordDialog')?.close()}

  async function sendPasswordReset(event){
    event.preventDefault();
    const email=String(el('forgotPasswordEmail')?.value||'').trim().toLowerCase();
    if(!/^\S+@\S+\.\S+$/.test(email)){forgotPasswordMessage('Enter a valid email address.');return}
    const button=el('sendPasswordReset');button.disabled=true;button.textContent='Sending…';forgotPasswordMessage('');
    try{
      if(!client)throw new Error('Supabase is not connected.');
      const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:authRedirectUrl('recovery')});
      if(error)throw error;
      forgotPasswordMessage('If this is an approved KeySuite account, a password reset email has been sent. Open the newest email link.','info');
    }catch(error){
      forgotPasswordMessage(error?.message||'The reset email could not be sent.');
    }finally{
      button.disabled=false;button.textContent='Send Reset Link';
    }
  }

  function openInvitePassword(){
    if(!session)return;
    const recovery=recoveryFlowPending||authFlowMode==='recovery';
    const title=el('authPasswordDialogTitle'),hint=el('authPasswordDialogHint'),button=el('saveInvitePassword');
    if(title)title.textContent=recovery?'Set New Password':'Create KeySuite Password';
    if(hint)hint.textContent=recovery?'Choose a new password for your KeySuite account.':'Complete your invitation.';
    if(button)button.textContent=recovery?'Update Password':'Set Password';
    invitePasswordMessage(recovery?'Enter and confirm your new password.':'Create your KeySuite password to complete the invitation.','info');
    el('inviteNewPassword').value='';
    el('inviteConfirmPassword').value='';
    el('invitePasswordDialog')?.showModal();
  }

  async function saveInvitePassword(event){
    event.preventDefault();
    const password=el('inviteNewPassword').value,confirm=el('inviteConfirmPassword').value;
    if(password.length<8){invitePasswordMessage('The password must contain at least 8 characters.');return}
    if(password!==confirm){invitePasswordMessage('The passwords do not match.');return}
    const recovery=recoveryFlowPending||authFlowMode==='recovery';
    const button=el('saveInvitePassword');button.disabled=true;button.textContent='Saving…';
    try{
      const activeSession=await ensureActiveSession();
      if(!activeSession)throw new Error(recovery?'The password reset link has expired. Request a new reset email.':'The invitation session has expired. Request a new invitation.');
      const result=await client.auth.updateUser({password});
      if(result.error)throw result.error;
      inviteFlowPending=false;
      recoveryFlowPending=false;
      authFlowMode='';
      clearAuthCallbackUrl();
      invitePasswordMessage(recovery?'Password updated. You are signed in with your new password.':'Password created. Your KeySuite login is ready.','info');
      setTimeout(()=>el('invitePasswordDialog')?.close(),1000);
    }catch(error){
      invitePasswordMessage(error.message||(recovery?'The password could not be reset.':'The password could not be created.'));
    }finally{
      button.disabled=false;
      button.textContent=recovery?'Update Password':'Set Password';
    }
  }

  function settingsMessage(text,type='error'){
    const box=el('settingsMessage');box.textContent=text||'';box.className=text?`auth-message show ${type}`:'auth-message';
  }
  function openSettings(){
    if(!session||!profile)return;
    settingsMessage('');el('settingsDisplayName').value=profile.display_name||'';el('settingsDesignation').value=profile.designation||'';el('settingsPhone').value=profile.phone||'';el('settingsEmail').value=profile.email||'';el('settingsSignatoryName').value=profile.signatory_name||profile.display_name||'';
    pendingSignatureData=profile.signature_image||'';removeSignatureRequested=false;el('settingsSignatureUpload').value='';renderSignaturePreview();
    const pdfOptimized=el('settingsPdfOptimized');if(pdfOptimized)pdfOptimized.checked=!!window.KeySuitePdfOptimization?.isEnabled?.();
    el('settingsCurrentPassword').value='';el('settingsNewPassword').value='';el('settingsConfirmPassword').value='';el('settingsDialog').showModal();
  }
  function renderSignaturePreview(){
    const preview=el('settingsSignaturePreview'),remove=el('settingsRemoveSignature');if(!preview||!remove)return;
    const data=removeSignatureRequested?'':(pendingSignatureData||profile?.signature_image||'');
    preview.src=data||'';preview.style.display=data?'block':'none';remove.disabled=!data;
  }
  function optimizeSignature(file){
    return new Promise((resolve,reject)=>{
      if(!/^image\/(png|jpeg|webp)$/.test(file.type))return reject(new Error('Please upload PNG, JPG or WEBP.'));
      if(file.size>3*1024*1024)return reject(new Error('The signature file must be smaller than 3 MB.'));
      const reader=new FileReader();
      reader.onerror=()=>reject(new Error('The signature image could not be read.'));
      reader.onload=()=>{
        const image=new Image();image.onerror=()=>reject(new Error('The signature image is invalid.'));
        image.onload=()=>{
          const maxW=900,maxH=300,scale=Math.min(1,maxW/image.width,maxH/image.height);
          const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
          const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
          resolve(canvas.toDataURL('image/png'));
        };image.src=String(reader.result||'');
      };reader.readAsDataURL(file);
    });
  }
  function closeSettings(){el('settingsDialog')?.close()}
  async function ensureActiveSession(options={}){
    const forceRefresh=options===true||options?.forceRefresh===true;
    const current=await withDeadline(client.auth.getSession(),'Session check',AUTH_REQUEST_TIMEOUT_MS);
    const active=current.data?.session;
    const expiresSoon=Number(active?.expires_at||0)*1000-Date.now()<60000;
    if(active&&!forceRefresh&&!expiresSoon){session=active;return session}
    if(active?.refresh_token||session?.refresh_token){
      const refreshed=await withDeadline(client.auth.refreshSession({refresh_token:active?.refresh_token||session.refresh_token}),'Session refresh',AUTH_REQUEST_TIMEOUT_MS);
      if(refreshed.data?.session){session=refreshed.data.session;return session}
    }
    if(session?.access_token&&session?.refresh_token){
      const restored=await client.auth.setSession({access_token:session.access_token,refresh_token:session.refresh_token});
      if(restored.data?.session){session=restored.data.session;return session}
    }
    return null;
  }
  async function saveSettings(event){
    event.preventDefault();if(!client||!session)return;
    const displayName=el('settingsDisplayName').value.trim(),designation=el('settingsDesignation').value.trim();
    const phone=typeof window.formatMYPhone==='function'?window.formatMYPhone(el('settingsPhone').value):el('settingsPhone').value.trim();
    const signatoryName=el('settingsSignatoryName').value.trim()||displayName;
    const signatureImage=removeSignatureRequested?'':(pendingSignatureData!==null?pendingSignatureData:(profile.signature_image||''));
    const currentPassword=el('settingsCurrentPassword').value,newPassword=el('settingsNewPassword').value,confirmPassword=el('settingsConfirmPassword').value;
    if(!displayName){settingsMessage('Display Name is required.');return}
    const changingPassword=!!(currentPassword||newPassword||confirmPassword);
    if(changingPassword){
      if(!currentPassword||!newPassword||!confirmPassword){settingsMessage('Complete all three password fields.');return}
      if(newPassword.length<8){settingsMessage('The new password must contain at least 8 characters.');return}
      if(newPassword!==confirmPassword){settingsMessage('The new passwords do not match.');return}
    }
    const button=el('saveSettings');button.disabled=true;button.textContent='Saving…';settingsMessage('');
    try{
      const activeSession=await ensureActiveSession();
      if(!activeSession)throw new Error('Your login session has expired. Please sign out and sign in again.');
      if(changingPassword){
        const check=await client.auth.signInWithPassword({email:profile.email,password:currentPassword});
        if(check.error)throw new Error('The current password is incorrect.');
        if(check.data?.session)session=check.data.session;
      }
      const {data:profileRows,error:profileError}=await client.rpc('keysuite_save_my_profile',{
        p_display_name:displayName,
        p_designation:designation,
        p_phone:phone,
        p_signatory_name:signatoryName,
        p_signature_image:signatureImage
      });
      if(profileError)throw new Error(`${profileError.message}. Run the V1.16 Supabase migration first.`);
      const metadata={...(session?.user?.user_metadata||{}),display_name:displayName,designation,phone,signatory_name:signatoryName};
      const profileResult=await client.auth.updateUser({data:metadata});
      if(profileResult.error&&!String(profileResult.error.message||'').toLowerCase().includes('auth session missing'))throw profileResult.error;
      if(changingPassword){const passwordResult=await client.auth.updateUser({password:newPassword});if(passwordResult.error)throw passwordResult.error}
      const sessionResult=await client.auth.getSession();if(sessionResult.data?.session)session=sessionResult.data.session;
      const saved=Array.isArray(profileRows)?profileRows[0]:profileRows||{};
      pendingSignatureData=signatureImage;removeSignatureRequested=false;applyProfile({...profile,...saved,display_name:displayName,designation,phone,signatory_name:signatoryName,signature_image:signatureImage});
      const pdfOptimized=el('settingsPdfOptimized');if(pdfOptimized)window.KeySuitePdfOptimization?.setEnabled?.(!!pdfOptimized.checked);
      el('settingsPhone').value=phone;el('settingsCurrentPassword').value='';el('settingsNewPassword').value='';el('settingsConfirmPassword').value='';
      settingsMessage(changingPassword?'Profile and password updated.':'Profile and signatory updated.','info');
      setTimeout(closeSettings,700);
    }catch(error){console.error(error);settingsMessage(error.message||'Settings could not be saved.')}finally{button.disabled=false;button.textContent='Save Settings'}
  }

  async function init(){
    el('loginForm').addEventListener('submit',signIn);el('logoutButton').addEventListener('click',signOut);el('showPassword').addEventListener('change',event=>el('loginPassword').type=event.target.checked?'text':'password');
    el('forgotPasswordButton')?.addEventListener('click',openForgotPassword);
    el('forgotPasswordForm')?.addEventListener('submit',sendPasswordReset);
    el('closeForgotPassword')?.addEventListener('click',closeForgotPassword);
    el('cancelForgotPassword')?.addEventListener('click',closeForgotPassword);
    el('invitePasswordForm')?.addEventListener('submit',saveInvitePassword);
    el('settingsButton')?.addEventListener('click',openSettings);el('settingsForm')?.addEventListener('submit',saveSettings);el('closeSettings')?.addEventListener('click',closeSettings);el('cancelSettings')?.addEventListener('click',closeSettings);
    el('settingsSignatureUpload')?.addEventListener('change',async event=>{
      const file=event.target.files?.[0];if(!file)return;
      try{pendingSignatureData=await optimizeSignature(file);removeSignatureRequested=false;renderSignaturePreview();settingsMessage('Signature ready. Click Save Settings to keep it.','info')}
      catch(error){event.target.value='';settingsMessage(error.message||'The signature could not be loaded.')}
    });
    el('settingsRemoveSignature')?.addEventListener('click',()=>{pendingSignatureData='';removeSignatureRequested=true;el('settingsSignatureUpload').value='';renderSignaturePreview();settingsMessage('Signature will be removed when you save.','info')});
    window.addEventListener('focus',checkAccessStillActive);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkAccessStillActive()});
    if(!configReady()){showLogin('Your existing config.js is missing or incomplete. Keep the config.js that already works on GitHub.','info');return}
    if(!window.supabase?.createClient){showLogin('The Supabase library could not be loaded. Check the internet connection.');return}
    client=createAuthClient();
    showLoading('Checking existing session…');
    try{
      // Supabase 2.118 uses lockless auth coordination. The fetch deadline aborts a
      // stalled expired-token refresh; the outer deadline also covers SDK/storage stalls.
      const {data,error}=await readInitialSession();
      if(error){showLogin(error.message);return}
      installAuthListener();
      if(data?.session)await enter(data.session);
      else if(inviteFlowPending)showLogin('This invitation link is invalid or has expired. Ask the Owner to send a new invitation.','error');
      else if(recoveryFlowPending)showLogin('This password reset link is invalid or has expired. Use Forgot Password to request a new link.','error');
      else showLogin();
    }catch(error){
      console.error('[KeySuite V4.29.18] Initial session check failed.',error);
      // Do not keep a timed-out auth instance: its initialization promise may remain
      // unresolved and would make the next sign-in hang on the same client.
      if(error?.code==='KEYSUITE_AUTH_TIMEOUT'){
        disposeAuthClient();
        client=createAuthClient();
      }
      installAuthListener();
      showLogin(error?.code==='KEYSUITE_AUTH_TIMEOUT'?'The saved session did not respond. Please sign in again.':friendly(error),'info');
    }
  }

  window.KeySuiteAuth={getClient:()=>client,getSession:()=>session,getAccess:()=>access,getProfile:()=>profile,ensureActiveSession,openSettings,refreshSecure,getAuthRedirectUrl:authRedirectUrl};
  if(window.KEYSUITE_TEST_MODE===true)window.KeySuiteAuthTest={readInitialSession,withDeadline,timeoutFetch,timeoutError};
  init();
})();

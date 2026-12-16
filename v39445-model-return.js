/* KeySuite V4.29.10 — universal floating Back control, including Selection → Quotation return. */
(() => {
'use strict';
if(window.top!==window.self||window.__KEYSUITE_V40413_MODEL_RETURN__)return;
window.__KEYSUITE_V40413_MODEL_RETURN__=true;
const $=id=>document.getElementById(id);
const STORE='keysuite-v39445-model-return',PAGE_STORE='keysuite-v40413-page-history',QUOTE_ORIGIN_STORE='keysuite-v42910-quotation-selection-origin';
const SELECTION_PAGES=new Set(['selector','selectorCr','selectorKv','selectorBfi','selectorEs','selectorIso']);
let memory=null,suppressNextPageHistory=false,quotationSelectionOrigin='';
function icon(){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7l-5 5 5 5"></path><path d="M4 12h10a6 6 0 0 1 6 6"></path></svg>'}
function injectStyle(){if($('ks39445ReturnStyle'))return;const s=document.createElement('style');s.id='ks39445ReturnStyle';s.textContent=`
.quick-selection-return,.ks39445-dialog-return,.ks40413-page-return{position:fixed!important;right:24px!important;bottom:24px!important;top:auto!important;left:auto!important;width:54px!important;height:54px!important;min-width:54px!important;padding:0!important;margin:0!important;border:0!important;border-radius:50%!important;background:#0f629c!important;color:#fff!important;display:flex!important;align-items:center!important;justify-content:center!important;box-shadow:0 7px 22px rgba(15,56,83,.3)!important;z-index:2147483000!important;cursor:pointer!important}
.quick-selection-return[hidden],.ks39445-dialog-return[hidden],.ks40413-page-return[hidden]{display:none!important}.quick-selection-return:hover,.ks39445-dialog-return:hover,.ks40413-page-return:hover{filter:brightness(.94)}.quick-selection-return svg,.ks39445-dialog-return svg,.ks40413-page-return svg{width:27px!important;height:27px!important;fill:none!important;stroke:currentColor!important;stroke-width:2.2!important;stroke-linecap:round!important;stroke-linejoin:round!important;pointer-events:none!important}
@media(max-width:700px){.quick-selection-return,.ks39445-dialog-return,.ks40413-page-return{right:16px!important;bottom:16px!important;width:50px!important;height:50px!important;min-width:50px!important}}
`;document.head.appendChild(s)}
function save(data){memory=data;try{sessionStorage.setItem(STORE,JSON.stringify(data))}catch(_){}}
function read(){if(memory)return memory;try{return JSON.parse(sessionStorage.getItem(STORE)||'null')}catch(_){return null}}
function clear(){memory=null;try{sessionStorage.removeItem(STORE)}catch(_){}}
function readPageStack(){try{const x=JSON.parse(sessionStorage.getItem(PAGE_STORE)||'[]');return Array.isArray(x)?x.filter(Boolean).slice(-40):[]}catch(_){return []}}
function savePageStack(stack){try{sessionStorage.setItem(PAGE_STORE,JSON.stringify((stack||[]).filter(Boolean).slice(-40)))}catch(_){}}
function activePage(){return document.querySelector('.page.active')?.id||''}
function validInternalPage(id){const el=$(String(id||''));return !!(el&&el.classList?.contains('page'))}
function quickButton(family){const id=String(family).toUpperCase()==='ES'?'quickSelectionReturnEs':'quickSelectionReturnChc';let b=$(id);if(!b){b=document.createElement('button');b.id=id;b.type='button';b.className='btn secondary quick-selection-return';b.hidden=true;b.innerHTML=icon();document.body.appendChild(b)}return b}
function hideQuickButtons(){['quickSelectionReturnChc','quickSelectionReturnEs'].forEach(id=>{const b=$(id);if(b)b.hidden=true})}
function markQuickSelection(family){injectStyle();const data={kind:'quick',family:String(family||'CHC').toUpperCase(),page:'dashboard',scrollY:window.scrollY||0,createdAt:Date.now()};save(data);hideQuickButtons();if(data.family!=='ISO'){const b=quickButton(data.family);if(b)b.hidden=false}syncUniversalButton()}
function returnQuick(){const data=read();hideQuickButtons();suppressNextPageHistory=true;try{window.KeySuiteApp?.showPage?.(data?.page||'dashboard')}catch(_){suppressNextPageHistory=false}requestAnimationFrame(()=>requestAnimationFrame(()=>{const anchor=$('ksDashboardDutyFinder');if(anchor){const top=Math.max(0,(data?.scrollY??0));window.scrollTo({top,behavior:'auto'});if(!Number.isFinite(Number(data?.scrollY)))anchor.scrollIntoView({block:'center'})}else window.scrollTo({top:Number(data?.scrollY)||0,behavior:'auto'});suppressNextPageHistory=false;syncUniversalButton()}));clear()}
function bindQuickButtons(){['CHC','ES'].forEach(f=>{const b=quickButton(f);if(!b||b.dataset.v40413ReturnBound)return;b.dataset.v40413ReturnBound='1';b.innerHTML=icon();b.title='Go Back to Quick Selection';b.setAttribute('aria-label','Go Back to Quick Selection');b.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();returnQuick()},true)});const data=read();if(data?.kind==='quick'){const active=activePage();if(active===(data.family==='ES'?'selectorEs':'selector')){const b=quickButton(data.family);if(b)b.hidden=false}}}
function ensureUniversalButton(){let b=$('ks40413PageReturn');if(b)return b;b=document.createElement('button');b.id='ks40413PageReturn';b.type='button';b.className='ks40413-page-return';b.hidden=true;b.innerHTML=icon();b.title='Go Back';b.setAttribute('aria-label','Go Back');b.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();goBackPage()},true);document.body.appendChild(b);return b}
function specialQuickVisible(){return ['quickSelectionReturnChc','quickSelectionReturnEs'].some(id=>{const b=$(id);return !!(b&&!b.hidden)})}
function saveQuotationSelectionOrigin(value=''){quotationSelectionOrigin=SELECTION_PAGES.has(String(value||''))?String(value):'';try{if(quotationSelectionOrigin)sessionStorage.setItem(QUOTE_ORIGIN_STORE,quotationSelectionOrigin);else sessionStorage.removeItem(QUOTE_ORIGIN_STORE)}catch(_){}}
function readQuotationSelectionOrigin(){if(quotationSelectionOrigin)return quotationSelectionOrigin;try{const value=sessionStorage.getItem(QUOTE_ORIGIN_STORE)||'';return SELECTION_PAGES.has(value)?value:''}catch(_){return ''}}
function isInlineProductCurve(dlg){return dlg?.dataset.ks3963Inline==='1'&&dlg.hasAttribute('open')}
function syncUniversalButton(){const b=ensureUniversalButton(),active=activePage(),dlg=$('productCurveDialog'),app=$('appView');const dialogOpen=!!(dlg?.open||dlg?.hasAttribute?.('open')),dialogBack=$('ks39445DialogReturn'),isoSelection=active==='selectorIso'&&dlg?.dataset.ksSelectionIsoInline==='1',productUsesUniversalBack=isoSelection||(isInlineProductCurve(dlg)&&(!dialogBack||dialogBack.hidden)),appVisible=!app||!app.classList.contains('hidden'),selectionQuote=active==='quotation'&&!!readQuotationSelectionOrigin();if(selectionQuote){hideQuickButtons();b.title='Back to Selection';b.setAttribute('aria-label','Back to Selection')}else{b.title='Go Back';b.setAttribute('aria-label','Go Back')}b.hidden=!appVisible||!active||active==='dashboard'||(!selectionQuote&&specialQuickVisible())||(dialogOpen&&!productUsesUniversalBack)}
function onPageChanged(event){const detail=event?.detail||{},previous=String(detail.previousPage||''),current=String(detail.page||activePage());if(suppressNextPageHistory){suppressNextPageHistory=false;syncAfterNavigation();return}if(current==='quotation'&&SELECTION_PAGES.has(previous)){saveQuotationSelectionOrigin(previous);hideQuickButtons()}else if(previous==='quotation'&&current!=='quotation')saveQuotationSelectionOrigin('');if(previous&&previous!==current&&validInternalPage(previous)){const stack=readPageStack();if(stack[stack.length-1]===current)stack.pop();else if(stack[stack.length-1]!==previous)stack.push(previous);savePageStack(stack)}syncAfterNavigation();setTimeout(syncUniversalButton,0);setTimeout(syncUniversalButton,150)}
function goBackPage(){
  const dlg=$('productCurveDialog');
  // Product remains active behind the Curve. Close it before reading page history.
  if(isInlineProductCurve(dlg))return closeProductCurveThroughDialog(dlg);
  const current=activePage();
  if(current==='productBaseplate'&&window.KeySuiteBaseplate?.backToChooser?.())return;
  if(current==='selectorIso'&&read()?.kind==='quick'&&read()?.family==='ISO')return returnQuick();
  if(current==='keyStock'&&window.KeyStock?.back?.())return;
  let stack=readPageStack(),target='';
  const selectionOrigin=current==='quotation'?readQuotationSelectionOrigin():'';
  if(selectionOrigin&&validInternalPage(selectionOrigin)){
    target=selectionOrigin;
    const index=stack.lastIndexOf(selectionOrigin);
    if(index!==-1)stack=stack.slice(0,index);
  }
  while(stack.length&&!target){
    const candidate=stack.pop();
    if(candidate&&candidate!==current&&validInternalPage(candidate))target=candidate;
  }
  savePageStack(stack);if(current==='quotation')saveQuotationSelectionOrigin('');if(!target&&current==='keyStock')return window.KeyStock?.resetTab?.();
  if(!target)target='dashboard';suppressNextPageHistory=true;try{window.KeySuiteApp?.showPage?.(target)}catch(_){suppressNextPageHistory=false;window.KeySuiteApp?.showPage?.('dashboard')}setTimeout(()=>{suppressNextPageHistory=false;syncAfterNavigation()},0)
}
function closeProductCurveThroughDialog(dlg=$('productCurveDialog')){
  if(!dlg)return false;
  try{dlg.close();return true}catch(_){}
  // Fallback only if the dialog bridge itself is unavailable.
  try{return window.KeySuiteV40001ProductSeries?.close?.()===true}catch(_){return false}
}
function ensureDialogButton(){const dlg=$('productCurveDialog');if(!dlg)return null;let b=$('ks39445DialogReturn');if(!b){b=document.createElement('button');b.id='ks39445DialogReturn';b.type='button';b.className='ks39445-dialog-return';b.hidden=true;b.innerHTML=icon();b.title='Return to model list';b.setAttribute('aria-label','Return to model list');b.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();closeProductCurveThroughDialog(dlg);requestAnimationFrame(()=>{const stillOpen=!!(dlg.open||dlg.hasAttribute?.('open')||dlg.classList.contains('ks3963-inline')||document.querySelector('.ks3963-product-curve-open'));if(!stillOpen)b.hidden=true;syncUniversalButton()})},true);(dlg.querySelector('.dialog-body')||dlg).appendChild(b);dlg.addEventListener('close',()=>{b.hidden=true;syncUniversalButton()})}return b}
function showForDialog(dlg=$('productCurveDialog')){injectStyle();const b=ensureDialogButton();if(!b||!dlg)return;b.hidden=false;syncUniversalButton()}
function syncAfterNavigation(){bindQuickButtons();const data=read(),active=activePage();if(!data||data.kind!=='quick'||data.family==='ISO')hideQuickButtons();else{const wanted=data.family==='ES'?'selectorEs':'selector';if(active===wanted){const b=quickButton(data.family);if(b)b.hidden=false}else if(active!=='dashboard')hideQuickButtons()}syncUniversalButton()}
function boot(){injectStyle();bindQuickButtons();ensureUniversalButton();ensureDialogButton();const app=$('appView');if(app&&window.MutationObserver)new MutationObserver(syncUniversalButton).observe(app,{attributes:true,attributeFilter:['class']});window.addEventListener('KEYSUITE_PAGE_CHANGED',onPageChanged);document.addEventListener('click',event=>{if(event.target.closest?.('nav button[data-page],[data-go],[data-page="selector"],[data-page="selectorEs"]'))setTimeout(syncAfterNavigation,0)},true);window.addEventListener('popstate',()=>setTimeout(syncAfterNavigation,0));syncAfterNavigation()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
window.KeySuiteModelReturn={version:'4.22.08',markQuickSelection,returnQuick,showForDialog,hideQuickButtons,goBackPage,syncUniversalButton};
})();

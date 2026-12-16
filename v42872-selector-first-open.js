/* KeySuite V5.01.17 — native Selection viewport readiness; legacy BSW path preserved. */
(()=>{
  'use strict';
  if(window.__KEYSUITE_V42872_SELECTOR_FIRST_OPEN__)return;
  window.__KEYSUITE_V42872_SELECTOR_FIRST_OPEN__=true;

  const ua=String(navigator.userAgent||'');
  const isMacSafari=/Macintosh/i.test(ua)&&/Safari\//i.test(ua)&&!/(?:Chrome|Chromium|CriOS|Edg|OPR)/i.test(ua);
  if(isMacSafari)document.documentElement.dataset.ksNativeSelectorSafari='';
  const targets={
    selector:{frameId:'selectorFrame',readyEvent:'KEYSUITE_CHC_VIEWPORT_READY'},
    selectorCr:{frameId:'selectorCrFrame',readyEvent:'KEYSUITE_CR_VIEWPORT_READY',frameKey:'CR'},
    selectorKv:{frameId:'selectorKvFrame',readyEvent:'KEYSUITE_KV_VIEWPORT_READY',frameKey:'KV'},
    selectorBgf:{frameId:'selectorBgfFrame',readyEvent:'KEYSUITE_KV_VIEWPORT_READY',frameKey:'BGF'},
    selectorBsw:{frameId:'selectorBswFrame',readyEvent:'KEYSUITE_KV_VIEWPORT_READY',frameKey:'BSW'},
    selectorBfi:{frameId:'selectorBfiFrame',readyEvent:'KEYSUITE_BFI_VIEWPORT_READY'},
    selectorEs:{frameId:'selectorEsFrame',readyEvent:'KEYSUITE_ES_VIEWPORT_READY'},
    selectorIso:{frameId:'selectorIsoFrame',readyEvent:'KEYSUITE_ISO_VIEWPORT_READY'}
  };
  const sequences=Object.fromEntries(Object.keys(targets).map(page=>[page,0]));
  const section=page=>document.getElementById(page);
  const frame=page=>document.getElementById(targets[page]?.frameId||'');
  const isActive=page=>section(page)?.classList.contains('active');
  const generation=value=>String(value||'').toUpperCase()==='G1'?'G1':'G2';
  const expectedChcPath=value=>generation(value)==='G1'?'selector-g1/index.html':'selector/index.html';

  function notifyResize(target){
    try{target?.contentWindow?.dispatchEvent(new Event('resize'))}catch(_){}
    try{target?.contentWindow?.postMessage({type:'KEYSUITE_PARENT_VIEWPORT_READY',width:Math.round(target.getBoundingClientRect().width||0),devicePixelRatio:Number(window.devicePixelRatio)||1},'*')}catch(_){}
  }
  function restoreNativeChildLayout(target){
    if(!target)return;
    target.style.removeProperty('zoom');
    target.style.removeProperty('transform');
    target.style.removeProperty('transform-origin');
    try{
      const doc=target.contentDocument;
      if(!doc?.body)return;
      doc.documentElement.dataset.ksParentSafariZoom='native';
      doc.documentElement.style.removeProperty('zoom');
      doc.documentElement.style.removeProperty('width');
      doc.documentElement.style.removeProperty('min-width');
      doc.documentElement.style.removeProperty('max-width');
      doc.documentElement.style.removeProperty('transform');
      doc.documentElement.style.removeProperty('transform-origin');
      doc.body.style.removeProperty('zoom');
      doc.body.style.removeProperty('width');
      doc.body.style.removeProperty('min-width');
      doc.body.style.removeProperty('max-width');
      doc.body.style.removeProperty('transform');
      doc.body.style.removeProperty('transform-origin');
    }catch(_){}
  }
  function loadedPath(target){
    try{return String(target?.contentWindow?.location?.pathname||'')}catch(_){return ''}
  }
  function reveal(target){
    if(!target)return;
    target.style.visibility='visible';
    target.style.opacity='1';
    target.dataset.ksSelectorViewportReady='1';
    delete target.dataset.ksPendingGeneration;
  }
  function keepMacFrameLayoutActive(target,{conceal=true}={}){
    if(!target)return;
    target.style.display='block';
    target.style.visibility='visible';
    target.style.maxWidth='100%';
    target.style.minWidth='0';
    if(conceal){target.dataset.ksSelectorViewportReady='0';target.style.opacity='0'}
  }
  function canRevealChc(target,{fallback=false}={}){
    const next=target?.dataset?.ksPendingGeneration;
    if(!next)return true;
    const expected=expectedChcPath(next),src=String(target.getAttribute('src')||'');
    try{
      const ready=target.contentDocument?.readyState;
      if(loadedPath(target).includes(expected)&&(ready==='interactive'||ready==='complete'))return true;
      return fallback&&src.includes(expected)&&ready==='complete';
    }catch(_){return fallback&&src.includes(expected)}
  }
  function wantedChcUrl(target,next){
    return next==='G1'?(target.dataset.g1Src||'selector-g1/index.html?v=42872'):(target.dataset.g2Src||target.dataset.src||'selector/index.html?v=42872');
  }
  function macVisibleUrl(raw,key){
    const url=new URL(raw,location.href);
    url.searchParams.set('ks-visible','1');
    url.searchParams.set('ks-layout','42872');
    url.searchParams.set('ks-frame',key);
    return url.href;
  }
  function ensureMacVisibleNavigation(page,target,host){
    if(!isMacSafari||!target||!host)return false;
    const width=Math.floor(host.getBoundingClientRect().width||section(page)?.getBoundingClientRect().width||0);
    if(width<320)return false;
    const next=page==='selector'?generation(target.dataset.ksPendingGeneration||(/selector-g1/i.test(target.getAttribute('src')||'')?'G1':'G2')):(targets[page]?.frameKey||'CR');
    const key=next;
    if(target.dataset.ksMacSafariVisibleKey===key)return false;
    target.dataset.ksMacSafariVisibleKey=key;
    keepMacFrameLayoutActive(target,{conceal:target.dataset.ksSelectorViewportReady!=='1'||!!target.dataset.ksPendingGeneration});
    target.style.width=width+'px';
    void target.offsetWidth;
    const raw=page==='selector'?wantedChcUrl(target,next):(target.getAttribute('src')||target.dataset.src||'');
    const wanted=macVisibleUrl(raw,key);
    if(String(target.getAttribute('src')||'')!==wanted){target.dataset.ksMacSafariReloading='1';target.setAttribute('src',wanted)}
    return true;
  }
  function prepareChc(nextGeneration){
    // A CHC generation change is a single navigation, managed by the existing
    // generation setter. Do not conceal, reload or patch child viewport sizes.
    window.KeySuiteCHCSelection?.setGeneration?.(generation(nextGeneration));
    return schedule('selector');
  }
  function loadNativeFrame(page){
    const target=frame(page);
    if(!target||document.getElementById('appView')?.classList.contains('hidden'))return false;
    if(!target.clientWidth)return false;
    if(target.getAttribute('src')!=='about:blank')return true;
    const src=page==='selector'?wantedChcUrl(target,generation(window.KeySuiteCHCSelection?.getGeneration?.())):target.dataset.src;
    if(!src)return false;
    target.dataset.ksSelectorViewportReady='0';
    target.setAttribute('src',src);
    return true;
  }
  function prewarm(){
    for(const page of Object.keys(targets).filter(page=>page!=='selectorBsw')){
      loadNativeFrame(page);
      if(isActive(page))schedule(page);
    }
  }
  function stabilizeDesktop(page){
    if(!targets[page])return false;
    const token=++sequences[page];
    requestAnimationFrame(()=>{
      if(token!==sequences[page])return;
      const target=frame(page),host=target?.parentElement;
      if(!target||!host||!isActive(page))return;
      const width=Math.floor(host.getBoundingClientRect().width||section(page)?.getBoundingClientRect().width||0);
      if(width<320)return;
      target.style.display='block';target.style.maxWidth='100%';target.style.minWidth='0';target.style.width=width+'px';
      void target.offsetWidth;notifyResize(target);
      requestAnimationFrame(()=>{
        if(token!==sequences[page]||!isActive(page))return;
        target.style.width='100%';void target.offsetWidth;notifyResize(target);
        requestAnimationFrame(()=>{
          if(token!==sequences[page]||!isActive(page))return;
          if(page==='selector'&&!canRevealChc(target))return;
          reveal(target);
          try{window.dispatchEvent(new CustomEvent(targets[page].readyEvent,{detail:{frameId:target.id,src:target.getAttribute('src')||''}}))}catch(_){}
        });
      });
    });
    return true;
  }
  function stabilizeMac(page,attempt,token){
    if(token!==sequences[page])return false;
    const target=frame(page),host=target?.parentElement;
    if(!target||!host||!isActive(page))return false;
    keepMacFrameLayoutActive(target,{conceal:target.dataset.ksSelectorViewportReady!=='1'||!!target.dataset.ksPendingGeneration});
    if(ensureMacVisibleNavigation(page,target,host))return true;
    if(target.dataset.ksMacSafariReloading==='1')return false;
    const width=Math.floor(host.getBoundingClientRect().width||section(page)?.getBoundingClientRect().width||0);
    if(width<320)return false;
    target.style.width=width+'px';void target.offsetWidth;restoreNativeChildLayout(target);notifyResize(target);
    requestAnimationFrame(()=>{
      if(token!==sequences[page]||!isActive(page))return;
      target.style.width='100%';void target.offsetWidth;restoreNativeChildLayout(target);notifyResize(target);
      requestAnimationFrame(()=>{
        if(token!==sequences[page]||!isActive(page))return;
        restoreNativeChildLayout(target);notifyResize(target);
        if(page==='selector'&&!canRevealChc(target,{fallback:attempt>=4}))return;
        reveal(target);
        try{window.dispatchEvent(new CustomEvent(targets[page].readyEvent,{detail:{frameId:target.id,src:target.getAttribute('src')||''}}))}catch(_){}
      });
    });
    return true;
  }
  function schedule(page){
    if(!targets[page])return false;
    if(page!=='selectorBsw'){
      const target=frame(page);
      if(!target||!isActive(page))return false;
      if(!loadNativeFrame(page))return false;
      const token=++sequences[page];
      requestAnimationFrame(()=>{
        if(token!==sequences[page]||!isActive(page))return;
        // Native viewport sizing is the only authority. Readiness informs
        // Quick Selection; it does not change styles or dispatch resize.
        try{
          const child=target.contentWindow,doc=target.contentDocument;
          const source=new URL(target.getAttribute('src'),location.href);
          if(doc?.readyState!=='complete'||source.protocol==='about:'||child.location.pathname!==source.pathname||
            (page==='selector'&&!source.pathname.endsWith(expectedChcPath(window.KeySuiteCHCSelection?.getGeneration?.()))))return;
          if(isMacSafari){
            const width=target.clientWidth,root=doc.documentElement;
            if(!width||Math.abs(child.innerWidth-width)>2||!root.clientWidth||root.clientWidth>width+2)return;
            // WebKit can report a correct viewport while the shared Selection
            // grid is still wider, as seen in the V5.01.17 native Safari trace.
            if(root.hasAttribute('data-ks-selection-layout')&&
              doc.querySelector('main')?.getBoundingClientRect().width>width+2)return;
          }
        }catch(_){return}
        target.dataset.ksSelectorViewportReady='1';
        window.dispatchEvent(new CustomEvent(targets[page].readyEvent,{detail:{frameId:target.id,src:target.getAttribute('src')||''}}));
      });
      return true;
    }
    if(!isMacSafari)return stabilizeDesktop(page);
    const token=++sequences[page],target=frame(page);
    if(target)keepMacFrameLayoutActive(target);
    [0,40,120,280,650,1200,2200].forEach((delay,attempt)=>setTimeout(()=>stabilizeMac(page,attempt,token),delay));
    return true;
  }
  function bindTarget(page){
    const target=frame(page);if(!target)return false;
    if(target.dataset.ksSelectorFirstOpenBound!=='1'){
      target.dataset.ksSelectorFirstOpenBound='1';
      let childLayoutObserver;
      target.addEventListener('load',()=>{
        target.dataset.ksSelectorViewportReady='0';
        if(page==='selectorBsw'){target.dataset.ksMacSafariReloading='0';restoreNativeChildLayout(target)}
        else if(isMacSafari){
          try{target.contentWindow.addEventListener('resize',()=>{if(isActive(page))schedule(page)},{passive:true})}catch(_){}
          childLayoutObserver?.disconnect();
          const main=target.contentDocument?.querySelector('html[data-ks-selection-layout] main');
          if(main&&typeof ResizeObserver==='function'){
            childLayoutObserver=new ResizeObserver(()=>{
              if(isActive(page)&&target.dataset.ksSelectorViewportReady!=='1')schedule(page);
            });
            childLayoutObserver.observe(main);
          }
        }
        if(isActive(page))schedule(page);
      });
      if(page!=='selectorBsw'&&typeof ResizeObserver==='function'){
        const observer=new ResizeObserver(()=>{if(isActive(page))schedule(page)});
        observer.observe(target);
      }
    }
    if(isActive(page))schedule(page);
    return true;
  }
  function bind(){
    Object.keys(targets).forEach(bindTarget);
    prewarm();
    window.addEventListener('KEYSUITE_PAGE_CHANGED',event=>{const page=event.detail?.page,previous=event.detail?.previousPage;if(targets[previous]&&previous!==page)sequences[previous]++;if(targets[page])schedule(page)});
    window.addEventListener('resize',()=>Object.keys(targets).forEach(page=>{if(isActive(page))schedule(page)}),{passive:true});
    window.addEventListener('pageshow',()=>Object.keys(targets).forEach(page=>{if(isActive(page))schedule(page)}));
    document.addEventListener('click',event=>{const button=event.target?.closest?.('button[data-page]'),page=button?.dataset?.page;if(targets[page])schedule(page)},true);
  }
  window.KeySuiteSelectorFirstOpen={version:'5.01.17',stabilize:schedule,prepareChc,prepareWindowsChc:prepareChc,isMacSafari,prewarm};
  window.KeySuiteChcFirstOpen={version:'5.01.17',stabilize:()=>schedule('selector')};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();

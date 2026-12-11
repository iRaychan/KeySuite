/* Commercial duty captions are labels, not hydraulic calculations. */
(()=>{
  'use strict';
  const partial=v=>/^\d*(?:\.\d*)?$/.test(String(v??''));
  const valid=v=>/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(String(v??'').trim())&&Number.isFinite(Number(v))&&Number(v)>0;
  const number=v=>String(v??'').trim().replace(/^\./,'0.').replace(/\.$/,'');
  function bind(input,changed){
    if(!input)return;
    let previous=input.value;
    input.addEventListener('focus',()=>{previous=input.value});
    input.addEventListener('input',()=>{
      if(!partial(input.value)){input.value=previous;return}
      previous=input.value;changed();
    });
    input.addEventListener('blur',()=>{
      const next=valid(input.value)?number(input.value):'';
      if(next!==input.value){input.value=next;previous=next;changed()}
    });
  }
  window.KeySuiteCommercialDuty={partial,valid,number,bind};
})();

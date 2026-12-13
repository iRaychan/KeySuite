(() => {
  'use strict';
  const phase=document.getElementById('motorPhase');
  const material=document.getElementById('pumpMaterial');
  const floatSwitch=document.getElementById('bswFloatSwitch');
  const order=window.KeySuiteCatalogueOrder;
  if(!phase||!order) return;
  const family=floatSwitch?'BSW':'BFI';
  const identity=option=>family==='BSW'?
    (option.value==='1Ph'?'M':'T')+(floatSwitch.checked?'A':''):
    (material?.value==='SS316'?'BFIN':'BFI')+':'+option.value;
  const update=()=>order.sortSelect(phase,family,identity);
  (floatSwitch||material)?.addEventListener('change',update);
  const stop=order.subscribe(update);
  window.addEventListener('pagehide',stop,{once:true});
  update();
})();

/* Phase 004: canonical display sequence; retain the existing base-material and seal controls. */
(()=>{
  const dynamic=Object.freeze({
    code:'CI / CI / SS / DS',
    casing:'Cast Iron',
    impeller:'Cast Iron',
    shaft:'SS420',
    seal:'Dynamic Seal',
    description:'Cast Iron / Cast Iron / SS420 / Dynamic Seal'
  });
  const codes=Object.freeze(['CI / SS / SS / MS','CI / SS / SS / GP','CI / CI / SS / MS','CI / CI / SS / GP','CI / BZ / SS / MS','CI / BZ / SS / GP','SS304','SS316','Duplex 2205','Duplex 2507',dynamic.code]);
  const isDynamic=code=>String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'')==='CICISSDS';
  function pricingKey(material,sealType) {
    const raw=String(material||'').trim();
    const stainless=raw.match(/^SS\s*(304|316)(?:\s*\/\s*(?:MS|GP))?$/i);
    if(stainless)return 'SS'+stainless[1];
    if(isDynamic(raw))return dynamic.code;
    if(/^Duplex (2205|2507)$/i.test(raw))return 'Duplex '+raw.slice(-4);
    if(/^(CI \/ SS \/ SS|CI \/ CI \/ SS|CI \/ BZ \/ SS)$/i.test(raw))
      return raw.toUpperCase()+' / '+(sealType==='Gland Packing'?'GP':'MS');
    return raw;
  }
  const rank=code=>{const n=codes.indexOf(code);return n<0?codes.length:n;};
  function mount(material,seal,scope='ES',available=codes,sealDetails=[]){
    if(!material||!seal)return;
    const order=window.KeySuiteCatalogueOrder;
    const old=material.value;
    material.replaceChildren(...(order?.sort(scope,available)||available).map(code=>{
      const suffix=code.match(/ \/ (MS|GP)$/),o=new Option(code,suffix?code.slice(0,-5):code);
      if(code===dynamic.code)o.title=dynamic.description;
      if(suffix)o.dataset.seal=suffix[1]==='GP'?'Gland Packing':'Mechanical Seal';
      return o;
    }));
    material.value=old||'CI / SS / SS';
    const snapshots=new Map();
    function setFixed(control, label, value){
      if(!control)return;
      if(!snapshots.has(control)){
        const option=new Option(label,value);
        snapshots.set(control,{option,value:control.value,disabled:control.disabled});
        control.append(option);
      }
      snapshots.get(control).option.selected=true;
      control.disabled=true;
    }
    function syncDynamic(){
      if(scope!=='ES')return;
      if(material.value===dynamic.code){
        setFixed(seal,dynamic.seal,dynamic.seal);
        for(const field of sealDetails)setFixed(field,'—','');
      }else{
        for(const [field,prior] of snapshots){
          const current=field.selectedOptions[0];
          prior.option.remove();
          if(current===prior.option)field.value=prior.value;
          field.disabled=prior.disabled;
        }
        snapshots.clear();
      }
    }
    const sync=()=>{
      syncDynamic();
      const base=material.value;
      const idx=[...material.options].findIndex(o=>o.value===base&&(!o.dataset.seal||o.dataset.seal===seal.value));
      if(idx>=0)material.selectedIndex=idx;
    };
    material.addEventListener('change',()=>{
      const prior=seal.value;
      syncDynamic();
      const wanted=material.selectedOptions[0]?.dataset.seal;
      if(wanted)seal.value=wanted;
      if(seal.value!==prior)seal.dispatchEvent(new Event('change',{bubbles:true}));
    },{capture:true});
    seal.addEventListener('change',sync,{capture:true});
    sync();
    const unsubscribe=order?.subscribe(()=>{order.sortSelect(material,scope,o=>o.text);sync();});
    if(unsubscribe&&window.parent!==window)window.addEventListener('pagehide',unsubscribe,{once:true});
    return sync;
  }
  window.KeySuiteESConfigurationOrder=Object.freeze({codes,rank,mount,dynamic,isDynamic,pricingKey});
})();

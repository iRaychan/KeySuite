/* Phase 004: canonical display sequence; retain the existing base-material and seal controls. */
(()=>{
  const codes=Object.freeze(['CI / SS / SS / MS','CI / SS / SS / GP','CI / CI / SS / MS','CI / CI / SS / GP','CI / BZ / SS / MS','CI / BZ / SS / GP','SS304','SS316','Duplex 2205','Duplex 2507']);
  const rank=code=>{const n=codes.indexOf(code);return n<0?codes.length:n;};
  function mount(material,seal){
    if(!material||!seal)return;
    const old=material.value;
    material.replaceChildren(...codes.map(code=>{
      const suffix=code.match(/ \/ (MS|GP)$/),o=new Option(code,suffix?code.slice(0,-5):code);
      if(suffix)o.dataset.seal=suffix[1]==='GP'?'Gland Packing':'Mechanical Seal';
      return o;
    }));
    material.value=old||'CI / SS / SS';
    const sync=()=>{const base=material.value,idx=[...material.options].findIndex(o=>o.value===base&&(!o.dataset.seal||o.dataset.seal===seal.value));if(idx>=0)material.selectedIndex=idx;};
    material.addEventListener('change',()=>{const wanted=material.selectedOptions[0]?.dataset.seal;if(wanted&&seal.value!==wanted){seal.value=wanted;seal.dispatchEvent(new Event('change',{bubbles:true}));}}, {capture:true});
    seal.addEventListener('change',sync,{capture:true});
    sync();
    return sync;
  }
  window.KeySuiteESConfigurationOrder=Object.freeze({codes,rank,mount});
})();

/* KeySuite V5.00.47 — shared commercial product-family registry. */
(() => {
  'use strict';
  if (window.KeySuiteProductFamilies) return;
  const families = Object.freeze([
    { code: 'BASEPLATE', label: 'Baseplate' }, { code: 'BDX', label: 'BDX' }, { code: 'BFI', label: 'BFI' }, { code: 'BFI-A', label: 'BFI-A' },
    { code: 'BGH', label: 'BGH' }, { code: 'BGCH', label: 'BGCH' }, { code: 'BSW-G', label: 'BSW-G' }, { code: 'BWO', label: 'BWO' }, { code: 'DIVERTRON', label: 'Divertron' }, { code: 'SLJ', label: 'SLJ' }, { code: 'SLK', label: 'SLK' }, { code: 'BKP-A', label: 'BKP-A' }, { code: 'BPF', label: 'BPF' }, { code: 'BSS', label: 'BSS' }, { code: 'JET', label: 'JET' }, { code: 'BWD', label: 'BWD' }, { code: 'BMB', label: 'BMB' }, { code: 'BPT', label: 'BPT' }, { code: 'POOL', label: 'Pool' }, { code: 'PM', label: 'PM' }, { code: 'CHCA', label: 'CHCA' }, { code: 'MOVITEK', label: 'Movitek' }, { code: 'DRAINAGE', label: 'Drainage' },
    { code: 'B', label: 'B' }, { code: 'BCP', label: 'BCP' },
    { code: 'BGF', label: 'BGF' }, { code: 'BHI', label: 'BHI' }, { code: 'BGJ', label: 'BGJ' }, { code: 'BRH', label: 'BRH' }, { code: 'BSI', label: 'BSI' }, { code: 'G', label: 'G' }, { code: 'BSV', label: 'BSV' },
    { code: 'BSW', label: 'BSW' },
    { code: 'DPV_A', label: 'DPV A' }, { code: 'DPV_B', label: 'DPV B' }, {code:'HU2',label:'HU2'},
    { code: 'DPHM', label: 'DPHM' }, { code: 'DRV', label: 'DRV' },
    { code: 'CHC_G1', label: 'CHC G1', baseFamily: 'CHC', generation: 'G1' },
    { code: 'CHC_G2', label: 'CHC G2', baseFamily: 'CHC', generation: 'G2', legacyCodes: ['CHC'] },
    { code: 'COUPLING', label: 'Coupling' }, { code: 'CR', label: 'CR' },
    { code: 'ENGINE', label: 'Engine' }, { code: 'ES', label: 'ES', mappingLabel: 'End Suction' }, { code: 'GWS', label: 'GWS' },
    { code: 'HSC', label: 'HSC' }, { code: 'ISO', label: 'ISO' }, { code: 'KEYPLC', label: 'KeyPLC' },
    { code: 'KV', label: 'KV' }, { code: 'MANIFOLD', label: 'Manifold' },
    { code: 'MOTOR', label: 'Motor' }, { code: 'SO', label: 'SO' }
  ].map(item => Object.freeze({ ...item, legacyCodes: Object.freeze([...(item.legacyCodes || [])]) })));
  const byCode = new Map(families.map(item => [item.code, item]));
  function normalize(value) { const code=String(value||'').trim().toUpperCase().replace(/\s+/g,'_');return code==='CHC'?'CHC_G2':code; }
  function get(value) { return byCode.get(normalize(value)) || null; }
  function label(value, context='default') { const item=get(value);return item?(context==='mapping'?(item.mappingLabel||item.label):item.label):String(value||'').replace(/_/g,' '); }
  function list() { return families.map(item => ({ ...item, legacyCodes: [...item.legacyCodes] })); }
  window.KeySuiteProductFamilies = Object.freeze({ normalize, get, label, list });
})();

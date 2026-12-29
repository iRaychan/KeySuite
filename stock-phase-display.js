(() => {
  'use strict';

  const families = /^(BFI|BFI-A|BFIN|BHI|BHIN|BSI|BSIN|BRH|BDX)$/;
  const configuration = code => {
    const catalogue=window.KeySuitePumpCatalogue.configuration(String(code??'').trim());
    if(catalogue)return catalogue;
    const match = String(code ?? '').trim().toUpperCase().match(/^(BFIN?|BDX):([13])PH$/);
    return match ? { series: match[1], phase: match[2] + 'Ph' } : null;
  };
  const bfiBase = model => String(model).replace(/^BFIN?\b/i, 'BFI').replace(/[TE]+$/i, '');
  const bfiName = (model, phase, series = 'BFI', slot) =>
    window.KeySuitePumpCatalogue.isFamily(series) ?
      window.KeySuitePumpCatalogue.productName(series,model,slot||(phase==='3Ph'?3:1)) :
    series==='BDX' ? String(model).replace(/[MT]$/i,'')+(phase==='3Ph'?'T':'M') :
    bfiBase(model).replace(/^BFI\b/i, series) + (phase === '3Ph' ? 'T' : '');
  const searchKey = model => String(model).toUpperCase().replace(/\s+/g, '');
  const natural = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

  window.KeyStockPhaseDisplay = Object.freeze({
    isPhaseFamily: family => families.test(family)||window.KeySuitePumpCatalogue.isFamily(family),
    configuration, bfiBase, bfiName, searchKey, compare: natural.compare
  });
})();

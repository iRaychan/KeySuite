(() => {
  'use strict';

  const families = /^(BFI|BFI-A|BFIN|BHI|BHIN|BSI|BSIN|BRH|BDX|BGH|BGSH)$/;
  const configuration = code => {
    const match = String(code ?? '').trim().toUpperCase().match(/^(BFIN?|BDX|BGH|BGSH):([13])PH$/);
    return match ? { series: match[1], phase: match[2] + 'Ph' } : null;
  };
  const bfiBase = model => String(model).replace(/^BFIN?\b/i, 'BFI').replace(/[TE]+$/i, '');
  const bfiName = (model, phase, series = 'BFI') =>
    series==='BDX' ? String(model).replace(/[MT]$/i,'')+(phase==='3Ph'?'T':'M') :
    /^(BGH|BGSH)$/.test(series) ? String(model).replace(/T$/i,'')+(phase==='3Ph'?'T':'') :
    bfiBase(model).replace(/^BFI\b/i, series) + (phase === '3Ph' ? 'T' : '');
  const searchKey = model => String(model).toUpperCase().replace(/\s+/g, '');
  const natural = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

  window.KeyStockPhaseDisplay = Object.freeze({
    isPhaseFamily: family => families.test(family),
    configuration, bfiBase, bfiName, searchKey, compare: natural.compare
  });
})();

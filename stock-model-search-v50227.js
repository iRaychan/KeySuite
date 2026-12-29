(() => {
  'use strict';

  const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase()
    .replace(/[\s\-\u2010-\u2015\u2212]+/gu, '');

  function compile(query) {
    const key = normalize(query);
    if (!key) return () => true;
    const tokens = String(query).trim().split(/\s+/).map(normalize).filter(Boolean);
    return (base, configuration = []) => {
      const fields = [...base, ...configuration].map(normalize).filter(Boolean);
      if (fields.some(value => value.includes(key))) return true;
      const modelNumber = normalize(base[0]).match(/\d.*$/)?.[0];
      if (modelNumber && configuration.some(value => (normalize(value) + modelNumber).includes(key))) return true;
      return tokens.length > 1 && tokens.every(token => fields.some(value => value.includes(token)));
    };
  }

  window.KeyStockModelSearch = Object.freeze({compile});
})();

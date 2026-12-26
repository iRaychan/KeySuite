(() => {
  'use strict';
  if (window.parent !== window) {
    try {
      if (window.parent.KeySuiteCatalogueOrder) {
        window.KeySuiteCatalogueOrder = window.parent.KeySuiteCatalogueOrder;
        return;
      }
    } catch {}
  }

  const seriesScope = '@series';
  const event = 'KEYSUITE_CATALOGUE_ORDER_CHANGED';
  const isoOrder = ['CI / SS / SS / MS', 'CI / SS / SS / GP', 'CI / CI / SS / MS',
    'CI / CI / SS / GP', 'SS304', 'SS316', 'Duplex 2205', 'Duplex 2507'];
  let ranks = {};
  let defaults = {};
  let receivable = [];
  let writing = false;
  let ready = false;
  let pending = 0;
  let company = '';

  function sort(scope, rows, identity = row => row) {
    const codes = ranks[scope]?.codes || (scope === 'ISO'||scope==='SO' ? isoOrder :
      scope === 'ES' ? window.KeySuiteESConfigurationOrder?.codes : null) || defaults[scope];
    if (!codes?.length) return [...rows];
    const orderedCodes = [...codes];
    if (scope===seriesScope && orderedCodes.includes('BFI') && !orderedCodes.includes('BDX')) {
      orderedCodes.splice(orderedCodes.indexOf('BFI'),0,'BDX');
    }
    if (scope===seriesScope && orderedCodes.includes('BFI')) {
      const savedIndex=orderedCodes.indexOf('BFI-A');
      if(savedIndex>=0)orderedCodes.splice(savedIndex,1);
      orderedCodes.splice(orderedCodes.indexOf('BFI')+1,0,'BFI-A');
    }
    if (scope===seriesScope && !orderedCodes.includes('BHI')) {
      const after=orderedCodes.indexOf('BGF'), before=orderedCodes.indexOf('BGJ');
      if(after>=0)orderedCodes.splice(after+1,0,'BHI');
      else if(before>=0)orderedCodes.splice(before,0,'BHI');
    }
    if (scope===seriesScope && !orderedCodes.includes('BSI')) {
      const after = Math.max(orderedCodes.indexOf('BGJ'),orderedCodes.indexOf('BGF'));
      if (after>=0) orderedCodes.splice(after+1,0,'BSI');
    }
    if (scope===seriesScope && !orderedCodes.includes('BRH')) {
      const before=orderedCodes.indexOf('BSI'), after=orderedCodes.indexOf('BGJ');
      if(before>=0)orderedCodes.splice(before,0,'BRH');
      else if(after>=0)orderedCodes.splice(after+1,0,'BRH');
    }
    const rank = new Map(orderedCodes.map((code, index) => [code, index]));
    return [...rows].sort((a, b) => (rank.get(identity(a)) ?? codes.length) -
      (rank.get(identity(b)) ?? codes.length));
  }

  function modelName(family, model) {
    if (family !== 'ISO' || !model) return model;
    const name=String(model).trim().replace(/^(?:ISO(?:[\s-]+|(?=ISO|\d)|$))+/i, '');
    return name ? 'ISO '+name : 'ISO';
  }

  function sortSelect(select, scope, identity = option => option.value) {
    if (!select) return;
    const current = select.selectedOptions[0];
    const original = [...select.options];
    const choices = sort(scope, original.filter(o => identity(o)), identity);
    let index = 0;
    const ordered = original.map(o => identity(o) ? choices[index++] : o);
    if (ordered.some((o, i) => o !== original[i])) {
      if (select.querySelector('optgroup')) return;
      select.replaceChildren(...ordered);
      if (current) current.selected = true;
    }
  }

  async function request(scope = null, codes = null, revision = 0) {
    if (!scope && writing) return;
    const id = ++pending;
    const client = window.KeySuiteAuth?.getClient();
    if (!client) throw new Error('Catalogue sorting is unavailable.');
    const { data, error } = await client.rpc('keysuite_catalogue_order_v50120', {
      p_scope: scope, p_codes: codes, p_revision: scope ? revision : null
    });
    if (error) throw error;
    if (id !== pending) return;
    const changed = !ready || JSON.stringify(data.orders) !== JSON.stringify(ranks) ||
      JSON.stringify(data.receivable) !== JSON.stringify(receivable);
    ranks = data.orders;
    defaults = data.defaults || {};
    receivable = data.receivable;
    ready = true;
    if (changed) window.dispatchEvent(new Event(event));
  }

  const refresh = () => request().catch(error => {
    console.info('Catalogue sorting could not be loaded:', error.message);
  });
  window.addEventListener('KEYSUITE_AUTH_CONTEXT_READY', ({ detail }) => {
    if (company !== detail?.company_id) {
      company = detail?.company_id || '';
      ++pending;
      ranks = {};
      defaults = {};
      receivable = [];
      ready = false;
      window.dispatchEvent(new Event(event));
    }
    refresh();
  });
  const revision = scope => ranks[scope]?.revision ?? 0;
  window.addEventListener('focus', () => {
    if (window.KeySuiteAuth?.getSession?.()) refresh();
  });
  window.KeySuiteCatalogueOrder = Object.freeze({
    seriesScope, sort, sortSelect, modelName, refresh, ready: () => ready,
    canReceive: code => ready ? receivable.includes(code) : !['COUPLING','GWS'].includes(code),
    revision,
    async save(scope, codes, expected = revision(scope)) {
      if (!ready || !scope || writing) throw new Error('Shared sorting is unavailable.');
      writing = true;
      try { await request(scope, codes, expected); }
      finally { writing = false; }
    },
    subscribe(listener) {
      window.addEventListener(event, listener);
      return () => window.removeEventListener(event, listener);
    }
  });
})();

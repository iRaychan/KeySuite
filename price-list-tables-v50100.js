(() => {
  'use strict';

  function prepare(page) {
    for (const table of page.querySelectorAll('table')) {
      if (!table.tHead || !table.tBodies.length) continue;
      let scroll = table.parentElement;
      if (!scroll.classList.contains('table-wrap') && !scroll.classList.contains('price-list-scroll')) {
        scroll = document.createElement('div');
        table.before(scroll);
        scroll.append(table);
      }
      if (scroll.classList.contains('price-list-scroll')) continue;
      scroll.classList.add('price-list-scroll');
      if (!scroll.hasAttribute('tabindex')) scroll.tabIndex = 0;
      if (!scroll.hasAttribute('role')) scroll.setAttribute('role', 'region');
      if (!scroll.hasAttribute('aria-label')) {
        const title = table.closest('.card')?.querySelector('h2, h3') || page.querySelector('h1');
        scroll.setAttribute('aria-label', (title?.textContent.trim() || 'Price list') + ' table');
      }
    }
  }

  // Observe price-list sections only. Some populate after opening or filtering.
  const selector = '.page[id$="PriceList"]';
  function observe(page) {
    prepare(page);
    new MutationObserver(records => {
      if (records.some(record => [...record.addedNodes].some(node =>
        node.nodeType === Node.ELEMENT_NODE && (node.matches('table, thead, tbody') || node.querySelector('table'))))) {
        prepare(page);
      }
    }).observe(page, { childList: true, subtree: true });
  }
  document.querySelectorAll(selector).forEach(observe);
  const main = document.querySelector('main');
  new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE && node.matches(selector)) observe(node);
      }
    }
  }).observe(main,{childList:true});
})();

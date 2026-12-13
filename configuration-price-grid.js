(() => {
  'use strict';
  const format = new Intl.NumberFormat('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
  const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function headings(table, materials) {
    table.tHead.innerHTML = '<tr><th scope="col" rowspan="2">Model</th><th scope="col" rowspan="2">Save</th>'+
      materials.map(material=>{
        const dynamic=window.KeySuiteESConfigurationOrder?.dynamic;
        const title=material===dynamic?.code?' title="'+esc(dynamic.description)+'"':'';
        return '<th scope="colgroup" colspan="2"'+title+'>'+esc(material)+'</th>';
      }).join('')+
      '</tr><tr>'+materials.map(()=>'<th scope="col">Price</th><th scope="col">Rarity</th>').join('')+'</tr>';
  }
  function cells(model,material,currency,price,rarity,editable,stock=false) {
    const title=esc(model+' '+material), disabled=editable?'':' disabled data-configuration-unavailable';
    const displayPrice=price==null||price===''?'':format.format(price);
    const priceField=stock?(price==null?'Unavailable':'MYR '+displayPrice):
      '<div class="currency-price-input"><span>'+esc(currency)+'</span><input inputmode="decimal" data-es-price data-original-price="'+esc(price)+'" aria-label="'+title+' '+currency+' price" value="'+esc(displayPrice)+'"'+disabled+'></div>';
    return '<td class="config-price-cell" data-material="'+esc(material)+'">'+priceField+'</td><td class="config-rarity-cell"><select data-original-rarity="'+esc(rarity||'many')+'" aria-label="'+title+' rarity"'+disabled+'>'+
      ['many','common','rare','fixed'].map(value=>'<option value="'+value+'"'+(value===rarity?' selected':'')+'>'+value[0].toUpperCase()+value.slice(1)+'</option>').join('')+
      '</select></td>';
  }
  function read(row) {
    return [...row.querySelectorAll('td[data-material]')].flatMap(cell=>{
      const input=cell.querySelector('input'), select=cell.nextElementSibling.querySelector('select');
      if(!input||input.disabled)return [];
      const text=input.value.trim().replaceAll(',','');
      const price=text===''?null:Number(text);
      if(price!==null&&(!Number.isFinite(price)||price<0))throw new Error('Enter a non-negative price for '+cell.dataset.material+'.');
      const original=input.dataset.originalPrice;
      const unedited=original===''?price===null:price===Number(format.format(Number(original)).replaceAll(',',''));
      if(unedited&&select.value===select.dataset.originalRarity)return [];
      return [{material:cell.dataset.material,price:unedited&&original!==''?Number(original):price,rarity:select.value}];
    });
  }
  function commit(row,edits) {
    for(const edit of edits){
      const cell=[...row.querySelectorAll('td[data-material]')].find(cell=>cell.dataset.material===edit.material);
      if(!cell)continue;
      cell.querySelector('input').dataset.originalPrice=edit.price??'';
      cell.nextElementSibling.querySelector('select').dataset.originalRarity=edit.rarity;
    }
  }
  function bind(top,wrap) {
    if(!top||!wrap)return;
    const table=wrap.querySelector('table');
    const refresh=()=>{top.firstElementChild.style.width=table.scrollWidth+'px';top.scrollLeft=wrap.scrollLeft;};
    if(!wrap.dataset.gridBound){
      wrap.dataset.gridBound='1';
      top.addEventListener('scroll',()=>{if(top.scrollLeft!==wrap.scrollLeft)wrap.scrollLeft=top.scrollLeft;});
      wrap.addEventListener('scroll',()=>{if(top.scrollLeft!==wrap.scrollLeft)top.scrollLeft=wrap.scrollLeft;});
      new ResizeObserver(refresh).observe(table);
      const highlight=input=>input.closest('.currency-price-input')?.classList.toggle('filled',Number(input.value.replaceAll(',',''))>0);
      wrap.addEventListener('input',event=>{if(event.target.matches('[data-es-price]'))highlight(event.target);});
      wrap.addEventListener('focusout',event=>{
        const input=event.target;if(!input.matches('[data-es-price]')||!input.value.trim())return;
        const price=Number(input.value.replaceAll(',',''));
        if(Number.isFinite(price)&&price>=0)input.value=format.format(price);
      });
    }
    table.querySelectorAll('[data-es-price]').forEach(input=>input.closest('.currency-price-input').classList.toggle('filled',Number(input.value.replaceAll(',',''))>0));
    requestAnimationFrame(refresh);
  }
  const saveIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h12l2 2v14H5z"></path><path d="M8 4v6h8V4"></path><path d="M8 20v-6h8v6"></path></svg>';
  function reorder(body, materials, identity=material=>material) {
    for (const row of body.rows) {
      const cells = new Map([...row.querySelectorAll('td[data-material]')].map(cell=>[identity(cell.dataset.material),cell]));
      if (!cells.size) continue;
      for (const material of materials) {
        const cell = cells.get(identity(material));
        if (cell) row.append(cell, cell.nextElementSibling);
      }
    }
    headings(body.closest('table'),materials);
  }
  window.KeySuiteConfigurationPriceGrid={headings,reorder,cells,read,commit,bind,saveIcon};
})();

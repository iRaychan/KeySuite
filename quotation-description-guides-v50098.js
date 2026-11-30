/* Measure the real quotation item layout in an offscreen print document. */
(() => {
  'use strict';
  const names=['first','qty','unit','total','full'];
  const sample='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let layout,signature,request=0;
  function measure(template){
    const frame=document.createElement('iframe');
    frame.setAttribute('aria-hidden','true');
    frame.tabIndex=-1;
    frame.style.cssText='position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0;visibility:hidden';
    document.body.append(frame);
    try{
      const doc=frame.contentDocument;
      const style=doc.createElement('style');
      style.textContent=quotationPrintCss()+' #printQuotationDocument{display:block!important}';
      doc.head.append(style);
      const root=doc.createElement('div');
      root.id='printQuotationDocument';
      root.classList.toggle('template-amount-only',template?.priceColumns==='amount-only');
      root.style.setProperty('--template-font',template?.font||'Calibri,Arial,Helvetica,sans-serif');
      root.innerHTML=itemPageHtml(2,2,'','',[quotationItemPrintRow({qty:1,unit:'unit',unitPrice:1},0,sample)],false,1);
      const cell=root.querySelector('.print-quote-body');
      if(root.classList.contains('template-amount-only'))cell.colSpan=3;
      doc.body.append(root);
      const description=root.querySelector('.print-item-desc');
      const amounts=root.querySelector('.print-item-amounts');
      const [qty,unit,total]=amounts.children;
      const [descColumn,qtyColumn]=[...root.querySelectorAll('th')].slice(1,3);
      const left=description.getBoundingClientRect().left;
      const first=amounts.getBoundingClientRect().left-left;
      const headers=[qty.getBoundingClientRect().left-left,unit.getBoundingClientRect().left-left,total.getBoundingClientRect().left-left];
      if(root.classList.contains('template-amount-only')){
        // Unit price is hidden here. Its guide uses the corresponding full-price layout.
        root.classList.remove('template-amount-only');
        cell.colSpan=4;
        headers[1]=unit.getBoundingClientRect().left-left;
        cell.colSpan=3;
        root.classList.add('template-amount-only');
      }
      // The first text limit is the edge of the floated price grid. The header
      // cell boundary can differ from that edge because of the body cell padding.
      if(qtyColumn.getBoundingClientRect().width)headers[0]=descColumn.getBoundingClientRect().right-left;
      const font=doc.defaultView.getComputedStyle(description);
      const canvas=doc.createElement('canvas').getContext('2d');
      canvas.font=font.font;
      return {positions:[first,...headers,description.getBoundingClientRect().width],
        textWidth:canvas.measureText(sample).width};
    }finally{frame.remove();}
  }
  function update(){
    const fields=[...document.querySelectorAll('#quotation .item-description')].filter(input=>input.clientWidth>0);
    if(!fields.length)return;
    const template=window.KeySuiteTemplates?.getSelectedSnapshot()?.settings;
    const key=JSON.stringify([template?.font,template?.priceColumns]);
    if(!layout||key!==signature){layout=measure(template);signature=key;}
    const context=document.createElement('canvas').getContext('2d');
    for(const input of fields){
      const style=getComputedStyle(input),left=parseFloat(style.paddingLeft)||0;
      const room=input.clientWidth-left-(parseFloat(style.paddingRight)||0);
      context.font=style.font;
      const fontScale=context.measureText(sample).width/layout.textWidth;
      // At reduced widths keep all guides in view while retaining their PDF proportions.
      const scale=Math.min(fontScale,room/layout.positions[4]);
      names.forEach((name,i)=>input.style.setProperty('--pdf-'+name,(left+layout.positions[i]*scale)+'px'));
      input.dataset.pdfGuides='';
    }
  }
  function schedule(){cancelAnimationFrame(request);request=requestAnimationFrame(update);}
  document.addEventListener('DOMContentLoaded',()=>{
    const page=document.getElementById('quotation');
    if(!page)return;
    new MutationObserver(schedule).observe(page,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
    new ResizeObserver(schedule).observe(page);
    document.getElementById('qTemplate')?.addEventListener('change',schedule);
    document.fonts?.ready.then(()=>{layout=null;schedule();});
    schedule();
  });
})();

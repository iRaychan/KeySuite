(() => {
  'use strict';

  const options = [
    ['stock','Ex-stock subject to prior sales.'],['2-6w','2 to 6 weeks'],['4-8w','4 to 8 weeks'],
    ['6-12w','6 to 12 weeks'],['2-3m','2 to 3 months'],['2-4m','2 to 4 months'],
    ['tentative','Tentative'],['partial','Partial Ex-stock'],['custom','Custom']
  ];
  const labels=new Map(options);
  const months=Array.from({length:12},(_,i)=>
    new Intl.DateTimeFormat('en',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2020,i,1))));
  const states=new WeakMap();
  const defaultDelivery='Ex-stock subject to prior sales.\nWhere specified, delivery shall be as stated in the respective item descriptions.';
  const field=(parent,name)=>parent.querySelector(`[data-delivery-field="${name}"]`);
  const now=()=>{const date=new Date();return {year:date.getFullYear(),month:date.getMonth()+1}};
  function fabricationDuration(value){
    const match=/^(\d+(?:\.\d+)?|\.\d+)(?:\s*[-–]\s*(\d+(?:\.\d+)?|\.\d+))?$/.exec(String(value??'').trim());
    if(!match)return null;
    const start=Number(match[1]);
    const end=match[2]===undefined?null:Number(match[2]);
    if(!Number.isFinite(start)||start<=0||end!==null&&(!Number.isFinite(end)||end<start))return null;
    return {text:end===null?match[1]:`${match[1]} - ${match[2]}`,singular:end===null&&start===1};
  }
  const round=value=>Number(Number(value).toFixed(8));
  const period=(month,year)=>month>=1&&month<=12&&Number.isInteger(year)&&year>=1000;
  const past=(month,year,today=now())=>year<today.year||year===today.year&&month<today.month;

  function initial(){
    const {month,year}=now();
    return {
      show:true,option:'',manual:false,month,year,custom:'',
      partialQuantity:0,partialManual:false,balance:'2-4m',balanceMonth:month,balanceYear:year,balanceCustom:'',
      fabrication:false,duration:'',durationUnit:'weeks'
    };
  }
  function finish(text) {
    const clean=String(text||'').trim();
    return clean&&!/[.!?]$/.test(clean)?clean+'.':clean;
  }
  function customText(text) {
    return String(text||'').trim().replace(/^(?:delivery\s*:\s*)+/i,'').replace(/\s*\r?\n\s*/g,' ');
  }
  function lead(option,month,year,custom) {
    if(option==='custom')return customText(custom);
    if(option==='tentative')return period(month,year)?`Tentatively in ${months[month-1]} ${year}`:'';
    return labels.get(option)||'';
  }
  function itemUnit(unit,count) {
    const text=String(unit||'unit');
    if(count===1)return ({units:'unit',sets:'set',pieces:'piece',pairs:'pair'})[text.toLowerCase()]||text;
    return ({unit:'units',set:'sets',piece:'pieces',pair:'pairs'})[text.toLowerCase()]||text;
  }
  function lines(item) {
    const s=item.deliverySettings;
    if(!s)return [];
    let delivery='';
    if(s.show&&s.option==='partial'){
      const quantity=Number(s.partialQuantity);
      const balance=lead(s.balance,s.balanceMonth,s.balanceYear,s.balanceCustom);
      const balanceText=s.balance==='tentative'?balance.replace(/^Tentatively/,'tentatively'):balance;
      const stockText=`Ex-stock ${quantity} ${itemUnit(item.unit,quantity)} subject to prior sales`;
      if(quantity===Number(item.qty)&&quantity>0)delivery=stockText;
      else if(quantity>0&&balanceText)delivery=`${stockText}, balance ${balanceText}`;
      else if(quantity===0)delivery=balance;
    }else if(s.show){
      delivery=lead(s.option,s.month,s.year,s.custom);
    }
    const duration=fabricationDuration(s.duration);
    const fabricationUnit=s.durationUnit==='months'?'Month':'Week';
    return [
      delivery&&'Delivery: '+finish(delivery),
      s.fabrication&&duration&&`Fabrication: ${duration.text} ${fabricationUnit}${duration.singular?'':'s'}`
    ].filter(Boolean);
  }
  function appendDescription(base,item) {
    const wording=lines(item);
    if(!wording.length)return base;
    const existing=new Set(String(base).split(/\r?\n/).map(line=>line.trim()));
    const suffix=wording.filter(line=>!existing.has(line));
    return suffix.length?[base,...suffix].filter(Boolean).join('\n'):base;
  }
  function rowValues(row) {
    const unit=window.quoteItemUnit?.(row)||row.querySelector('.item-unit')?.value||'unit';
    return {qty:Number(row.querySelector('.item-qty')?.value)||0,unit};
  }

  function updateDefault(row,entry) {
    const state=entry.settings;
    if(entry.frozen)return;
    const {qty}=rowValues(row);
    const stock=entry.stock;
    if(!state.manual)state.option=stock==null||qty<=0?'':stock===0?'2-4m':stock<qty?'partial':'stock';
    if(!state.partialManual&&stock!=null)state.partialQuantity=Math.min(qty,stock);
    if(state.partialQuantity>qty)state.partialQuantity=Math.max(0,qty);
  }
  function dates(panel,prefix,selectedMonth,selectedYear) {
    const today=now();
    const years=[today.year,today.year+1,today.year+2];
    if(period(selectedMonth,selectedYear)&&!years.includes(selectedYear))years.push(selectedYear);
    const historical=period(selectedMonth,selectedYear)&&past(selectedMonth,selectedYear,today);
    const year=field(panel,prefix?prefix+'Year':'year'),month=field(panel,prefix?prefix+'Month':'month');
    year.replaceChildren(...years.sort((a,b)=>a-b).map(y=>new Option(y,y,false,y===selectedYear)));
    month.replaceChildren(...months.map((name,index)=>{
      const n=index+1;
      const option=new Option(name,n,false,n===selectedMonth);
      option.disabled=past(n,selectedYear,today)&&!(historical&&n===selectedMonth);
      return option;
    }));
  }
  function render(row,entry) {
    const {panel,settings:s,preview}=entry;
    const {qty,unit}=rowValues(row);
    const options={...s,balanceQuantity:Math.max(0,round(qty-s.partialQuantity))};
    for(const [name,current] of Object.entries(options)){
      const control=field(panel,name);
      if(!control||['month','year','balanceMonth','balanceYear'].includes(name))continue;
      if(control.type==='checkbox')control.checked=!!current;
      else if(control.value!==String(current))control.value=current;
    }
    const partial=field(panel,'partialQuantity');
    partial.max=String(qty);
    panel.querySelector('[data-delivery-conditional="tentative"]').hidden=!(s.show&&s.option==='tentative');
    panel.querySelector('[data-delivery-conditional="custom"]').hidden=!(s.show&&s.option==='custom');
    panel.querySelector('[data-delivery-conditional="partial"]').hidden=!(s.show&&s.option==='partial');
    panel.querySelector('[data-delivery-conditional="balanceTentative"]').hidden=s.balance!=='tentative';
    panel.querySelector('[data-delivery-conditional="balanceCustom"]').hidden=s.balance!=='custom';
    if(s.option==='tentative')dates(panel,'',s.month,s.year);
    if(s.option==='partial'&&s.balance==='tentative')dates(panel,'balance',s.balanceMonth,s.balanceYear);
    const text=lines({deliverySettings:s,qty,unit}).join('\n');
    preview.textContent=text;
    preview.hidden=!text;
    const locked=row.closest('.quotation-locked')!==null;
    panel.querySelectorAll('input,select').forEach(control=>{
      const name=control.dataset.deliveryField;
      control.disabled=locked||(!s.show&&!['show','fabrication','duration','durationUnit'].includes(name))||
        (!s.fabrication&&['duration','durationUnit'].includes(name));
    });
  }
  const selectOptions=rows=>rows.map(([key,label])=>`<option value="${key}">${label}</option>`).join('');
  function init(row,item,restored) {
    const qty=row.querySelector('.item-summary-qty');
    if(qty){
      const badge=window.KeySuitePhaseStock?.badge();
      if(badge)qty.before(badge);
    }
    const header=row.querySelector('.item-display-header')?.closest('label')?.parentElement;
    const description=row.querySelector('.item-description');
    if(!header||!description)return;
    const panel=document.createElement('div');
    panel.className='phase-delivery no-print';
    const mainOptions=selectOptions(options);
    const balanceOptions=selectOptions(options.filter(([key])=>key!=='stock'&&key!=='partial'));
    panel.innerHTML=`
      <div class="phase-delivery-row">
        <label class="phase-check"><input type="checkbox" data-delivery-field="show"> Display Delivery</label>
        <select class="phase-delivery-option" aria-label="Delivery" data-delivery-field="option">
          <option value="">Select delivery</option>${mainOptions}</select>
        <div class="phase-delivery-dates" data-delivery-conditional="tentative" hidden>
          <select aria-label="Tentative month" data-delivery-field="month"></select>
          <select aria-label="Tentative year" data-delivery-field="year"></select>
        </div>
        <input type="text" placeholder="Delivery wording" aria-label="Custom delivery" data-delivery-field="custom" data-delivery-conditional="custom" hidden>
      </div>
      <div class="phase-delivery-row phase-partial" data-delivery-conditional="partial" hidden>
        <label>Ex-stock Qty <input type="number" min="0" step="any" data-delivery-field="partialQuantity"></label>
        <label>Balance Qty <input type="number" readonly data-delivery-field="balanceQuantity"></label>
        <label class="phase-balance">Balance Delivery <select data-delivery-field="balance">${balanceOptions}</select></label>
        <div class="phase-delivery-dates" data-delivery-conditional="balanceTentative" hidden>
          <select aria-label="Balance month" data-delivery-field="balanceMonth"></select>
          <select aria-label="Balance year" data-delivery-field="balanceYear"></select>
        </div>
        <input type="text" placeholder="Balance delivery wording" aria-label="Custom balance delivery" data-delivery-field="balanceCustom" data-delivery-conditional="balanceCustom" hidden>
      </div>
      <div class="phase-delivery-row">
        <label class="phase-check"><input type="checkbox" data-delivery-field="fabrication"> Fabrication</label>
        <input type="text" aria-label="Fabrication duration" placeholder="e.g. 2 - 3" data-delivery-field="duration">
        <select aria-label="Fabrication unit" data-delivery-field="durationUnit"><option value="weeks">Weeks</option><option value="months">Months</option></select>
      </div>`;
    const headerRow=header.closest('.quote-header-row')||header;
    headerRow.after(panel);
    const preview=document.createElement('div');
    preview.className='phase-description-delivery';
    description.after(preview);
    const entry={panel,preview,stock:null,frozen:restored,settings:{...initial(),show:!restored,...item.deliverySettings},
      legacy:restored&&!item.deliverySettings};
    if(entry.settings.fabrication){
      entry.settings.duration=fabricationDuration(entry.settings.duration)?.text??entry.settings.duration;
    }
    states.set(row,entry);
    panel.addEventListener('change',event=>{
      const control=event.target,name=control.dataset.deliveryField;
      if(!name||!window.canEditQuotation?.())return;
      const s=entry.settings;
      entry.legacy=false;
      if(name==='option')s.manual=!!control.value;
      if(name==='partialQuantity'){
        const qty=rowValues(row).qty;
        s.partialManual=true;
        s.partialQuantity=Math.max(0,Math.min(qty,Number(control.value)||0));
      }else if(name==='duration'){
        s.duration=fabricationDuration(control.value)?.text??control.value;
      }else if(['month','year','balanceMonth','balanceYear'].includes(name)){
        s[name]=Number(control.value);
      }else{
        s[name]=control.type==='checkbox'?control.checked:control.value;
      }
      if((name==='option'&&s.option==='tentative')||name==='month'||name==='year'){
        const today=now();
        if(past(s.month,s.year,today)){s.month=today.month;s.year=today.year}
      }
      if((name==='balance'&&s.balance==='tentative')||name==='balanceMonth'||name==='balanceYear'){
        const today=now();
        if(past(s.balanceMonth,s.balanceYear,today)){s.balanceMonth=today.month;s.balanceYear=today.year}
      }
      if(name==='option'&&s.option==='partial'&&!s.partialManual&&entry.stock!=null)
        s.partialQuantity=Math.min(entry.stock,rowValues(row).qty);
      render(row,entry);
      window.scheduleQuotationBadgeUpdate?.();
    });
    row.addEventListener('input',event=>{
      if(!event.target.matches('.item-qty,.item-model,.item-unit'))return;
      if(event.target.matches('.item-qty,.item-model')&&!entry.legacy){
        entry.frozen=false;
        if(event.target.matches('.item-model'))entry.stock=null;
        updateDefault(row,entry);
      }
      // Typing a new model invalidates its displayed availability until it resolves.
      if(event.target.matches('.item-model'))window.KeySuitePhaseStock?.schedule();
      render(row,entry);
    });
    render(row,entry);
    window.KeySuitePhaseStock?.schedule();
  }
  function setStock(row,stock){
    const entry=states.get(row);
    if(!entry||entry.stock===stock)return;
    entry.stock=stock;
    updateDefault(row,entry);
    render(row,entry);
  }
  function read(row){
    const entry=states.get(row);
    return entry&&!entry.legacy?{...entry.settings}:undefined;
  }
  function resetControls(row){
    const entry=states.get(row);
    if(entry)render(row,entry);
  }
  function freeze(row){
    const entry=states.get(row);
    if(entry)entry.frozen=true;
  }
  function validation(item){
    const s=item.deliverySettings;
    if(!s)return '';
    if(s.fabrication&&!fabricationDuration(s.duration))return 'Enter a positive fabrication duration or an ascending range (for example, 2 - 3).';
    if(!s.show)return '';
    if(s.option==='custom'&&!customText(s.custom))return 'Enter custom delivery wording.';
    if(s.option==='tentative'&&!period(s.month,s.year))return 'Select a tentative month and year.';
    if(s.option==='partial'){
      if(!Number.isFinite(Number(s.partialQuantity))||s.partialQuantity<0||s.partialQuantity>item.qty)
      return 'Enter an Ex-stock Qty between zero and the quotation quantity.';
      if(s.partialQuantity===item.qty)return '';
      if(s.balance==='custom'&&!customText(s.balanceCustom))return 'Enter custom balance delivery wording.';
      if(s.balance==='tentative'&&!period(s.balanceMonth,s.balanceYear))return 'Select a tentative month and year for the balance.';
    }
    return '';
  }
  window.KeySuiteItemDelivery={defaultDelivery,appendDescription,init,setStock,read,resetControls,freeze,validation};
})();

(() => {
  'use strict';
  const pole = count => `${count}Pole`;
  // Match a motor pole abbreviation only in a generated power specification.
  const generated = text => typeof text === 'string'
    ? text.split('\n').map(line => {
      const modelStart = line.search(/\bModel[ \t]*:/i);
      const specification = modelStart < 0 ? line : line.slice(0,modelStart);
      const formatted = specification.replace(/(\b\d+(?:\.\d+)?[ \t]*(?:HP|kW)[ \t]+)([2468])[ \t]*P\b(?![-/])/gi,
        (_, power, count) => power + pole(count)).replace(/\b(\d+(?:\.\d+)?)\s*HP\b/gi,(_,hp)=>Number(hp)+'HP').replace(/\*\*/g,'');
      return (formatted + (modelStart < 0 ? '' : line.slice(modelStart))).replace(/\*\*/g,'');
    }).join('\n')
    : text;
  function connectionText(raw='',type='',suction='',discharge=''){
    const oval=String(type).toLowerCase()==='oval'||/oval flange/i.test(raw);
    const pattern=oval?/G\s*\d+(?:\s*\d+\/\d+|[½¼¾])?/gi:/DN\s*\d+/gi;
    const extract=x=>(String(x||'').match(pattern)||[]).map(v=>v.trim());
    const sizes=extract(raw),a=extract(suction)[0]||sizes[0],b=extract(discharge)[0]||sizes[1]||sizes[0];
    return a&&b?a+' x '+b+(oval?' (Oval Flange)':''):String(raw||'').trim();
  }
  function addPumpsetComponents([model,...details],components){
    return [model,...components,...details];
  }
  window.KeySuiteQuotationDescription = {pole,generated,connectionText,addPumpsetComponents};
})();

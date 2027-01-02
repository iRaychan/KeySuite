(() => {
  'use strict';
  const families=Object.freeze({
    BGH:{prefix:'bgh',label:'BGH',material:'Stainless Steel 304',type:'Horizontal Multistage Pump',pressure:10,slots:[1,3]},
    BGCH:{prefix:'bgch',label:'BGCH',material:'SS (CI Connection)',type:'Horizontal Multistage Pump',pressure:10,slots:[1]},
    'BSW-G':{prefix:'bswg',label:'BSW-G',material:'CI / CI / CS',type:'Submersible Pump',pressure:2,slots:[11,1,3]},
    BWO:{prefix:'bwo',label:'BWO',material:'Stainless Steel 304',type:'SS Semi-Open Pump',pressure:10,slots:[1,3]},
    DIVERTRON:{prefix:'divertron',label:'Divertron',material:'SS304 (Technopolymer)',type:'Submersible Pump',pressure:5,slots:[1]},
    SLJ:{prefix:'slj',label:'SLJ',material:'SS (Technopolymer)',type:'Submersible Pump',pressure:2,slots:[1]},
    SLK:{prefix:'slk',label:'SLK',material:'SS304 (Technopolymer)',type:'Submersible Pump',pressure:7,slots:[1]},
    DRAINAGE:{prefix:'drainage',label:'Drainage',material:'Stainless Steel 304',type:'SS Submersible Pump',pressure:2,slots:[1]},
    'BKP-A':{prefix:'bkpa',label:'BKP-A',material:'CI / Copper / SS',type:'Peripheral Pump',pressure:8,slots:[1],singleRow:true},
    BPF:{prefix:'bpf',label:'BPF',material:'CI / Copper / SS',type:'Peripheral Pump',pressure:8,slots:[1,3],singleRow:true},
    BSS:{prefix:'bss',label:'BSS',material:'Stainless Steel 304',type:'SS Submersible Pump',slots:[11,3],groups:['BSS G','BSS F'],singleRow:true},
    JET:{prefix:'jet',label:'JET',material:'CI / Alu / SS',type:'Self Priming Pump',pressure:8,slots:[1,3],singleRow:true},
    BWD:{prefix:'bwd',label:'BWD',material:'Technopolymer (CS)',type:'Automatic Booster Pump',pressure:5,slots:[1],singleRow:true},
    BMB:{prefix:'bmb',label:'BMB',material:'CI / CI / CS',type:'Multistage Submersible Pump',rpm:2900,slots:[1,3],singleRow:true},
    BPT:{prefix:'bpt',label:'BPT',type:'Pressure Tank',pressure:10,slots:[0],tank:true,singleRow:true},
    POOL:{prefix:'pool',label:'Pool',material:'Technopolymer',type:'Swimming Pump',slots:[1,3],groups:['Pool','XL Pool'],grouped:true,singleRow:true},
    PM:{prefix:'pm',label:'PM',slots:[1,3],groups:['BFI-PM','BDX-PM','Mini','SIL-PM'],grouped:true,singleRow:true},
    CHCA:{prefix:'chca',label:'CHCA',slots:[101,102,103],vertical:true},
    MOVITEK:{prefix:'movitek',label:'Movitek',slots:[101,102,103],vertical:true}
  });
  const pmGroups=Object.freeze({
    'BFI-PM':{material:'Stainless Steel 304',type:'Horizontal Multistage Booster Pump',rarity:'many'},
    'BDX-PM':{material:'Stainless Steel 304',type:'Booster Pump',rarity:'many'},
    Mini:{material:'Technopolymer',type:'Booster Pump',rarity:'many'},
    'SIL-PM':{material:'CI / CI / SS',type:'Vertical Inline Booster Pump',rarity:'common'}
  });
  const codes=Object.keys(families);
  const isFamily=family=>Object.hasOwn(families,family);
  const namedSuffixFamily=family=>['BSW-G','BSS','JET','BMB','POOL'].includes(family);
  const suffix=slot=>({11:'MA',1:'M',3:'T'})[slot];
  const materialSuffix=slot=>({101:'',102:'S',103:'N'})[slot];
  const slotCode=(family,slot)=>family+':'+(families[family]?.vertical?family+materialSuffix(slot):
    families[family]?.tank?'SKU':namedSuffixFamily(family)?suffix(slot):slot+'Ph');
  const phase=slot=>slot===3||slot>=101?3:1;
  const productName=(family,base,slot)=>families[family]?.vertical
    ? base.replace(/^\S+/, prefix=>prefix+materialSuffix(slot))
    : base+(family==='PM'?'':namedSuffixFamily(family)?suffix(slot):slot===3?'T':'');
  const configuration=code=>{
    const [series]=String(code||'').split(':');
    const slot=families[series]?.slots.find(n=>slotCode(series,n).toUpperCase()===String(code).toUpperCase());
    return slot===undefined?null:{series,slot,phase:slot===0?null:phase(slot)+'Ph'};
  };
  const inlet=(family,product)=>family==='SLJ'&&product.model==='SLJ 400'?'':product.inlet;
  const connection=(family,product,separator)=>[inlet(family,product),product.outlet].filter(Boolean).join(separator);
  const description=(family,product,slot)=>{
    const spec=families[family], supply=phase(slot);
    if(family==='PM'){
      const group=pmGroups[product.product_group];
      return [
        'B.G.Reich '+group.type+' Model: '+product.model,
        'c/w\t'+product.hp+'HP '+product.max_rpm+' RPM Motor',
        'Suction & Discharge: '+connection(family,product,' x '),
        'Material: '+group.material+' / Mechanical Seal',
        '* Input Power: '+supply+'Phase *'
      ].join('\n');
    }
    if(spec.tank)return [
      'B.G.Reich '+product.capacity_l+' Litres Pressure Tank Model: '+product.model,
      'Type: '+product.product_group,
      'Connection: '+product.outlet,
      'Tank precharge: 1.9 Bar / 28 psi',
      'Maximum Working Pressure: 10 Bar / 150 psi',
      'Maximum Working Temperature: 90°C / 194°F'
    ].join('\n');
    if(family==='SLK')return [
      'B.G.Reich Submersible Pump Model: '+product.model,
      'c/w\t'+Number(product.hp).toFixed(2)+'HP Motor (240V / 1Ph / 50Hz)',
      'Discharge: '+product.outlet,
      'Material: '+spec.material+' / Cer / Cer / Mechanical Seal'
    ].join('\n');
    const lines=[
      'B.G.Reich '+spec.type+' Model: '+productName(family,product.model,slot),
      'c/w\t'+Number(product.hp)+'HP 2Pole Motor ('+(supply===1?240:415)+'V / '+supply+'Ph / 50Hz)',
      (inlet(family,product)?'Suction & Discharge: ':'Discharge: ')+connection(family,product,' x '),
      (['BSS','BMB'].includes(family)?'Pump Material: ':'Material: ')+spec.material+' / Mechanical Seal'
    ];
    if(slot===11||['DIVERTRON','DRAINAGE'].includes(family))lines.push('* with Float switch *');
    if(family==='BWD')lines.push('* Built-in pressure switch *');
    if(family==='SLJ'&&product.model==='SLJ 400V')lines.push('* with Vertical stand *');
    return lines.join('\n');
  };
  const natural=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
  const chcFamilies=new Set(['CHC','CHC_G1','CHC_G2','CHC C4','CHC C6']);
  function impellerKey(model){
    const match=/^CHC[NS]?\s+(\d+)-(\d+)(?:-(\d+))?([MTE]?)$/i.exec(model);
    return match?[Number(match[1]),Number(match[2]),-Number(match[3]||0),match[4].toUpperCase()==='T'?1:0]:null;
  }
  function compare(family,left,right){
    const a=String(left??''),b=String(right??'');
    if(chcFamilies.has(family)){
      const x=impellerKey(a),y=impellerKey(b);
      if(x&&y)for(let i=0;i<x.length;i++){if(x[i]!==y[i])return x[i]-y[i];}
      else if(x||y)return x?-1:1;
    }
    if(namedSuffixFamily(family)){
      const x=/^(.*\d)(MA|M|T)$/i.exec(a), y=/^(.*\d)(MA|M|T)$/i.exec(b);
      const order=['MA','M','T'];
      if(x&&y)return natural.compare(x[1],y[1])||order.indexOf(x[2].toUpperCase())-order.indexOf(y[2].toUpperCase());
    }
    return natural.compare(a,b)||a.localeCompare(b,'en');
  }
  const sort=(family,rows,key=row=>row.model)=>[...rows].sort((a,b)=>compare(family,key(a),key(b)));
  const material=(family,product,slot)=>families[family]?.vertical
    ? ({101:'Standard construction',102:'Stainless Steel 304',103:'Stainless Steel 316'})[slot]
    : family==='PM'?pmGroups[product.product_group]?.material:families[family]?.material;
  const defaultRarity=(family,product,slot)=>product?.defaultRarities?.[slot]||
    (family==='PM'?pmGroups[product?.product_group]?.rarity||'many':'many');
  window.KeySuitePumpCatalogue=Object.freeze({families,codes,isFamily,slotCode,phase,productName,configuration,connection,description,compare,sort,material,defaultRarity,materialSuffix});
})();

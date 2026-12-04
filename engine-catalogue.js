/* Specifications from Engine workbook, HP sheet. Prices are loaded from Supabase. */
(() => {
  'use strict';
  const rows = [
    [4,"BAC 40",4.7,2900,500,500,null,24],
    [5,"BAC 55",5,2900,500,500,null,24],
    [6,"BAC 75",6.7,2900,500,500,null,24],
    [7,"BAC 100",10,2900,500,500,null,24],
    [8,"BVAC 200",20,2900,800,800,null,24],
    [9,"BVAC 250",25,2900,800,800,null,24],
    [14,"BWC 3N25G",25,3000,950,600,"S",55],
    [15,"BWC 3N30G",30,3000,950,600,"S",55],
    [16,"BWC 4N40E",40,3000,1150,600,"S",55],
    [17,"BWC 4N45E",45,3000,1150,600,"S",55],
    [18,"BWC 4N55E",55,3000,1150,600,"M",55],
    [19,"BWC 4N60E",60,3000,1150,600,"M",55],
    [20,"BWC 4N85E",85,3000,1200,600,"M",55],
    [21,"BWC 4N95E",95,3000,1200,600,"M",55],
    [22,"BWC 4N100",100,3000,1200,600,"L",55],
    [23,"BWC 4T120E",120,3000,1200,600,"L",55],
    [24,"BWC 6T140B",140,3000,1950,1000,"L",65],
    [25,"BWC 6T170B",170,3000,1950,1000,"L",65],
    [26,"BWC 6I200B",200,3000,1950,1000,"L",65],
    [27,"BWC 6I240B",240,3000,1950,1000,"L",65],
    [28,"BWC 6I270A",270,3000,1950,1000,"XL",65],
    [29,"BWC 6I300W",300,3000,2400,1210,"XL",75],
    [30,"BWC 6I350W",350,3000,2400,1210,"XL",75],
    [36,"BWC 4I75DS",75,1500,1450,800,"L",55],
    [37,"BWC 4I100DS",100,1500,1450,800,"L",55],
    [38,"BWC 6N105BS",105,1500,1450,800,"L",65],
    [39,"BWC 6I140BS",140,1500,1450,800,"L",65],
    [40,"BWC 6I160BS",160,1500,1450,800,"L",65],
    [41,"BWC 6I190JS",190,1500,1450,800,"L",65],
    [42,"BWC 6I200AS",200,1500,1450,800,"L",65],
    [43,"BWC 6I220AS",220,1500,1450,800,"L",65],
    [44,"BWC 6T270WS",270,1500,1680,920,"XL",65],
    [45,"BWC 6I325WS",325,1500,1680,920,"XL",75],
    [46,"BWC 6I350WS",350,1500,1680,920,"XL",75],
    [47,"BWC 6I400WS",400,1500,1680,920,"XL",75],
    [48,"BWC 6I475MS",475,1500,1680,920,"XL",75],
    [49,"BWC 6I540MS",540,1500,1680,920,"XL",75]
  ];
  const models = Object.freeze(rows.map(([sourceRow,model,hp,rpm,lengthMm,widthMm,tankSize,shaftMm]) =>
    Object.freeze({sourceRow,id:'engine-'+model.toLowerCase().replace(' ','-'),model,hp,rpm,
      cooling:rpm===2900?'Air Cooled':'Water Cooled',lengthMm,widthMm,tankSize,weightKg:null,shaftMm})));
  const find = id => models.find(row => row.id===id || row.model===id) || null;
  const compatible = pole => Number(pole)===2 ? models.filter(row=>row.rpm>=2900)
    : Number(pole)===4 ? models.filter(row=>row.rpm===1500) : [];
  function recommend(pole, requiredAtSpeed) {
    return compatible(pole).filter(row => {
      const required = requiredAtSpeed(row.rpm);
      return Number.isFinite(required) && required>0 && row.hp>=required-1e-9;
    }).sort((a,b)=>a.hp-b.hp || b.rpm-a.rpm)[0] || null;
  }
  const description = (row, brand='') => [brand,`${row.hp}HP ${row.rpm}rpm ${row.cooling} Engine`].filter(Boolean).join(' ');
  function baseplate(row, pump) {
    if (!pump || !['A','F','N1','M1','h1','h2','shaft'].every(key=>Number(pump[key])>0))
      return {error:'Verified pump dimensions are unavailable for Engine baseplate sizing.'};
    const threshold = [15,40,85,170,350,1000].findIndex(value=>row.hp<=value);
    if (threshold<0) return {error:'The Engine rating is outside the baseplate frame table.'};
    const shaft=Number(pump.shaft);
    if (![24,32,42].includes(shaft) && shaft<48)
      return {error:'This pump shaft diameter has no Engine baseplate frame mapping.'};
    const frame = Math.max(shaft>=48?125:0,[75,100,125,150,175,200][threshold]);
    const index=[75,100,125,150,175,200].indexOf(frame);
    const gap=[38,50,65,75,90,90][index], bore=[14,16,19,19,19,19][index];
    const cChannel=['1½" × 3"','2" × 4"','2½" × 5"','3" × 6"','3½" × 7"','3½" × 8"'][index];
    const L3=Math.ceil(+pump.F + pump.M1/2 + 6 + row.lengthMm);
    const W1=Math.ceil(Math.max(326,Math.max(+pump.N1,row.widthMm)+2*gap));
    const endLookup=+pump.F + pump.M1/2 + 6 + row.lengthMm*.15;
    const L4=endLookup>=174?200:endLookup>=138?150:endLookup>=113?125:100;
    const L5=L3-2*L4;
    return {frame,gap,bore,cChannel,lengthMm:+pump.A + +pump.F + 6 + row.lengthMm,
      L3,L4,L5,W1,W2:W1-gap,heightMm:+pump.h1 + +pump.h2 + frame + 9,
      shaftHeightDifferenceMm:0,assumedShaftHeightMm:+pump.h1,holeCount:L5>1000?6:4,
      weightKg:row.weightKg>0&&pump.kg>0?Math.ceil((+pump.kg+row.weightKg)*1.3):null};
  }
  globalThis.KeySuiteEngineCatalogue = Object.freeze({models,find,compatible,recommend,description,baseplate});
})();

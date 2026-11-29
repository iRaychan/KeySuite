/* CHC G1 261129-V1.4, Motor Stool worksheet B3:N24.
 * Columns: kW, HP, B2 (mm), motor/stool (kg), additional stool (mm) by family.
 * null represents the workbook's unavailable marker.
 */
(function(root){
  'use strict';
  const families=[[1,2,3,4,5],[8,10,15,16,20],[12],[32],[45],[64],[90],[120,150],[200]];
  const ratings=[
    [0.37,0.5,205,0,0,0,null,null,null,null,null,null,null],
    [0.55,0.75,205,1,0,0,null,null,null,null,null,null,null],
    [0.75,1,205,5,0,0,null,null,null,null,null,null,null],
    [1.1,1.5,241,6,6,6,null,null,null,null,null,null,null],
    [1.5,2,293,9,14,14,null,0,null,null,null,null,null],
    [2.2,3,293,12,22,22,0,0,null,null,null,null,null],
    [3,4,293,22,22,22,10,30,0,null,null,null,null],
    [4,5.5,305,29,42,42,10,30,0,0,null,null,null],
    [5.5,7.5,390,48,67,67,30,55,0,0,0,null,null],
    [7.5,10,390,56,null,67,30,55,0,0,0,null,null],
    [11,15,505,94,null,87,107,210,105,110,110,0,null],
    [15,20,505,102,null,87,null,210,105,110,110,0,null],
    [18.5,25,560,122,null,87,null,210,105,110,110,0,0],
    [22,30,590,152,null,null,null,210,105,110,110,0,0],
    [30,40,660,215,null,null,null,210,105,110,110,0,0],
    [37,50,660,235,null,null,null,null,105,110,110,0,0],
    [45,60,700,280,null,null,null,null,105,110,110,0,0],
    [55,75,770,357,null,null,null,null,null,null,null,30,30],
    [75,100,845,485,null,null,null,null,null,null,null,30,30],
    [90,125,895,530,null,null,null,null,null,null,null,30,30],
    [110,150,1140,870,null,null,null,null,null,null,null,30,30]
  ];
  function options(series){
    const family=Number(/^CHC\s+(\d+)$/i.exec(String(series||'').trim())?.[1]);
    const col=families.findIndex(group=>group.includes(family));
    if(col<0)return [];
    return ratings.flatMap(([kw,hp,b2,weight,...stools])=>stools[col]===null?[]:
      [{kw,hp,b2,weight,stool:stools[col]}]);
  }
  function configuration(master,dimensions,requestedHp){
    const available=options(master.series);
    const original=available.find(row=>row.hp===Number(master.motor_hp)&&row.kw===Number(master.motor_kw));
    const selected=available.find(row=>row.hp===Number(requestedHp));
    const catalogue={hp:Number(master.motor_hp),kw:Number(master.motor_kw)};
    const ready=!!original&&['b1','b2','height','weight'].every(key=>Number.isFinite(dimensions?.[key]));
    if(!ready||!selected||selected.hp===original.hp)
      return {available:ready?available:[],motor:catalogue,dimensions:dimensions||{},customized:false,
        stool:original?.stool,reason:ready?'':'The workbook lacks a compatible catalogue motor or dimensional baseline for this model.'};
    const b1=dimensions.b1-original.stool+selected.stool;
    return {available,motor:selected,stool:selected.stool,customized:true,
      dimensions:{...dimensions,b1,b2:selected.b2,height:b1+selected.b2,
        weight:dimensions.weight-original.weight+selected.weight}};
  }
  root.KeySuiteCHCG1MotorStool={version:'261129-V1.4',options,configuration};
})(globalThis);

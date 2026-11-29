/* CR 261129-V1.1. Motor Stool B3:N24 and CR Dimension C3:V5. */
(function(root){
  'use strict';
  const families=[[1,2,3,4,5],[8,10,12,15,16,20],[32],[45],[64],[90],[95],[120,150,200,320],[125,155]];
  // kW, HP, B2 (mm), motor and stool weight (kg), additional stool (mm) by family.
  const ratings=[
    [0.37,0.5,205,0,0,0,null,null,null,null,null,null,null],
    [0.55,0.75,205,1,0,0,null,null,null,null,null,null,null],
    [0.75,1,205,5,0,0,null,null,null,null,null,null,null],
    [1.1,1.5,241,6,6,6,null,null,null,null,null,null,null],
    [1.5,2,293,9,14,14,0,null,null,null,null,null,null],
    [2.2,3,293,12,22,22,0,null,null,null,null,null,null],
    [3,4,293,22,22,22,30,0,null,null,null,null,null],
    [4,5.5,305,29,42,42,30,7,0,null,null,null,null],
    [5.5,7.5,390,48,67,67,55,89,0,0,0,null,null],
    [7.5,10,390,56,null,67,55,89,0,0,0,null,null],
    [11,15,505,94,null,87,95,131,42,70,45,0,0],
    [15,20,505,102,null,87,95,131,42,70,45,0,0],
    [18.5,25,560,122,null,87,95,131,42,70,45,0,0],
    [22,30,590,152,null,null,95,131,42,70,45,0,0],
    [30,40,660,215,null,null,95,131,42,70,45,0,0],
    [37,50,660,235,null,null,null,131,42,70,45,0,0],
    [45,60,700,280,null,null,null,131,42,70,90,0,0],
    [55,75,770,357,null,null,null,null,null,null,null,30,55],
    [75,100,845,485,null,null,null,null,null,null,null,30,null],
    [90,125,895,530,null,null,null,null,null,null,null,30,null],
    [110,150,1140,870,null,null,null,null,null,null,null,30,null],
  ];
  const stool=root.KeySuitePumpMotorStool.create({version:'261129-V1.1',prefix:'CR',families,ratings});
  // Length and width from the worksheet drawing references.
  const envelopes=[
    [[1,2,3,4,5],[250,235],[250,235]],
    [[8,10],[280,284],[280,280]],
    [[12,15,16,20],[300,284],[300,280]],
    [[32],[320,334],[320,296]],
    [[45],[365,366],[365,330]],
    [[64],[365,366],[365,330]],
    [[90],[380,384],[380,348]],
    [[95],[380,418],[380,418]],
    [[120,150],[380,500],[380,500]],
    [[125,155],[485,499],[485,499]],
    [[200],[490,610],[490,610]],
    [[320],[490,610],null]
  ];
  function catalogueDimensions(master,variant){
    const d=master.dimensions||{};
    const family=Number(String(master.series).split(' ').at(-1));
    const envelope=envelopes.find(([series])=>series.includes(family));
    const [pumpL,pumpW]=envelope?.[variant==='CR'?1:2]||[d.L,d.W];
    return {b1:d.B1,b2:d.B2,height:d.H,d1:d.D1,d2:d.D2,weight:master.weight_kg,pumpL,pumpW};
  }
  const motorPreferences=new Map();
  function motorPreference(model){
    if(root.parent&&root.parent!==root&&root.parent.KeySuiteCRProduct)return root.parent.KeySuiteCRProduct.motorPreference(model)||{};
    return motorPreferences.get(model)||{};
  }
  function rememberMotor(model,settings){
    if(root.parent&&root.parent!==root&&root.parent.KeySuiteCRProduct)root.parent.KeySuiteCRProduct.rememberMotorPreference(model,settings);
    else motorPreferences.set(model,settings);
  }
  function equipment(master,priceModel,{variant,pole,requestedHp,efficiency,phase,voltage,hz,requiredBhp}){
    const result=stool.configuration(master,catalogueDimensions(master,variant),requestedHp);
    const spec=root.KeySuitePumpMotorStool.specifications(root.KeySuiteMotorBaseplateDataV40205?.motor?.tables||{},
      {...result.motor,pole,efficiency,phase,voltage,hz});
    return {...result,masterModel:master.model,originalHp:master.motor_hp,originalKw:master.motor_kw,
      includedHp:priceModel.motor_hp,includedKw:priceModel.motor_kw,pole,spec,requiredBhp,
      undersized:root.ESCore.isMotorUndersized(result.motor.hp,requiredBhp)};
  }
  root.KeySuiteCRMotorStool={...stool,catalogueDimensions,equipment,motorPreference,rememberMotor};
})(globalThis);

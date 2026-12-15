'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
(async()=>{
  const dom=new JSDOM('<div id="loginView"></div><div id="loadingView"></div><div id="appView"></div><div id="loadingText"></div><div id="loginMessage"></div><form><input id="loginEmail" value="fixture@example.invalid"><input id="loginPassword" value="fixture-password"><button id="loginButton">Sign in</button></form>',{runScripts:'outside-only',url:'https://example.invalid/'});
  const {window}=dom;
  try{
    const alerts=[],checks=[];
    window.alert=value=>alerts.push(value);
    window.KeySuiteV391={defaultPricingBrand:()=> 'DEFAULT'};
    const allowed=new Set(['UNBRANDED/ES','UNBRANDED/MOTOR','KEYLARGO/COUPLING','KEYLARGO/BASEPLATE']);
    window.KeySuiteV40001CustomerBrandSettings={checkPriceAccess:async(brand,group)=>{
      checks.push(brand+'/'+group);return allowed.has(brand+'/'+group);
    }};
    window.KeySuitePricing={flattenAssemblyItems:items=>items};
    window.eval(read('manual-price-v50011.js'));
    const pump={productFamily:'ES',brandId:'UNBRANDED'};
    const motor={productFamily:'MOTOR',brandId:'DEFAULT',pricingSource:{product_family:'MOTOR',associated_pump_brand_id:'UNBRANDED'}};
    const parts=[pump,motor,{productFamily:'COUPLING'},{productFamily:'BASEPLATE'}];
    for(const item of [{pricingSource:{assembly_items:parts}},{pumpsetData:{bom:parts}}]){
      checks.length=0;
      assert.equal(await window.KeySuiteManualPrice.check(item,'fixture'),true);
      assert.deepEqual(checks,[...allowed]);
    }
    allowed.delete('UNBRANDED/MOTOR');
    assert.equal(await window.KeySuiteManualPrice.check(motor,'fixture'),false);
    assert.match(alerts.at(-1),/Pricing access denied/);
    allowed.add('DEFAULT/MOTOR');
    assert.equal(await window.KeySuiteManualPrice.check({productFamily:'MOTOR'},'fixture'),true);

    let requests=0,resolve,retry=0;
    const auth={signInWithPassword:()=>{
      requests++;
      return retry?Promise.resolve({data:{session:{user:{email:'fixture@example.invalid'}}}}):new Promise(done=>{resolve=done;});
    },signOut:async()=>{}};
    const never=new Promise(()=>{});
    const from=()=>({select(){return this;},eq(){return this;},limit:()=>never});
    window.qaClient={auth,from};
    window.eval(read('auth.js').replace('const MODULE_INIT_TIMEOUT_MS=12000;','const MODULE_INIT_TIMEOUT_MS=32;')
      .replace(/\n  init\(\);\n/, '\n  client=window.qaClient; window.qaSignIn=signIn;\n'));
    const event={preventDefault(){}};
    const pending=window.qaSignIn(event);
    await window.qaSignIn(event);
    assert.equal(requests,1);
    resolve({error:{message:'Invalid login credentials'}});
    await pending;
    assert.equal(window.document.querySelector('#loginButton').disabled,false);
    assert.match(window.document.querySelector('#loginMessage').textContent,/email or password/i);
    retry++;
    await window.qaSignIn(event);
    assert.equal(requests,2);
    assert.equal(window.document.querySelector('#loginButton').disabled,false);
    assert.match(window.document.querySelector('#loginMessage').textContent,/Approved-user verification timed out/);
    assert(window.document.querySelector('#loadingView').classList.contains('hidden'));
    console.log('PASS BOM association authorization, standalone and denied motor, duplicate Sign In prevention, timeout and retry');
  }finally{dom.window.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

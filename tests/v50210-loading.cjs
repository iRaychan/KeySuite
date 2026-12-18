'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

const baseline=process.env.KEYSUITE_BASELINE;
const candidate=path.resolve(__dirname,'..');
const origin='https://keysuite-loading.invalid';

async function attempt(browser,root){
  const context=await browser.newContext({serviceWorkers:'block'});
  try{
    const page=await context.newPage();
    const html=fs.readFileSync(path.join(root,'index.html'),'utf8')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
      .replace(/(<iframe\b[^>]*?\s)src="[^"]*"/g,'$1src="about:blank"');
    await context.route('**/*',route=>{
      if(route.request().url()===origin+'/')return route.fulfill({body:html,contentType:'text/html'});
      return route.abort();
    });
    await page.goto(origin+'/');
    await page.evaluate(()=>{
      const delay=async(data)=>{
        await new Promise(resolve=>setTimeout(resolve,80));
        return {data,error:null};
      };
      const user={email:'fixture@example.invalid',id:'fixture'};
      const session={user};
      const rows={
        ks_user_access:[{...user,company_id:'fixture',active:true,role:'owner'}],
        ks_companies:[{id:'fixture',company_name:'Fixture'}],
        ks_user_profiles:{quotation_prefix:'FIX'}
      };
      const query=table=>{
        const chain={};
        for(const method of ['select','eq','order','limit','maybeSingle'])chain[method]=()=>chain;
        chain.then=(resolve,reject)=>delay(rows[table]||[]).then(resolve,reject);
        return chain;
      };
      window.KEYSUITE_CONFIG={supabaseUrl:'https://fixture.supabase.co',supabaseAnonKey:'fixture-synthetic-key-for-test'};
      window.supabase={createClient:()=>({
        from:query,rpc:()=>delay([]),
        auth:{
          getSession:()=>delay({session:null}),
          onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
          signInWithPassword:()=>delay({session}),signOut:()=>delay(null)
        }
      })};
      const wait=()=>delay(null);
      window.KeySuiteAuthority={init:wait};
      window.KeySuiteStockCost={refresh:wait};
      window.KeySuiteKeyHQ={setPresence:wait};
      window.KeySuiteComponents={init:wait};
      window.KeySuiteTemplates={init:wait};
      window.KeySuiteQuotationReferences={init:wait};
      for(const name of ['Customer','Note','Quotation'])window['KeySuite'+name+'Store']={load:wait};
      window.refreshAll=()=>{};
    });
    await page.addScriptTag({content:fs.readFileSync(path.join(root,'auth.js'),'utf8')});
    await page.locator('#loginEmail').fill('fixture@example.invalid');
    await page.locator('#loginPassword').fill('fixture-password');
    const elapsed=await page.evaluate(()=>new Promise((resolve,reject)=>{
      const start=performance.now(),app=document.getElementById('appView');
      const timer=setTimeout(()=>reject(Error(document.getElementById('loginMessage').textContent||'Dashboard timed out')),6000);
      const observer=new MutationObserver(()=>{
        if(app.classList.contains('hidden'))return;
        observer.disconnect();clearTimeout(timer);
        resolve(Math.round(performance.now()-start));
      });
      observer.observe(app,{attributes:true,attributeFilter:['class']});
      document.getElementById('loginForm').requestSubmit();
    }));
    assert.equal(await page.evaluate(()=>KEYSUITE_PROFILE.email),'fixture@example.invalid');
    return elapsed;
  }finally{await context.close()}
}

(async()=>{
  assert.ok(baseline,'Set KEYSUITE_BASELINE to an extracted V5.02.09 baseline');
  const browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM||'/usr/bin/chromium'});
  try{
    const times={baseline:[],candidate:[]};
    for(let i=0;i<3;i++){
      times.baseline.push(await attempt(browser,baseline));
      times.candidate.push(await attempt(browser,candidate));
    }
    console.log('Login to Dashboard, milliseconds, 80 ms fixture latency per independent request',JSON.stringify(times));
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

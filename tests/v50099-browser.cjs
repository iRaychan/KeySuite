'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname,'..');
const baseline = process.env.KEYSUITE_BASELINE;
const output = process.env.KEYSUITE_TEST_OUTPUT;
const origin = 'https://keysuite-fixture.invalid';
const brandId = '10000000-0000-4000-8000-000000000011';

async function run(){
  const browser=await chromium.launch({executablePath:process.env.KEYSUITE_CHROMIUM});
  try {
    const context=await browser.newContext({viewport:{width:1450,height:1050},serviceWorkers:'block'});
    await context.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      const before=url.pathname.startsWith('/baseline/');
      const folder=before?baseline:root;
      const file=path.resolve(folder,'.'+url.pathname.replace(/^\/baseline\//,'/'));
      if(!file.startsWith(folder+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
      if(file.endsWith('index.html'))return route.fulfill({body:fs.readFileSync(file,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,''),contentType:'text/html'});
      return route.fulfill({path:file});
    });
    const script=async (page,path)=>{
      await page.addScriptTag({url:new URL(path,page.url()).href});
    };
    const signup = async (page,role)=>{
      await page.evaluate(role=>{
        window.KEYSUITE_ACCESS={role,company_id:'test',email:role+'@fixture.invalid'};
        window.dispatchEvent(new Event('KEYSUITE_AUTH_CONTEXT_READY'));
      },role);
    };
    for(const role of ['owner','user']){
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(origin+'/index.html');
      await page.evaluate(()=>{
        document.getElementById('appView').classList.remove('hidden');
        document.getElementById('loginView').classList.add('hidden');
        window.KeyHQAvatarProfiles=class {};
        window.directoryMode='ready';
        const users=[{user_id:'10000000-0000-4000-8000-000000000001',email:'owner@fixture.invalid'},
          {user_id:'10000000-0000-4000-8000-000000000002',email:'user@fixture.invalid'}];
        const query=()=>new Proxy({}, {get:(_,key)=>key==='then'?(ok=>ok({data:[],count:0})):()=>query()});
        const channel={on(){return this},subscribe(callback){setTimeout(()=>callback('SUBSCRIBED'),0);return this}};
        const client={
          auth:{getUser:async()=>({data:{user:{id:users.find(user=>user.email===window.KEYSUITE_ACCESS?.email)?.user_id}}}),
            onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},
          channel:()=>channel,removeChannel(){},from:()=>query(),
          async rpc(name){
            if(name==='keysuite_keyhq_avatar_directory_v42925'){
              await new Promise(resolve=>setTimeout(resolve,100));
              if(window.directoryMode==='error')return {error:{message:'Fixture RPC failure'}};
              return {data:window.directoryMode==='empty'?users.filter(user=>user.email===window.KEYSUITE_ACCESS.email):users};
            }
            if(name==='keysuite_list_keyhq_people_v42923')return {data:users.map(user=>({email:user.email,
              display_name:user.email.startsWith('owner')?'Fixture Owner':'Fixture Salesperson'}))};
            return {data:[]};
          }
        };
        window.KeySuiteAuth={getClient:()=>client};
      });
      await script(page,'keyhq-social.js');
      await script(page,'keyhq-launcher.js');
      await page.addScriptTag({type:'module',url:origin+'/keyhq-messenger.js'});
      await page.waitForFunction(()=>window.KeySuiteMessenger);
      await page.evaluate(()=>{window.KeySuiteMessenger.open()});
      const phone=page.locator('#phoneChat');
      await phone.getByText('Employee directory could not be loaded.',{exact:false}).waitFor();
      await signup(page,role);
      await phone.getByText('Loading employees…',{exact:true}).waitFor();
      const colleague=role==='owner'?'Fixture Salesperson':'Fixture Owner';
      await phone.getByText(colleague,{exact:true}).waitFor();
      await phone.getByRole('searchbox').fill('no such colleague');
      await phone.getByText('No employees match your search.').waitFor();
      await phone.getByRole('searchbox').fill(colleague.toLowerCase());
      await phone.getByText(colleague,{exact:true}).click();
      await phone.getByRole('textbox',{name:'Private message'}).waitFor();
      await phone.getByRole('button',{name:'‹ People'}).click();
      await phone.getByRole('button',{name:'+ New group'}).click();
      await phone.getByText(colleague,{exact:true}).waitFor();
      await phone.getByRole('button',{name:'‹ People'}).click();
      await page.evaluate(()=>{window.directoryMode='error';window.KeySuiteMessenger.refresh()});
      await phone.getByText('Employee directory could not be loaded.',{exact:false}).waitFor();
      await page.evaluate(()=>{window.directoryMode='empty';window.KeySuiteMessenger.refresh()});
      await phone.getByText('No eligible colleagues are available.').waitFor();
      assert.deepEqual(errors,[]);
      await page.close();
      console.log('PASS '+role+' browser directory, pre-authentication recovery, loading, retry, empty result, search, direct conversation and group chooser.');
    }

    for(const before of [true,false]){
      const page=await context.newPage();
      await page.goto(origin+(before?'/baseline':'')+'/index.html');
      await page.evaluate(({brandId,before})=>{
        document.getElementById('appView').classList.remove('hidden');
        document.getElementById('loginView').classList.add('hidden');
        document.querySelectorAll('section.page').forEach(section=>section.classList.toggle('active',section.id==='staffManagement'));
        window.KEYSUITE_ACCESS={role:'owner',company_id:'test'};
        window.KEYSUITE_SECURE_DATA={categories:[{productRules:{B:{},BCP:{}}}]};
        window.KeySuitePermissions={level:()=> 'full'};
        window.KeySuiteV394410={state:{brands:[{id:brandId,brand_name:'B.G.Reich',brand_type:'master'}],mappings:[]}};
        window.compareBrandPriority=()=>0;
        const employee={id:'fixture',revision:1,staff_name:'Fixture Staff',user_id:'staff',category_id:'retail',
          commission:.03,set_discount:.038,final_discount:.038,brand_margins:{[brandId]:.168},fuel_charge_rm:null,price_keys:null};
        window.savedProfile=null;
        window.KeySuiteAuth={getClient:()=>({rpc:async(_name,args)=>{
          if(args.p_action==='edit'){
            window.savedProfile=args.p_profile;
            Object.assign(employee,args.p_profile,{revision:employee.revision+1});
          }
          return {data:{profiles:[employee],users:[{id:'staff',email:'staff@fixture.invalid'},{id:'new',email:'new@fixture.invalid'}],
            brands:[{id:brandId,name:'B.G.Reich',active:true}],categories:[{id:'retail',name:'Retail',active:true}],
            price_preferences_available:!before}};
        }})};
      },{brandId,before});
      await script(page,'release-version.js');
      if(!before)await script(page,'v40001-customer-brand-settings.js');
      await script(page,'staff-v50095.js');
      await page.evaluate(()=>window.dispatchEvent(new CustomEvent('KEYSUITE_PAGE_CHANGED',{detail:{page:'staffManagement'}})));
      await page.locator('[data-staff-edit]').click();
      const editor=page.locator('#staffProfileEditor');
      await editor.getByText('Brand Margins',{exact:true}).waitFor();
      const positions=await editor.locator('.staff-grid input,.staff-grid select').evaluateAll(fields=>
        fields.map(field=>({x:Math.round(field.getBoundingClientRect().x),y:Math.round(field.getBoundingClientRect().y)})));
      if(before){
        assert.ok(new Set(positions.map(p=>p.x)).size>1);
        if(output)await page.screenshot({path:path.join(output,'staff-before.png'),fullPage:true});
      }else{
        assert.equal(new Set(positions.map(p=>p.x)).size,1);
        assert.equal(new Set(positions.map(p=>p.y)).size,positions.length);
        assert.equal(await editor.locator('[name=commission]').evaluate(el=>getComputedStyle(el).textAlign),'right');
        await editor.getByLabel('Configure preferences').check();
        const b=editor.locator(`[data-v41506-price-key="${brandId}|B"]`);
        const bcp=editor.locator(`[data-v41506-price-key="${brandId}|BCP"]`);
        const master=editor.locator(`[data-v41710-price-brand-toggle="${brandId}"]`);
        await master.check();
        assert.equal(await bcp.isChecked(),true);
        await master.uncheck();
        assert.equal(await b.isChecked(),false);
        await b.check();
        await bcp.check();
        assert.equal(await master.evaluate(input=>input.indeterminate),true);
        if(output){
          await page.screenshot({path:path.join(output,'staff-after-and-preferences.png'),fullPage:true});
          await editor.locator(`[data-v41506-price-brand="${brandId}"]`).screenshot({path:path.join(output,'staff-brand-series-preferences.png')});
        }
        await editor.getByRole('button',{name:'Save Staff'}).click();
        await page.waitForFunction(()=>window.savedProfile);
        assert.deepEqual(await page.evaluate(()=>window.savedProfile.price_keys),[brandId+'|B',brandId+'|BCP']);
        await page.locator('[data-staff-edit]').click();
        assert.equal(await bcp.isChecked(),true);
        await editor.getByRole('button',{name:'Cancel'}).click();
        await page.locator('#staffAdd').click();
        await editor.getByText('Add Staff',{exact:true}).waitFor();
        assert.equal(await editor.getByLabel('Configure preferences').isChecked(),false);
      }
      await page.close();
    }
    console.log('PASS Staff layout baseline and single-row alignment, numerical alignment, Add and Edit controls, All Series/indeterminate behavior and reopened B/BCP selections (fixture RPC).');
  }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});

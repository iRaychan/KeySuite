'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const source=fs.readFileSync(path.resolve(__dirname,'../keystock-v100.js'),'utf8');
const implementation=source.slice(source.indexOf('  const requestDrafts=new WeakMap();'),source.indexOf('  function formData(form)'));

function fixture(reply,status='committed'){
 const controls=[{disabled:false},{disabled:false}], refresh={disabled:false}, calls=[], notices=[];
 const form={
  isConnected:true,
  querySelectorAll:()=>controls.filter(control=>!control.disabled),
  querySelector:()=>form.button,
  append:button=>form.button=button
 };
 const verify=[];
 const scope={
  authContext:1,busy:false,uid:()=>`fixture-${calls.length+1}`,
  $:()=>refresh,
  document:{createElement:()=>({dataset:{},remove:()=>{form.button=null;}})},
  message:(...args)=>notices.push(args),
  load:async()=>true, render:()=>{form.isConnected=false;},
  rpc:async(action,request)=>{calls.push([action,request]);return reply(request,calls.length);},
  window:{KeySuiteAuth:{getClient:()=>({rpc:async(name,args)=>{verify.push([name,args]);return {data:status}}})}},
  console:{warn:()=>{}}
 };
 const api=vm.runInNewContext(implementation+';({submitLedger,requestDrafts})',scope);
 return {api,form,calls,verify,controls,notices};
}

const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function main(){
 const draft={family:'CHC_G1',rows:[{item_key:'CHC_G1:test',quantity:'2',unit_cost_myr:'123.45'}]};
 const timeout={code:'57014',message:'canceling statement due to statement timeout'};
 let committed=0;
 const observed=fixture(()=>{throw timeout});
 observed.api.submitLedger(observed.form,'receive',draft,()=>++committed);
 observed.api.submitLedger(observed.form,'receive',draft,()=>++committed);
 await tick();
 assert.equal(observed.calls.length,1);
 assert.ok(observed.controls.every(field=>field.disabled));
 assert.equal(observed.notices.at(-1)[0],'Stock saving timed out. Your entries have been retained. Please verify the transaction status before retrying.');
 await observed.form.button.onclick();
 assert.equal(committed,1);
 assert.equal(observed.calls.length,1);
 assert.equal(observed.verify[0][1].p_request_id,observed.calls[0][1].request_id);
 assert.equal(observed.notices.at(-1)[0],'Stock records saved successfully.');
 const replay=fixture((request,count)=>{
  if(count===1)throw timeout;
  return {saved:true,request_id:request.request_id};
 },'absent');
 replay.api.submitLedger(replay.form,'receive',draft,()=>++committed);
 await tick();
 await replay.form.button.onclick();
 assert.equal(committed,2);
 assert.equal(replay.calls.length,2);
 assert.equal(JSON.stringify(replay.calls[0]),JSON.stringify(replay.calls[1]));
 const rejected=fixture(()=>{throw {code:'23514',message:'details that should not be displayed'}});
 rejected.api.submitLedger(rejected.form,'receive',draft,()=>++committed);
 await tick();
 assert.equal(committed,2);
 assert.ok(rejected.form.isConnected);
 assert.ok(rejected.controls.every(field=>!field.disabled));
 assert.equal(rejected.api.requestDrafts.get(rejected.form).payload,draft);
 assert.doesNotMatch(rejected.notices.at(-1)[0],/details that should/);
 console.log('PASS receipt double-click protection, confirmed timeout recovery, exact replay, failed-input retention and safe notices');
}
main().catch(error=>{console.error(error);process.exitCode=1});

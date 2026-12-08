'use strict';
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const section=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end));
const id='r1',reference='QA-2612-9001-R1';
let rows,cache,replies,calls,alerts;
const context={
 quotationSyncMode:'supabase',currentCompanyId:()=> 'fixture',
 quotationHistoryApi:()=>({identity:()=> 'fixture|owner'}),
 filteredQuotes:()=>rows,canDeleteQuotationHistory:()=>true,confirm:()=>true,
 canonicalQuotationNumber:no=>String(no||'').toUpperCase(),
 alert:message=>alerts.push(message),refreshQuotes:()=>{},
 purgeDeletedQuoteCaches:id=>{rows=rows.filter(row=>row.id!==id);cache.push(id)},
 quotationClient:()=>({rpc:async(name,args)=>{calls.push({name,args});return await replies.shift()()}})
};
vm.createContext(context);
vm.runInContext(section('const historyDeletes=','function cachedQuotationRows()')+'\n'+section('async function deleteQuote(id,button)','function newQuote('),context);
const reset=()=>{
 rows=[{id,no:reference},{id:'r2',no:'QA-2612-9001-R2'}];
 cache=[];calls=[];alerts=[];replies=[];
 return {disabled:false,textContent:'Delete'};
};
(async()=>{
 let button=reset(),resolve;
 replies.push(()=>new Promise(done=>{resolve=done}));
 const first=context.deleteQuote(id,button);
 await context.deleteQuote(id,button);
 assert.equal(button.disabled,true);assert.match(button.textContent,/Deleting/);assert.equal(calls.length,1);
 resolve({data:2});await first;
 assert.deepEqual(rows.map(row=>row.id),['r2']);assert.deepEqual(cache,[id]);
 button=reset();replies.push(()=>({error:{code:'57014',message:'canceling statement due to statement timeout'}}));
 await context.deleteQuote(id,button);
 assert.equal(rows.length,2);assert.match(alerts[0],/statement timeout/);assert.equal(calls.length,1);
 button=reset();
 replies.push(()=>{throw Error('Failed to fetch')},()=>({error:{message:'Still offline'}}));
 await context.deleteQuote(id,button);
 assert.equal(rows.length,2);assert.match(alerts[0],/unconfirmed/);
 replies.push(()=>({data:false}));await context.deleteQuote(id,button);
 assert.equal(rows.length,1);
 assert.deepEqual(calls.map(call=>call.name),['keysuite_delete_quotation_v50113','keysuite_history_has_quote_v50113','keysuite_history_has_quote_v50113']);
 console.log('PASS repeat-click suppression, index-targeted deletion, timeout, pending network reconciliation and stale-row removal');
})().catch(error=>{console.error(error);process.exitCode=1});

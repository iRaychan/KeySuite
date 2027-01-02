(() => {
 'use strict';
 const snapshots=new WeakMap();
 let request=0,pending;
 const canView=()=>['view_costing_breakdown','view_stock','view_stock_cost']
   .every(key=>['view','full'].includes(window.KeySuitePermissions?.level?.(key)));
 function refresh(){
   const data=window.KEYSUITE_SECURE_DATA,client=window.KeySuiteAuth?.getClient?.();
   if(!data||!client||!canView())return;
   if(pending?.data===data)return pending.result;
   const generation=++request;
   const result=(async()=>{
     try {
       const response=await client.rpc('keysuite_quotation_costs_v50088');
       if(generation!==request||data!==window.KEYSUITE_SECURE_DATA||!canView())return;
       if(response.error||!Array.isArray(response.data)){snapshots.delete(data);return;}
       snapshots.set(data,{rows:response.data,at:Date.now()});
     }catch{if(generation===request)snapshots.delete(data);}
   })().finally(()=>{if(generation===request)pending=null;});
   pending={data,result};
   return result;
 }
 function inspect(family,variant,options={}){
   if(!canView())return {status:'restricted'};
   const snapshot=snapshots.get(window.KEYSUITE_SECURE_DATA);
   if(!snapshot||Date.now()-snapshot.at>30000)return {status:'unknown'};
   const code=family==='CHC'?'CHC_G2':family;
   const requested=options.stockProductId;
   const itemKey=requested&&(String(requested).startsWith(code+':')?String(requested):code+':'+requested);
   const configId=options.stockConfigurationId;
   const exactVariant=options.stockVariant||variant;
   if(!exactVariant&&!configId)return {status:'unknown'};
   const models=snapshot.rows.filter(r=>itemKey?r.item_key===itemKey:
     r.item_key.startsWith(code+':')&&(options.stockModel?r.model===options.stockModel:r.id===configId));
   if(!models.length)return {status:'no-stock'};
   if(new Set(models.map(row=>row.item_key)).size!==1)return {status:'mismatch'};
   const mapped=models.filter(r=>(!exactVariant||r.variant===exactVariant)&&
     (configId?r.id===configId:r.variant_only===true));
   if(!mapped.length)return {status:'mismatch'};
   const matches=mapped.filter(r=>Number(r.available)>0);
   if(!matches.length)return {status:'no-stock'};
   const priced=matches.filter(row=>Number.isFinite(Number(row.cost))&&Number(row.cost)>0);
   const available=matches.reduce((sum,row)=>sum+Number(row.available),0);
   if(!priced.length)return {status:'no-cost',available};
   return {status:'priced',row:{...matches[0],cost:Math.max(...priced.map(row=>Number(row.cost))),available}};
 }
 function lookup(family,variant,options){return inspect(family,variant,options).row??null;}
 // Browser backups retain selling documents without protected cost evidence.
 function withoutStockEvidence(value){
   const stockFields=new Set(['stock_check','stock_cost','stockCost','stock_source','unit_cost_myr','unitCostMyr']);
   const savedIdentity=new Set(['product_family','product_id','model','technical_model','variant','material',
     'stock_variant','pump_material','motor_phase','generation_code','v391_brand_id','pricing_brand_id',
     'v41413_product_group_code','v41413_price_group_code','associated_pump_brand_id','configuration',
     'customer_id','category_id','pricing_mode','fixed_price','manual_override','calculated_price',
     'quotation_manual_unit_price','bsi_audit_ref','bhi_audit_ref','assembly_quote','assembly_items',
     'seal_faces','seal_elastomer','source_kind','carried_final_price']);
   const isProtectedPump=v=>['BHI','BSI','BDX','BGH','BGCH','BSW-G','BWO','DIVERTRON','SLJ','SLK','DRAINAGE','BKP-A','BPF','BSS','JET','BWD','BMB','BPT','POOL','PM','CHCA','MOVITEK'].includes(v.product_family);
   const pathHoldsEvidence=v=>v&&typeof v==='object'&&(v.source_currency==='STOCK'||v.sourceCurrency==='STOCK'||
     v.currency==='STOCK'||v.stock_check?.observed>0||isProtectedPump(v)||
     Object.values(v).some(pathHoldsEvidence));
   const clean=v=>{
     if(Array.isArray(v))return v.filter(entry=>entry?.currency!=='STOCK').map(clean);
     if(!v||typeof v!=='object')return v;
     const selected=v.source_currency==='STOCK'||v.sourceCurrency==='STOCK'||isProtectedPump(v);
     if(selected)return Object.fromEntries(Object.entries(v).filter(([k])=>savedIdentity.has(k)).map(([k,x])=>[k,clean(x)]));
     const protectedEvidence=pathHoldsEvidence(v);
     return Object.fromEntries(Object.entries(v).filter(([k])=>!stockFields.has(k)&&
       !(protectedEvidence&&['costingAudit','costing_audit','auditCalc','fuel_comparison','calculated_leaves'].includes(k))).map(([k,x])=>[k,clean(x)]));
   };
   return clean(value);
 }
 function notice(message){
   let node=document.getElementById('stockCostNotice');
   if(!node&&message){node=document.createElement('div');node.id='stockCostNotice';node.setAttribute('role','status');
     node.style.cssText='width:max-content;max-width:100%;margin:0 0 12px;background:#fff5dd;color:#463600;padding:8px 14px;border:1px solid #d8b964;border-radius:6px';
   }
   if(node&&message){
     const host=document.querySelector('main .page.active')||document.body;
     if(node.parentElement!==host)host.prepend(node);
   }
   if(node){node.hidden=!message;node.textContent=message;}
   clearTimeout(notice.timeout);
   if(message)notice.timeout=setTimeout(()=>notice(''),4500);
 }
 async function verifyNewQuotation(items){
   const checks=[];
   function collect(source,qty){
     if(source?.manual_override===true)return;
     if(source?.stock_check)checks.push([source.stock_check,qty]);
     const motor=source?.motor_replacement;
     if(motor?.includedMotorPricingSource?.stock_check)checks.push([motor.includedMotorPricingSource.stock_check,0]);
     if(motor?.replacementMotorPricingSource?.stock_check)checks.push([motor.replacementMotorPricingSource.stock_check,qty]);
     for(const child of source?.assembly_items||[])collect(child.pricingSource,qty*Number(child.qty||1));
   }
   for(const item of items)collect(item.pricingSource,item.qty);
   if(!checks.length)return true;
   await refresh();
   for(const [check,qty] of checks){
     const row=lookup(check.family,check.variant,check,check.brandId);
     if((row?.cost??null)!==check.observed){
       notice('Stock costing changed. Recalculate this quotation before saving.');
       return false;
     }
     if(row&&qty>row.available)notice('Insufficient stock. Available quantity: '+row.available);
   }
   return true;
 }
 window.KeySuiteStockCost={refresh,inspect,lookup,notice,verifyNewQuotation,withoutStockEvidence};
 window.addEventListener('KEYSUITE_AUTH_CONTEXT_CLEARED',()=>{request++;pending=null;});
 window.addEventListener('keysuite-permissions-changed',()=>{
   request++;pending=null;
   if(window.KEYSUITE_SECURE_DATA)snapshots.delete(window.KEYSUITE_SECURE_DATA);
   refresh();
 });
 window.addEventListener('focus',refresh);
 window.addEventListener('KEYSUITE_STOCK_REFRESHED',refresh);
 window.addEventListener('KEYSUITE_PAGE_CHANGED',()=>{notice('');refresh()});
 window.setInterval(()=>{if(!document.hidden)refresh()},20000);
})();

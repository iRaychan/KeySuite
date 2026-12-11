'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{randomUUID}=require('node:crypto');
const root=path.resolve(__dirname,'..'),output=path.resolve(root,'../releases-v50119');
const codes=['CI / SS / SS / MS','CI / SS / SS / GP','CI / CI / SS / MS','CI / CI / SS / GP','CI / BZ / SS / MS','CI / BZ / SS / GP','SS304','SS316','Duplex 2205','Duplex 2507'];
function data(){
 const s=structuredClone(require('./fixtures/v50115-browser-state.json'));const uid=randomUUID;
 s.stock_workflows_version='v50118';s.spare_stock_version='v50117';s.spare_batches=[];s.spare_movements=[];
 const group=s.groups.find(g=>g.kind==='linked'&&g.series_key==='ES');group.label='Casing Material';group.sort_order=0;
 const second={id:uid(),kind:'linked',label:'Shaft Material',series_key:'ES',sort_order:1,revision:1,retired:false};s.groups.push(second);
 const shaft={id:uid(),group_id:second.id,label:'SS420',retired:false,revision:1,sort_order:0};s.options.push(shaft);
 s.series_mappings=s.series_mappings.filter(m=>m.series_key!=='ES');const mats=codes.map((v,i)=>({id:uid(),group_id:group.id,label:i<6?'Casing '+(i+1):v,revision:1,retired:false,sort_order:i}));s.options.push(...mats);
 codes.forEach((variant,i)=>s.series_mappings.push({id:uid(),series_key:'ES',variant,selections:{[second.id]:shaft.id,[group.id]:mats[i].id},retired:false,revision:1}));
 s.catalog.filter(m=>m.family==='ES').forEach(m=>{m.choices=[...codes].reverse().map(code=>({code,label:code}))});
 const normal=s.groups.find(g=>g.kind==='normal'&&g.series_key==='ES'),sq=s.options.find(o=>o.group_id===normal.id&&o.label.includes('Square')),rd=s.options.find(o=>o.group_id===normal.id&&o.label.includes('Round'));sq.prefix='SQ';rd.prefix='RD';
 const isoModel=s.catalog.find(i=>i.family==='ISO'&&i.model==='350-300-500')||s.catalog.find(i=>i.family==='ISO');
 const isoGroups=['Fixture Body','Fixture Shaft','Fixture Mount'].map((label,i)=>({id:uid(),kind:i===2?'normal':'linked',label,series_key:'ISO',sort_order:i,revision:1,retired:false}));
 s.groups.push(...isoGroups);const isoOpts=isoGroups.map((g,i)=>({id:uid(),group_id:g.id,label:['Fixture Iron','Fixture Steel','Fixture Mount A'][i],prefix:i===2?'FM':undefined,sort_order:0,revision:1,retired:false}));s.options.push(...isoOpts);
 const isoVariant=isoModel.choices[0].code;s.series_mappings.push({id:uid(),series_key:'ISO',variant:isoVariant,selections:{[isoGroups[1].id]:isoOpts[1].id,[isoGroups[0].id]:isoOpts[0].id},retired:false,revision:1});
 const model=s.catalog.find(i=>i.family==='ES'&&i.model==='ES 32-13'),model2=s.catalog.find(i=>i.family==='ES'&&i.key!==model.key),loc={id:uid(),label:'Hall Back',retired:false},loc2={id:uid(),label:'Floating',retired:false},supplier={id:uid(),label:'QA Supplier',retired:false};s.locations.push(loc,loc2);s.suppliers.push(supplier);
 const config={id:uid(),item_key:model.key,variant:codes[0],selections:{[group.id]:mats[0].id,[second.id]:shaft.id,[normal.id]:[sq.id]}};s.configurations.push(config);
 const lot={id:uid(),batch_no:'261209-001',received_on:'2026-12-09',fifo_at:'2026-12-09T08:00:00Z',supplier_id:supplier.id,supplier:supplier.label,unit_cost_myr:100,serialised:false};s.ledger.lots.push(lot);
 const pos={id:uid(),lot_id:lot.id,configuration_id:config.id,quantity:16,reserved:1,incomplete:2,serials:[],serialised:false,location_id:loc.id,edit_revision:1};s.ledger.positions.push(pos);
 const part=s.parts.find(p=>p.label==='Pump Casing');part.group_ids=[group.id];part.suboptions=[{label:'CI Casing',group_id:group.id,option_id:mats[0].id}];
 const missingIds=[];for(let i=0;i<2;i++){const unit={id:uid(),position_id:pos.id,configuration_id:config.id,location_id:loc.id,lot_id:lot.id},event={id:uid(),kind:'cannibalise',effective_on:'2026-12-09',recorded_at:'2026-12-09T08:01:00Z',model:model.model,item_key:model.key,serials:[],quantity:1,operator_name:'Fixture Operator',reason:'Fixture removal',remark:'',reference:''};s.incomplete_units.push(unit);s.ledger.events.push(event);const m={id:uid(),part_id:part.id,part_label:part.label,unit_id:unit.id,quantity:1,outstanding_quantity:1,purpose:'customer',spare_available:0,specifications:{},effective_specifications:{[group.id]:mats[0].id},specification_labels:{},removed_event:event.id,restored_event:null};s.missing_components.push(m);missingIds.push(m.id);}
 const another={...config,id:uid(),item_key:model2.key};s.configurations.push(another);
 const anotherLot={...lot,id:uid(),batch_no:'261209-002'};s.ledger.lots.push(anotherLot);
 const anotherPos={...pos,id:uid(),lot_id:anotherLot.id,configuration_id:another.id,quantity:5,reserved:0,incomplete:0};s.ledger.positions.push(anotherPos);
 const longModel=s.catalog.find(i=>i.model==='ISO 350-300-500')||{model:'ISO 350-300-500',key:model.key};
 for(const [effective_on,serials] of [['2026-01-05',['QA-DATE-SN']],['2026-11-30',['QA-DATE-SN']],['2026-12-11',['QA-DATE-SN']]]){
  s.ledger.events.push({id:uid(),kind:'receive',effective_on,recorded_at:effective_on+'T17:05:00Z',model:longModel.model,item_key:longModel.key,configuration_snapshot:'Fixture',serials,quantity:1,customer:'Historic QA',invoice_no:'00001',operator_name:'Fixture Operator',reason:'QA History',reference:'Original Ref',source_location:'',destination_location:'Hall Back',remark:''});
 }
 s.ledger.lots.forEach((l,i)=>l.batch_no=l.batch_no||'261208-'+String(i+1).padStart(3,'0'));
 return {s,codes,model,model2,loc,loc2,supplier,config,lot,pos,part,group,second,sq,rd,normal,mats,missingIds,anotherPos,isoModel,isoGroups,isoOpts,isoVariant};
}
const fixture=()=>fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/(<iframe[^>]*?\s)src="[^"]*"/g,'$1src="about:blank"').replace('</body>',`<script>window.fixture=${JSON.stringify(data())};window.qaCalls=[];window.qaErrors=[];window.addEventListener('error',e=>qaErrors.push(e.message));window.KEYSUITE_ACCESS={company_id:'fixture',role:'owner'};window.KeySuitePermissions={level:()=> 'full',can:()=>true};window.KeySuiteAuth={getSession:()=>({user:{id:'fixture-owner'}}),getClient:()=>({rpc:async(_,{p_action,p_payload})=>{if(p_action==='state')return {data:fixture.s,error:null};qaCalls.push({p_action,p_payload});return {data:{saved:true},error:null}},from:()=>({select(){return this},eq(){return this},ilike(){return this},order(){return this},limit(){return Promise.resolve({data:[{id:'fixture-customer',company_name:'QA Customer',customer_entity_key:'fixture-customer'},{id:'fixture-customer',company_name:'QA Customer',customer_entity_key:'fixture-customer'},{id:'second-account',company_name:'QA Customer',customer_entity_key:'fixture-customer',assigned_user_email:'second@example.invalid'},{id:'distinct-company',company_name:'QA Customer',customer_entity_key:'distinct-company',business_registration_no:'QA-DISTINCT'}]})}})})};window.KeySuiteCustomerSelection={mountAccountPicker:(el,rows)=>el.replaceChildren(new Option('Choose',''),...rows.map(o=>new Option(o.company_name,o.id)))};</script><script src="customer-selection.js"></script><script src="es-configuration-order.js"></script><script src="keystock-v100.js"></script><script src="product.js"></script><script src="tests/v50119-browser-check.js"></script></body>`);
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 if(req.url==='/qa-report'&&req.method==='POST'){let body='';req.on('data',d=>body+=d);req.on('end',()=>{try{const r=JSON.parse(body);fs.appendFileSync(path.join(output,'NATIVE_BROWSER_TEST_LOG.jsonl'),JSON.stringify(r)+'\n');console.log(r.ua,r.viewport,r.results.filter(x=>!x.pass));res.end('ok')}catch(e){res.writeHead(400);res.end(String(e));}});return;}
 const url=new URL(req.url,'http://127.0.0.1'),file=path.resolve(root,'.'+url.pathname);
 const headers={'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; connect-src 'self'; frame-src 'self' about:; object-src 'none'"};
 if(url.pathname==='/qa.html'){res.writeHead(200,{...headers,'Content-Type':'text/html'});res.end(fixture());return;}
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.writeHead(200,{...headers,'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));
});server.listen(8767,'127.0.0.1',()=>console.log('Phase 004 isolated browser fixture http://127.0.0.1:8767/qa.html'));

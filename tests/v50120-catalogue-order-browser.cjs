'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{randomUUID}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const fixture=require('./fixtures/v50115-browser-state.json');
const variants=['CI / BR / SS / MS','CI / SS / SS / MS','CI / CI / SS / MS'];
const iso={key:'ISO:iso-100-65-315',model:'100-65-315',family:'ISO',brand:'B.G.Reich',choices:variants.map(code=>({code,label:code}))};
const bgj={key:'BGJ:fixture',model:'BGJ Fixture Pump',family:'BGJ',brand:'B.G.Reich',choices:[{code:'CI / DI / SS / MS',label:'Ductile Iron'},{code:variants[1],label:'Stainless Steel'}]};
fixture.catalog=fixture.catalog.filter(m=>m.key!==iso.key).concat(iso,bgj);
fixture.groups=fixture.groups.filter(g=>g.series_key!=='ISO');
const stockedISO=[variants[0],variants[2]].map((variant,i)=>{
  const configuration={id:randomUUID(),item_key:iso.key,variant,selections:{}};
  const lot={...fixture.ledger.lots[0],id:randomUUID(),batch_no:'261209-00'+(i+1),serialised:false};
  fixture.configurations.push(configuration);
  fixture.ledger.lots.push(lot);
  fixture.ledger.positions.push({...fixture.ledger.positions[0],id:randomUUID(),lot_id:lot.id,
    configuration_id:configuration.id,quantity:5+i,reserved:1,incomplete:0,serials:[],serialised:false});
  return configuration;
});
const es=fixture.catalog.find(m=>m.family==='ES');
const esCodes=es.choices.slice(0,2).map(c=>c.code);
const orders={ISO:{codes:[variants[2],variants[0],variants[1]],revision:1},ES:{codes:[...esCodes].reverse(),revision:1},
  '@series':{codes:['BGJ','ISO','ES'],revision:1}};
const data={stock:fixture,orders,variants,iso,bgj,es,esCodes,stockedISO};
const content=fs.readFileSync(path.join(root,'index.html'),'utf8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
  .replace(/(<iframe[^>]*?\s)src="[^"]*"/g,'$1src="about:blank"')
  .replace('</body>',`<script>
    window.fixture=${JSON.stringify(data)};
    window.calls=[];window.errors=[];window.addEventListener('error',event=>errors.push(event.message));
    window.KEYSUITE_ACCESS={company_id:'fixture',role:'owner'};
    window.KeySuitePermissions={level:()=> 'full',can:()=>true};
    window.KeySuiteAuth={getSession:()=>({user:{id:'fixture-owner'}}),getClient:()=>({
      rpc:async(name,args)=>{
        if(name==='keysuite_stock_v100') return {data:fixture.stock};
        const {p_scope,p_codes,p_revision}=args;
        if(p_scope){calls.push(args);fixture.orders[p_scope]={codes:p_codes,revision:p_revision+1};}
        return {data:{orders:structuredClone(fixture.orders),receivable:[...new Set(fixture.stock.catalog.map(m=>m.family))]}};
      }
    })};
  </script>
  <script src="catalogue-order-v50120.js"></script>
  <script src="iso-products-v50011.js"></script>
  <script src="iso-v50011.js"></script>
  <script src="product-family-registry-v50047.js"></script>
  <script src="es-configuration-order.js"></script>
  <script src="configuration-price-grid.js"></script>
  <script src="pricelist.js"></script>
  <script src="keystock-v100.js"></script>
  <script src="catalogue-order-views-v50120.js"></script>
  <script src="tests/v50120-catalogue-order-browser.js"></script></body>`);
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
http.createServer((req,res)=>{
  const headers={'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self' data: blob: 'unsafe-inline'; connect-src 'self'; frame-src 'self' about:"};
  const url=new URL(req.url,'http://127.0.0.1');
  if(url.pathname==='/qa-report'&&req.method==='POST'){
    let body='';req.on('data',data=>body+=data);req.on('end',()=>{console.log(body);res.end('ok');});return;
  }
  if(url.pathname==='/qa.html'){res.writeHead(200,{...headers,'Content-Type':'text/html'});res.end(content);return;}
  const file=path.resolve(root,'.'+url.pathname);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{...headers,'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
  res.end(fs.readFileSync(file));
}).listen(8769,'127.0.0.1',()=>console.log('Stage 1 browser fixture http://127.0.0.1:8769/qa.html'));

/* KeySuite V5.02.31 Service Worker. */
const CACHE='keysuite-v50231';
const BOOTSTRAP='<script src="./v41200-bootstrap.js?v=50231"></script>';
const SHELL=[
 './stock-valuation-v50228.js?v=50228','./bsv-catalogue.js?v=50228',
 './pump-catalogue-v50226.js?v=50228','./bdx-v50224.js?v=50227','./horizontal-pumps-v50225.js?v=50228',
 './dp-v50222.js?v=50227','./phase01-v50210.css?v=50228','./manifold.js?v=50227','./bsi-v50214.js?v=50227','./bhi-v50215.js?v=50227','./brh-v50219.js?v=50227','./bfia-v50221.js?v=50227','./bsi-v50214.css?v=50215-p01',
 './quick-curve-window.js?v=50213',
 './phase01-v50210.css?v=50228','./stock-phase-display.js?v=50227','./stock-model-search-v50227.js?v=50227','./phase01-stock.js?v=50228','./phase01-delivery.js?v=50215-p01',
 './bgf-v50006.js?v=50211','./v50033-actions.css?v=50211','./v50063-focused-fixes.css?v=50211',
 './v41200-bootstrap.js?v=50231','./v40201-quick-selection.js?v=50215-p01',
 './auth.js?v=50228','./quotation-templates.js?v=50210','./bfi-v42302.js?v=50210',
 './costing-audit-v50032.js?v=50227','./release-version.js?v=50228','./v50032-bugfixes.css?v=50227',
 './selector-iso/index.html?v=50227','./selector-es/index.html?v=50227','./selector-es/index.html?family=HSC&v=50227',
 './selector-es/es-data.js?v=50201-v22','./selector-es/es-core.js?v=50203',
 './v40205-motor-baseplate.js?v=50201-v22','./v40205-motor-baseplate-data.js?v=50201-v22',
 './app.js?v=50228','./assembly.js?v=50228','./pricing.js?v=50227','./product.js?v=50227',
 './component-prices-v50011.js?v=50201-v22','./es-configuration-order.js?v=50210','./configuration-price-grid.js?v=50201-v22',
 './velocity-envelope.js?v=50227','./velocity-envelope.css?v=50227',
 './selector-es/es-core.js?v=50201','./selector-iso/es-core.js?v=50209','./selector-es/es-data.js?v=50201',
 './catalogue-order-v50120.js?v=50227','./catalogue-order-views-v50120.js','./selector-phase-order-v50120.js','./iso-v50011.js?v=50201','./keystock-v100.js?v=50228','./keystock-v100.css?v=50228','./pricelist.js?v=50228','./bgj-v50100.js?v=50120',
 './es-configuration-order.js?v=50201','./configuration-price-grid.js?v=50120','./commercial-duty-v50116.js?v=50119','./phase002-v50116.css?v=50119','./selector-layout-v50116.css?v=50119',
 './customer-selection.js?v=50119','./quotation-description.js?v=50209',
 './engine-catalogue.js?v=50119','./engine.js?v=50119','./engine-selector.js?v=50206','./selector-result-v50206.css',
 './costing-hold.js?v=50119','./hsc.js?v=50120','./hsc-data.js?v=50119','./hsc-geometry.js?v=50119','./hsc-dimension.png',
 './bc-pump-data-v50098.js?v=50098','./bc-pumps-v50098.js?v=50098','./release-v50098.css?v=50098',
 './quotation-description-guides-v50098.js?v=50098','./selector/motor-stool-v13.js?v=50098',
 './pump-motor-stool.js?v=50119','./pump-motor-stool.css?v=50097','./selector-g1/motor-stool-v15.js?v=50097','./selector-cr/motor-stool-v11.js?v=50097','./selector-es/es-core.js?v=50119',
 './staff-v50095.js',
  './staff-v50095.js?v=50099','./keyhq-launcher.js?v=50099','./keyhq-social.js?v=50099',
  './keyhq-messenger.js?v=50099','./keyhq/campus/chat.js?v=50099','./release-v50089.css?v=50099',
 './stock-source-v50088.js?v=50228','./quotation-history-v50087.js','./payment-terms.js',
 './keystock-v100.js?v=50228','./keystock-v100.css?v=50228','./v50051-version-lock.js',
 './bsw-variants-v50036.js','./bsw-pricing-v50036.js','./customer-remarks-v50036.js','./product-audit-v50036.js?v=50215-p02','./v50037-version-lock.js',
 './iso-products-v50011.js','./iso-v50011.js','./component-prices-v50011.js','./manual-price-v50011.js?v=50206','./selector-iso/index.html','./selector-iso/index.html?product=1&v=50227','./selector-iso/iso-data.js','./selector-iso/es-core.js','./selector-iso/motor-data.js','./selector-iso/favicon.svg','./selector-iso/bgreich-logo.png','./keyhq/avatar/assets/keyhq-hybrid.glb',
  './','./index.html','./manifest.json','./keylargo-logo.png','./pdf-optimization.js','./power-curve.js','./keyhq-launcher.js','./keyhq-social.js','./keyhq-messenger.js','./keyhq/avatar-sync.js','./keyhq/index.html','./keyhq/campus/campus.css','./keyhq/campus/main.js','./keyhq/campus/capsule.js','./keyhq/campus/activity-dialog.js','./keyhq/campus/basketball.js','./keyhq/campus/basketball-core.js','./keyhq/campus/basketball-arena.js','./keyhq/campus/diving.js','./keyhq/campus/carry.js','./keyhq/campus/control-state.js','./keyhq/campus/remote-state.js','./keyhq/campus/games.js','./keyhq/campus/game-core.js','./keyhq/campus/camera-safety.js','./keyhq/campus/seating.js','./keyhq/campus/vehicle-collision.js','./keyhq/campus/stairs.js','./keyhq/campus/scene.js','./keyhq/campus/navigation.js','./keyhq/campus/movement.js','./keyhq/campus/controls.js','./keyhq/campus/elevator.js','./keyhq/campus/vehicles.js','./keyhq/campus/leisure.js','./keyhq/campus/chat.js','./keyhq/campus/state.js','./keyhq/campus/monitor.js',
  './bfi-data-v42302.js','./bfi-v42302.js?v=50206','./bgf-curve-v50019.js','./bgf-v50006.js','./cr-price-data-v42854.js','./cr-pricelist-v42854.js','./cr-product.js','./kv-price-data-v50017.js','./kv-pricelist-v50017.js','./kv-product-v50017.js','./chc-g1-price-map-v41409.js','./chc-g1-product-data-v41411.js','./permissions.js?v=50215-p01','./applications.js','./app.js?v=50228','./keylab.js','./pricing.js?v=50227','./quotation-references.js','./categories.js?v=50228','./pricelist.js?v=50228','./product.js','./manifold.js','./roles.js?v=50215-p01','./assembly.js?v=50228','./motor.js','./coupling.js','./baseplate.js','./quotation-templates.js','./company-settings.js','./keyai.js','./auth.js?v=50228','./v388-dashboard-keycore.js','./universe.js',
  './v41223-selection-recovery.js','./v42872-selector-first-open.js?v=50209','./phase002-v50116.css?v=50209','./v41200-bootstrap.js','./v41200-bootstrap.js?v=50210','./v42875-version-lock.js','./v41006-bootstrap.js','./v41006-duty-points.js','./v40407-role-authority.js?v=50228','./v39441-login-stability.js','./v40001-multibrand.js?v=50228','./v40001-selector-brand.js','./v39445-model-return.js','./v40201-quick-selection.js?v=50215-p01','./v40001-customer-brand-settings.js?v=50228','./v394411-product-curve.js','./v3944-categories.js','./v40001-product-series-overhaul.js','./v40205-motor-baseplate-data.js','./v40205-motor-baseplate.js',
  './selector/index.html','./selector/product.html','./selector/favicon.png','./supabase/functions/shared-chc/chc-data.js','./supabase/functions/shared-chc/chc-selector-core.js','./selector/apple-touch-icon.png','./selector/bgreich-logo.png','./selector-g1/index.html','./selector-g1/product.html','./selector-g1/favicon.png','./selector-g1/apple-touch-icon.png','./selector-g1/bgreich-logo.png','./supabase/functions/shared-chc-g1/chc-data.js','./supabase/functions/shared-chc-g1/chc-selector-core.js','./selector-cr/index.html','./selector-cr/product.html','./selector-cr/favicon.png','./selector-cr/apple-touch-icon.png','./selector-cr/bgreich-logo.png','./supabase/functions/shared-cr/cr-data.js','./supabase/functions/shared-cr/cr-selector-core.js','./selector-kv/index.html','./supabase/functions/shared-kv/kv-data.js','./supabase/functions/shared-kv/kv-data.js?v=50119','./supabase/functions/shared-kv/kv-selector-core.js',
  './assets/pdf-optimized/chc-g1-dimensions/1.jpg','./assets/pdf-optimized/chc-g1-dimensions/2.jpg','./assets/pdf-optimized/chc-g1-dimensions/3.jpg','./assets/pdf-optimized/chc-g1-dimensions/4.jpg','./assets/pdf-optimized/chc-g1-dimensions/5.jpg','./assets/pdf-optimized/chc-g1-dimensions/6.jpg','./assets/pdf-optimized/chc-g1-dimensions/7.jpg','./assets/pdf-optimized/chc-g1-dimensions/8.jpg','./assets/pdf-optimized/chc-g1-dimensions/9.jpg','./assets/pdf-optimized/chc-g1-dimensions/10.jpg','./assets/pdf-optimized/chc-g1-dimensions/11.jpg','./assets/pdf-optimized/chc-g1-dimensions/12.jpg','./assets/pdf-optimized/chc-g1-dimensions/13.jpg','./assets/cr-dimensions/cr-1-5.png','./assets/cr-dimensions/cr-8-10.png','./assets/cr-dimensions/cr-12-20.png','./assets/cr-dimensions/cr-32.png','./assets/cr-dimensions/cr-45.png','./assets/cr-dimensions/cr-64.png','./assets/cr-dimensions/cr-90.png','./assets/cr-dimensions/cr-95.png','./assets/cr-dimensions/cr-120-150.png','./assets/cr-dimensions/cr-125-155.png','./assets/cr-dimensions/cr-200-320.png','./assets/cr-dimensions/crs-crn-1-5.png','./assets/cr-dimensions/crs-crn-8-10.png','./assets/cr-dimensions/crs-crn-12-20.png','./assets/cr-dimensions/crs-crn-32.png','./assets/cr-dimensions/crs-crn-45.png','./assets/cr-dimensions/crs-crn-64.png','./assets/cr-dimensions/crs-crn-90.png','./assets/cr-dimensions/crs-crn-120-150.png','./assets/cr-dimensions/crs-crn-200.png','./assets/pdf-optimized/bfi-dimensions/bfi-1.jpg','./assets/pdf-optimized/bfi-dimensions/bfi-2-3.jpg','./assets/pdf-optimized/bfi-dimensions/bfi-4-5.jpg','./assets/pdf-optimized/bfi-dimensions/bfi-8-11-12-13.jpg','./assets/pdf-optimized/bfi-dimensions/bfi-10.jpg','./assets/pdf-optimized/bfi-dimensions/bfi-15-20.jpg','./selector-bfi/index.html','./selector-bfi/product.html','./supabase/functions/shared-bfi/bfi-data.js','./supabase/functions/shared-bfi/bfi-selector-core.js','./assets/bfi-dimensions/bfi-1.png','./assets/bfi-dimensions/bfi-2-3.png','./assets/bfi-dimensions/bfi-4-5.png','./assets/bfi-dimensions/bfi-8-11-12-13.png','./assets/bfi-dimensions/bfi-10.png','./assets/bfi-dimensions/bfi-15-20.png','./selector-es/index.html','./selector-es/favicon.svg','./selector-es/bgreich-logo.png','./selector-es/es-core.js','./selector-es/es-data.js','./selector-es/motor-data.js','./selector-es/es-pumpset-dimension.png'
];
SHELL.push('./bgf-curve-v50021.js','./selector-bgf/index.html','./bgf-data-v50026.js','./bgf-selector-v50026.js','./kv-fixes-v50026.js');
SHELL.push('./selector-bsw/index.html','./bsw-data-v50027.js','./selector-bsw-data-v50027.js','./bsw-selector-v50027.js','./bsw-v50027.js','./costing-audit-v50032.js','./v50032-bugfixes.css','./v50035-version-lock.js','./v50033-actions.css','./v50033-series-registry.js');
SHELL[SHELL.indexOf('./v42875-version-lock.js')]='./v50035-version-lock.js';
SHELL.push('./staff-customer-pricing-v50100.js','./bgj-v50100.js','./price-list-tables-v50100.js','./price-list-tables-v50100.css','./operating-speed.js','./release-version.js?v=50228','./v50063-focused-fixes.css','./v50051-version-lock.js','./product-family-registry-v50047.js?v=50228','./RELEASE.json');
SHELL.push('./g-data-v50068.js','./g-pdf-v50068.js','./g-series-v50068.js?v=50227','./cr-product.js?v=50227','./bfi-v42302.js?v=50227','./assets/v50068/g-dimension.png','./selector-bgf/bgreich-logo.png');
SHELL.push('./g-performance-v50072.js','./g-performance-v50072.css','./supabase/functions/shared-bfi/bfi-selector-core.js');
SHELL.push('./commercial-identity.js','./release-v50089.css');
SHELL.push('./pump-seal-description-v50229.js?v=50229','./stock-valuation-v50228.js?v=50228-model-label',
 './horizontal-pumps-v50225.js?v=50229','./pump-catalogue-v50226.js?v=50229',
 './pricing.js?v=50229','./assembly.js?v=50229','./iso-v50011.js?v=50229','./hsc.js?v=50229');
SHELL.push(...['release-version','pump-catalogue-v50226','horizontal-pumps-v50225','stock-phase-display',
 'phase01-stock','keystock-v100','hsc','hsc-geometry','assembly','stock-source-v50088','auth','app','pricelist',
 'categories','product-family-registry-v50047','v40407-role-authority','v40001-multibrand',
 'v40001-customer-brand-settings','vertical-pump-data-v50231','vertical-pump-performance-v50231',
 'vertical-pumps-v50231','pricing','v40201-quick-selection','quick-curve-window',
 'supabase/functions/shared-cr/cr-selector-core'].map(name=>'./'+name+'.js?v=50231'));
SHELL.push('./selector-cr/index.html?series=CHCA&product=1&v=50231',
 './selector-cr/index.html?series=CHCA&v=50231','./selector-cr/index.html?series=MOVITEK&product=1&v=50231',
 './selector-cr/index.html?series=MOVITEK&v=50231');
SHELL.push('./bfi-curve-layout.css','./bfi-curve-view.js','./bfi-report-template.js');
SHELL.push('./pump-pdf-report.html','./technical-pdf.js','./selector-iso/iso-pumpset-dimension.png');
SHELL.push('./technical-pdf.js?v=50074-gpdf','./g-pdf-v50068.js?v=50074-gpdf');
self.addEventListener('install',event=>{self.skipWaiting();event.waitUntil(caches.open(CACHE).then(c=>c.addAll([...new Set(SHELL)]).catch(()=>undefined)))});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('keysuite-')&&k!==CACHE).map(k=>caches.delete(k)));await self.clients.claim()})())});
function stripRuntime(html){return String(html||'').replace(/<script[^>]+src=["'][^"']*v\d+-bootstrap\.js[^"']*["'][^>]*><\/script>/gi,'')}
function inject(html){const clean=stripRuntime(html),p=clean.toLowerCase().lastIndexOf('</body>');return p>=0?clean.slice(0,p)+BOOTSTRAP+clean.slice(p):clean+BOOTSTRAP}
function isSelectorPath(path){return /\/(?:selector|selector-g1|selector-cr|selector-kv|selector-bgf|selector-bsw|selector-bfi|selector-es|selector-iso|keyhq)\//.test(path)}
self.addEventListener('fetch',event=>{const req=event.request,url=new URL(req.url);if(req.method!=='GET'||url.origin!==self.location.origin)return;const path=url.pathname.toLowerCase();
  const navigation=req.mode==='navigate'||path.endsWith('/index.html')||path.endsWith('/');
  if(navigation&&!isSelectorPath(path)){
    event.respondWith(fetch(req,{cache:'no-store'}).then(async r=>{if(!r.ok)return r;const text=await r.text();return new Response(inject(text),{status:r.status,statusText:r.statusText,headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}})}).catch(()=>caches.match('./index.html').then(async r=>r?new Response(inject(await r.text()),{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}}):Response.error())));return;
  }
  if(navigation&&isSelectorPath(path)){
    event.respondWith(fetch(req,{cache:'no-store'}).catch(()=>caches.match(req).then(r=>r||Response.error())));return;
  }
  if(/\.(?:js|css)$/.test(path)){event.respondWith(fetch(req,{cache:'no-store'}).then(r=>{if(r&&r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>undefined)}return r}).catch(()=>caches.match(req)));return}
  event.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(r=>{if(r&&r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>undefined)}return r})))
});

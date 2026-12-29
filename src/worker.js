import { publicVersions } from './information-pages.js';
import { LEGAL_DOCUMENT_VERSIONS, legalDocumentSnapshot, prelaunchPaths, prelaunchPage } from './prelaunch.js';
import { isAdminAssetPath, isAdminPath, isProductionOrigin, verifyAccess } from './access.js';
import { handleResendWebhook, processDueNotifications, processProductionNotifications } from './notifications.js';
import { adminPage, adminPrivacyPanel } from './admin-page.js';
import { bookingRoutes } from './booking.js';
import { authRoutes, productionAdminGateOpen, productionAuthConfigured, productionAuthGateOpen, productionBookingGateOpen, productionNotificationsGateOpen } from './auth.js';
import { isPublicAssetPath, isPublicPagePath, productionPublicHtml } from './public-site.js';
const localOrigins = new Set(['http://127.0.0.1:8787', 'http://localhost:8787']);
const accountAssets = new Set(['/account/', '/account/index.html', '/account/account.css', '/account/account.js',
  // Shared theme files follow the existing account asset gate.
  '/appearance.css',
  '/appearance.js',
  '/type/Lora_400Regular.woff',
  '/type/Lora_400Regular_Italic.woff',
  '/type/NotoSansGeorgian-Bold.woff',
  '/type/NotoSansGeorgian-Regular.woff',
  '/type/NotoSerifGeorgian-Regular.woff',
  '/type/Nunito_400Regular.woff',
  '/type/Nunito_700Bold.woff'
]);
const productionBookingAssets = new Set(['/booking','/booking.html', '/booking-client.js', '/booking-client.css']);
const baseHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex, nofollow', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' };
const csp = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
const publicCsp = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const adminHtml=adminPage.replace('</div></main>',`${adminPrivacyPanel}</div></main>`);
function reply(body, status, type='text/plain; charset=utf-8', extra={}) { return new Response(body,{status,headers:{...baseHeaders,'Content-Type':type,...extra}}); }
async function assetResponse(request,env) {
  const asset=await env.ASSETS.fetch(request),headers=new Headers(asset.headers);
  for(const [key,value] of Object.entries(baseHeaders))headers.set(key,value);
  headers.set('Content-Security-Policy',csp);
  return new Response(asset.body,{status:asset.status,statusText:asset.statusText,headers});
}
async function publicAssetResponse(request,env) {
  const asset=await env.ASSETS.fetch(request);
  if(!asset.ok || /text\/html/i.test(asset.headers.get('Content-Type')||''))return reply('Not found',404);
  const headers=new Headers(asset.headers);
  for(const [key,value] of Object.entries(baseHeaders))headers.set(key,value);
  headers.set('Content-Security-Policy',publicCsp);
  return new Response(request.method==='HEAD'?null:asset.body,{status:asset.status,statusText:asset.statusText,headers});
}
async function legalArchiveResponse(request,env,local,production) {
  if(!local&&(!production||env.PUBLIC_LEGAL_APPROVED!=='true'))return reply('Not found',404);
  if(!['GET','HEAD'].includes(request.method))return reply('Method not allowed',405,'text/plain; charset=utf-8',{'Allow':'GET, HEAD'});
  const url=new URL(request.url),keys=['document','version','language','sha256'];
  if(Array.from(url.searchParams.keys()).length!==keys.length||keys.some(key=>url.searchParams.getAll(key).length!==1))return reply('Not found',404);
  const snapshot=legalDocumentSnapshot(
    url.searchParams.get('document'),
    url.searchParams.get('language'),
    url.searchParams.get('version')
  );
  if(!snapshot||url.searchParams.get('sha256')!==snapshot.sha256)return reply('Not found',404);
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(snapshot.content)));
  const actualHash=Array.from(digest,value=>value.toString(16).padStart(2,'0')).join('');
  if(actualHash!==snapshot.sha256)return reply('Document archive integrity check failed',503);
  return reply(request.method==='HEAD'?null:JSON.stringify(snapshot),200,'application/json; charset=utf-8');
}
const maintenance = `<!doctype html><html lang="ka"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Gestaltholic — Coming soon</title><style>html{color-scheme:light dark}body{background:radial-gradient(ellipse at 23% 0%,light-dark(#e2e8d9,#303f37),transparent 65%),light-dark(#f3eee4,#1d2522);color:light-dark(#354739,#e8e4d6);font:17px/1.75 system-ui,sans-serif;margin:0;display:grid;min-height:100vh;place-items:center;text-align:center}main{padding:32px}h1{font:48px Georgia,serif;margin:0 0 24px}p{margin:12px}</style><main><h1>Gestaltholic</h1><p>ვებგვერდი მალე გაიხსნება.</p><p>Our website is coming soon.</p><p>Сайт скоро откроется.</p></main></html>`;
const bookingUnavailable = `<!doctype html><html lang="ka"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gestaltholic — Booking unavailable</title><style>html{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f3eee4;color:#354739;font:18px/1.6 system-ui,sans-serif;text-align:center}main{max-width:680px;padding:32px}p{margin:.6rem 0}a{color:inherit}</style><main><h1>Gestaltholic</h1><p lang="ka">ონლაინ დაჯავშნა დროებით მიუწვდომელია.</p><p lang="en">Online booking is temporarily unavailable.</p><p lang="ru">Онлайн-запись временно недоступна.</p><p><a href="/">ქართული / English / Русский</a></p></main></html>`;
export async function handleRequest(request,env,accessFetcher) {
  const url=new URL(request.url);
  const local=env.ENVIRONMENT==='local' && localOrigins.has(url.origin);
  const production=env.ENVIRONMENT==='production'&&isProductionOrigin(url.origin);
  if(production&&url.pathname==='/api/webhooks/resend'){
    if(!productionAuthGateOpen(env))return reply('Not found',404);
    return handleResendWebhook(request,env);
  }
  const published=production&&env.PRODUCTION_PUBLIC_SITE_ENABLED==='true'&&env.PUBLIC_LEGAL_APPROVED==='true';
  // Browsers request this automatically. No public icon has been supplied.
  if (published && url.pathname === '/favicon.ico') {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return reply('Method not allowed', 405, 'text/plain; charset=utf-8', {Allow: 'GET, HEAD'});
    }
    return new Response(null, {status: 204, headers: baseHeaders});
  }
  if (published && url.pathname === '/sitemap.xml') {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return reply('Method not allowed', 405, 'text/plain; charset=utf-8', {Allow: 'GET, HEAD'});
    }
    // Only public canonical URLs. Never reflect the request host or query string.
    const entries = ['/', '/services'].flatMap(path =>
      ['ka', 'en', 'ru'].map(lang =>
        `  <url><loc>https://gestaltholic.com${path}?lang=${lang}</loc></url>`));
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>`;
    return reply(request.method === 'HEAD' ? null : xml, 200, 'application/xml; charset=utf-8');
  }
  const informationOnly=published&&!productionAuthGateOpen(env);
  if(url.pathname==='/api/legal-document'){
    if(informationOnly)return reply('Not found',404);
    return legalArchiveResponse(request,env,local,production);
  }
  if(production&&(isAdminPath(url.pathname)||isAdminAssetPath(url.pathname))) {
    if(!productionAdminGateOpen(env))return reply(request.method==='HEAD'?null:maintenance,503,'text/html; charset=utf-8',{'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
    const bookingAdminSurface=isAdminAssetPath(url.pathname)||url.pathname==='/admin'||url.pathname==='/admin/'||url.pathname==='/admin.html'||url.pathname==='/api/booking/admin'||url.pathname.startsWith('/api/booking/admin/');
    if(bookingAdminSurface&&(!productionBookingGateOpen(env)||!productionAuthConfigured(env)))return reply(request.method==='HEAD'?null:maintenance,503,'text/html; charset=utf-8',{'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
    let identity;
    try { identity=await verifyAccess(request,env,accessFetcher); }
    catch { return reply('Administrator access required',403); }
    const check=await authRoutes(new Request(url.origin+'/api/admin/me',{headers:request.headers}),env,undefined,undefined,identity);
    if(url.pathname==='/api/admin/access-check') {
      if(!['GET','HEAD'].includes(request.method))return reply('Method not allowed',405,'text/plain; charset=utf-8',{'Allow':'GET, HEAD'});
      if(check.status!==200)return reply(request.method==='HEAD'?null:await check.text(),check.status,'application/json; charset=utf-8');
      return reply(request.method==='HEAD'?null:JSON.stringify({accessVerified:true,applicationAdmin:true}),200,'application/json; charset=utf-8');
    }
    const adminPagePath=['/admin','/admin/','/admin.html'].includes(url.pathname);
    const adminAsset=isAdminAssetPath(url.pathname);
    if(adminPagePath&&request.method!=='GET'&&request.method!=='HEAD')return reply('Method not allowed',405,'text/plain; charset=utf-8',{'Allow':'GET, HEAD'});
    if(adminAsset&&request.method!=='GET'&&request.method!=='HEAD')return reply('Method not allowed',405,'text/plain; charset=utf-8',{'Allow':'GET, HEAD'});
    if(check.status===401&&adminPagePath)return reply(null,303,'text/plain',{'Location':'/account/'});
    if(check.status!==200)return check;
    if(url.pathname==='/api/admin/me')return authRoutes(request,env,undefined,undefined,identity);
    const booking=await bookingRoutes(request,env,identity);if(booking)return booking;
    if(adminPagePath)return reply(request.method==='HEAD'?null:adminHtml,200,'text/html; charset=utf-8',{'Content-Security-Policy':csp});
    if(adminAsset)return assetResponse(request,env);
    return reply('Not found',404);
  }
  if(production&&(productionBookingAssets.has(url.pathname)||url.pathname.startsWith('/api/booking/'))) {
    if(!productionBookingGateOpen(env)||!productionAuthConfigured(env)) {
      if(url.pathname==='/booking.html'||url.pathname==='/booking')return reply(request.method==='HEAD'?null:bookingUnavailable,503,'text/html; charset=utf-8',{'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
      return reply(request.method==='HEAD'?null:maintenance,503,'text/html; charset=utf-8',{'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
    }
    if(productionBookingAssets.has(url.pathname)) {
      if(request.method!=='GET'&&request.method!=='HEAD')return reply('Method not allowed',405,'text/plain; charset=utf-8',{'Allow':'GET, HEAD'});
      if(url.pathname!=='/booking.html'&&url.pathname!=='/booking')return assetResponse(request,env);
      // Asset bindings can canonicalize .html to an extensionless path.
      // Only read the known template paths, never relay an untransformed page.
      const template = path => env.ASSETS.fetch(new Request(url.origin+path,{redirect:'manual'}));
      let asset=await template('/booking.html');
      if([301,302,307,308,404].includes(asset.status))asset=await template('/booking');
      if(asset.status!==200)return reply(request.method==='HEAD'?null:'Booking page unavailable',503);
      const html=await asset.text();
      const customerHtml=html
        .replace('<link rel="stylesheet" href="/booking-server.css">','<link rel="stylesheet" href="/booking-client.css">')
        .replace('<script defer src="/booking-optimistic.js"></script>','')
        .replace('<script defer src="/booking-server.js"></script>','<script defer src="/booking-client.js"></script>')
        .replace('<p data-t="notificationLanguage"></p>','<p id="productionTerms" hidden><a href="/terms" data-t="terms"></a> · <a href="/privacy" data-t="privacy"></a></p>')
        .replace('<section class="panel"><h2 data-t="mine"></h2>',
          '<section class="panel" id="notificationPreferences" hidden><h2 data-t="notificationPrefsHeading"></h2><p data-t="notificationPrefsDescription"></p><label class="check"><input type="checkbox" id="emailNotifications"><span data-t="emailNotifications"></span></label><label class="check"><input type="checkbox" id="reminderNotifications"><span data-t="reminders"></span></label><label class="check"><input type="checkbox" id="emailConsent"><span data-t="emailConsent"></span></label><label><span data-t="notificationLanguageLabel"></span><select id="notificationLanguagePreference"><option value="ka" data-t="georgian"></option><option value="en" data-t="english"></option><option value="ru" data-t="russian"></option></select></label><button type="button" id="saveNotificationPreferences" data-t="savePreferences"></button></section><section class="panel"><h2 data-t="mine"></h2>');
      if(!customerHtml.includes('/booking-client.css')||!customerHtml.includes('/booking-client.js')||
         !customerHtml.includes('id="productionTerms"')||!customerHtml.includes('id="notificationPreferences"'))return reply('Booking page unavailable',503);
      return reply(request.method==='HEAD'?null:customerHtml,200,'text/html; charset=utf-8',{'Content-Security-Policy':csp});
    }
    const booking=await bookingRoutes(request,env);
    return booking||reply('Not found',404);
  }
  // Shared fonts and theme must be available before authentication is enabled.
  if(published&&(isPublicPagePath(url.pathname)||isPublicAssetPath(url.pathname))) {
    if(!['GET','HEAD'].includes(request.method))return reply('Method not allowed',405,'text/plain; charset=utf-8',{'Allow':'GET, HEAD'});
    if(isPublicAssetPath(url.pathname))return publicAssetResponse(request,env);
    if(url.pathname==='/index.html')return reply(null,308,'text/plain; charset=utf-8',{'Location':'/'+url.search});
    const ready=productionBookingGateOpen(env)&&productionAuthConfigured(env);
    return reply(request.method==='HEAD'?null:productionPublicHtml(url,ready),200,'text/html; charset=utf-8',{'Content-Security-Policy':publicCsp});
  }
  if(production&&(url.pathname.startsWith('/api/auth/')||url.pathname==='/account'||accountAssets.has(url.pathname))) {
    if(!productionAuthGateOpen(env)||!productionAuthConfigured(env))return reply(request.method==='HEAD'?null:maintenance,503,'text/html; charset=utf-8',{'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
    if(url.pathname==='/account'&&['GET','HEAD'].includes(request.method))return reply(null,308,'text/plain; charset=utf-8',{'Location':'/account/'});
    if(accountAssets.has(url.pathname)) {
      if(request.method!=='GET'&&request.method!=='HEAD')return reply('Method not allowed',405,'text/plain; charset=utf-8',{'Allow':'GET, HEAD'});
      return assetResponse(request,env);
    }
    const auth=await authRoutes(request,env);if(auth)return auth;
    return reply('Not found',404);
  }
  // Publish only explicitly reviewed, standalone prelaunch pages. No asset or API passthrough.
  const prelaunch = local ? (url.pathname==='/prelaunch'?'home':url.pathname==='/'?null:prelaunchPaths.get(url.pathname)) : (env.ENVIRONMENT==='production'&&isProductionOrigin(url.origin)&&env.PUBLIC_LEGAL_APPROVED==='true'?prelaunchPaths.get(url.pathname):null);
  if(prelaunch){
    const defaults=informationOnly?publicVersions:LEGAL_DOCUMENT_VERSIONS;
    if(!['GET','HEAD'].includes(request.method))return reply('Method not allowed',405,'text/plain; charset=utf-8',{'Allow':'GET, HEAD'});
    if(prelaunch==='privacy'||prelaunch==='terms'){
      const language=['ka','en','ru'].includes(url.searchParams.get('lang'))?url.searchParams.get('lang'):'ka';
      const versionParams=url.searchParams.getAll('version'),hashParams=url.searchParams.getAll('sha256');
      if(versionParams.length>1||hashParams.length>1)return reply('Not found',404);
      const version=versionParams.length?versionParams[0]:defaults[prelaunch];
      if(informationOnly&&version!==defaults[prelaunch])return reply('Not found',404);
      const snapshot=legalDocumentSnapshot(prelaunch,language,version);
      if(!snapshot||(hashParams.length===1&&hashParams[0]!==snapshot.sha256))return reply('Not found',404);
    }
    return reply(request.method==='HEAD'?null:prelaunchPage(url,prelaunch,local,defaults),200,'text/html; charset=utf-8',{'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
  }
  if (!local) return reply(request.method==='HEAD'?null:maintenance,503,'text/html; charset=utf-8',{'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
  const auth=await authRoutes(request,env); if(auth) return auth;
  const booking=await bookingRoutes(request,env); if(booking) return booking;
  if (url.pathname==='/admin'||url.pathname==='/admin/'||url.pathname==='/admin.html') {
    if (!['GET','HEAD'].includes(request.method)) return reply('Method not allowed',405,'text/plain; charset=utf-8',{'Allow':'GET, HEAD'});
    const check=await authRoutes(new Request(url.origin+'/api/admin/me',{headers:request.headers}),env);
    if(check.status===401) return reply(null,303,'text/plain',{'Location':'/account/'});
    if(check.status!==200) return reply('Administrator access required',403);
    return reply(request.method==='HEAD'?null:adminHtml,200,'text/html; charset=utf-8',{'Content-Security-Policy':csp});
  }
  if (!['GET','HEAD'].includes(request.method)) return reply('Method not allowed',405,'text/plain; charset=utf-8',{'Allow':'GET, HEAD'});
  if (url.pathname==='/api/health') {
    try { const row=await env.DB.prepare("SELECT value FROM app_metadata WHERE key = 'schema_version'").first(); if(row?.value!=='13') throw new Error('schema'); return reply(request.method==='HEAD'?null:JSON.stringify({ok:true,environment:'local',database:'ready'}),200,'application/json'); }
    catch { return reply(request.method==='HEAD'?null:JSON.stringify({ok:false,database:'not ready'}),503,'application/json'); }
  }
  if (url.pathname==='/api' || url.pathname.startsWith('/api/')) return reply('Not implemented',404);
  return assetResponse(request,env);
}
export default {async scheduled(controller,env) {
  const scheduledAt=Math.floor(controller.scheduledTime/1000);
  if(env.ENVIRONMENT==='local')return processDueNotifications(env,scheduledAt);
  if(productionNotificationsGateOpen(env))return processProductionNotifications(env,scheduledAt);
},fetch(request,env){return handleRequest(request,env);}};

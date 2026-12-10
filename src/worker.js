import { prelaunchPaths, prelaunchPage } from './prelaunch.js';
import { isAdminPath, isProductionOrigin, verifyAccess } from './access.js';
import { processDueNotifications } from './notifications.js';
import { adminPage } from './admin-page.js';
import { bookingRoutes } from './booking.js';
import { authRoutes } from './auth.js';
const localOrigins = new Set(['http://127.0.0.1:8787', 'http://localhost:8787']);
const baseHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex, nofollow', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' };
const csp = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
function reply(body, status, type='text/plain; charset=utf-8', extra={}) { return new Response(body,{status,headers:{...baseHeaders,'Content-Type':type,...extra}}); }
const maintenance = `<!doctype html><html lang="ka"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Gestaltholic — Coming soon</title><style>body{background:#faf6ef;color:#354a3b;font:18px system-ui,sans-serif;margin:0;display:grid;min-height:100vh;place-items:center;text-align:center}main{padding:32px}h1{font:48px Georgia,serif;margin:0 0 24px}p{margin:12px}</style><main><h1>Gestaltholic</h1><p>ვებგვერდი მალე გაიხსნება.</p><p>Our website is coming soon.</p><p>Сайт скоро откроется.</p></main></html>`;
export async function handleRequest(request,env,accessFetcher) {
  const url=new URL(request.url);
  const local=env.ENVIRONMENT==='local' && localOrigins.has(url.origin);
  // Production remains locked. Only a harmless, authenticated Access diagnostic
  // is available. Never route production requests to the local handlers.
  if(env.ENVIRONMENT==='production'&&isProductionOrigin(url.origin)&&isAdminPath(url.pathname)) {
    try { await verifyAccess(request,env,accessFetcher); }
    catch { return reply('Administrator access required',403); }
    if(url.pathname==='/api/admin/access-check') {
      if(!['GET','HEAD'].includes(request.method))return reply('Method not allowed',405,'text/plain; charset=utf-8',{'Allow':'GET, HEAD'});
      return reply(request.method==='HEAD'?null:JSON.stringify({accessVerified:true,productionLocked:true}),200,'application/json; charset=utf-8');
    }
  }
  // Publish only explicitly reviewed, standalone prelaunch pages. No asset or API passthrough.
  const prelaunch = local ? (url.pathname==='/prelaunch'?'home':url.pathname==='/'?null:prelaunchPaths.get(url.pathname)) : (env.ENVIRONMENT==='production'&&isProductionOrigin(url.origin)&&env.PUBLIC_LEGAL_APPROVED==='true'?prelaunchPaths.get(url.pathname):null);
  if(prelaunch){
    if(!['GET','HEAD'].includes(request.method))return reply('Method not allowed',405,'text/plain; charset=utf-8',{'Allow':'GET, HEAD'});
    return reply(request.method==='HEAD'?null:prelaunchPage(url,prelaunch,local),200,'text/html; charset=utf-8',{'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
  }
  if (!local) return reply(request.method==='HEAD'?null:maintenance,503,'text/html; charset=utf-8',{'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
  const auth=await authRoutes(request,env); if(auth) return auth;
  const booking=await bookingRoutes(request,env); if(booking) return booking;
  if (url.pathname==='/admin'||url.pathname==='/admin/'||url.pathname==='/admin.html') {
    if (!['GET','HEAD'].includes(request.method)) return reply('Method not allowed',405,'text/plain; charset=utf-8',{'Allow':'GET, HEAD'});
    const check=await authRoutes(new Request(url.origin+'/api/admin/me',{headers:request.headers}),env);
    if(check.status===401) return reply(null,303,'text/plain',{'Location':'/account/'});
    if(check.status!==200) return reply('Administrator access required',403);
    return reply(request.method==='HEAD'?null:adminPage,200,'text/html; charset=utf-8',{'Content-Security-Policy':csp});
  }
  if (!['GET','HEAD'].includes(request.method)) return reply('Method not allowed',405,'text/plain; charset=utf-8',{'Allow':'GET, HEAD'});
  if (url.pathname==='/api/health') {
    try { const row=await env.DB.prepare("SELECT value FROM app_metadata WHERE key = 'schema_version'").first(); if(row?.value!=='4') throw new Error('schema'); return reply(request.method==='HEAD'?null:JSON.stringify({ok:true,environment:'local',database:'ready'}),200,'application/json'); }
    catch { return reply(request.method==='HEAD'?null:JSON.stringify({ok:false,database:'not ready'}),503,'application/json'); }
  }
  if (url.pathname==='/api' || url.pathname.startsWith('/api/')) return reply('Not implemented',404);
  const asset=await env.ASSETS.fetch(request); const headers=new Headers(asset.headers);
  for(const [k,v] of Object.entries(baseHeaders)) headers.set(k,v);
  headers.set('Content-Security-Policy',csp);
  return new Response(asset.body,{status:asset.status,statusText:asset.statusText,headers});
}
export default {async scheduled(controller,env) {
  if(env.ENVIRONMENT!=='local')return;
  await processDueNotifications(env,Math.floor(controller.scheduledTime/1000));
},fetch(request,env){return handleRequest(request,env);}};

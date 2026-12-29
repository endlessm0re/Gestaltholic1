// Separate, optional entry point. The published informational Worker remains the fallback.
import {handleRequest} from './worker.js';
import {isProductionOrigin} from './access.js';
import {authRoutes,productionAuthConfigured} from './auth.js';
import {copy} from './public-copy.js';
import {accountText,sections} from './google-copy.js';

const privateKeys=['PRODUCTION_ADMIN_ENABLED','PRODUCTION_BOOKING_ENABLED','PRODUCTION_EMAIL_ENABLED',
  'PRODUCTION_EMAIL_AUTH_ENABLED','PRODUCTION_NOTIFICATIONS_ENABLED'];
const authPaths=new Set(['/api/auth/status','/api/auth/google/start','/api/auth/google/callback','/api/auth/logout']);
const files=new Set(['/account/google-only.css','/account/google-only.js','/account/account.css']);
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
  'X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const esc=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const langOf=url=>['ka','en','ru'].includes(url.searchParams.get('lang'))?url.searchParams.get('lang'):'ka';
const themeButton="<button class=\"theme-switch\" type=\"button\" hidden aria-pressed=\"false\" aria-label=\"მუქი რეჟიმი\">\n<svg aria-hidden=\"true\" viewBox=\"0 0 24 24\" class=\"night-icon\"><path d=\"M20.8 13.8A9.1 9.1 0 0 1 10.2 3.2a9 9 0 1 0 10.6 10.6Z\"/></svg>\n<svg aria-hidden=\"true\" viewBox=\"0 0 24 24\" class=\"day-icon\"><circle cx=\"12\" cy=\"12\" r=\"4.45\"/><path d=\"M12 1.8v2.3m0 15.8v2.3M1.8 12h2.3m15.8 0h2.3M4.8 4.8l1.6 1.6m11.2 11.2 1.6 1.6M4.8 19.2l1.6-1.6M17.6 6.4l1.6-1.6\"/></svg>\n</button>";
function render(path,lang){
  const t=accountText[lang], c=copy[lang], account=path==='/account/';
  const kind=path.slice(1), title=account?t.title:c[kind];
  const link=(to,text)=>`<a href="${to}?lang=${lang}">${esc(text)}</a>`;
  const nav=`<nav class="account-links">${link('/',c.home)}${link('/services',c.services)}
    ${account?'':link('/account/',t.account)}${kind==='privacy'?'':link('/privacy',c.privacy)}${kind==='terms'?'':link('/terms',c.terms)}</nav>`;
  const body=account?`<section class="card"><span class="eyebrow">Gestaltholic</span><h1>${esc(title)}</h1>
    <div id="signin" hidden><p id="intro">${esc(t.intro)}</p>
    <a class="google" id="google" href="/api/auth/google/start">${esc(t.signIn)}</a></div>
    <div id="signed" hidden><p>${esc(t.signed)}</p><p id="identity" dir="auto"></p>
    <button id="logout" type="button">${esc(t.logout)}</button></div>
    <p id="status" role="status" aria-live="polite" data-error="${esc(t.error)}" data-failed="${esc(t.failed)}"
      data-logout-error="${esc(t.logoutError)}" data-logged-out="${esc(t.loggedOut)}" data-rate="${esc(t.rate)}">${esc(t.loading)}</p>
    <noscript>${esc(t.js)}</noscript><p class="quiet">${esc(t.session)}</p><p class="notice">${esc(t.note)}</p>${nav}</section>`
    :`<article class="policy"><h1>${esc(title)}</h1>
    ${sections(kind,lang).map(([h,p])=>`<section><h2>${esc(h)}</h2><p>${esc(p)}</p></section>`).join('')}
    <p><a href="mailto:gestaltholic@gmail.com">gestaltholic@gmail.com</a></p>${nav}</article>`;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${esc(title)} · Gestaltholic</title><script src="/appearance.js"></script><script src="/practice.js"></script>
    <link rel="stylesheet" href="/account/account.css"><link rel="stylesheet" href="/appearance.css"><link rel="stylesheet" href="/account/google-only.css">
    ${account?'<script defer src="/account/google-only.js"></script>':''}</head><body>
    <header><a class="brand" href="/?lang=${lang}"><span aria-hidden="true" class="brand-icon"></span>Gestaltholic</a>
    <div class="header-tools"><nav class="locale-options" aria-label="${esc(c.language)}">
    ${Object.entries({ka:'ქარ',en:'EN',ru:'RU'}).map(([code,name])=>`<a href="${path}?lang=${code}" lang="${code}"${code===lang?' aria-current="page"':''}>${name}</a>`).join('')}
    </nav>${themeButton}</div></header><main>${body}</main></body></html>`;
}

export async function googleRequest(request,env,googleFetcher){
  const url=new URL(request.url),path=url.pathname,lang=langOf(url);
  const reply=(status,body=null,extra={})=>new Response(request.method==='HEAD'?null:body,{status,headers:{...headers,...extra}});
  const html=body=>reply(200,body,{'Content-Type':'text/html; charset=utf-8'});
  if(env.ENVIRONMENT!=='production'||!isProductionOrigin(url.origin))return reply(503);
  // Never delegate a request with private features enabled.
  const base={...env,PRODUCTION_AUTH_ENABLED:'false'};
  for(const key of privateKeys)base[key]='false';
  const open=env.PRODUCTION_PUBLIC_SITE_ENABLED==='true'&&privateKeys.every(k=>env[k]==='false')&&productionAuthConfigured(env);
  if(!open)return handleRequest(request,base);
  if(authPaths.has(path)){
    if(path==='/api/auth/google/callback' && ['state','code'].some(k=>url.searchParams.getAll(k).length>1))return reply(400);
    try{
      const row=await env.DB.prepare("SELECT value FROM app_metadata WHERE key=?").bind('schema_version').first();
      if(row?.value!=='13')return reply(503);
    }catch{return reply(503);}
    return await authRoutes(request,env,googleFetcher) || reply(404);
  }
  if(path.startsWith('/api/auth/')||path==='/api/legal-document')return reply(404);
  if(!['GET','HEAD'].includes(request.method))return reply(405,null,{Allow:'GET, HEAD'});
  if(path==='/account'||path==='/account/index.html')return reply(308,null,{Location:'/account/'+(url.searchParams.has('lang')?'?lang='+lang:'')});
  if(files.has(path)){
    const asset=await env.ASSETS.fetch(request);
    if(!asset.ok||/text\/html/i.test(asset.headers.get('content-type')||''))return reply(404);
    return reply(200,asset.body,{'Content-Type':path.endsWith('.js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8'});
  }
  if(['/account/','/privacy','/terms'].includes(path)){
    if(url.searchParams.has('version')||url.searchParams.has('sha256'))return reply(404);
    return html(render(path,lang));
  }
  let response=await handleRequest(request,base);
  if(request.method==='GET'&&response.ok&&['/','/services','/services/','/services.html'].includes(path)){
    const original=await response.text();
    const afterContact='</a></nav>';
    if(original.split(afterContact).length!==2)return reply(503);
    response=html(original.replace(afterContact,`</a><a class="nav-link" href="/account/?lang=${lang}">${esc(accountText[lang].account)}</a></nav>`));
  }
  // Only the six canonical sitemap URLs are eligible for search results.
  if (env.PUBLIC_LEGAL_APPROVED === 'true' && response.status === 200 &&
      url.origin === 'https://gestaltholic.com' && (path === '/' || path === '/services') &&
      ['?lang=ka', '?lang=en', '?lang=ru'].includes(url.search) &&
      response.headers.get('Content-Type')?.startsWith('text/html')) {
    response.headers.delete('X-Robots-Tag');
  }
  return response;
}

export default {fetch(request,env){return googleRequest(request,env);},async scheduled(){}};

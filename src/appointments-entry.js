import {publicNews,image} from './news.js';
import {enhance} from "./discovery.js";
// Phase 11. Only the default handler is a Worker entry. Draft review runs in Node.
import {records,recordLink} from './records.js';
import {scheduleRequest} from './schedule-entry.js';
import {productionPublicHtml} from './public-site.js';
import {copy} from './public-copy.js';
import {accountText} from './google-copy.js';
import {isProductionOrigin} from './access.js';
import {productionAuthConfigured} from './auth.js';
import {handleRequest} from './worker.js';
import {bookingRoutes} from './booking.js';
import {LEGAL_DOCUMENT_VERSIONS,legalDocumentSnapshot} from './prelaunch.js';

const reads=new Set(['/api/booking/snapshot','/api/booking/slots','/api/booking/mine']);
const writes=new Set(['/api/booking/create','/api/booking/cancel','/api/booking/reschedule']);
const pages=new Set(['/booking','/booking/','/booking.html']);
const assets=new Set(['/booking-client.css','/booking-client.js']);
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const unavailable=()=>new Response(null,{status:503,headers:{'Cache-Control':'no-store'}});
export const finalDocuments=()=>['terms','privacy'].every(k=>/^[-a-z]+-v\d+$/.test(LEGAL_DOCUMENT_VERSIONS[k])&&!LEGAL_DOCUMENT_VERSIONS[k].includes('draft'));
export function configured(e){
  return e.ENVIRONMENT==='production'&&productionAuthConfigured(e)&&
    ['PUBLIC_SITE','AUTH','ADMIN','BOOKING'].every(k=>e['PRODUCTION_'+k+'_ENABLED']==='true')&&
    ['EMAIL','EMAIL_AUTH','NOTIFICATIONS'].every(k=>e['PRODUCTION_'+k+'_ENABLED']==='false')&&
    /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(e.ACCESS_ISSUER)&&
    /^[a-f0-9]{64}$/.test(e.ACCESS_AUDIENCE)&&!!e.ACCESS_ADMIN_EMAILS?.trim();
}
function html(response,body){
  const headers=new Headers(response.headers);
  headers.set('Cache-Control','private, no-store');
  headers.set('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  return new Response(body,{headers});
}
function documentPage(original,kind,lang){
  const doc=legalDocumentSnapshot(kind,lang);
  const sections=JSON.parse(doc.content).sections.map(([title,text])=>
    '<section><h2>'+esc(title)+'</h2><p>'+esc(text)+'</p></section>').join('');
  const start=original.indexOf('</h1>'),end=original.indexOf('<nav class="account-links">',start);
  if(start<0||end<0)throw Error('Missing policy shell');
  return original.slice(0,start+5)+'<p>'+esc(doc.version)+'</p>'+sections+
    '<p><a href="/booking?lang='+lang+'">'+esc(copy[lang].book)+'</a></p>'+original.slice(end);
}
// Exact customer allowlist. All admin, Google and other requests keep the Phase 10 router.
export async function appointmentRequest(request,...options){
  return enhance(request,await route(request,...options));
}
async function route(r,e,keys,google,mail=false,paused=false){
  const url=new URL(r.url),p=url.pathname;
  if(!isProductionOrigin(url.origin)||!configured(e))return unavailable();
  const lang=['ka','en','ru'].includes(url.searchParams.get('lang'))?url.searchParams.get('lang'):'ka';
  const t=copy[lang],book='<a href="/booking?lang='+lang+'">'+esc(t.book)+'</a>';
  try{
    if(e.PRODUCTION_NEWS_ENABLED==='true'){
      if(p.startsWith('/news-image/'))return await image(r,e,p.slice(12));
      if(['/admin/news','/admin/news.js','/admin/news/publish','/admin/news/remove'].includes(p))return await records(r,e,keys,lang);
    }
    if(['/admin/privacy','/admin/appointments','/admin/records.css','/admin/records.js'].includes(p)||p.startsWith('/admin/api/records/'))
      return await records(r,e,keys,lang,mail&&!paused);
    if(mail&&p==='/api/booking/preferences'){
      if(!['GET','POST'].includes(r.method))return new Response(null,{status:405});
      return await bookingRoutes(r,e,null,{bindPage:true,paused})||unavailable();
    }
    if(reads.has(p)||writes.has(p)){
      if(r.method!==(reads.has(p)?'GET':'POST'))return new Response(null,{status:405});
      return await bookingRoutes(r,e,null,{bindPage:true,mail})||unavailable();
    }
    if(p.startsWith('/api/booking/'))return new Response(null,{status:404});
    if(pages.has(p)||assets.has(p)){
      if(!['GET','HEAD'].includes(r.method))return new Response(null,{status:405});
      if(assets.has(p)){
        const asset=await handleRequest(new Request(url.origin+p),e);
        const type=p.endsWith('.css')?'text/css':'javascript';
        if(!asset.ok||!asset.headers.get('content-type')?.includes(type))return unavailable();
        return r.method==='HEAD'?new Response(null,{headers:asset.headers}):asset;
      }
      if((await e.DB.prepare("SELECT value FROM app_metadata WHERE key=?").bind('schema_version').first())?.value!=='13')return unavailable();
      const page=await handleRequest(new Request(url.origin+'/booking'),e);
      if(!page.ok)return unavailable();
      const docs=legalDocumentSnapshot('terms',lang).sha256+'.'+legalDocumentSnapshot('privacy',lang).sha256;
      const body=(await page.text()).replace('<html lang="ka">','<html lang="'+lang+'" data-docs="'+docs+'">')
        .replace('<script src="/appearance.js">','<script src="/practice.js"></script><script src="/appearance.js">')
        .replace(/<section class="panel" id="notificationPreferences"[\s\S]*?<\/section>/,mail?'$&':'')
        .replace('id="notificationPreferences"',paused?'id="notificationPreferences" data-paused="yes"':'id="notificationPreferences"')
        .replace(/<a href="\/admin\/"[^>]*><\/a>/,'');
      if(!body.includes('data-docs=')||body.includes('notificationPreferences')!==mail||/booking-server|adminNav|booking-optimistic/.test(body))return unavailable();
      return html(page,r.method==='HEAD'?null:body);
    }
    const base={...e,PRODUCTION_BOOKING_ENABLED:'false'};
    const res=await scheduleRequest(r,base,keys,google);
    if(r.method!=='GET'||res.status!==200||!res.headers.get('content-type')?.includes('text/html'))return res;
    if(['/','/index.html','/services','/services/','/services.html'].includes(p)){
      const body=productionPublicHtml(p==='/index.html'?new URL('/'+url.search,url):url,true).replaceAll('href="/booking.html"','href="/booking?lang='+lang+'"')
        .replace('</a></nav>','</a><a class="nav-link" href="/account/?lang='+lang+'">'+esc(accountText[lang].account)+'</a></nav>');
      return html(res,e.PRODUCTION_NEWS_ENABLED==='true'?await publicNews(body,e,lang):body);
    }
    if(p==='/account/')return html(res,(await res.text()).replace(esc(accountText[lang].note),book));
    if(p==='/terms'||p==='/privacy')return html(res,documentPage(await res.text(),p.slice(1),lang));
    if(p==='/admin/')return html(res,(await res.text()).replace('<nav>','<nav>'+recordLink(lang)).replace(/(\(UTC\+4\)) · [^<]+<\/p>/,'$1</p>'));
    return res;
  }catch{return unavailable();}
}
export default {
  fetch(r,e){return finalDocuments()?appointmentRequest(r,e):unavailable();},
  async scheduled(){}
};

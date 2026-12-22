import {editor,mutate,newsLink} from './news.js';
// Only called by the appointments candidate. The live schedule stays availability-only.
import {adminPrivacyPanel} from './admin-page.js';
import {LEGAL_DOCUMENT_VERSIONS} from './prelaunch.js';
const privacyNames=['მონაცემთა დაცვა','Privacy operations','Защита данных'];
function privacyPage(lang){
 const title=privacyNames[languages.indexOf(lang)];
 const head=page(lang).split('<main>')[0].replaceAll('/admin/appointments?lang=', '/admin/privacy?lang=').replace(/<title>.*?<\/title>/,'<title>'+title+'</title>');
 return head+'<main>'+recordLink(lang)+'<h1>'+title+'</h1>'+
  '<p><a href="/privacy?lang='+lang+'">'+LEGAL_DOCUMENT_VERSIONS.privacy+'</a> · <a href="/terms?lang='+lang+'">'+LEGAL_DOCUMENT_VERSIONS.terms+'</a></p>'+
  '<p id="status" role="status"></p>'+adminPrivacyPanel.replace(' hidden','').replace('<h2 data-t="privacyOperations"></h2>','')+'</main></body></html>';
}
import {current} from './auth.js';
import {matchesAdmin,verifyAccess} from './access.js';
import {bookingRoutes} from './booking.js';
import {schedulePage} from './schedule-page.js';

const titles=['ჯავშნები','Appointments','Записи'];
const languages=['ka','en','ru'];
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff',
 'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const reply=(status,body=null,type='text/plain')=>new Response(body,{status,headers:{...headers,'Content-Type':type+'; charset=utf-8'}});
export function recordLink(lang){
 return '<a href="/admin/appointments?lang='+lang+'">'+titles[languages.indexOf(lang)]+'</a>';
}
function page(lang){
 const shell=schedulePage(lang);
 const i=languages.indexOf(lang);
 const title=titles[i];
 const label=key=>'<span data-key="'+key+'"></span>';
 const select=(id,keys)=>'<label>'+label(id)+'<select id="'+id+'">'+keys.map(key=>'<option data-key="'+key+'" value="'+key+'"></option>').join('')+'</select></label>';
 return shell.slice(0,shell.indexOf('<main>')).replace(/<title>.*?<\/title>/,'<title>'+title+' · Gestaltholic</title>')
  .replaceAll('/admin/?lang=', '/admin/appointments?lang=')
  .replace('/admin/calendar.js','/admin/records.js')
  .replace('</head>','<link rel="stylesheet" href="/admin/records.css"></head>')+
  `<main><div class="top"><div><a href="/admin/?lang=${lang}">← ${label('schedule')}</a> · <a href="/admin/privacy?lang=${lang}">${privacyNames[i]}</a>
  <h1>${title}</h1><p>${label('zone')}</p></div><button id="refresh">${label('refresh')}</button></div>
  <p id="status" role="status" aria-live="polite"></p>
  <section class="panel"><form id="filters">
  ${select('period',['future','past','day','week','month'])}
  <label>${label('anchor')}<input type="date" id="anchor" required disabled></label>
  ${select('kind',['all','individual','couples','group'])}
  ${select('state',['all','booked','cancelled','ended','missed'])}
  </form><div id="summary"></div><div id="rows"></div>
  <div class="bar" id="pager" hidden><button id="older">${label('prev')}</button><span id="number"></span><button id="more">${label('next')}</button></div>
  </section></main>`+shell.slice(shell.indexOf('<div hidden id="labels">')).replace('</main>','');
}
const api=new Map([['list','GET'],['cancel','POST'],['reschedule','POST'],['no-show','POST'],['resolve','POST']]);
for(const name of ['requests','audit','retention','retention-review'])api.set('privacy/'+name,'GET');
for(const name of ['export','deletion-requests','deletion-requests/review'])api.set('privacy/'+name,'POST');
export async function records(r,e,keys,lang,mail=false){
 const u=new URL(r.url),p=u.pathname;
 const action=p.startsWith('/admin/api/records/')?p.slice('/admin/api/records/'.length):null;
 if(action!==null&&!api.has(action))return reply(404);
 const news=e.PRODUCTION_NEWS_ENABLED==='true';
 const write=news&&['/admin/news/publish','/admin/news/remove'].includes(p);
 if(r.method!==(write?'POST':api.get(action)||'GET'))return reply(405);
 let identity;
 try{identity=await verifyAccess(r,e,keys);}catch{return reply(403);}
 if((await e.DB.prepare('SELECT value FROM app_metadata WHERE key=?').bind('schema_version').first())?.value!=='13')return reply(503);
 const user=await current(r,e);
 if(!matchesAdmin(identity,user)||!await e.DB.prepare('SELECT 1 FROM auth_google WHERE user_id=?').bind(user.id).first())return reply(403);
 if(write)return mutate(r,e,p.split('/').pop(),reply);
 if(news&&p==='/admin/news')return reply(200,await editor(page(lang),e,lang,recordLink(lang)),'text/html');
 if(action){
  u.pathname='/api/booking/admin/'+action;
  return await bookingRoutes(new Request(u.href,r),e,identity,{management:true})||reply(404);
 }
 if(p==='/admin/privacy')return reply(200,privacyPage(lang),'text/html');
 if(p==='/admin/appointments')return reply(200,page(lang).replace('<h1>',news?newsLink(lang)+'<h1>':'<h1>').replace('<main>',mail?'<main data-mail>':'<main>'),'text/html');
 if(!(news&&p==='/admin/news.js')&&!['/admin/records.css','/admin/records.js'].includes(p))return reply(404);
 const type=p.endsWith('.css')?'text/css':'text/javascript';
 const file=await e.ASSETS.fetch(new Request(u.origin+p.slice(6)));
 if(file.status!==200||!file.headers.get('Content-Type')?.includes(type.slice(5)))return reply(404);
 return reply(200,file.body,type);
}

import {googleRequest} from './google-entry.js';
import {isProductionOrigin,verifyAccess,matchesAdmin,isAdminPath,isAdminAssetPath} from './access.js';
import {productionAuthConfigured,authRoutes,current} from './auth.js';
import {scheduleRoutes} from './booking.js';
import {schedulePage} from './schedule-page.js';

const locked=['PRODUCTION_BOOKING_ENABLED','PRODUCTION_EMAIL_ENABLED',
  'PRODUCTION_EMAIL_AUTH_ENABLED','PRODUCTION_NOTIFICATIONS_ENABLED'];
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const assets=new Map([['/admin/calendar.js','text/javascript'],['/admin/calendar.css','text/css']]);

export async function scheduleRequest(request,env,accessFetcher,googleFetcher){
  const url=new URL(request.url),path=url.pathname;
  const reply=(status,body=null,extra={})=>new Response(request.method==='HEAD'?null:body,{status,headers:{...headers,...extra}});
  if(!isProductionOrigin(url.origin)||env.ENVIRONMENT!=='production')return reply(503);
  const ready=env.PRODUCTION_ADMIN_ENABLED==='true'&&env.PRODUCTION_PUBLIC_SITE_ENABLED==='true'&&
    productionAuthConfigured(env)&&locked.every(k=>env[k]==='false');
  const admin=isAdminPath(path)||isAdminAssetPath(path);
  const callback=path==='/api/auth/google/callback';
  if(!admin&&(!callback||!ready)){
    return googleRequest(request,{...env,PRODUCTION_ADMIN_ENABLED:'false'},googleFetcher);
  }
  if(!ready)return reply(503);
  const page=path==='/admin/'||path==='/admin';
  const api=path.startsWith('/admin/api/');
  if(admin&&!page&&!api&&!assets.has(path))return reply(404);
  if(admin&&!api&&!['GET','HEAD'].includes(request.method))return reply(405,null,{Allow:'GET, HEAD'});
  let identity;
  if(admin){
    try{identity=await verifyAccess(request,env,accessFetcher);}
    catch{return reply(403,'Administrator access required.');}
  }
  try{
    const schema=await env.DB.prepare('SELECT value FROM app_metadata WHERE key=?').bind('schema_version').first();
    if(schema?.value!=='13')return reply(503);
    // The callback needs the real admin gate to admit an already-linked admin.
    // It never grants an administrator role or serves any protected data.
    if(callback){
      if(['state','code'].some(k=>url.searchParams.getAll(k).length>1))return reply(400);
      return await authRoutes(request,env,googleFetcher)||reply(404);
    }
    const user=await current(request,env);
    if(!user&&page)return reply(303,null,{Location:'/account/'});
    if(!matchesAdmin(identity,user))return reply(user?403:401,'Administrator sign-in required.');
    const linked=await env.DB.prepare('SELECT 1 AS linked FROM auth_google WHERE user_id=?').bind(user.id).first();
    if(!linked)return reply(403);
    if(api)return await scheduleRoutes(request,env,identity);
    if(page){
      if(path==='/admin')return reply(308,null,{Location:'/admin/'+url.search});
      return reply(200,schedulePage(url.searchParams.get('lang')),{'Content-Type':'text/html; charset=utf-8'});
    }
    const type=assets.get(path);
    const file=await env.ASSETS.fetch(new Request(url.origin+'/schedule-'+path.split('/').pop()));
    if(!file.ok||!file.headers.get('content-type')?.includes(type.slice(5)))return reply(404);
    return reply(200,file.body,{'Content-Type':type+'; charset=utf-8'});
  }catch{return reply(503);}
}
export default {fetch(request,env){return scheduleRequest(request,env);},async scheduled(){}};

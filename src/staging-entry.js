import {verifyAccess} from './access.js';

const reply=(status,body=null)=>new Response(body,{status,headers:{
 'Content-Type':'application/json','Cache-Control':'private, no-store',
 'X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff',
 'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"
}});

// Read-only infrastructure check. No application routes or user records.
export async function stagingCheck(request,env,keys){
 const url=new URL(request.url);
 if(env?.ENVIRONMENT!=='staging'||url.origin!=='https://staging.gestaltholic.com'||
    request.method!=='GET'||url.pathname!=='/status'||url.search)return reply(404);
 try{
  await verifyAccess(request,{
   ACCESS_ISSUER:env.STAGING_ACCESS_ISSUER,
   ACCESS_AUDIENCE:env.STAGING_ACCESS_AUDIENCE,
   ACCESS_ADMIN_EMAILS:env.STAGING_ACCESS_EMAILS
  },keys);
 }catch{return reply(403);}
 try{
  const row=await env.DB.prepare("SELECT value FROM app_metadata WHERE key=?").bind('schema_version').first();
  if(row?.value!=='13')return reply(503);
  await env.DB.prepare('SELECT id,day,category,translations,photo FROM practice_news LIMIT 0').bind().all();
  await env.MEDIA.head('staging-check/connectivity');
  return reply(200,JSON.stringify({schema:13,newsTable:true,r2Head:true}));
 }catch{return reply(503);}
}
import {appointmentRequest} from '../.staging-app/appointments-entry.js';

export async function stagingRequest(request,env,keys,google){
 const url=new URL(request.url);
 if(url.pathname==='/status')return stagingCheck(request,env,keys);
 if(env?.ENVIRONMENT!=='staging'||url.origin!=='https://staging.gestaltholic.com')return reply(404);
 const access={
  ACCESS_ISSUER:env.STAGING_ACCESS_ISSUER,
  ACCESS_AUDIENCE:env.STAGING_ACCESS_AUDIENCE,
  ACCESS_ADMIN_EMAILS:env.STAGING_ACCESS_EMAILS
 };
 try{await verifyAccess(request,access,keys);}catch{return reply(403);}
 const testUsers=new Set((env.STAGING_TEST_EMAILS||'').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean));
 if(!testUsers.size||!env.STAGING_GOOGLE_CLIENT_ID?.trim()||!env.STAGING_GOOGLE_CLIENT_SECRET?.trim()||
    !(env.STAGING_RATE_LIMIT_SECRET?.trim().length>=32))return reply(503);
 // Use the hardened router contract with staging bindings only. Never spread Worker secrets.
 const settings={
  ...access,testUsers,DB:env.DB,ASSETS:env.ASSETS,MEDIA:env.MEDIA,
  GOOGLE_CLIENT_ID:env.STAGING_GOOGLE_CLIENT_ID,GOOGLE_CLIENT_SECRET:env.STAGING_GOOGLE_CLIENT_SECRET,
  AUTH_RATE_LIMIT_SECRET:env.STAGING_RATE_LIMIT_SECRET,
  ENVIRONMENT:'production',PUBLIC_LEGAL_APPROVED:'true',PRODUCTION_PUBLIC_SITE_ENABLED:'true',
  PRODUCTION_ADMIN_ENABLED:'true',PRODUCTION_AUTH_ENABLED:'true',PRODUCTION_BOOKING_ENABLED:'true',
  PRODUCTION_EMAIL_ENABLED:'false',PRODUCTION_EMAIL_AUTH_ENABLED:'false',PRODUCTION_NOTIFICATIONS_ENABLED:'false'
 };
 try{
  const res=await appointmentRequest(request,settings,keys,google);
  const out=new Response(res.body,res);
  out.headers.set('Cache-Control','private, no-store');
  out.headers.set('X-Robots-Tag','noindex, nofollow');
  if(request.method==='GET'&&out.ok&&out.headers.get('Content-Type')?.includes('text/html')){
   const body=(await out.text()).replace(/<body[^>]*>/i,'$&<aside role="note">STAGING · Test accounts only · Fictional appointments · Draft terms · No email</aside>');
   for(const key of ['Content-Length','ETag','Content-Encoding'])out.headers.delete(key);
   return new Response(body,out);
  }
  return out;
 }catch{return reply(503);}
}
export default {fetch(request,env){return stagingRequest(request,env);}};

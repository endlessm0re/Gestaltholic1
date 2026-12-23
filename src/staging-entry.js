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
export default {fetch(request,env){return stagingCheck(request,env);}};

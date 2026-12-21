// Node only. SQLite in memory and synthetic sessions, no provider or external network.
import {readFileSync} from 'node:fs';
import {scheduleFixture} from './schedule-fixture.mjs';
import {appointmentRequest} from '../src/appointments-entry.js';
import {legalDocumentSnapshot} from '../src/prelaunch.js';

export async function appointmentFixture(router=appointmentRequest){
  const {env,sql,send}=await scheduleFixture(router);
  env.PRODUCTION_BOOKING_ENABLED='true';
  const assets=env.ASSETS;
  env.ASSETS={fetch(r){
    const path=new URL(r.url).pathname;
    if(!['/booking.html','/booking-client.js','/booking-client.css','/account/account.css','/account/google-only.js','/account/google-only.css'].includes(path))return assets.fetch(r);
    const type=path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html';
    return new Response(readFileSync(new URL('../public'+path,import.meta.url)),{headers:{'Content-Type':type}});
  }};
  const now=Math.floor(Date.now()/1000);
  async function customer(id){
    const value=crypto.randomUUID().replaceAll('-','').repeat(2);
    const digest=Buffer.from(await crypto.subtle.digest('SHA-256',Buffer.from(value))).toString('hex');
    sql.prepare("INSERT INTO auth_users(id,email,role,created_at) VALUES(?,?,'customer',?)").run(id,id+'@preview.local',now);
    sql.prepare('INSERT INTO auth_google VALUES(?,?,?)').run(id,id,now);
    sql.prepare('INSERT INTO auth_sessions VALUES(?,?,?)').run(digest,id,now+43200);
    return (path,data,options={})=>send(path,data,{...options,headers:{
      Cookie:'__Host-gest_session='+value,'Cf-Access-Jwt-Assertion':'',...options.headers}});
  }
  const start=Math.ceil(now/86400)*86400+2*86400+6*3600;
  for(const [i,modality] of ['individual','individual','couples','group'].entries()){
    const res=await send('/admin/api/create-slot',{starts_at:start+i*5400,modality,
      format:i===2?'offline':'online',session_language:i===2?'ru':'ka'});
    if(res.status!==201)throw Error('Seed failed '+res.status);
  }
  return {env,sql,send,alice:await customer('alice'),bob:await customer('bob')};
}
export function pageHeaders(id,lang='en'){
  return {'X-Booking-Account':id,'X-Booking-Documents':['terms','privacy'].map(k=>legalDocumentSnapshot(k,lang).sha256).join('.')};
}

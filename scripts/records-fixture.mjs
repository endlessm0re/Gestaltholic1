import {appointmentFixture,pageHeaders} from './appointment-fixture.mjs';
import {readFileSync} from 'node:fs';

export async function recordsFixture(){
 const f=await appointmentFixture(),{alice,bob,env,sql}=f;
 const assets=env.ASSETS;
 env.ASSETS={fetch(r){
  const p=new URL(r.url).pathname;
  if(!['/records.js','/records.css'].includes(p))return assets.fetch(r);
  return new Response(readFileSync(new URL('../public'+p,import.meta.url)),{headers:{'Content-Type':p.endsWith('js')?'text/javascript':'text/css'}});
 }};
 const {slots}=await (await alice('/api/booking/snapshot')).json();
 for(const [send,id,index] of [[alice,'alice',0],[alice,'alice',3],[bob,'bob',3]]){
  const r=await send('/api/booking/create',{slot_id:slots[index].id,terms_language:'en',accept_terms:true,confirm_adult:true},{headers:pageHeaders(id)});
  if(r.status!==201)throw Error('Fixture booking failed');
 }
 const start=slots[0].starts_at-7*86400;
 sql.prepare("INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open,created_at) VALUES('past',?,?,'ka',0,?)").run(start,start+3600,start-1000);
 sql.prepare("INSERT INTO appointments(id,user_id,slot_id,created_at,updated_at,policy_version) VALUES('past-one','bob','past',?,?,'local-preview-v1')").run(start-1000,start-1000);
 return {...f,slots};
}

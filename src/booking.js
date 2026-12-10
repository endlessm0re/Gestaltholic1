import { listNotifications, processDueNotifications } from './notifications.js';
import { current } from './auth.js';
const origins=new Set(['http://127.0.0.1:8787','http://localhost:8787']);
const now=()=>Math.floor(Date.now()/1000);
const horizon=90*86400;
const query=(e,s,...a)=>e.DB.prepare(s).bind(...a);
const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
const fail=(error,status=400)=>response({error},status);
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(x);
const fields='s.id,s.starts_at,s.ends_at,s.session_language,s.modality,s.format';
const available=`s.is_open=1 AND s.starts_at>? AND s.starts_at<=? AND NOT EXISTS (SELECT 1 FROM appointments a JOIN appointment_slots t ON t.id=a.slot_id WHERE a.status='booked' AND t.starts_at<s.ends_at AND t.ends_at>s.starts_at)`;
const detail=`a.id,a.status,a.created_at,a.updated_at,s.id AS slot_id,s.starts_at,s.ends_at,s.session_language,s.modality,s.format`;
async function all(e,s,...a){return (await query(e,s,...a).all()).results;}
async function body(r,u){if(r.headers.get('Origin')!==u.origin||r.headers.get('Content-Type')?.split(';')[0]!=='application/json')return null;const t=await r.text();if(t.length>2048)return null;try{const x=JSON.parse(t);return x&&typeof x==='object'&&!Array.isArray(x)?x:null;}catch{return null;}}
const exact=(b,keys)=>Object.keys(b).length===keys.length&&keys.every(k=>Object.hasOwn(b,k));
export async function bookingRoutes(r,e){
 const u=new URL(r.url),p=u.pathname;
 if(e.ENVIRONMENT!=='local'||!origins.has(u.origin)||!p.startsWith('/api/booking/'))return null;
 const t=now();
 try{
  if(p==='/api/booking/slots'&&r.method==='GET')return response({slots:await all(e,`SELECT ${fields} FROM appointment_slots s WHERE ${available} ORDER BY s.starts_at LIMIT 1000`,t,t+horizon)});
  const user=await current(r,e);if(!user)return fail('signin',401);
  // A deliberate test-only gate. Do not collect real patient information.
  if(!user.email.endsWith('@example.test'))return fail('fictional_account',403);
  const admin=p.startsWith('/api/booking/admin/');if(admin&&user.role!=='admin')return fail('forbidden',403);
  if(r.method==='GET'){
   if(p==='/api/booking/mine')return response({appointments:await all(e,`SELECT ${detail} FROM appointments a JOIN appointment_slots s ON s.id=a.slot_id WHERE a.user_id=? ORDER BY s.starts_at DESC LIMIT 200`,user.id)});
   if(p==='/api/booking/admin/notifications')return response({notifications:await listNotifications(e)});
   if(p==='/api/booking/admin/slots')return response({slots:await all(e,`SELECT ${fields},s.is_open,EXISTS(SELECT 1 FROM appointments a WHERE a.slot_id=s.id AND a.status='booked') AS booked FROM appointment_slots s WHERE s.starts_at>? ORDER BY s.starts_at LIMIT 1000`,t)});
   if(p==='/api/booking/admin/appointments')return response({appointments:await all(e,`SELECT ${detail},u.email FROM appointments a JOIN appointment_slots s ON s.id=a.slot_id JOIN auth_users u ON u.id=a.user_id ORDER BY s.starts_at DESC LIMIT 500`)});
   return fail('not_found',404);
  }
  if(r.method!=='POST')return fail('method',405);
  const b=await body(r,u);if(!b)return fail('bad_request',403);
  if(p==='/api/booking/admin/process-notifications'){
   if(!exact(b,[])&&!exact(b,['as_of']))return fail('bad_request');
   const asOf=b.as_of??t;if(!Number.isSafeInteger(asOf)||asOf<t||asOf>t+horizon)return fail('bad_request');
   await processDueNotifications(e,asOf);return response({ok:true});
  }
  if(p==='/api/booking/admin/create-range'){
   if(!exact(b,['starts_at','count','session_language','modality','format'])||!Number.isSafeInteger(b.starts_at)||!Number.isInteger(b.count)||b.count<1||b.count>12||b.starts_at<=t||b.starts_at+(b.count-1)*3600>t+horizon||b.starts_at%900!==0||!['ka','ru'].includes(b.session_language)||!['individual','couples'].includes(b.modality)||!['online','offline'].includes(b.format))return fail('invalid_slot');
   // The entire range is one statement: any overlap aborts every insert. 72 parameters at most.
   const args=[];for(let i=0;i<b.count;i++){const start=b.starts_at+i*3600;args.push(crypto.randomUUID(),start,start+3600,b.session_language,b.modality,b.format);}
   await query(e,`INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,modality,format,is_open) VALUES ${Array(b.count).fill('(?,?,?,?,?,?,1)').join(',')}`, ...args).run();
   return response({count:b.count},201);
  }
  if(p==='/api/booking/admin/create-slot'){
   if(!exact(b,['starts_at','session_language','modality','format'])||!Number.isSafeInteger(b.starts_at)||b.starts_at<=t||b.starts_at>t+horizon||b.starts_at%900!==0||!['ka','ru'].includes(b.session_language)||!['individual','couples'].includes(b.modality)||!['online','offline'].includes(b.format))return fail('invalid_slot');
   // Atomic insert; overlap trigger is the database-level backstop.
   const id=crypto.randomUUID();const row=await query(e,`INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open,modality,format) SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM appointment_slots WHERE starts_at<? AND ends_at>?) RETURNING id`,id,b.starts_at,b.starts_at+3600,b.session_language,1,b.modality,b.format,b.starts_at+3600,b.starts_at).first();
   return row?response({id},201):fail('conflict',409);
  }
  if(p==='/api/booking/admin/slot-status'){
   if(!exact(b,['slot_id','is_open'])||!validId(b.slot_id)||typeof b.is_open!=='boolean')return fail('invalid_slot');
   const row=await query(e,`UPDATE appointment_slots SET is_open=? WHERE id=? AND starts_at>? AND NOT EXISTS(SELECT 1 FROM appointments WHERE slot_id=appointment_slots.id AND status='booked') RETURNING id`,Number(b.is_open),b.slot_id,t).first();return row?response({ok:true}):fail('conflict',409);
  }
  if(p==='/api/booking/create'){
   if((!exact(b,['slot_id','accept_test_terms'])&&!exact(b,['slot_id','accept_test_terms','notification_language']))||('notification_language' in b&&!['ka','en','ru'].includes(b.notification_language))||!validId(b.slot_id)||b.accept_test_terms!==true)return fail('invalid_booking');
   const id=crypto.randomUUID();const row=await query(e,`INSERT INTO appointments(id,user_id,slot_id,created_at,updated_at,policy_version,notification_language) SELECT ?,?,s.id,?,?,'local-preview-v1',? FROM appointment_slots s WHERE s.id=? AND ${available} RETURNING id`,id,user.id,t,t,b.notification_language??'en',b.slot_id,t,t+horizon).first();return row?response({id},201):fail('conflict',409);
  }
  if(p==='/api/booking/cancel'||p==='/api/booking/admin/cancel'){
   if(!exact(b,['appointment_id'])||!validId(b.appointment_id))return fail('invalid_booking');
   const row=await query(e,`UPDATE appointments SET status='cancelled',updated_at=? WHERE id=? AND status='booked' AND ${admin?'1=1':'user_id=?'} AND EXISTS(SELECT 1 FROM appointment_slots s WHERE s.id=appointments.slot_id AND s.starts_at>?) RETURNING id`,t,b.appointment_id,...(admin?[]:[user.id]),t).first();return row?response({ok:true}):fail('conflict',409);
  }
  if(p==='/api/booking/reschedule'||p==='/api/booking/admin/reschedule'){
   if(!exact(b,['appointment_id','slot_id'])||!validId(b.appointment_id)||!validId(b.slot_id))return fail('invalid_booking');
   const row=await query(e,`UPDATE appointments SET slot_id=?,updated_at=? WHERE id=? AND ${admin?"EXISTS(SELECT 1 FROM auth_users u WHERE u.id=appointments.user_id AND substr(u.email,-13)='@example.test' AND u.disabled=0)":'user_id=?'} AND status='booked' AND EXISTS(SELECT 1 FROM appointment_slots old WHERE old.id=appointments.slot_id AND old.starts_at>?) AND EXISTS(SELECT 1 FROM appointment_slots s WHERE s.id=? AND ${available} AND EXISTS(SELECT 1 FROM appointment_slots old WHERE old.id=appointments.slot_id AND old.modality=s.modality AND old.format=s.format AND old.session_language=s.session_language)) RETURNING id`,b.slot_id,t,b.appointment_id,...(admin?[]:[user.id]),t,b.slot_id,t,t+horizon).first();return row?response({ok:true}):fail('conflict',409);
  }
  return fail('not_found',404);
 }catch(err){if(/slot_overlap|appointment_overlap|UNIQUE constraint failed: appointments.slot_id/.test(String(err?.message)))return fail('conflict',409);console.warn('[Gestaltholic booking] local request failed');return fail('unavailable',503);}
}

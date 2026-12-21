import { listNotifications, processDueNotifications, previewMessage, notificationSelect } from './notifications.js';
import { allowBookingRate, current, productionAdminGateOpen, productionAuthConfigured, productionBookingGateOpen, publicUser } from './auth.js';
import { isProductionOrigin, matchesAdmin } from './access.js';
import { LEGAL_DOCUMENT_VERSIONS, legalDocumentSnapshot, legalDocumentContent } from './prelaunch.js';
import { privacyAdminRoutes } from './privacy-admin.js';
const origins=new Set(['http://127.0.0.1:8787','http://localhost:8787']);
const now=()=>Math.floor(Date.now()/1000);
const horizon=90*86400;
const query=(e,s,...a)=>e.DB.prepare(s).bind(...a);
const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
const fail=(error,status=400)=>response({error},status);
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(x);
const validDay=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isSafeInteger(Date.parse(x+'T00:00:00Z'))&&new Date(Date.parse(x+'T00:00:00Z')).toISOString().slice(0,10)===x;
const dayStart=x=>Date.parse(x+'T00:00:00+04:00')/1000;
const serviceType="CASE WHEN s.is_group=1 THEN 'group' ELSE s.modality END";
const participantCount="(SELECT COUNT(*) FROM appointments a WHERE a.slot_id=s.id AND a.status='booked')";
const fields=`s.id,s.starts_at,s.ends_at,s.session_language,${serviceType} AS modality,s.format,
 CASE WHEN s.is_group=1 THEN 8 ELSE 1 END AS capacity,${participantCount} AS participant_count`;
const isNotBlocked=`NOT EXISTS (SELECT 1 FROM appointment_date_blocks d WHERE d.blocked_date=date(s.starts_at,'unixepoch','+4 hours'))`;
const available=`s.is_open=1 AND ${isNotBlocked} AND s.starts_at>? AND s.starts_at<=? AND ((s.is_group=1 AND ${participantCount}<8) OR (s.is_group=0 AND NOT EXISTS (SELECT 1 FROM appointments a JOIN appointment_slots t ON t.id=a.slot_id WHERE a.status='booked' AND t.starts_at<s.ends_at AND t.ends_at>s.starts_at)))`;
const detail=`a.id,CASE WHEN a.no_show_at IS NOT NULL THEN 'no_show' ELSE a.status END AS status,
 a.created_at,a.updated_at,s.id AS slot_id,s.starts_at,s.ends_at,s.session_language,
 ${serviceType} AS modality,s.format,CASE WHEN s.is_group=1 THEN 8 ELSE 1 END AS capacity,
 ${participantCount} AS participant_count,a.fee_payable_gel,a.fee_payable_reason,a.no_show_at,a.resolution,a.resolution_at`;
const adminSlots=`SELECT ${fields},s.is_open,EXISTS(SELECT 1 FROM appointments a WHERE a.slot_id=s.id AND a.status='booked') AS booked,EXISTS(SELECT 1 FROM appointment_date_blocks d WHERE d.blocked_date=date(s.starts_at,'unixepoch','+4 hours')) AS is_blocked FROM appointment_slots s`;
const adminAppointments=`SELECT * FROM (
 SELECT ${detail},u.email FROM appointments a JOIN appointment_slots s ON s.id=a.slot_id JOIN auth_users u ON u.id=a.user_id
 WHERE s.starts_at>=? ORDER BY s.starts_at ASC LIMIT 500
) UNION ALL SELECT * FROM (
 SELECT ${detail},u.email FROM appointments a JOIN appointment_slots s ON s.id=a.slot_id JOIN auth_users u ON u.id=a.user_id
 WHERE s.starts_at<? ORDER BY s.starts_at DESC LIMIT 500
) ORDER BY starts_at DESC`;
async function all(e,s,...a){return (await query(e,s,...a).all()).results;}
async function body(r,u){if(r.headers.get('Origin')!==u.origin||r.headers.get('Content-Type')?.split(';')[0]!=='application/json')return null;const t=await r.text();if(t.length>2048)return null;try{const x=JSON.parse(t);return x&&typeof x==='object'&&!Array.isArray(x)?x:null;}catch{return null;}}
const exact=(b,keys)=>Object.keys(b).length===keys.length&&keys.every(k=>Object.hasOwn(b,k));
export async function bookingRoutes(r,e,accessIdentity=null,{bindPage=false,management=false,mail=false,paused=false}={}){
 const u=new URL(r.url),p=u.pathname;
 const local=e.ENVIRONMENT==='local'&&origins.has(u.origin);
 const production=e.ENVIRONMENT==='production'&&isProductionOrigin(u.origin)&&productionBookingGateOpen(e)&&productionAuthConfigured(e);
 if((!local&&!production)||!p.startsWith('/api/booking/'))return null;
 const admin=p==='/api/booking/admin'||p.startsWith('/api/booking/admin/');
 const productionAdmin=production&&productionAdminGateOpen(e)&&!!accessIdentity;
 if(production&&admin&&!productionAdmin)return fail('forbidden',403);
 const t=now();
 try{
  if(production&&!await allowBookingRate(e,r,'requests',null,120,60))return fail('rate_limited',429);
  if(production&&(await query(e,"SELECT value FROM app_metadata WHERE key='schema_version'").first())?.value!=='13')return fail('unavailable',503);
  if((local||production)&&p==='/api/booking/slots'&&r.method==='GET')return response({slots:await all(e,`SELECT ${fields} FROM appointment_slots s WHERE ${available} ORDER BY s.starts_at LIMIT 1000`,t,t+horizon)});
  if((local||production)&&p==='/api/booking/snapshot'&&r.method==='GET'){
   const user=await current(r,e);
   const statements=[query(e,`SELECT ${fields} FROM appointment_slots s WHERE ${available} ORDER BY s.starts_at LIMIT 1000`,t,t+horizon)];
   const allowed=local?user?.email.endsWith('@example.test'):user?.role==='customer';
   if(allowed)statements.push(query(e,`SELECT ${detail} FROM appointments a JOIN appointment_slots s ON s.id=a.slot_id WHERE a.user_id=? ORDER BY s.starts_at DESC LIMIT 200`,user.id));
   if(mail&&allowed)statements.push(query(e,'SELECT email_enabled,reminders_enabled,language FROM appointment_notification_preferences WHERE user_id=?',user.id));
   const results=await e.DB.batch(statements);
   return response({environment:local?'local':'production',user:publicUser(user),slots:results[0].results,appointments:allowed?results[1].results:[],notifications:[],blockedDates:[],...(mail&&allowed?{preferences:results[2].results[0]??null}:{})});
  }
  const user=await current(r,e);
  if(!user)return fail('signin',401);
  if(production&&admin&&!matchesAdmin(accessIdentity,user))return fail('forbidden',403);
  if(local&&!user.email.endsWith('@example.test'))return fail('fictional_account',403);
  if(production&&!admin&&user.role!=='customer')return fail('forbidden',403);
  if(admin&&user.role!=='admin')return fail('forbidden',403);
  if(production&&!admin&&p==='/api/booking/preferences'&&r.method==='GET'){
   const preferences=await query(e,`SELECT email_enabled,reminders_enabled,language FROM appointment_notification_preferences WHERE user_id=?`,user.id).first();
   return response({preferences:preferences||{email_enabled:0,reminders_enabled:0,language:'en'}});
  }
  if(production&&r.method==='POST'){
   const action=admin?'admin-mutations':'customer-mutations';
   const maxPerIp=admin?120:20,maxPerUser=admin?120:10,window=admin?60:3600;
   if(!await allowBookingRate(e,r,action,null,maxPerIp,window)||
      !await allowBookingRate(e,r,action,user.id,maxPerUser,window))return fail('rate_limited',429);
  }
  if(admin&&p.startsWith('/api/booking/admin/privacy/'))return privacyAdminRoutes(r,e,user);
  // One session check and one D1 batch per screen, independent of row count.
  // All private results remain no-store; authorization is never cached.
  if(production&&(p==='/api/booking/admin/process-notifications'||p==='/api/booking/admin/notifications'))return fail('unavailable',503);
  if(r.method==='GET'){
   if(management&&production&&admin&&p==='/api/booking/admin/list')return await recordPage(e,u,t);
   if(p==='/api/booking/admin/snapshot'){
     const statements=[
      query(e,`${adminSlots} WHERE s.starts_at>? ORDER BY s.starts_at LIMIT 1000`,t),
      query(e,adminAppointments,t,t)
     ];
     if(local)statements.push(query(e,notificationSelect));
     statements.push(query(e,'SELECT blocked_date FROM appointment_date_blocks ORDER BY blocked_date DESC LIMIT 500'));
     const results=await e.DB.batch(statements),sl=results[0],ap=results[1],bd=results[local?3:2];
     const notifications=local?results[2].results.map(n=>({...n,...previewMessage(n)})):[];
     return response({environment:local?'local':'production',user:publicUser(user),slots:sl.results,appointments:ap.results,notifications,blockedDates:bd.results.map(row=>row.blocked_date)});
   }
   if(p==='/api/booking/mine')return response({appointments:await all(e,`SELECT ${detail} FROM appointments a JOIN appointment_slots s ON s.id=a.slot_id WHERE a.user_id=? ORDER BY s.starts_at DESC LIMIT 200`,user.id)});
   if(p==='/api/booking/admin/notifications')return response({notifications:await listNotifications(e)});
   if(p==='/api/booking/admin/slots')return response({slots:await all(e,`${adminSlots} WHERE s.starts_at>? ORDER BY s.starts_at LIMIT 1000`,t)});
   if(p==='/api/booking/admin/appointments')return response({appointments:await all(e,adminAppointments,t,t)});
   return fail('not_found',404);
  }
  if(r.method!=='POST')return fail('method',405);
  const b=await body(r,u);if(!b)return fail('bad_request',403);
  // Compare the displayed slot in the same SQL statement as each change.
  const guarded=management&&production&&admin;
  const guard=guarded?' AND slot_id=?':'';
  const expected=guarded?[r.headers.get('X-Current-Slot')]:[];
  if(guarded&&!validId(expected[0]??''))return fail('invalid_booking');
  if(bindPage&&production&&!admin){
   if(r.headers.get('X-Booking-Account')!==user.id)return fail('signin',401);
   if(p==='/api/booking/create'){
    const l=b.terms_language;
    if(!['ka','en','ru'].includes(l))return fail('invalid_booking');
    const expected=legalDocumentSnapshot('terms',l).sha256+'.'+legalDocumentSnapshot('privacy',l).sha256;
    if(r.headers.get('X-Booking-Documents')!==expected)return fail('documentsChanged',409);
   }
  }
  if(production&&!admin&&p==='/api/booking/preferences'){
   if(!exact(b,['email_notifications','reminder_notifications','language','consent'])||
      typeof b.email_notifications!=='boolean'||typeof b.reminder_notifications!=='boolean'||
      typeof b.consent!=='boolean'||!['ka','en','ru'].includes(b.language)||
      (b.email_notifications&&!b.consent)||(!b.email_notifications&&(b.reminder_notifications||b.consent)))return fail('invalid_preferences');
   if(paused&&b.email_notifications)return fail('unavailable',503);
   const acceptedAt=b.email_notifications?t:null;
   await query(e,`INSERT INTO appointment_notification_preferences(
     user_id,email_enabled,reminders_enabled,language,consent_version,consented_at,updated_at
    ) VALUES(?,?,?,?,?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET email_enabled=excluded.email_enabled,
     reminders_enabled=excluded.reminders_enabled,language=excluded.language,
     consent_version=CASE WHEN excluded.email_enabled=1 AND appointment_notification_preferences.email_enabled=0 THEN 'notification-v1'
      ELSE appointment_notification_preferences.consent_version END,
     consented_at=CASE WHEN excluded.email_enabled=1 AND appointment_notification_preferences.email_enabled=0 THEN excluded.consented_at
      ELSE appointment_notification_preferences.consented_at END,updated_at=excluded.updated_at`,
    user.id,Number(b.email_notifications),Number(b.reminder_notifications),b.language,
    b.email_notifications?'notification-v1':null,acceptedAt,t).run();
   return response({ok:true,preferences:{email_enabled:Number(b.email_notifications),
    reminders_enabled:Number(b.reminder_notifications),language:b.language}});
  }
  if(p==='/api/booking/admin/process-notifications'){
   if(!exact(b,[])&&!exact(b,['as_of']))return fail('bad_request');
   const asOf=b.as_of??t;if(!Number.isSafeInteger(asOf)||asOf<t||asOf>t+horizon)return fail('bad_request');
   await processDueNotifications(e,asOf);return response({ok:true});
  }
  if(admin && availabilityActions.has(p))return await changeAvailability(p,b,e,user,t);
  if(p==='/api/booking/create'){
   const valid=local
    ?((exact(b,['slot_id','accept_test_terms','confirm_adult'])||exact(b,['slot_id','accept_test_terms','notification_language','confirm_adult']))&&(!('notification_language'in b)||['ka','en','ru'].includes(b.notification_language))&&b.accept_test_terms===true&&b.confirm_adult===true)
    :(exact(b,['slot_id','accept_terms','terms_language','confirm_adult'])&&b.accept_terms===true&&b.confirm_adult===true&&['ka','en','ru'].includes(b.terms_language));
   if(!valid||!validId(b.slot_id))return fail('invalid_booking');
   const id=crypto.randomUUID();
   let row;
   if(local){
    row=await query(e,`INSERT INTO appointments(id,user_id,slot_id,created_at,updated_at,policy_version,notification_language,adult_eligibility_confirmed_at) SELECT ?,?,s.id,?,?,'local-preview-v1',?,? FROM appointment_slots s WHERE s.id=? AND ${available} RETURNING id`,id,user.id,t,t,b.notification_language??'en',t,b.slot_id,t,t+horizon).first();
   }else{
    const hashDocument=async page=>{
     const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(legalDocumentContent(page,b.terms_language))));
     return Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
    };
    const termsHash=await hashDocument('terms'),privacyHash=await hashDocument('privacy');
    const statements=await e.DB.batch([
     query(e,`INSERT INTO appointments(id,user_id,slot_id,created_at,updated_at,policy_version,customer_terms_version,adult_eligibility_confirmed_at) SELECT ?,?,s.id,?,?,'local-preview-v1','production-v1',? FROM appointment_slots s WHERE s.id=? AND ${available}`,id,user.id,t,t,t,b.slot_id,t,t+horizon),
     query(e,`INSERT INTO appointment_document_acceptances(
       appointment_id,terms_version,privacy_version,language,terms_content_sha256,privacy_content_sha256,accepted_at
      ) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM appointments WHERE id=? AND user_id=? AND customer_terms_version='production-v1')`,
      id,LEGAL_DOCUMENT_VERSIONS.terms,LEGAL_DOCUMENT_VERSIONS.privacy,b.terms_language,termsHash,privacyHash,t,id,user.id)
    ]);
    row=statements[0]?.meta?.changes===1&&statements[1]?.meta?.changes===1?{id}:null;
   }
   if(row&&local)await processDueNotifications(e,t);
   return row?response(local?{id}:{id,status:'booked',confirmed:true},201):fail('conflict',409);
  }
  if(p==='/api/booking/admin/no-show'){
   if(!exact(b,['appointment_id'])||!validId(b.appointment_id))return fail('invalid_booking');
   const row=await query(e,`UPDATE appointments
    SET no_show_at=?,fee_payable_reason='no_show',
     fee_payable_gel=(SELECT CASE WHEN s.is_group=1 THEN 60 WHEN s.modality='couples' THEN 130 ELSE 75 END
      FROM appointment_slots s WHERE s.id=appointments.slot_id)
    WHERE id=?${guard} AND status='booked' AND no_show_at IS NULL
     AND EXISTS(SELECT 1 FROM appointment_slots s WHERE s.id=appointments.slot_id AND s.ends_at<=?)
    RETURNING id,fee_payable_gel`,t,b.appointment_id,...expected,t).first();
   return row?response({ok:true,status:'no_show',fee_payable_gel:row.fee_payable_gel}):fail('conflict',409);
  }
  // Administrative settlement records describe external actions. No funds move here.
  if(p==='/api/booking/admin/resolve'){
   if(!exact(b,['appointment_id','outcome','confirm',...(guarded?['expected_state']:[])])||!validId(b.appointment_id)||b.confirm!==true||
      typeof b.outcome!=='string')return fail('invalid_booking');
   const transitions={
    refunded:['prepayment_review'],credit_issued:['prepayment_review'],no_prepayment:['prepayment_review'],
    credit_used:['credit_issued'],makeup_done:['makeup_due'],transfer_done:['force_client','force_practice']
   };
   const force=['force_client','force_practice'].includes(b.outcome);
   if(!force&&!Object.hasOwn(transitions,b.outcome))return fail('invalid_booking');
   const from=force?[]:transitions[b.outcome];
   if(guarded&&typeof b.expected_state!=='string')return fail('invalid_booking');
   const compare=guarded?` AND COALESCE(resolution,CASE WHEN status='cancelled' THEN 'cancelled'
    WHEN no_show_at IS NOT NULL THEN 'missed'
    WHEN (SELECT ends_at FROM appointment_slots WHERE id=appointments.slot_id)<=? THEN 'ended'
    ELSE 'booked' END)=?`:'';

   // Allow a verified disruption to supersede a fee even if reported after the start.
   const condition=force ? `resolution IS NULL AND
    (status='booked' OR (status='cancelled' AND fee_payable_reason='late_cancellation'))` :
    `status='cancelled' AND resolution IN (${from.map(()=>'?').join(',')})`;
   const row=await query(e,`UPDATE appointments SET
    ${force?"status='cancelled',updated_at=?,fee_payable_gel=NULL,fee_payable_reason=NULL,no_show_at=NULL,":''}
    resolution=?,resolution_by=?,resolution_at=?
    WHERE id=?${guard}${compare} AND ${condition} RETURNING id`,...(force?[t]:[]),b.outcome,user.id,t,b.appointment_id,...expected,...(guarded?[t,b.expected_state]:[]),...from).first();
   if(row&&force&&local)await processDueNotifications(e,t);
   return row?response({ok:true,resolution:b.outcome}):fail('conflict',409);
  }
  if(p==='/api/booking/cancel'||p==='/api/booking/admin/cancel'){
   if(!exact(b,['appointment_id'])||!validId(b.appointment_id))return fail('invalid_booking');
   const row=await query(e,`UPDATE appointments SET status='cancelled',updated_at=?,
    (fee_payable_gel,fee_payable_reason,resolution)=(
     SELECT CASE WHEN ?=0 AND s.starts_at<? THEN
       CASE WHEN s.is_group=1 THEN 60 WHEN s.modality='couples' THEN 130 ELSE 75 END END,
      CASE WHEN ?=0 AND s.starts_at<? THEN 'late_cancellation' END,
      CASE WHEN ?=1 THEN CASE WHEN s.starts_at<? THEN 'makeup_due' ELSE 'practice_review' END
           WHEN s.starts_at>=? THEN 'prepayment_review' END
     FROM appointment_slots s WHERE s.id=appointments.slot_id),
    resolution_by=?,resolution_at=?
    WHERE id=?${guard} AND status='booked' AND no_show_at IS NULL AND ${admin?'1=1':'user_id=?'}
     AND EXISTS(SELECT 1 FROM appointment_slots s WHERE s.id=appointments.slot_id AND s.starts_at>?)
    RETURNING id,fee_payable_gel,fee_payable_reason`,
    t,+admin,t+86400,+admin,t+86400,+admin,t+86400,t+86400,admin?user.id:null,t,
    b.appointment_id,...expected,...(admin?[]:[user.id]),t).first();
   if(row&&local)await processDueNotifications(e,t);
   return row?response({ok:true,fee_payable_gel:row.fee_payable_gel,fee_payable_reason:row.fee_payable_reason}):fail('conflict',409);
  }
  if(p==='/api/booking/reschedule'||p==='/api/booking/admin/reschedule'){
   if(!exact(b,['appointment_id','slot_id'])||!validId(b.appointment_id)||!validId(b.slot_id))return fail('invalid_booking');
   const targetOwner=local?"substr(u.email,-13)='@example.test' AND u.disabled=0":"u.disabled=0 AND u.role='customer'";
   const row=await query(e,`UPDATE appointments SET slot_id=?,updated_at=? WHERE id=?${guard} AND ${admin?`EXISTS(SELECT 1 FROM auth_users u WHERE u.id=appointments.user_id AND ${targetOwner})`:'user_id=?'} AND status='booked' AND no_show_at IS NULL AND EXISTS(SELECT 1 FROM appointment_slots old WHERE old.id=appointments.slot_id AND old.starts_at>=?) AND EXISTS(SELECT 1 FROM appointment_slots s WHERE s.id=? AND ${available} AND EXISTS(SELECT 1 FROM appointment_slots old WHERE old.id=appointments.slot_id AND (CASE WHEN old.is_group=1 THEN 'group' ELSE old.modality END)=(CASE WHEN s.is_group=1 THEN 'group' ELSE s.modality END) AND old.format=s.format AND old.session_language=s.session_language)) RETURNING id`,b.slot_id,t,b.appointment_id,...expected,...(admin?[]:[user.id]),t+86400,b.slot_id,t,t+horizon).first();if(row&&local)await processDueNotifications(e,t);return row?response({ok:true}):fail('conflict',409);
  }
  return fail('not_found',404);
 }catch(err){if(/slot_overlap|appointment_overlap|blocked_date|slot_taken|group_full|fee_record_inconsistent|UNIQUE constraint failed: appointments.slot_id/.test(String(err?.message)))return fail('conflict',409);console.warn('[Gestaltholic booking] request failed');return fail('unavailable',503);}
}

// Only these actions are shared with the separate schedule surface.
const availabilityActions=new Set(['date-block','create-range','create-slot','slot-status'].map(k=>'/api/booking/admin/'+k));
async function changeAvailability(p,b,e,user,t){
  if(p==='/api/booking/admin/date-block'){
   if(!exact(b,['date','blocked'])||!validDay(b.date)||typeof b.blocked!=='boolean')return fail('invalid_date');
   const startsAt=dayStart(b.date),endsAt=startsAt+86400;
   if(b.blocked&&(endsAt<=t||startsAt>t+horizon))return fail('invalid_date');
   if(b.blocked)await query(e,`INSERT INTO appointment_date_blocks(blocked_date,created_at,created_by) VALUES(?,?,?) ON CONFLICT(blocked_date) DO NOTHING`,b.date,t,user.id).run();
   else await query(e,'DELETE FROM appointment_date_blocks WHERE blocked_date=?',b.date).run();
   return response({ok:true,blocked:b.blocked});
  }
  if(p==='/api/booking/admin/create-range'){
   if(!exact(b,['starts_at','count','session_language','modality','format'])||!Number.isSafeInteger(b.starts_at)||!Number.isInteger(b.count)||b.count<1||b.count>12||b.starts_at<=t||b.starts_at+(b.count-1)*3600>t+horizon||b.starts_at%900!==0||!['ka','ru'].includes(b.session_language)||!['individual','couples','group'].includes(b.modality)||!['online','offline'].includes(b.format))return fail('invalid_slot');
   // The entire range is one statement: any overlap aborts every insert. 72 parameters at most.
   const args=[];for(let i=0;i<b.count;i++){const start=b.starts_at+i*3600;args.push(crypto.randomUUID(),start,start+3600,b.session_language,b.modality==='group'?'individual':b.modality,b.format,Number(b.modality==='group'));}
   await query(e,`INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,modality,format,is_group,is_open) VALUES ${Array(b.count).fill('(?,?,?,?,?,?,?,1)').join(',')}`, ...args).run();
   return response({count:b.count},201);
  }
  if(p==='/api/booking/admin/create-slot'){
   if(!exact(b,['starts_at','session_language','modality','format'])||!Number.isSafeInteger(b.starts_at)||b.starts_at<=t||b.starts_at>t+horizon||b.starts_at%900!==0||!['ka','ru'].includes(b.session_language)||!['individual','couples','group'].includes(b.modality)||!['online','offline'].includes(b.format))return fail('invalid_slot');
   // Atomic insert; overlap trigger is the database-level backstop.
   const id=crypto.randomUUID();   const row=await query(e,`INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open,modality,format,is_group) SELECT ?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM appointment_slots WHERE starts_at<? AND ends_at>?) RETURNING id`,id,b.starts_at,b.starts_at+3600,b.session_language,1,b.modality==='group'?'individual':b.modality,b.format,Number(b.modality==='group'),b.starts_at+3600,b.starts_at).first();
   return row?response({id},201):fail('conflict',409);
  }
  if(p==='/api/booking/admin/slot-status'){
   if(!exact(b,['slot_id','is_open'])||!validId(b.slot_id)||typeof b.is_open!=='boolean')return fail('invalid_slot');
   const row=await query(e,`UPDATE appointment_slots SET is_open=? WHERE id=? AND starts_at>? AND (is_group=1 OR NOT EXISTS(SELECT 1 FROM appointments WHERE slot_id=appointment_slots.id AND status='booked')) RETURNING id`,Number(b.is_open),b.slot_id,t).first();return row?response({ok:true}):fail('conflict',409);
  }
  return fail('not_found',404);
}

// Called after Access verification. Check the current role again for every operation.
export async function scheduleRoutes(r,e,identity){
  const u=new URL(r.url), t=now(), path=u.pathname;
  const action='/api/booking/admin/'+path.slice('/admin/api/'.length);
  const read=path==='/admin/api/schedule';
  if(!isProductionOrigin(u.origin)||!productionAdminGateOpen(e)||!productionAuthConfigured(e)||
     e.PRODUCTION_BOOKING_ENABLED!=='false'||!identity)return fail('forbidden',403);
  if(!path.startsWith('/admin/api/')||(!read&&!availabilityActions.has(action)))return fail('not_found',404);
  if(r.method!==(read?'GET':'POST'))return fail('method',405);
  try{
    if(!await allowBookingRate(e,r,'schedule',null,120,60))return fail('rate_limited',429);
    const user=await current(r,e);
    if(!matchesAdmin(identity,user))return fail('forbidden',403);
    if(read){
      const day=new Date((t+14400)*1000).toISOString().slice(0,10);
      const last=new Date((t+horizon+14400)*1000).toISOString().slice(0,10);
      // Non-overlapping hour-long slots bound the result to at most 2161 rows.
      const [slots,blocks]=await e.DB.batch([
        query(e,adminSlots+' WHERE s.starts_at>? AND s.starts_at<=? ORDER BY s.starts_at',t,t+horizon),
        query(e,'SELECT blocked_date FROM appointment_date_blocks WHERE blocked_date BETWEEN ? AND ? ORDER BY blocked_date',day,last)
      ]);
      return response({day,last,now:t,slots:slots.results,blocked:blocks.results.map(x=>x.blocked_date)});
    }
    if(!await allowBookingRate(e,r,'schedule-write',user.id,60,60))return fail('rate_limited',429);
    const b=await body(r,u);
    if(!b)return fail('bad_request',403);
    return await changeAvailability(action,b,e,user,t);
  }catch(error){
    if(/slot_overlap|appointment_overlap|blocked_date/.test(String(error?.message)))return fail('conflict',409);
    return fail('unavailable',503);
  }
}

// Counts and page share a D1 snapshot. All dates use the practice's UTC+4 calendar.
async function recordPage(e,u,t){
 const q=u.searchParams;
 for(const k of q.keys())if(!['period','anchor','kind','state','page'].includes(k)||q.getAll(k).length!==1)return fail('bad_filter');
 const period=q.get('period')??'future',kind=q.get('kind')??'all',state=q.get('state')??'all';
 const today=new Date((t+14400)*1000).toISOString().slice(0,10);
 const anchor=q.get('anchor')??today,page=q.get('page')??'0';
 if(!['future','past','day','week','month'].includes(period)||!validDay(anchor)||!/^\d{1,5}$/.test(page)||
    !['all','booked','ended','missed','cancelled'].includes(state)||!['all','individual','couples','group'].includes(kind))return fail('bad_filter');
 let where=period==='future'?'s.ends_at>?':'s.ends_at<=?',args=[t];
 if(period!=='future'&&period!=='past'){
  let start=dayStart(anchor),end=start+86400;
  const day=new Date(anchor+'T00:00Z');
  if(period==='week'){start-=(day.getUTCDay()+6)%7*86400;end=start+7*86400;}
  if(period==='month'){
   day.setUTCDate(1);start=day.getTime()/1000-14400;
   day.setUTCMonth(day.getUTCMonth()+1);end=day.getTime()/1000-14400;
  }
  where='s.starts_at>=? AND s.starts_at<?';args=[start,end];
 }
 if(kind!=='all'){where+=' AND ('+serviceType+')=?';args.push(kind);}
 const status=`CASE WHEN a.status='cancelled' THEN 'cancelled' WHEN a.no_show_at IS NOT NULL THEN 'missed'
   WHEN s.ends_at<=? THEN 'ended' ELSE 'booked' END`;
 if(state!=='all'){where+=' AND ('+status+')=?';args.push(t,state);}
 const from=' FROM appointments a JOIN appointment_slots s ON s.id=a.slot_id JOIN auth_users u ON u.id=a.user_id WHERE '+where;
 const [stats,rows,slots]=await e.DB.batch([
  query(e,`SELECT ${status} AS state,count(*) AS n${from} GROUP BY 1`,t,...args),
  query(e,`SELECT ${detail},u.email,${status} AS state${from}
    ORDER BY s.starts_at ${period==='past'?'DESC':'ASC'},a.id LIMIT 25 OFFSET ?`,t,...args,Number(page)*25),
  query(e,`SELECT ${fields} FROM appointment_slots s WHERE ${available} ORDER BY s.starts_at LIMIT 2161`,t,t+horizon)
 ]);
 return response({now:t,today,stats:stats.results,rows:rows.results,slots:slots.results});
}

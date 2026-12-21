import { productionAuthGateOpen, productionNotificationsGateOpen } from './auth.js';
import { createResendAdapter, productionEmailReady } from './resend.js';
const query=(e,s,...a)=>e.DB.prepare(s).bind(...a);
const emailAddress=value=>typeof value==='string'&&value.length<=254&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);
const subjects={ka:'Gestaltholic — ჯავშნის შესახებ შეტყობინება',en:'Gestaltholic — appointment update',ru:'Gestaltholic — уведомление о записи'};
const texts={
 ka:{booked:'თქვენი ჯავშანი დადასტურებულია.',cancelled:'თქვენი ჯავშანი გაუქმებულია.',rescheduled:'თქვენი ჯავშნის დრო შეიცვალა.',reminder24:'შეგახსენებთ, რომ მალე გაქვთ დაგეგმილი შეხვედრა.',reminder1:'შეგახსენებთ, რომ შეხვედრის დრო ახლოვდება.',adminBooked:'დამატებულია ახალი ჯავშანი.',adminCancelled:'ჯავშანი გაუქმებულია.',adminRescheduled:'ჯავშნის დრო შეიცვალა.',footer:'დეტალების სანახავად შედით თქვენს ანგარიშზე.'},
 en:{booked:'Your appointment has been confirmed.',cancelled:'Your appointment has been cancelled.',rescheduled:'Your appointment has been rescheduled.',reminder24:'This is a reminder that you have an upcoming appointment.',reminder1:'This is a reminder that your appointment is approaching.',adminBooked:'A new appointment has been booked.',adminCancelled:'An appointment has been cancelled.',adminRescheduled:'An appointment has been rescheduled.',footer:'Sign in to your account to view details.'},
 ru:{booked:'Ваша запись подтверждена.',cancelled:'Ваша запись отменена.',rescheduled:'Время вашей записи изменено.',reminder24:'Напоминаем о предстоящей встрече.',reminder1:'Напоминаем, что время встречи приближается.',adminBooked:'Добавлена новая запись.',adminCancelled:'Запись отменена.',adminRescheduled:'Время записи изменено.',footer:'Войдите в свой аккаунт, чтобы посмотреть подробности.'}
};
export function previewMessage(n){
 const lang=Object.hasOwn(texts,n.language)?n.language:'en', t=texts[lang];
 const key=n.audience==='admin'?'admin'+n.kind[0].toUpperCase()+n.kind.slice(1):n.kind;
 return {subject:subjects[lang],body:t[key]+'\n\n'+t.footer+'\n\nGestaltholic'};
}
export const notificationSelect=`SELECT n.id,n.kind,n.audience,n.recipient,n.language,n.due_at,n.status,n.processed_at FROM appointment_notifications n ORDER BY n.id DESC LIMIT 200`;
export async function listNotifications(e){
 if(e.ENVIRONMENT!=='local')throw Error('local only');
 const {results}=await query(e,notificationSelect).all();
 return results.map(n=>({...n,...previewMessage(n)}));
}
// Claim due notifications before simulated delivery so overlapping runs cannot process them twice.
export async function processDueNotifications(e,t=Math.floor(Date.now()/1000)){
 if(e.ENVIRONMENT!=='local'||!Number.isSafeInteger(t))return;
 const {results}=await query(e,`SELECT n.id,n.kind,n.audience,n.recipient,n.language,n.appointment_id,n.slot_id,
 a.status AS appointment_status,a.slot_id AS current_slot_id,s.starts_at,u.email AS customer_email,u.disabled AS customer_disabled
 FROM appointment_notifications n JOIN appointments a ON a.id=n.appointment_id
 JOIN appointment_slots s ON s.id=a.slot_id JOIN auth_users u ON u.id=a.user_id
 WHERE n.status='pending' AND n.due_at<=? ORDER BY n.due_at,n.id LIMIT 200`,t).all();
 const adapter=createResendAdapter(e);
 for(const n of results){
  const currentSlot=n.current_slot_id===n.slot_id;
  const active=n.appointment_status==='booked'&&currentSlot&&n.starts_at>t;
  const validOwner=n.customer_disabled===0&&n.customer_email===n.recipient;
  const validAdmin=n.audience==='admin'&&n.recipient==='admin@example.test';
  const reminderAllowed=n.kind!=='reminder24'||n.starts_at-3600>t;
  const isCancellation=n.kind==='cancelled'&&n.appointment_status==='cancelled'&&currentSlot&&n.starts_at>t;
  const deliver=(validOwner||validAdmin)&&reminderAllowed&&
   (n.kind==='cancelled'?isCancellation:active);
  if(!deliver){
   await query(e,`UPDATE appointment_notifications SET status='skipped',processed_at=?
    WHERE id=? AND status='pending'`,t,n.id).run();
   continue;
  }
  const message=previewMessage(n);
  const claimed=await query(e,`UPDATE appointment_notifications SET status='simulated',processed_at=?
   WHERE id=? AND status='pending' RETURNING id`,t,n.id).first();
  if(claimed)await adapter.send({
   from:'hello@gestaltholic.test',
   to:[n.recipient],
   subject:message.subject,
   text:message.body
  });
 }
}

const retryDelays=[60,300,1800,7200];
const outboxSelect=`SELECT n.id,n.appointment_id,n.slot_id,n.kind,n.audience,n.recipient_user_id,n.recipient_email,
 n.language,n.idempotency_key,n.attempts,n.claim_token,u.email AS customer_email,u.disabled AS customer_disabled,
 p.email_enabled,p.reminders_enabled,r.enabled AS admin_enabled,a.status AS appointment_status,
 a.slot_id AS current_slot_id,s.starts_at
 FROM notification_outbox n
 JOIN appointments a ON a.id=n.appointment_id
 LEFT JOIN appointment_slots s ON s.id=n.slot_id
 LEFT JOIN auth_users u ON u.id=n.recipient_user_id
 LEFT JOIN appointment_notification_preferences p ON p.user_id=n.recipient_user_id
 LEFT JOIN notification_admin_recipients r ON r.email=n.recipient_email`;

function notificationStillValid(n,t){
 const current=n.current_slot_id===n.slot_id;
 if(n.audience==='customer'&&(n.customer_disabled!==0||n.email_enabled!==1))return false;
 if(n.audience==='customer'&&n.kind.startsWith('reminder')&&n.reminders_enabled!==1)return false;
 if(n.audience==='admin'&&n.admin_enabled!==1)return false;
 if(n.kind==='cancelled')return n.appointment_status==='cancelled'&&current&&n.starts_at>t;
 return n.appointment_status==='booked'&&current&&n.starts_at>t&&
   (n.kind!=='reminder24'||n.starts_at-3600>t);
}

async function updateClaim(e,id,claim,status,t,details={}){
 await query(e,`UPDATE notification_outbox SET status=?,claim_token=NULL,lease_until=NULL,
  provider_id=COALESCE(?,provider_id),last_error_code=?,next_attempt_at=?,updated_at=?
  WHERE id=? AND status='processing' AND claim_token=?`,
 status,details.providerId??null,details.errorCode??null,details.nextAttemptAt??t,t,id,claim).run();
}

async function suppressAddress(e,n,address,t){
 await e.DB.batch([
  query(e,`INSERT INTO notification_suppressions(email,reason,created_at)
   VALUES(?,'provider_suppression',?) ON CONFLICT(email) DO UPDATE SET
   reason='provider_suppression',source_event_id=NULL,created_at=excluded.created_at`,address.toLowerCase(),t),
  query(e,`UPDATE notification_outbox SET status='suppressed',claim_token=NULL,lease_until=NULL,
   last_error_code='recipient_suppressed',updated_at=?
   WHERE id=? AND status='processing' AND claim_token=?`,t,n.id,n.claim_token),
  query(e,`UPDATE notification_outbox SET status='suppressed',claim_token=NULL,lease_until=NULL,
   last_error_code='recipient_suppressed',updated_at=?
   WHERE status IN ('pending','retry','processing') AND
   (recipient_email=? OR recipient_user_id IN (SELECT id FROM auth_users WHERE lower(email)=?))`,
   t,address.toLowerCase(),address.toLowerCase())
 ]);
}

export async function processProductionNotifications(e,t=Math.floor(Date.now()/1000),mockFetch){
 if(e.ENVIRONMENT!=='production'||!productionNotificationsGateOpen(e)||!productionEmailReady(e)||
    !Number.isSafeInteger(t)||typeof e.DB?.prepare!=='function')return {processed:0};
 if(!webhookSecretBytes(e.RESEND_WEBHOOK_SECRET))throw Error('Production notification webhook secret is not configured');
 const schema=await query(e,"SELECT value FROM app_metadata WHERE key='schema_version'").first();
 if(schema?.value!=='13')throw Error('Production notification schema is not ready');
 await query(e,`UPDATE notification_outbox SET status='failed',claim_token=NULL,lease_until=NULL,
   last_error_code='attempt_limit',updated_at=?
   WHERE attempts>=5 AND ((status IN ('pending','retry')) OR (status='processing' AND lease_until<=?))`,
 t,t).run();
 const {results}=await query(e,`${outboxSelect}
  WHERE n.due_at<=? AND n.next_attempt_at<=? AND n.attempts<5
    AND (n.status IN ('pending','retry') OR (n.status='processing' AND n.lease_until<=?))
  ORDER BY n.due_at,n.id LIMIT 20`,t,t,t).all();
 const adapter=createResendAdapter(e,mockFetch);
 let processed=0;
 for(const candidate of results){
  const claim=crypto.randomUUID();
  const claimed=await query(e,`UPDATE notification_outbox SET status='processing',attempts=attempts+1,
    claim_token=?,lease_until=?,updated_at=?
    WHERE id=? AND due_at<=? AND next_attempt_at<=? AND attempts<5
      AND (status IN ('pending','retry') OR (status='processing' AND lease_until<=?))
    RETURNING id,attempts`,claim,t+120,t,candidate.id,t,t,t).first();
  if(!claimed)continue;
  const n=await query(e,`${outboxSelect} WHERE n.id=? AND n.claim_token=?`,candidate.id,claim).first();
  if(!n||!notificationStillValid(n,t)){
   await updateClaim(e,candidate.id,claim,'suppressed',t,{errorCode:'recipient_or_appointment_not_eligible'});
   processed++;
   continue;
  }
  const recipient=n.audience==='customer'?n.customer_email:n.recipient_email;
  if(!emailAddress(recipient)){
   await updateClaim(e,n.id,claim,'failed',t,{errorCode:'invalid_recipient'});
   processed++;
   continue;
  }
  const suppressed=await query(e,'SELECT 1 AS blocked FROM notification_suppressions WHERE email=?',recipient.toLowerCase()).first();
  if(suppressed){
   await updateClaim(e,n.id,claim,'suppressed',t,{errorCode:'recipient_suppressed'});
   processed++;
   continue;
  }
  const message=previewMessage(n);
  try{
   const result=await adapter.send({
    from:e.RESEND_FROM,to:[recipient],subject:message.subject,text:message.body
   },{idempotencyKey:n.idempotency_key});
   await updateClaim(e,n.id,claim,'sent',t,{providerId:result.id});
  }catch(error){
   if(error?.code==='recipient_suppressed'){
    await suppressAddress(e,n,recipient,t);
    processed++;
    continue;
   }
   const retryable=error?.retryable===true&&claimed.attempts<5;
   const delay=retryDelays[Math.min(claimed.attempts-1,retryDelays.length-1)];
   await updateClaim(e,n.id,claim,retryable?'retry':'failed',t,{
    errorCode:typeof error?.code==='string'?error.code:'delivery_failed',
    nextAttemptAt:retryable?t+delay:t
   });
  }
  processed++;
 }
 return {processed};
}

function base64Bytes(value){
 const binary=atob(value);
 return Uint8Array.from(binary,char=>char.charCodeAt(0));
}
function webhookSecretBytes(secret){
 if(typeof secret!=='string'||!secret.startsWith('whsec_'))return null;
 try{const bytes=base64Bytes(secret.slice(6));return bytes.length>=32?bytes:null;}catch{return null;}
}
function sameBytes(left,right){
 if(left.length!==right.length)return false;
 let mismatch=0;
 for(let i=0;i<left.length;i++)mismatch|=left[i]^right[i];
 return mismatch===0;
}
async function limitedBody(request,limit){
 const reader=request.body?.getReader();
 if(!reader)return '';
 const chunks=[];let size=0;
 while(true){
  const {done,value}=await reader.read();
  if(done)break;
  size+=value.length;
  if(size>limit){await reader.cancel();return null;}
  chunks.push(value);
 }
 const bytes=new Uint8Array(size);let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{return null;}
}
async function verifiedWebhookBody(request,secret,t){
 const id=request.headers.get('svix-id'),timestamp=request.headers.get('svix-timestamp'),
  signatures=request.headers.get('svix-signature');
 if(!id||id.length>200||!/^[\w.-]+$/.test(id)||!timestamp||!/^\d{1,12}$/.test(timestamp)||
    !signatures||Math.abs(t-Number(timestamp))>300)return null;
 const text=await limitedBody(request,65536);
 if(text===null)return null;
 const key=webhookSecretBytes(secret);
 if(!key)return null;
 const cryptoKey=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const expected=new Uint8Array(await crypto.subtle.sign('HMAC',cryptoKey,
  new TextEncoder().encode(`${id}.${timestamp}.${text}`)));
 let valid=false;
 for(const part of signatures.split(/\s+/)){
  const [version,signature,...extra]=part.split(',');
  if(version!=='v1'||!signature||extra.length)continue;
  try{if(sameBytes(expected,base64Bytes(signature)))valid=true;}catch{}
 }
 return valid?text:null;
}

export async function handleResendWebhook(request,e,t=Math.floor(Date.now()/1000)){
 const fail=(status,error)=>Response.json({error},{status,headers:{
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'
 }});
 if(e.ENVIRONMENT!=='production'||!productionAuthGateOpen(e)||!webhookSecretBytes(e.RESEND_WEBHOOK_SECRET))return fail(404,'not_found');
 if(request.method!=='POST')return fail(405,'method_not_allowed');
 if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return fail(415,'unsupported_media_type');
 const raw=await verifiedWebhookBody(request,e.RESEND_WEBHOOK_SECRET,t);
 if(raw===null)return fail(400,'invalid_signature');
 let event;
 try{event=JSON.parse(raw);}catch{return fail(400,'invalid_payload');}
 if(!event||typeof event!=='object'||Array.isArray(event)||typeof event.type!=='string'||
    !event.data||typeof event.data!=='object'||Array.isArray(event.data))return fail(400,'invalid_payload');
 const eventId=request.headers.get('svix-id'),providerId=typeof event.data.email_id==='string'&&event.data.email_id.length<=200?event.data.email_id:null;
 const type=event.type.slice(0,100),recipients=Array.isArray(event.data.to)?event.data.to:
  typeof event.data.to==='string'?[event.data.to]:[];
 let emails=[...new Set(recipients.filter(emailAddress).map(email=>email.toLowerCase()))].slice(0,10);
 const reason=type==='email.bounced'?'bounce':
  type==='email.complained'?'complaint':
  type==='email.suppressed'?'provider_suppression':null;
 if(reason&&providerId){
  const delivery=await query(e,`SELECT COALESCE(u.email,n.recipient_email) AS recipient FROM notification_outbox n
   LEFT JOIN auth_users u ON u.id=n.recipient_user_id WHERE n.provider_id=?`,providerId).first();
  if(emailAddress(delivery?.recipient))emails=[...new Set([...emails,delivery.recipient.toLowerCase()])].slice(0,10);
 }
 const statements=[query(e,`INSERT OR IGNORE INTO notification_webhook_events(event_id,event_type,provider_id,received_at)
  VALUES(?,?,?,?)`,eventId,type,providerId,t)];
 for(const email of emails){
  if(reason)statements.push(query(e,`INSERT INTO notification_suppressions(email,reason,source_event_id,created_at)
   SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM notification_webhook_events WHERE event_id=? AND processed_at IS NULL)
   ON CONFLICT(email) DO UPDATE SET reason=excluded.reason,source_event_id=excluded.source_event_id,created_at=excluded.created_at`,
   email,reason,eventId,t,eventId));
  if(reason)statements.push(query(e,`UPDATE notification_outbox SET status='suppressed',claim_token=NULL,lease_until=NULL,
   last_error_code='recipient_suppressed',updated_at=?
   WHERE status IN ('pending','retry','processing') AND
   (recipient_email=? OR recipient_user_id IN (SELECT id FROM auth_users WHERE lower(email)=?))
   AND EXISTS(SELECT 1 FROM notification_webhook_events WHERE event_id=? AND processed_at IS NULL)`,
   t,email,email,eventId));
 }
 if(providerId){
  if(type==='email.delivered')statements.push(query(e,`UPDATE notification_outbox SET status='delivered',updated_at=?
   WHERE provider_id=? AND status='sent' AND EXISTS(
    SELECT 1 FROM notification_webhook_events WHERE event_id=? AND processed_at IS NULL)`,t,providerId,eventId));
  else if(reason)statements.push(query(e,`UPDATE notification_outbox SET status='suppressed',claim_token=NULL,lease_until=NULL,
   last_error_code='provider_suppressed',updated_at=? WHERE provider_id=? AND status IN ('sent','delivered','failed')
   AND EXISTS(SELECT 1 FROM notification_webhook_events WHERE event_id=? AND processed_at IS NULL)`,t,providerId,eventId));
  else if(type==='email.failed')statements.push(query(e,`UPDATE notification_outbox SET status='failed',last_error_code='provider_delivery_failed',
   updated_at=? WHERE provider_id=? AND status='sent' AND EXISTS(
    SELECT 1 FROM notification_webhook_events WHERE event_id=? AND processed_at IS NULL)`,t,providerId,eventId));
 }
 statements.push(query(e,'UPDATE notification_webhook_events SET processed_at=? WHERE event_id=? AND processed_at IS NULL',t,eventId));
 await e.DB.batch(statements);
 return Response.json({ok:true},{headers:{
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'
 }});
}

export const hasWebhookKey=e=>Boolean(webhookSecretBytes(e.RESEND_WEBHOOK_SECRET));

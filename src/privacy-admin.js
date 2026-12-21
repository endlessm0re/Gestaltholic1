const query=(e,sql,...args)=>e.DB.prepare(sql).bind(...args);
const exact=(value,keys)=>Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const privateHeaders={
 'Cache-Control':'private, no-store',
 'X-Content-Type-Options':'nosniff',
 'Referrer-Policy':'no-referrer',
 'X-Frame-Options':'DENY',
 'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",
 'Vary':'Cookie'
};
const fail=(error,status=400)=>Response.json({error},{status,headers:privateHeaders});
const ok=(value,status=200)=>Response.json(value,{status,headers:privateHeaders});
const exported=value=>Response.json(value,{headers:{...privateHeaders,'Content-Disposition':'attachment; filename="gestaltholic-data-export.json"'}});
const normalizedEmail=value=>typeof value==='string'&&value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())?value.trim().toLowerCase():null;
const uuid=()=>crypto.randomUUID();
const now=()=>Math.floor(Date.now()/1000);
const privacyPath='/api/booking/admin/privacy/';
const retentionCategories=new Set([
 'accounts','authentication_security','appointments','notification_preferences',
 'notification_outbox','notification_suppressions','notification_webhook_events',
 'notification_consent_history','privacy_deletion_requests','privacy_admin_audit'
]);

async function readBody(request){
 const origin=new URL(request.url).origin;
 if(request.headers.get('Origin')!==origin||request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return null;
 const text=await request.text();
 if(text.length>4096)return null;
 try{const parsed=JSON.parse(text);return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:null;}catch{return null;}
}
async function all(e,sql,...args){return (await query(e,sql,...args).all()).results;}
async function exportData(request,e,admin){
 const body=await readBody(request);
 if(!body||!exact(body,['email','confirm_email']))return fail('bad_request',403);
 const email=normalizedEmail(body.email),confirmation=normalizedEmail(body.confirm_email);
 if(!email||email!==confirmation)return fail('confirmation_required');
 const account=await query(e,`SELECT id,email,role,disabled,created_at,last_activity_at FROM auth_users WHERE email=?`,email).first();
 if(!account)return fail('not_found',404);
 const at=now();
 const results=await e.DB.batch([
  query(e,'SELECT subject,created_at AS linked_at FROM auth_google WHERE user_id=?',account.id),
  query(e,`SELECT a.id,CASE WHEN a.no_show_at IS NOT NULL THEN 'no_show' ELSE a.status END AS status,
    a.created_at,a.updated_at,s.starts_at,s.ends_at,s.session_language,
    CASE WHEN s.is_group=1 THEN 'group' ELSE s.modality END AS modality,s.format,
    a.fee_payable_gel,a.fee_payable_reason,a.no_show_at,a.resolution,a.resolution_at,
    t.terms_version AS accepted_terms_version,t.privacy_version AS accepted_privacy_version,
    t.language AS accepted_terms_language,t.terms_content_sha256 AS accepted_terms_sha256,
    t.privacy_content_sha256 AS accepted_privacy_sha256,t.accepted_at AS terms_accepted_at
   FROM appointments a JOIN appointment_slots s ON s.id=a.slot_id
   LEFT JOIN appointment_document_acceptances t ON t.appointment_id=a.id
   WHERE a.user_id=? ORDER BY a.created_at`,account.id),
  query(e,`SELECT email_enabled,reminders_enabled,language,consent_version,consented_at,updated_at
   FROM appointment_notification_preferences WHERE user_id=?`,account.id),
  query(e,`SELECT change_kind,email_enabled,reminders_enabled,language,consent_version,consented_at,changed_at
   FROM appointment_notification_consent_events WHERE user_id=? ORDER BY changed_at,id`,account.id),
  query(e,`SELECT kind,audience,language,status,due_at,attempts,provider_id,last_error_code,created_at,updated_at
   FROM notification_outbox WHERE recipient_user_id=? ORDER BY created_at`,account.id),
  query(e,`SELECT reason,source_event_id,created_at FROM notification_suppressions WHERE email=?`,email),
  query(e,`SELECT source,status,created_at,reviewed_at FROM privacy_deletion_requests
   WHERE subject_user_id=? ORDER BY created_at`,account.id),
  query(e,`SELECT action,details_json,created_at FROM privacy_admin_audit_log
   WHERE subject_user_id=? ORDER BY created_at`,account.id),
  query(e,`INSERT INTO privacy_admin_audit_log(id,actor_user_id,action,subject_user_id,details_json,created_at)
   VALUES(?,?,'data_export',?,'{"categories":["account","google_identity","appointments","notification_preferences","notification_consent_history","notification_delivery","notification_suppressions","privacy_requests","privacy_access_audit"]}',?)`,
   uuid(),admin.id,account.id,at)
 ]);
 return exported({
  exported_at:at,
  account,
  google_identities:results[0].results,
  appointments:results[1].results,
  notification_preferences:results[2].results[0]||null,
  notification_consent_history:results[3].results,
  notification_delivery:results[4].results,
  notification_suppressions:results[5].results,
  privacy_requests:results[6].results,
  privacy_access_audit:results[7].results
 });
}
async function stageDeletion(request,e,admin){
 const body=await readBody(request);
 if(!body||!exact(body,['email','source','confirm','identity_verified'])||body.confirm!==true||body.identity_verified!==true||
   !['customer_request','administrator_initiated'].includes(body.source))return fail('bad_request',403);
 const email=normalizedEmail(body.email);
 if(!email)return fail('invalid_email');
 const subject=await query(e,'SELECT id FROM auth_users WHERE email=?',email).first();
 if(!subject)return fail('not_found',404);
 const id=uuid(),at=now();
 try{
  await e.DB.batch([
   query(e,`INSERT INTO privacy_deletion_requests(id,subject_user_id,source,status,requested_by,created_at)
    VALUES(?,?,?,'pending_review',?,?)`,id,subject.id,body.source,admin.id,at),
   query(e,`INSERT INTO privacy_admin_audit_log(id,actor_user_id,action,subject_user_id,request_id,details_json,created_at)
    VALUES(?,?,'deletion_request_staged',?,?,?,?)`,uuid(),admin.id,subject.id,id,JSON.stringify({source:body.source,identity_verified:true}),at)
  ]);
 }catch(error){
  if(/UNIQUE constraint failed: privacy_deletion_requests\.subject_user_id/.test(String(error?.message)))return fail('request_pending',409);
  throw error;
 }
 return ok({request_id:id,status:'pending_review',data_deleted:false},201);
}
async function reviewDeletion(request,e,admin){
 const body=await readBody(request);
 if(!body||!exact(body,['request_id','decision','confirm'])||body.confirm!==true||
   !/^[0-9a-f-]{36}$/i.test(body.request_id)||
   !['reviewed_no_action','rejected'].includes(body.decision))return fail('bad_request',403);
 const at=now(),id=body.request_id;
 const result=await e.DB.batch([
  query(e,`UPDATE privacy_deletion_requests SET status=?,reviewed_by=?,reviewed_at=?
   WHERE id=? AND status='pending_review' AND COALESCE(requested_by,'')<>?`,
   body.decision,admin.id,at,id,admin.id),
  query(e,`INSERT INTO privacy_admin_audit_log(id,actor_user_id,action,subject_user_id,request_id,details_json,created_at)
   SELECT ?,?,'deletion_request_reviewed',subject_user_id,id,?,?
   FROM privacy_deletion_requests WHERE id=? AND status=? AND reviewed_by=?
    AND NOT EXISTS (SELECT 1 FROM privacy_admin_audit_log log WHERE log.request_id=privacy_deletion_requests.id AND log.action='deletion_request_reviewed')`,
   uuid(),admin.id,JSON.stringify({decision:body.decision,data_deleted:false}),at,id,body.decision,admin.id)
 ]);
 if(result[0]?.meta?.changes!==1)return fail('review_unavailable',409);
 return ok({request_id:id,status:body.decision,data_deleted:false});
}
async function retentionRoutes(request,e,admin,path){
 if(request.method==='GET'&&path==='/retention'){
  return ok({rules:await all(e,`SELECT category,retention_days,approval_reference,configured_at,
    CASE WHEN category IN ('accounts','appointments') THEN 12 END AS review_months
   FROM privacy_retention_rules ORDER BY category`)});
 }
 if(request.method!=='POST'||path!=='/retention')return fail('not_found',404);
 const body=await readBody(request);
 if(!body||!exact(body,['category','retention_days','approval_reference','confirm'])||
   body.confirm!==true||!retentionCategories.has(body.category))return fail('bad_request',403);
 if(['accounts','appointments'].includes(body.category))return fail('invalid_retention_rule');
 const unset=body.retention_days===null;
 const reference=body.approval_reference;
 if((!unset&&(!Number.isSafeInteger(body.retention_days)||body.retention_days<=0))||
   (unset&&reference!==null)||
   (!unset&&(typeof reference!=='string'||! /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(reference))))return fail('invalid_retention_rule');
 const exists=await query(e,'SELECT category FROM privacy_retention_rules WHERE category=?',body.category).first();
 if(!exists)return fail('not_found',404);
 const at=now();
 await e.DB.batch([
  query(e,`UPDATE privacy_retention_rules SET retention_days=?,approval_reference=?,configured_by=?,configured_at=?
   WHERE category=?`,unset?null:body.retention_days,unset?null:reference,unset?null:admin.id,unset?null:at,body.category),
  query(e,`INSERT INTO privacy_admin_audit_log(id,actor_user_id,action,details_json,created_at)
   VALUES(?,?,'retention_rule_updated',?,?)`,uuid(),admin.id,
   JSON.stringify({category:body.category,retention_days:unset?null:body.retention_days,approval_reference:unset?null:reference}),at)
 ]);
 return ok({ok:true,category:body.category,retention_days:unset?null:body.retention_days,automatic_deletion:false});
}
export async function privacyAdminRoutes(request,e,admin){
 if(e.ENVIRONMENT!=='production')return fail('not_found',404);
 const path=new URL(request.url).pathname.slice(privacyPath.length);
 if(request.method==='GET'&&path==='retention-review'){
  const offset=Number(new URL(request.url).searchParams.get('offset')||0);
  if(!Number.isSafeInteger(offset)||offset<0)return fail('bad_request');
  const rows=await all(e,`SELECT r.category,r.record_id,r.review_at,u.email
   FROM practice_retention_review r JOIN auth_users u ON u.id=r.user_id
   WHERE review_at<=? ORDER BY review_at,category,record_id LIMIT 51 OFFSET ?`,now(),offset);
  return ok({records:rows.slice(0,50),next:rows.length>50?offset+50:null,automatic_deletion:false});
 }
 if(request.method==='GET'&&path==='requests'){
  return ok({requests:await all(e,`SELECT r.id,r.source,r.status,r.created_at,r.reviewed_at,u.email AS subject_email
   FROM privacy_deletion_requests r LEFT JOIN auth_users u ON u.id=r.subject_user_id
   ORDER BY r.created_at DESC`)});
 }
 if(request.method==='GET'&&path==='audit'){
  return ok({entries:await all(e,`SELECT l.id,l.action,l.details_json,l.created_at,
    actor.email AS actor_email,subject.email AS subject_email
   FROM privacy_admin_audit_log l LEFT JOIN auth_users actor ON actor.id=l.actor_user_id
   LEFT JOIN auth_users subject ON subject.id=l.subject_user_id
   ORDER BY l.created_at DESC LIMIT 100`)});
 }
 if(path==='export'&&request.method==='POST')return exportData(request,e,admin);
 if(path==='deletion-requests'&&request.method==='POST')return stageDeletion(request,e,admin);
 if(path==='deletion-requests/review'&&request.method==='POST')return reviewDeletion(request,e,admin);
 if(path==='retention'||path==='retention/' )return retentionRoutes(request,e,admin,'/retention');
 return fail('not_found',404);
}

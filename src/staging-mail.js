// Only the staging entry imports this module. A fresh activation excludes prior queue entries.
import {processProductionNotifications} from '../.staging-app/notifications.js';
import {EmailDeliveryError} from './resend.js';

const sender='hello@gestaltholic.com';
const windowSeconds=7*86400;
const addresses=value=>new Set(String(value||'').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean));
const valid=email=>/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)&&email.length<=254;

export function mailWindow(env,now=Math.floor(Date.now()/1000)){
 const start=Number(env?.STAGING_MAIL_START);
 if(env?.ENVIRONMENT!=='staging'||!Number.isSafeInteger(now)||!Number.isSafeInteger(start)||
    start<=0||now<start||now>=start+windowSeconds||
    !/^re_[a-zA-Z0-9_-]{16,}$/.test(env.STAGING_RESEND_API_KEY||''))return null;
 const users=addresses(env.STAGING_TEST_EMAILS);
 const admins=addresses(env.STAGING_ACCESS_EMAILS);
 if(!users.size||![...users].every(valid))return null;
 return {start,users,admins};
}

const adminLabels={
 en:['Tbilisi time','Open schedule'],
 ka:['თბილისის დრო','განრიგის ნახვა'],
 ru:['Тбилисское время','Открыть расписание']
};
export function stagingMessage(row,message){
 if(row.audience!=='admin'||!Number.isSafeInteger(row.starts_at)||!Number.isSafeInteger(row.ends_at))return message;
 const lang=Object.hasOwn(adminLabels,row.language)?row.language:'en';
 const [zone,open]=adminLabels[lang];
 const local=seconds=>new Date((seconds+4*3600)*1000).toISOString();
 const start=local(row.starts_at),end=local(row.ends_at),day=start.slice(0,10);
 const date=new Intl.DateTimeFormat(lang,{timeZone:'Asia/Tbilisi',dateStyle:'long'}).format(row.starts_at*1000);
 const finish=(end.slice(0,10)===day?'':end.slice(0,10)+' ')+end.slice(11,16);
 const link='https://staging.gestaltholic.com/admin/?lang='+lang+'&day='+day;
 const headline=message.body.split('\n')[0];
 return {...message,body:[headline,'',date,start.slice(11,16)+'–'+finish+' · '+zone+' (UTC+4)','',open,link,'','Gestaltholic'].join('\n')};
}

export async function dispatchStaging(env,now,transport=globalThis.fetch){
 const window=mailWindow(env,now);
 if(!window||!env.DB?.prepare)return {processed:0};
 const allowed=(row,address)=>row.created_at>=window.start&&window.users.has(address?.toLowerCase())&&
  (row.audience==='customer'||window.admins.has(address.toLowerCase()));
 const settings={
  DB:env.DB,ENVIRONMENT:'production',PUBLIC_LEGAL_APPROVED:'true',
  PRODUCTION_AUTH_ENABLED:'true',PRODUCTION_ADMIN_ENABLED:'true',PRODUCTION_BOOKING_ENABLED:'true',
  PRODUCTION_EMAIL_ENABLED:'true',PRODUCTION_NOTIFICATIONS_ENABLED:'true',
  RESEND_FROM:sender,RESEND_API_KEY:env.STAGING_RESEND_API_KEY,stagingAllowed:allowed,stagingMessage
 };
 // Recheck the final envelope before any network I/O. Never forward extra recipients.
 const send=async(url,options)=>{
  const {from,to,subject,text}=JSON.parse(options.body);
  if(url!=='https://api.resend.com/emails'||from!==sender||!Array.isArray(to)||to.length!==1||
     !window.users.has(to[0].toLowerCase()))throw new EmailDeliveryError('not_test_recipient',false);
  // Admin queue keys contain the inbox address. Keep it out of provider metadata.
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(options.headers['Idempotency-Key']));
  const key=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  const headers={...options.headers,'Idempotency-Key':'staging:'+key};
  const body=JSON.stringify({from,to,subject:'[STAGING] '+subject,text:'[STAGING]\n\n'+text});
  try{return await transport(url,{...options,headers,body});}
  catch{throw new EmailDeliveryError('provider_unreachable',true);}
 };
 return processProductionNotifications(settings,now,send);
}

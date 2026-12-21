import {appointmentRequest,configured,finalDocuments} from './appointments-entry.js';
import {productionEmailReady} from './resend.js';
import {handleResendWebhook,processProductionNotifications,hasWebhookKey} from './notifications.js';
import {isProductionOrigin} from './access.js';

const base=e=>({...e,PRODUCTION_EMAIL_ENABLED:'false',PRODUCTION_NOTIFICATIONS_ENABLED:'false'});
function ready(e){
 return configured(base(e))&&productionEmailReady(e)&&hasWebhookKey(e)&&e.PRODUCTION_NOTIFICATIONS_ENABLED==='true';
}
const closed=()=>new Response(null,{status:503,headers:{'Cache-Control':'no-store'}});
export async function notificationRequest(r,e,keys,google){
 const u=new URL(r.url);
 if(!isProductionOrigin(u.origin)||!configured(base(e)))return closed();
 // Continue receiving signed delivery events when outbound delivery is paused.
 if(u.pathname==='/api/webhooks/resend')return handleResendWebhook(r,e);
 const paused=e.PRODUCTION_NOTIFICATIONS_ENABLED==='false'&&['true','false'].includes(e.PRODUCTION_EMAIL_ENABLED);
 if(!paused&&!ready(e))return closed();
 return appointmentRequest(r,base(e),keys,google,true,paused);
}
export async function dispatch(e,time,provider){
 if(!ready(e))return {processed:0};
 return processProductionNotifications(e,time,provider);
}
export default {
 fetch(r,e){return finalDocuments()?notificationRequest(r,e):closed();},
 async scheduled(event,e){
  if(finalDocuments())await dispatch(e,Math.floor(event.scheduledTime/1000));
 }
};

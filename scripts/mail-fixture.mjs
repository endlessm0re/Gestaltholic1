// Offline only. Disposable database, generated dummy keys and no external I/O.
import {appointmentFixture} from './appointment-fixture.mjs';
import {notificationRequest,dispatch} from '../src/notification-entry.js';
export async function mailFixture(){
 const f=await appointmentFixture(notificationRequest);
 Object.assign(f.env,{PRODUCTION_EMAIL_ENABLED:'true',PRODUCTION_NOTIFICATIONS_ENABLED:'true',
  RESEND_FROM:'sender@preview.local',RESEND_API_KEY:crypto.randomUUID(),
  RESEND_WEBHOOK_SECRET:'whsec_'+Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64')});
 const messages=[];
 const tick=time=>dispatch(f.env,time??Math.floor(Date.now()/1000),async(_,options)=>{
  messages.push(JSON.parse(options.body));
  return Response.json({id:crypto.randomUUID()});
 });
 return {...f,messages,tick};
}

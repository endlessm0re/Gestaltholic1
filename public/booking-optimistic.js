'use strict';
// Pure projection of known booking changes. The server still decides every write.
// No persistence or email simulation; temporary rows live only in this tab.
function optimisticBooking(state,path,data,now=Date.now()/1000){
 const admin=path.startsWith('/api/booking/admin/');
 const kind=path.split('/').pop();
 let slots=state.slots.map(s=>({...s})),appointments=state.appointments.map(a=>({...a}));
 const original=slots.find(s=>s.id===data.slot_id),appointment=appointments.find(a=>a.id===data.appointment_id);
 const slotFields=s=>({slot_id:s.id,starts_at:s.starts_at,ends_at:s.ends_at,session_language:s.session_language,modality:s.modality,format:s.format});
 const occupy=s=>{if(admin)s.booked=1;else slots=slots.filter(x=>x.id!==s.id);};
 const free=a=>{if(a.starts_at<=now)return;if(admin){const s=slots.find(x=>x.id===a.slot_id);if(s)s.booked=0;}else if(!slots.some(s=>s.id===a.slot_id)){const {slot_id,...rest}=slotFields({...a,id:a.slot_id});slots.push({id:slot_id,...rest});}};
 if(kind==='create'&&!admin&&original){appointments.unshift({id:'pending-booking',...slotFields(original),status:'booked',optimistic:true});occupy(original);}
 else if(kind==='cancel'&&appointment?.status==='booked'){free(appointment);appointment.status='cancelled';appointment.optimistic=true;}
 else if(kind==='reschedule'&&appointment?.status==='booked'&&original){free(appointment);Object.assign(appointment,slotFields(original),{optimistic:true});occupy(original);}
 else if(kind==='slot-status'&&admin&&original){original.is_open=Number(data.is_open);original.optimistic=true;}
 else if(admin&&['create-slot','create-range'].includes(kind)){
  const count=kind==='create-slot'?1:data.count;
  if(!Number.isInteger(count)||count<1||count>12||!Number.isSafeInteger(data.starts_at)||data.starts_at<=now)return state;
  for(let i=0;i<count;i++){const starts_at=data.starts_at+i*3600;slots.push({id:'pending-slot-'+i,starts_at,ends_at:starts_at+3600,session_language:data.session_language,modality:data.modality,format:data.format,is_open:1,booked:0,optimistic:true});}
 }else return state;
 slots.sort((a,b)=>a.starts_at-b.starts_at);appointments.sort((a,b)=>b.starts_at-a.starts_at);
 return {...state,slots,appointments};
}
// Node tests import the same pure projection via a VM; browser uses a classic script.

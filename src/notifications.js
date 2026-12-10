const query=(e,s,...a)=>e.DB.prepare(s).bind(...a);
const subjects={ka:'Gestaltholic — ანგარიშის განახლება',en:'Gestaltholic — account update',ru:'Gestaltholic — обновление аккаунта'};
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
export async function listNotifications(e){
 if(e.ENVIRONMENT!=='local')throw Error('local only');
 const {results}=await query(e,`SELECT n.id,n.kind,n.audience,n.recipient,n.language,n.due_at,n.status,n.processed_at FROM appointment_notifications n ORDER BY n.id DESC LIMIT 200`).all();
 return results.map(n=>({...n,...previewMessage(n)}));
}
// A single atomic update simulates due reminders exactly once. No network, no secrets.
// A reminder that is obsolete, past its slot, or has been superseded by a later reminder is skipped.
export async function processDueNotifications(e,t=Math.floor(Date.now()/1000)){
 if(e.ENVIRONMENT!=='local'||!Number.isSafeInteger(t))return;
 await query(e,`UPDATE appointment_notifications AS n SET status=CASE WHEN EXISTS(
 SELECT 1 FROM appointments a JOIN appointment_slots s ON s.id=a.slot_id JOIN auth_users u ON u.id=a.user_id
 WHERE a.id=n.appointment_id AND a.slot_id=n.slot_id AND a.status='booked' AND s.starts_at>? AND u.disabled=0 AND u.email=n.recipient
 AND (n.kind!='reminder24' OR s.starts_at-3600>?)
 ) THEN 'simulated' ELSE 'skipped' END,processed_at=?
 WHERE n.status='pending' AND n.due_at<=?`,t,t,t,t).run();
}

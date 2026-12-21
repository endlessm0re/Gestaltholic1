'use strict';
const labels={
 prepayment_review:["წინასწარი გადახდა შესამოწმებელია", "Prepayment pending review", "Предоплата на проверке"],
 practice_review:["თერაპევტმა გააუქმა, დაუკავშირდით პრაქტიკას", "Cancelled by therapist · contact the practice", "Отмена терапевтом · свяжитесь с практикой"],
 makeup_due:["გეკუთვნით უფასო სანაცვლო სესია", "Free replacement due", "Полагается бесплатный сеанс"],
 force_client:["კლიენტის ფორსმაჟორი · სესია გადასატანია", "Client emergency · transfer due", "Форс-мажор у клиента · нужен перенос"],
 force_practice:["თერაპევტის ფორსმაჟორი · სესია გადასატანია", "Therapist emergency · transfer due", "Форс-мажор у терапевта · нужен перенос"],
 refunded:["თანხა სრულად დაბრუნდა", "Refunded in full", "Полная сумма возвращена"],
 credit_issued:["თანხა შემდეგ სესიაზე ჩაითვლება", "Credit for next session", "Предоплата перенесена на следующий сеанс"],
 credit_used:["თანხა ჩაითვალა", "Credit used", "Предоплата зачтена"],
 no_prepayment:["წინასწარ არ გადახდილა", "No prepayment received", "Предоплаты не было"],
 makeup_done:["უფასო სანაცვლო სესია ჩატარდა", "Free replacement completed", "Бесплатный сеанс проведён"],
 transfer_done:["გადატანილი სესია ჩატარდა", "Transferred session completed", "Перенесённый сеанс проведён"],

 account:['ანგარიში','Account','Аккаунт'],
 booking:['დაჯავშნა','Book an appointment','Записаться на приём'],
 preview:['ონლაინ დაჯავშნა','ONLINE BOOKING','ОНЛАЙН-ЗАПИСЬ'],
 warning:['დადასტურებული შეხვედრები იხილეთ ქვემოთ. ელფოსტით შეტყობინებები გამორთულია.','Confirmed appointments appear below. Email notifications are off.','Подтверждённые записи появятся ниже. Уведомления по почте отключены.'],
 documentsChanged:['პირობები შეიცვალა. გადატვირთეთ გვერდი.','Documents changed. Reload and review them again.','Условия изменились. Обновите страницу и прочитайте их снова.'],
 confirmed:['ჯავშანი დადასტურებულია.','Appointment confirmed.','Запись подтверждена.'],
 unknownResult:['განაახლეთ სია ხელახლა ცდამდე.','Refresh your appointments before trying again.','Обновите список записей перед повторной попыткой.'],
 upcoming:['მომავალი შეხვედრები','Upcoming','Предстоящие'],
 history:['ისტორია','History and cancellations','История и отмены'],
 minutes:['წთ','min','мин'],
 refresh:['განახლება','Refresh','Обновить'],
 available:['თავისუფალი დროები','Available appointments','Свободное время'],
 timezone:['თბილისის დრო (UTC+4)','Tbilisi time (UTC+4)','Время Тбилиси (UTC+4)'],
 bookingPolicy:["ფასები: ინდივიდუალური — 75 ლარი; წყვილის — 130 ლარი; ჯგუფური — 60 ლარი თითო მონაწილეზე. ჯგუფისთვის სასურველია 5–8 მონაწილე; ჯგუფი შეიძლება ჩატარდეს ხუთზე ნაკლები მონაწილის შემთხვევაშიც, მაქსიმუმ 8 მონაწილით. 24 საათზე ნაკლებ დროში გაუქმებისას და გამოუცხადებლობისას გადასახდელია სესიის სრული საფასური. გადატანა მოითხოვეთ მინიმუმ 24 საათით ადრე. თანხა ავტომატურად არ ჩამოიჭრება. გადახდა ხდება სესიის დაწყებამდე საბანკო გადარიცხვით. მინიმუმ 24 საათით ადრე გაუქმებისას თანხა სრულად ბრუნდება ან შემდეგ სესიაზე ჩაითვლება. თერაპევტის დაგვიანებული გაუქმებისას სანაცვლო სესია უფასოა. ფორსმაჟორისას ორივე მხარეს შეუძლია სესიის გადატანა ჯარიმის გარეშე. თანხა ახალ სესიაზე გადადის და არ ბრუნდება.", "Prices: individual — 75 GEL; couples — 130 GEL; group — 60 GEL per participant. The preferred group size is 5–8; a group may proceed with fewer than five participants, up to a strict maximum of eight. Cancelling less than 24 hours before a session and no-shows make the full session fee payable. Request rescheduling at least 24 hours ahead. No automatic charge is made. Pay by bank transfer before the session. If you cancel at least 24 hours ahead, prepayment is refunded in full or credited to your next session. Late cancellation by the therapist entitles you to a free replacement. In a qualifying emergency either party can reschedule without penalty. Prepayment carries over without a refund.", "Цены: индивидуальная — 75 GEL; парная — 130 GEL; групповая — 60 GEL за участника. Предпочтительный размер группы — 5–8 человек; группа может состояться и при меньшем числе участников, строгий максимум — восемь. При отмене менее чем за 24 часа и неявке подлежит оплате полная стоимость сессии. Перенос необходимо запросить не менее чем за 24 часа. Автоматического списания нет. Оплата банковским переводом до начала сеанса. При отмене не менее чем за 24 часа предоплата возвращается полностью или засчитывается в счёт следующего сеанса. При поздней отмене терапевтом замена бесплатна. При форс-мажоре любая сторона может перенести сеанс без штрафа. Предоплата переносится без возврата."],
 groupNote:['სასურველი ჯგუფის ზომაა 5–8 მონაწილე; ხუთზე ნაკლების შემთხვევაშიც ჯგუფი შეიძლება ჩატარდეს. მაქსიმუმი მკაცრად 8 მონაწილეა.','Preferred group size: 5–8 participants. A group may proceed with fewer than five; the strict maximum is eight.','Предпочтительный размер группы — 5–8 участников. Группа может состояться и при меньшем числе; строгий максимум — восемь.'],
 date:['თარიღი / დრო','Date / time','Дата / время'],
 modality:['სესიის ტიპი','Session type','Тип сеанса'],
 format:['ფორმატი','Format','Формат'],
 language:['სესიის ენა','Session language','Язык сеанса'],
 all:['ყველა','All','Все'],
 individual:['ინდივიდუალური','Individual','Индивидуальный'],
 couples:['წყვილთა','Couples','Парный'],
 online:['ონლაინ','Online','Онлайн'],
 offline:['კაბინეტში','In person','Очно'],
 georgian:['ქართული','Georgian','Грузинский'],
 english:['ინგლისური','English','Английский'],
 russian:['რუსული','Russian','Русский'],
 accept:['ვეთანხმები დაჯავშნის პირობებსა და კონფიდენციალურობის პოლიტიკას.','I agree to the booking Terms and Privacy Policy.','Я принимаю условия записи и политику конфиденциальности.'],
 adultConfirm:['ვადასტურებ, რომ ვარ 18 წლის ან უფროსი. პირადობის დამადასტურებელი დოკუმენტი და დაბადების თარიღი არ მოითხოვება.','I confirm that I am 18 or older. No identity document or date of birth is requested.','Подтверждаю, что мне исполнилось 18 лет. Документ, удостоверяющий личность, и дата рождения не запрашиваются.'],
 terms:['პირობები','Terms','Условия'],
 privacy:['კონფიდენციალურობა','Privacy','Конфиденциальность'],
 notificationLanguage:['შეტყობინებების ენა','Notification language','Язык уведомлений'],
 notificationPrefsHeading:['ელფოსტის შეტყობინებები','Email notifications','Уведомления по email'],
 notificationPrefsDescription:['შეტყობინებები არ შეიცავს ჯავშნის ან ჯანმრთელობის დეტალებს.','Emails contain no appointment or health details.','Письма не содержат подробностей записи или данных о здоровье.'],
 emailNotifications:['მიიღეთ ჯავშნის დადასტურების, გაუქმებისა და ცვლილების ელფოსტა.','Email me booking confirmations, cancellations and changes.','Получать письма о подтверждении, отмене и изменении записи.'],
 reminders:['მიიღეთ შეხვედრის შეხსენებები ელფოსტით.','Email me appointment reminders.','Получать напоминания о встрече по email.'],
 emailConsent:['ვეთანხმები ჯავშანთან დაკავშირებული ელფოსტის მიღებას. თანხმობის გაუქმება ნებისმიერ დროს შემიძლია.','I consent to appointment-related emails. I can withdraw consent at any time.','Я согласен(на) получать письма о записи. Согласие можно отозвать в любое время.'],
 notificationLanguageLabel:['შეტყობინებების ენა','Notification language','Язык уведомлений'],
 savePreferences:['შეტყობინებების პარამეტრების შენახვა','Save email preferences','Сохранить настройки email'],
 consentRequired:['ელფოსტით შეტყობინებების ჩასართავად დაადასტურეთ თანხმობა.','Consent is required to enable email notifications.','Для включения уведомлений по email необходимо согласие.'],
 mine:['ჩემი ჯავშნები','My appointments','Мои записи'],
 book:['დაჯავშნა','Book','Записаться'],
 cancel:['გაუქმება','Cancel','Отменить'],
 reschedule:['გადატანა','Reschedule','Перенести'],
 choose:['აირჩიეთ სხვა დრო','Choose another time','Выберите другое время'],
 booked:['დადასტურებულია','Confirmed','Подтверждена'],
 cancelled:['გაუქმებულია','Cancelled','Отменена'],
 empty:['ჩანაწერები არ არის.','Nothing to display.','Нет записей.'],
 signin:['დაჯავშნისთვის შედით ანგარიშზე.','Sign in to book an appointment.','Войдите в аккаунт, чтобы записаться.'],
 forbidden:['წვდომა არ გაქვთ.','Access denied.','Доступ запрещён.'],
 conflict:['ეს დრო აღარ არის ხელმისაწვდომი ან მოქმედება დაუშვებელია.','This time is unavailable or the action is no longer permitted.','Время недоступно или действие больше не разрешено.'],
 invalid_booking:['შეამოწმეთ ჯავშნის მონაცემები.','Check the booking details.','Проверьте данные записи.'],
 bad_request:['მოთხოვნა უარყოფილია.','Request rejected.','Запрос отклонён.'],
 rate_limited:['ძალიან ბევრი მოთხოვნაა. სცადეთ მოგვიანებით.','Too many requests. Try again later.','Слишком много запросов. Попробуйте позже.'],
 unavailable:['სერვისი მიუწვდომელია. სცადეთ ხელახლა.','Service unavailable. Try again.','Сервис недоступен. Повторите попытку.'],
 saved:['ცვლილება შენახულია.','Change saved.','Изменение сохранено.'],
 saving:['ინახება…','Saving…','Сохранение…'],
 confirmCancel:['გსურთ ჯავშნის გაუქმება?','Cancel this appointment?','Отменить эту запись?'],
 confirmAccept:['დაჯავშნამდე მონიშნეთ პირობებზე თანხმობა.','Accept the terms before booking.','Перед записью примите условия.'],
 confirmAdultRequired:['დაჯავშნა ხელმისაწვდომია მხოლოდ 18 წლის ან უფროსი ასაკის პირებისთვის. დაადასტურეთ სრულწლოვანება.','Booking is available only to people aged 18 or older. Confirm your eligibility to continue.','Запись доступна только лицам от 18 лет. Подтвердите совершеннолетие, чтобы продолжить.']
 ,no_show:['გამოუცხადებლობა','No-show','Неявка'],
 feePayable:['გადასახდელია სესიის სრული საფასური','Full session fee payable','Подлежит оплате полная стоимость сессии'],
 lateCancellation:['გვიანი გაუქმება','Late cancellation','Поздняя отмена'],
 noShowFee:['გამოუცხადებლობა','No-show','Неявка'],
 confirmLateCancel:['გაუქმებამდე 24 საათზე ნაკლები დროა დარჩენილი. გადასახდელია სესიის სრული საფასური. გააუქმოთ?','Less than 24 hours remain. The full session fee will be payable. Cancel?','До встречи осталось менее 24 часов. Подлежит оплате полная стоимость сессии. Отменить?'],
 rescheduleDeadline:['გადატანა შესაძლებელია მხოლოდ შეხვედრამდე არანაკლებ 24 საათით ადრე.','Rescheduling is available only at least 24 hours before the session.','Перенос возможен не менее чем за 24 часа до встречи.'],
 alreadyBooked:['ეს ჯგუფური სესია უკვე დაჯავშნეთ.','You already booked this group session.','Вы уже записаны на эту групповую сессию.'],
 participantCount:['მონაწილე','participant(s)','участников'],
 individual:['ინდივიდუალური','Individual','Индивидуальная'],
 couples:['წყვილის','Couples','Парная'],
 group:['ჯგუფური','Group','Групповая']
};
const $=id=>document.getElementById(id);
const lang=document.documentElement.lang;
const prefs=$('notificationPreferences');
if(prefs){
 labels.warning=['ელფოსტა არჩევითია. პარამეტრები შეინახეთ დაჯავშნამდე.','Email is optional. Save preferences before booking.','Почта по желанию. Сохраните настройки до записи.'];
 labels.reminders=['შემახსენეთ 24 და 1 საათით ადრე','Remind me 24 hours and 1 hour before a session','Напомнить за 24 часа и за час до встречи'];
 labels.notificationPrefsDescription=['ვრცელდება ახალ და გადატანილ ჯავშნებზე. წერილები არ შეიცავს სესიის დროს ან ტიპს.','For new or rescheduled appointments. Messages omit the time and session type.','Для новых и перенесённых записей. Время и тип сеанса в письмах не указываются.'];
 if(prefs.dataset.paused)labels.warning=['გაგზავნა შეჩერებულია. თანხმობის გაუქმება შეგიძლიათ.','Email is paused. You can still withdraw consent.','Отправка приостановлена. Согласие можно отозвать.'];
 prefs.parentNode.insertBefore(prefs,$('slots').closest('section'));
}
let user=null,slots=[],appointments=[],busy=false,message='',isError=false;
const t=key=>labels[key]?.[['ka','en','ru'].indexOf(lang)]||labels.unavailable[['ka','en','ru'].indexOf(lang)];
const locale=()=>({ka:'ka-GE',en:'en-GB',ru:'ru-RU'})[lang];
const dateKey=stamp=>new Date((stamp+14400)*1000).toISOString().slice(0,10);
const dateFormatters=new Map();
const dateText=stamp=>{const key=locale();if(!dateFormatters.has(key))dateFormatters.set(key,new Intl.DateTimeFormat(key,{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Tbilisi'}));return dateFormatters.get(key).format(new Date(stamp*1000));};
const serviceKey=slot=>[slot.modality,slot.format,slot.session_language].join('|');
const sessionMeta=slot=>[t(slot.modality),slot.modality==='group'?`${slot.participant_count}/${slot.capacity} ${t('participantCount')}`:'',t(slot.format),t(slot.session_language==='ka'?'georgian':'russian')].filter(Boolean).join(' · ');
function sessionHeading(row) {
 const info=make('div',undefined,'session-info');
 const time=make('time',dateText(row.starts_at));
 time.dateTime=new Date(row.starts_at*1000).toISOString();
 const price={individual:75,couples:130,group:60}[row.modality];
 info.append(time,make('span',sessionMeta(row)),make('strong',price+' GEL · '+Math.round((row.ends_at-row.starts_at)/60)+' '+t('minutes')));
 return info;
}
async function api(path,data){
 const response=await fetch(path,{cache:'no-store',credentials:'same-origin',...(data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-Booking-Account':user.id,'X-Booking-Documents':document.documentElement.dataset.docs},body:JSON.stringify(data)})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok){const error=Error(result?.error||'unavailable');error.status=response.status;throw error;}
 return result;
}
function setNotice(key,error=false){message=key;isError=error;$('status').textContent=key?t(key):'';$('status').dataset.error=String(error);}
function make(tag,text,className){const element=document.createElement(tag);if(text!==undefined)element.textContent=text;if(className)element.className=className;return element;}
function actionButton(key,callback){const button=make('button',t(key));button.type='button';button.dataset.action=key;button.disabled=busy;button.addEventListener('click',callback);return button;}
function empty(list){list.append(make('p',t('empty'),'empty'));}
function render(){
 document.documentElement.lang=lang;
 document.querySelectorAll('[data-t]').forEach(element=>{element.textContent=t(element.dataset.t);});
 document.querySelectorAll('[data-lang]').forEach(element=>element.setAttribute('aria-pressed',String(element.dataset.lang===lang)));
 $('refresh').disabled=busy;
 if(prefs){prefs.hidden=user?.role!=='customer';prefs.inert=busy;}
 $('identity').textContent=user?.email||t('signin');
 $('bookingNav').hidden=true;
 document.querySelector('[data-t="account"]').href='/account/?lang='+lang;
 document.querySelector('.brand').href='/?lang='+lang;
 $('productionTerms').hidden=false;
 for(const key of ['terms','privacy']){
  const link=$('productionTerms').querySelector('[data-t="'+key+'"]');
  link.href='/'+key+'?lang='+lang;
  link.target='_blank';link.rel='noopener';
 }
 for(const id of ['accept','confirmAdult'])$(id).disabled=busy||user?.role!=='customer';
 document.querySelectorAll('[data-lang]').forEach(el=>el.disabled=busy);
 setNotice(message,isError);
 const slotList=$('slots'),appointmentList=$('appointments');
 slotList.replaceChildren();appointmentList.replaceChildren();
 const availableForService=new Map();
 const reserved=new Set(appointments.filter(a=>a.status==='booked').map(a=>a.slot_id));
 for(const slot of slots)if(slot.starts_at>Date.now()/1000&&!reserved.has(slot.id)){const key=serviceKey(slot);if(!availableForService.has(key))availableForService.set(key,[]);availableForService.get(key).push(slot);}
 const filtered=slots.filter(slot=>slot.starts_at>Date.now()/1000&&
  (!$('filterDate').value||dateKey(slot.starts_at)===$('filterDate').value)&&
  (!$('filterModality').value||slot.modality===$('filterModality').value)&&
  (!$('filterFormat').value||slot.format===$('filterFormat').value)&&
  (!$('filterLanguage').value||slot.session_language===$('filterLanguage').value));
 for(const slot of filtered){
  const entry=make('div',undefined,'entry'),details=make('div'),actions=make('div',undefined,'actions');
  details.append(sessionHeading(slot));
  const button=actionButton('book',()=>{
   if(!$('accept').checked){$('accept').focus();return setNotice('confirmAccept',true);}
   if(!$('confirmAdult').checked){$('confirmAdult').focus();return setNotice('confirmAdultRequired',true);}
   mutate('/api/booking/create',{slot_id:slot.id,accept_terms:true,terms_language:lang,confirm_adult:true});});
  const alreadyBooked=slot.modality==='group'&&reserved.has(slot.id);
  button.disabled=busy||user?.role!=='customer'||alreadyBooked;
  if(alreadyBooked)details.append(make('p',t('alreadyBooked')));
  actions.append(button);entry.append(details,actions);slotList.append(entry);
 }
 if(!slotList.children.length)empty(slotList);
 const now=Date.now()/1000;
 const upcoming=a=>a.status==='booked'&&a.ends_at>now;
 const future=appointments.filter(upcoming).sort((a,b)=>a.starts_at-b.starts_at);
 const history=appointments.filter(a=>!upcoming(a));
 for(const appointment of [...future,...history]){
  if(appointment===future[0])appointmentList.append(make('h3',t('upcoming')));
  if(appointment===history[0])appointmentList.append(make('h3',t('history')));
  const entry=make('div',undefined,'entry'),details=make('div'),actions=make('div',undefined,'actions');
  details.append(sessionHeading(appointment),make('p',t(appointment.status)));
  if(appointment.resolution)details.append(make('p',t(appointment.resolution)));
  if(appointment.fee_payable_gel)details.append(make('p',`${t('feePayable')}: ${appointment.fee_payable_gel} GEL · ${t(appointment.fee_payable_reason==='no_show'?'noShowFee':'lateCancellation')}`));
  if(appointment.status==='booked'&&appointment.starts_at>Date.now()/1000){
   const late=()=>appointment.starts_at-Date.now()/1000<86400;
   actions.append(actionButton('cancel',()=>{if(confirm(t(late()?'confirmLateCancel':'confirmCancel')))mutate('/api/booking/cancel',{appointment_id:appointment.id});}));
   if(appointment.starts_at-Date.now()/1000<86400)details.append(make('p',t('rescheduleDeadline')));
   const candidates=appointment.starts_at-Date.now()/1000>=86400?(availableForService.get(serviceKey(appointment))||[]).filter(slot=>slot.id!==appointment.slot_id):[];
   if(candidates.length){
    const select=make('select'),placeholder=make('option',t('choose'));placeholder.value='';select.append(placeholder);
    for(const slot of candidates){const option=make('option',dateText(slot.starts_at));option.value=slot.id;select.append(option);}
    select.setAttribute('aria-label',t('choose'));select.disabled=busy;
    const move=actionButton('reschedule',()=>{if(select.value)mutate('/api/booking/reschedule',{appointment_id:appointment.id,slot_id:select.value});});
    move.disabled=true;select.addEventListener('change',()=>{move.disabled=busy||!select.value;});actions.append(select,move);
   }
  }
  entry.append(details,actions);appointmentList.append(entry);
 }
 if(!appointmentList.children.length)empty(appointmentList);
}
function resetConsent(){$('accept').checked=false;$('confirmAdult').checked=false;}
function controls(){
 const on=$('emailNotifications').checked;
 for(const id of ['reminderNotifications','emailConsent']){
  $(id).disabled=!on;
  if(!on)$(id).checked=false;
 }
 $('notificationLanguagePreference').disabled=!on;
 if(prefs.dataset.paused){
  $('emailNotifications').disabled=!on;
  $('emailConsent').disabled=true;
  $('reminderNotifications').disabled=true;
  $('notificationLanguagePreference').disabled=true;
  $('saveNotificationPreferences').disabled=on;
 }
}
function setPreferences(p){
 if(!prefs)return;
 $('emailNotifications').checked=p?.email_enabled===1;
 $('emailConsent').checked=p?.email_enabled===1;
 $('reminderNotifications').checked=p?.reminders_enabled===1;
 $('notificationLanguagePreference').value=p?.language||lang;
 controls();
}
if(prefs){
 $('emailNotifications').addEventListener('change',controls);
 $('saveNotificationPreferences').addEventListener('click',()=>{
  const on=$('emailNotifications').checked;
  if(on&&!$('emailConsent').checked){setNotice('consentRequired',true);$('emailConsent').focus();return;}
  mutate('/api/booking/preferences',{email_notifications:on,reminder_notifications:on&&$('reminderNotifications').checked,
   language:$('notificationLanguagePreference').value,consent:on&&$('emailConsent').checked});
 });
}
function clear(){setPreferences(null);user=null;slots=[];appointments=[];resetConsent();}
async function load(){
 const snapshot=await api('/api/booking/snapshot');
 if(!Array.isArray(snapshot.slots)||!Array.isArray(snapshot.appointments))throw Error('unavailable');
 if(user?.id!==snapshot.user?.id)resetConsent();
 ({user,slots,appointments}=snapshot);
 setPreferences(snapshot.preferences);
}
async function refresh(){
 if(busy)return;busy=true;clear();render();
 try{await load();setNotice('');}
 catch(error){clear();setNotice(error.message||'unavailable',true);}
 finally{busy=false;render();}
}
async function mutate(path,data){
 if(busy)return;
 const account=user?.id;
 busy=true;resetConsent();setNotice('saving');render();
 try{
  const result=await api(path,data);
  const create=path.endsWith('/create');
  if(create?result.confirmed!==true:result.ok!==true)throw Error('unknownResult');
  await load();
  setNotice(account===user?.id?(create?'confirmed':'saved'):'signin');
 }catch(error){
  clear();
  if(error.status===409){try{await load();}catch{clear();}}
  setNotice(error.status?error.message:'unknownResult',true);
 }finally{
  busy=false;render();$('status').scrollIntoView({block:'nearest'});
 }
}
document.querySelectorAll('[data-lang]').forEach(button=>button.addEventListener('click',()=>{
 if(!busy)location.assign('/booking?lang='+button.dataset.lang);
}));
for(const id of ['filterDate','filterModality','filterFormat','filterLanguage'])$(id).addEventListener('change',render);
$('refresh').addEventListener('click',refresh);
window.addEventListener('pagehide',()=>{clear();render();});
window.addEventListener('pageshow',event=>{if(event.persisted)refresh();});
render();refresh();

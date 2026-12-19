'use strict';
const labels={
 selectOutcome:["აირჩიეთ მოქმედება","Select an action","Выберите действие"],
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
 confirmPractice:["სესიის გაუქმება თერაპევტის მხრიდან? კლიენტს ჯარიმა არ დაეკისრება.", "Cancel on behalf of the therapist? No client fee applies.", "Отменить от имени терапевта? Штрафа для клиента нет."],
 confirmPracticeLate:["თერაპევტის დაგვიანებული გაუქმება? კლიენტს უფასო სესია ეკუთვნის.", "Record a late therapist cancellation? A free replacement will be due.", "Поздняя отмена терапевтом? Клиенту полагается бесплатный сеанс."],
 forceConfirm:["გააუქმებთ ამ ჯავშანს ჯარიმის გარეშე. გადახდა ახალ სესიაზე გადადის, თანხა არ ბრუნდება. დრო ცალკე შეათანხმეთ.", "Release this booking and waive any fee? Payment carries forward without a refund. Arrange the new time separately.", "Отменить эту запись без штрафа? Оплата переносится без возврата. Согласуйте новую дату отдельно."],
 resolutionConfirm:["დაადასტურეთ მხოლოდ შესრულებული მოქმედება. საიტი თანხას არ გადარიცხავს.", "Confirm only actions already handled outside the site. This does not transfer money.", "Подтвердите только выполненное действие. Сайт не переводит деньги."],
 manageOutcome:["გადახდა და გამონაკლისები", "Payment and exceptions", "Оплата и исключения"],
 applyOutcome:["ჩანაწერის შენახვა", "Record outcome", "Сохранить результат"],
 practiceCancel:["თერაპევტის გაუქმება", "Therapist cancellation", "Отмена терапевтом"],

 account:['ანგარიში','Account','Аккаунт'],booking:['დაჯავშნა','Book an appointment','Записаться'],admin:['მართვის პანელი','Administration','Панель управления'],preview:['ადგილობრივი საცდელი ვერსია','LOCAL TEST PREVIEW','ЛОКАЛЬНАЯ ДЕМО-ВЕРСИЯ'],warning:['გამოიყენეთ მხოლოდ გამოგონილი მონაცემები და @example.test ანგარიშები. რეალური ჯავშნები და ელფოსტა გამორთულია.','Use fictional @example.test accounts only. No real appointments or email notifications.','Используйте только вымышленные аккаунты @example.test. Реальные записи и уведомления отключены.'],refresh:['განახლება','Refresh','Обновить'],available:['თავისუფალი დროები','Available appointments','Свободное время'],timezone:['თბილისის დრო (UTC+4)','Tbilisi time (UTC+4)','Время Тбилиси (UTC+4)'],groupNote:['სასურველი ჯგუფის ზომაა 5–8 მონაწილე; ხუთზე ნაკლების შემთხვევაშიც ჯგუფი შეიძლება ჩატარდეს. მკაცრი მაქსიმუმია 8 მონაწილე; მცირე დასწრების გამო ჯგუფი ავტომატურად არ გაუქმდება ან გადაიდება.','Preferred group size: 5–8 participants. A group may proceed with fewer than five. Strict maximum: eight; lower attendance will not automatically cancel or postpone it.','Предпочтительный размер группы — 5–8 участников; группа может состояться и при меньшем числе. Строгий максимум — восемь; из-за меньшей посещаемости группу автоматически не отменят и не перенесут.'],date:['თარიღი / დრო','Date / time','Дата / время'],modality:['სესიის ტიპი','Session type','Тип сеанса'],format:['ფორმატი','Format','Формат'],language:['სესიის ენა','Session language','Язык сеанса'],all:['ყველა','All','Все'],individual:['ინდივიდუალური','Individual','Индивидуальный'],couples:['წყვილის','Couples','Парный'],group:['ჯგუფური','Group','Групповой'],online:['ონლაინ','Online','Онлайн'],offline:['კაბინეტში','In person','Очно'],georgian:['ქართული','Georgian','Грузинский'],russian:['რუსული','Russian','Русский'],accept:['ვადასტურებ, რომ ეს მხოლოდ გამოგონილი საცდელი ჯავშანია.','I confirm this is a fictional test booking only.','Подтверждаю, что это только тестовая запись.'],mine:['ჩემი ჯავშნები','My appointments','Мои записи'],addSlot:['დროის დამატება','Add available time','Добавить время'],duration:['60 წუთი; მომდევნო 90 დღის განმავლობაში.','60 minutes; within the next 90 days.','60 минут; в пределах следующих 90 дней.'],schedule:['განრიგი','Schedule','Расписание'],allBookings:['ყველა ჯავშანი','All appointments','Все записи'],book:['დაჯავშნა','Book','Записаться'],cancel:['გაუქმება','Cancel','Отменить'],reschedule:['გადატანა','Reschedule','Перенести'],choose:['აირჩიეთ სხვა დრო','Choose another time','Выберите другое время'],close:['დროის დახურვა','Close slot','Закрыть время'],open:['დროის გახსნა','Open slot','Открыть время'],booked:['დაჯავშნილია','Booked','Забронировано'],cancelled:['გაუქმებულია','Cancelled','Отменено'],no_show:['გამოუცხადებლობა','No-show','Неявка'],closed:['დახურულია','Closed','Закрыто'],empty:['ჩანაწერები არ არის.','Nothing to display.','Нет записей.'],signin:['შედით ანგარიშზე.','Sign in using the Account link.','Войдите через ссылку «Аккаунт».'],fictional_account:['გამოიყენეთ @example.test ანგარიში.','Use a fictional @example.test account.','Используйте аккаунт @example.test.'],forbidden:['წვდომა არ გაქვთ.','Access denied.','Доступ запрещён.'],conflict:['ეს დრო აღარ არის ხელმისაწვდომი ან მოქმედება დაუშვებელია.','This time is unavailable or the action is no longer permitted.','Время недоступно или действие больше не разрешено.'],invalid_slot:['შეამოწმეთ თარიღი და დრო.','Check the future date and time (15-minute increments).','Проверьте дату и время (шаг 15 минут).'],invalid_booking:['შეამოწმეთ ჯავშნის მონაცემები.','Check the booking details.','Проверьте данные записи.'],bad_request:['მოთხოვნა უარყოფილია.','Request rejected.','Запрос отклонён.'],unavailable:['სერვისი მიუწვდომელია. სცადეთ ხელახლა.','Service unavailable. Try again.','Сервис недоступен. Повторите попытку.'],saved:['ცვლილება შენახულია.','Change saved.','Изменение сохранено.'],confirmCancel:['გსურთ ჯავშნის გაუქმება?','Cancel this appointment?','Отменить эту запись?'],confirmAccept:['მონიშნეთ საცდელი ჯავშნის თანხმობა.','Confirm the fictional test booking first.','Сначала подтвердите тестовую запись.']
};
Object.assign(labels,{
 bookingPolicy:["ფასები: ინდივიდუალური — 75 ლარი; წყვილის — 130 ლარი; ჯგუფური — 60 ლარი თითო მონაწილეზე. ჯგუფისთვის სასურველია 5–8 მონაწილე; ჯგუფი შეიძლება ჩატარდეს ხუთზე ნაკლები მონაწილის შემთხვევაშიც, მაქსიმუმ 8 მონაწილით. 24 საათზე ნაკლებ დროში გაუქმებისას და გამოუცხადებლობისას გადასახდელია სესიის სრული საფასური. გადატანა მოითხოვეთ მინიმუმ 24 საათით ადრე. თანხა ავტომატურად არ ჩამოიჭრება. გადახდა ხდება სესიის დაწყებამდე საბანკო გადარიცხვით. მინიმუმ 24 საათით ადრე გაუქმებისას თანხა სრულად ბრუნდება ან შემდეგ სესიაზე ჩაითვლება. თერაპევტის დაგვიანებული გაუქმებისას სანაცვლო სესია უფასოა. ფორსმაჟორისას ორივე მხარეს შეუძლია სესიის გადატანა ჯარიმის გარეშე. თანხა ახალ სესიაზე გადადის და არ ბრუნდება.", "Prices: individual — 75 GEL; couples — 130 GEL; group — 60 GEL per participant. The preferred group size is 5–8; a group may proceed with fewer than five participants, up to a strict maximum of eight. Cancelling less than 24 hours before a session and no-shows make the full session fee payable. Request rescheduling at least 24 hours ahead. No automatic charge is made. Pay by bank transfer before the session. If you cancel at least 24 hours ahead, prepayment is refunded in full or credited to your next session. Late cancellation by the therapist entitles you to a free replacement. In a qualifying emergency either party can reschedule without penalty. Prepayment carries over without a refund.", "Цены: индивидуальная — 75 GEL; парная — 130 GEL; групповая — 60 GEL за участника. Предпочтительный размер группы — 5–8 человек; группа может состояться и при меньшем числе участников, строгий максимум — восемь. При отмене менее чем за 24 часа и неявке подлежит оплате полная стоимость сессии. Перенос необходимо запросить не менее чем за 24 часа. Автоматического списания нет. Оплата банковским переводом до начала сеанса. При отмене не менее чем за 24 часа предоплата возвращается полностью или засчитывается в счёт следующего сеанса. При поздней отмене терапевтом замена бесплатна. При форс-мажоре любая сторона может перенести сеанс без штрафа. Предоплата переносится без возврата."],
 groupNote:['სასურველი ჯგუფის ზომაა 5–8 მონაწილე; ხუთზე ნაკლების შემთხვევაშიც ჯგუფი შეიძლება ჩატარდეს. მაქსიმუმი მკაცრად 8 მონაწილეა.','Preferred group size: 5–8 participants. A group may proceed with fewer than five; the strict maximum is eight.','Предпочтительный размер группы — 5–8 участников. Группа может состояться и при меньшем числе; строгий максимум — восемь.'],
 adultConfirm:['ვადასტურებ, რომ ვარ 18 წლის ან უფროსი.','I confirm that I am 18 or older.','Подтверждаю, что мне исполнилось 18 лет.'],
 feePayable:['გადასახდელია სესიის სრული საფასური','Full session fee payable','Подлежит оплате полная стоимость сессии'],
 lateCancellation:['გვიანი გაუქმება','Late cancellation','Поздняя отмена'],
 noShowFee:['გამოუცხადებლობა','No-show','Неявка'],
 confirmLateCancel:['შეხვედრამდე 24 საათზე ნაკლები დრო დარჩა. გადასახდელია სესიის სრული საფასური. გააუქმოთ?','Less than 24 hours remain. The full session fee will be payable. Cancel?','До встречи осталось менее 24 часов. Подлежит оплате полная стоимость сессии. Отменить?'],
 rescheduleDeadline:['გადატანა შესაძლებელია მხოლოდ შეხვედრამდე არანაკლებ 24 საათით ადრე.','Rescheduling is available only at least 24 hours before the session.','Перенос возможен не менее чем за 24 часа до встречи.'],
 alreadyBooked:['ეს ჯგუფური სესია უკვე დაჯავშნეთ.','You already booked this group session.','Вы уже записаны на эту групповую сессию.'],
 participantCount:['მონაწილე','participant(s)','участников'],
 noShowAction:['გამოუცხადებლობის დაფიქსირება','Record no-show','Отметить неявку'],
 confirmNoShow:['დაადასტურეთ, რომ ეს კლიენტი შეხვედრას არ დაესწრო.','Confirm that this client did not attend.','Подтвердите, что клиент не пришёл.']
});
Object.assign(labels,{
 notifications:['შეტყობინებების საცდელი ჟურნალი','Notification preview log','Журнал тестовых уведомлений'],notificationNote:['ელფოსტა არ იგზავნება. მომავალი დროის არჩევით შეხსენებების გამოცდა შეგიძლიათ.','No email is sent. Choose a future time to simulate due reminders, or leave it blank for now.','Письма не отправляются. Выберите будущее время для проверки напоминаний или оставьте поле пустым.'],simulationTime:['საცდელი დრო (არასავალდებულო)','Simulation time (optional)','Тестовое время (необязательно)'],processNotifications:['შეხსენებების გამოცდა','Simulate due reminders','Проверить напоминания'],pending:['მოლოდინში','Pending','Ожидает'],simulated:['სიმულირებულია','Simulated','Смоделировано'],skipped:['გამოტოვებულია','Skipped','Пропущено'],reminder24:['24 საათით ადრე','24-hour reminder','Напоминание за 24 часа'],reminder1:['1 საათით ადრე','1-hour reminder','Напоминание за 1 час'],rescheduled:['გადატანილია','Rescheduled','Перенесено'],customerAudience:['კლიენტი','Customer','Клиент'],adminAudience:['ადმინისტრატორი','Administrator','Администратор'],due:['დაგეგმილი დრო','Due time','Время отправки'],processed:['დამუშავების დრო','Processed time','Время обработки'],notificationLanguage:['შეტყობინებების ენა შეესაბამება დაჯავშნისას არჩეულ ინტერფეისის ენას.','Notification language follows the interface language at booking.','Язык уведомлений соответствует языку интерфейса при записи.']
});
Object.assign(labels,{saving:['ინახება…','Saving — awaiting server confirmation…','Сохранение — ожидаем подтверждения сервера…'],syncFailed:['განაახლეთ გვერდი სტატუსის დასადასტურებლად.','Refresh to confirm the latest status; the server may have saved the change.','Обновите страницу для проверки статуса; сервер мог сохранить изменение.']});
Object.assign(labels,{blocked:['დაბლოკილია','Blocked','Заблокировано']});
const productionLabels={preview:['წარმოების განრიგი','PRODUCTION SCHEDULE','РАБОЧЕЕ РАСПИСАНИЕ'],warning:['ჯავშნები ავტომატურად დასტურდება. ელფოსტა და შეხსენებები გამორთულია.','Appointments are confirmed automatically. Email notifications and reminders are disabled.','Записи подтверждаются автоматически. Уведомления и напоминания по email отключены.']};
if(document.body.dataset.mode==='admin')Object.assign(labels,adminLabels);
const $=id=>document.getElementById(id),admin=document.body.dataset.mode==='admin';
let lang=localStorage.getItem('gestaltholik_lang')||localStorage.getItem('gest_auth_lang')||'ka';if(!['ka','en','ru'].includes(lang))lang='ka';
let user=null,slots=[],appointments=[],notifications=[],blockedDates=[],message='',isError=false,busy=false,environment='local';
const t=k=>labels[k]?.[['ka','en','ru'].indexOf(lang)]||labels.unavailable[['ka','en','ru'].indexOf(lang)];
const fictional=()=>user?.email?.endsWith('@example.test');
const locale=()=>({ka:'ka-GE',en:'en-GB',ru:'ru-RU'})[lang];
const dateKey=s=>new Date((s+14400)*1000).toISOString().slice(0,10);
const dateFormatters=new Map();
const dateText=s=>{const key=locale();if(!dateFormatters.has(key))dateFormatters.set(key,new Intl.DateTimeFormat(key,{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Tbilisi'}));return dateFormatters.get(key).format(new Date(s*1000));};
const sessionMeta=s=>[t(s.modality),s.modality==='group'?`${s.participant_count}/${s.capacity} ${t('participantCount')}`:'',t(s.format),t(s.session_language==='ka'?'georgian':'russian')].filter(Boolean).join(' · ');
function sessionHeading(row) {
 const info=make('div',undefined,'session-info');
 const time=make('time',dateText(row.starts_at));
 time.dateTime=new Date(row.starts_at*1000).toISOString();
 info.append(time,make('span',sessionMeta(row)));
 return info;
}
const desc=s=>[dateText(s.starts_at),sessionMeta(s)].join(' · ');
async function api(path,data){const r=await fetch(path,{cache:'no-store',credentials:'same-origin',...(data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});const j=await r.json().catch(()=>({}));if(!r.ok){const error=Error(j.error||'unavailable');error.status=r.status;throw error;}return j;}
function notice(key,error=false){message=key;isError=error;$('status').textContent=key?t(key):'';$('status').dataset.error=String(error);}
function make(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function button(key,fn){const b=make('button',t(key));b.type='button';b.dataset.action=key;b.disabled=busy;b.addEventListener('click',fn);return b;}
function empty(el){el.append(make('p',t('empty'),'empty'));}
function row(el,s,extra){const e=make('div',undefined,'entry'),d=make('div'),a=make('div',undefined,'actions');d.append(sessionHeading(s));if(extra)d.append(make('p',extra));if(s.resolution)d.append(make('p',t(s.resolution)));if(s.fee_payable_gel)d.append(make('p',`${t('feePayable')}: ${s.fee_payable_gel} GEL · ${t(s.fee_payable_reason==='no_show'?'noShowFee':'lateCancellation')}`));if(s.optimistic)d.append(make('p',t('saving')));e.append(d,a);el.append(e);return a;}
function outcomeControls(actions,x){
 if(!admin||x.optimistic)return;
 const options={
  prepayment_review:['refunded','credit_issued','no_prepayment'],
  credit_issued:['credit_used'],makeup_due:['makeup_done'],
  force_client:['transfer_done'],force_practice:['transfer_done']
 };
 const choices=options[x.resolution]||[];
 if(!x.resolution&&(x.status==='booked'||x.status==='no_show'||x.fee_payable_reason==='late_cancellation')){
  choices.push('force_client','force_practice');
 }
 if(!choices.length)return;
 const panel=make('details',undefined,'outcome');
 const select=make('select');
 select.setAttribute('aria-label',t('manageOutcome'));
 const placeholder=make('option',t('selectOutcome'));placeholder.value='';select.append(placeholder);
 for(const key of choices){
  const option=make('option',t(key));option.value=key;select.append(option);
 }
 const save=button('applyOutcome',()=>{
  const outcome=select.value;
  if(!choices.includes(outcome))return;
  const note=t(outcome.startsWith('force_')?'forceConfirm':'resolutionConfirm');
  if(confirm([x.email,dateText(x.starts_at),t(outcome),note].join('\n'))){
   change('/api/booking/admin/resolve',{appointment_id:x.id,outcome,confirm:true});
  }
 });
 select.disabled=busy;save.disabled=true;
 select.addEventListener('change',()=>save.disabled=busy||!select.value);
 panel.append(make('summary',t('manageOutcome')),select,save);
 actions.append(panel);
}
function render(){document.documentElement.lang=lang;$('refresh').disabled=busy;const candidatesByService=new Map();const now=Date.now()/1000;const serviceKey=x=>[x.modality,x.format,x.session_language].join('|');for(const s of slots){if((!admin||(s.is_open&&!s.is_blocked&&(s.modality==='group'?s.participant_count<s.capacity:!s.booked)))&&s.starts_at>now){const k=serviceKey(s);if(!candidatesByService.has(k))candidatesByService.set(k,[]);candidatesByService.get(k).push(s);}}document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));document.querySelectorAll('[data-lang]').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.lang===lang)));$('identity').textContent=user?.email||t('signin');$('adminNav').hidden=user?.role!=='admin';$('bookingNav').hidden=!admin;notice(message,isError);const sl=$('slots'),ap=$('appointments');sl.replaceChildren();ap.replaceChildren();
 if(admin){$('createSlot').querySelector('button').disabled=busy||user?.role!=='admin';for(const s of dashboardSlots()){const state=s.is_blocked?'blocked':!s.is_open?'closed':s.modality==='group'?(s.participant_count<s.capacity?'available':'booked'):s.booked?'booked':'available';const a=row(sl,s,t(state));if((s.modality==='group'||!s.booked)&&!s.is_blocked)a.append(button(s.is_open?'close':'open',()=>change('/api/booking/admin/slot-status',{slot_id:s.id,is_open:!s.is_open})));}}
 else{const filtered=slots.filter(s=>(!$('filterDate').value||dateKey(s.starts_at)===$('filterDate').value)&&(!$('filterModality').value||s.modality===$('filterModality').value)&&(!$('filterFormat').value||s.format===$('filterFormat').value)&&(!$('filterLanguage').value||s.session_language===$('filterLanguage').value));for(const s of filtered){const a=row(sl,s);const b=button('book',()=>{if(!$('accept').checked)return notice('confirmAccept',true);if(!$('confirmAdult').checked)return notice('confirmAdultRequired',true);change('/api/booking/create',{slot_id:s.id,accept_test_terms:true,notification_language:lang,confirm_adult:true});});b.disabled=busy||!fictional()||(s.modality==='group'&&appointments.some(x=>x.status==='booked'&&x.slot_id===s.id));a.append(b);}}
 if(!sl.children.length)empty(sl);
 for(const x of (admin?dashboardAppointments():appointments)){const a=row(ap,x,[t(x.status),...(admin?[x.email]:[])].join(' · '));outcomeControls(a,x);if(x.status==='booked'&&x.starts_at>Date.now()/1000){const late=x.starts_at-Date.now()/1000<86400;a.append(button(admin?'practiceCancel':'cancel',()=>{if(confirm(t(admin?(late?'confirmPracticeLate':'confirmPractice'):(late?'confirmLateCancel':'confirmCancel'))))change(admin?'/api/booking/admin/cancel':'/api/booking/cancel',{appointment_id:x.id});}));if(late)a.append(make('p',t('rescheduleDeadline')));else{const candidates=(candidatesByService.get(serviceKey(x))||[]).filter(s=>s.id!==x.slot_id);if(candidates.length){const select=make('select');select.disabled=busy;select.setAttribute('aria-label',t('choose'));const first=make('option',t('choose'));first.value='';select.append(first);for(const s of candidates){const op=make('option',dateText(s.starts_at));op.value=s.id;select.append(op);}const move=button('reschedule',()=>{if(select.value){if(!admin||confirm(t('confirmMove')))change(admin?'/api/booking/admin/reschedule':'/api/booking/reschedule',{appointment_id:x.id,slot_id:select.value});}});move.disabled=true;select.addEventListener('change',()=>move.disabled=busy||!select.value);a.append(select,move);}}}else if(admin&&x.status==='booked'&&x.ends_at<=Date.now()/1000){a.append(button('noShowAction',()=>{if(confirm(t('confirmNoShow')))change('/api/booking/admin/no-show',{appointment_id:x.id});}));}}
 if(!ap.children.length)empty(ap);
 if(admin){renderDashboard();const list=$('notificationList');list.replaceChildren();$('processNotifications').disabled=busy||user?.role!=='admin';for(const n of notifications){const item=make('details',undefined,'notification');item.append(make('summary',[t(n.kind),t(n.status),n.recipient].join(' · ')));item.append(make('p',[t(n.audience==='admin'?'adminAudience':'customerAudience'),n.language.toUpperCase(),t('due')+': '+dateText(n.due_at)].join(' · ')));if(n.processed_at!==null)item.append(make('p',t('processed')+': '+dateText(n.processed_at)));item.append(make('strong',n.subject),make('p',n.body,'notification-body'));list.append(item);}if(!notifications.length)empty(list);}
 if(admin&&environment==='production'){const index=['ka','en','ru'].indexOf(lang);document.querySelector('[data-t="preview"]').textContent=productionLabels.preview[index];document.querySelector('[data-t="warning"]').textContent=productionLabels.warning[index];$('notificationsPanel').hidden=true;document.querySelector('.dashboard-nav a[href="#notificationsPanel"]').hidden=true;}

}
function clearRecords(){user=null;slots=[];appointments=[];notifications=[];blockedDates=[];}
function state(){return {user,slots,appointments,notifications,blockedDates};}
function replaceState(s){({user,slots,appointments,notifications,blockedDates}=s);}
async function load(){
 try{const next=await api(admin?'/api/booking/admin/snapshot':'/api/booking/snapshot');replaceState(next);environment=next.environment||'local';if(!admin&&!fictional())notice(user?'fictional_account':'signin',true);}
 catch(e){clearRecords();throw e;}
}
async function refresh(){if(busy)return;busy=true;render();try{await load();if(admin?user?.role==='admin':fictional())notice('');}catch(e){notice(e.message,true);}finally{busy=false;render();}}
async function change(path,data){
 if(busy)return;
 busy=true;const before=state();replaceState(optimisticBooking(before,path,data));notice('saving');render();
 let accepted=false,failed=null;
 try{await api(path,data);accepted=true;}catch(e){failed=e;replaceState(before);if(e.status===401||e.status===403)clearRecords();notice(e.status&&e.status<500?e.message:'syncFailed',true);render();}
 try{await load();if(accepted)notice('saved');else if(failed)notice(failed.status&&failed.status<500?failed.message:'syncFailed',true);}
 catch(e){notice(e.status===401||e.status===403?e.message:'syncFailed',true);}
 finally{busy=false;render();}
}
document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>{lang=b.dataset.lang;localStorage.setItem('gestaltholik_lang',lang);localStorage.setItem('gest_auth_lang',lang);render();}));$('refresh').addEventListener('click',refresh);
if(admin){initDashboard();$('processNotifications').addEventListener('click',()=>{const raw=$('simulateTime').value;const as_of=raw?Date.parse(raw+'+04:00')/1000:null;if(raw&&!Number.isSafeInteger(as_of))return notice('invalid_slot',true);change('/api/booking/admin/process-notifications',raw?{as_of}:{});});$('createSlot').addEventListener('submit',e=>{e.preventDefault();const raw=$('start').value;const start=Date.parse(raw+'+04:00')/1000;if(!Number.isSafeInteger(start))return notice('invalid_slot',true);change('/api/booking/admin/create-slot',{starts_at:start,modality:$('modality').value,format:$('format').value,session_language:$('sessionLanguage').value});});}else{for(const id of ['filterDate','filterModality','filterFormat','filterLanguage'])$(id).addEventListener('change',render);const modality=new URLSearchParams(location.search).get('modality');if(['individual','couples'].includes(modality))$('filterModality').value=modality;}
render();refresh();

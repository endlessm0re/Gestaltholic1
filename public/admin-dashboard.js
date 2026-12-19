'use strict';
// Classic script loaded only on the server-authorized admin page. The shared
// booking script owns the session, API requests and rendering of mutable records.
const adminLabels={
 overview:['მიმოხილვა','Overview','Обзор'],dashboardScope:['მონაცემები: მაქსიმუმ 1000 მომავალი დრო და 500 ბოლო ჯავშანი.','Based on loaded records: up to 1,000 future slots and 500 latest appointments.','По загруженным данным: до 1000 будущих слотов и 500 последних записей.'],today:['დღეს','Today','Сегодня'],calendar:['კალენდარი','Appointment calendar','Календарь записей'],month:['თვე','Month','Месяц'],week:['კვირა','Week','Неделя'],prev:['წინა','Previous','Назад'],next:['შემდეგი','Next','Вперёд'],calendarHint:['აირჩიეთ დღე განრიგისა და ჯავშნების გასაფილტრად. რიცხვები აჩვენებს თავისუფალ და დაჯავშნილ დროებს.','Select a day to filter the schedule and appointments. Counts show open and booked times.','Выберите день для фильтрации расписания и записей. Числа показывают свободное и забронированное время.'],allDates:['ყველა თარიღი','All dates','Все даты'],useDay:['ამ დღეზე დროის დამატება','Add time on this day','Добавить время на этот день'],bulkSlots:['რამდენიმე დროის დამატება','Add consecutive slots','Добавить несколько слотов'],rangeNote:['1–12 ერთსაათიანი სესია შესვენების გარეშე. გადაკვეთისას არცერთი არ დაემატება.','1–12 consecutive 60-minute sessions, no breaks. If any overlap, none are added.','1–12 последовательных сеансов по 60 минут без перерыва. При пересечении ни один не добавится.'],slotCount:['დროების რაოდენობა','Number of slots','Количество слотов'],statusFilter:['სტატუსი','Status','Статус'],searchEmail:['ძებნა ელფოსტით','Search by email','Поиск по email'],resetFilters:['ფილტრების გასუფთავება','Reset filters','Сбросить фильтры'],showing:['ნაჩვენებია','Showing','Показано'],statOpen:['მომავალი თავისუფალი დროები','Upcoming open slots','Будущие свободные слоты'],statBooked:['მომავალი ჯავშნები','Upcoming bookings','Предстоящие записи'],statCancelled:['გაუქმებული ჯავშნები','Cancelled records','Отменённые записи'],statToday:['დღევანდელი ჯავშნები','Today’s bookings','Записи на сегодня'],confirmMove:['გსურთ ჯავშნის დროის შეცვლა?','Reschedule this appointment?','Перенести эту запись?'],dayPast:['გასული დღეა','This day has passed','Этот день прошёл'],countOpen:['თავისუფალი','Open','Свободно'],countBooked:['ჯავშანი','Booked','Записей'],rangeEnd:['დასრულება','Ends','Окончание']
};
Object.assign(adminLabels,{
 dashboardScope:['მონაცემები: მაქსიმუმ 1000 მომავალი დრო, 500 მომავალი და 500 გასული ჯავშანი.','Based on loaded records: up to 1,000 future slots, 500 upcoming and 500 past appointments.','По загруженным данным: до 1000 будущих слотов, 500 предстоящих и 500 прошедших записей.'],
 appointmentTime:['პერიოდი','Date range','Период'],
 upcoming:['მომავალი','Upcoming','Предстоящие'],
 past:['გასული','Past','Прошедшие'],
 blockDate:['დღის დაბლოკვა','Block date','Заблокировать дату'],
 unblockDate:['დღის განბლოკვა','Unblock date','Разблокировать дату'],
 dateBlocked:['თარიღი დაბლოკილია','Date is blocked','Дата заблокирована'],
 confirmBlockDate:['დაიბლოკოს ეს თარიღი? არსებული ჯავშნები უცვლელი დარჩება.','Block this date? Existing appointments will remain unchanged.','Заблокировать эту дату? Существующие записи не изменятся.']
});
Object.assign(adminLabels,{
 statNoShow:['გამოუცხადებლობები','No-shows','Неявки'],
 no_show:['გამოუცხადებლობა','No-show','Неявка'],
 noShowAction:['გამოუცხადებლობის დაფიქსირება','Record no-show','Отметить неявку'],
 confirmNoShow:['დაადასტურეთ, რომ ეს კლიენტი შეხვედრას არ დაესწრო.','Confirm that this client did not attend.','Подтвердите, что клиент не пришёл.']
});
Object.assign(adminLabels,{
 privacyOperations:['მონაცემთა დაცვა','Privacy operations','Защита данных'],
 privacyOperationsNote:['მონაცემებზე წვდომა იზღუდება უფლებამოსილი ადმინისტრატორით. მოთხოვნები და ცვლილებები აღირიცხება.','Access is limited to authorized administrators. Data requests and changes are audited.','Доступ разрешён только уполномоченным администраторам. Запросы и изменения журналируются.'],
 exportCustomerData:['კლიენტის მონაცემების ექსპორტი','Export customer data','Экспорт данных клиента'],
 customerEmail:['კლიენტის ელფოსტა','Customer email','Email клиента'],
 confirmCustomerEmail:['დაადასტურეთ ელფოსტა','Confirm email','Подтвердите email'],
 exportData:['ექსპორტი JSON ფაილად','Export JSON','Экспорт JSON'],
 stageDeletionRequest:['წაშლის მოთხოვნის განხილვა','Stage a deletion request','Зафиксировать запрос на удаление'],
 deletionNoErase:['მოთხოვნა მხოლოდ განხილვის რიგში ჩაიწერება. ამ მოქმედებით ანგარიში ან ჯავშანი არ იშლება.','Requests are staged for review only. This action does not delete accounts or appointments.','Запрос только ставится в очередь на рассмотрение. Данные и записи не удаляются.'],
 requestSource:['მოთხოვნის წყარო','Request source','Источник запроса'],
 customerRequest:['კლიენტის მოთხოვნა','Customer request','Запрос клиента'],
 administratorInitiated:['ადმინისტრატორის ინიცირებული განხილვა','Administrator-initiated review','Инициировано администратором'],
 confirmStageDeletion:['დამოუკიდებლად გადავამოწმე მოთხოვნის წყარო და ვადასტურებ განხილვას; მონაცემები არ იშლება.','I independently verified the request or authority and confirm staging it for review; no data will be deleted.','Я независимо проверил(а) запрос или полномочия и подтверждаю постановку на рассмотрение; данные не удаляются.'],
 stageRequest:['განხილვის რიგში დამატება','Stage for review','Поставить на рассмотрение'],
 deletionReviewQueue:['წაშლის მოთხოვნების რიგი','Deletion request review queue','Очередь запросов на удаление'],
 refreshPrivacy:['განახლება','Refresh privacy records','Обновить записи'],
 retentionRules:['მონაცემთა შენახვის წესები','Retention settings','Настройки хранения данных'],
 retentionRulesNote:['ვადები ნაგულისხმევად ცარიელია. ვადის მითითება მოითხოვს დამტკიცების ცნობას; ავტომატური წაშლა არ სრულდება.','Periods start unset and require an approval reference. No automatic deletion is performed.','Сроки изначально не заданы и требуют ссылки на согласование. Автоматическое удаление не выполняется.'],
 privacyAudit:['კონფიდენციალურობის მოქმედებების ჟურნალი','Privacy audit log','Журнал действий с данными'],
 noRequests:['მოთხოვნები არ არის.','No requests.','Запросов нет.'],
 noAudit:['ჟურნალის ჩანაწერები არ არის.','No audit entries.','Записей в журнале нет.'],
 privacyNotLoaded:['ჩანაწერების სანახავად დააჭირეთ „განახლება“-ს.','Select Refresh privacy records to load these records.','Нажмите «Обновить записи», чтобы загрузить их.'],
 pendingReview:['მოლოდინში განხილვისა','Pending review','Ожидает рассмотрения'],
 reviewedNoAction:['განხილულია — მონაცემები არ წაშლილა','Reviewed — no data deleted','Рассмотрено — данные не удалялись'],
 rejected:['უარყოფილია','Rejected','Отклонено'],
 reviewNoDeletion:['განხილულია, არ იშლება','Mark reviewed — no deletion','Рассмотрено, без удаления'],
 rejectRequest:['უარყოფა','Reject request','Отклонить запрос'],
 retentionDays:['შენახვის ვადა (დღეები; ცარიელი = დაუდგენელი)','Retention period (days; blank = unset)','Срок хранения (дни; пусто = не задан)'],
 approvalReference:['დამტკიცების მითითება','Approval reference','Ссылка на согласование'],
 saveRule:['შენახვა','Save setting','Сохранить'],
 exportReady:['ექსპორტის ფაილი ჩამოიტვირთა.','Export downloaded.','Файл экспорта загружен.'],
 deletionStaged:['მოთხოვნა განხილვის რიგში დაემატა; მონაცემები არ წაშლილა.','Request staged for review; no data was deleted.','Запрос поставлен на рассмотрение; данные не удалялись.'],
 deletionReviewed:['განხილვა შენახულია; მონაცემები არ წაშლილა.','Review recorded; no data was deleted.','Рассмотрение записано; данные не удалялись.'],
 deletionRejected:['მოთხოვნა უარყოფილია; მონაცემები არ წაშლილა.','Request rejected; no data was deleted.','Запрос отклонён; данные не удалялись.'],
 privacyFailure:['მონაცემების ოპერაცია ვერ შესრულდა. გადაამოწმეთ წვდომა და სცადეთ ხელახლა.','Privacy operation failed. Verify access and try again.','Операция с данными не выполнена. Проверьте доступ и повторите попытку.'],
 requestPending:['ამ ანგარიშისთვის მოთხოვნა უკვე მოლოდინშია.','A request for this account is already pending.','Для этого аккаунта уже есть ожидающий запрос.'],
 reviewUnavailable:['მოთხოვნის განხილვა ვერ შესრულდა. ის შესაძლოა უკვე დამუშავებულია ან თქვენ თავად შექმენით.','Could not review the request. It may already be handled or you may have created it.','Не удалось рассмотреть запрос. Возможно, он уже обработан или создан вами.'],
 invalidRetention:['ვადის მნიშვნელობა ან დამტკიცების მითითება არასწორია.','Retention period or approval reference is invalid.','Срок хранения или ссылка на согласование указаны неверно.'],
 confirmReview:['მოთხოვნის განხილვა ჩაიწერება; მონაცემები არ იშლება.','Record this review? No data will be deleted.','Записать рассмотрение? Данные не удаляются.'],
 confirmReject:['მოთხოვნა უარყოფილი იქნება; მონაცემები არ იშლება.','Reject this request? No data will be deleted.','Отклонить запрос? Данные не удаляются.'],
 dataExport:['მონაცემების ექსპორტი','Data export','Экспорт данных'],
 deletionStagedAction:['წაშლის მოთხოვნა განხილვის რიგში დაემატა','Deletion request staged','Запрос на удаление поставлен на рассмотрение'],
 deletionReviewAction:['წაშლის მოთხოვნა განხილულია','Deletion request reviewed','Запрос на удаление рассмотрен'],
 retentionUpdatedAction:['შენახვის პარამეტრი შეიცვალა','Retention setting updated','Настройка хранения изменена'],
 retention_accounts:['ანგარიშები','Accounts','Аккаунты'],
 retention_authentication_security:['ავტორიზაციისა და უსაფრთხოების ჩანაწერები','Authentication and security records','Записи аутентификации и безопасности'],
 retention_appointments:['ჯავშნები','Appointments','Записи на встречи'],
 retention_notification_preferences:['შეტყობინებების პარამეტრები','Notification preferences','Настройки уведомлений'],
 retention_notification_outbox:['შეტყობინებების რიგი','Notification outbox','Очередь уведомлений'],
 retention_notification_suppressions:['შეზღუდული მიმღებები','Suppressed recipients','Подавленные получатели'],
 retention_notification_webhook_events:['შეტყობინებების webhook-ჩანაწერები','Notification webhook events','События webhook уведомлений'],
 retention_notification_consent_history:['შეტყობინების თანხმობის ისტორია','Notification consent history','История согласий на уведомления'],
 retention_privacy_deletion_requests:['მონაცემების წაშლის მოთხოვნები','Data deletion requests','Запросы на удаление данных'],
 retention_privacy_admin_audit:['ადმინისტრატორის აუდიტის ჟურნალი','Administrator audit log','Журнал аудита администратора']
});
const civil=(d)=>new Date(d+'T00:00:00Z');
const civilKey=d=>d.toISOString().slice(0,10);
function shiftDay(d,n){const x=civil(d);x.setUTCDate(x.getUTCDate()+n);return civilKey(x);}
function monthFirst(d){return d.slice(0,7)+'-01';}
function shiftMonth(d,n){const x=civil(monthFirst(d));x.setUTCMonth(x.getUTCMonth()+n);return civilKey(x);}
function weekFirst(d){return shiftDay(d,-((civil(d).getUTCDay()+6)%7));}
const dayFormatters=new Map();
const dayFormat=(d,options)=>{const key=JSON.stringify([locale(),options]);if(!dayFormatters.has(key))dayFormatters.set(key,new Intl.DateTimeFormat(locale(),{timeZone:'UTC',...options}));return dayFormatters.get(key).format(civil(d));};
let calendarAnchor=null,calendarView='month',daySelection='';
Object.assign(adminLabels,{"reviewQueue": ["შენახვის ვადის გასვლის შემოწმება", "Review expired periods", "Проверить сроки хранения"], "reviewNext": ["შემდეგი", "Next", "Далее"], "accountPeriod": ["ბოლო აქტივობიდან 12 თვე", "12 months from last activity", "12 месяцев с последней активности"], "historyPeriod": ["სესიის დაგეგმილი დასრულებიდან 12 თვე", "12 months from scheduled session end", "12 месяцев с планового окончания сеанса"], "retentionRulesNote": ["ვადის გასვლა მოითხოვს შემოწმებას. ავტომატურად არაფერი იშლება.", "Review records when their period ends. Nothing is automatically deleted.", "По окончании срока проверьте записи. Автоматического удаления нет."]});
let privacyLoaded=false,privacyRequests=[],privacyRetention=[],privacyAudit=[];
function slotState(s){if(s.is_blocked)return 'blocked';if(!s.is_open)return 'closed';if(s.modality==='group')return s.participant_count<s.capacity?'available':'booked';return s.booked?'booked':'available';}
function dashboardSlots(){return slots.filter(s=>(!daySelection||dateKey(s.starts_at)===daySelection)&&(!$('slotFilter').value||slotState(s)===$('slotFilter').value));}
function dashboardAppointments(){const q=$('appointmentSearch').value.trim().toLowerCase(),period=$('appointmentTime').value,now=Date.now()/1000;return appointments.filter(a=>(!daySelection||dateKey(a.starts_at)===daySelection)&&(!period||(period==='upcoming'?a.starts_at>=now:a.starts_at<now))&&(!q||a.email.toLowerCase().includes(q))&&(!$('appointmentFilter').value||a.status===$('appointmentFilter').value)&&(!$('appointmentModality').value||a.modality===$('appointmentModality').value)&&(!$('appointmentFormat').value||a.format===$('appointmentFormat').value)&&(!$('appointmentLanguage').value||a.session_language===$('appointmentLanguage').value)).sort((a,b)=>period==='upcoming'?a.starts_at-b.starts_at:b.starts_at-a.starts_at);}
function rangePreview(){const raw=$('rangeStart').value,count=Number($('rangeCount').value),start=Date.parse(raw+'+04:00')/1000; $('rangePreview').textContent=Number.isSafeInteger(start)&&Number.isInteger(count)&&count>=1&&count<=12?t('rangeEnd')+': '+dateText(start+count*3600):'';}
function renderDashboard(){
 const now=Date.now()/1000,today=dateKey(Math.floor(now));calendarAnchor??=today;
 const authorized=user?.role==='admin';
 for(const id of ['overview','calendarPanel','availability','schedulePanel','appointmentsPanel','notificationsPanel'])$(id).hidden=!authorized;
 document.querySelector('.dashboard-nav').hidden=!authorized;
 $('createRange').querySelector('button').disabled=busy||!authorized;
 const active=appointments.filter(a=>a.status==='booked'||a.status==='no_show'),todayRows=active.filter(a=>dateKey(a.starts_at)===today).sort((a,b)=>a.starts_at-b.starts_at);
 const stats=$('dashboardStats');stats.replaceChildren();for(const [key,n] of [['statToday',todayRows.length],['statOpen',slots.filter(s=>s.starts_at>now&&slotState(s)==='available').length],['statBooked',active.filter(a=>a.starts_at>now).length],['statCancelled',appointments.filter(a=>a.status==='cancelled').length],['statNoShow',appointments.filter(a=>a.status==='no_show').length]]){const item=make('div',undefined,'stat');item.append(make('span',t(key)),make('strong',String(n)));stats.append(item);}
 const daily=$('todayList');daily.replaceChildren();for(const a of todayRows){const e=make('div',undefined,'today-entry');e.append(make('strong',desc(a)),make('span',a.email));daily.append(e);}if(!daily.children.length)empty(daily);
 const start=calendarView==='month'?weekFirst(monthFirst(calendarAnchor)):weekFirst(calendarAnchor),end=calendarView==='month'?shiftMonth(calendarAnchor,1):shiftDay(start,7);
 $('calendarTitle').textContent=calendarView==='month'?dayFormat(calendarAnchor,{month:'long',year:'numeric'}):dayFormat(start,{dateStyle:'medium'})+' – '+dayFormat(shiftDay(end,-1),{dateStyle:'medium'});
 $('calendarMonth').setAttribute('aria-pressed',String(calendarView==='month'));$('calendarWeek').setAttribute('aria-pressed',String(calendarView==='week'));
 const dailyCounts=new Map();const addCount=(stamp,key)=>{const day=dateKey(stamp);if(!dailyCounts.has(day))dailyCounts.set(day,{open:0,booked:0});dailyCounts.get(day)[key]++;};for(const s of slots)if(slotState(s)==='available')addCount(s.starts_at,'open');for(const a of active)addCount(a.starts_at,'booked');
 const grid=$('calendarGrid');grid.replaceChildren();for(let i=0;i<7;i++)grid.append(make('span',dayFormat(shiftDay(start,i),{weekday:'short'}),'weekday'));
 const days=calendarView==='month'?Math.ceil((civil(end)-civil(start))/604800000)*7:7;
 for(let i=0;i<days;i++){const day=shiftDay(start,i),{open,booked}=dailyCounts.get(day)||{open:0,booked:0},blocked=blockedDates.includes(day);const cell=make('button',undefined,'calendar-day');cell.type='button';cell.dataset.day=day;cell.setAttribute('aria-pressed',String(daySelection===day));if(day===today)cell.setAttribute('aria-current','date');if(calendarView==='month'&&day.slice(0,7)!==calendarAnchor.slice(0,7))cell.classList.add('other-month');if(blocked)cell.classList.add('blocked-day');cell.setAttribute('aria-label',dayFormat(day,{dateStyle:'full'})+' · '+t('countOpen')+' '+open+' · '+t('countBooked')+' '+booked+(blocked?' · '+t('dateBlocked'):''));cell.append(make('strong',String(civil(day).getUTCDate())));if(open)cell.append(make('span','○ '+open,'day-open'));if(booked)cell.append(make('span','● '+booked,'day-booked'));if(blocked)cell.append(make('span',t('dateBlocked'),'day-blocked'));cell.addEventListener('click',()=>{daySelection=day;render();document.querySelector(`[data-day="${day}"]`)?.focus();});grid.append(cell);}
 $('selectedDay').textContent=daySelection?dayFormat(daySelection,{dateStyle:'full'}):t('allDates');$('clearDay').disabled=!daySelection;$('useDay').disabled=!daySelection||daySelection<today||!authorized;
 const blocked=daySelection&&blockedDates.includes(daySelection),maxDay=dateKey(Math.floor(now)+90*86400);$('dayBlockStatus').textContent=blocked?t('dateBlocked'):'';$('toggleBlockDate').textContent=t(blocked?'unblockDate':'blockDate');$('toggleBlockDate').disabled=busy||!daySelection||!authorized||(!blocked&&(daySelection<today||daySelection>maxDay));
 $('slotCountText').textContent=t('showing')+' '+dashboardSlots().length+' / '+slots.length;$('appointmentCountText').textContent=t('showing')+' '+dashboardAppointments().length+' / '+appointments.length;rangePreview();
 $('privacyPanel').hidden=!authorized||environment!=='production';
 const privacyNav=document.querySelector('.dashboard-nav a[href="#privacyPanel"]');
 if(privacyNav)privacyNav.hidden=!authorized||environment!=='production';
 renderPrivacyPanel();
}
function privacyError(error){
 const message=error?.message;
 return message==='request_pending'?'requestPending':message==='review_unavailable'?'reviewUnavailable':message==='invalid_retention_rule'?'invalidRetention':'privacyFailure';
}
function renderPrivacyPanel(){
 const requests=$('privacyRequests'),retention=$('privacyRetention'),audit=$('privacyAuditEntries');
 if(!requests||!retention||!audit)return;
 requests.replaceChildren();retention.replaceChildren();audit.replaceChildren();
 if(!privacyLoaded){requests.append(make('p',t('privacyNotLoaded'),'empty'));return;}
 const statusKey={pending_review:'pendingReview',reviewed_no_action:'reviewedNoAction',rejected:'rejected'};
 for(const item of privacyRequests){
  const entry=make('div',undefined,'privacy-entry'),details=make('div'),actions=make('div',undefined,'actions');
  details.append(make('strong',item.subject_email||item.id),make('p',[t(statusKey[item.status]||'pendingReview'),item.source,dateText(item.created_at)].join(' · ')));
  if(item.status==='pending_review'){
   const review=button('reviewNoDeletion',()=>reviewDeletion(item.id,'reviewed_no_action'));
   const reject=button('rejectRequest',()=>reviewDeletion(item.id,'rejected'));
   actions.append(review,reject);
  }
  entry.append(details,actions);requests.append(entry);
 }
 if(!requests.children.length)empty(requests);
 const queue=make('div');
 async function review(offset){
  try{
   const result=await api('/api/booking/admin/privacy/retention-review?offset='+offset);
   queue.replaceChildren();
   for(const r of result.records)queue.append(make('p',[t('retention_'+r.category),r.email,dateText(r.review_at),r.record_id].join(' · ')));
   if(!result.records.length)empty(queue);
   if(result.next!==null)queue.append(button('reviewNext',()=>review(result.next)));
  }catch(error){notice(privacyError(error),true);}
 }
 retention.append(button('reviewQueue',()=>review(0)),queue);
 for(const rule of privacyRetention){
  const form=make('form',undefined,'privacy-rule'),title=make('strong',t('retention_'+rule.category));
  if(rule.review_months===12){
   const line=make('p');line.append(title,' · '+t(rule.category==='accounts'?'accountPeriod':'historyPeriod'));
   retention.append(line);continue;
  }
  const periodLabel=make('label'),periodName=make('span',t('retentionDays')),period=make('input');
  period.type='number';period.min='1';period.step='1';period.value=rule.retention_days===null?'':String(rule.retention_days);
  const referenceLabel=make('label'),referenceName=make('span',t('approvalReference')),reference=make('input');
  reference.maxLength=120;reference.value=rule.approval_reference||'';
  periodLabel.append(periodName,period);referenceLabel.append(referenceName,reference);
  const save=make('button',t('saveRule'));save.type='submit';form.append(title,periodLabel,referenceLabel,save);
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   const raw=period.value.trim(),ref=reference.value.trim();
   try{
    await api('/api/booking/admin/privacy/retention',{
     category:rule.category,retention_days:raw===''?null:Number(raw),
     approval_reference:raw===''?null:ref,confirm:true
    });
    notice('saved');await loadPrivacyPanel();
   }catch(error){notice(privacyError(error),true);}
  });
  retention.append(form);
 }
 if(!privacyRetention.length)empty(retention);
 const actionKeys={data_export:'dataExport',deletion_request_staged:'deletionStagedAction',deletion_request_reviewed:'deletionReviewAction',retention_rule_updated:'retentionUpdatedAction'};
 for(const item of privacyAudit){
  const entry=make('div',undefined,'privacy-entry'),details=make('div');
  details.append(make('strong',t(actionKeys[item.action]||'privacyOperations')),
   make('p',[item.actor_email||'',item.subject_email||'',dateText(item.created_at)].filter(Boolean).join(' · ')));
  entry.append(details);audit.append(entry);
 }
 if(!audit.children.length)empty(audit);
}
async function loadPrivacyPanel(){
 if(environment!=='production'||user?.role!=='admin')return;
 try{
  const [requestData,retentionData,auditData]=await Promise.all([
   api('/api/booking/admin/privacy/requests'),
   api('/api/booking/admin/privacy/retention'),
   api('/api/booking/admin/privacy/audit')
  ]);
  privacyRequests=requestData.requests;privacyRetention=retentionData.rules;privacyAudit=auditData.entries;privacyLoaded=true;
  renderPrivacyPanel();
 }catch(error){notice(privacyError(error),true);}
}
async function reviewDeletion(id,decision){
 const message=decision==='rejected'?t('confirmReject'):t('confirmReview');
 if(!confirm(message))return;
 try{
  await api('/api/booking/admin/privacy/deletion-requests/review',{request_id:id,decision,confirm:true});
  notice(decision==='rejected'?'deletionRejected':'deletionReviewed');await loadPrivacyPanel();
 }catch(error){notice(privacyError(error),true);}
}
function initDashboard(){
 const privacyNav=make('a',t('privacyOperations'));privacyNav.dataset.t='privacyOperations';privacyNav.href='#privacyPanel';document.querySelector('.dashboard-nav').append(privacyNav);
 const filters=$('appointmentsPanel').querySelector('.filters'),periodLabel=make('label'),periodName=make('span',t('appointmentTime')),period=make('select');periodName.dataset.t='appointmentTime';period.id='appointmentTime';for(const [value,key] of [['','allDates'],['upcoming','upcoming'],['past','past']]){const option=make('option',t(key));option.dataset.t=key;option.value=value;period.append(option);}periodLabel.append(periodName,period);filters.insertBefore(periodLabel,filters.children[1]||null);
 const selection=document.querySelector('.calendar-selection'),blockStatus=make('span',undefined,'eyebrow'),blockButton=make('button',t('blockDate'),'secondary');blockStatus.id='dayBlockStatus';blockStatus.setAttribute('aria-live','polite');blockButton.id='toggleBlockDate';blockButton.type='button';selection.insertBefore(blockStatus,$('clearDay'));selection.insertBefore(blockButton,$('useDay'));
 const blockedOption=make('option',t('blocked'));blockedOption.dataset.t='blocked';blockedOption.value='blocked';$('slotFilter').append(blockedOption);
 blockButton.addEventListener('click',()=>{if(!daySelection)return;const blocked=blockedDates.includes(daySelection);if(!blocked&&!confirm(t('confirmBlockDate')))return;change('/api/booking/admin/date-block',{date:daySelection,blocked:!blocked});});
 for(const id of ['slotFilter','appointmentFilter','appointmentModality','appointmentFormat','appointmentLanguage','appointmentTime'])$(id).addEventListener('change',render);
 $('appointmentSearch').addEventListener('input',render);
 $('calendarMonth').addEventListener('click',()=>{calendarView='month';render();});$('calendarWeek').addEventListener('click',()=>{calendarView='week';render();});
 for(const [id,dir] of [['calendarPrev',-1],['calendarNext',1]])$(id).addEventListener('click',()=>{calendarAnchor=calendarView==='month'?shiftMonth(calendarAnchor,dir):shiftDay(calendarAnchor,dir*7);render();});
 $('calendarToday').addEventListener('click',()=>{calendarAnchor=dateKey(Math.floor(Date.now()/1000));daySelection=calendarAnchor;render();});
 $('clearDay').addEventListener('click',()=>{daySelection='';render();});$('resetFilters').addEventListener('click',()=>{daySelection='';for(const id of ['slotFilter','appointmentSearch','appointmentFilter','appointmentModality','appointmentFormat','appointmentLanguage','appointmentTime'])$(id).value='';render();});
 $('useDay').addEventListener('click',()=>{if(!daySelection)return;const day=daySelection;$('start').value=day+'T09:00';$('rangeStart').value=day+'T09:00';rangePreview();$('start').focus();});
 for(const id of ['rangeStart','rangeCount'])$(id).addEventListener('input',rangePreview);
 $('createRange').addEventListener('submit',e=>{e.preventDefault();const starts_at=Date.parse($('rangeStart').value+'+04:00')/1000,count=Number($('rangeCount').value);if(!Number.isSafeInteger(starts_at)||!Number.isInteger(count)||count<1||count>12)return notice('invalid_slot',true);change('/api/booking/admin/create-range',{starts_at,count,modality:$('rangeModality').value,format:$('rangeFormat').value,session_language:$('rangeLanguage').value});});
 $('refreshPrivacy').addEventListener('click',loadPrivacyPanel);
 $('privacyExportForm').addEventListener('submit',async event=>{
  event.preventDefault();
  try{
   const data=await api('/api/booking/admin/privacy/export',{email:$('privacyExportEmail').value,confirm_email:$('privacyExportConfirm').value});
   const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),link=make('a');
   link.href=url;link.download='gestaltholic-data-export.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   notice('exportReady');$('privacyExportForm').reset();await loadPrivacyPanel();
  }catch(error){notice(privacyError(error),true);}
 });
 $('privacyDeletionForm').addEventListener('submit',async event=>{
  event.preventDefault();
  if(!$('privacyDeletionConfirm').checked)return notice('bad_request',true);
  try{
   await api('/api/booking/admin/privacy/deletion-requests',{
    email:$('privacyDeletionEmail').value,source:$('privacyRequestSource').value,confirm:true,identity_verified:true
   });
   notice('deletionStaged');$('privacyDeletionForm').reset();await loadPrivacyPanel();
  }catch(error){notice(privacyError(error),true);}
 });
}

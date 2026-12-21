(()=>{
 'use strict';
 const $=id=>document.getElementById(id),lang=document.documentElement.lang;
 if($('privacyPanel'))return privacyView($,lang);
 const t=JSON.parse($('labels').textContent);
 const words={
  schedule:['განრიგი','Schedule','Расписание'],
  zone:['თბილისის დრო · შეტყობინებები გამორთულია','Tbilisi time · Notifications are off','Время Тбилиси · Уведомления отключены'],
  period:['პერიოდი','Period','Период'],future:['მიმდინარე და მომავალი','Current and upcoming','Текущие и будущие'],
  past:['წარსული','Past','Прошедшие'],day:['დღე','Day','День'],month:['თვე','Month','Месяц'],
  anchor:['თარიღი','Date in period','Дата в периоде'],state:['სტატუსი','Status','Статус'],
  all:['ყველა','All','Все'],booked:['დადასტურებული','Confirmed','Подтверждено'],
  cancelled:['გაუქმებული','Cancelled','Отменено'],ended:['დრო დასრულდა','Session time ended','Время истекло'],
  missed:['გამოუცხადებლობა','No-show','Неявка'],total:['სულ','Total','Всего'],
  cancel:['გაუქმება','Cancel','Отменить'],move:['გადატანა','Reschedule','Перенести'],
  choose:['ახალი დრო','New time','Новое время'],fee:['გადასახდელი','Fee due','К оплате'],
  empty:['ჯავშნები არ მოიძებნა.','No matching appointments.','Записей нет.'],
  prev:['უკან','Previous','Назад'],next:['შემდეგი','Next','Далее'],
  confirm:['ადასტურებთ ცვლილებას? კლიენტს თავად აცნობეთ.','Confirm this change? Contact the customer directly.','Подтвердить изменение? Свяжитесь с клиентом лично.'],
  makeup:['საჭიროა უფასო სანაცვლო სესია','Free replacement due','Нужен бесплатный сеанс'],
  review:['პრაქტიკის მიერ განხილვა','Practice review','Проверка специалистом'],
  credit:['წინასწარი გადახდა შესამოწმებელია','Review prepayment','Проверить предоплату'],
  payment:['გადახდა და გამონაკლისები','Payment and exceptions','Оплата и исключения'],
  manual:['მხოლოდ აღრიცხვა. თანხა არ გადაირიცხება. მოქმედება შეუქცევადია.','Record only. No money moves. This cannot be undone.','Только учёт. Деньги не переводятся. Действие необратимо.'],
  disruption:['დადასტურებული ფორსმაჟორი. ჯავშანი გაუქმდება, ჯარიმა მოიხსნება და ავანსი გადავა ახალ სესიაზე.','Verified disruption. Cancel this reservation, clear any fee and carry prepayment forward. Arrange a new time manually.','Подтверждённый форс-мажор. Запись отменяется, плата снимается, аванс переносится. Согласуйте новое время вручную.'],
  refunded:['თანხა სრულად დაბრუნდა','Full refund completed','Полный возврат выполнен'],
  no_prepayment:['ავანსი არ გადახდილა','No prepayment','Предоплаты не было'],
  credit_issued:['ავანსი ჩაითვალა შემდეგი სესიისთვის','Credit issued for next session','Аванс зачтён в счёт следующей встречи'],
  credit_used:['კრედიტი გამოყენებულია','Credit used','Аванс использован'],
  force_client:['ფორსმაჟორი · კლიენტი','Force majeure · client','Форс-мажор · клиент'],
  force_practice:['ფორსმაჟორი · თერაპევტი','Force majeure · therapist','Форс-мажор · специалист'],
  makeup_done:['უფასო სესია ჩატარდა','Free replacement completed','Бесплатная встреча проведена'],
  transfer_done:['გადატანილი სესია ჩატარდა','Carried-over session completed','Перенесённая встреча проведена'],
  back:['უკან','Go back','Назад'],apply:['დადასტურება','Confirm','Подтвердить'],
  reveal:['ელფოსტის ჩვენება','Show email','Показать email'],hide:['დამალვა','Hide','Скрыть']
 };
 if(document.querySelector?.('main[data-mail]'))words.zone=['თბილისის დრო · ელფოსტა თანხმობით','Tbilisi time · Email by opt-in','Время Тбилиси · Почта по согласию'];
 for(const [key,values] of Object.entries(words))t[key]=values[['ka','en','ru'].indexOf(lang)];
 document.querySelectorAll('[data-key]').forEach(n=>n.textContent=t[n.dataset.key]);
 const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
 const fmt=new Intl.DateTimeFormat(lang,{timeZone:'Asia/Tbilisi',dateStyle:'medium',timeStyle:'short'});
 // Some browser builds fall back to English for ka. Keep the practice time zone.
 const months=['იანვარი','თებერვალი','მარტი','აპრილი','მაისი','ივნისი','ივლისი','აგვისტო','სექტემბერი','ოქტომბერი','ნოემბერი','დეკემბერი'];
 const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tbilisi',day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',numberingSystem:'latn'});
 function date(s){
  if(lang!=='ka')return fmt.format(s*1000);
  const d=Object.fromEntries(clock.formatToParts(s*1000).map(part=>[part.type,part.value]));
  return Number(d.day)+' '+months[Number(d.month)-1]+' '+d.year+', '+d.hour+':'+d.minute;
 }
 let page=0,revision=0,busy=false;
 const status=(msg,error=false)=>{$('status').textContent=msg;$('status').classList.toggle('error',error);};
 let dismiss=()=>{};
 const wipe=()=>{dismiss();$('summary').replaceChildren();$('rows').replaceChildren();$('pager').hidden=true;};
 function button(text,fn){
  const b=el('button',text);b.type='button';b.onclick=()=>fn(b);return b;
 }
 function render({stats,rows,slots,today,now}){
  if(!$('anchor').value)$('anchor').value=today;
  const count=stats.reduce((n,s)=>n+s.n,0);
  for(const item of [{state:'total',n:count},...stats])$('summary').append(el('span',t[item.state]+' · '+item.n));
  if(!rows.length)$('rows').append(el('p',t.empty));
  $('pager').hidden=!page&&count<=25;
  $('older').disabled=!page;$('more').disabled=(page+1)*25>=count;
  $('number').textContent=(page+1)+' / '+Math.max(page+1,Math.ceil(count/25));
  for(const a of rows){
   const row=el('article',''),info=el('div',''),actions=el('div','');
   row.className='row';actions.className='commands';
   const state=el('span',t[a.state]);state.className='pill';
   info.append(el('strong',date(a.starts_at)),state,
     el('small',[t[a.modality],t[a.format],t[a.session_language],a.capacity>1?a.participant_count+'/'+a.capacity:''].filter(Boolean).join(' · ')));
   const email=el('bdi',a.email);email.hidden=true;
   const show=button(t.reveal,()=>{email.hidden=!email.hidden;show.textContent=email.hidden?t.reveal:t.hide;});
   info.append(show,' ',email);
   if(a.fee_payable_gel)info.append(el('p',t.fee+' · '+a.fee_payable_gel+' GEL'));
   const reason={makeup_due:t.makeup,practice_review:t.review,prepayment_review:t.credit}[a.resolution]||t[a.resolution];
   if(reason)info.append(el('p',reason));
   function change(trigger,action,description,extra={}){
    if(busy)return;
    dismiss();
    const box=el('section','');
    box.className='decision';
    box.setAttribute('role','group');
    box.setAttribute('aria-label',t.confirm);
    const close=()=>{box.remove();dismiss=()=>{};};
    dismiss=close;
    const back=button(t.back,()=>{close();trigger.focus();});
    const apply=button(t.apply,()=>{
     if(busy||!box.isConnected)return;
     close();
     load({action,slot:a.slot_id,data:{appointment_id:a.id,...extra}});
    });
    apply.className='warn';
    box.append(el('strong',description),el('bdi',a.email),el('small',date(a.starts_at)),el('p',t.confirm),back,apply);
    box.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();back.click();}};
    if(trigger.parentElement===actions){
     const panel=actions.querySelector('details');
     actions.insertBefore(box,panel);
    }else trigger.after(box);
    back.focus({preventScroll:true});
    box.scrollIntoView({block:'nearest'});
   }
   if(a.state==='booked'&&a.starts_at>now){
    const choices=slots.filter(s=>s.id!==a.slot_id&&s.modality===a.modality&&s.format===a.format&&s.session_language===a.session_language);
    if(a.starts_at-now>=86400&&choices.length){
     const select=el('select','');select.setAttribute('aria-label',t.choose);
     select.append(new Option(t.choose,''));
     for(const s of choices)select.append(new Option(date(s.starts_at),s.id));
     const move=button(t.move,()=>{if(select.value)change(move,'reschedule',t.move+' → '+select.selectedOptions[0].text,{slot_id:select.value});});
     move.disabled=true;select.onchange=()=>{dismiss();move.disabled=!select.value;};actions.append(select,move);
    }
    const cancel=button(t.cancel,trigger=>change(trigger,'cancel',t.cancel+' · '+(a.starts_at-Date.now()/1000<86400?t.makeup:t.review)));
    cancel.className='warn';actions.append(cancel);
   }else if(a.state==='ended'){
    const fee=a.capacity>1?60:a.modality==='couples'?130:75;
    actions.append(button(t.missed,trigger=>change(trigger,'no-show',t.missed+' · '+t.fee+' '+fee+' GEL')));
   }
   const options={
    prepayment_review:['refunded','credit_issued','no_prepayment'],
    credit_issued:['credit_used'],makeup_due:['makeup_done'],
    force_client:['transfer_done'],force_practice:['transfer_done']
   }[a.resolution]||(!a.resolution&&(a.state!=='cancelled'||a.fee_payable_reason==='late_cancellation')
    ?['force_client','force_practice']:[]);
   if(options.length){
    const panel=el('details','');
    panel.ontoggle=()=>{if(!panel.open&&panel.querySelector('.decision'))dismiss();};
    panel.append(el('summary',t.payment),el('small',t.manual));
    for(const outcome of options){
     const warning=outcome.startsWith('force_')?t.disruption+'\n':'';
     panel.append(button(t[outcome],trigger=>change(trigger,'resolve',t[outcome]+'\n'+warning+t.manual,
      {outcome,confirm:true,expected_state:a.resolution||a.state})));
    }
    actions.append(panel);
   }
   row.append(info,actions);$('rows').append(row);
  }
 }
 async function call(action,options={}){
  const r=await fetch('/admin/api/records/'+action,{cache:'no-store',credentials:'same-origin',redirect:'error',...options});
  if(!r.ok)throw Error(({401:t.denied,403:t.denied,409:t.conflict,429:t.limit})[r.status]||t.failure);
  return r.json();
 }
 async function load(write){
  if(busy)return;
  const seq=++revision;
  busy=true;wipe();status(t.loading);
  $('filters').inert=true;$('refresh').disabled=true;
  $('anchor').disabled=['future','past'].includes($('period').value);
  try{
   if(write){
    const ack=await call(write.action,{method:'POST',headers:{'Content-Type':'application/json','X-Current-Slot':write.slot},body:JSON.stringify(write.data)});
    if(!ack.ok)throw Error(t.failure);
   }
   const q=new URLSearchParams({period:$('period').value,kind:$('kind').value,state:$('state').value,page:String(page)});
   if(!$('anchor').disabled&&$('anchor').value)q.set('anchor',$('anchor').value);
   const data=await call('list?'+q);
   if(seq!==revision||document.hidden)return;
   render(data);status(write?t.saved:'');
  }catch(error){
   if(seq===revision){wipe();status([t.denied,t.conflict,t.limit].includes(error.message)?error.message:t.failure,true);}
  }finally{
   busy=false;$('filters').inert=false;$('refresh').disabled=false;
   if(seq!==revision&&!document.hidden)load();
  }
 }
 $('filters').onsubmit=e=>e.preventDefault();
 $('filters').onchange=()=>{page=0;load();};
 $('refresh').onclick=()=>load();
 $('older').onclick=()=>{if(page>0){page--;load();}};
 $('more').onclick=()=>{page++;load();};
 function hide(){revision++;wipe();status('');}
 window.addEventListener('pagehide',hide);
 window.addEventListener('pageshow',e=>{if(e.persisted)load();});
 document.addEventListener('visibilitychange',()=>document.hidden?hide():load());
 load();
})();
// Protected privacy view uses the existing panel and administrator vocabulary.
function privacyView($,lang){
 const adminLabels={};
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
Object.assign(adminLabels,{"reviewQueue": ["შენახვის ვადის გასვლის შემოწმება", "Review expired periods", "Проверить сроки хранения"], "reviewNext": ["შემდეგი", "Next", "Далее"], "accountPeriod": ["ბოლო აქტივობიდან 12 თვე", "12 months from last activity", "12 месяцев с последней активности"], "historyPeriod": ["სესიის დაგეგმილი დასრულებიდან 12 თვე", "12 months from scheduled session end", "12 месяцев с планового окончания сеанса"], "retentionRulesNote": ["ვადის გასვლა მოითხოვს შემოწმებას. ავტომატურად არაფერი იშლება.", "Review records when their period ends. Nothing is automatically deleted.", "По окончании срока проверьте записи. Автоматического удаления нет."]});
let privacyLoaded=false,privacyRequests=[],privacyRetention=[],privacyAudit=[];

 Object.assign(adminLabels,{
  empty:['ჩანაწერები არ არის','No records','Нет записей'],
  back:['უკან','Go back','Назад'],apply:['დადასტურება','Confirm','Подтвердить']
 });
 const t=k=>(adminLabels[k]||adminLabels.privacyFailure)[['ka','en','ru'].indexOf(lang)];
 const dateText=v=>new Intl.DateTimeFormat(lang,{timeZone:'Asia/Tbilisi',dateStyle:'medium',timeStyle:'short'}).format(v*1000);
 const make=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;};
 const empty=n=>n.append(make('p',t('empty')));
 const button=(key,fn)=>{const b=make('button',t(key));b.type='button';b.onclick=fn;return b;};
 function notice(key,error=false){
  $('status').textContent=t(key);$('status').classList.toggle('error',error);
  $('status').scrollIntoView({block:'nearest'});
 }
 let generation=0;
 function clear(){
  generation++;privacyLoaded=false;privacyRequests=[];privacyRetention=[];privacyAudit=[];
  $('privacyExportForm').reset();$('privacyDeletionForm').reset();$('status').textContent='';
  renderPrivacyPanel();
 }
 window.addEventListener('pagehide',clear);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
 async function api(path,data){
  const before=generation;
  const res=await fetch(path.replace('/api/booking/admin/','/admin/api/records/'),{
   cache:'no-store',redirect:'error',credentials:'same-origin',
   ...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
  });
  const json=await res.json();
  if(before!==generation||document.hidden||!res.ok)throw Error(json.error||'privacyFailure');
  return json;
 }
 document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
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
   const review=button('reviewNoDeletion',event=>ask(event.currentTarget,item.id,'reviewed_no_action'));
   const reject=button('rejectRequest',event=>ask(event.currentTarget,item.id,'rejected'));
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

  retention.append(make('p',title.textContent+' · '+(rule.retention_days==null?'—':rule.retention_days+' '+t('retentionDays'))));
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
 const before=generation;
 try{
  const [requestData,retentionData,auditData]=await Promise.all([
   api('/api/booking/admin/privacy/requests'),
   api('/api/booking/admin/privacy/retention'),
   api('/api/booking/admin/privacy/audit')
  ]);
  if(before!==generation||document.hidden)return;
  privacyRequests=requestData.requests;privacyRetention=retentionData.rules;privacyAudit=auditData.entries;privacyLoaded=true;
  renderPrivacyPanel();
 }catch(error){notice(privacyError(error),true);}
}
function ask(trigger,id,decision){
 document.querySelector('#privacyPanel .decision')?.remove();
 const box=make('div',undefined,'decision');
 box.append(make('p',t(decision==='rejected'?'confirmReject':'confirmReview')),
  button('back',()=>{box.remove();trigger.focus();}),
  button('apply',()=>{box.remove();reviewDeletion(id,decision);}));
 trigger.parentElement.after(box);
 box.querySelector('button').focus();
}
async function reviewDeletion(id,decision){


 try{
  await api('/api/booking/admin/privacy/deletion-requests/review',{request_id:id,decision,confirm:true});
  notice(decision==='rejected'?'deletionRejected':'deletionReviewed');await loadPrivacyPanel();
 }catch(error){notice(privacyError(error),true);}
}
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
  if(!$('privacyDeletionConfirm').checked)return notice('privacyFailure',true);
  try{
   await api('/api/booking/admin/privacy/deletion-requests',{
    email:$('privacyDeletionEmail').value,source:$('privacyRequestSource').value,confirm:true,identity_verified:true
   });
   notice('deletionStaged');$('privacyDeletionForm').reset();await loadPrivacyPanel();
  }catch(error){notice(privacyError(error),true);}
 });
}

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
const civil=(d)=>new Date(d+'T00:00:00Z');
const civilKey=d=>d.toISOString().slice(0,10);
function shiftDay(d,n){const x=civil(d);x.setUTCDate(x.getUTCDate()+n);return civilKey(x);}
function monthFirst(d){return d.slice(0,7)+'-01';}
function shiftMonth(d,n){const x=civil(monthFirst(d));x.setUTCMonth(x.getUTCMonth()+n);return civilKey(x);}
function weekFirst(d){return shiftDay(d,-((civil(d).getUTCDay()+6)%7));}
const dayFormatters=new Map();
const dayFormat=(d,options)=>{const key=JSON.stringify([locale(),options]);if(!dayFormatters.has(key))dayFormatters.set(key,new Intl.DateTimeFormat(locale(),{timeZone:'UTC',...options}));return dayFormatters.get(key).format(civil(d));};
let calendarAnchor=null,calendarView='month',daySelection='';
function slotState(s){return s.booked?'booked':s.is_blocked?'blocked':s.is_open?'available':'closed';}
function dashboardSlots(){return slots.filter(s=>(!daySelection||dateKey(s.starts_at)===daySelection)&&(!$('slotFilter').value||slotState(s)===$('slotFilter').value));}
function dashboardAppointments(){const q=$('appointmentSearch').value.trim().toLowerCase(),period=$('appointmentTime').value,now=Date.now()/1000;return appointments.filter(a=>(!daySelection||dateKey(a.starts_at)===daySelection)&&(!period||(period==='upcoming'?a.starts_at>=now:a.starts_at<now))&&(!q||a.email.toLowerCase().includes(q))&&(!$('appointmentFilter').value||a.status===$('appointmentFilter').value)&&(!$('appointmentModality').value||a.modality===$('appointmentModality').value)&&(!$('appointmentFormat').value||a.format===$('appointmentFormat').value)&&(!$('appointmentLanguage').value||a.session_language===$('appointmentLanguage').value)).sort((a,b)=>period==='upcoming'?a.starts_at-b.starts_at:b.starts_at-a.starts_at);}
function rangePreview(){const raw=$('rangeStart').value,count=Number($('rangeCount').value),start=Date.parse(raw+'+04:00')/1000; $('rangePreview').textContent=Number.isSafeInteger(start)&&Number.isInteger(count)&&count>=1&&count<=12?t('rangeEnd')+': '+dateText(start+count*3600):'';}
function renderDashboard(){
 const now=Date.now()/1000,today=dateKey(Math.floor(now));calendarAnchor??=today;
 const authorized=user?.role==='admin';
 for(const id of ['overview','calendarPanel','availability','schedulePanel','appointmentsPanel','notificationsPanel'])$(id).hidden=!authorized;
 document.querySelector('.dashboard-nav').hidden=!authorized;
 $('createRange').querySelector('button').disabled=busy||!authorized;
 const active=appointments.filter(a=>a.status==='booked'),todayRows=active.filter(a=>dateKey(a.starts_at)===today).sort((a,b)=>a.starts_at-b.starts_at);
 const stats=$('dashboardStats');stats.replaceChildren();for(const [key,n] of [['statToday',todayRows.length],['statOpen',slots.filter(s=>s.starts_at>now&&slotState(s)==='available').length],['statBooked',active.filter(a=>a.starts_at>now).length],['statCancelled',appointments.filter(a=>a.status==='cancelled').length]]){const item=make('div',undefined,'stat');item.append(make('span',t(key)),make('strong',String(n)));stats.append(item);}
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
}
function initDashboard(){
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
}

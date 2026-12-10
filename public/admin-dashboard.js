'use strict';
// Classic script loaded only on the authenticated local admin page. The shared
// booking script owns the session, API requests and rendering of mutable records.
const adminLabels={
 overview:['მიმოხილვა','Overview','Обзор'],dashboardScope:['მონაცემები: მაქსიმუმ 1000 მომავალი დრო და 500 ბოლო ჯავშანი.','Based on loaded records: up to 1,000 future slots and 500 latest appointments.','По загруженным данным: до 1000 будущих слотов и 500 последних записей.'],today:['დღეს','Today','Сегодня'],calendar:['კალენდარი','Appointment calendar','Календарь записей'],month:['თვე','Month','Месяц'],week:['კვირა','Week','Неделя'],prev:['წინა','Previous','Назад'],next:['შემდეგი','Next','Вперёд'],calendarHint:['აირჩიეთ დღე განრიგისა და ჯავშნების გასაფილტრად. რიცხვები აჩვენებს თავისუფალ და დაჯავშნილ დროებს.','Select a day to filter the schedule and appointments. Counts show open and booked times.','Выберите день для фильтрации расписания и записей. Числа показывают свободное и забронированное время.'],allDates:['ყველა თარიღი','All dates','Все даты'],useDay:['ამ დღეზე დროის დამატება','Add time on this day','Добавить время на этот день'],bulkSlots:['რამდენიმე დროის დამატება','Add consecutive slots','Добавить несколько слотов'],rangeNote:['1–12 ერთსაათიანი სესია შესვენების გარეშე. გადაკვეთისას არცერთი არ დაემატება.','1–12 consecutive 60-minute sessions, no breaks. If any overlap, none are added.','1–12 последовательных сеансов по 60 минут без перерыва. При пересечении ни один не добавится.'],slotCount:['დროების რაოდენობა','Number of slots','Количество слотов'],statusFilter:['სტატუსი','Status','Статус'],searchEmail:['ძებნა ელფოსტით','Search by email','Поиск по email'],resetFilters:['ფილტრების გასუფთავება','Reset filters','Сбросить фильтры'],showing:['ნაჩვენებია','Showing','Показано'],statOpen:['მომავალი თავისუფალი დროები','Upcoming open slots','Будущие свободные слоты'],statBooked:['მომავალი ჯავშნები','Upcoming bookings','Предстоящие записи'],statCancelled:['გაუქმებული ჯავშნები','Cancelled records','Отменённые записи'],statToday:['დღევანდელი ჯავშნები','Today’s bookings','Записи на сегодня'],confirmMove:['გსურთ ჯავშნის დროის შეცვლა?','Reschedule this appointment?','Перенести эту запись?'],dayPast:['გასული დღეა','This day has passed','Этот день прошёл'],countOpen:['თავისუფალი','Open','Свободно'],countBooked:['ჯავშანი','Booked','Записей'],rangeEnd:['დასრულება','Ends','Окончание']
};
const civil=(d)=>new Date(d+'T00:00:00Z');
const civilKey=d=>d.toISOString().slice(0,10);
function shiftDay(d,n){const x=civil(d);x.setUTCDate(x.getUTCDate()+n);return civilKey(x);}
function monthFirst(d){return d.slice(0,7)+'-01';}
function shiftMonth(d,n){const x=civil(monthFirst(d));x.setUTCMonth(x.getUTCMonth()+n);return civilKey(x);}
function weekFirst(d){return shiftDay(d,-((civil(d).getUTCDay()+6)%7));}
const dayFormat=(d,options)=>new Intl.DateTimeFormat(locale(),{timeZone:'UTC',...options}).format(civil(d));
let calendarAnchor=null,calendarView='month',daySelection='';
function slotState(s){return s.booked?'booked':s.is_open?'available':'closed';}
function dashboardSlots(){return slots.filter(s=>(!daySelection||dateKey(s.starts_at)===daySelection)&&(!$('slotFilter').value||slotState(s)===$('slotFilter').value));}
function dashboardAppointments(){const q=$('appointmentSearch').value.trim().toLowerCase();return appointments.filter(a=>(!daySelection||dateKey(a.starts_at)===daySelection)&&(!q||a.email.toLowerCase().includes(q))&&(!$('appointmentFilter').value||a.status===$('appointmentFilter').value)&&(!$('appointmentModality').value||a.modality===$('appointmentModality').value)&&(!$('appointmentFormat').value||a.format===$('appointmentFormat').value)&&(!$('appointmentLanguage').value||a.session_language===$('appointmentLanguage').value));}
function rangePreview(){const raw=$('rangeStart').value,count=Number($('rangeCount').value),start=Date.parse(raw+'+04:00')/1000; $('rangePreview').textContent=Number.isSafeInteger(start)&&Number.isInteger(count)&&count>=1&&count<=12?t('rangeEnd')+': '+dateText(start+count*3600):'';}
function renderDashboard(){
 const now=Date.now()/1000,today=dateKey(Math.floor(now));calendarAnchor??=today;
 const authorized=fictional()&&user?.role==='admin';
 for(const id of ['overview','calendarPanel','availability','schedulePanel','appointmentsPanel','notificationsPanel'])$(id).hidden=!authorized;
 document.querySelector('.dashboard-nav').hidden=!authorized;
 $('createRange').querySelector('button').disabled=busy||!authorized;
 const active=appointments.filter(a=>a.status==='booked'),todayRows=active.filter(a=>dateKey(a.starts_at)===today).sort((a,b)=>a.starts_at-b.starts_at);
 const stats=$('dashboardStats');stats.replaceChildren();for(const [key,n] of [['statToday',todayRows.length],['statOpen',slots.filter(s=>s.starts_at>now&&slotState(s)==='available').length],['statBooked',active.filter(a=>a.starts_at>now).length],['statCancelled',appointments.filter(a=>a.status==='cancelled').length]]){const item=make('div',undefined,'stat');item.append(make('span',t(key)),make('strong',String(n)));stats.append(item);}
 const daily=$('todayList');daily.replaceChildren();for(const a of todayRows){const e=make('div',undefined,'today-entry');e.append(make('strong',desc(a)),make('span',a.email));daily.append(e);}if(!daily.children.length)empty(daily);
 const start=calendarView==='month'?weekFirst(monthFirst(calendarAnchor)):weekFirst(calendarAnchor),end=calendarView==='month'?shiftMonth(calendarAnchor,1):shiftDay(start,7);
 $('calendarTitle').textContent=calendarView==='month'?dayFormat(calendarAnchor,{month:'long',year:'numeric'}):dayFormat(start,{dateStyle:'medium'})+' – '+dayFormat(shiftDay(end,-1),{dateStyle:'medium'});
 $('calendarMonth').setAttribute('aria-pressed',String(calendarView==='month'));$('calendarWeek').setAttribute('aria-pressed',String(calendarView==='week'));
 const grid=$('calendarGrid');grid.replaceChildren();for(let i=0;i<7;i++)grid.append(make('span',dayFormat(shiftDay(start,i),{weekday:'short'}),'weekday'));
 const days=calendarView==='month'?Math.ceil((civil(end)-civil(start))/604800000)*7:7;
 for(let i=0;i<days;i++){const day=shiftDay(start,i),open=slots.filter(s=>dateKey(s.starts_at)===day&&slotState(s)==='available').length,booked=active.filter(a=>dateKey(a.starts_at)===day).length;const cell=make('button',undefined,'calendar-day');cell.type='button';cell.dataset.day=day;cell.setAttribute('aria-pressed',String(daySelection===day));if(day===today)cell.setAttribute('aria-current','date');if(calendarView==='month'&&day.slice(0,7)!==calendarAnchor.slice(0,7))cell.classList.add('other-month');cell.setAttribute('aria-label',dayFormat(day,{dateStyle:'full'})+' · '+t('countOpen')+' '+open+' · '+t('countBooked')+' '+booked);cell.append(make('strong',String(civil(day).getUTCDate())));if(open)cell.append(make('span','○ '+open,'day-open'));if(booked)cell.append(make('span','● '+booked,'day-booked'));cell.addEventListener('click',()=>{daySelection=day;render();document.querySelector(`[data-day="${day}"]`)?.focus();});grid.append(cell);}
 $('selectedDay').textContent=daySelection?dayFormat(daySelection,{dateStyle:'full'}):t('allDates');$('clearDay').disabled=!daySelection;$('useDay').disabled=!daySelection||daySelection<today||!authorized;
 $('slotCountText').textContent=t('showing')+' '+dashboardSlots().length+' / '+slots.length;$('appointmentCountText').textContent=t('showing')+' '+dashboardAppointments().length+' / '+appointments.length;rangePreview();
}
function initDashboard(){
 for(const id of ['slotFilter','appointmentFilter','appointmentModality','appointmentFormat','appointmentLanguage'])$(id).addEventListener('change',render);
 $('appointmentSearch').addEventListener('input',render);
 $('calendarMonth').addEventListener('click',()=>{calendarView='month';render();});$('calendarWeek').addEventListener('click',()=>{calendarView='week';render();});
 for(const [id,dir] of [['calendarPrev',-1],['calendarNext',1]])$(id).addEventListener('click',()=>{calendarAnchor=calendarView==='month'?shiftMonth(calendarAnchor,dir):shiftDay(calendarAnchor,dir*7);render();});
 $('calendarToday').addEventListener('click',()=>{calendarAnchor=dateKey(Math.floor(Date.now()/1000));daySelection=calendarAnchor;render();});
 $('clearDay').addEventListener('click',()=>{daySelection='';render();});$('resetFilters').addEventListener('click',()=>{daySelection='';for(const id of ['slotFilter','appointmentSearch','appointmentFilter','appointmentModality','appointmentFormat','appointmentLanguage'])$(id).value='';render();});
 $('useDay').addEventListener('click',()=>{if(!daySelection)return;const day=daySelection;$('start').value=day+'T09:00';$('rangeStart').value=day+'T09:00';rangePreview();$('start').focus();});
 for(const id of ['rangeStart','rangeCount'])$(id).addEventListener('input',rangePreview);
 $('createRange').addEventListener('submit',e=>{e.preventDefault();const starts_at=Date.parse($('rangeStart').value+'+04:00')/1000,count=Number($('rangeCount').value);if(!Number.isSafeInteger(starts_at)||!Number.isInteger(count)||count<1||count>12)return notice('invalid_slot',true);change('/api/booking/admin/create-range',{starts_at,count,modality:$('rangeModality').value,format:$('rangeFormat').value,session_language:$('rangeLanguage').value});});
}

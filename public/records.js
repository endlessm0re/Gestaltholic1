(()=>{
 'use strict';
 const $=id=>document.getElementById(id),lang=document.documentElement.lang;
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

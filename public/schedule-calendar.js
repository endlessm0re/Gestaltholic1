(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const t=JSON.parse($('labels').textContent),lang=document.documentElement.lang;
  const el=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node;};
  const iso=sec=>new Date((sec+14400)*1000).toISOString();
  const dateOf=sec=>iso(sec).slice(0,10), clock=sec=>iso(sec).slice(11,16);
  const offset=(date,n)=>new Date(Date.parse(date)+86400000*n).toISOString().slice(0,10);
  // Use the selected page language even when the browser lacks locale data.
  const dates={
    ka:{
      short:'კვი ორშ სამ ოთხ ხუთ პარ შაბ',
      long:'კვირა ორშაბათი სამშაბათი ოთხშაბათი ხუთშაბათი პარასკევი შაბათი',
      months:'იანვარი თებერვალი მარტი აპრილი მაისი ივნისი ივლისი აგვისტო სექტემბერი ოქტომბერი ნოემბერი დეკემბერი'
    },
    ru:{
      short:'вс пн вт ср чт пт сб',
      long:'воскресенье понедельник вторник среда четверг пятница суббота',
      months:'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'
    }
  };
  function fmt(day,opts){
    // day already represents a Tbilisi calendar date, independent of device time.
    const date=new Date(day+'T12:00Z'), words=dates[lang];
    if(!words)return date.toLocaleDateString('en-US',{...opts,timeZone:'Asia/Tbilisi'});
    const weekday=date.getUTCDay();
    if(opts.weekday==='short')return words.short.split(' ')[weekday];
    const label=words.long.split(' ')[weekday]+', '+date.getUTCDate()+' '+words.months.split(' ')[date.getUTCMonth()];
    return opts.dateStyle==='full'?label+', '+date.getUTCFullYear()+(lang==='ru'?' г.':''):label;
  }
  const query=new URL(location.href).searchParams;
  let data,day=query.get('day'),busy=false;
  const blocked=d=>data.blocked.includes(d);
  const within=d=>d>=data.day&&d<=data.last;
  function select(dayToShow){
    day=dayToShow;
    $('date').value=day;
    const url=new URL(location.href);
    url.searchParams.set('day',day);
    history.replaceState(null,'',url);
    document.querySelectorAll('nav a[lang]').forEach(link=>{
      const dest=new URL(link.href);dest.searchParams.set('day',day);link.href=dest.href;
    });
    const label=fmt(day,{weekday:'long',day:'numeric',month:'long'});
    $('target').textContent=label;
    $('heading').textContent=label;
    const first=offset(day,-((new Date(day).getUTCDay()+6)%7));
    $('week').replaceChildren();
    for(let i=0;i<7;i++){
      const d=offset(first,i), btn=el('button',fmt(d,{weekday:'short'}));
      btn.append(el('b',String(Number(d.slice(-2)))));
      btn.disabled=!within(d);
      const count=data.slots.filter(s=>dateOf(s.starts_at)===d&&s.is_open&&s.participant_count<s.capacity).length;
      btn.append(el('span',blocked(d)?'–':String(count)));
      btn.classList.toggle('blocked',blocked(d));
      btn.setAttribute('aria-pressed',String(d===day));
      btn.setAttribute('aria-label',fmt(d,{dateStyle:'full'})+' · '+(blocked(d)?t.blocked:t.open+' '+count));
      btn.onclick=()=>select(d);
      $('week').append(btn);
    }
    $('prev').disabled=first<=data.day;
    $('next').disabled=offset(first,7)>data.last;
    $('block').textContent=blocked(day)?t.unblock:t.block;
    $('add').disabled=blocked(day);
    $('rows').replaceChildren();
    const slots=data.slots.filter(s=>dateOf(s.starts_at)===day);
    if(!slots.length)$('rows').append(el('p',blocked(day)?t.blocked:t.empty));
    for(const s of slots){
      const row=el('div',''),info=el('div',''),time=clock(s.starts_at)+' – '+clock(s.ends_at);
      row.className='row';
      const state=blocked(day)?t.blocked:!s.is_open?t.closed:s.participant_count>=s.capacity?t.booked:t.open;
      const pill=el('span',state);
      pill.className='pill'+(state===t.open?'':' off');
      info.append(el('strong',time),pill,el('small',[t[s.modality],t[s.format],t[s.session_language],
        s.capacity>1?s.participant_count+'/8':s.booked?t.booked:''].filter(Boolean).join(' · ')));
      row.append(info);
      if(!blocked(day)&&(!s.booked||s.capacity>1)){
        const btn=el('button',s.is_open?t.close:t.reopen);
        btn.setAttribute('aria-label',btn.textContent+' '+time);
        btn.onclick=()=>sync('slot-status',{slot_id:s.id,is_open:!s.is_open});
        row.append(btn);
      }
      $('rows').append(row);
    }
  }
  function message(text,error=false){
    $('status').textContent=text;
    $('status').classList.toggle('error',error);
  }
  async function api(action,body){
    const r=await fetch('/admin/api/'+action,{cache:'no-store',redirect:'error',
      ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
    if(!r.ok)throw Error(({400:'invalid',401:'denied',403:'denied',409:'conflict',429:'limit'})[r.status]||'failure');
    return r.json();
  }
  async function sync(action,body){
    if(busy)return;
    busy=true;$('layout').inert=true;$('refresh').disabled=true;message(t.loading);
    try{
      if(action)await api(action,body);
      data=await api('schedule');
      $('date').min=data.day;$('date').max=data.last;
      const valid=/^\d{4}-\d{2}-\d{2}$/.test(day)&&within(day)&&Number.isFinite(Date.parse(day))&&offset(day,0)===day;
      select(valid?day:data.day);
      $('layout').inert=false;message(action?t.saved:'');
    }catch(error){
      if(['conflict','invalid'].includes(error.message))$('layout').inert=false;
      else{$('rows').replaceChildren();$('week').replaceChildren();data=null;}
      message(t[error.message]||t.failure,true);
    }finally{busy=false;$('refresh').disabled=false;}
  }
  $('date').onchange=()=>{if($('date').validity.valid)select($('date').value);else $('date').value=day;};
  $('today').onclick=()=>select(data.day);
  $('prev').onclick=()=>{const d=offset(day,-7);select(within(d)?d:data.day);};
  $('next').onclick=()=>{const d=offset(day,7);select(within(d)?d:data.last);};
  $('refresh').onclick=()=>sync();
  $('block').onclick=()=>{
    if(blocked(day)||confirm(t.blockAsk))sync('date-block',{date:day,blocked:!blocked(day)});
  };
  document.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    if($('date').value!==day){select($('date').value);return;}
    const starts_at=Date.parse(day+'T'+$('time').value+'+04:00')/1000,count=Number($('count').value);
    const last=starts_at+(count-1)*3600;
    if(!Number.isInteger(starts_at)||starts_at%900||starts_at<=data.now||last>data.now+90*86400||dateOf(last)!==day){
      message(t.invalid,true);return;
    }
    sync('create-range',{starts_at,count,modality:$('kind').value,format:$('format').value,session_language:$('language').value});
  };
  window.addEventListener('pagehide',()=>{$('layout').inert=true;$('week').replaceChildren();$('rows').replaceChildren();});
  window.addEventListener('pageshow',e=>{if(e.persisted)sync();});
  sync();
})();

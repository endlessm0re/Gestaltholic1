const labels={
  account:['ანგარიში','Account','Аккаунт'],
  title:['სამუშაო განრიგი','Practice schedule','Расписание'],
  eyebrow:['ადმინისტრაცია','Administration','Администрирование'],
  zone:['თბილისის დრო (UTC+4) · ონლაინ დაჯავშნა გამორთულია','Tbilisi time (UTC+4) · Online booking is off','Тбилиси (UTC+4) · Онлайн-запись отключена'],
  today:['დღეს','Today','Сегодня'], refresh:['განახლება','Refresh','Обновить'],
  date:['თარიღი','Date','Дата'],week:['კვირა','Week','Неделя'],
  prev:['წინა კვირა','Previous week','Предыдущая неделя'],next:['შემდეგი კვირა','Next week','Следующая неделя'],
  open:['ღია','Open','Открыто'], closed:['დახურული','Closed','Закрыто'],
  blocked:['დაბლოკილი','Blocked','Заблокировано'],booked:['დაჯავშნილი','Booked','Занято'],
  block:['დღის დაბლოკვა','Block date','Заблокировать день'],unblock:['დღის გახსნა','Unblock date','Разблокировать день'],
  blockAsk:['დაიბლოკოს ეს დღე? არსებული ჯავშნები ძალაში დარჩება.','Block this date? Existing appointments will stay in place.','Заблокировать этот день? Существующие записи сохранятся.'],
  close:['დახურვა','Close','Закрыть'],reopen:['გახსნა','Reopen','Открыть'],
  create:['დროის დამატება','Add availability','Добавить время'],
  start:['დასაწყისი','Start time','Начало'], count:['სესიების რაოდენობა','Sessions in a row','Сессий подряд'],
  hint:['60 წუთი თითო სესიაზე, შესვენების გარეშე. აირჩიეთ დრო 15-წუთიანი ინტერვალით.','60 minutes each, without breaks. Start on a quarter hour.','По 60 минут без перерыва. Шаг начала — 15 минут.'],
  kind:['სესიის ტიპი','Session type','Тип сессии'],format:['ფორმატი','Format','Формат'],language:['სესიის ენა','Session language','Язык сессии'],
  ka:['ქართული','Georgian','Грузинский'],ru:['რუსული','Russian','Русский'],
  individual:['ინდივიდუალური','Individual','Индивидуальная'],couples:['წყვილი','Couples','Для пар'],group:['ჯგუფი','Group','Группа'],
  online:['ონლაინ','Online','Онлайн'],offline:['ადგილზე','In person','Очно'],
  empty:['ამ დღეს მომავალი სესიები არ არის.','No upcoming sessions on this date.','На этот день нет предстоящих сессий.'],
  loading:['იტვირთება…','Loading…','Загрузка…'], saved:['შენახულია','Saved','Сохранено'],
  failure:['განაახლეთ განრიგი და შეამოწმეთ ცვლილებები.','Refresh the schedule to check whether your changes were saved.','Обновите расписание и проверьте изменения.'],
  denied:['შედით ხელახლა და განაახლეთ გვერდი.','Sign in again and reload this page.','Войдите снова и обновите страницу.'],
  limit:['ცოტა ხანში სცადეთ ხელახლა.','Please wait and try again.','Подождите и попробуйте снова.'],
  invalid:['აირჩიეთ მომავალი დრო 90 დღის ფარგლებში. ყველა სესია ერთ დღეს უნდა დაიწყოს.','Choose a future time within 90 days. All sessions must start on the same date.','Выберите время в ближайшие 90 дней. Все сессии должны начинаться в один день.'],
  conflict:['დრო დაკავებულია ან თარიღი დაბლოკილია.','Time overlaps or date is blocked. Refresh and try another time.','Время занято или день заблокирован. Обновите расписание и выберите другое время.']
};
const themeButton="<button class=\"theme-switch\" type=\"button\" hidden aria-pressed=\"false\" aria-label=\"მუქი რეჟიმი\">\n<svg aria-hidden=\"true\" viewBox=\"0 0 24 24\" class=\"night-icon\"><path d=\"M20.8 13.8A9.1 9.1 0 0 1 10.2 3.2a9 9 0 1 0 10.6 10.6Z\"/></svg>\n<svg aria-hidden=\"true\" viewBox=\"0 0 24 24\" class=\"day-icon\"><circle cx=\"12\" cy=\"12\" r=\"4.45\"/><path d=\"M12 1.8v2.3m0 15.8v2.3M1.8 12h2.3m15.8 0h2.3M4.8 4.8l1.6 1.6m11.2 11.2 1.6 1.6M4.8 19.2l1.6-1.6M17.6 6.4l1.6-1.6\"/></svg>\n</button>";
export function schedulePage(code){
  const langs=['ka','en','ru'], index=Math.max(0,langs.indexOf(code)),lang=langs[index];
  const t=Object.fromEntries(Object.entries(labels).map(([k,v])=>[k,v[index]]));
  const select=(id,label,items)=>`<label>${t[label]}<select id="${id}">${items.map(i=>`<option value="${i}">${t[i]||i}</option>`).join('')}</select></label>`;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${t.title} · Gestaltholic</title><script src="/appearance.js"></script>
  <script src="/practice.js"></script><link rel="stylesheet" href="/appearance.css">
  <link rel="stylesheet" href="/admin/calendar.css"><script defer src="/admin/calendar.js"></script></head>
  <body><header><a class="brand" href="/?lang=${lang}"><span class="brand-icon"></span>Gestaltholic</a>
  <nav><a href="/account/?lang=${lang}">${t.account}</a>
  ${langs.map((v,i)=>`<a lang="${v}" href="/admin/?lang=${v}" ${i===index?'aria-current="page"':''}>${['ქარ','EN','RU'][i]}</a>`).join('')}
  ${themeButton}</nav></header>
  <main><div class="top"><div><strong class="kicker">${t.eyebrow}</strong>
  <h1>${t.title}</h1><p>${t.zone}</p></div>
  <button id="refresh">${t.refresh}</button></div>
  <p role="status" aria-live="polite" id="status">${t.loading}</p>
  <div class="layout" id="layout" inert>
  <section class="panel"><div class="bar">
  <input id="date" type="date" aria-label="${t.date}" required>
  <div><button id="prev" aria-label="${t.prev}">‹</button><button id="today">${t.today}</button><button id="next" aria-label="${t.next}">›</button></div></div>
  <div id="week" aria-label="${t.week}" role="group"></div>
  <div class="bar"><h2 id="heading"></h2><button id="block"></button></div><div id="rows"></div></section>
  <form class="panel"><h2>${t.create}</h2><p id="target"></p>
  <div class="pair"><label>${t.start}<input id="time" type="time" required step="900" value="10:00"></label>
  ${select('count','count',Array.from({length:12},(_,i)=>i+1))}</div>
  ${select('kind','kind',['individual','couples','group'])}
  ${select('format','format',['online','offline'])}
  ${select('language','language',['ka','ru'])}
  <p>${t.hint}</p><button id="add" type="submit">${t.create}</button></form>
  </div><div hidden id="labels">${JSON.stringify(t).replaceAll('&','&amp;').replaceAll('<','&lt;')}</div></main></body></html>`;
}

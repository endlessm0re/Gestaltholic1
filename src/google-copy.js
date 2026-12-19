// Candidate website notices for Google-only sign-in. The booking archive stays separate.
import {sitePrivacy,siteTerms} from './information-pages.js';

export const accountText={
  en:{
    account:'Account', title:'Your account', signIn:'Continue with Google', logout:'Sign out',
    intro:'Sign in to see which email is connected to Gestaltholic. Your first sign-in creates an account.',
    signed:'Signed in with Google', note:'Online booking is still unavailable.',
    loading:'Checking your session…', error:'Sign-in couldn’t be completed. Please try again.',
    failed:'We couldn’t check your session. Please refresh the page.', logoutError:'Sign-out could not be confirmed. Please try again.',
    loggedOut:'You’re signed out of Gestaltholic.', rate:'Too many attempts. Please try again later.',
    js:'Turn on JavaScript to use your account.', session:'You stay signed in for up to 12 hours. On a shared device, sign out when you finish.',
    scope:['Your website account','Nata Mamuladze operates Gestaltholic. You can read these pages without signing in. An account is optional. Online booking, payments and appointment emails are unavailable. This notice covers website data. Therapy records are handled separately.'],
    google:['Google sign-in','When you continue, Google processes your sign-in under its own privacy policy. We request only OpenID and email. We verify the ID token, then store your verified email and a stable Google identifier linked to your account. We do not store Google tokens in our database or request access to Gmail, contacts, Drive or Calendar.'],
    security:['Sessions and security','We use necessary browser cookies for the sign-in request (up to 10 minutes) and your session (up to 12 hours). Signing out ends the current session on this host. Cloudflare D1 stores your account ID, creation and last activity times, account role and status, a session digest and temporary sign-in records. To limit abuse we keep short-lived counters keyed to a protected representation of your IP address.'],
    retention:['Account review','Accounts are due for review 12 calendar months after the last authenticated activity. A reviewer checks whether to delete or de-identify the record or document a reason to keep it longer. Deletion is not automatic. Removing access in Google does not delete your Gestaltholic account. To request deletion or unlinking, email us below.'],
    rules:['Your account','Use your own Google account. Signing in creates or opens a website account. It does not book a session, create a therapeutic relationship or authorize payments. Keep your account secure and sign out on shared devices.']
  },
  ka:{
    account:'ანგარიში', title:'თქვენი ანგარიში', signIn:'Google-ით გაგრძელება', logout:'გასვლა',
    intro:'შედით, რომ ნახოთ, რომელი ელფოსტაა დაკავშირებული Gestaltholic-თან. პირველი შესვლისას საიტზე ანგარიში შეგექმნებათ.',
    signed:'ანგარიშზე Google-ით შეხვედით', note:'ონლაინ დაჯავშნა ჯერ მიუწვდომელია.',
    loading:'მიმდინარეობს სესიის შემოწმება…',error:'შესვლა ვერ მოხერხდა. გთხოვთ, ხელახლა სცადოთ.',
    failed:'სესია ვერ შევამოწმეთ. განაახლეთ გვერდი.',logoutError:'გასვლა ვერ დადასტურდა. ხელახლა სცადეთ.',
    loggedOut:'Gestaltholic-ის ანგარიშიდან გახვედით.',rate:'მცდელობების რაოდენობა ამოიწურა. მოგვიანებით სცადეთ.',
    js:'ანგარიშის გამოსაყენებლად ჩართეთ JavaScript.',session:'ანგარიშზე შესული დარჩებით მაქსიმუმ 12 საათით. საერთო მოწყობილობაზე მუშაობის დასრულების შემდეგ გამოდით ანგარიშიდან.',
    scope:['ანგარიში ვებგვერდზე','Gestaltholic-ს მართავს ნატა მამულაძე. გვერდების წაკითხვა ანგარიშის გარეშეც შეგიძლიათ. ონლაინ დაჯავშნა, გადახდა და ჯავშნის შესახებ წერილების მიღება ჯერ მიუწვდომელია. ეს პოლიტიკა ვებგვერდის მონაცემებს ეხება. თერაპიის ჩანაწერები ცალკე ინახება.'],
    google:['Google-ით შესვლა','გაგრძელებისას Google შესვლის მონაცემებს საკუთარი კონფიდენციალურობის პოლიტიკის შესაბამისად ამუშავებს. ვითხოვთ მხოლოდ OpenID-სა და ელფოსტას. ვინაობის დამადასტურებელი ტოკენის შემოწმების შემდეგ ვინახავთ დადასტურებულ ელფოსტასა და ანგარიშთან დაკავშირებულ Google-ის მუდმივ იდენტიფიკატორს. Google-ის ტოკენებს მონაცემთა ბაზაში არ ვინახავთ. Gmail-ზე, კონტაქტებზე, Drive-სა და Calendar-ზე წვდომას არ ვითხოვთ.'],
    security:['სესია და უსაფრთხოება','შესვლის მოთხოვნისთვის ვიყენებთ აუცილებელ cookie ფაილს მაქსიმუმ 10 წუთით, ხოლო სესიისთვის — მაქსიმუმ 12 საათით. გასვლით სრულდება მიმდინარე სესია ამ მისამართზე. Cloudflare D1-ში ინახება ანგარიშის იდენტიფიკატორი, შექმნისა და ბოლო აქტივობის დრო, როლი, სტატუსი, სესიის გასაღების ჰეში და შესვლის დროებითი ჩანაწერები. ბოროტად გამოყენების თავიდან ასაცილებლად მცდელობებს დროებით ვითვლით IP მისამართიდან მიღებული დაცული კოდის მიხედვით.'],
    retention:['ანგარიშის მონაცემების გადახედვა','ბოლო ავტორიზებული აქტივობიდან 12 კალენდარული თვის შემდეგ უფლებამოსილი პირი განიხილავს ანგარიშის მონაცემების წაშლას ან დეპერსონალიზაციას, ან ასაბუთებს მათი უფრო ხანგრძლივად შენახვის საჭიროებას. მონაცემები ავტომატურად არ იშლება. Google-ში წვდომის გაუქმება Gestaltholic-ის ანგარიშს არ შლის. წაშლის ან Google-ის ანგარიშისგან განცალკევების მოთხოვნით მოგვწერეთ ქვემოთ მითითებულ მისამართზე.'],
    rules:['თქვენი ანგარიში','გამოიყენეთ საკუთარი Google-ის ანგარიში. შესვლისას ვებგვერდზე ანგარიში იქმნება ან იხსნება. ამით სესია არ იჯავშნება, თერაპიული ურთიერთობა არ იწყება და თანხის ჩამოჭრაზე თანხმობას არ გასცემთ. დაიცავით ანგარიში და საერთო მოწყობილობაზე გამოყენების შემდეგ გამოდით სისტემიდან.']
  },
  ru:{
    account:'Аккаунт',title:'Ваш аккаунт',signIn:'Продолжить с Google',logout:'Выйти',
    intro:'Войдите, чтобы увидеть, какая почта связана с Gestaltholic. При первом входе на сайте создаётся аккаунт.',
    signed:'Вы вошли через Google',note:'Онлайн-запись пока недоступна.',
    loading:'Проверяем сеанс…',error:'Не удалось войти. Попробуйте ещё раз.',
    failed:'Не удалось проверить сеанс. Обновите страницу.',logoutError:'Не удалось подтвердить выход. Попробуйте ещё раз.',
    loggedOut:'Вы вышли из Gestaltholic.',rate:'Слишком много попыток. Попробуйте позже.',
    js:'Для работы с аккаунтом включите JavaScript.',session:'Сеанс действует до 12 часов. Если устройством пользуются другие люди, выйдите из аккаунта после работы.',
    scope:['Аккаунт на сайте','Сайтом Gestaltholic управляет Ната Мамуладзе. Для чтения страниц вход не требуется. Онлайн-запись, оплата и письма о записях пока недоступны. Эта политика касается данных сайта. Записи о терапии ведутся отдельно.'],
    google:['Вход через Google','При входе Google обрабатывает данные согласно своей политике конфиденциальности. Мы запрашиваем только OpenID и адрес почты. После проверки ID-токена мы сохраняем подтверждённый адрес и постоянный идентификатор Google, связанный с вашим аккаунтом. Мы не сохраняем токены Google в базе и не запрашиваем доступ к Gmail, контактам, Диску или Календарю.'],
    security:['Сеанс и безопасность','Мы используем необходимые файлы cookie для запроса на вход (до 10 минут) и сеанса (до 12 часов). Выход завершает текущий сеанс на этом домене. В Cloudflare D1 хранятся идентификатор аккаунта, время создания и последней активности, роль, статус, хеш ключа сеанса и временные записи входа. Для защиты от злоупотреблений мы временно считаем попытки по защищённому коду, полученному из IP-адреса.'],
    retention:['Проверка срока хранения','Через 12 календарных месяцев после последней активности в аккаунте уполномоченное лицо проверяет, можно ли удалить или обезличить данные, либо документирует причину продления хранения. Автоматического удаления нет. Отзыв доступа в Google не удаляет аккаунт Gestaltholic. Чтобы запросить удаление или отвязку аккаунта Google, напишите по адресу ниже.'],
    rules:['Ваш аккаунт','Используйте собственный аккаунт Google. При входе открывается или создаётся аккаунт на сайте. Вход не означает запись на сеанс, начало терапии или согласие на оплату. Защищайте аккаунт и выходите из него на общих устройствах.']
  }
};

export function sections(page,lang){
  const t=accountText[lang];
  const [,hosting,,contact]=sitePrivacy[lang];
  const settings={
    en:['Language and appearance','This site saves your language and chosen theme in browser storage. You can clear these preferences in your browser. The pages remain readable if local storage is blocked.'],
    ka:['ენა და თემა','საიტი თქვენს ბრაუზერში ინახავს არჩეულ ენასა და თემას. ამ პარამეტრების წაშლა ბრაუზერიდან შეგიძლიათ. თუ მონაცემთა ადგილობრივ შენახვას დაბლოკავთ, გვერდების წაკითხვას მაინც შეძლებთ.'],
    ru:['Язык и оформление','Сайт сохраняет выбранный язык и тему в локальном хранилище браузера. Эти настройки можно удалить в браузере. Если локальное хранилище заблокировано, страницы всё равно доступны для чтения.']
  }[lang];
  return page==='privacy' ? [t.scope,hosting,settings,t.google,t.security,t.retention,contact]
    : [siteTerms[lang][0],t.rules,...siteTerms[lang].slice(1)];
}

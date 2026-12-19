import {sitePrivacy,siteTerms,publicVersions} from './information-pages.js';
// Standalone prelaunch pages: no scripts, forms, cookies, external assets or DB access.
const copy={
 en:{home:'Gestalt therapy & psychotherapy',soon:'Coming soon',intro:'Gestaltholic is a psychotherapy practice website being prepared to help visitors learn about Gestalt therapy and arrange appointments. Online account access and booking are not available yet.',features:'Planned website features',items:['Information about therapy and available session formats.','Appointment booking, cancellation and rescheduling.','Optional Google sign-in and email verification; appointment updates and reminders by email.'],google:'Google sign-in will be used only to identify and authenticate your Gestaltholic account. It will not access your Gmail, Drive or Calendar.',privacy:'Privacy policy',terms:'Terms of use',back:'Home',contact:'Questions about the website or your data:',draft:'Local draft — practice owner and legal review required before publication. No real client data.',privacySections:[
 ['Scope and contact','This notice concerns the Gestaltholic website and its planned account and appointment services, not the confidentiality or recordkeeping arrangements of therapy itself. For website privacy questions and requests, contact gestaltholic@gmail.com. The identity and contact details of the responsible practice operator must be confirmed before launch.'],
 ['Before launch','Public prelaunch pages are informational only. They do not offer registration, booking, payments or clinical forms. The pages themselves do not set cookies or use advertising or analytics scripts. Hosting and security services may process IP addresses, browser information and request logs to deliver and protect the website. If you email us, your email address and message are received through the email service. Please do not send clinical information by email.'],
 ['Planned accounts and bookings','When enabled, account services will use your email address, account identifier, authentication and security records. Appointment services will use the account identifier, selected session type, format, language, date, time and booking status. This information is intended for authentication, scheduling, requested notifications and abuse prevention. Appointment information may reveal that someone seeks therapy and must be treated as sensitive. Do not submit diagnoses, therapy notes or medical records through these services.'],
 ['Google sign-in and data use','If you choose Google sign-in, the website requests only the OpenID and email scopes (openid email). It receives your stable Google account identifier, verified email address and an ID token used to validate the sign-in. The token is validated and not retained in the database; no long-lived Google access or refresh token is stored. The website stores the Google identifier and its link to your account and may link Google sign-in to an email-code account when the verified email addresses match. It does not request access to Gmail, Drive, Calendar or contacts. Google separately processes sign-in under its own privacy policy.'],
 ['Email-code sign-in and optional appointment emails','Email-code sign-in is separate from Google sign-in. If you choose it when available, the website sends a six-digit, one-use sign-in code to the address you provide through Resend when live email delivery is enabled. The code expires after 10 minutes and has a five-attempt limit. The server stores a short-lived challenge and keyed proof, not the code in plaintext. This sign-in email is separate from consent to appointment emails. Optional appointment confirmations, cancellations, rescheduling messages and reminders are off by default and are sent only after you explicitly opt in; reminders have a separate preference. Separately, when configured, the practice may send generic booking, cancellation and rescheduling notices to authorized administrator mailboxes; this is not customer notification consent. Resend receives the destination address and message text. It returns a provider delivery identifier; signed delivery-status events may also be sent back to the website and recorded to manage delivery and recipient suppressions. Customer and administrator appointment notices are generic and do not include the appointment date or time, session or service details, or therapy or medical information. Local preview and automated tests use fictional data and simulated or mocked delivery; they do not send real emails.'],['Service providers and sharing','Cloudflare provides hosting, security and database services; Google handles optional sign-in. When live email delivery is enabled, Resend delivers sign-in messages, opted-in customer appointment emails and, when configured, generic operational notices to authorized practice administrators, as described above. Access to information is limited to authorized practice personnel and necessary service providers; disclosure may also occur where required by law. The providers’ actual processing locations, subprocessors, agreements and applicable international-transfer safeguards must be verified and described before launch.'],
 ['Storage, security and retention','The planned backend uses server-side accounts and session cookies for authentication, short-lived verification challenges and rate limits, and administrator access controls. Account and appointment records are intended to be kept only as necessary for their purposes and legal obligations. Final retention periods, backup deletion and incident procedures must be established before live accounts and bookings are enabled.'],
 ['Your choices and rights','You may choose email sign-in instead of Google when both methods are available. You can revoke Google authorization in your Google Account settings; this alone does not delete records already held by Gestaltholic. To request access, correction, deletion, restriction or other applicable rights, or to request removal of your Google account association, email the contact above. Requests are subject to identity verification and applicable law. You may also complain to the competent data protection authority. Processing grounds, rights procedures and safeguards for minors and health-related data must be confirmed before launch.'],
 ['Updates','This notice describes the prelaunch website and the intended service design. It will be updated before live account or appointment processing and when material data practices change.']
 ],termsSections:[['About this website','Gestaltholic provides information about psychotherapy and is preparing an appointment management service. The website is not an emergency service, and its public information does not constitute a diagnosis, individual medical advice or a therapeutic relationship.'],['Prelaunch availability','Accounts, bookings, reminders and payments are not available to the public yet. A test booking is not a real appointment. Do not enter real client information into test pages.'],['Future appointment arrangements','Before making appointments available, the practice will confirm eligibility, session formats, prices, cancellation and rescheduling rules, and any applicable refund terms. No online payment or cancellation fee is imposed by this prelaunch website.'],['Privacy and use','See the privacy policy for information about the website and planned sign-in. Do not submit clinical records or other sensitive details to website contact channels. Do not misuse the website or attempt unauthorized access. These terms do not waive rights under applicable law.'],['Contact and changes','For website questions contact gestaltholic@gmail.com. These prelaunch terms will be updated before the appointment service is enabled.'] ]},
 ka:{home:'გეშტალტთერაპია და ფსიქოთერაპია',soon:'მალე გაიხსნება',intro:'Gestaltholic არის ფსიქოთერაპიის პრაქტიკის ვებგვერდი, რომელიც მზადდება გეშტალტთერაპიის შესახებ ინფორმაციის გასაცნობად და შეხვედრების დასაგეგმად. ანგარიშზე შესვლა და ონლაინ დაჯავშნა ჯერ მიუწვდომელია.',features:'ვებგვერდის დაგეგმილი ფუნქციები',items:['ინფორმაცია თერაპიისა და სესიის ფორმატების შესახებ.','შეხვედრის დაჯავშნა, გაუქმება და სხვა დროზე გადატანა.','Google-ით შესვლა სურვილისამებრ, ელფოსტით დადასტურება, შეხვედრის ცვლილებები და შეხსენებები.'],google:'Google-ით შესვლა გამოიყენება მხოლოდ Gestaltholic-ის ანგარიშის იდენტიფიკაციისა და ავტორიზაციისთვის. ის არ მოითხოვს Gmail-ზე, Drive-ზე ან Calendar-ზე წვდომას.',privacy:'კონფიდენციალურობის პოლიტიკა',terms:'გამოყენების პირობები',back:'მთავარი',contact:'ვებგვერდისა და მონაცემების შესახებ კითხვებისთვის:',draft:'ადგილობრივი პროექტი — გამოქვეყნებამდე საჭიროა პრაქტიკის მფლობელისა და იურისტის განხილვა. არ გამოიყენოთ რეალური კლიენტის მონაცემები.',privacySections:[
 ['მოქმედების სფერო და კონტაქტი','ეს შეტყობინება ეხება Gestaltholic-ის ვებგვერდს და ანგარიშისა და დაჯავშნის დაგეგმილ სერვისებს, არა უშუალოდ თერაპიის კონფიდენციალურობის ან ჩანაწერების წარმოების წესებს. მონაცემებთან დაკავშირებული კითხვებისა და მოთხოვნებისთვის მოგვწერეთ gestaltholic@gmail.com. პრაქტიკის პასუხისმგებელი პირის ვინაობა და საკონტაქტო მონაცემები უნდა დაზუსტდეს გაშვებამდე.'],
 ['გაშვებამდე','საჯარო გვერდები მხოლოდ საინფორმაციოა. რეგისტრაცია, დაჯავშნა, გადახდა და კლინიკური ფორმები მიუწვდომელია. თავად გვერდები არ აყენებს cookie ფაილებს და არ იყენებს სარეკლამო ან ანალიტიკურ სკრიპტებს. ჰოსტინგისა და უსაფრთხოების სერვისებმა შეიძლება დაამუშაონ IP მისამართი, ბრაუზერის მონაცემები და მოთხოვნების ჟურნალები საიტის მიწოდებისა და დაცვისთვის. ელფოსტით დაკავშირებისას შეტყობინება და მისამართი მიიღება ელფოსტის სერვისით. არ გამოგზავნოთ კლინიკური ინფორმაცია ელფოსტით.'],
 ['დაგეგმილი ანგარიშები და ჯავშნები','ფუნქციების ჩართვის შემდეგ ანგარიშისთვის გამოიყენება ელფოსტა, ანგარიშის იდენტიფიკატორი, ავტორიზაციისა და უსაფრთხოების ჩანაწერები. ჯავშნისთვის გამოიყენება ანგარიშის იდენტიფიკატორი, სესიის ტიპი, ფორმატი, ენა, თარიღი, დრო და სტატუსი. მიზნებია ავტორიზაცია, შეხვედრების დაგეგმვა, მოთხოვნილი შეტყობინებები და ბოროტად გამოყენების პრევენცია. ჯავშნის მონაცემებმა შეიძლება გაამჟღავნოს თერაპიის მიღების სურვილი და დაცული უნდა იყოს როგორც სენსიტიური ინფორმაცია. არ შეიტანოთ დიაგნოზი, თერაპიის ჩანაწერები ან სამედიცინო დოკუმენტები.'],
 ['Google-ით შესვლა და მონაცემების გამოყენება','თუ აირჩევთ Google-ით შესვლას, ვებგვერდი ითხოვს მხოლოდ OpenID-ისა და ელფოსტის OAuth ფარგლებს (openid email). იგი იღებს Google-ის ანგარიშის სტაბილურ იდენტიფიკატორს, დადასტურებულ ელფოსტასა და შესვლის შესამოწმებლად საჭირო ID token-ს. ტოკენი მოწმდება და მონაცემთა ბაზაში არ ინახება; Google-ის ხანგრძლივი წვდომის ან განახლების ტოკენი არ ინახება. ვებგვერდი ინახავს Google-ის იდენტიფიკატორსა და მის ანგარიშთან კავშირს და შეიძლება Google-ით შესვლა ელფოსტის კოდით შექმნილ ანგარიშს დაუკავშიროს, თუ დადასტურებული ელფოსტები ემთხვევა. Gmail-ზე, Drive-ზე, Calendar-ზე ან კონტაქტებზე წვდომა არ მოითხოვება. Google შესვლას თავად ამუშავებს საკუთარი კონფიდენციალურობის პოლიტიკის მიხედვით.'],
 ['ელფოსტით კოდით შესვლა და შეხვედრის შეტყობინებები','ელფოსტით კოდით შესვლა Google-ით შესვლისგან დამოუკიდებელი არჩევანია. თუ აირჩევთ მას, ხელმისაწვდომობის შემთხვევაში და რეალური წერილების გაგზავნის ფუნქციის ჩართვისას, ვებგვერდი Resend-ის მეშვეობით თქვენს მიერ მითითებულ მისამართზე აგზავნის შესვლის ერთჯერად, ექვსნიშნა კოდს. კოდი მოქმედებს 10 წუთი და დაშვებულია მაქსიმუმ ხუთი მცდელობა. სერვერი ინახავს მოკლევადიან გამოწვევას და გასაღებით დაცულ მტკიცებულებას და არა კოდს ღია ტექსტით. ეს შესვლის წერილი შეხვედრის შეტყობინებებზე თანხმობისგან დამოუკიდებელია. შეხვედრის დადასტურება, გაუქმება, დროის შეცვლა და შეხსენებები სურვილისამებრია, ნაგულისხმევად გამორთულია და იგზავნება მხოლოდ თქვენი მკაფიო თანხმობის შემდეგ; შეხსენებებს ცალკე პარამეტრი აქვს. ცალკე, შესაბამისი პარამეტრის არსებობისას, პრაქტიკამ შეიძლება უფლებამოსილ ადმინისტრატორებს გაუგზავნოს ზოგადი შეტყობინებები ახალი ჯავშნის, გაუქმებისა და დროის შეცვლის შესახებ; ეს არ არის კლიენტის თანხმობა შეტყობინებებზე. Resend იღებს მიმღების მისამართსა და შეტყობინების ტექსტს. იგი აბრუნებს მიწოდების იდენტიფიკატორს; მიწოდების ხელმოწერილი სტატუსის მოვლენები შეიძლება ვებსაიტსაც გაეგზავნოს და ჩაიწეროს მიწოდებისა და დაბლოკილი მიმღებების სამართავად. კლიენტებისა და ადმინისტრატორებისთვის გაგზავნილი შეხვედრის შეტყობინებები ზოგადია და არ შეიცავს შეხვედრის თარიღს ან დროს, სესიის ან მომსახურების დეტალებს, თერაპიის ან სამედიცინო ინფორმაციას. ადგილობრივი წინასწარი ნახვა და ავტომატური ტესტები იყენებს გამოგონილ მონაცემებსა და სიმულირებულ ან იმიტირებულ მიწოდებას; რეალური წერილები არ იგზავნება.'],['მომსახურების მიმწოდებლები და გაზიარება','Cloudflare უზრუნველყოფს ჰოსტინგს, უსაფრთხოებასა და მონაცემთა ბაზის მომსახურებას; Google ამუშავებს არჩევით შესვლას. რეალური წერილების გაგზავნის ფუნქციის ჩართვისას Resend აგზავნის შესვლის წერილებს, თქვენს მიერ არჩეულ კლიენტის შეტყობინებებს და, შესაბამისი პარამეტრის არსებობისას, პრაქტიკის უფლებამოსილი ადმინისტრატორებისთვის განკუთვნილ ზოგად სამუშაო შეტყობინებებს, როგორც ზემოთ არის აღწერილი. ინფორმაციაზე წვდომა შეზღუდულია პრაქტიკის უფლებამოსილი პირებითა და აუცილებელი მომსახურების მიმწოდებლებით; ინფორმაცია შეიძლება გამჟღავნდეს კანონით მოთხოვნილ შემთხვევებშიც. გაშვებამდე უნდა გადამოწმდეს და აღიწეროს მიმწოდებლების მონაცემთა დამუშავების რეალური ადგილები, ქვემიმწოდებლები, ხელშეკრულებები და საერთაშორისო გადაცემის შესაბამისი გარანტიები.'],
 ['შენახვა, უსაფრთხოება და ვადები','დაგეგმილი სისტემა იყენებს სერვერულ ანგარიშებს, სესიის cookie ფაილებს, მოკლევადიან დადასტურებას, მოთხოვნების შეზღუდვასა და ადმინისტრატორის წვდომის კონტროლს. ანგარიშებისა და ჯავშნების მონაცემები უნდა ინახებოდეს მხოლოდ მიზნებისა და სამართლებრივი ვალდებულებებისათვის საჭირო ვადით. შენახვის საბოლოო ვადები, სარეზერვო ასლების წაშლისა და ინციდენტებზე რეაგირების წესები უნდა განისაზღვროს გაშვებამდე.'],
 ['არჩევანი და უფლებები','ორივე მეთოდის ამოქმედების შემდეგ შეგიძლიათ Google-ის ნაცვლად აირჩიოთ ელფოსტით შესვლა. Google ანგარიშის პარამეტრებში შეგიძლიათ გააუქმოთ წვდომა, თუმცა ეს არ წაშლის Gestaltholic-ში უკვე შენახულ მონაცემებს. წვდომის, შესწორების, წაშლის, დამუშავების შეზღუდვის, სხვა შესაბამისი უფლებების ან Google ანგარიშთან კავშირის მოხსნის მოთხოვნით მოგვწერეთ ზემოთ მითითებულ მისამართზე. მოთხოვნები განიხილება ვინაობის გადამოწმებისა და მოქმედი კანონის შესაბამისად. ასევე შეგიძლიათ მიმართოთ მონაცემთა დაცვის კომპეტენტურ ორგანოს. დამუშავების საფუძვლები, უფლებების განხორციელების წესები და არასრულწლოვანთა და ჯანმრთელობის მონაცემების დაცვის გარანტიები უნდა დაზუსტდეს გაშვებამდე.'],
 ['განახლებები','ეს შეტყობინება აღწერს გაშვებამდე არსებულ საიტს და დაგეგმილ ფუნქციებს. იგი განახლდება ანგარიშებისა და ჯავშნების რეალური დამუშავების დაწყებამდე და მონაცემთა დამუშავების არსებითი ცვლილებისას.']
 ],termsSections:[['ვებგვერდის შესახებ','Gestaltholic აწვდის ინფორმაციას ფსიქოთერაპიის შესახებ და ამზადებს შეხვედრების მართვის სერვისს. საიტი არ არის გადაუდებელი დახმარების სერვისი; საჯარო ინფორმაცია არ არის დიაგნოზი, ინდივიდუალური სამედიცინო რჩევა ან თერაპიული ურთიერთობა.'],['გაშვებამდე','ანგარიშები, ჯავშნები, შეხსენებები და გადახდები საჯაროდ ჯერ მიუწვდომელია. საცდელი ჯავშანი რეალურ შეხვედრას არ ადასტურებს. საცდელ გვერდებზე არ შეიტანოთ რეალური კლიენტის ინფორმაცია.'],['შეხვედრების მომავალი წესები','დაჯავშნის ამოქმედებამდე პრაქტიკა დააზუსტებს მომსახურების მიღების პირობებს, სესიის ფორმატებს, ფასებს, გაუქმების, გადატანისა და თანხის დაბრუნების წესებს. ამ ეტაპზე საიტი არ აწესებს ონლაინ გადახდას ან გაუქმების საფასურს.'],['კონფიდენციალურობა და გამოყენება','ვებგვერდისა და დაგეგმილი ავტორიზაციის შესახებ იხილეთ კონფიდენციალურობის პოლიტიკა. საკონტაქტო არხებით არ გაგზავნოთ კლინიკური ჩანაწერები ან სხვა სენსიტიური მონაცემები. დაუშვებელია საიტის ბოროტად გამოყენება და არაუფლებამოსილი წვდომის მცდელობა. ეს პირობები არ ზღუდავს კანონით მინიჭებულ უფლებებს.'],['კონტაქტი და ცვლილებები','ვებგვერდთან დაკავშირებული კითხვებისთვის მოგვწერეთ gestaltholic@gmail.com. ეს პირობები განახლდება დაჯავშნის სერვისის ამოქმედებამდე.']]},
 ru:{home:'Гештальт-терапия и психотерапия',soon:'Скоро открытие',intro:'Gestaltholic — сайт психотерапевтической практики, который готовится для ознакомления с гештальт-терапией и организации встреч. Вход в аккаунт и онлайн-запись пока недоступны.',features:'Планируемые функции сайта',items:['Информация о терапии и форматах сессий.','Запись на встречу, отмена и перенос.','Вход через Google по выбору, подтверждение по электронной почте, уведомления и напоминания о встречах.'],google:'Вход через Google будет использоваться только для идентификации и аутентификации аккаунта Gestaltholic. Доступ к Gmail, Drive или Calendar не запрашивается.',privacy:'Политика конфиденциальности',terms:'Условия использования',back:'Главная',contact:'Вопросы о сайте и ваших данных:',draft:'Локальный проект — перед публикацией требуется проверка владельцем практики и юристом. Не используйте реальные данные клиентов.',privacySections:[
 ['Сфера действия и контакт','Это уведомление касается сайта Gestaltholic и планируемых сервисов аккаунта и записи, а не правил конфиденциальности или ведения записей самой терапии. По вопросам данных обращайтесь на gestaltholic@gmail.com. Личность и контактные данные ответственного оператора практики необходимо подтвердить до запуска.'],
 ['До запуска','Публичные страницы носят информационный характер. Регистрация, запись, оплата и клинические формы недоступны. Сами страницы не устанавливают файлы cookie и не используют рекламные или аналитические скрипты. Сервисы хостинга и безопасности могут обрабатывать IP-адрес, сведения о браузере и журналы запросов для работы и защиты сайта. При обращении по электронной почте адрес и сообщение поступают через почтовый сервис. Не отправляйте клинические сведения по электронной почте.'],
 ['Планируемые аккаунты и запись','После включения сервисов для аккаунта будут использоваться адрес электронной почты, идентификатор аккаунта, записи аутентификации и безопасности. Для записи будут использоваться идентификатор аккаунта, тип, формат, язык, дата, время и статус встречи. Цели — аутентификация, организация встреч, запрошенные уведомления и предотвращение злоупотреблений. Данные о записи могут раскрывать факт обращения за терапией и требуют защиты как чувствительные сведения. Не вводите диагнозы, записи терапии или медицинские документы.'],
 ['Вход через Google и использование данных','При выборе входа через Google сайт запрашивает только области OpenID и электронной почты (openid email). Он получает постоянный идентификатор аккаунта Google, подтверждённый адрес электронной почты и ID-токен для проверки входа. Токен проверяется и не сохраняется в базе данных; долгосрочные токены доступа или обновления Google не хранятся. Сайт хранит идентификатор Google и связь с аккаунтом и может связать вход через Google с аккаунтом, созданным по коду электронной почты, если подтверждённые адреса совпадают. Доступ к Gmail, Drive, Calendar или контактам не запрашивается. Google отдельно обрабатывает вход согласно собственной политике конфиденциальности.'],
 ['Вход по коду электронной почты и уведомления о встречах','Вход по коду электронной почты — отдельный способ входа, не связанный со входом через Google. Если вы выберете его, когда он станет доступен, при включённой отправке реальных писем сайт через Resend отправит на указанный вами адрес одноразовый шестизначный код. Код действует 10 минут; допускается не более пяти попыток. Сервер хранит краткосрочную запись проверки и защищённое ключом доказательство, а не сам код в открытом виде. Это письмо для входа не зависит от согласия на уведомления о встречах. Необязательные подтверждения записи, сообщения об отмене или переносе и напоминания по умолчанию отключены и отправляются только после вашего явного согласия; для напоминаний есть отдельная настройка. Отдельно, если это настроено, практика может отправлять уполномоченным администраторам общие уведомления о новой записи, отмене или переносе; это не является согласием клиента на уведомления. Resend получает адрес получателя и текст сообщения. Он возвращает идентификатор доставки; подписанные события статуса доставки могут также передаваться сайту через вебхук и сохраняться для управления доставкой и подавлениями получателей. Уведомления о встречах для клиентов и администраторов содержат только общий текст, без даты или времени встречи, сведений о сессии или услуге, а также без терапевтической или медицинской информации. Локальный предварительный просмотр и автоматические тесты используют вымышленные данные и имитацию или макетную доставку; реальные письма не отправляются.'],['Поставщики услуг и передача','Cloudflare предоставляет услуги хостинга, защиты сайта и базы данных; Google обрабатывает данные для необязательного входа. При включённой отправке реальных писем Resend доставляет письма для входа, выбранные клиентами уведомления о встречах и, если настроено, общие рабочие уведомления уполномоченным администраторам практики, как описано выше. Доступ к информации ограничен уполномоченными сотрудниками практики и необходимыми поставщиками; раскрытие также возможно по требованию закона. До запуска необходимо проверить и описать фактические места обработки данных у каждого поставщика, перечень его субподрядчиков, заключённые соглашения и применимые гарантии международной передачи.'],
 ['Хранение, безопасность и сроки','Планируемая система использует серверные аккаунты, сессионные cookie, краткосрочные проверки, ограничение запросов и контроль доступа администратора. Данные аккаунтов и записей предполагается хранить только столько, сколько необходимо для соответствующих целей и правовых обязанностей. Окончательные сроки хранения, удаления резервных копий и порядок реагирования на инциденты необходимо установить до запуска.'],
 ['Ваш выбор и права','Когда оба способа доступны, можно выбрать вход по электронной почте вместо Google. Авторизацию Google можно отозвать в настройках аккаунта Google; это само по себе не удаляет данные, уже сохранённые Gestaltholic. Для запроса доступа, исправления, удаления, ограничения обработки, других применимых прав или отвязки аккаунта Google обращайтесь по адресу выше. Запросы рассматриваются с проверкой личности и в соответствии с применимым законом. Можно также обратиться в компетентный орган по защите данных. Основания обработки, порядок реализации прав и меры защиты данных несовершеннолетних и сведений о здоровье необходимо подтвердить до запуска.'],
 ['Обновления','Это уведомление описывает сайт до запуска и планируемую структуру сервиса. Оно будет обновлено до начала реальной обработки аккаунтов и записей, а также при существенных изменениях обработки данных.']
 ],termsSections:[['О сайте','Gestaltholic предоставляет информацию о психотерапии и готовит сервис управления встречами. Сайт не является службой экстренной помощи; публичная информация не является диагнозом, индивидуальной медицинской рекомендацией или терапевтическими отношениями.'],['До запуска','Аккаунты, запись, напоминания и платежи пока недоступны публично. Тестовая запись не подтверждает реальную встречу. Не вводите реальные данные клиентов на тестовых страницах.'],['Будущие правила записи','До открытия записи практика уточнит условия получения услуг, форматы сессий, цены, правила отмены, переноса и возврата средств. Этот сайт до запуска не предусматривает онлайн-оплаты или платы за отмену.'],['Конфиденциальность и использование','Сведения о сайте и планируемом входе приведены в политике конфиденциальности. Не отправляйте клинические записи или другие чувствительные сведения через каналы связи сайта. Не злоупотребляйте сайтом и не пытайтесь получить несанкционированный доступ. Эти условия не ограничивают права, предоставленные законом.'],['Контакт и изменения','По вопросам сайта обращайтесь на gestaltholic@gmail.com. Эти условия будут обновлены до включения сервиса записи.']]}
};
const css=`
*{box-sizing:border-box}
:root{color-scheme:light dark;--paper:light-dark(#faf6ee,#27312d);--soft:light-dark(#e0e8db,#33463c);--accent:light-dark(#42614e,#b4d0b6);--ink:light-dark(#313f35,#e8e4d6);--line:light-dark(#dcded2,#3e4b43)}
body{margin:0;background:radial-gradient(ellipse 70% 520px at 4% 0,var(--soft),transparent),light-dark(#f3eee4,#1d2522);color:var(--ink);font:1.04rem/1.83 "Segoe UI",system-ui,sans-serif;overflow-wrap:anywhere;min-height:100vh}
header,main,footer{max-width:880px;margin:auto;padding:clamp(20px,4vw,40px) clamp(18px,5vw,58px)}
header,nav{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap}
header{justify-content:space-between}
nav{gap:6px 12px}
.brand,h1,h2{font:400 1.62rem/1.35 Georgia,"Noto Serif Georgian",serif;letter-spacing:-.02em;text-wrap:balance}
.brand{text-decoration:none;letter-spacing:-.045em}
a{color:var(--accent);text-underline-offset:4px;text-decoration-thickness:1px}
a:focus-visible{outline:3px solid light-dark(#985635,#efbf93);outline-offset:4px}
.langs{font-size:.91rem;gap:.25rem}
.langs a,.scheme{padding:7px 12px;border-radius:30px;text-decoration:none}
.langs a[aria-current],.langs a:hover,.scheme{background:var(--soft)}
.scheme{font-size:.9rem}
main{background:var(--paper);border-radius:28px}
h1{font-size:clamp(1.85rem,4.6vw,2.8rem);margin:.65rem 0 1.4rem}
h2{color:var(--accent);font-size:clamp(1.3rem,3vw,1.6rem);margin:1.55rem 0 .85rem}
p,li{max-width:70ch;text-wrap:pretty}
.eyebrow{color:var(--accent);font-size:.91rem}
.notice{padding:14px 18px;background:var(--soft);border-radius:16px;color:var(--accent)}
footer{font-size:.95rem}
section{border-top:1px solid var(--line);margin-top:1.45rem}
li{margin:6px 0}
@media(max-width:920px){main{margin:0 12px}}
@media(max-width:740px){.langs{order:3;width:100%}.langs a{padding:6px 9px}header{gap:14px 8px}}
@media(prefers-color-scheme:dark){.auto-dark{display:none}}
@media(prefers-color-scheme:light){.auto-light{display:none}}
`;
const themeNames={ka:['ღია რეჟიმი','მუქი რეჟიმი'],en:['Light mode','Dark mode'],ru:['Светлая тема','Тёмная тема']};
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const prelaunchPaths=new Map([['/','home'],['/privacy','privacy'],['/terms','terms']]);
const updatedPrivacySections={
 en:copy.en.privacySections.map(([title,text],index)=>[
  title,index===0?'This notice concerns the Gestaltholic website and its planned account and appointment services, not the confidentiality or recordkeeping arrangements of therapy itself. The practice is operated by Nata Mamuladze. Official business and privacy contact: gestaltholic@gmail.com.':
   index===2?text+' Services are exclusively for clients aged 18 or older. Booking requires a yes/no adult-eligibility confirmation; the service does not request or record a date of birth or identity document.':
   index===7?text.replace('safeguards for minors and health-related data','safeguards for health-related data'):text
 ]),
 ka:copy.ka.privacySections.map(([title,text],index)=>[
  title,index===0?'ეს შეტყობინება ეხება Gestaltholic-ის ვებგვერდს და ანგარიშისა და დაჯავშნის დაგეგმილ სერვისებს, არა უშუალოდ თერაპიის კონფიდენციალურობის ან ჩანაწერების წარმოების წესებს. პრაქტიკას მართავს ნატა მამულაძე. ოფიციალური ბიზნესისა და კონფიდენციალურობის საკონტაქტო მისამართია gestaltholic@gmail.com.':
   index===2?text+' მომსახურება განკუთვნილია მხოლოდ 18 წლის ან უფროსი ასაკის კლიენტებისთვის. დაჯავშნისას საჭიროა სრულწლოვანების დიახ/არა დადასტურება; დაბადების თარიღი ან პირადობის დამადასტურებელი დოკუმენტი არ მოითხოვება და არ ინახება.':
   index===7?text.replace('არასრულწლოვანთა და ჯანმრთელობის მონაცემების დაცვის გარანტიები','ჯანმრთელობის მონაცემების დაცვის გარანტიები'):text
 ]),
 ru:copy.ru.privacySections.map(([title,text],index)=>[
  title,index===0?'Это уведомление касается сайта Gestaltholic и планируемых сервисов аккаунта и записи, а не правил конфиденциальности или ведения записей самой терапии. Практикой управляет Ната Мамуладзе. Официальный деловой контакт и контакт по вопросам конфиденциальности: gestaltholic@gmail.com.':
   index===2?text+' Услуги предназначены исключительно для клиентов от 18 лет. При записи требуется подтвердить совершеннолетие ответом да/нет; дата рождения и документ, удостоверяющий личность, не запрашиваются и не сохраняются.':
   index===7?text.replace('гарантии защиты данных несовершеннолетних и данных о здоровье','гарантии защиты данных о здоровье'):text
 ])
};
const updatedTermsSections={
 en:copy.en.termsSections.map(([title,text],index)=>[
  title,index===1?'Accounts, bookings, reminders and payments are not available to the public yet. Any appointment services are exclusively for clients aged 18 or older. A test booking is not a real appointment. Do not enter real client information into test pages.':
   index===2?'Confirmed session prices are: individual session — 75 GEL; couples session — 130 GEL; group session — 60 GEL. Whether the group price is per person or for the group is not yet confirmed and must be clarified before group booking. Cancellations require at least 24 hours’ advance notice. Clients who do not attend their appointments are required to pay for the appointment. No automatic charge is made through this website. Rescheduling deadlines, late-cancellation charges, refunds and payment methods remain to be confirmed before booking.':
   index===4?'The practice is operated by Nata Mamuladze. For business and privacy questions, contact gestaltholic@gmail.com. These draft terms require owner and Georgian legal counsel approval before the appointment service is enabled.':text
 ]),
 ka:copy.ka.termsSections.map(([title,text],index)=>[
  title,index===1?'ანგარიშები, ჯავშნები, შეხსენებები და გადახდები საჯაროდ ჯერ მიუწვდომელია. შეხვედრის მომსახურება განკუთვნილია მხოლოდ 18 წლის ან უფროსი ასაკის კლიენტებისთვის. საცდელი ჯავშანი რეალურ შეხვედრას არ ადასტურებს. საცდელ გვერდებზე არ შეიტანოთ რეალური კლიენტის ინფორმაცია.':
   index===2?'დადასტურებული სესიის ფასებია: ინდივიდუალური სესია — 75 ლარი; წყვილის სესია — 130 ლარი; ჯგუფური სესია — 60 ლარი. ჯგუფური ფასის საფუძველი — ერთ ადამიანზეა თუ ჯგუფზე — ჯერ დაზუსტებული არ არის და ჯგუფის დაჯავშნამდე უნდა დაზუსტდეს. გაუქმება საჭიროა შეხვედრამდე არანაკლებ 24 საათით ადრე. ვინც შეხვედრას არ დაესწრება, ვალდებულია გადაიხადოს შეხვედრის საფასური. ამ ვებგვერდით ავტომატური ჩამოჭრა არ ხდება. გადატანის ვადები, გვიანი გაუქმების საფასური, თანხის დაბრუნება და გადახდის მეთოდები დაჯავშნამდე დასაზუსტებელია.':
   index===4?'პრაქტიკას მართავს ნატა მამულაძე. ბიზნესისა და კონფიდენციალურობის საკითხებზე დაგვიკავშირდით: gestaltholic@gmail.com. ეს პირობების პროექტი დაჯავშნის სერვისის ამოქმედებამდე საჭიროებს მფლობელისა და ქართველი იურისტის დამტკიცებას.':text
 ]),
 ru:copy.ru.termsSections.map(([title,text],index)=>[
  title,index===1?'Аккаунты, запись, напоминания и платежи пока недоступны широкой публике. Услуги предоставляются исключительно клиентам от 18 лет. Тестовая запись не является реальной встречей. Не вводите реальные данные клиентов на тестовых страницах.':
   index===2?'Подтверждённые цены за сессию: индивидуальная — 75 GEL; парная — 130 GEL; групповая — 60 GEL. Основа групповой цены — за человека или за группу — пока не подтверждена и должна быть уточнена до записи в группу. Отмена должна быть произведена не менее чем за 24 часа до встречи. Клиенты, не пришедшие на встречу, обязаны оплатить её. Автоматическое списание средств через этот сайт не производится. Сроки переноса, плата за позднюю отмену, возврат средств и способы оплаты необходимо уточнить до записи.':
   index===4?'Практикой управляет Ната Мамуладзе. По деловым вопросам и вопросам конфиденциальности обращайтесь на gestaltholic@gmail.com. Этот проект условий требует одобрения владельца практики и грузинского юриста до включения записи.':text
 ])
};
const privacySectionsV3={
 en:updatedPrivacySections.en.map(([title,text],index)=>[
  title,index===2?text+' Appointment records also include attendance outcomes and whether a full session fee is payable after a late cancellation or no-show, including the amount payable. Group booking records do not reveal other participants’ identities.':text
 ]),
 ka:updatedPrivacySections.ka.map(([title,text],index)=>[
  title,index===2?text+' ჯავშნის ჩანაწერები ასევე მოიცავს შეხვედრაზე დასწრების სტატუსს და გვიანი გაუქმების ან გამოუცხადებლობის გამო გადასახდელი სრული სესიის საფასურის არსებობასა და ოდენობას. ჯგუფური ჯავშნის ჩანაწერი სხვა მონაწილეების ვინაობას არ ამჟღავნებს.':text
 ]),
 ru:updatedPrivacySections.ru.map(([title,text],index)=>[
  title,index===2?text+' Записи о встречах также содержат сведения о посещении и о том, подлежит ли оплате полная стоимость сессии из-за поздней отмены или неявки, включая сумму. Запись на групповую сессию не раскрывает личности других участников.':text
 ])
};
const termsSectionsV3={
 en:updatedTermsSections.en.map(([title,text],index)=>[
  title,index===2?'Confirmed session prices are: individual — 75 GEL; couples — 130 GEL; group — 60 GEL per participant. Group sessions accommodate 5–8 participants, with a minimum group size of 5 and a maximum of 8. No rule is specified for a group that does not reach five participants. Cancellations require at least 24 hours’ advance notice. Cancelling less than 24 hours before a session makes the full session fee payable. Clients who do not attend must pay the full session fee. Rescheduling must be requested at least 24 hours before the session. The website records amounts payable but does not charge automatically. Payment methods and refund rules have not been specified and require confirmation.':
   index===1?'Accounts, bookings, reminders and payments are not available to the public yet. Any appointment services are exclusively for clients aged 18 or older. Group sessions accommodate 5–8 participants. A test booking is not a real appointment. Do not enter real client information into test pages.':text
 ]),
 ka:updatedTermsSections.ka.map(([title,text],index)=>[
  title,index===2?'დადასტურებული სესიის ფასებია: ინდივიდუალური — 75 ლარი; წყვილის — 130 ლარი; ჯგუფური — 60 ლარი თითო მონაწილეზე. ჯგუფში მონაწილეობს 5–8 ადამიანი; მინიმალური რაოდენობაა 5, მაქსიმალური — 8. არ არის განსაზღვრული წესი იმ ჯგუფისთვის, რომელიც ხუთ მონაწილეს ვერ შეაგროვებს. გაუქმება საჭიროა შეხვედრამდე არანაკლებ 24 საათით ადრე. შეხვედრამდე 24 საათზე ნაკლებ დროში გაუქმებისას გადასახდელია სესიის სრული საფასური. გამოუცხადებლობისას გადასახდელია სესიის სრული საფასური. შეხვედრის სხვა დროზე გადატანა უნდა მოითხოვოთ შეხვედრამდე არანაკლებ 24 საათით ადრე. ვებგვერდი აღრიცხავს გადასახდელ თანხას, მაგრამ ავტომატურად არ ჩამოჭრის მას. გადახდის მეთოდები და თანხის დაბრუნების წესები განსაზღვრული არ არის და დასადასტურებელია.':
   index===1?'ანგარიშები, ჯავშნები, შეხსენებები და გადახდები საჯაროდ ჯერ მიუწვდომელია. შეხვედრის მომსახურება განკუთვნილია მხოლოდ 18 წლის ან უფროსი ასაკის კლიენტებისთვის. ჯგუფში მონაწილეობს 5–8 ადამიანი. საცდელი ჯავშანი რეალურ შეხვედრას არ ადასტურებს. საცდელ გვერდებზე არ შეიტანოთ რეალური კლიენტის ინფორმაცია.':text
 ]),
 ru:updatedTermsSections.ru.map(([title,text],index)=>[
  title,index===2?'Подтверждённые цены за сессию: индивидуальная — 75 GEL; парная — 130 GEL; групповая — 60 GEL за участника. В группе участвуют 5–8 человек; минимальный размер группы — 5, максимальный — 8. Правило для группы, в которой не набралось пять участников, не установлено. Отмена требуется не менее чем за 24 часа до встречи. При отмене менее чем за 24 часа до встречи подлежит оплате полная стоимость сессии. При неявке клиент обязан оплатить полную стоимость сессии. Перенос необходимо запросить не менее чем за 24 часа до встречи. Сайт фиксирует суммы к оплате, но не списывает средства автоматически. Способы оплаты и правила возврата не определены и требуют подтверждения.':
   index===1?'Аккаунты, запись, напоминания и платежи пока недоступны широкой публике. Услуги предоставляются исключительно клиентам от 18 лет. В группе участвуют 5–8 человек. Тестовая запись не является реальной встречей. Не вводите реальные данные клиентов на тестовых страницах.':text
 ])
};
const termsSectionsV4={
 en:termsSectionsV3.en.map(([title,text],index)=>[
  title,index===1?'Accounts, bookings, reminders and payments are not available to the public yet. Any appointment services are exclusively for clients aged 18 or older. The preferred group size is 5–8 participants, with a strict maximum of eight. A group will not be automatically cancelled or postponed just because fewer than five participants attend. A test booking is not a real appointment. Do not enter real client information into test pages.':
   index===2?'Confirmed session prices are: individual — 75 GEL; couples — 130 GEL; group — 60 GEL per participant. The preferred group size is 5–8 participants, with a strict maximum of eight. A group may proceed with fewer than five participants and will not be automatically cancelled or postponed solely because attendance is below five. Cancellations require at least 24 hours’ advance notice. Cancelling less than 24 hours before a session makes the full session fee payable. Clients who do not attend must pay the full session fee. Rescheduling must be requested at least 24 hours before the session. The website records amounts payable but does not charge automatically. Payment methods and refund rules have not been specified and require confirmation.':text
 ]),
 ka:termsSectionsV3.ka.map(([title,text],index)=>[
  title,index===1?'ანგარიშები, ჯავშნები, შეხსენებები და გადახდები საჯაროდ ჯერ მიუწვდომელია. შეხვედრის მომსახურება განკუთვნილია მხოლოდ 18 წლის ან უფროსი ასაკის კლიენტებისთვის. ჯგუფისთვის სასურველია 5–8 მონაწილე, მკაცრი მაქსიმუმია 8. ხუთზე ნაკლები მონაწილის დასწრების გამო ჯგუფი ავტომატურად არ გაუქმდება ან გადაიდება. საცდელი ჯავშანი რეალურ შეხვედრას არ ადასტურებს. საცდელ გვერდებზე არ შეიტანოთ რეალური კლიენტის ინფორმაცია.':
   index===2?'დადასტურებული სესიის ფასებია: ინდივიდუალური — 75 ლარი; წყვილის — 130 ლარი; ჯგუფური — 60 ლარი თითო მონაწილეზე. ჯგუფისთვის სასურველი ზომაა 5–8 მონაწილე, მკაცრი მაქსიმუმია 8. ჯგუფი შეიძლება ჩატარდეს ხუთზე ნაკლები მონაწილის შემთხვევაშიც და მხოლოდ მონაწილეთა ხუთზე ნაკლები რაოდენობის გამო ავტომატურად არ გაუქმდება ან გადაიდება. გაუქმება საჭიროა შეხვედრამდე არანაკლებ 24 საათით ადრე. შეხვედრამდე 24 საათზე ნაკლებ დროში გაუქმებისას გადასახდელია სესიის სრული საფასური. გამოუცხადებლობისას გადასახდელია სესიის სრული საფასური. შეხვედრის სხვა დროზე გადატანა უნდა მოითხოვოთ შეხვედრამდე არანაკლებ 24 საათით ადრე. ვებგვერდი აღრიცხავს გადასახდელ თანხას, მაგრამ ავტომატურად არ ჩამოჭრის მას. გადახდის მეთოდები და თანხის დაბრუნების წესები განსაზღვრული არ არის და დასადასტურებელია.':text
 ]),
 ru:termsSectionsV3.ru.map(([title,text],index)=>[
  title,index===1?'Аккаунты, запись, напоминания и платежи пока недоступны широкой публике. Услуги предоставляются исключительно клиентам от 18 лет. Предпочтительный размер группы — 5–8 участников, строгий максимум — восемь. Группа не будет автоматически отменена или перенесена только из-за того, что пришло менее пяти участников. Тестовая запись не является реальной встречей. Не вводите реальные данные клиентов на тестовых страницах.':
   index===2?'Подтверждённые цены за сессию: индивидуальная — 75 GEL; парная — 130 GEL; групповая — 60 GEL за участника. Предпочтительный размер группы — 5–8 человек, строгий максимум — восемь. Группа может состояться с числом участников меньше пяти и не будет автоматически отменена или перенесена только из-за посещаемости менее пяти человек. Отмена требуется не менее чем за 24 часа до встречи. При отмене менее чем за 24 часа до встречи подлежит оплате полная стоимость сессии. При неявке клиент обязан оплатить полную стоимость сессии. Перенос необходимо запросить не менее чем за 24 часа до встречи. Сайт фиксирует суммы к оплате, но не списывает средства автоматически. Способы оплаты и правила возврата не определены и требуют подтверждения.':text
 ])
};
const practicePayments = {"ka": "გადახდის მეთოდები და თანხის დაბრუნების წესები. სესიის საფასური გადაიხადეთ საბანკო გადარიცხვით სესიის დაწყებამდე. თუ ჯავშანს მინიმუმ 24 საათით ადრე გააუქმებთ, წინასწარ გადახდილი თანხა სრულად დაგიბრუნდებათ ან შემდეგი სესიის საფასურში ჩაგეთვლებათ. თუ თერაპევტი სესიას გააუქმებს და 24 საათით ადრე ვერ გაგაფრთხილებთ, სანაცვლოდ მიიღებთ უფასო სესიას.", "en": "Payment methods and refund rules. Pay by bank transfer before the session starts. If you cancel at least 24 hours in advance, your prepayment is refunded in full or credited toward your next session. If the therapist cancels with less than 24 hours’ notice, you receive a free replacement session.", "ru": "Способы оплаты и правила возврата. Оплатите сеанс банковским переводом до его начала. При отмене не менее чем за 24 часа предоплата возвращается полностью или засчитывается в счёт следующего сеанса. Если терапевт отменяет встречу менее чем за 24 часа, взамен предоставляется бесплатный сеанс."};
const practiceExceptions = {"ka": "თუ ფორსმაჟორის გამო კლიენტი ან თერაპევტი ვერ ახერხებს 24 საათით ადრე გაფრთხილებას, სესია შეთანხმებით გადაიტანება დამატებითი საფასურისა და ჯარიმის გარეშე. თანხა არ ბრუნდება და გადატანილი სესიის საფასურში ჩაითვლება. ასეთ გარემოებებს მიეკუთვნება სტიქიური მოვლენები (მაგალითად, მიწისძვრა ან წყალდიდობა), ტრანსპორტის მასშტაბური შეფერხება (მათ შორის, აქციით გამოწვეული მეტროს დახურვა), ელექტროენერგიის ავარიული გათიშვა ან ზამთარში გაზის ავარიული გათიშვა.", "en": "If an emergency prevents either party from giving 24 hours’ notice, the session moves to an agreed time without a fee or penalty. Prepayment carries over to that session and is not refunded. Examples include earthquakes, floods, widespread transport disruption such as a protest closing the metro, emergency power outages and emergency gas outages in winter.", "ru": "Если из-за форс-мажора клиент или терапевт не может предупредить за 24 часа, встреча переносится по договорённости без доплаты и штрафа. Предоплата засчитывается за перенесённый сеанс и не возвращается. Примеры — землетрясение, наводнение, массовые перебои в работе транспорта, включая закрытие метро из-за демонстраций, аварийное отключение электричества или отключение газа из-за аварии зимой."};
const practiceRetention = {"ka": "კლიენტის ანგარიშის შენახვის ვადაა 12 კალენდარული თვე ბოლო ავტორიზებული აქტივობიდან, ხოლო თითოეული ჯავშნისა — 12 კალენდარული თვე სესიის დაგეგმილი დასრულებიდან. ვინახავთ ბოლო აქტივობის დროს და, საჭიროებისას, თანხის დაბრუნების, ჩათვლის, სანაცვლო სესიის ან ფორსმაჟორით გადატანის სტატუსს. საიტი საბანკო ოპერაციებს არ ასრულებს. ვადის გასვლისას უფლებამოსილი პირი განიხილავს ჩანაწერის წაშლას ან დეპერსონალიზაციას და აფიქსირებს შემდგომი შენახვის აუცილებლობის საფუძველს. წაშლა ავტომატური არ არის. ეს ვადები არ ვრცელდება ცალკე სამედიცინო და საბუღალტრო დოკუმენტაციაზე. სარეზერვო ასლებისა და სხვა კატეგორიების ვადები ცალკე განისაზღვრება.", "en": "The retention period is 12 calendar months from the last authenticated activity for a customer account and 12 calendar months from the scheduled end of each session for its booking history. We record last activity and, where relevant, the status of a refund, credit, replacement or emergency transfer. The site does not process bank transactions. At expiry an authorized reviewer checks records for deletion or de-identification and documents any reason further retention is necessary. Deletion is not automatic. Separate clinical and accounting records are outside these periods. Backup and other retention periods remain under review.", "ru": "Срок хранения учётной записи клиента — 12 календарных месяцев с последней активности после входа, истории каждой записи — 12 календарных месяцев с запланированного окончания сеанса. Фиксируются время последней активности и при необходимости статус возврата, зачёта оплаты, замены или переноса из-за форс-мажора. Сайт не проводит банковских операций. По истечении срока уполномоченное лицо проверяет записи для удаления или обезличивания и документирует основания дальнейшего хранения. Автоматического удаления нет. Эти сроки не распространяются на отдельную медицинскую и бухгалтерскую документацию. Сроки хранения резервных копий и иных категорий уточняются."};
const termsSectionsV5={},privacySectionsV4={};
for(const language of ['ka','en','ru']){
 const terms=termsSectionsV4[language].map(pair=>[...pair]);
 const arrangements=terms[2][1];
 terms[2][1]=arrangements.slice(0,arrangements.lastIndexOf('. ')+1);
 terms.push([{ka:'გადახდა და გაუქმება',en:'Payment and cancellation',ru:'Оплата и отмена'}[language],practicePayments[language]]);
 terms.push([{ka:'ფორსმაჟორი',en:'Force majeure',ru:'Форс-мажор'}[language],practiceExceptions[language]]);
 termsSectionsV5[language]=terms;
 const privacy=privacySectionsV3[language].map(pair=>[...pair]);
 privacy[6][1]=privacy[6][1].split('. ')[0]+'. '+practiceRetention[language];
 privacySectionsV4[language]=privacy;
}
export const LEGAL_DOCUMENT_VERSIONS=Object.freeze({
 privacy:'privacy-draft-v4',
 terms:'booking-terms-draft-v5'
});
export const LEGAL_DOCUMENT_ARCHIVE=Object.freeze({
 privacy:Object.freeze({
  [publicVersions.privacy]:sitePrivacy,
  'privacy-draft-v1':Object.freeze({
   ka:copy.ka.privacySections,
   en:copy.en.privacySections,
   ru:copy.ru.privacySections
  }),
  'privacy-draft-v2':Object.freeze({
   ka:updatedPrivacySections.ka,
   en:updatedPrivacySections.en,
   ru:updatedPrivacySections.ru
  }),
  'privacy-draft-v3':Object.freeze({
   ka:privacySectionsV3.ka,
   en:privacySectionsV3.en,
   ru:privacySectionsV3.ru
  }),
  'privacy-draft-v4':Object.freeze({
   ka:privacySectionsV4.ka,
   en:privacySectionsV4.en,
   ru:privacySectionsV4.ru
  })
 }),
 terms:Object.freeze({
  [publicVersions.terms]:siteTerms,
  'booking-terms-draft-v1':Object.freeze({
   ka:copy.ka.termsSections,
   en:copy.en.termsSections,
   ru:copy.ru.termsSections
  }),
  'booking-terms-draft-v2':Object.freeze({
   ka:updatedTermsSections.ka,
   en:updatedTermsSections.en,
   ru:updatedTermsSections.ru
  }),
  'booking-terms-draft-v3':Object.freeze({
   ka:termsSectionsV3.ka,
   en:termsSectionsV3.en,
   ru:termsSectionsV3.ru
  }),
  'booking-terms-draft-v4':Object.freeze({
   ka:termsSectionsV4.ka,
   en:termsSectionsV4.en,
   ru:termsSectionsV4.ru
  }),
  'booking-terms-draft-v5':Object.freeze({
   ka:termsSectionsV5.ka,
   en:termsSectionsV5.en,
   ru:termsSectionsV5.ru
  })
 })
});
function freezeArchive(value){
 if(value&&typeof value==='object'){
  Object.values(value).forEach(freezeArchive);
  Object.freeze(value);
 }
 return value;
}
freezeArchive(LEGAL_DOCUMENT_ARCHIVE);
export const LEGAL_DOCUMENT_ARCHIVE_HASHES=Object.freeze({
 privacy:Object.freeze({
  [publicVersions.privacy]:Object.freeze({
     "ka": "030ca4a151401c2575d47d2348c56e68d0775ca34b8bfc8de8af99fc2b84391d",
     "en": "d054ba0cbda7181154f0bb9560b4ad6b9efbe6d86662921a1d3e873e0fee3d8c",
     "ru": "8a70aab34b6693db3bf24ace42410f49a1d436c35837fd877ff8c151fd57f753"
   }),
  'privacy-draft-v1':Object.freeze({
   ka:'0e52b5dc8843566d5c47f1499d012a3868d6b1a23b34223401dd7138703ea771',
   en:'cedbad53a5bc066455459e995569496d711b9f40f29c349561e97c0fe621a663',
   ru:'671a8a6f6dffc0513e4c6a091010e9694c7b8a8ced5efa9ff16546a2a2ff5f2f'
  }),
  'privacy-draft-v2':Object.freeze({
   ka:'3a0a26e4fc8bfee91f6f0196c6ea8b7b413a1beb2683207e984addd5d56bd8dc',
   en:'ad66c82acd17cd05ddb799e5057d44aa40ac2d038947e8cff16815fc98a83684',
   ru:'ec984dc6292cd35f10e52b8dd735db886967795355564d25624ea23bade2a9d2'
  }),
  'privacy-draft-v3':Object.freeze({
   ka:'f14362a2fc55609894f73860549bf92d90ec1faf32024afe2f0cb4f0e48628e2',
   en:'4e63c42a948c1cc1efbcd474e1d2990e3cf1fd2d246385e602b435f6cc24dd48',
   ru:'4c729d568b144d40ae946f9e01b0bd82d554f7d4801b377d7df74d60f7256e6e'
  }),
  'privacy-draft-v4':Object.freeze({
   ka:"389917a11b521dd8d194faa7bd9fc889632bc16c44f7a3763de22dafb64680c3",
   en:"627727024f32880362070141d8f85c460c425e6c07cfc660e1124bdefaf302e9",
   ru:"faba2fe9878bd42a4b5a6e500a568b11aaf3cb93b0adde9f057d1ec9bb9cc344"
  })
 }),
 terms:Object.freeze({
  [publicVersions.terms]:Object.freeze({
     "ka": "1b8ecbf1c8f10619d3e1af6b0c63236f20a972d6f3531f699e2036dd2d184087",
     "en": "60841ed2af9eaf0ea36bc8589f3b29e77ffc6a68a0c04f0071a25c072f0a033e",
     "ru": "027a1a75c6b381c0d2f45bc442a1152b6bd5f3e1cbb7abba64e8eec46084f292"
   }),
  'booking-terms-draft-v1':Object.freeze({
   ka:'2eae87ed4136fb036c8ca77a6972e1da56fac5add4f37ddae668a85a475c5a23',
   en:'1609b1cc6b37fcddac310474903effc8c8e8a6bcc58895b4d14ea33aca09121d',
   ru:'064115138e46cf3df09590ca54bc6a207334fbdfcd4e6c5d76b92d24e4255854'
  }),
  'booking-terms-draft-v2':Object.freeze({
   ka:'6bb0b91eda9494974d3cd1081523ca47014ff26a17f1811b936e176e343bbe0d',
   en:'8b2c906fd9f79e6037387bfe108763239247757284f8d1a8f7b3869a85eafc42',
   ru:'eb5d03a732c41a1ad2f8d28941973ef490758ff273fef8cdf6ff837558556e18'
  }),
  'booking-terms-draft-v3':Object.freeze({
   ka:'6f551fbe7fe404abef8162cee1e366a608c28b9ccafdac0a5a213a08fbac637c',
   en:'3f1e8be0f9a664ac443b78e79b23cba44890e10c45ca39993ae054855107d46f',
   ru:'466282b23caa98783a6182b682f283c3c879250c0745ab8304568b885e0b1f06'
  }),
  'booking-terms-draft-v4':Object.freeze({
   ka:'6487f95eb9defb56d61eadf246a668eac06af4a94445ad371418583444a27317',
   en:'a35408026bc92b176d004dab98d6318f94975d8883b0c1013a552fa89638b981',
   ru:'5a5ec0ff7746a455464c3b53bf0f887889cdb7c5004b45330b4080c32dd7c90a'
  }),
  'booking-terms-draft-v5':Object.freeze({
   ka:"db0b182b93991f7b438190f20b651f6e9a2e46a8f0cd220927ed9cc7b5eadcb3",
   en:"d5212f072aab3baa3be41452c426317f29e97e7e18624c4ba494cc64934e3b8e",
   ru:"392f307c25ebe8948567d54c79c1166832ff76e42e977fcbdbd55e736d86710a"
  })
 })
});
const versionLabels={ka:'ვერსია',en:'Version',ru:'Версия'};
export function legalDocumentSnapshot(page,language,version=LEGAL_DOCUMENT_VERSIONS[page]){
 if(!Object.hasOwn(LEGAL_DOCUMENT_ARCHIVE,page)||!['ka','en','ru'].includes(language))return null;
 const versions=LEGAL_DOCUMENT_ARCHIVE[page],hashVersions=LEGAL_DOCUMENT_ARCHIVE_HASHES[page];
 if(!Object.hasOwn(versions,version)||!Object.hasOwn(hashVersions,version))return null;
 const sectionsByLanguage=versions[version];
 if(!Object.hasOwn(sectionsByLanguage,language)||!Object.hasOwn(hashVersions[version],language))return null;
 const content=JSON.stringify({document:page,version,language,sections:sectionsByLanguage[language]});
 return Object.freeze({document:page,version,language,content,sha256:hashVersions[version][language]});
}
export function legalDocumentContent(page,language,version=LEGAL_DOCUMENT_VERSIONS[page]){
 const snapshot=legalDocumentSnapshot(page,language,version);
 if(!snapshot)throw new TypeError('Unknown legal document');
 return snapshot.content;
}
const pageCache=new Map();
export function prelaunchPage(url,page,local,defaults=LEGAL_DOCUMENT_VERSIONS){
 const lang=['ka','en','ru'].includes(url.searchParams.get('lang'))?url.searchParams.get('lang'):'ka';
 const version=page==='home'?'':url.searchParams.get('version')||defaults[page]||'';
 const snapshot=page==='home'?null:legalDocumentSnapshot(page,lang,version);
 // Keep these documents independent of scripts, cookies, fonts and other assets.
 const requestedTheme=url.searchParams.get('theme');
 const theme=['light','dark'].includes(requestedTheme)?requestedTheme:'';
 const key=JSON.stringify([page,lang,!!local,version,theme]);
 if(pageCache.has(key))return pageCache.get(key);
 const t=copy[lang],home=local?'/prelaunch':'/',path=page==='home'?home:'/'+page;
 const themed=href=>theme?href+(href.includes('?')?'&amp;':'?')+'theme='+theme:href;
 const link=p=>themed(p+(lang==='ka'?'':'?lang='+lang));
 const title=page==='home'?t.home:t[page];
 const sections=snapshot?JSON.parse(snapshot.content).sections:[];
 const body=page==='home'?`<p class="eyebrow">${esc(t.soon)}</p><h1>${esc(title)}</h1><p>${esc(t.intro)}</p><section><h2>${esc(t.features)}</h2><ul>${t.items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p>${esc(t.google)}</p></section>`:`<h1>${esc(title)}</h1><p class="eyebrow">${esc(versionLabels[lang])}: ${esc(version)}</p>${sections.map(([h,p])=>`<section><h2>${esc(h)}</h2><p>${esc(p)}</p></section>`).join('')}`;
 const languageLink=l=>{
  const localized=page==='home'?null:legalDocumentSnapshot(page,l,version);
  return `${path}?lang=${l}${localized?`&amp;version=${encodeURIComponent(version)}&amp;sha256=${localized.sha256}`:''}`;
 };
 const changeTheme=(mode,label)=>`<a class="scheme ${theme?'':'auto-'+mode}" href="${languageLink(lang)}&amp;theme=${mode}">${label}</a>`;
 const [lightLabel,darkLabel]=themeNames[lang];
 const switcher=(theme==='light'?'':changeTheme('light',lightLabel))+(theme==='dark'?'':changeTheme('dark',darkLabel));
 const documentVersion=snapshot?`<meta name="legal-document-version" content="${esc(version)}"><meta name="legal-document-sha256" content="${snapshot.sha256}">`:'';
 const html=`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(page==='home'?t.intro:title+' — Gestaltholic')}">${documentVersion}<title>${esc(title)} — Gestaltholic</title><style>${css}${theme?`:root{color-scheme:${theme}}`:""}</style></head><body><header><a class="brand" href="${link(home)}">Gestaltholic</a><nav class="langs" aria-label="Language">${[['ka','ქართული'],['en','English'],['ru','Русский']].map(([l,n])=>`<a lang="${l}" href="${themed(languageLink(l))}"${l===lang?' aria-current="page"':''}>${n}</a>`).join('')}</nav>${switcher}</header><main>${local?`<p class="notice">${esc(t.draft)}</p>`:''}${body}<p>${esc(t.contact)} <a href="mailto:gestaltholic@gmail.com">gestaltholic@gmail.com</a></p></main><footer><nav><a href="${link(home)}">${esc(t.back)}</a><a href="${link('/privacy')}">${esc(t.privacy)}</a><a href="${link('/terms')}">${esc(t.terms)}</a></nav></footer></body></html>`;
 if(['home','privacy','terms'].includes(page))pageCache.set(key,html);
 return html;
}

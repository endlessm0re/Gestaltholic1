// Local editorial comparison only. No Worker imports this script.
import {legalDocumentSnapshot} from '../src/prelaunch.js';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
export const labels={
 ka:['სამუშაო ვერსია','მოქმედი სერვისები','საიტზე Google-ის ანგარიშით შესვლა შესაძლებელია. ონლაინ დაჯავშნა, ელფოსტით შესვლა და ავტომატური შეტყობინებები ამჟამად გამორთულია. საიტი თანხას ავტომატურად არ ჩამოგაჭრით. სესიები განკუთვნილია მხოლოდ 18 წლის და უფროსი ასაკის პირებისთვის.','დაჯავშნის პირობები','კონფიდენციალურობა','თავდაპირველი ტექსტი','ანგარიში და დაჯავშნა','შესვლისას ვიყენებთ Google-ის ანგარიშის იდენტიფიკატორს და დადასტურებულ ელფოსტას. სესიის ქუქი გინარჩუნებთ ავტორიზაციას. დაჯავშნისას მონაცემების გამოყენება აღწერილია ქვემოთ.'],
 en:['Draft for review','Available services','You can sign in with Google. Online booking, email sign-in and automatic notifications are currently disabled. The website does not collect payments automatically. Sessions are for adults aged 18 or older.','Booking terms','Privacy','Original wording','Accounts and bookings','At sign-in we use your Google account identifier and verified email address. A session cookie keeps you signed in. The sections below explain how booking data would be used.'],
 ru:['Проект для проверки','Доступные услуги','Вход через Google доступен. Онлайн-запись, вход по электронной почте и автоматические уведомления сейчас отключены. Сайт не списывает деньги автоматически. Сеансы предназначены только для лиц от 18 лет.','Условия записи','Конфиденциальность','Исходный текст','Аккаунт и запись','При входе мы используем идентификатор аккаунта Google и подтверждённый адрес электронной почты. Сеансовый файл cookie сохраняет сеанс входа. Ниже описано, как будут использоваться данные записи.']
};
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function preview(l){
 const w=labels[l];
 function documentText(kind){
  const doc=legalDocumentSnapshot(kind,l);
  const original=JSON.parse(doc.content).sections;
  const next=original.slice();
  next[1]=kind==='terms'?[w[1],w[2]]:[w[6],w[7]];
  return '<h2>'+w[kind==='terms'?3:4]+'</h2><small>'+esc(doc.version)+'</small>'+next.map(([title,text],i)=>
   '<section><h3>'+esc(title)+'</h3><p>'+esc(text)+'</p>'+(i===1?'<details><summary>'+w[5]+'</summary>'+esc(original[i].join(' — '))+'</details>':'')+'</section>').join('');
 }
 return `<!doctype html><html lang="${l}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gestaltholic · ${w[0]}</title>
 <style>body{max-width:48rem;margin:3rem auto;padding:0 1rem;font:17px/1.65 system-ui;background:#f6f3eb;color:#21372e}a,summary{color:inherit;cursor:pointer}section{border-bottom:1px solid #899b92;padding-bottom:1rem}details{padding:1rem;background:#dfebe0}h2{margin:3rem 0 0}@media(prefers-color-scheme:dark){body{background:#1c2622;color:#eeeae2}details{background:#34493e}}</style>
 <nav><a href="/ka">ქართული</a> · <a href="/en">English</a> · <a href="/ru">Русский</a></nav>
 <h1>Gestaltholic · ${w[0]}</h1>${documentText('terms')}${documentText('privacy')}</html>`;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const host='127.0.0.1:8796';
 createServer((req,res)=>{
  if(req.headers.host!==host||req.method!=='GET'||!/^\/(ka|en|ru)$/.test(req.url))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"}).end(preview(req.url.slice(1)));
 }).listen(8796,'127.0.0.1',()=>console.log('Local draft review http://'+host+'/ka'));
}

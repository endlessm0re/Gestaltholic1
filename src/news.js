const langs=['ka','en','ru'];
const words={
 ka:['სიახლეები','ანონსი','სტატია','სიახლეები ჯერ არ არის','სათაური','ტექსტი','ფოტოს აღწერა','თარიღი','კატეგორია','ფოტო (არასავალდებულო)','გამოქვეყნება','წაშლა','დარწმუნებული ხართ?','შეამოწმეთ ველები და ფოტო ან სცადეთ ხელახლა','გამოქვეყნებული სიახლეები'],
 en:['News','Announcement','Article','No updates yet','Title','Text','Image description','Date','Category','Photo (optional)','Publish','Delete','Are you sure?','Check the fields and image or retry','Published updates'],
 ru:['Новости','Анонс','Статья','Пока нет новостей','Заголовок','Текст','Описание фото','Дата','Категория','Фото (необязательно)','Опубликовать','Удалить','Вы уверены?','Проверьте поля и фото или повторите попытку','Опубликованные новости']
};
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const ids=/^[a-f0-9]{32}$/;
const key=id=>'practice-news/'+id+'.jpg';
export const newsLink=l=>`<a href="/admin/news?lang=${l}">${words[l][0]}</a>`;
async function items(e,l,admin){
 const w=words[l];
 const {results}=await e.DB.prepare('SELECT * FROM practice_news ORDER BY day DESC,rowid DESC LIMIT 30').bind().all();
 return results.map(row=>{
  const [title,text,alt]=JSON.parse(row.translations)[l].map(escape);
  const date=new Intl.DateTimeFormat(l,{dateStyle:'long',timeZone:'UTC'}).format(new Date(row.day));
  return `<article class="news-card"><div class="news-card-meta"><span class="news-badge">${w[row.category]}</span> <time datetime="${row.day}">${date}</time></div>
  <h3 class="news-title">${title}</h3>
  ${row.photo?'<img loading="lazy" src="/news-image/'+row.id+'" alt="'+alt+'">':''}
  <p class="news-desc">${text}</p>${admin?'<button class="warn" data-remove="'+row.id+'">'+w[11]+'</button>':''}</article>`;
 }).join('')||'<p>'+w[3]+'</p>';
}
export async function publicNews(body,e,l){
 const link=`<a class="nav-link" href="/?lang=${l}#newsSection">${words[l][0]}</a>`;
 body=body.replace('<a class="nav-link" href="#contact">',link+'$&');
 if(!body.includes('class="container practice-end"'))return body;
 const section=`<section class="section container" id="newsSection"><h2 class="section-title">${words[l][0]}</h2><div class="news-grid">${await items(e,l,false)}</div></section>`;
 return body.replace('<div class="container practice-end">',m=>section+m);
}
export async function image(r,e,id){
 if(r.method!=='GET'||!ids.test(id)||!await e.DB.prepare('SELECT 1 FROM practice_news WHERE id=? AND photo=1').bind(id).first())return new Response(null,{status:404});
 const file=await e.MEDIA.get(key(id));
 return file?new Response(file.body,{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; sandbox"}}):new Response(null,{status:404});
}
export async function editor(shell,e,l,back){
 const w=words[l];
 const day=new Date(Date.now()+14400000).toISOString().slice(0,10);
 const head=shell.split('<main>')[0].replaceAll('/admin/appointments?lang=','/admin/news?lang=').replace('/admin/records.js','/admin/news.js').replace(/<title>.*?<\/title>/,'<title>'+w[0]+' · Gestaltholic</title>');
 return head+`<main>${back}<h1>${w[0]}</h1>
 <form class="panel" id="newsForm" data-confirm="${w[12]}" data-error="${w[13]}">
 <div class="news-fields"><label>${w[7]}<input type="date" required name="day" value="${day}"></label>
 <label>${w[8]}<select name="category">${w.slice(0,3).map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('')}</select></label></div>
 <label>${w[9]} · JPEG / PNG / WebP ≤ 5 MB<input type="file" accept="image/jpeg,image/png,image/webp" name="photo"></label>
 <div class="news-fields">${langs.map((code,i)=>`<fieldset><legend>${['ქართული','English','Русский'][i]}</legend>
 <label>${w[4]}<input lang="${code}" required maxlength="120" name="${code}Title"></label>
 <label>${w[5]}<textarea lang="${code}" required maxlength="1500" rows="6" name="${code}Text"></textarea></label>
 <label hidden>${w[6]}<input lang="${code}" maxlength="180" name="${code}Alt"></label></fieldset>`).join('')}</div>
 <button>${w[10]}</button></form><p id="newsStatus" role="alert"></p>
 <h2>${w[14]} · 30 max</h2><section id="published">${await items(e,l,true)}</section></main></body></html>`;
}
// Accept the baseline JPEG format emitted by the editor. Reject metadata
// segments other than JFIF, oversized frames and missing scan data.
function baseline(data){
 if(data[0]!==255||data[1]!==216||data.at(-2)!==255||data.at(-1)!==217)return false;
 let frame=false;
 for(let i=2;i+4<data.length;){
  if(data[i++]!==255)return false;
  const marker=data[i++],n=data[i]*256+data[i+1];
  if(n<2||i+n>=data.length-2)return false;
  if(marker===192){
   const h=data[i+3]*256+data[i+4],w=data[i+5]*256+data[i+6];
   if(n<11||!h||!w||Math.max(h,w)>1280)return false;
   frame=true;
  }else if(marker===218)return frame&&n>=8;
  else if(![224,219,196,221].includes(marker))return false;
  i+=n;
 }
 return false;
}
export async function mutate(r,e,action,reply){
 if(r.headers.get('origin')!==new URL(r.url).origin||r.headers.get('content-type')!=='application/json'||r.headers.get('x-news')!=='1')return reply(403);
 if(!r.body)return reply(400);
 const reader=r.body.getReader(),buffer=new Uint8Array(1500000);
 let size=0;
 while(true){
  const {done,value}=await reader.read();
  if(done)break;
  if(size+value.length>buffer.length){await reader.cancel();return reply(413);}
  buffer.set(value,size);
  size+=value.length;
 }
 const bytes=buffer.subarray(0,size);
 let d;
 try{d=JSON.parse(new TextDecoder().decode(bytes));}catch{return reply(400);}
 if(action==='remove'){
  if(typeof d?.id!=='string'||!ids.test(d.id))return reply(400);
  const row=await e.DB.prepare('DELETE FROM practice_news WHERE id=? RETURNING photo').bind(d.id).first();
  if(!row)return reply(404);
  if(row.photo)await e.MEDIA.delete(key(d.id));
  return reply(204);
 }
 if(typeof d?.day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(d.day)||!Number.isFinite(Date.parse(d.day))||new Date(d.day).toISOString().slice(0,10)!==d.day||!['0','1','2'].includes(d.category))return reply(400);
 const translations={};
 for(const l of langs){
  const fields=[d[l+'Title'],d[l+'Text'],d.photo?d[l+'Alt']:''];
  if(fields.some((s,i)=>typeof s!=='string'||(i<2||d.photo)&&!s.trim()||s.length>[120,1500,180][i]))return reply(400);
  translations[l]=fields.map(s=>s.trim());
 }
 const id=crypto.randomUUID().replaceAll('-','');
 if(d.photo){
  let data;
  try{data=Uint8Array.from(atob(d.photo),c=>c.charCodeAt(0));}catch{return reply(400);}
  if(data.length>1000000||!baseline(data))return reply(400);
  await e.MEDIA.put(key(id),data,{httpMetadata:{contentType:'image/jpeg'}});
 }
 const result=await e.DB.prepare('INSERT INTO practice_news SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM practice_news)<30 RETURNING id').bind(id,d.day,d.category,JSON.stringify(translations),Number(!!d.photo)).first();
 if(!result){
  if(d.photo)await e.MEDIA.delete(key(id));
  return reply(409);
 }
 return reply(201);
}

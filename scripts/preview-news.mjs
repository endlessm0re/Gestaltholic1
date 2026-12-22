import {createServer} from 'node:http';
import {newsFixture,example,headers} from './news-fixture.mjs';
import {isPublicPagePath,isPublicAssetPath} from '../src/public-site.js';
const {send}=await newsFixture();
if((await send('/admin/news/publish',example,{headers})).status!==201)throw Error('Fixture failed');
const host='127.0.0.1:8795',origin='http://'+host;
createServer(async(req,res)=>{
 const deny=n=>res.writeHead(n).end();
 try{
  const u=new URL(req.url,origin),p=u.pathname;
  if(req.headers.host!==host||u.origin!==origin)return deny(403);
  let data;
  if(req.method==='POST'){
   if(req.headers.origin!==origin||req.headers['x-news']!=='1'||req.headers['content-type']!=='application/json'||!['/admin/news/publish','/admin/news/remove'].includes(p))return deny(403);
   let raw='';
   req.setEncoding('utf8');
   for await(const part of req){raw+=part;if(raw.length>1500000)return deny(413);}
   data=JSON.parse(raw);
  }else if(req.method!=='GET'||!(isPublicPagePath(p)||isPublicAssetPath(p)||p.startsWith('/news-image/')||['/admin/news','/admin/news.js','/admin/calendar.css','/admin/records.css'].includes(p)))return deny(404);
  const r=await send(p+u.search,data,{headers});
  const h=Object.fromEntries(r.headers);
  delete h['content-length'];
  let buf=Buffer.from(await r.arrayBuffer());
  if(p==='/admin/news')buf=Buffer.from(buf.toString().replace('<main>','<main><p>Local preview · Temporary data · Simulated administrator</p>'));
  res.writeHead(r.status,{...h,'cache-control':'no-store'}).end(buf);
 }catch{deny(400);}
}).listen(8795,'127.0.0.1',()=>console.log(origin+'/admin/news?lang=ka'));

// Loopback-only demo. No Wrangler, .dev.vars, real Google login or remote database.
import {createServer} from 'node:http';
import {scheduleFixture} from './schedule-fixture.mjs';
import {isPublicAssetPath} from '../src/public-site.js';
const {send}=await scheduleFixture();
const origin='http://127.0.0.1:8790';
const start=Math.ceil(Date.now()/900000)*900+86400;
const day=new Date((start+14400)*1000).toISOString().slice(0,10);
for(const [i,modality] of ['individual','couples','group'].entries()){
  const r=await send('/admin/api/create-slot',{starts_at:Date.parse(day+'T10:00+04:00')/1000+i*5400,
    modality,format:i===1?'offline':'online',session_language:i===1?'ru':'ka'});
  if(r.status!==201)throw Error('Preview seed failed');
}
createServer(async(req,res)=>{
  const deny=status=>res.writeHead(status).end();
  if(req.headers.host!=='127.0.0.1:8790'||!/^\/(?!\/)/.test(req.url))return deny(403);
  try{
    const url=new URL(origin+req.url);
    if(url.origin!==origin)return deny(403);
    const path=url.pathname;
    if(['/', '/account/'].includes(path))return res.writeHead(303,{Location:'/admin/?day='+day}).end();
    if(!path.startsWith('/admin/')&&!isPublicAssetPath(path))return deny(404);
    let data;
    if(req.method==='POST'){
      if(req.headers.origin!==origin||req.headers['content-type']!=='application/json'||!path.startsWith('/admin/api/'))return deny(403);
      let raw='';
      for await(const chunk of req){raw+=chunk;if(raw.length>2048)return deny(413);}
      data=JSON.parse(raw);
    }else if(req.method!=='GET')return deny(405);
    const r=await send(path+url.search,data);
    const headers=Object.fromEntries(r.headers);
    delete headers['content-length'];
    let bytes=Buffer.from(await r.arrayBuffer());
    if(path==='/admin/')bytes=Buffer.from(bytes.toString().replace('<main>','<main><p>Local preview · Temporary data · Simulated administrator</p>'));
    res.writeHead(r.status,{...headers,'cache-control':'no-store'}).end(bytes);
  }catch{deny(400);}
}).listen(8790,'127.0.0.1',()=>console.log('Local, temporary schedule only. '+origin+'/admin/?lang=en&day='+day));

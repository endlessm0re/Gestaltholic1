// Loopback-only demo. No Wrangler, .dev.vars, real Google login or remote database.
import {createServer} from 'node:http';
import {recordsFixture} from './records-fixture.mjs';
import {isPublicAssetPath} from '../src/public-site.js';
import {pageHeaders} from './appointment-fixture.mjs';
const {send,alice,slots,sql}=await recordsFixture();
const sample=sql.prepare("SELECT id FROM appointments WHERE user_id='alice' AND slot_id=?").get(slots[3].id);
if(!(await alice('/api/booking/cancel',{appointment_id:sample.id},{headers:pageHeaders('alice')})).ok)throw Error('Cannot prepare cancellation');
const origin='http://127.0.0.1:8792';
createServer(async(req,res)=>{
  const deny=status=>res.writeHead(status).end();
  if(req.headers.host!=='127.0.0.1:8792'||!/^\/(?!\/)/.test(req.url))return deny(403);
  try{
    const url=new URL(origin+req.url);
    if(url.origin!==origin)return deny(403);
    const path=url.pathname;
    if(['/', '/account/'].includes(path))return res.writeHead(303,{Location:'/admin/appointments?lang=en'}).end();
    if(!['/terms','/privacy'].includes(path)&&!path.startsWith('/admin/')&&!isPublicAssetPath(path))return deny(404);
    let data;
    if(req.method==='POST'){
      if(req.headers.origin!==origin||req.headers['content-type']!=='application/json'||!path.startsWith('/admin/api/'))return deny(403);
      let raw='';
      for await(const chunk of req){raw+=chunk;if(raw.length>2048)return deny(413);}
      data=JSON.parse(raw);
    }else if(req.method!=='GET')return deny(405);
    const r=await send(path+url.search,data,{headers:{'X-Current-Slot':req.headers['x-current-slot']||''}});
    const headers=Object.fromEntries(r.headers);
    delete headers['content-length'];
    let bytes=Buffer.from(await r.arrayBuffer());
    if(['/admin/','/admin/appointments','/admin/privacy'].includes(path))bytes=Buffer.from(bytes.toString().replace('<main>','<main><p>Local preview · Temporary data · Simulated administrator</p>'));
    res.writeHead(r.status,{...headers,'cache-control':'no-store'}).end(bytes);
  }catch{deny(400);}
}).listen(8792,'127.0.0.1',()=>console.log('Local, temporary schedule only. '+origin+'/admin/appointments?lang=en'));

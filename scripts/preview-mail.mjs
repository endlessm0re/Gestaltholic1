import {createServer} from 'node:http';
import {mailFixture} from './mail-fixture.mjs';
const {alice,tick,messages}=await mailFixture();
const origin='http://127.0.0.1:8793';
createServer(async(req,res)=>{
  const stop=status=>res.writeHead(status).end();
  if(req.headers.host!=='127.0.0.1:8793'||!/^\/(?!\/)/.test(req.url))return stop(403);
  try{
    const url=new URL(origin+req.url),p=url.pathname;
    if(url.origin!==origin||p.startsWith('/admin')||p.startsWith('/api/auth/'))return stop(404);
    if(p==='/account/')return res.writeHead(303,{Location:'/booking'+url.search}).end();
    let data;
    if(req.method==='POST'){
      if(req.headers.origin!==origin||req.headers['content-type']!=='application/json'||!p.startsWith('/api/booking/'))return stop(403);
      let raw='';
      for await(const chunk of req){raw+=chunk;if(raw.length>2048)return stop(413);}
      data=JSON.parse(raw);
    }else if(req.method!=='GET')return stop(405);
    const r=await alice(p+url.search,data,{headers:{'X-Booking-Account':req.headers['x-booking-account']||'',
      'X-Booking-Documents':req.headers['x-booking-documents']||''}});
    if(data&&r.ok){await tick();console.log("Simulated emails accepted in memory",messages.length);}
    const headers=Object.fromEntries(r.headers);
    delete headers['content-length'];
    let bytes=Buffer.from(await r.arrayBuffer());
    if(headers['content-type']?.includes('text/html'))bytes=Buffer.from(bytes.toString().replace('<main>','<main><p>Local preview · Fictional account · Draft documents · No real email or appointments</p>'));
    res.writeHead(r.status,{...headers,'cache-control':'no-store'}).end(bytes);
  }catch{stop(400);}
}).listen(8793,'127.0.0.1',()=>console.log('Temporary fictional preview '+origin+'/booking?lang=en'));

import {createServer} from 'node:http';
import {appointmentFixture} from './appointment-fixture.mjs';
import {isPublicPagePath,isPublicAssetPath} from '../src/public-site.js';
const {send}=await appointmentFixture();
const host='127.0.0.1:8794';
createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,'http://'+host);
    if(req.headers.host!==host||req.method!=='GET'||!(isPublicPagePath(u.pathname)||isPublicAssetPath(u.pathname)))return res.writeHead(404).end();
    const r=await send(u.pathname+u.search,undefined,{headers:{Cookie:'','Cf-Access-Jwt-Assertion':''}});
    res.writeHead(r.status,Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
  }catch{res.writeHead(500).end();}
}).listen(8794,'127.0.0.1',()=>console.log('Public pages only http://'+host+'/?lang=en'));

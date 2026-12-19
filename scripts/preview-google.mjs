// Local UI simulation only. No credentials, external requests or persisted accounts.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {extname} from 'node:path';
import {googleRequest} from '../src/google-entry.js';
import {isPublicAssetPath} from '../src/public-site.js';

const types={'.css':'text/css','.js':'text/javascript','.woff':'font/woff','.png':'image/png'};
const fixture={
  ...JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url))).vars,
  PRODUCTION_AUTH_ENABLED:'true',GOOGLE_CLIENT_ID:'local-preview',GOOGLE_CLIENT_SECRET:'local-preview',
  AUTH_RATE_LIMIT_SECRET:'local-preview-only-never-for-live-use',DB:{prepare(){throw Error('No DB');}},
  ASSETS:{fetch(request){
    const path=new URL(request.url).pathname;
    if(!isPublicAssetPath(path)&&!['/account/account.css','/account/google-only.js','/account/google-only.css'].includes(path))
      return new Response(null,{status:404});
    return new Response(readFileSync(new URL('../public'+path,import.meta.url)),{headers:{'Content-Type':types[extname(path)]}});
  }}
};
const host='127.0.0.1',port=8789,origin='http://'+host+':'+port;
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.headers.host!==host+':'+port||!req.url.startsWith('/')||req.url.startsWith('//'))return res.writeHead(403).end();
  try{
    const path=new URL(origin+req.url).pathname;
    const json=data=>res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(data));
    const session=on=>res.setHeader('Set-Cookie','gest_preview9='+Number(on)+'; Path=/api/auth; HttpOnly; SameSite=Strict; Max-Age='+(on?1800:0));
    if(req.method==='POST'&&path==='/api/auth/logout'){
      if(req.headers.origin!==origin)return res.writeHead(403).end();
      session(false);return json({ok:true});
    }
    if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end();
    if(path==='/api/auth/status'){
      const signed=(req.headers.cookie||'').split(/; */).includes('gest_preview9=1');
      return json({environment:'production',google:true,user:signed?{email:'demo@example.test'}:null});
    }
    if(path==='/api/auth/google/start'&&req.method==='GET'){
      session(true);return res.writeHead(303,{Location:'/account/'}).end();
    }
    if(path.startsWith('/api/'))return res.writeHead(404).end();
    const request=new Request('https://gestaltholic.com'+req.url,{method:req.method});
    const response=await googleRequest(request,fixture);
    let data=Buffer.from(await response.arrayBuffer());
    if(response.headers.get('content-type')?.startsWith('text/html'))
      data=Buffer.from(data.toString().replace(/<main([^>]*)>/,'<main$1><p role="note">Local preview · Simulated Google sign-in · No real account</p>'));
    const headers=Object.fromEntries(response.headers);
    delete headers['content-length'];
    res.writeHead(response.status,{...headers,'cache-control':'no-store'}).end(data);
  }catch{res.writeHead(500).end('Local preview could not render this page.');}
}).listen(port,host,()=>console.log('Simulated Google account only. '+origin+'/'));

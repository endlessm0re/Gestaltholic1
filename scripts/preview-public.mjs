// Read-only local rendering fixture. No Wrangler, .dev.vars, database or live requests.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {extname} from 'node:path';
import {handleRequest} from '../src/worker.js';
import {isPublicAssetPath} from '../src/public-site.js';

const types={'.css':'text/css','.js':'text/javascript','.woff':'font/woff','.png':'image/png'};
const fixture={
  ENVIRONMENT:'production', PUBLIC_LEGAL_APPROVED:'true', PRODUCTION_PUBLIC_SITE_ENABLED:'true',
  ASSETS:{fetch(request){
    const path=new URL(request.url).pathname;
    if(!isPublicAssetPath(path))return new Response(null,{status:404});
    return new Response(readFileSync(new URL('../public'+path,import.meta.url)),{
      headers:{'Content-Type':types[extname(path)]}
    });
  }}
};
const host='127.0.0.1',port=8788;
createServer(async(req,res)=>{
  if(req.headers.host!==host+':'+port || !['GET','HEAD'].includes(req.method) || !req.url.startsWith('/')){
    res.writeHead(403).end();
    return;
  }
  try {
    const request=new Request('https://gestaltholic.com'+req.url,{method:req.method});
    const response=await handleRequest(request,fixture);
    const data=Buffer.from(await response.arrayBuffer());
    res.writeHead(response.status,Object.fromEntries(response.headers)).end(data);
  } catch {
    res.writeHead(500).end('Local preview could not render this page.');
  }
}).listen(port,host,()=>console.log('Local public preview only. Booking is off. http://'+host+':'+port+'/'));

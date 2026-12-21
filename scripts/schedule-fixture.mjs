// In-memory only. This module is never imported by a Worker.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {extname} from 'node:path';
import {scheduleRequest} from '../src/schedule-entry.js';
import {isPublicAssetPath} from '../src/public-site.js';

const algorithm={name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'};
const pair=await crypto.subtle.generateKey(algorithm,true,['sign','verify']);
const key={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'fixture'};
const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
export async function scheduleFixture(router=scheduleRequest){
  const sql=new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys=ON');
  const dir=new URL('../migrations/',import.meta.url);
  for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL(f,dir),'utf8'));
  const DB={
    prepare(q){return {bind(...args){
      const statement=sql.prepare(q);
      return {first:()=>statement.get(...args),run:()=>statement.run(...args),all:()=>{
        const results=statement.all(...args);
        return {results,meta:{changes:Number(sql.prepare('SELECT changes() AS n').get().n)}};
      }};
    }};},
    batch(items){
      sql.exec('BEGIN');
      try{const result=items.map(x=>x.all());sql.exec('COMMIT');return result;}
      catch(err){sql.exec('ROLLBACK');throw err;}
    }
  };
  const env={
    ENVIRONMENT:'production',PUBLIC_LEGAL_APPROVED:'true',PRODUCTION_PUBLIC_SITE_ENABLED:'true',
    PRODUCTION_AUTH_ENABLED:'true',PRODUCTION_ADMIN_ENABLED:'true',PRODUCTION_BOOKING_ENABLED:'false',
    PRODUCTION_EMAIL_AUTH_ENABLED:'false',PRODUCTION_EMAIL_ENABLED:'false',PRODUCTION_NOTIFICATIONS_ENABLED:'false',
    ACCESS_ISSUER:'https://preview-only.cloudflareaccess.com',ACCESS_AUDIENCE:'1'.repeat(64),
    ACCESS_ADMIN_EMAILS:'schedule@preview.local',GOOGLE_CLIENT_ID:'preview',GOOGLE_CLIENT_SECRET:'preview',
    AUTH_RATE_LIMIT_SECRET:'preview-only-'.repeat(4),DB,
    ASSETS:{fetch(r){
      const path=new URL(r.url).pathname;
      if(!isPublicAssetPath(path)&&!['/schedule-calendar.css','/schedule-calendar.js'].includes(path))return new Response(null,{status:404});
      const type={'.js':'text/javascript','.css':'text/css','.woff':'font/woff','.png':'image/png'}[extname(path)];
      return new Response(readFileSync(new URL('../public'+path,import.meta.url)),{headers:{'Content-Type':type}});
    }}
  };
  const now=Math.floor(Date.now()/1000);
  const session=crypto.randomUUID().replaceAll('-','').repeat(2);
  const digest=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(session))).toString('hex');
  sql.prepare("INSERT INTO auth_users(id,email,role,created_at) VALUES('operator',?,'admin',?)").run(env.ACCESS_ADMIN_EMAILS,now);
  sql.prepare("INSERT INTO auth_google VALUES('fixture','operator',?)").run(now);
  sql.prepare("INSERT INTO auth_sessions VALUES(?,'operator',?)").run(digest,now+43200);
  const claims={iss:env.ACCESS_ISSUER,aud:[env.ACCESS_AUDIENCE],email:env.ACCESS_ADMIN_EMAILS,sub:'fixture',type:'app',iat:now,nbf:now,exp:now+43200};
  const input=encode({alg:'RS256',kid:key.kid})+'.'+encode(claims);
  const signature=await crypto.subtle.sign(algorithm,pair.privateKey,Buffer.from(input));
  const token=input+'.'+Buffer.from(signature).toString('base64url');
  const keys=async()=>Response.json({keys:[key]});
  async function send(path,data,options={}){
    const base=options.base||'https://gestaltholic.com';
    const headers={'CF-Connecting-IP':'192.0.2.10','Cf-Access-Jwt-Assertion':token,
      Cookie:'__Host-gest_session='+session,Origin:base,'Content-Type':'application/json',...options.headers};
    const request=new Request(base+path,{headers,method:options.method||(data===undefined?'GET':'POST'),
      body:data===undefined?undefined:JSON.stringify(data)});
    return router(request,env,keys,async()=>{throw Error('Offline');});
  }
  return {sql,env,send};
}

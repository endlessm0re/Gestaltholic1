// Cloudflare Access application JWT verification. Never trust identity headers,
// cookies, or a key URL chosen by the requester. No patient data is handled here.
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', {fatal:true});
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const productionOrigins = new Set(['https://gestaltholic.com','https://www.gestaltholic.com']);
const fetchKeys = (url,init) => globalThis.fetch(url,init);
export function isProductionOrigin(origin) { return productionOrigins.has(origin); }
export function isAdminPath(path) {
  return ['/admin','/admin.html','/api/admin','/api/booking/admin'].some(p=>path===p||path.startsWith(p+'/'));
}
function decode(value) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw Error('encoding');
  const bytes=Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
  if(btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')!==value) throw Error('encoding');
  return bytes;
}
function parse(value) {
  const result=JSON.parse(decoder.decode(decode(value)));
  if(!result||typeof result!=='object'||Array.isArray(result)) throw Error('JSON');
  return result;
}
function emailOf(value) {
  return typeof value==='string'&&value.length<=254&&emailPattern.test(value)?value.toLowerCase():null;
}
function settings(env) {
  const issuer=env.ACCESS_ISSUER, audience=env.ACCESS_AUDIENCE;
  if(typeof issuer!=='string'||!/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.cloudflareaccess\.com$/.test(issuer)||typeof audience!=='string'||! /^[a-f0-9]{64}$/.test(audience)||typeof env.ACCESS_ADMIN_EMAILS!=='string') throw Error('configuration');
  const emails=env.ACCESS_ADMIN_EMAILS.split(',').map(v=>emailOf(v.trim()));
  if(!emails.length||emails.some(v=>!v)) throw Error('configuration');
  return {issuer,audience,emails};
}
export async function verifyAccess(request,env,fetcher=fetchKeys,clock=()=>Math.floor(Date.now()/1000)) {
  const {issuer,audience,emails}=settings(env);
  const jwt=request.headers.get('Cf-Access-Jwt-Assertion');
  if(!jwt||jwt.length>16000) throw Error('token');
  const parts=jwt.split('.');if(parts.length!==3) throw Error('token');
  const header=parse(parts[0]),p=parse(parts[1]);
  if(header.alg!=='RS256'||typeof header.kid!=='string'||!header.kid||header.kid.length>256||header.crit!==undefined||header.b64!==undefined) throw Error('algorithm');
  const email=emailOf(p.email);
  const validTime=t=>Number.isSafeInteger(t)&&t>=0;
  function checkTimes(){const now=clock();if(!validTime(p.exp)||p.exp<=now||!validTime(p.iat)||p.iat>now||p.iat>=p.exp||!validTime(p.nbf)||p.nbf>now||p.nbf>=p.exp)throw Error('time');}
  // Reject malformed/irrelevant claims cheaply, but never grant access until signature is verified.
  if(p.iss!==issuer||!Array.isArray(p.aud)||!p.aud.every(a=>typeof a==='string')||!p.aud.includes(audience)||p.type!=='app'||!email||!emails.includes(email)||typeof p.sub!=='string'||!p.sub||p.sub.length>255) throw Error('claims');
  checkTimes();
  const signature=decode(parts[2]);
  // Fetch fresh keys for this low-volume prelaunch check. No stale-key fallback.
  const response=await fetcher(issuer+'/cdn-cgi/access/certs',{redirect:'manual',signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'}});
  if(!response.ok)throw Error('keys');
  const data=await response.json();
  if(!Array.isArray(data.keys))throw Error('keys');
  const matches=data.keys.filter(k=>k&&k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
  if(matches.length!==1)throw Error('key');
  const key=await crypto.subtle.importKey('jwk',matches[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  if(key.algorithm.modulusLength<2048||!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,signature,encoder.encode(parts[0]+'.'+parts[1])))throw Error('signature');
  checkTimes();
  return {email,subject:p.sub};
}
// For future live admin handlers: Access identity must match a current, enabled
// administrator account. An Access assertion alone is not an application session.
export function matchesAdmin(identity,user) {
  const email=emailOf(user?.email);
  return !!(email&&identity?.email===email&&user.role==='admin'&&!user.disabled);
}

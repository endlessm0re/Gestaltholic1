import {createPublicKeyCache} from './public-key-cache.js';
// Cloudflare Access application JWT verification. Never trust identity headers,
// cookies, or a key URL chosen by the requester. No patient data is handled here.
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', {fatal:true});
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const productionOrigins = new Set(['https://gestaltholic.com','https://www.gestaltholic.com']);
const adminAssets = new Set([
  '/booking-server.css',
  '/admin-dashboard.css',
  '/admin-dashboard.js',
  '/booking-optimistic.js',
  '/booking-server.js'
]);
const fetchKeys = (url,init) => globalThis.fetch(url,init);
const accessKeys=createPublicKeyCache({capSeconds:60,fallbackSeconds:60});
export function isProductionOrigin(origin) { return productionOrigins.has(origin); }
export function isAdminPath(path) {
  return ['/admin','/admin.html','/api/admin','/api/booking/admin'].some(p=>path===p||path.startsWith(p+'/'));
}
export function isAdminAssetPath(path) {
  return adminAssets.has(path);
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
export function isProductionEmail(value) {
  const email=emailOf(value);
  if(!email)return false;
  const domain=email.slice(email.lastIndexOf('@')+1);
  return !/(?:^|\.)(?:test|invalid|example|localhost)$/.test(domain)&&
    !['example.com','example.net','example.org'].some(example=>domain===example||domain.endsWith('.'+example));
}
function settings(env) {
  const issuer=env.ACCESS_ISSUER, audience=env.ACCESS_AUDIENCE;
  if(typeof issuer!=='string'||!/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.cloudflareaccess\.com$/.test(issuer)||typeof audience!=='string'||! /^[a-f0-9]{64}$/.test(audience)||typeof env.ACCESS_ADMIN_EMAILS!=='string') throw Error('configuration');
  const emails=env.ACCESS_ADMIN_EMAILS.split(',').map(v=>emailOf(v.trim()));
  if(!emails.length||emails.some(v=>!v||!isProductionEmail(v))) throw Error('configuration');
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
  // Cache public keys only; explicit test fetchers always bypass cache.
  const keys=await accessKeys(issuer+'/cdn-cgi/access/certs',header.kid,fetcher,fetcher===fetchKeys);
  const matches=keys.filter(k=>k&&k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
  if(matches.length!==1)throw Error('key');
  const key=await crypto.subtle.importKey('jwk',matches[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  if(key.algorithm.modulusLength<2048||!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,signature,encoder.encode(parts[0]+'.'+parts[1])))throw Error('signature');
  checkTimes();
  return {email,subject:p.sub};
}
// Access is only one factor; bind it to a current, enabled administrator account.
export function matchesAdmin(identity,user) {
  const email=emailOf(user?.email);
  return !!(email&&isProductionEmail(email)&&identity?.email===email&&user.role==='admin'&&user.disabled===0);
}

import {createPublicKeyCache} from './public-key-cache.js';
export const googleFetch=(input,init)=>globalThis.fetch(input,init);
const googleKeys=createPublicKeyCache({capSeconds:300});
export function base64url(bytes) { return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
function decode(value) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('invalid encoding');
  return Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
}
function decodeJson(value) { return JSON.parse(new TextDecoder().decode(decode(value))); }
// Validate only Google's fixed key endpoint, never a URL supplied by the token.
export async function verifyGoogleToken(jwt, clientId, nonce, fetcher = googleFetch, stamp = Math.floor(Date.now()/1000)) {
  if (typeof jwt !== 'string' || jwt.length > 16000) throw new Error('invalid token');
  const parts = jwt.split('.');
  if (parts.length !== 3) throw new Error('invalid token');
  const head = decodeJson(parts[0]);
  if (head.alg !== 'RS256' || typeof head.kid !== 'string') throw new Error('invalid algorithm');
  const keys=await googleKeys('https://www.googleapis.com/oauth2/v3/certs',head.kid,fetcher,fetcher===googleFetch);
  const jwk = keys.find(k => k.kid === head.kid && k.kty === 'RSA' && (!k.alg || k.alg === 'RS256') && (!k.use || k.use === 'sig'));
  if (!jwk) throw new Error('unknown key');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decode(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1])))) throw new Error('invalid signature');
  const p = decodeJson(parts[1]);
  if (!['https://accounts.google.com','accounts.google.com'].includes(p.iss) || p.aud !== clientId || (p.azp !== undefined && p.azp !== clientId) || !Number.isSafeInteger(p.exp) || p.exp <= stamp || !Number.isSafeInteger(p.iat) || p.iat > stamp + 60 || p.iat < stamp - 3600 || p.nonce !== nonce || typeof p.sub !== 'string' || !p.sub || p.sub.length > 255 || p.email_verified !== true || typeof p.email !== 'string') throw new Error('invalid claims');
  const email = p.email.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('invalid email');
  return { subject: p.sub, email };
}

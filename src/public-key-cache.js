// Isolate-local, bounded cache for public signing keys ONLY. No identities or JWTs.
// No shared in-flight request promises, no stale-on-error fallback.
export function createPublicKeyCache({capSeconds=60,fallbackSeconds=0,clock=Date.now}={}){
 const entries=new Map();
 function lifetime(headers){
  const cc=headers.get('cache-control')||'';
  if(/(?:^|,)\s*(?:no-store|no-cache|private)\b/i.test(cc))return 0;
  const max=cc.match(/(?:^|,)\s*max-age\s*=\s*"?(\d+)"?(?:\s*,|\s*$)/i);
  const age=Number(headers.get('age')||0);
  return Math.max(0,Math.min(capSeconds,max?Number(max[1]):fallbackSeconds)-(Number.isFinite(age)&&age>=0?age:capSeconds))*1000;
 }
 return async function keysFor(url,kid,fetcher,cache=true){
  const get=entries.get(url);
  if(cache&&get&&get.expires>clock()&&get.keys.some(k=>k?.kid===kid))return get.keys;
  // Unknown kid refreshes; expired keys are never accepted if refresh fails.
  const started=clock();
  const response=await fetcher(url,{redirect:'manual',signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'}});
  if(!response.ok)throw Error('keys unavailable');
  const data=await response.json();
  if(!Array.isArray(data.keys)||data.keys.length>32||!data.keys.length||data.keys.some(k=>!k||typeof k!=='object'||Array.isArray(k)||typeof k.kid!=='string')||new Set(data.keys.map(k=>k.kid)).size!==data.keys.length)throw Error('keys invalid');
  if(cache){
   const expires=started+lifetime(response.headers);
   if(expires>clock()){if(entries.size>=8&&!entries.has(url))entries.delete(entries.keys().next().value);entries.set(url,{keys:data.keys,expires});}
   else entries.delete(url);
  }
  return data.keys;
 };
}

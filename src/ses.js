// Local SES smoke test only. No production sending and no real client records.
const enc = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
const sha = async text => hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
async function hmac(key, text) {
  const k = await crypto.subtle.importKey('raw', key, {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(text));
}
export function emailMode(env) {
  const mode = env.AUTH_EMAIL_MODE;
  return mode === undefined || mode === 'local-preview' ? 'local-preview' : mode === 'ses-test' ? 'ses-test' : 'unavailable';
}
export function sesReady(env) {
  return env.ENVIRONMENT === 'local' && emailMode(env) === 'ses-test' &&
    env.SES_REGION === 'eu-north-1' && env.SES_FROM === 'hello@gestaltholic.com' &&
    env.SES_TEST_RECIPIENT === 'gestaltholic@gmail.com' &&
    !!env.AWS_ACCESS_KEY_ID?.trim() && !!env.AWS_SECRET_ACCESS_KEY?.trim();
}
export async function sendTestCode(env, recipient, code, fetcher = (...a) => fetch(...a), date = new Date()) {
  if (!sesReady(env) || recipient !== env.SES_TEST_RECIPIENT || !/^\d{6}$/.test(code)) throw Error('SES test not permitted');
  const region = env.SES_REGION, host = `email.${region}.amazonaws.com`, path = '/v2/email/outbound-emails';
  const body = JSON.stringify({FromEmailAddress:env.SES_FROM,FeedbackForwardingEmailAddress:'gestaltholic@gmail.com',Destination:{ToAddresses:[recipient]},Content:{Simple:{Subject:{Data:'Gestaltholic test sign-in code',Charset:'UTF-8'},Body:{Text:{Data:`Your local test code is ${code}. It expires in 10 minutes. Do not share it. If you did not request it, ignore this email.`,Charset:'UTF-8'}}}}});
  const timestamp = date.toISOString().replace(/[:-]|\.\d{3}/g,''), day = timestamp.slice(0,8);
  const headers = {'content-type':'application/json','x-amz-date':timestamp};
  if (env.AWS_SESSION_TOKEN?.trim()) headers['x-amz-security-token'] = env.AWS_SESSION_TOKEN.trim();
  const canonical = {...headers,host};
  const keys = Object.keys(canonical).sort(), signed = keys.join(';');
  const canonicalRequest = ['POST',path,'',keys.map(k=>`${k}:${canonical[k]}\n`).join(''),signed,await sha(body)].join('\n');
  const scope = `${day}/${region}/ses/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256',timestamp,scope,await sha(canonicalRequest)].join('\n');
  let key = await hmac(enc.encode('AWS4'+env.AWS_SECRET_ACCESS_KEY.trim()),day);
  for (const value of [region,'ses','aws4_request']) key = await hmac(key,value);
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${env.AWS_ACCESS_KEY_ID.trim()}/${scope}, SignedHeaders=${signed}, Signature=${hex(await hmac(key,toSign))}`;
  const response = await fetcher(`https://${host}${path}`,{method:'POST',headers,body,redirect:'manual',signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw Error('SES request failed');
  const result = await response.json();
  if (typeof result.MessageId !== 'string' || !result.MessageId) throw Error('SES response invalid');
}



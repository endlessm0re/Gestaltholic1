import { emailMode, productionEmailReady, resendReady, sendProductionCode, sendTestCode } from './resend.js';
import { base64url, verifyGoogleToken, googleFetch } from './google.js';
import { isProductionEmail, isProductionOrigin, matchesAdmin } from './access.js';

const enc = new TextEncoder();
const now = () => Math.floor(Date.now() / 1000);
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), x => x.toString(16).padStart(2, '0')).join('');
const hash = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(value))), b => b.toString(16).padStart(2, '0')).join('');
const localOrigins = new Set(['http://127.0.0.1:8787', 'http://localhost:8787']);
const productionCallbacks = new Map([
  ['https://gestaltholic.com', 'https://gestaltholic.com/api/auth/google/callback'],
  ['https://www.gestaltholic.com', 'https://www.gestaltholic.com/api/auth/google/callback']
]);
const cookiePrefix = env => env.ENVIRONMENT === 'production' ? '__Host-gest_' : 'gest_local_';
const cookie = (env, name, value, age) => {
  const secure = env.ENVIRONMENT === 'production' ? ' Secure;' : '';
  return `${cookiePrefix(env)}${name}=${value}; Path=/; HttpOnly; SameSite=Lax;${secure} Max-Age=${age}`;
};
const read = (request, env, name) => {
  const prefix = `${cookiePrefix(env)}${name}=`;
  const value = (request.headers.get('Cookie') || '').split(';').map(x => x.trim()).find(x => x.startsWith(prefix))?.slice(prefix.length);
  return /^[a-f0-9]{64}$/.test(value || '') ? value : null;
};
const query = (env, sql, ...args) => env.DB.prepare(sql).bind(...args);
const enabled = env => typeof env.GOOGLE_CLIENT_ID === 'string' && !!env.GOOGLE_CLIENT_ID.trim() &&
  typeof env.GOOGLE_CLIENT_SECRET === 'string' && !!env.GOOGLE_CLIENT_SECRET.trim();

export function productionAuthGateOpen(env) {
  return env.ENVIRONMENT === 'production' &&
    env.PUBLIC_LEGAL_APPROVED === 'true' &&
    env.PRODUCTION_AUTH_ENABLED === 'true';
}

export function productionAdminGateOpen(env) {
  return productionAuthGateOpen(env) && env.PRODUCTION_ADMIN_ENABLED === 'true';
}

export function productionBookingGateOpen(env) {
  return productionAuthGateOpen(env) && env.PRODUCTION_BOOKING_ENABLED === 'true';
}

export function productionEmailGateOpen(env) {
  return productionAuthGateOpen(env) && env.PRODUCTION_EMAIL_ENABLED === 'true';
}

export function productionEmailAuthGateOpen(env) {
  return productionEmailGateOpen(env) && env.PRODUCTION_EMAIL_AUTH_ENABLED === 'true';
}

export function productionNotificationsGateOpen(env) {
  return productionBookingGateOpen(env) && productionAdminGateOpen(env) && productionEmailGateOpen(env) &&
    env.PRODUCTION_NOTIFICATIONS_ENABLED === 'true';
}

export function productionAuthConfigured(env) {
  return productionAuthGateOpen(env) &&
    enabled(env) &&
    typeof env.AUTH_RATE_LIMIT_SECRET === 'string' &&
    env.AUTH_RATE_LIMIT_SECRET.trim().length >= 32 &&
    typeof env.DB?.prepare === 'function';
}

function productionEmailAuthConfigured(env) {
  return productionEmailAuthGateOpen(env) && productionEmailReady(env) &&
    typeof env.AUTH_OTP_SECRET === 'string' && env.AUTH_OTP_SECRET.trim().length >= 32;
}

async function rateDigest(env, key) {
  const secret = env.AUTH_RATE_LIMIT_SECRET || 'local-preview-only';
  const cryptoKey = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(key))), b => b.toString(16).padStart(2, '0')).join('');
}

function clientIp(request, env) {
  const ip = env.ENVIRONMENT === 'production' ? request.headers.get('CF-Connecting-IP')?.trim() : '127.0.0.1';
  if (!ip || ip.length > 64 || !/^[0-9a-fA-F:.]+$/.test(ip)) throw Error('rate identity');
  return ip;
}

async function limit(env, key, max, seconds) {
  const timestamp = now(), digest = await rateDigest(env, key);
  const row = await query(env, `INSERT INTO auth_limits(key,hits,expires_at) VALUES(?,1,?)
    ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN expires_at<=? THEN 1 ELSE hits+1 END,
    expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END RETURNING hits`,
  digest, timestamp + seconds, timestamp, timestamp).first();
  return row.hits <= max;
}

async function allowRate(env, request, action, subject, ipMax, subjectMax, seconds) {
  if (!await limit(env, `${action}:ip:${clientIp(request, env)}`, ipMax, seconds)) return false;
  return subject === null || await limit(env, `${action}:subject:${subject}`, subjectMax, seconds);
}

export async function allowBookingRate(env, request, action, subject, maximum, seconds) {
  const identity = subject === null
    ? `${action}:ip:${clientIp(request, env)}`
    : `${action}:subject:${subject}`;
  return limit(env, `booking:${identity}`, maximum, seconds);
}

async function prune(env) {
  const timestamp = now();
  await env.DB.batch(['auth_sessions', 'auth_email_challenges', 'auth_google_states', 'auth_google_pending', 'auth_limits']
    .map(table => query(env, `DELETE FROM ${table} WHERE expires_at<=?`, timestamp)));
}

export async function current(request, env) {
  const value = read(request, env, 'session');
  if (!value) return null;
  const account = await query(env, `SELECT u.* FROM auth_sessions s JOIN auth_users u ON u.id=s.user_id
    WHERE s.digest=? AND s.expires_at>? AND u.disabled=0`, await hash(value), now()).first();
  if (!account) return null;
  const {id,email,role,disabled} = account;
  // Older schema fixtures have no activity field. Do not write for disabled or admin identities.
  if (role === 'customer' && Object.hasOwn(account,'last_activity_at') && account.last_activity_at !== now()) {
    await query(env,'UPDATE auth_users SET last_activity_at=? WHERE id=? AND coalesce(last_activity_at,0)<?',now(),id,now()).run();
  }
  return {id,email,role,disabled};
}

export function publicUser(user) {
  return user ? { id: user.id, email: user.email, role: user.role } : null;
}

async function signIn(request, env, user) {
  const old = read(request, env, 'session'), value = random();
  await env.DB.batch([
    ...(old ? [query(env, 'DELETE FROM auth_sessions WHERE digest=?', await hash(old))] : []),
    query(env, 'INSERT INTO auth_sessions(digest,user_id,expires_at) VALUES(?,?,?)', await hash(value), user.id, now() + 43200)
  ]);
  return cookie(env, 'session', value, 43200);
}

async function pending(request, env) {
  const value = read(request, env, 'pending');
  return value ? query(env, 'SELECT * FROM auth_google_pending WHERE digest=? AND expires_at>?', await hash(value), now()).first() : null;
}

async function productionGoogleUser(env, identity) {
  const lookup = () => query(env, 'SELECT u.* FROM auth_google g JOIN auth_users u ON u.id=g.user_id WHERE g.subject=?', identity.subject).first();
  let user = await lookup();
  if (!user) {
    // Only link a newly created customer. A matching address alone never proves ownership.
    const id = random(), t = now();
    await env.DB.batch([
      query(env, `INSERT INTO auth_users(id,email,created_at) SELECT ?,?,?
        WHERE NOT EXISTS(SELECT 1 FROM auth_google WHERE subject=?) ON CONFLICT(email) DO NOTHING`,
        id, identity.email, t, identity.subject),
      query(env, `INSERT INTO auth_google(subject,user_id,created_at)
        SELECT ?,id,? FROM auth_users WHERE id=? AND email=? AND role='customer' AND disabled=0`,
        identity.subject, t, id, identity.email)
    ]);
    user = await lookup();
  }
  return user && !user.disabled && user.email === identity.email &&
    (user.role === 'customer' || env.PRODUCTION_ADMIN_ENABLED === 'true') ? user : null;
}

function code() {
  const values = new Uint32Array(1);
  do { crypto.getRandomValues(values); } while (values[0] >= 4294000000);
  return String(values[0] % 1000000).padStart(6, '0');
}

async function body(request, url) {
  if (request.headers.get('Origin') !== url.origin ||
      request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return null;
  const text = await request.text();
  if (text.length > 2048) return null;
  try {
    const value = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

const response = (body, status, headers = {}, cookies = []) => {
  const h = new Headers({
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    ...headers
  });
  for (const value of cookies) h.append('Set-Cookie', value);
  return new Response(body, { status, headers: h });
};
const json = (object, status = 200, cookies = []) => response(JSON.stringify(object), status, { 'Content-Type': 'application/json; charset=utf-8' }, cookies);
const redirect = (where, cookies = []) => response(null, 303, { Location: where }, cookies);
const fail = (status = 400) => json({ error: status === 429 ? 'Too many attempts. Try again later.' : 'Sign-in could not complete.' }, status);
const emailOf = value => {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
};
async function emailProof(mode, env, email, token, otp) {
  if (mode !== 'production') return hash(`${mode}:${token}:${otp}`);
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(env.AUTH_OTP_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const result = await crypto.subtle.sign('HMAC', key, enc.encode(`email-otp:v1:${email}:${token}:${otp}`));
  return Array.from(new Uint8Array(result), b => b.toString(16).padStart(2, '0')).join('');
}

export async function authRoutes(request, env, fetcher = googleFetch, mockResend, accessIdentity = null) {
  const url = new URL(request.url), path = url.pathname;
  const local = env.ENVIRONMENT === 'local' && localOrigins.has(url.origin);
  const production = productionAuthGateOpen(env) && isProductionOrigin(url.origin);
  if (!local && !production) return null;
  if (!path.startsWith('/api/auth/') && path !== '/api/admin/me') return null;
  if (production && !productionAuthConfigured(env)) return fail(503);
  const productionEmailRoute = path === '/api/auth/email/start' || path === '/api/auth/email/verify';
  if (production && productionEmailRoute && !productionEmailAuthGateOpen(env)) return fail(404);

  try {
    if (path === '/api/auth/status' && request.method === 'GET') {
      const user = await current(request, env);
      return json({
        google: enabled(env),
        emailMode: production ? (productionEmailAuthConfigured(env) ? 'resend' : 'unavailable') : emailMode(env),
        pending: production ? false : !!await pending(request, env),
        environment: production ? 'production' : 'local',
        user: publicUser(user)
      });
    }

    if (path === '/api/admin/me' && request.method === 'GET') {
      const user = await current(request, env);
      const authorized = user?.role === 'admin' && (!production || matchesAdmin(accessIdentity, user));
      return authorized ? json({ user: publicUser(user) }) : fail(user ? 403 : 401);
    }

    if (path === '/api/auth/google/start' && request.method === 'GET') {
      if (!enabled(env)) return fail(503);
      if (!await allowRate(env, request, 'google:start', null, 20, 0, 600)) return fail(429);
      await prune(env);
      const state = random(), verifier = random(), nonce = random();
      await query(env, 'INSERT INTO auth_google_states VALUES(?,?,?,?)', await hash(state), verifier, nonce, now() + 600).run();
      const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(verifier))));
      const callback = production ? productionCallbacks.get(url.origin) : `${url.origin}/api/auth/google/callback`;
      if (!callback) return fail(503);
      const google = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      google.search = new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID.trim(),
        redirect_uri: callback,
        response_type: 'code',
        scope: 'openid email',
        state,
        nonce,
        code_challenge: challenge,
        code_challenge_method: 'S256',
        prompt: 'select_account'
      }).toString();
      return redirect(google.href, [cookie(env, 'state', state, 600), cookie(env, 'pending', '', 0)]);
    }

    if (path === '/api/auth/google/callback' && request.method === 'GET') {
      const clearState = cookie(env, 'state', '', 0);
      const bad = () => redirect('/account/?error=google', [clearState, cookie(env, 'pending', '', 0)]);
      if (!await allowRate(env, request, 'google:callback', null, 40, 0, 600)) return fail(429);
      const state = read(request, env, 'state');
      if (!enabled(env) || !state || state !== url.searchParams.get('state') ||
          !url.searchParams.get('code') || url.searchParams.has('error')) return bad();
      const callback = production ? productionCallbacks.get(url.origin) : `${url.origin}/api/auth/google/callback`;
      if (!callback) return bad();
      const row = await query(env, 'DELETE FROM auth_google_states WHERE digest=? AND expires_at>? RETURNING verifier,nonce',
        await hash(state), now()).first();
      if (!row) return bad();

      try {
        const tokenResponse = await fetcher('https://oauth2.googleapis.com/token', {
          method: 'POST',
          redirect: 'manual',
          signal: AbortSignal.timeout(8000),
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code: url.searchParams.get('code'),
            client_id: env.GOOGLE_CLIENT_ID.trim(),
            client_secret: env.GOOGLE_CLIENT_SECRET.trim(),
            redirect_uri: callback,
            grant_type: 'authorization_code',
            code_verifier: row.verifier
          }).toString()
        });
        if (!tokenResponse.ok) return bad();
        const { id_token } = await tokenResponse.json();
        const googleIdentity = await verifyGoogleToken(id_token, env.GOOGLE_CLIENT_ID.trim(), row.nonce, fetcher);

        if (production) {
          if (!isProductionEmail(googleIdentity.email)) return bad();
          const user = await productionGoogleUser(env, googleIdentity);
          if (!user) return bad();
          return redirect('/account/', [clearState, cookie(env, 'pending', '', 0), await signIn(request, env, user)]);
        }

        const user = await query(env, 'SELECT u.* FROM auth_google g JOIN auth_users u ON u.id=g.user_id WHERE g.subject=?', googleIdentity.subject).first();
        if (user) {
          if (user.disabled || user.email !== googleIdentity.email) return bad();
          return redirect('/account/', [clearState, cookie(env, 'pending', '', 0), await signIn(request, env, user)]);
        }
        const value = random();
        await query(env, 'INSERT INTO auth_google_pending VALUES(?,?,?,?)',
          await hash(value), googleIdentity.subject, googleIdentity.email, now() + 600).run();
        return redirect('/account/?link=google', [clearState, cookie(env, 'pending', value, 600)]);
      } catch {
        console.warn('[Gestaltholic auth] Google callback failed');
        return bad();
      }
    }

    if (request.method !== 'POST') return fail(405);
    const data = await body(request, url);
    if (!data) return fail(403);

    if (path === '/api/auth/logout') {
      const session = read(request, env, 'session');
      if (session) await query(env, 'DELETE FROM auth_sessions WHERE digest=?', await hash(session)).run();
      return json({ ok: true }, 200, ['session', 'pending', 'challenge', 'state'].map(name => cookie(env, name, '', 0)));
    }

    if (path === '/api/auth/email/start') {
      const email = emailOf(data.email);
      if (!email) return fail();
      const mode = production ? 'production' : emailMode(env);
      if (production && !isProductionEmail(email)) return fail();
      if (production && !productionEmailAuthConfigured(env)) return fail(503);
      if (mode === 'unavailable' || (mode === 'resend-test' && !resendReady(env))) return fail(503);
      if (mode === 'resend-test' && email !== env.RESEND_TEST_RECIPIENT) return fail(403);
      const link = await pending(request, env);
      if (link && link.email !== email) return fail();
      if (!await allowRate(env, request, 'email:start', email, 20, 4, 600)) return fail(429);

      await prune(env);
      const token = random(), otp = code(), old = read(request, env, 'challenge');
      if (old) await query(env, 'DELETE FROM auth_email_challenges WHERE digest=?', await hash(old)).run();
      await query(env, 'INSERT INTO auth_email_challenges(digest,email,proof,expires_at) VALUES(?,?,?,?)',
        await hash(token), email, await emailProof(mode, env, email, token, otp), now() + 600).run();
      if (mode === 'production') {
        try {
          const language=['ka','en','ru'].includes(data.language)?data.language:'en';
          await sendProductionCode(env, email, otp, `auth-otp:${await hash(token)}`, language, mockResend);
        } catch {
          await query(env, 'DELETE FROM auth_email_challenges WHERE digest=?', await hash(token)).run();
          return fail(503);
        }
        return json({ ok: true }, 200, [cookie(env, 'challenge', token, 600)]);
      }
      if (mode === 'resend-test') {
        try {
          await sendTestCode(env, email, otp, mockResend);
        } catch {
          await query(env, 'DELETE FROM auth_email_challenges WHERE digest=?', await hash(token)).run();
          return fail(503);
        }
        return json({ ok: true }, 200, [cookie(env, 'challenge', token, 600)]);
      }
      return json({ ok: true, localPreviewCode: otp }, 200, [cookie(env, 'challenge', token, 600)]);
    }

    if (path === '/api/auth/email/verify') {
      const email = emailOf(data.email), token = read(request, env, 'challenge');
      if (!email || !token || typeof data.code !== 'string' || !/^\d{6}$/.test(data.code)) return fail();
      if (!await allowRate(env, request, 'email:verify', email, 60, 15, 600)) return fail(429);
      const mode = production ? 'production' : emailMode(env);
      if (production && !isProductionEmail(email)) return fail();
      if (production && !productionEmailAuthConfigured(env)) return fail(403);
      if (mode === 'unavailable' || (mode === 'resend-test' && (!resendReady(env) || email !== env.RESEND_TEST_RECIPIENT))) return fail(403);
      const digest = await hash(token), proof = await emailProof(mode, env, email, token, data.code);
      const challenge = await query(env, `DELETE FROM auth_email_challenges WHERE digest=? AND email=? AND proof=?
        AND expires_at>? AND attempts<5 RETURNING email`, digest, email, proof, now()).first();
      if (!challenge) {
        await query(env, 'UPDATE auth_email_challenges SET attempts=attempts+1 WHERE digest=? AND attempts<5', digest).run();
        return fail();
      }
      const link = await pending(request, env);
      if (link && link.email !== email) return fail();
      await query(env, 'INSERT INTO auth_users(id,email,created_at) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING',
        random(), email, now()).run();
      const user = await query(env, 'SELECT * FROM auth_users WHERE email=?', email).first();
      if (!user || user.disabled) return fail();
      if (link) {
        const used = await query(env, 'DELETE FROM auth_google_pending WHERE digest=? AND expires_at>? RETURNING subject,email',
          link.digest, now()).first();
        if (!used || used.email !== email) return fail();
        await query(env, 'INSERT INTO auth_google(subject,user_id,created_at) VALUES(?,?,?) ON CONFLICT DO NOTHING',
          used.subject, user.id, now()).run();
        const linked = await query(env, 'SELECT user_id FROM auth_google WHERE subject=?', used.subject).first();
        if (linked?.user_id !== user.id) return fail();
      }
      return json({ ok: true, user: publicUser(user) }, 200, [
        await signIn(request, env, user),
        cookie(env, 'challenge', '', 0),
        cookie(env, 'pending', '', 0)
      ]);
    }

    return fail(404);
  } catch {
    console.warn('[Gestaltholic auth] request failed');
    return fail(503);
  }
}

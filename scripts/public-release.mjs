import {checkTargets} from './production-targets.mjs';
import {finalDocuments} from '../src/appointments-entry.js';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isPublicAssetPath } from '../src/public-site.js';

export const privateGates = Object.freeze([
  'PRODUCTION_AUTH_ENABLED', 'PRODUCTION_ADMIN_ENABLED', 'PRODUCTION_BOOKING_ENABLED',
  'PRODUCTION_EMAIL_ENABLED', 'PRODUCTION_EMAIL_AUTH_ENABLED', 'PRODUCTION_NOTIFICATIONS_ENABLED'
]);

// Bind review to this revision of the public content and renderer, independent of Windows line endings.
export function reviewDigest() {
  const hash = createHash('sha256');
  const paths = ['src/public-copy.js','src/public-site.js','src/information-pages.js',
    'src/prelaunch.js','src/worker.js','public/practice.js','public/appearance.js',
    'public/style.css','public/appearance.css','public/garden.css','public/practice.css',
    'public/circle_people_transparent.png'];
  for (const path of paths) {
    if (path.startsWith('public/') && !isPublicAssetPath(path.slice(6))) throw Error('Unexpected public asset '+path);
    const bytes = readFileSync(new URL('../'+path, import.meta.url));
    const content = path.endsWith('.png') ? bytes : bytes.toString('utf8').replaceAll('\r\n','\n');
    hash.update(path).update(createHash('sha256').update(content).digest());
  }
  return hash.digest('hex');
}

export function validateRelease(config, review) {
  const {vars,assets} = config;
  if (vars?.ENVIRONMENT !== 'production' || config.name !== 'gestaltholic1' ||
      config.main !== 'src/worker.js' || assets?.run_worker_first !== true ||
      assets.directory !== './public' || assets.binding !== 'ASSETS' ||
      config.workers_dev !== false || config.preview_urls !== false) throw Error('Unsafe production configuration');
  const hosts = ['gestaltholic.com','www.gestaltholic.com'];
  if (!Array.isArray(config.routes) || config.routes.length !== hosts.length ||
      !hosts.every(host => config.routes.some(r => r.pattern===host && r.custom_domain===true))) {
    throw Error('Unexpected public routes');
  }
  // News has a separate schema and storage rehearsal pending.
  if (Object.hasOwn(vars,'PRODUCTION_NEWS_ENABLED') && vars.PRODUCTION_NEWS_ENABLED !== 'false')
    throw Error('Keep news disabled until D1 and R2 staging checks are complete');
  for (const gate of privateGates) {
    if (vars[gate] !== 'false') throw Error('Keep '+gate+' locked');
  }
  const site = vars.PRODUCTION_PUBLIC_SITE_ENABLED;
  if (!['true','false'].includes(site) || vars.PUBLIC_LEGAL_APPROVED !== site) {
    throw Error('Both publication flags must be matching strings');
  }
  if (site === 'false') return 'locked';
  if (review?.approved !== true || review.sha256 !== reviewDigest()) {
    throw Error('Public release needs approval for the current content');
  }
  return 'public-only';
}

export function googleDigest() {
  const hash=createHash('sha256').update(reviewDigest());
  for (const path of ['src/google-entry.js','src/google-copy.js','src/auth.js','src/google.js',
    'src/access.js','src/public-key-cache.js','public/account/google-only.css',
    'public/account/google-only.js','public/account/account.css']) {
    const content=readFileSync(new URL('../'+path,import.meta.url),'utf8').replaceAll('\r\n','\n');
    hash.update(path+'\0'+content+'\0');
  }
  return hash.digest('hex');
}

export function validateGoogleRelease(config,review,manifest) {
  if (config.main!=='src/google-entry.js' || config.vars?.PRODUCTION_AUTH_ENABLED!=='true')
    throw Error('Google entry requires explicit sign-in configuration');
  const base={...config,main:'src/worker.js',vars:{...config.vars,PRODUCTION_AUTH_ENABLED:'false'}};
  if (validateRelease(base,review)!=='public-only' || manifest?.sha256!==googleDigest()) throw Error('Google release file checksum mismatch');
  return 'google-only';
}

export function validateScheduleRelease(config,review,manifest){
  if(config.main!=='src/schedule-entry.js'||config.vars?.PRODUCTION_ADMIN_ENABLED!=='true')
    throw Error('Schedule requires explicit administrator activation');
  const v=config.vars;
  if(!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(v.ACCESS_ISSUER||'')||
     !/^[0-9a-f]{64}$/.test(v.ACCESS_AUDIENCE||'')||!v.ACCESS_ADMIN_EMAILS?.trim())
    throw Error('Access configuration missing');
  validateGoogleRelease({...config,main:'src/google-entry.js',vars:{...v,PRODUCTION_ADMIN_ENABLED:'false'}},review,manifest);
  return 'admin-schedule';
}

export function checkProduction() {
  const read = name => JSON.parse(readFileSync(new URL('../'+name, import.meta.url),'utf8'));
  const config=read('wrangler.jsonc'), review=read('public-review.json');
  checkTargets(config);
  if(config.main==='src/notification-entry.js')return validateNotificationRelease(config,review,read('google-review.json'));
  if(config.main==='src/appointments-entry.js')return validateAppointmentRelease(config,review,read('google-review.json'));
  if(config.main==='src/schedule-entry.js')return validateScheduleRelease(config,review,read('google-review.json'));
  return config.main==='src/google-entry.js'
    ? validateGoogleRelease(config,review,read('google-review.json'))
    : validateRelease(config,review);
}

export function validateAppointmentRelease(config,review,manifest){
  if(config.main!=='src/appointments-entry.js'||config.vars?.PRODUCTION_BOOKING_ENABLED!=='true')
    throw Error('Expected explicit customer booking configuration');
  validateScheduleRelease({...config,main:'src/schedule-entry.js',vars:{...config.vars,PRODUCTION_BOOKING_ENABLED:'false'}},review,manifest);
  if(!finalDocuments())throw Error('Booking documents are drafts. Keep admin-schedule.');
  return 'customer-booking';
}

export function validateNotificationRelease(config,review,manifest){
 const v=config.vars;
 if(config.main!=='src/notification-entry.js'||v?.PRODUCTION_EMAIL_ENABLED!=='true'||
    !['true','false'].includes(v.PRODUCTION_NOTIFICATIONS_ENABLED)||v.RESEND_FROM!=='hello@gestaltholic.com'||
    config.triggers?.crons?.length!==1||config.triggers.crons[0]!=='*/5 * * * *')
  throw Error('Unexpected notification configuration');
 validateAppointmentRelease({...config,main:'src/appointments-entry.js',vars:{...v,
   PRODUCTION_EMAIL_ENABLED:'false',PRODUCTION_NOTIFICATIONS_ENABLED:'false'}},review,manifest);
 return 'customer-notifications';
}

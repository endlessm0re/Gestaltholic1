import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
function walk(dir){for(const e of readdirSync(dir,{withFileTypes:true})){const p=`${dir}/${e.name}`;if(e.isDirectory())walk(p);else if(/\.(js|mjs)$/.test(e.name)){const r=spawnSync(process.execPath,['--check',p],{stdio:'inherit'});if(r.status!==0)process.exit(1);}}}
for(const dir of ['src','public','scripts','test'])walk(dir);
for(const name of ['wrangler.jsonc','wrangler.local.jsonc']){const c=JSON.parse(readFileSync(name,'utf8'));if(c.assets.run_worker_first!==true)throw Error('Worker must gate every asset');if(name==='wrangler.jsonc'){if(c.vars.ENVIRONMENT!=='production')throw Error('Unsafe deployment configuration');for(const gate of ['PRODUCTION_PUBLIC_SITE_ENABLED','PRODUCTION_AUTH_ENABLED','PRODUCTION_ADMIN_ENABLED','PRODUCTION_BOOKING_ENABLED','PRODUCTION_EMAIL_ENABLED','PRODUCTION_EMAIL_AUTH_ENABLED','PRODUCTION_NOTIFICATIONS_ENABLED'])if(c.vars[gate]!=='false')throw Error(`Production launch gate ${gate} must remain locked`);}}
console.log('Syntax and foundation configuration checks passed.');

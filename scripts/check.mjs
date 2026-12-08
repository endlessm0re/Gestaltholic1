import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
function walk(dir){for(const e of readdirSync(dir,{withFileTypes:true})){const p=`${dir}/${e.name}`;if(e.isDirectory())walk(p);else if(/\.(js|mjs)$/.test(e.name)){const r=spawnSync(process.execPath,['--check',p],{stdio:'inherit'});if(r.status!==0)process.exit(1);}}}
for(const dir of ['src','public','scripts','test'])walk(dir);
for(const name of ['wrangler.jsonc','wrangler.local.jsonc']){const c=JSON.parse(readFileSync(name,'utf8'));if(c.assets.run_worker_first!==true)throw Error('Worker must gate every asset');if(name==='wrangler.jsonc'&&c.vars.ENVIRONMENT!=='production')throw Error('Unsafe deployment configuration');}
console.log('Syntax and foundation configuration checks passed.');

import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
for (const dir of ['src','public','scripts','test']) for(const name of readdirSync(dir)) if(/\.(js|mjs)$/.test(name)) { const result=spawnSync(process.execPath,['--check',`${dir}/${name}`],{stdio:'inherit'}); if(result.status!==0) process.exit(1); }
for(const name of ['wrangler.jsonc','wrangler.local.jsonc']) {const c=JSON.parse(readFileSync(name,'utf8')); if(c.assets.run_worker_first!==true) throw Error('Worker must gate every asset'); if(name==='wrangler.jsonc' && c.vars.ENVIRONMENT!=='production') throw Error('Unsafe deployment configuration');}
console.log('Syntax and foundation configuration checks passed.');

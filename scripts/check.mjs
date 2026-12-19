import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { checkProduction } from './public-release.mjs';

function walk(dir) {
  for (const entry of readdirSync(dir, {withFileTypes:true})) {
    const path = dir+'/'+entry.name;
    if (entry.isDirectory()) walk(path);
    else if (/\.(js|mjs)$/.test(entry.name)) {
      const result = spawnSync(process.execPath, ['--check', path], {stdio:'inherit'});
      if (result.status !== 0) process.exit(1);
    }
  }
}
for (const dir of ['src','public','scripts','test']) walk(dir);
const local = JSON.parse(readFileSync('wrangler.local.jsonc','utf8'));
if (local.assets?.run_worker_first !== true || local.vars?.ENVIRONMENT !== 'local') {
  throw Error('Unsafe local configuration');
}
const stage = checkProduction();
console.log('Syntax and configuration checks passed. Production mode is '+stage+'.');

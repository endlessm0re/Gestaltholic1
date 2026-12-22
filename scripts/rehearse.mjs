// Only local project checks. Never invoke Wrangler or load .dev.vars.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cwd=fileURLToPath(new URL('../',import.meta.url));
const tests=['rehearsal','production-booking','notification-entry','production-notifications','news','records','privacy-admin','readiness','access'];
for(const args of [['scripts/readiness.mjs'],['--test',...tests.map(name=>'test/'+name+'.test.js')]]){
 const result=spawnSync(process.execPath,args,{cwd,stdio:'inherit'});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(1);
}
console.log('Offline rehearsal passed. No remote D1, R2, Access or Resend verification. Launch remains blocked.');

import {isDeepStrictEqual} from 'node:util';

// Compare against the reviewed production target, independently of the staging config.
export function checkTargets(config){
 const expected={
  d1_databases:[{binding:'DB',database_name:'gestaltholic-db',
   database_id:'aae5f5e1-80aa-482f-9e78-6d64ba5b1ed3',migrations_dir:'migrations'}],
  r2_buckets:[{binding:'MEDIA',bucket_name:'gestaltholic-media',jurisdiction:'eu'}],
  assets:{directory:'./public',binding:'ASSETS',run_worker_first:true},
  triggers:{crons:['*/5 * * * *']}
 };
 for(const [key,value] of Object.entries(expected)){
  if(!isDeepStrictEqual(config[key],value))throw Error('Unexpected production target '+key);
 }
 const allowed=new Set(['$schema','name','main','compatibility_date','workers_dev','preview_urls','routes','vars',...Object.keys(expected)]);
 if(Object.keys(config).some(k=>!allowed.has(k)))throw Error('Unreviewed production configuration field');
 const v=config.vars;
 if(!v||Object.keys(v).some(k=>k.startsWith('STAGING_')))throw Error('Unexpected staging variable');
 if(v.ACCESS_ISSUER!=='https://soft-breeze-038e.cloudflareaccess.com'||
    v.ACCESS_AUDIENCE!=='91fe36317a1b18583dac6b7d4e6cc0c61d1ff83358f18ef727e8d8edffaa2698'||
    v.ACCESS_ADMIN_EMAILS!=='gestaltholic@gmail.com')throw Error('Unexpected production Access settings');
}

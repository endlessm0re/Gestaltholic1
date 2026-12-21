import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scheduleFixture} from '../scripts/schedule-fixture.mjs';
import {validateScheduleRelease} from '../scripts/public-release.mjs';
const read=f=>JSON.parse(readFileSync(f));
const root='/admin/api/',calendar=root+'schedule';
const slot=()=>({starts_at:Math.ceil(Date.now()/900000)*900+86400,session_language:'ka',format:'online',modality:'group'});
test('Schedule release requires Access settings and rejects every other private feature',()=>{
  const config=read('wrangler.jsonc');
  const validate=changes=>validateScheduleRelease({...config,main:'src/schedule-entry.js',vars:{...config.vars,PRODUCTION_BOOKING_ENABLED:'false',PRODUCTION_ADMIN_ENABLED:'true',...changes}},read('public-review.json'),read('google-review.json'));
  assert.equal(validate({}),'admin-schedule');
  for(const key of ['ACCESS_ISSUER','ACCESS_AUDIENCE','ACCESS_ADMIN_EMAILS','PRODUCTION_ADMIN_ENABLED','PRODUCTION_AUTH_ENABLED'])assert.throws(()=>validate({[key]:''}));
  for(const key of ['BOOKING','EMAIL','EMAIL_AUTH','NOTIFICATIONS'])assert.throws(()=>validate({['PRODUCTION_'+key+'_ENABLED']:'true'}));
});
test('Both domains protect pages, private assets and writes with Access and a linked current administrator',async()=>{
  const {send,sql}=await scheduleFixture();
  for(const base of ['https://gestaltholic.com','https://www.gestaltholic.com']){
    for(const path of ['/admin/','/admin/calendar.css','/admin/calendar.js',calendar,root+'create-range']){
      const body=path.endsWith('range')?{...slot(),count:1}:undefined;
      assert.equal((await send(path,body,{base,headers:{'Cf-Access-Jwt-Assertion':''}})).status,403);
      assert.equal((await send(path,body,{base,headers:{Cookie:''}})).status,path==='/admin/'?303:401);
      if(!body){
        const r=await send(path,undefined,{base});assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);
      }
    }
  }
  assert.equal((await send('/admin/',undefined,{base:'https://other.example'})).status,503);
  assert.equal((await send('/admin/',undefined,{method:'HEAD'})).body,null);
  for(const update of ["role='customer'","disabled=1","email='other@preview.local'"]){
    sql.exec('UPDATE auth_users SET '+update);
    assert.ok([401,403].includes((await send(calendar)).status));
    assert.ok([401,403].includes((await send(root+'create-slot',slot())).status));
    sql.exec("UPDATE auth_users SET disabled=0,role='admin',email='schedule@preview.local'");
  }
  sql.exec('DELETE FROM auth_google');
  assert.equal((await send('/admin/')).status,403);
  assert.equal(sql.prepare('SELECT count(*) n FROM appointment_slots').get().n,0);
});
test('Schedule shows only availability and supports atomic ranges, closing and blocking in Tbilisi',async()=>{
  const {send}=await scheduleFixture(),s=slot();
  const snapshot=async()=> (await send(calendar)).json();
  const date=new Date((s.starts_at+14400)*1000).toISOString().slice(0,10);
  assert.equal((await send(root+'create-range',{...s,count:3})).status,201);
  assert.equal((await send(root+'create-range',{...s,count:2,starts_at:s.starts_at-3600})).status,409);
  const data=await snapshot();
  assert.deepEqual(Object.keys(data).sort(),['blocked','day','last','now','slots']);
  assert.equal(data.slots.length,3);assert.equal(data.slots[0].capacity,8);
  assert.doesNotMatch(JSON.stringify(data),/email|user_id|appointment_id|subject|@/);
  const change=is_open=>send(root+'slot-status',{slot_id:data.slots[0].id,is_open});
  assert.equal((await change(false)).status,200);
  assert.equal((await snapshot()).slots[0].is_open,0);
  assert.equal((await send(root+'date-block',{date,blocked:true})).status,200);
  assert.deepEqual((await snapshot()).blocked,[date]);
  assert.equal((await change(true)).status,409);
  assert.equal((await send(root+'date-block',{date,blocked:false})).status,200);
  assert.equal((await change(true)).status,200);
  assert.equal((await snapshot()).slots[0].is_open,1);
});
test('Unknown routes, cross-origin changes, expired schema and invalid availability are rejected',async()=>{
  const {send,sql,env}=await scheduleFixture();
  for(const p of ['/admin/api/snapshot','/admin/api/appointments','/admin/api/privacy','/admin/api/resolve','/booking',
    '/booking.html','/api/booking/admin/slots','/api/booking/slots','/api/auth/email/start','/api/admin/me','/schedule-calendar.js','/admin-dashboard.js']){
    assert.ok((await send(p)).status>=400,p);
  }
  const path=root+'create-range',body={...slot(),count:2};
  for(const headers of [{Origin:'https://other.example'},{'Content-Type':'text/plain'},{'CF-Connecting-IP':''}]){
    assert.ok((await send(path,body,{headers})).status>=400);
  }
  for(const patch of [{count:13},{count:0},{starts_at:10},{email:'bad'},{session_language:'en'}])assert.equal((await send(path,{...body,...patch})).status,400);
  assert.equal((await send(calendar,{})).status,405);
  assert.equal((await send(path)).status,405);
  assert.equal(sql.prepare('SELECT count(*) n FROM appointment_slots').get().n,0);
  env.PRODUCTION_ADMIN_ENABLED='false';assert.equal((await send('/admin/')).status,503);
  env.PRODUCTION_ADMIN_ENABLED='true';env.PRODUCTION_BOOKING_ENABLED='true';
  assert.equal((await send(calendar)).status,503);
  env.PRODUCTION_BOOKING_ENABLED='false';
  sql.exec("UPDATE app_metadata SET value='12' WHERE key='schema_version'");
  assert.equal((await send(calendar)).status,503);
});
test('Translated schedule and the public Google account coexist without public booking',async()=>{
  const {send}=await scheduleFixture();
  for(const lang of ['ka','en','ru']){
    const html=await (await send('/admin/?lang='+lang)).text();
    assert.ok(html.includes('lang="'+lang+'"'));assert.doesNotMatch(html,/undefined|booking-server|localStorage/);
    assert.match(html,/theme-switch/);
    assert.match(await (await send('/account/?lang='+lang)).text(),/google-only.js/);
    assert.doesNotMatch(await (await send('/?lang='+lang)).text(),/href="\/booking/);
  }
});

import {runInNewContext} from 'node:vm';
import {setTimeout as tick} from 'node:timers/promises';
test('Schedule controls select Tbilisi dates, add two hours, close a slot and block or reopen the day',async()=>{
  const {send}=await scheduleFixture();
  const html=await (await send('/admin/?lang=en')).text();
  const days=await (await send(calendar)).json();
  const tomorrow=new Date(Date.parse(days.day)+86400000).toISOString().slice(0,10);
  const nodes=new Map();
  function element(){
    return {children:[],classList:{toggle(){}},setAttribute(){},validity:{valid:true},
      append(...items){this.children.push(...items);},replaceChildren(){this.children=[];}};
  }
  const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
  get('labels').textContent=html.match(/id="labels">([^<]+)</)[1];
  const form=element();
  runInNewContext(readFileSync('public/schedule-calendar.js','utf8'),{
    document:{getElementById:get,documentElement:{lang:'en'},createElement:element,querySelectorAll:()=>[],querySelector:()=>form},
    window:{addEventListener(){}},location:{href:'https://gestaltholic.com/admin/?lang=en'},
    history:{replaceState(){}},URL,confirm:()=>true,
    fetch:(path,options)=>send(path,options.body?JSON.parse(options.body):undefined)
  });
  async function ready(){
    for(let n=0;n<250&&get('refresh').disabled;n++)await tick(5);
    assert.equal(get('layout').inert,false,get('status').textContent);
  }
  await ready();
  assert.equal(get('week').children.length,7);
  for(const [k,v] of Object.entries({date:tomorrow,time:'10:15',count:'2',kind:'couples',format:'online',language:'ru'}))get(k).value=v;
  get('date').onchange();
  form.onsubmit({preventDefault(){}});await ready();
  const state=async()=> (await send(calendar)).json();
  const slots=(await state()).slots;
  assert.equal(slots.length,2);
  assert.equal(slots[0].starts_at,Date.parse(tomorrow+'T06:15Z')/1000);
  assert.equal(slots[1].starts_at-slots[0].starts_at,3600);
  get('rows').children[0].children[1].onclick();await ready();
  assert.equal((await state()).slots[0].is_open,0);
  get('block').onclick();await ready();
  assert.equal(get('add').disabled,true);
  assert.deepEqual((await state()).blocked,[tomorrow]);
  get('block').onclick();await ready();
  assert.equal(get('add').disabled,false);
  assert.deepEqual((await state()).blocked,[]);
});

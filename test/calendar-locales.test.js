import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

for(const [lang,short,label] of [
  ['ka','პარ','პარასკევი, 1 იანვარი'],
  ['ru','пт','пятница, 1 января'],
  ['en','Fri','Friday, January 1']
]){
  test('Schedule headings and week labels across New Year in '+lang,async()=>{
    const nodes=new Map();
    function element(){
      return {children:[],classList:{toggle(){}},setAttribute(k,v){this[k]=v;},
        append(...items){this.children.push(...items);},replaceChildren(){this.children=[];}};
    }
    const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
    get('labels').textContent='{"open":"open"}';
    runInNewContext(readFileSync('public/schedule-calendar.js','utf8'),{
      document:{getElementById:get,documentElement:{lang},createElement:element,querySelectorAll:()=>[],querySelector:element},
      window:{addEventListener(){}},location:{href:'https://example.org/admin/?day=2027-01-01'},
      history:{replaceState(){}},URL,
      fetch:async()=>({ok:true,json:()=>({day:'2026-12-28',last:'2027-01-03',slots:[],blocked:[]})})
    });
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(get('heading').textContent,label);
    assert.equal(get('target').textContent,label);
    const week=get('week').children;
    assert.equal(week[4].textContent,short);
    assert.ok(week[4]['aria-label'].startsWith(label+', 2027'));
    assert.match(week[0]['aria-label'],/2026/);
  });
}

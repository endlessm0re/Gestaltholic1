import {recordsFixture} from './records-fixture.mjs';
import {readFileSync} from 'node:fs';
export const headers={'X-News':'1'};
export const example={day:'2026-12-22',category:'1',kaTitle:'ღია შეხვედრა',kaText:'სატესტო ანონსი',enTitle:'Open meeting',enText:'Sample announcement',ruTitle:'Открытая встреча',ruText:'Пример анонса'};
export async function newsFixture(){
 const f=await recordsFixture();
 f.sql.exec(readFileSync(new URL('./news-schema.sql',import.meta.url),'utf8'));
 const assets=f.env.ASSETS;
 f.env.ASSETS={fetch:r=>new URL(r.url).pathname==='/news.js'?new Response(readFileSync(new URL('../public/news.js',import.meta.url)),{headers:{'Content-Type':'text/javascript'}}):assets.fetch(r)};
 f.env.PRODUCTION_NEWS_ENABLED='true';
 const files=new Map();
 f.env.MEDIA={put:(k,body)=>files.set(k,{body}),get:k=>files.get(k),delete:k=>files.delete(k)};
 return {...f,files};
}

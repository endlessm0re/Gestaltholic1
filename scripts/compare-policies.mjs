import {sections} from '../src/google-copy.js';
import {legalDocumentSnapshot} from '../src/prelaunch.js';
import {labels} from './policy-preview.mjs';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function comparison(){
 let html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
 <title>Gestaltholic | Policy comparison</title>
 <style>body{max-width:900px;margin:auto;padding:2rem;font:17px/1.65 system-ui;background:#f6f4ed;color:#193b34}a{color:#11665a}article{background:white;padding:1rem 1.5rem;margin:1rem 0;border-radius:12px}h2{margin-top:3rem}h3{color:#166354}summary{cursor:pointer;font-weight:bold}small{overflow-wrap:anywhere}mark{background:#fceac5}h4{margin-bottom:.3rem}p{margin-top:.3rem}@media print{details{display:none}h2{break-before:page}h4{break-after:avoid}}</style>
 <h1>Gestaltholic · Policy comparison</h1>
 <p>Compare the section text in the uploaded source. A is the Google sign-in site copy. B is the staging booking snapshot. C shows the replacement for section 2 in the local preview. All other C sections match B. Only B has the displayed snapshot hash. These labels do not record approval.</p>
 <nav><a href="#ka">ქართული</a> · <a href="#en">English</a> · <a href="#ru">Русский</a></nav>`;
 for(const lang of ['ka','en','ru']){
  const w=labels[lang];
  html+='<div id="'+lang+'" lang="'+lang+'">';
  for(const kind of ['privacy','terms']){
   const doc=legalDocumentSnapshot(kind,lang);
   const b=JSON.parse(doc.content).sections;
   const block=([title,body],i)=>'<h4>'+i+'. '+esc(title)+'</h4><p>'+esc(body)+'</p>';
   const c=kind==='terms'?[w[1],w[2]]:[w[6],w[7]];
   html+='<h2>'+lang.toUpperCase()+' · '+esc(w[kind==='terms'?3:4])+'</h2>'+
    '<article><details><summary>A · Google sign-in site</summary>'+sections(kind,lang).map((s,i)=>block(s,i+1)).join('')+'</details></article>'+
    '<article><h3>B · '+esc(doc.version)+'</h3><small>SHA-256 '+esc(doc.sha256)+'</small>'+
    b.map((s,i)=>block(s,i+1)+(i===1?'<aside><mark>C · Local preview replacement</mark>'+block(c,2)+'</aside>':'')).join('')+'</article>';
  }
  html+='</div>';
 }
 return html+'</html>';
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 writeFileSync(process.argv[2]||'Gestaltholic-Policy-Comparison.html',comparison());

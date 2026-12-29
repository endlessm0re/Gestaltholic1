import {isPublicPagePath} from './public-site.js';

const css=`
main #newsSection.section {background:none;scroll-margin-top:8rem;overflow-wrap:anywhere}
#newsSection img {width:100%;height:auto;border-radius:16px;margin-block:1rem}
#newsSection .news-desc {white-space:pre-line}
.practice-nav nav:has([href*="newsSection"]) {flex-wrap:wrap}
body:has(.practice-skip) :focus-visible {outline:3px solid currentColor;outline-offset:4px}
@media (prefers-reduced-motion:reduce) {
 html:has(.practice-skip),body:has(.practice-skip) * {scroll-behavior:auto!important;transition-duration:0s!important;animation-duration:.01ms!important;animation-iteration-count:1!important}
}`;

export async function enhance(request,response){
  const url=new URL(request.url), path=url.pathname;
  const type=response.headers.get('content-type')||'';
  const sheet=path==='/practice.css'&&type.includes('text/css');
  if(request.method!=='GET'||response.status!==200||
    !(sheet||isPublicPagePath(path)&&type.includes('text/html')))return response;
  let body=await response.text();
  if(sheet)body+=css;
  else {
    const lang=body.match(/<html lang="(ka|en|ru)"/)?.[1];
    if(!lang)return new Response(null,{status:503});
  }
  const headers=new Headers(response.headers);
  for(const h of ['content-length','etag','content-encoding','last-modified'])headers.delete(h);
  return new Response(body,{headers});
}

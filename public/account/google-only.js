(() => {
  const $=id=>document.getElementById(id);
  const status=$('status'), logout=$('logout'), identity=$('identity');
  const url=new URL(location.href);
  const lang=document.documentElement.lang;
  const failed=url.searchParams.has('error');
  if(failed) history.replaceState(null,'','/account/?lang='+lang);
  let generation=0;
  function clear(){
    $('signed').hidden=true;
    $('signin').hidden=true;
    identity.textContent='';
  }
  async function refresh(message=''){
    const current=++generation;
    clear();
    try {
      const response=await fetch('/api/auth/status',{cache:'no-store',redirect:'error'});
      if(!response.ok) throw Error(response.status===429?'rate':'failed');
      const data=await response.json();
      if(current!==generation)return;
      if(data.environment!=='production'||data.google!==true)throw Error('failed');
      if(data.user){
        identity.textContent=data.user.email;
        $('signed').hidden=false;
        status.textContent=message==='loggedOut'?status.dataset.logoutError:'';
      }else{
        $('signin').hidden=false;
        status.textContent=status.dataset[message]||'';
      }
    }catch(error){
      if(current===generation)status.textContent=error.message==='rate'?status.dataset.rate:status.dataset.failed;
    }
  }
  logout.addEventListener('click',async()=>{
    logout.disabled=true;
    ++generation;
    try{
      const r=await fetch('/api/auth/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',redirect:'error'});
      if(!r.ok || (await r.json()).ok!==true)throw Error();
      clear();
      await refresh('loggedOut');
    }catch{status.textContent=status.dataset.logoutError;}
    finally{logout.disabled=false;}
  });
  window.addEventListener('pagehide',()=>{++generation;clear();});
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){++generation;clear();}
    else if(!logout.disabled)refresh();
  });
  refresh(failed?'error':'');
})();

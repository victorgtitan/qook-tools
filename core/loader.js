function install(id,channel,load) {
  const root=document.documentElement;
  const marker='data-qook-'+id;
  const report=()=>document.dispatchEvent(new CustomEvent('qook:version',{
    detail:JSON.stringify({id,channel,version:GM_info.script.version,active:root.getAttribute(marker)===channel})
  }));
  document.addEventListener('qook:inventory',report);
  report();
  const preferred=localStorage.getItem('qook.channel.'+id);
  if(preferred && preferred!==channel) setTimeout(start,750);
  else start();
  function start(){
    if(root.hasAttribute(marker)) return;
    root.setAttribute(marker,channel);
    report();
    load(mount);
  }
  function mount(legacy,run){
    const key='data-qook-'+legacy;
    if(root.hasAttribute(key))return;
    root.setAttribute(key,id);
    try {run();} catch(error){console.error('[Qook]',legacy,error);}
  }
}

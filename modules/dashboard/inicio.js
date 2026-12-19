const onHome=()=>location.pathname==='/site/' && /^#\/?(?:\?.*)?$/.test(location.hash);
Qook.screen(onHome,({signal,listen,onExit,every,later,css,identity})=>{

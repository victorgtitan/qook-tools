const wide=matchMedia('(min-width: 960px)');
const outlines={
'Início':'M3 11l9-8 9 8M5 10v11h5v-7h4v7h5V10',
'Clientes':'M14 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M8 3a4 4 0 1 0 .1 0M16 4q6 3 0 7M17 14q5 1 5 6',
'Compras':'M4 7h16l1 14H3L4 7M8 10V6a4 4 0 0 1 8 0v4',
'Conta digital':'M21 9V6H5a2 2 0 0 1 0-4h13v4M3 4v15h18v-9h-7v5h7',
'Downloads':'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5',
'Estoque':'M3 4h18v6H3zM3 14h18v6H3zM7 7h2M7 17h2',
'Eventos':'M3 5h18v16H3zM7 3v5m10-5v5M3 11h18M7 16h3',
'Financeiro':'M12 2v20m5-16H9a3 3 0 1 0 0 6h6a3 3 0 1 1 0 6H6',
'Fornecedores':'M3 21V6h12v15m0-11h6v11M1 21h22M7 10h4m-4 4h4m-4 4h4',
'Nota fiscal':'M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6m-6 4h6',
'Produtos':'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M8 4l9 5',
'Relatórios gerais':'M3 19V5m0 14h18M6 14l5-5 4 3 6-8m-5 0h5v5',
'Vendas':'M2 3h3l3 13h11l3-10H6M9 20a1 1 0 1 0 .1 0M18 20a1 1 0 1 0 .1 0',
'Configurações':'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h4m4 0h10M8 4h4v4H8zM14 10h4v4h-4zM7 16h4v4H7z',
'Delivery/Encomendas':'M2 17V5h12v12H8m6-9h4l4 5v4h-2m-6 0h2M6 15a2 2 0 1 0 .1 0M18 15a2 2 0 1 0 .1 0',
'Produção simplificada':'M3 20V9l6 4V9l6 4 1-10h4l1 17zM7 17h2m4 0h2',
'Claud.IA':'M10 3l2 7 7 2-7 2-2 7-2-7-6-2 6-2zM19 2v6m-3-3h6'
};
const title=a=>a.textContent.replace(/[\ue000-\uf8ff]/g,'').replace(/\s+/g,' ').trim();
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function matchesMenu(items,term){
 const words=fold(term).trim().split(/\s+/);
 return items.filter(x=>words.every(w=>x.search.includes(w)));
}
function tree(ul,path=[]){
 const result=[];
 for(const li of ul.children){
  const a=li.querySelector(':scope > a');
  if(!a||li.matches('[hidden],.ng-hide')||a.matches('[hidden],.ng-hide'))continue;
  const name=title(a),names=[...path,name],sub=li.querySelector(':scope > ul');
  if(!name)continue;
  const children=sub?tree(sub,names):[];
  const route=a.getAttribute('href')?.match(/#\/[\w-]+$/)?.[0];
  const id=route||(sub?'menu:'+names.join(' / '):'action:'+JSON.stringify(names));
  result.push({name,a,id,route,children,path,search:fold(names.join(' ')+' '+(route||''))});
 }
 return result;
}
const flatten=items=>items.flatMap(x=>[x,...flatten(x.children)]);
const storage='qook.nav.v1';
function mountNav(root){
 const parent=root.parentElement,nav=document.createElement('nav');
 nav.className='qn';nav.setAttribute('aria-label','Navegação Qook');
 nav.innerHTML='<div class="qn-main"><label><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input type="search" autocomplete="off" placeholder="Buscar tela" aria-label="Buscar tela"></label><div class="qn-list"></div></div><div class="qn-side" hidden><div class="qn-head"><strong></strong><button type="button" aria-label="Fechar lista">×</button></div><input class="qn-filter" type="search" autocomplete="off" placeholder="Filtrar neste menu" aria-label="Filtrar neste menu"><div class="qn-list"></div></div>';
 const input=nav.querySelector('input'),[main,list]=nav.querySelectorAll('.qn-list'),side=list.parentElement;
 const localSearch=side.querySelector('.qn-filter');
 if(side.showPopover)side.popover='manual';
 function position(){
  if(side.hidden)return;
  const anchor=((active&&anchorButton?.isConnected&&anchorButton)||main.querySelector('[aria-expanded=true]')||input).getBoundingClientRect();
  const edge=nav.getBoundingClientRect();
  side.style.left=Math.round(edge.right+9)+'px';
  side.style.top=Math.max(8,edge.top+4,Math.min(anchor.top-4,innerHeight-side.offsetHeight-12))+'px';
 }
 function outside(e){if(e.button===0&&!side.hidden&&!nav.contains(e.target))close()}
 document.addEventListener('pointerdown',outside,true);
 main.addEventListener('scroll',position);
 let opening,leaving,hovered=false,anchorButton;
 function cancel(){clearTimeout(opening);clearTimeout(leaving)}
 function select(id,button,byMouse){
  if(active!==id)localSearch.value='';
  cancel();hovered=byMouse;active=id;anchorButton=button;
  for(const el of main.querySelectorAll('[aria-expanded]'))el.setAttribute('aria-expanded',String(el.dataset.group===active));
  results();
 }
 nav.onpointerenter=()=>clearTimeout(leaving);
 nav.onpointerleave=e=>{
  if(e.pointerType!=='mouse')return;
  cancel();
  if(hovered)leaving=setTimeout(()=>{if(hovered)close()},260);
 };
 side.onpointerenter=cancel;
 localSearch.onfocus=()=>{cancel();hovered=false};
 localSearch.oninput=results;
 let groups=[],items=[],leaves=[],active='',fav=[];
 const read=()=>{try{return JSON.parse(localStorage.getItem(storage))||{}}catch{return {}}};
 const node=(el,tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;el.append(n);return n};
 function toggle(x){
  const data=read();
  fav=fav.some(v=>v[0]===x.id)?fav.filter(v=>v[0]!==x.id):[[x.id,x.name],...fav];
  try{localStorage.setItem(storage,JSON.stringify({...data,fav}))}catch{}
  paint();
 }
 function row(host,x,context=false){
  const wrap=node(host,'div','','qn-row');
  const btn=node(wrap,x.route&&!x.children.length?'a':'button','','qn-go');
  if(btn.tagName==='A')btn.href=x.a.href;
  else btn.type='button';
  if(x.children.length){
   btn.dataset.group=x.id;
   btn.setAttribute('aria-expanded',String(active===x.id));
   wrap.onpointerenter=e=>{
    if(e.pointerType!=='mouse'||e.buttons||input.value.trim()||active===x.id)return;
    cancel();
    opening=setTimeout(()=>{if(btn.isConnected&&wrap.matches(':hover')&&!input.value.trim())select(x.id,btn,true)},90);
   };
   wrap.onpointerleave=()=>clearTimeout(opening);
  }
  if(x.route===location.hash)btn.setAttribute('aria-current','page');
  if(host===main&&outlines[x.name])btn.innerHTML='<svg viewBox="0 0 24 24"><path d="'+outlines[x.name]+'"/></svg>';
  const text=node(btn,'span',x.name);
  if(context&&x.path.length)node(text,'small',x.path.join(' / '));
  if(x.children.length)node(btn,'b','›');
  btn.onclick=e=>{
   if(btn.tagName==='A'){
    if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
   }
   if(x.children.length){input.value='';select(active===x.id&&!hovered?'':x.id,btn,false);return}
   close();x.a.click();
  };
  const pinned=fav.some(v=>v[0]===x.id);
  const star=node(wrap,'button',pinned?'★':'☆','qn-star');star.type='button';
  star.title=(pinned?'Remover dos favoritos · ':'Favoritar · ')+x.name;
  star.setAttribute('aria-label',star.title);star.setAttribute('aria-pressed',String(pinned));
  star.onclick=()=>toggle(x);
 }
 function paint(){
  const scroll=main.scrollTop;
  main.replaceChildren();
  const pins=fav.map(([id])=>items.find(x=>x.id===id)).filter(Boolean);
  node(main,'h6','Favoritos');
  for(const x of pins)row(main,x);
  if(!pins.length)node(main,'p','Use ☆ para fixar uma tela.');
  node(main,'h6','Módulos');
  for(const x of groups)row(main,x);
  main.scrollTop=scroll;
  results();
 }
 let reveal,lastPanel;
 function results(){
  const term=input.value.trim(),group=groups.find(x=>x.id===active);
  side.hidden=!term&&!group;
  if(side.hidden)side.hidePopover?.();
  list.replaceChildren();list.scrollTop=0;
  if(side.hidden){lastPanel=null;reveal?.cancel();return}
  if(side.showPopover&&!side.matches(":popover-open"))side.showPopover();
  const candidates=term?matchesMenu(leaves,term):leaves.filter(x=>x.path[0]===group.name);
  const found=matchesMenu(candidates,localSearch.value);
  side.querySelector('strong').textContent=term?'Resultados · '+found.length:group.name;
  if(!found.length)node(list,'p','Nenhuma tela encontrada.');
  const sections=new Map([['',[]]]);
  for(const x of found){
   const section=term?'':x.path.slice(1).join(' / ');
   if(!sections.has(section))sections.set(section,[]);
   sections.get(section).push(x);
  }
  for(const [section,entries] of sections){
   if(!entries.length)continue;
   const container=section?node(list,'section','','qn-subgroup'):list;
   if(section)node(container,'h6',section);
   const grid=node(container,'div','','qn-grid');
   for(const x of entries)row(grid,x,!!term);
  }
  if(term||localSearch.value.trim())list.querySelector('.qn-row')?.classList.add('qn-enter-target');
  for(const sectionGrid of list.querySelectorAll('.qn-grid')){
   sectionGrid.style.gridTemplateRows='repeat('+Math.ceil(sectionGrid.children.length/2)+',auto)';
  }
  position();
  const panel=term?'search':active;
  if(panel!==lastPanel){
   lastPanel=panel;
   reveal?.cancel();
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    reveal=side.animate([{opacity:0,filter:'blur(4px)'},{opacity:1,filter:'blur(0px)'}],{duration:145,easing:'ease-out'});
  }
 }
 function close(){input.value='';localSearch.value='';select('',null,false)}
 input.oninput=()=>select('',null,false);
 nav.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();close();input.focus()}
  if((e.target===input||e.target===localSearch)&&e.key==='Enter'&&!e.isComposing){e.preventDefault();list.querySelector('.qn-go')?.click()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   const buttons=[...((e.target===input||e.target===localSearch)?list:e.target.closest('.qn-list')||list).querySelectorAll('.qn-go')];
   const next=buttons[buttons.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)];
   if(next){e.preventDefault();next.focus()}
  }
 };
 side.querySelector('button').onclick=()=>{close();input.focus()};
 function sync(){
  groups=tree(root);items=flatten(groups);leaves=items.filter(x=>!x.children.length);
  const data=read();fav=Array.isArray(data.fav)?data.fav.filter(Array.isArray):[];
  parent.classList.toggle('qn-ready',groups.length>0);
  document.body.classList.toggle('qn-live',groups.length>0);
  paint();
 }
 parent.prepend(nav);
 const fit=()=>{nav.style.setProperty("--qn-top",Math.max(0,nav.getBoundingClientRect().top)+"px");position()};
 window.addEventListener("resize",fit);
 const observer=new MutationObserver(sync);
 observer.observe(root,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['href','hidden']});
 window.addEventListener('hashchange',close);
 sync();fit();
 return ()=>{cancel();observer.disconnect();document.removeEventListener("pointerdown",outside,true);window.removeEventListener("resize",fit);window.removeEventListener('hashchange',close);nav.remove();parent.classList.remove('qn-ready');document.body.classList.remove('qn-live')};
}
let current,dispose;
function connect(){
 const root=wide.matches&&!document.body.classList.contains('sidebar_mini')?document.querySelector('#sidebar_main .menu_section > ul'):null;
 if(current===root)return;
 dispose?.();current=root;dispose=root?mountNav(root):null;
}
const watch=new MutationObserver(()=>{if(wide.matches&&!document.body.classList.contains("sidebar_mini")&&!current?.isConnected)connect()});
watch.observe(document.body,{subtree:true,childList:true});
new MutationObserver(connect).observe(document.body,{attributes:true,attributeFilter:['class']});
wide.addEventListener('change',connect);
connect();

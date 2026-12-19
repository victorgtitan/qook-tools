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
function icons(){
 for(const link of document.querySelectorAll('#sidebar_main .menu_section>ul>li>a')){
 const icon=link.querySelector('.menu_icon'),path=outlines[title(link)];
 if(!icon||!path||icon.querySelector('svg'))continue;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(svg.namespaceURI,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');p.setAttribute('d',path);p.style.cssText='stroke:inherit!important;fill:none!important;stroke-width:1.8!important';svg.style.filter='brightness(1.15)';svg.append(p);icon.append(svg);
 }
}
function dvNav(){
 const side=document.querySelector('#sidebar_main .menu_section'),root=side?.querySelector(':scope > ul');
 if(!root)return;
 if(!wide.matches){root.querySelector(':scope > .dv-pins')?.remove();return}
 const home=Array.from(root.children).find(li=>{const a=li.querySelector(':scope > a');return a&&collator.compare(title(a),'Inicio')===0});
 const old=root.querySelector(':scope > .dv-pins');
 if(old){if(home&&home.nextElementSibling!==old)home.after(old);return}
 const box=qxNode(root,'li',null,'dv-pins');if(home)home.after(box);else root.prepend(box);
 qxNode(box,'style',`.dv-pins{padding:4px 12px 8px!important;border-bottom:1px solid var(--qook-hover)!important;margin-bottom:5px!important}
 .sidebar_mini .dv-pins{display:none!important}
 .dv-pins section>div,.dv-pins .dv-nav{display:flex;align-items:center;padding:0;gap:2px}
 .dv-pins section>div:has(.qm-open),.dv-pins section>div:hover{background:var(--qook-selected);border-radius:8px}
 .dv-pins section button{background:transparent;color:#e5eeed;margin:0;text-align:left;font:500 15px/1.3 "Segoe UI";padding:7px 5px;overflow-wrap:anywhere;flex:1}
 .dv-pins section button:last-child{order:-1;flex:0 0 32px;color:var(--qook-light);text-align:center;font-size:17px}
 .dv-pins small{display:block;color:var(--qook-light);padding:6px 8px;font:600 12px "Segoe UI"}
 .dv-pins .dv-nav{margin-top:5px}.dv-pins .dv-nav button{margin:0}
 .dv-pins [hidden]{display:none!important}`);
 const pins=qxNode(box,'section'),nav=qxNode(box,'div',null,'dv-nav'),list=qxNode(box,'section'),key='qook.nav.v1';
 let data={fav:[],recent:[]};try{data=JSON.parse(localStorage.getItem(key))||data}catch{}
 const save=()=>localStorage.setItem(key,JSON.stringify(data));
 const read=a=>a.getAttribute('href')?.match(/#\/[\w-]+$/)?.[0];
 const starCSS=qxNode(box,'style',`
 #sidebar_main .dv-star{display:none}
 @media(min-width:960px){
 body:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section li:has(>button.dv-star){position:relative!important}
 body:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section>ul>li:has(>button.dv-star)>a{padding-right:53px!important}
 body:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section ul.qm-fly:popover-open li:has(>button.dv-star)>a{padding-right:33px!important}
 body:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section button.dv-star{display:grid;place-items:center;position:absolute;top:50%;transform:translateY(-50%);right:2px;width:28px;height:28px;background:transparent;color:#a4b6b4;font:19px/1 "Segoe UI Symbol";border:0;border-radius:6px;padding:0;cursor:pointer;z-index:2}
 body:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section>ul>li>button.dv-star{right:30px}
 body:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section button.dv-star[aria-pressed=true]{color:var(--qook-light)}
 body:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section button.dv-star:is(:hover,:focus-visible){background:var(--qook-hover);color:white}
 }`);
 function mark(){
 for(const a of root.querySelectorAll('li > a')){
 const li=a.parentElement,top=li.parentElement===root,name=title(a),path=read(a);
 const names=[];for(let p=li;p&&p!==root;p=p.parentElement?.closest('li')){const link=p.querySelector(':scope > a');if(link)names.unshift(title(link));if(p.parentElement===root)break}
 const id=path||(top?(name&&collator.compare(name,'Inicio')!==0?'menu:'+name:null):(!li.querySelector(':scope > ul')?'action:'+JSON.stringify(names):null));
 let star=li.querySelector(':scope > button.dv-star');
 if(!id||!name){star?.remove();continue}
 const label=path||!top?name:'Menu · '+name;
 const on=data.fav.some(r=>r[0]===id);
 if(!star){star=qxNode(li,'button',null,'dv-star');star.type='button'}
 if(star.dataset.pin===id&&star.getAttribute('aria-pressed')===String(on)&&star.dataset.label===label)continue;
 star.dataset.pin=id;star.dataset.label=label;star.textContent=on?'★':'☆';
 star.setAttribute('aria-pressed',String(on));star.title=(on?'Desfavoritar ':'Favoritar ')+label;star.setAttribute('aria-label',star.title);
 star.onclick=e=>{e.preventDefault();e.stopPropagation();cancelHover();data.fav=on?data.fav.filter(r=>r[0]!==id):[[id,label],...data.fav];save();paint();mark()};
 }
 }
 box.refreshStars=mark;
 function jump(path,anchor){
 list.hidden=true;toggle.textContent='Recentes ▸';toggle.setAttribute('aria-expanded','false');
 if(path.startsWith('action:')){const names=JSON.parse(path.slice(7));const search=()=>Array.from(root.querySelectorAll('button.dv-star')).find(b=>b.dataset.pin===path)?.parentElement.querySelector(':scope > a');const found=search();if(found){found.click();return}jump('menu:'+names[0],anchor);let tries=0;const wait=setInterval(()=>{const target=search();if(target||++tries>25){clearInterval(wait);if(target&&active&&active.panel.contains(target))target.click()}},80);return}if(!path.startsWith('menu:')){location.hash=path;return}
 const link=Array.from(root.querySelectorAll(':scope > li > a')).find(a=>'menu:'+title(a)===path);
 if(link){
   if(active?.link===anchor){cancelHover();position();return}
   close();
   const panel=direct(link.parentElement,'ul');
   if(panel){open(side.closest('#sidebar_main'),anchor||link,panel,link);return}
   pinRequest={link,anchor};
   try{link.click()}finally{pinRequest=null}
 }
 }
 const toggle=control(nav,'Recentes',()=>{list.hidden=!list.hidden;paint()});
 control(nav,'⇤',()=>document.querySelector('#sSwitch_primary')?.click()).title='Alternar menu lateral';
 function paint(){
 if(active&&pins.contains(active.link))close();pins.replaceChildren();list.replaceChildren();
 toggle.textContent='Recentes '+(list.hidden?'▸':'▾');toggle.setAttribute('aria-expanded',String(!list.hidden));
 if(data.fav.length)qxNode(pins,'small','FAVORITOS');
 if(!data.recent.length)qxNode(list,'small','Abra uma opção do menu para favoritar.');
 else if(!data.fav.length)qxNode(list,'small','Clique em ☆ para fixar no topo.');
 for(const [target,rows] of [[pins,[...data.fav].sort((a,b)=>collator.compare(a[1],b[1]))],[list,data.recent]]){
 for(const [path,name] of rows){
 if(!/^#\/[\w-]+$/.test(path)&&!path.startsWith('menu:')&&!path.startsWith('action:'))continue;
 const item=qxNode(target,'div'),has=data.fav.some(r=>r[0]===path);
 const go=control(item,name,()=>jump(path,go));
 if(path.startsWith('menu:')){
   go.setAttribute('aria-expanded','false');
   go.onpointerenter=e=>{if(e.pointerType!=='mouse'||e.buttons)return;cancelHover();opening=setTimeout(()=>{if(go.isConnected&&go.matches(':hover'))jump(path,go)},160)};
   go.onpointerleave=depart;
 }
 const star=control(item,has?'★':'☆',()=>{data.fav=has?data.fav.filter(r=>r[0]!==path):[[path,name],...data.fav];save();paint();mark()});
 star.title=(has?'Remover dos favoritos · ':'Favoritar · ')+name;star.setAttribute('aria-label',star.title);
 }}
 }
 list.hidden=true;paint();
 side._qookRecent?.abort();side._qookRecent=new AbortController();
 side.addEventListener('click',e=>{if(!box.isConnected)return;const a=e.target.closest('a');if(!a||!read(a))return;data.recent=[[read(a),title(a)],...data.recent.filter(r=>r[0]!==read(a))].slice(0,5);save();list.hidden=true;paint()},{capture:true,signal:side._qookRecent.signal})
}


let active=null,serial=0;
const title=a=>a.textContent.replace(/[\ue000-\uf8ff]/g,'').replace(/\s+/g,' ').trim();
const collator=new Intl.Collator('pt-BR',{sensitivity:'base',numeric:true});
const direct=(el,tag)=>el.querySelector(':scope > '+tag);
const normalizeMenu=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function filterMenu(panel,term){
 const words=normalizeMenu(term).trim().split(/\s+/).filter(Boolean);
 const matches=[];
 function visit(ul,path){
   let any=false;
   for(const li of ul.children){
     if(li.classList.contains('qm-search'))continue;
     const a=direct(li,'a'), nested=direct(li,'ul');
     const text=path+' '+(a?normalizeMenu(title(a)):'');
     const visible=nested?visit(nested,text):!!a&&words.every(word=>text.includes(word));
     li.classList.toggle('qm-filtered',words.length>0&&!visible);
     if(visible&&!nested)matches.push(a);
     any ||= visible;
   }
   return any;
 }
 visit(panel,'');
 return matches;
}
function prepareSearch(menu,count){
 const {panel}=menu;
 if(!menu.search&&count>=8){
   const box=document.createElement('li');
   box.className='qm-search';
   const input=qxNode(box,'input');
   input.type='search';
   input.autocomplete='off';
   input.placeholder='Buscar em '+panel.dataset.qmTitle;
   input.setAttribute('aria-label',input.placeholder);
   const empty=qxNode(box,'span','Nenhuma opção encontrada');
   empty.setAttribute('role','status');
   empty.hidden=true;
   panel.prepend(box);
   menu.search=input;
   menu.apply=()=>{
     const matches=filterMenu(panel,input.value);
     empty.hidden=!input.value.trim()||matches.length>0;
     panel.scrollTop=0;
     position();
     return matches;
   };
   input.oninput=menu.apply;
 }
 if(menu.search?.value)menu.apply();
}
function arrange(){icons();dvNav();document.querySelector('.dv-pins')?.refreshStars?.();
 const side=document.getElementById('sidebar_main');
 if(!side||!wide.matches)return;
 if(!active)return;
 const panel=active.panel;
 const count=panel.querySelectorAll('li > a').length;
 prepareSearch(active,count);
 const free=innerWidth-side.getBoundingClientRect().right-42;
 const n=Math.min(Math.max(1,Math.floor(free/295)),count>26?3:count>13?2:1);
 panel.style.setProperty('--qm-cols',n);
 panel.style.setProperty('--qm-size',(n===1?350:330*n)+'px');
 position();
}
let frame=0;
function plan(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;arrange()})}
new MutationObserver(changes=>{
 if(changes.some(c=>c.target.closest?.('#sidebar_main')||Array.from(c.addedNodes).some(n=>n.id==='sidebar_main'||n.querySelector?.('#sidebar_main'))))plan();
}).observe(document.body,{childList:true,subtree:true});
window.addEventListener('resize',plan);
window.addEventListener('hashchange',plan);
plan();
document.addEventListener('click',e=>{
 if(!active||!active.panel.contains(e.target))return;
 const a=e.target.closest('a'),li=a?.closest('li');
 if(li&&direct(li,'ul')){e.preventDefault();e.stopImmediatePropagation()}
},true);

let opening,leaving,pinRequest=null;
const topLink='#sidebar_main .menu_section>ul>li>a';
function cancelHover(){clearTimeout(opening);clearTimeout(leaving)}
function depart(){
 cancelHover();
 if(active&&active.search!==document.activeElement)leaving=setTimeout(()=>{if(active&&!active.panel.matches(':hover')&&!active.link.matches(':hover'))close()},300);
}
document.addEventListener('pointerover',e=>{
 if(e.pointerType!=='mouse'||!wide.matches||e.buttons)return;
 if(active?.panel.contains(e.target)){cancelHover();return}
 const link=e.target.closest?.(topLink);
 if(!link)return;
 if(link.contains(e.relatedTarget))return;
 cancelHover();
 if(active?.link===link)return;
 opening=setTimeout(()=>{
 if(!link.isConnected||!link.matches(':hover'))return;
 const panel=direct(link.parentElement,'ul');
 close();
 if(panel)open(link.closest('#sidebar_main'),link,panel);
 },130);
},true);
document.addEventListener('pointerout',e=>{
 if(e.pointerType!=='mouse')return;
 const from=e.target.closest?.(topLink);
 if((from&&!from.contains(e.relatedTarget))||(active?.panel.contains(e.target)&&!active.panel.contains(e.relatedTarget)))depart();
},true);
window.addEventListener('blur',()=>close());
function close(){
 cancelHover();
 serial++;
 if(!active)return;
 const {panel,link,ro,old,search}=active;
 active=null;ro.disconnect();
 search?.parentElement?.remove();
 panel.querySelectorAll('.qm-filtered').forEach(li=>li.classList.remove('qm-filtered'));
 if(panel.matches(':popover-open'))panel.hidePopover();
 panel.removeAttribute('popover');panel.classList.remove('qm-fly');
 link.classList.remove('qm-open');
 if(old===null)link.removeAttribute('aria-expanded');else link.setAttribute('aria-expanded',old);
}
function position(){
 if(!active)return;
 const {side,link,panel}=active;
 const edge=side.getBoundingClientRect(),r=link.getBoundingClientRect();
 if(!wide.matches||!link.isConnected||!panel.isConnected||edge.right<1||r.bottom<0||r.top>innerHeight){close();return}
 panel.style.setProperty('--qm-x',Math.round(edge.right+9)+'px');
 panel.style.setProperty('--qm-y',Math.round(Math.max(62,Math.min(r.top-(link.tagName==="BUTTON"?0:10),innerHeight-panel.offsetHeight-16)))+'px');
}
function open(side,link,panel,source=link){
 if(!panel||panel.hasAttribute('popover')||!wide.matches)return;
 const ro=new ResizeObserver(position);
 active={side,link,panel,ro,old:link.getAttribute('aria-expanded')};
 panel.classList.add('qm-fly','qm-park');
 panel.dataset.qmTitle=title(source);
 panel.setAttribute('popover','manual');
 panel.style.setProperty('--qm-x','230px');panel.style.setProperty('--qm-y','65px');
 link.classList.add('qm-open');link.setAttribute('aria-expanded','true');
 try{panel.showPopover();arrange();if(active)ro.observe(panel)}catch{close();panel.classList.remove('qm-park')}
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a'),side=a?.closest('#sidebar_main');
 if(!side||!wide.matches||e.ctrlKey||e.metaKey||e.shiftKey)return;
 const li=a.closest('li');
 if(!li||li.parentElement.closest('li')?.closest('#sidebar_main'))return;
 const anchor=pinRequest?.link===a&&pinRequest.anchor||a;const same=active?.link===anchor;if(same&&e.detail>0&&a.matches(":hover")){e.preventDefault();e.stopImmediatePropagation();return}
 close();
 const find=()=>li.querySelector(':scope > ul');
 const panel=find();
 if(panel&&!panel.hasAttribute('popover')){
   e.preventDefault();e.stopImmediatePropagation();
   if(!same)open(side,anchor,panel,a);
 }else if(!panel){
   const id=serial;
   let tries=0;
   function check(){
     if(serial!==id||!li.isConnected)return;
     if(find())open(side,anchor,find(),a);else if(++tries<20)setTimeout(check,50);
   }
   setTimeout(check,0);
 }
},true);
document.addEventListener('pointerdown',e=>{
 if(active&&!active.panel.contains(e.target)&&!active.link.contains(e.target))close();
},true);
document.addEventListener('click',e=>{
 if(!active||!active.panel.contains(e.target))return;
 const a=e.target.closest('a');
 if(!a)return;
 const li=a.closest('li'),current=active;
 setTimeout(()=>{
   if(active===current&&!li.querySelector('ul')&&!/[\ue5c5\ue313\ue315]/.test(a.textContent))close();
 },100);
},true);
document.addEventListener('keydown',e=>{
 if(!active||e.isComposing)return;
 if(e.target===active.search){
   if(e.key==='Enter'){
     e.preventDefault();e.stopPropagation();
     active.apply().find(a=>a.getClientRects().length&&a.getAttribute('aria-disabled')!=='true')?.click();
     return;
   }
   if(e.key==='Escape'&&active.search.value){
     e.preventDefault();e.stopPropagation();
     active.search.value='';active.apply();return;
   }
 }
 if(active&&e.key==='Escape'){const a=active.link;e.preventDefault();e.stopPropagation();close();a.focus()}
},true);
window.addEventListener('resize',position);
window.addEventListener('hashchange',close);
document.addEventListener('scroll',e=>{if(active&&active.side.contains(e.target)&&!active.panel.contains(e.target))position()},true);
wide.addEventListener('change',()=>{close();plan();document.querySelectorAll('.qm-park').forEach(p=>p.classList.remove('qm-park'))});

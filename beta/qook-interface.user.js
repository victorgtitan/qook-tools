// ==UserScript==
// @name         Qook Interface [Beta]
// @namespace    qook.cloudfy.beta
// @version      2.1.3
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @noframes
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-interface.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-interface.user.js
// ==/UserScript==

// Gerado a partir de core/ e modules/. Edite os arquivos de origem.
(()=>{
'use strict';
if(window.top!==window.self)return;
// Um registro por aba, inclusive com vários pacotes instalados.
function runtime() {
  const symbol=Symbol.for('qook.core.v1');
  if(window[symbol]) return window[symbol];
  const tasks=new Set();
  const route=()=>location.hash.split(/[?&]/)[0].replace(/^#\/?/,'').split('/')[0].toUpperCase();
  function identity(){
    try {
      const ng=window.angular;
      const app=ng?.element(document.body).injector()?.get('FacAppParameter');
      const user=app?.getUser(), b=user?.CompanyBranch;
      if(b?.CompanyNumber!=null && b.BranchNumber!=null)
        return [user.UserNr,b.CompanyNumber,b.BranchNumber].join('/');
    } catch {}
    return document.querySelector('#header_main [title="Empresa"]')?.textContent.trim()||'';
  }
  function refresh(){
    for(const update of tasks) {
      try {update();} catch(error){console.error('[Qook Core]',error);}
    }
  }
  function poll(test,fn,interval) {
    let timer;
    function update(){
      if(test(route())) {
        if(timer==null) timer=setInterval(fn,interval);
      } else if(timer!=null) {
        clearInterval(timer);
        timer=null;
        fn(); // última passagem para desmontar os componentes da tela anterior
      }
    }
    tasks.add(update);
    update();
  }
  function screen(test,mount){
    let current,stop;
    function update(){
      const next=test(route())?identity():null;
      if(next===current) return;
      stop?.();
      current=next;
      if(next===null) return;
      const controller=new AbortController(), signal=controller.signal;
      const onExit=fn=>signal.addEventListener('abort',fn,{once:true});
      stop=()=>controller.abort();
      const listen=(target,event,fn,capture=false)=>target.addEventListener(event,fn,{capture,signal});
      const every=(fn,ms)=>{const timer=setInterval(fn,ms);onExit(()=>clearInterval(timer));};
      const later=(fn,ms)=>setTimeout(()=>{if(!signal.aborted)fn();},ms);
      const css=text=>{
        const node=document.createElement('style');
        node.textContent=text;
        document.head.append(node);
        onExit(()=>node.remove());
      };
      try {mount({signal,listen,onExit,every,later,css,identity});}
      catch(error){stop();console.error('[Qook Core]',error);}
    }
    tasks.add(update);
    update();
    // A troca de filial pode ocorrer sem alterar o endereço.
    poll(test,update,1200);
  }
  window.addEventListener('hashchange',refresh);
  window.addEventListener('pageshow',refresh);
  return window[symbol]=Object.freeze({poll,screen,identity});
}
const Qook=runtime();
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
function qxNode(parent,tag,t,cls){
 const e=document.createElement(tag);if(t!=null)e.textContent=t;if(cls)e.className=cls;parent.append(e);return e
}
function control(parent,label,fn){
 const b=qxNode(parent,'button',label,'dv-button');b.type='button';b.onclick=fn;return b
}
// A barra nativa mantém background-color.
function qookPalette(rgb){
  const mix=(base,ratio)=>base.map((v,i)=>Math.round(v+(rgb[i]-v)*ratio));
  const dark=[13,15,19],white=[255,255,255];
  const limit=(color,min,max)=>color.map(v=>Math.max(min,Math.min(max,v)));
  // As cores claras da engrenagem precisam de uma versão legível sobre cartões brancos.
  const luminance=color=>color.reduce((total,n,i)=>{
    const v=n/255;
    return total+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  },0);
  function shade(ratio,ceiling){
    while(ratio>.05&&luminance(mix(dark,ratio))>ceiling)ratio-=.025;
    return mix(dark,ratio);
  }
  return {
    theme:rgb,
    contrast:luminance(rgb)>.179?[0,0,0]:white,
    black:mix(dark,.055),
    panel:mix([24,27,32],.065),
    hover:mix([33,36,41],.10),
    selected:shade(.32,.055),
    line:mix([47,51,57],.16),
    light:limit(mix(white,.40),158,255),
    bright:limit(mix(white,.57),124,255),
    muted:mix([198,204,212],.13),
    ink:mix([29,33,40],.07),
    text:mix([66,74,84],.09),
    accent:shade(.84,.112),
    chart:shade(1,.25),
    tint:mix(white,.13),
    soft:mix(white,.06),
    edge:mix([233,235,238],.05),
    canvas:mix([248,249,250],.022)
  };
}
function syncQookTheme(){
  const key=Symbol.for('qook.theme.v1');
  if(window[key])return;
  const root=document.documentElement;
  if(!root.style)return;
  let prior='',header,frame=0;
  function update(){
    frame=0;
    const next=document.getElementById('header_main');
    if(header!==next){
      bar.disconnect();header=next;
      if(header)bar.observe(header,{attributes:true,attributeFilter:['class','style']});
    }
    const bg=header&&getComputedStyle(header).backgroundColor;
    const channels=bg?.match(/[\d.]+/g)?.map(Number);
    const rgb=channels?.length>=3&&channels[3]!==0?channels.slice(0,3):[96,125,139];
    if(prior===rgb.join())return;
    prior=rgb.join();
    for(const [name,color] of Object.entries(qookPalette(rgb)))
      root.style.setProperty('--qook-'+name,'rgb('+color.join(',')+')');
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(update)}
  const bar=new MutationObserver(schedule);
  const changes=new MutationObserver(schedule);
  changes.observe(root,{attributes:true,attributeFilter:['class']});
  changes.observe(document.body,{attributes:true,attributeFilter:['class','style'],childList:true});
  changes.observe(document.head,{childList:true});
  document.addEventListener('load',e=>{if(e.target?.tagName==='LINK')schedule()},true);
  document.addEventListener('transitionend',e=>{if(e.target===header)schedule()},true);
  window.addEventListener('hashchange',schedule);
  window.addEventListener('pageshow',schedule);
  window[key]=schedule;
  update();
}
install('qook-interface','beta',mount=>{
mount('cloudfy-menu-lateral',()=>{
syncQookTheme();
const sheet=document.createElement('style');
sheet.textContent=".qn{display:none}\n@media(min-width:960px){\nbody.qn-live{--qn-base:clamp(222px,17vw,256px);--qn-size:var(--qn-base)}\n\nbody.qn-live:not(.sidebar_mini):is(.sidebar_main_active,.sidebar_main_open) #sidebar_main{width:var(--qn-size)!important;transition:none!important;background:white}\nbody.qn-live:not(.sidebar_mini):is(.sidebar_main_active,.sidebar_main_open) #page_content{margin-left:var(--qn-size)!important;transition:none!important}\nbody.qn-live:not(.sidebar_mini):is(.sidebar_main_active,.sidebar_main_open) #header_main{left:var(--qn-size)!important;margin-left:0!important;right:0!important;width:auto!important;transition:none!important}\n#sidebar_main .menu_section.qn-ready{padding:0!important;margin:0!important;width:100%!important}\n#sidebar_main .qn-ready>ul,#sidebar_main .qn [hidden]{display:none!important}\n#sidebar_main .qn-ready>.qn{display:flex;height:calc(100dvh - var(--qn-top,64px));background:white;color:#20354b;font:14px/1.35 \"Segoe UI\",Arial,sans-serif;border-right:1px solid #dae3eb}\n.qn *{box-sizing:border-box}\n.qn-main,.qn-side{display:flex;flex-direction:column;min-width:0}\n.qn-main{flex:0 0 var(--qn-base)}\n.qn .qn-side{position:fixed;inset:auto;margin:0;padding:0;width:min(318px,calc(100vw - var(--qn-base) - 24px));max-height:calc(100dvh - var(--qn-top,64px) - 24px);background:white;color:inherit;border:1px solid #dce5eb;border-radius:12px;box-shadow:0 8px 28px #162f501c,0 2px 6px #162f500a;overflow:hidden;z-index:1200}\n#sidebar_main .qn-main .qn-go>span{font-weight:700}\n#sidebar_main .qn-main h6,.qn-side .qn-head strong{font-weight:750}\n.qn-side::backdrop{background:none;pointer-events:none}\n.qn-side .qn-head{min-height:46px;border-bottom:1px solid #edf1f5}\n.qn-side .qn-list{padding-block:7px}\n.qn-list{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:0 8px 20px}\n.qn label,.qn-head,.qn-row,.qn button{display:flex;align-items:center}\n.qn label{margin:12px;height:38px;flex:none;padding:0 10px;gap:9px;border:1px solid #d6dfe7;background:#f7f9fc;border-radius:7px}\n.qn label:focus-within,.qn button:focus-visible{outline:2px solid var(--qook-accent,#166abd);outline-offset:-2px}\n#sidebar_main .qn input{border:0;background:none;outline:none;min-width:0;width:100%;font:inherit;color:inherit;padding:0}\n.qn svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;color:#58728c}\n.qn h6{font:650 11px/18px \"Segoe UI\",sans-serif;letter-spacing:1px;text-transform:uppercase;color:#607389;margin:13px 10px 5px}\n.qn h6:first-child{margin-top:4px}\n.qn p{color:#66798c;margin:7px 10px;font-size:13px}\n.qn-head{justify-content:space-between;min-height:62px;padding:0 12px 0 18px;font-size:16px}\n#sidebar_main .qn button{background:none;border:0;cursor:pointer;text-align:left;color:inherit;font:inherit;padding:0 9px;min-height:38px;border-radius:6px}\n.qn .qn-go{flex:1;gap:10px;min-width:0;overflow-wrap:anywhere}\n.qn .qn-go b{margin-left:auto;font-size:19px;font-weight:400}\n.qn small{display:block;font-size:11px;color:#627589}\n.qn-row{border-radius:6px;margin-bottom:2px}\n.qn-row:hover{background:#edf3f8}\n.qn-row:has([aria-expanded=true]),.qn-row:has([aria-current]){background:color-mix(in srgb,var(--qook-accent,#166abd) 10%,white);box-shadow:inset 3px 0 var(--qook-accent,#166abd);font-weight:600}\n#sidebar_main .qn .qn-star,#sidebar_main .qn-head button{font-size:18px;color:#8395a7;justify-content:center;width:30px;padding:0}\n#sidebar_main .qn .qn-star[aria-pressed=true]{color:#bf7500}\n#sidebar_main .qn .qn-star:hover,#sidebar_main .qn-head button:hover{background:#e0eaf4;color:#124c80}\n}";
document.head.append(sheet);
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
 nav.innerHTML='<div class="qn-main"><label><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input type="search" autocomplete="off" placeholder="Buscar tela" aria-label="Buscar tela"></label><div class="qn-list"></div></div><div class="qn-side" hidden><div class="qn-head"><strong></strong><button type="button" aria-label="Fechar lista">×</button></div><div class="qn-list"></div></div>';
 const input=nav.querySelector('input'),[main,list]=nav.querySelectorAll('.qn-list'),side=list.parentElement;
 if(side.showPopover)side.popover='manual';
 function position(){
  if(side.hidden)return;
  const anchor=((active&&anchorButton?.isConnected&&anchorButton)||main.querySelector('[aria-expanded=true]')||input).getBoundingClientRect();
  const edge=nav.getBoundingClientRect();
  side.style.left=Math.round(edge.right+9)+'px';
  side.style.top=Math.max(8,edge.top+4,Math.min(anchor.top-4,innerHeight-side.offsetHeight-12))+'px';
 }
 function outside(e){if(!side.hidden&&!nav.contains(e.target))close()}
 document.addEventListener('pointerdown',outside,true);
 main.addEventListener('scroll',position);
 let opening,leaving,hovered=false,anchorButton;
 function cancel(){clearTimeout(opening);clearTimeout(leaving)}
 function select(id,button,byMouse){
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
  const wrap=node(host,'div','','qn-row'),btn=node(wrap,'button','','qn-go');
  btn.type='button';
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
  btn.onclick=()=>{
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
  const found=term?matchesMenu(leaves,term):leaves.filter(x=>x.path[0]===group.name);
  side.querySelector('strong').textContent=term?'Resultados · '+found.length:group.name;
  if(!found.length)node(list,'p','Nenhuma tela encontrada.');
  let previous='';
  for(const x of found){
   const section=x.path.slice(1).join(' / ');
   if(!term&&section!==previous){if(section)node(list,'h6',section);previous=section}
   row(list,x,!!term);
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
 function close(){input.value='';select('',null,false)}
 input.oninput=()=>select('',null,false);
 nav.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();close();input.focus()}
  if(e.target===input&&e.key==='Enter'){e.preventDefault();list.querySelector('.qn-go')?.click()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   const buttons=[...(e.target===input?list:e.target.closest('.qn-list')||list).querySelectorAll('.qn-go')];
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
});
mount('cloudfy-linhas-por-pagina',()=>{
  'use strict';

  // Adicione o código ou a URL da tela, salve no Tampermonkey e dê F5.
  const TELAS = [
    'H02SF0101R', // Praças de terminais, incluindo auditoria e seleção personalizada
    'H02SF0103A',
    'H02SF0109H',
    'H02SF0201E',
    'H02SF0102B', // Manutenção de produtos
    'H02SF0101A', // Manutenção de caixas
    'H02SF0103P' // Alterar produtos em lote

  ];

  const OPCOES = ['50', '75', '100', '200', '500', '1000', '10000'];
  const PADRAO = OPCOES[0];
  const CODIGO_TELA = /\bH\d{2}[A-Z]{2}\d{4}[A-Z0-9]*\b/i;
  const codigoTela = value => value.match(CODIGO_TELA)?.[0].toUpperCase();
  const telasAtivas = new Set(TELAS.map(codigoTela).filter(Boolean));
  const grades = new WeakMap();

  function localizarGrade(elemento, angular) {
    for (let node = elemento.parentElement; node; node = node.parentElement) {
      const scope = angular.element(node).isolateScope();
      if (Array.isArray(scope?.PageSizeDP) && scope.sknFields &&
          typeof scope.ReloadPagination === 'function') {
        return { node, scope };
      }
    }
    return null;
  }

  function criarSeletor(node, scope, angular) {
    const injector = angular.element(node).injector();
    const toolbar = node.querySelector('.comToolBar');
    if (!injector || !toolbar) return;

    const anterior = grades.get(scope);
    anterior?.campoScope.$destroy();
    const campoScope = scope.$new();
    const slot = document.createElement('div');
    slot.className = 'qook-linhas-por-pagina uk-width-large-2-10 uk-width-small-10-10';
    const busca = node.querySelector('[ng-model="sknFilterField.$"]');
    let linha = busca?.closest('.uk-grid');
    let antes = null;

    if (linha) {
      antes = busca;
      while (antes.parentElement !== linha) antes = antes.parentElement;
    } else {
      linha = document.createElement('div');
      linha.className = 'uk-grid uk-grid-medium';
      toolbar.after(linha);
      campoScope.$on('$destroy', () => linha.remove());
    }

    linha.insertBefore(slot, antes);
    grades.set(scope, { slot, campoScope });
    campoScope.$on('$destroy', () => slot.remove());
    campoScope.opcoesPaginacao = OPCOES.map(valor => ({
      Size: valor, Label: Number(valor).toLocaleString('pt-BR'),
    }));

    const combo = document.createElement('com-combo-box');
    for (const [nome, valor] of Object.entries({
      'skn-field': 'sknFields.CBXPageSize',
      'skn-label-field': 'Linhas por página',
      'skn-code-field': 'Size',
      'skn-desc-field': 'Label',
      'skn-data-provider': 'opcoesPaginacao',
      'skn-translate': 'false',
      'skn-size': '10',
    })) combo.setAttribute(nome, valor);
    slot.append(combo);

    campoScope.$evalAsync(() => {
      if (campoScope.$$destroyed || !slot.isConnected) return;
      // A grade reage a este campo e volta à primeira página.
      const atual = String(scope.sknFields.CBXPageSize ?? '');
      scope.sknFields.CBXPageSize = anterior && OPCOES.includes(atual) ? atual : PADRAO;
      injector.get('$compile')(combo)(campoScope);
    });
  }

  function atualizarGrades() {
    const angular = window.angular;
    if (!angular || !telasAtivas.has(codigoTela(location.hash))) return;

    for (const elemento of document.querySelectorAll('[ng-bind="CurrentPageString"], .qook-native-audit .comToolBar, [skn-id="Picker.Grid"] .comToolBar')) {
      if (elemento.closest('.ng-hide')) continue;
      const grade = localizarGrade(elemento, angular);
      if (!grade || grade.scope.$$destroyed || grades.get(grade.scope)?.slot.isConnected) continue;
      criarSeletor(grade.node, grade.scope, angular);
    }
  }

  atualizarGrades();
  Qook.poll(screen=>telasAtivas.has(screen), atualizarGrades, 600);
});
mount('cloudfy-grupos-abertos',()=>{
  'use strict';

  const onScreen = () => /^#\/H02SF0102A(?:[/?&]|$)/i.test(location.hash);
  const trees = [
    'ul.fancytree-container', 'ul.dynatree-container', '.jstree',
    '.ztree', '[role="tree"]', 'com-tree', 'com-tree-view'
  ].join(',');
  const expanders = [
    '.fancytree-has-children:not(.fancytree-expanded):not(.fancytree-loading) > .fancytree-expander',
    '.fancytree-lazy:not(.fancytree-expanded):not(.fancytree-loading) > .fancytree-expander',
    '.dynatree-has-children:not(.dynatree-expanded) > .dynatree-expander',
    '.dynatree-lazy:not(.dynatree-expanded) > .dynatree-expander',
    '.jstree-closed > .jstree-ocl', '.jstree-closed > ins.jstree-icon',
    '.switch[class*="_close"]',
    '[role="treeitem"][aria-expanded="false"] > button[aria-expanded="false"]',
    'button[aria-expanded="false"][aria-controls]'
  ].join(',');
  let observer, frame, timeout, current, stopped = false;
  let visited = new WeakSet();

  function finish() {
    observer?.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
    frame = 0;
    document.removeEventListener('pointerdown', manual, true);
    document.removeEventListener('keydown', manual, true);
    document.removeEventListener('click', manual, true);
    stopped = true;
  }
  function manual(event) {
    if (event.isTrusted && event.target.closest?.(trees) && current?.contains(event.target)) finish();
  }
  function expand() {
    frame = 0;
    if (!onScreen() || stopped) return finish();
    const main = document.querySelector('main');
    if (!main) return;
    const tree = [...main.querySelectorAll(trees)].find(t =>
      t.getClientRects().length && !t.closest('[aria-hidden="true"],[role="dialog"]') &&
      t.querySelector(expanders));
    if (!tree) return;
    current = main;
    // Os filhos podem surgir apenas depois que o pai foi expandido.
    const nodes = [...tree.querySelectorAll(expanders)].filter(n =>
      !visited.has(n) && n.getClientRects().length && !n.matches(':disabled,[aria-disabled="true"]'));
    for (const node of nodes.slice(0, 40)) {
      if (!node.isConnected || !onScreen() || stopped) break;
      visited.add(node);
      if (node.matches(expanders)) node.click();
    }
    if (nodes.length) schedule();
  }
  function schedule() {
    if (!frame && !stopped) frame = requestAnimationFrame(expand);
  }
  function enter() {
    finish();
    if (!onScreen()) return;
    stopped = false;
    visited = new WeakSet();
    current = document.querySelector('main');
    document.addEventListener('pointerdown', manual, true);
    document.addEventListener('keydown', manual, true);
    document.addEventListener('click', manual, true);
    observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['class', 'aria-expanded', 'hidden', 'style'] });
    timeout = setTimeout(finish, 30000);
    schedule();
  }
  window.addEventListener('hashchange', enter);
  enter();
});
});
})();

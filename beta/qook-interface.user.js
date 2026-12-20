// ==UserScript==
// @name         Qook Interface [Beta]
// @namespace    qook.cloudfy.beta
// @version      2.0.4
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
if(!HTMLElement.prototype.showPopover)return;
syncQookTheme();
const sheet=document.createElement('style');
sheet.textContent="#sidebar_main ul.qm-fly:popover-open{\n position:fixed!important;inset:auto!important;left:var(--qm-x)!important;top:var(--qm-y)!important;\n width:min(350px,calc(100vw - var(--qm-x) - 14px))!important;box-sizing:border-box!important;\n display:block!important;height:auto!important;max-height:calc(100dvh - 86px)!important;\n overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior:contain;scrollbar-width:thin;\n margin:0!important;padding:0 8px 9px!important;border:1px solid #d5e2e5!important;border-radius:15px!important;\n background:#fff!important;color:#1a3241!important;opacity:1!important;visibility:visible!important;\n box-shadow:0 12px 42px #102b4029,0 2px 5px #102b4012!important;transform:none!important;transition:none!important;animation:none!important;\n}\n#sidebar_main ul.qm-fly:popover-open::before{content:attr(data-qm-title);display:block;position:sticky;top:0;background:white;z-index:5;margin:0 4px 6px;border-bottom:1px solid #e1ebed;padding:16px 10px 13px;color:var(--qook-accent);font:650 17px/1.3 \"Segoe UI\",sans-serif}\n#sidebar_main ul.qm-fly:popover-open li{width:auto!important;float:none!important;margin:0!important}\n#sidebar_main ul.qm-fly:popover-open li>a{display:block!important;white-space:normal!important;line-height:1.35!important;font:500 14px/1.38 \"Segoe UI\",sans-serif!important;padding:9px 15px!important;margin:1px 0!important;color:var(--qook-ink)!important;background:white!important;border-radius:8px!important;text-align:left!important}\n#sidebar_main ul.qm-fly:popover-open li>a:is(:hover,:focus-visible),#sidebar_main a.qm-open{background:var(--qook-tint)!important;color:var(--qook-accent)!important}\n#sidebar_main ul.qm-fly:popover-open li>ul{padding-left:12px!important;position:static!important;box-shadow:none!important}\n#sidebar_main ul.qm-fly:popover-open li>ul li>a{font-size:13px!important;padding-left:20px!important}\n#sidebar_main a.qm-open{box-shadow:inset 3px 0 var(--qook-accent)!important}\n@media(min-width:960px){#sidebar_main ul.qm-park:not(:popover-open){display:none!important}}\n@media(min-width:960px){\nbody #sidebar_main,body #sidebar_main :is(.sidebar_main_header,.sidebar_main_header_bg,.menu_section,.scroll-wrapper,.scroll-content,.sidebar_main_swipe){background:#fff!important;color:#34434b!important;border-color:#d7dfe2!important;box-shadow:none!important;scrollbar-color:#d7dfe2 #fff}\nbody #sidebar_main .sidebar_logo{background:#fff!important;border-bottom:1px solid #d7dfe2!important}\nbody #sidebar_main :is(.menu_section,.scroll-content)>ul{padding-top:10px!important;background:transparent!important}\nbody #sidebar_main#sidebar_main li>a{background:transparent!important;color:#34434b!important;border:0!important;transition:background-color .14s,color .14s}\nbody #sidebar_main#sidebar_main li>a :is(span,i),body #sidebar_main#sidebar_main li>a:after{color:inherit!important}\nbody #sidebar_main#sidebar_main li>a :is(.menu_icon,i){color:#526973!important}\nbody #sidebar_main#sidebar_main li>a .menu_title{font:500 14px/1.5 \"Segoe UI\",sans-serif!important;letter-spacing:.05px}\nbody:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section>ul>li>a{margin:3px 9px!important;border-radius:9px!important;padding-left:14px!important;padding-right:10px!important}\nbody #sidebar_main#sidebar_main li>a:is(:hover,:focus-visible){background:#f0f3f5!important;color:#123e55!important}\nbody #sidebar_main#sidebar_main li>a:is(.qm-open,[aria-current=page]),body #sidebar_main#sidebar_main li.current_section>a:not(.qm-fly a){background:#edf3f5!important;color:#254d61!important;box-shadow:inset 3px 0 var(--qook-theme)!important}\nbody #sidebar_main#sidebar_main li>a:is(.qm-open,:hover,[aria-current=page]) :is(i,.menu_icon),body #sidebar_main#sidebar_main .current_section>a .menu_icon{color:var(--qook-theme)!important}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open{background:#fff!important;border-color:#d7dfe2!important;box-shadow:0 18px 46px #142d4030,0 3px 10px #142d4012!important;scrollbar-color:#d7dfe2 #fff}\nbody #sidebar_main ul.qm-fly:popover-open::before{background:var(--qook-theme);color:var(--qook-contrast,#fff);border-color:var(--qook-theme);padding:18px 12px 15px;font-size:18px;letter-spacing:-.3px}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open li>a{color:#263941!important;font-size:14.5px!important}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open li>a:is(:hover,:focus-visible){background:var(--qook-tint)!important;color:var(--qook-accent)!important}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open li>ul{background:transparent!important;border-radius:0!important;border-left:2px solid var(--qook-tint)!important;}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open li>ul li>a{font-size:14.5px!important;font-weight:400!important;color:var(--qook-text)!important}\nbody #sidebar_main#sidebar_main a:focus-visible{outline:2px solid var(--qook-theme);outline-offset:-2px}\n}\n@media(min-width:960px){\nbody:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section>ul>li>a{display:flex!important;align-items:center!important;gap:12px!important;padding:10px 21px 10px 10px!important;box-sizing:border-box!important;min-height:42px}\nbody:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section>ul>li>a .menu_icon{flex:0 0 22px!important;margin:0!important;width:22px!important;padding:0!important;float:none!important}\nbody:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section>ul>li>a .menu_title{min-width:0!important;margin:0!important;padding:0!important;font-size:16px!important;line-height:1.3!important;white-space:normal!important;flex:1}\nbody:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section>ul>li>a:after{right:6px!important;color:#627984!important}\nbody #sidebar_main#sidebar_main:has(.qm-open) .current_section>a:not(.qm-open){background:transparent!important;box-shadow:none!important;color:#34434b!important}\nbody #sidebar_main#sidebar_main .scroll-content{scrollbar-width:none!important}\n}\n@media(min-width:960px){\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open{width:min(var(--qm-size),calc(100vw - var(--qm-x) - 14px))!important;column-count:var(--qm-cols);column-gap:20px;column-rule:1px solid var(--qook-edge);padding:0 13px 14px!important}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open::before{column-span:all;margin:0 -13px 10px;padding:15px 18px;background:var(--qook-theme)!important;color:var(--qook-contrast)!important}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open li{break-inside:avoid-column}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open li>ul{display:block!important;overflow:visible!important;opacity:1!important;height:auto!important;max-height:none!important;visibility:visible!important;padding:0 0 0 6px!important;margin:3px 0 7px 11px!important}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open li>a{padding:7px 11px!important}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open li:has(>ul)>a{color:var(--qook-accent)!important;background:var(--qook-soft)!important;font-weight:650!important;border-radius:6px!important;cursor:default!important;break-after:avoid}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open li:has(>ul)>a:after{display:none!important}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open li>ul li>a{padding:6px 10px!important}\n}\n\n\n@media(min-width:960px){\nbody:not(.sidebar_mini):is(.sidebar_main_open,.sidebar_main_active) #sidebar_main{width:278px!important}\nbody:not(.sidebar_mini):is(.sidebar_main_open,.sidebar_main_active) #page_content{margin-left:278px!important}\nbody:not(.sidebar_mini):is(.sidebar_main_open,.sidebar_main_active) #header_main{left:278px!important}\nbody:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section>ul>li>a{padding:8px 27px 8px 14px!important;margin:2px 10px!important;min-height:43px!important}\nbody #sidebar_main#sidebar_main .sidebar_logo img{filter:none}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open li>a{font-size:15.5px!important;font-family:\"Segoe UI\",sans-serif!important}\n}\n\n@media(min-width:960px){\nhtml body:not(.sidebar_mini):is(.sidebar_main_open,.sidebar_main_active) #header_main{margin-left:0!important;right:0!important;width:auto!important}\n}\n\n@media(min-width:960px){\nbody:not(.sidebar_mini) #sidebar_main .menu_icon:has(svg){font-size:0!important;display:flex;align-items:center}\nbody:not(.sidebar_mini) #sidebar_main .menu_icon:has(svg)>i{display:none!important}\n#sidebar_main .menu_icon svg{width:21px;height:21px;stroke:#526973!important;stroke-width:1.8;fill:none;stroke-linecap:round;stroke-linejoin:round}\nbody.sidebar_mini #sidebar_main .menu_icon svg{display:none}\nhtml body.qk-clean [data-qk-welcome] .uk-grid>div:has([data-qk-trigger]){text-align:center}\nhtml body.qk-clean [data-qk-welcome] [data-qk-trigger]{margin-inline:-15px!important}\n}\n@media(max-width:959px){#sidebar_main .menu_icon svg{display:none}}\n\n\n#sidebar_main#sidebar_main a:is(:hover,.qm-open) .menu_icon svg,#sidebar_main .current_section .menu_icon svg{stroke:var(--qook-theme)!important}\n@media(min-width:960px){\nbody:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section>ul>li:has(>ul)>a:after{content:\"\"!important;display:block!important;position:absolute!important;top:50%!important;right:15px!important;width:6px!important;height:6px!important;border:solid #627984!important;border-width:1.5px 1.5px 0 0!important;transform:translateY(-50%) rotate(45deg)!important;margin:0!important}\nbody:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section>ul>li>a{position:relative!important}\n}\n\n\n@media(min-width:960px){\nbody:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section>ul>li:has(>ul)>a>i:not(.menu_icon){display:none!important}\nbody:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_icon svg{filter:none!important}\nbody:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section>ul>li:has(>ul)>a::after{background:transparent!important;box-shadow:0 0 0 3px transparent}\nbody:not(.sidebar_mini):is(.sidebar_main_open,.sidebar_main_active) #footer{margin-left:278px!important}\n}\n.dv-button,.dv-nav button{border:0;background:var(--qook-soft);color:var(--qook-accent);padding:7px 11px;border-radius:8px;cursor:pointer;font:600 13px \"Segoe UI\";margin:3px}\n.dv-button.on,.dv-button:hover,.dv-nav button{background:#edf3f5;color:#254d61}\n.dv-nav{position:relative;display:flex;justify-content:space-between;padding:4px 15px}\n.dv-nav>div{position:absolute;top:100%;left:6px;right:6px;background:#fff;border-radius:12px;z-index:20;padding:12px;max-height:55vh;overflow:auto}\n.dv-nav>div div{display:flex;justify-content:space-between}.dv-nav small{color:#526973;display:block;padding:6px}\n.dv-nav [hidden]{display:none!important}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open li.qm-filtered{display:none!important}\nbody #sidebar_main#sidebar_main ul.qm-fly:popover-open>li.qm-search{\n column-span:all;list-style:none;display:block!important;padding:0 5px 10px!important;\n background:#fff;box-sizing:border-box\n}\n#sidebar_main#sidebar_main .qm-search input[type=search]{\n display:block!important;width:100%;box-sizing:border-box;height:38px;padding:0 12px!important;\n background:#f6f8f9!important;color:#233942!important;border:1px solid #dce4e7!important;\n border-radius:8px;font:400 15px/1.3 \"Segoe UI\",sans-serif;color-scheme:light\n}\n#sidebar_main .qm-search input::placeholder{color:#627984}\n#sidebar_main .qm-search input:focus{outline:2px solid #427c98;outline-offset:1px}\n#sidebar_main .qm-search span{color:#526973;font:14px \"Segoe UI\",sans-serif;padding:12px 6px 2px}\n#sidebar_main .qm-search span:not([hidden]){display:block}\n#sidebar_main .qm-search span[hidden]{display:none!important}\n\n@media(min-width:960px){\n body #header_main{background-image:none!important;box-shadow:inset 0 -2px var(--qook-theme)!important}\n body #sidebar_main#sidebar_main .menu_section>ul>li>a.qm-open{box-shadow:inset 3px 0 var(--qook-theme)!important}\n}\n\n@media(min-width:960px){\n body #sidebar_main#sidebar_main .menu_section>ul>li>a.qm-open{background:var(--qook-theme)!important;color:var(--qook-contrast,#fff)!important}\n body #sidebar_main#sidebar_main .menu_section>ul>li>a.qm-open :is(.menu_icon,i),\n body #sidebar_main#sidebar_main .menu_section>ul>li>a.qm-open~button.dv-star:not(:hover){color:var(--qook-contrast,#fff)!important}\n body #sidebar_main#sidebar_main .menu_section>ul>li>a.qm-open .menu_icon svg{stroke:var(--qook-contrast,#fff)!important}\n body #sidebar_main#sidebar_main .menu_section>ul>li:has(>ul)>a.qm-open:after{border-color:var(--qook-contrast,#fff)!important}\n}\n\n@media(min-width:960px){\n /* A Cloudfy desenha a seta vertical em ::before. O painel lateral usa ::after. */\n body:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section>ul>li.submenu_trigger:has(>ul)>a::before,\n body #sidebar_main#sidebar_main ul.qm-fly:popover-open li.submenu_trigger:has(>ul)>a::before{\n   content:none!important;display:none!important\n }\n body #sidebar_main#sidebar_main ul.qm-fly:popover-open li>ul li>a:is(:hover,:focus-visible){\n   color:var(--qook-accent)!important;background:var(--qook-tint)!important\n }\n}";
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
function icons(){
 for(const link of document.querySelectorAll('#sidebar_main .menu_section>ul>li>a')){
 const icon=link.querySelector('.menu_icon'),path=outlines[title(link)];
 if(!icon||!path||icon.querySelector('svg'))continue;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(svg.namespaceURI,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');p.setAttribute('d',path);p.style.cssText='stroke:inherit!important;fill:none!important;stroke-width:1.8!important';svg.style.filter='none';svg.append(p);icon.append(svg);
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
 qxNode(box,'style',`.dv-pins{padding:4px 12px 8px!important;border-bottom:1px solid #f0f3f5!important;margin-bottom:5px!important}
 .sidebar_mini .dv-pins{display:none!important}
 .dv-pins section>div,.dv-pins .dv-nav{display:flex;align-items:center;padding:0;gap:2px}
 .dv-pins section>div:has(.qm-open),.dv-pins section>div:hover{background:#edf3f5;border-radius:8px}
 .dv-pins section button{background:transparent;color:#34434b;margin:0;text-align:left;font:500 15px/1.3 "Segoe UI";padding:7px 5px;overflow-wrap:anywhere;flex:1}
 .dv-pins section button:last-child{order:-1;flex:0 0 32px;color:#254d61;text-align:center;font-size:17px}
 .dv-pins small{display:block;color:#254d61;padding:6px 8px;font:600 12px "Segoe UI"}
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
 body:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section button.dv-star{display:grid;place-items:center;position:absolute;top:50%;transform:translateY(-50%);right:2px;width:28px;height:28px;background:transparent;color:#627984;font:19px/1 "Segoe UI Symbol";border:0;border-radius:6px;padding:0;cursor:pointer;z-index:2}
 body:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section>ul>li>button.dv-star{right:30px}
 body:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section button.dv-star[aria-pressed=true]{color:#254d61}
 body:not(.sidebar_mini) #sidebar_main#sidebar_main .menu_section button.dv-star:is(:hover,:focus-visible){background:#f0f3f5;color:#123e55}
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

// ==UserScript==
// @name         Qook Dashboard [Beta]
// @namespace    qook.cloudfy.beta
// @version      0.2.4
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @noframes
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-dashboard.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-dashboard.user.js
// ==/UserScript==

// Gerado a partir de core/ e modules/. Edite os arquivos de origem.
(()=>{
'use strict';
if(window.top!==window.self)return;
// Um registro por aba, inclusive com v�rios pacotes instalados.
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
        fn(); // �ltima passagem para desmontar os componentes da tela anterior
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
    // A troca de filial pode ocorrer sem alterar o endere�o.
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
// A barra nativa mant�m background-color.
function qookPalette(rgb){
  const mix=(base,ratio)=>base.map((v,i)=>Math.round(v+(rgb[i]-v)*ratio));
  const dark=[13,15,19],white=[255,255,255];
  const limit=(color,min,max)=>color.map(v=>Math.max(min,Math.min(max,v)));
  // As cores claras da engrenagem precisam de uma vers�o leg�vel sobre cart�es brancos.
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
install('qook-dashboard','beta',mount=>{
mount('cloudfy-painel',()=>{
syncQookTheme();
const onHome=()=>location.pathname==='/site/' && /^#\/?(?:\?.*)?$/.test(location.hash);
Qook.screen(onHome,({signal,listen,onExit,every,later,css,identity})=>{

// A linha nativa continua fornecendo a data e as m�tricas durante a consulta.
function summarySlot(sale){
 const row=sale?.closest('.uk-grid');
 if(row?.children.length!==5||!row.children[1].contains(sale)||!row.children[0].querySelector('input')&&!row._date?.isConnected)return;
 row.classList.add('qm-day');
 let slot=row.nextElementSibling;
 if(!slot?.matches('.qe-head')){
   slot=document.querySelector('#page_content .qe-head')||document.createElement('section');
   slot.className='qe-head qx-ordered';
   row.after(slot);
 }
 if(slot._row!==row){
   slot._row=row;
   pendingSummary(slot,'Conferindo vendas.');
 }
 dockDate(row);syncDaily(slot);
 return slot;
}
function pendingSummary(slot,message){
 if(!slot)return;
 const value=slot._row.children[1]?.textContent.match(/R\$\s*[\d.]+,\d{2}/)?.[0]||'-';
 const key=JSON.stringify([value,message]);
 if(slot.dataset.wait===key)return;
 slot.dataset.wait=key;
 buildSummary(slot,['Vendas do dia','Proje��o do dia','Vendas do m�s','Proje��o mensal','CMC','Desempenho'].map((label,i)=>[label,i?'-':value,i?'':'Valor exibido pela Cloudfy']));
 qxNode(slot,'aside',message,'dv-brief').setAttribute('role','status');
}

function dockDate(row){
 const welcome=document.querySelector('#page_content [data-qk-welcome]>.md-card-content');
 const card=row.children[0].querySelector('input')?.closest('[data-qk-card]')||row._date;
 if(!welcome||!card||(!row._date&&!row.children[0].contains(card))||card===welcome||card.contains(row)||card.contains(welcome))return;
 if(card!==row._date){
   row._date=card;
   row._dateHome=card.parentElement;
 }
 const branch=welcome.querySelector('[data-qk-trigger]')?.closest('.uk-grid > div');
 const target=branch?.parentElement||welcome;
 if(card.parentElement!==target){
   welcome.querySelector('.qe-date')?.remove();
   card.classList.add('qe-date');
   target.insertBefore(card,branch||target.firstChild);
 }
 row.classList.add('qe-docked');
}
onExit(()=>{
 for(const row of document.querySelectorAll('.qe-docked')){
   row._date?.classList.remove('qe-date');
   if(row._dateHome&&row._date)row._dateHome.append(row._date);
   row.classList.remove('qe-docked');
 }
});
function syncDaily(slot){
 const row=slot._row;
 const values=[3,4,2].map(i=>{
   const text=row.children[i]?.textContent||'';
   return (i===3?text.match(/[\d.]+/):text.match(/R\$\s*[\d.]+,\d{2}/))?.[0]||'-';
 });
 slot.querySelectorAll('.qe-facts b').forEach((el,i)=>{
   if(el.textContent!==values[i])el.textContent=values[i];
 });
}
function buildSummary(slot,cards){
 const tips=[
 'Vendas registradas na data selecionada. A compara��o semanal considera apenas as horas encerradas nos dois dias.',
 'Estimativa de fechamento com base nas vendas por hora e no hist�rico. A compara��o usa o dia inteiro da semana anterior.',
 'Vendas acumuladas desde o in�cio do m�s. A varia��o compara dois per�odos consecutivos de 28 dias fechados.',
 'Estimativa de vendas at� o fim do m�s, com base no realizado e no hist�rico dos dias restantes.',
 'Compras divididas pelas vendas do m�s encerrado indicado, em percentual.',
 'Varia��o entre vendas realizadas e esperadas nas horas encerradas. A hora em andamento fica de fora.'
 ];
 const content=document.createDocumentFragment();
 cards.forEach(([label,value,sub],i)=>{
   const card=qxNode(content,'div',null,'qe-stat');
   const title=qxNode(card,'div',label,'qe-label');
   const help=qxNode(title,'span','?','qe-info');
   help.tabIndex=0;help.setAttribute('aria-label',tips[i]);
   qxNode(help,'span',tips[i]).setAttribute('role','tooltip');
   qxNode(card,'strong',value);
   qxNode(card,'small',sub);
   if(i===0){
     const facts=qxNode(card,'div',null,'qe-facts');
     for(const name of ['Clientes atendidos','Ticket m�dio','Recebimentos'])qxNode(qxNode(facts,'div',name),'b','-');
   }
 });
 slot.replaceChildren(content);
 syncDaily(slot);
}
css("@media screen {\nbody.qk-clean [data-qk-banner]{display:none!important}\nbody.qk-clean,body.qk-clean #page_content{background:var(--qook-ui-raised,#f2f6f9)!important}\nbody.qk-clean [data-qk-card]{background:var(--qook-ui-surface,#fff)!important;border-radius:14px!important;box-shadow:0 0 0 1px #dfe8ed,0 4px 14px #13375706!important;font-family:\"Segoe UI\",sans-serif;font-variant-numeric:tabular-nums}\nbody.qk-clean [data-qk-card]>.md-card-toolbar{background:var(--qook-ui-surface,#fff)!important;border-radius:14px 14px 0 0;border-bottom:1px solid #e6edf1!important}\nbody.qk-clean [data-qk-card]>.md-card-toolbar :is(h2,h3,h4,i,.md-icon){color:var(--qook-ink)!important;font-weight:600}\nbody.qk-clean [data-qk-card] .uk-text-muted{color:var(--qook-text)!important;font-size:13px!important}\nbody.qk-clean [data-qk-card] :is(.uk-text-large,.heading_a,.heading_b){color:var(--qook-ink)!important;font-weight:650!important;letter-spacing:-.4px}\nbody.qk-clean [data-qk-card=\"sales\"]{background:linear-gradient(105deg,var(--qook-tint),var(--qook-canvas))!important;box-shadow:inset 4px 0 var(--qook-accent),0 0 0 1px var(--qook-tint)!important}\nbody.qk-clean [data-qk-card=\"sales\"] :is(h2,h3,h4,.uk-text-large,.heading_a){color:var(--qook-accent)!important}\nbody.qk-clean [data-qk-card] th{background:var(--qook-ui-raised,#f2f6f9);color:var(--qook-ui-text,#40596d);font-weight:600}\nbody.qk-clean [data-qk-card] tbody tr:hover{background:var(--qook-soft)}\n\nbody.qk-clean [data-qk-card]>.md-card-toolbar :is(h2,h3,h4){font-family:\"Segoe UI\",sans-serif!important;font-size:16px!important;letter-spacing:-.2px}\nbody.qk-clean [data-qk-card]>.md-card-toolbar .md-card-toolbar-heading-text{line-height:48px!important}\nbody.qk-clean [data-qk-card]>.md-card-toolbar i{font-weight:normal!important}\nbody.qk-clean [data-qk-card] .md-btn{border-radius:9px!important;box-shadow:0 0 0 1px #dde6ec!important}\nbody.qk-clean [data-qk-card] a.md-btn[href*=\"claud\" i]{background:var(--qook-accent)!important;color:var(--qook-contrast,#fff)!important}\nbody.qk-clean [data-qk-card] td{border-color:#edf1f5!important}\nbody.qk-clean [data-qk-card] td:last-child{font-weight:600}\nbody.qk-clean [data-qk-card] svg:not(.material-icons){filter:saturate(.78)}\nbody.qk-clean [data-qk-card] .md-card-content>.md-card{box-shadow:none!important}\nbody.qk-clean,body.qk-clean #page_content{background:var(--qook-ui-raised,#f5f7f8)!important}\nbody.qk-clean [data-qk-card]{border-radius:11px!important;box-shadow:0 0 0 1px #e3e9eb!important}\nbody.qk-clean [data-qk-card]>.md-card-toolbar{border-radius:11px 11px 0 0!important;border-bottom:0!important}\nbody.qk-clean [data-qk-card] [data-qk-card]{background:var(--qook-ui-raised,#f8fafb)!important;box-shadow:none!important}\nbody.qk-clean [data-qk-card] [data-qk-card]:has(svg,table){background:var(--qook-ui-surface,#fff)!important;box-shadow:0 0 0 1px #e9eeef!important}\nbody.qk-clean [data-qk-card=\"sales\"]{background:var(--qook-tint)!important;box-shadow:none!important}\nbody.qk-clean [data-qk-metric] :is(h1,h2,h3,h4){font:600 clamp(18px,1.42vw,27px)/1.25 \"Segoe UI\",sans-serif!important;letter-spacing:-.035em;color:var(--qook-ui-text,#18343e)}\nbody.qk-clean [data-qk-metric] :is(canvas,svg,img):not(a *,button *){display:none!important}\nbody.qk-clean [data-qk-metric] .uk-float-right:has(canvas,svg,img){display:none!important}\nbody.qk-clean [data-qk-card] svg:not(.material-icons){filter:saturate(.63)}\nbody.qk-clean [data-qk-card] svg text{font-family:\"Segoe UI\",sans-serif!important}\nbody.qk-clean [data-qk-card] svg path[fill]:not([fill=none]){stroke-linejoin:round}\nbody.qk-clean [data-qk-welcome]>.md-card-toolbar:not(:has(a,button,input)){display:none!important}\nbody.qk-clean [data-qk-welcome] a.md-btn{background:var(--qook-ui-raised,#edf3f3)!important;color:var(--qook-accent)!important;box-shadow:none!important}\nbody.qk-clean [data-qk-rank] tr[data-qk-fee]{display:none!important}\nbody.qk-clean [data-qk-rank]{counter-reset:qkrow;font-size:13px}\nbody.qk-clean [data-qk-rank] td{padding:12px 8px!important;background-color:var(--qook-ui-surface,#fff)!important;color:var(--qook-ui-text,#253e47);vertical-align:middle}\nbody.qk-clean [data-qk-rank] td:first-child:before{counter-increment:qkrow;content:counter(qkrow,decimal-leading-zero);display:inline-block;min-width:2.2em;font:600 12px \"Segoe UI\";color:#65858b}\nbody.qk-clean [data-qk-rank] td:last-child{background-image:linear-gradient(to right,var(--qook-chart),var(--qook-chart));background-size:var(--qk-width,0%) 3px;background-repeat:no-repeat;background-position:right bottom;text-align:right;color:var(--qook-accent)}\nbody.qk-clean [data-qk-rank] tr:hover td{background-color:var(--qook-soft)!important}\nbody.qk-clean [data-qk-title]{font-size:0!important}\nbody.qk-clean [data-qk-card]>.md-card-toolbar [data-qk-title]{font-size:0!important}\nbody.qk-clean [data-qk-title]:after{content:attr(data-qk-title);font:600 16px \"Segoe UI\",sans-serif;letter-spacing:-.3px;color:var(--qook-ui-text,#193b46)}\nbody.qk-clean [data-qk-card] table td :is(.uk-badge,.uk-label,.md-badge,span){background:transparent!important;color:var(--qook-ui-text,#274c55)!important;font:600 13px \"Segoe UI\"!important;padding:0!important}\nbody.qk-clean [data-qk-card] table td:first-child{font-size:12px;font-weight:500}\nbody.qk-clean [data-qk-card] [data-qk-metric]{background:var(--qook-ui-raised,#f8fafb)!important;box-shadow:none!important}\nbody.qk-clean [data-qk-banner]+div:has(.dot):not(:has(input,table,.md-card)){display:none!important}\nbody.qk-clean [data-qk-dots]{display:none!important}\nbody.qk-clean [data-qk-card] button[data-qk-trigger]{background:var(--qook-accent)!important;color:var(--qook-contrast,#fff)!important;border-radius:9px!important;padding:0 18px!important;min-height:39px;font-weight:600!important;box-shadow:none!important}\nbody.qk-clean [data-qk-trigger] i{color:inherit!important}\nbody.qk-clean [data-qk-branch-box]{width:min(366px,88vw)!important;box-sizing:border-box!important;padding:14px 16px!important;border:1px solid #dae6e6!important;border-radius:14px!important;background:var(--qook-ui-surface,#fff)!important;box-shadow:0 12px 36px #0f324524!important;max-height:65vh;overflow:auto}\nbody.qk-clean [data-qk-branch-list]:before{content:\"Selecionar filiais\";display:block;font:600 17px \"Segoe UI\";color:var(--qook-ink);padding:4px 9px 12px}\nbody.qk-clean [data-qk-branch-list] li[data-qk-option]{display:flex!important;align-items:center;gap:6px;padding:2px 6px;border-radius:8px;margin:4px 0}\nbody.qk-clean [data-qk-branch-list] li[data-qk-option]>a{flex:1;margin:0!important;padding:10px 5px!important;color:var(--qook-ui-text,var(--qook-hover))!important;font:600 14px \"Segoe UI\"!important}\nbody.qk-clean [data-qk-option=\"yes\"]{background:var(--qook-soft)}\nbody.qk-clean [data-qk-option]:hover{background:#f0f6f7}\nbody.qk-clean .qk-only{border:1px solid #badbd3;background:var(--qook-ui-surface,#fff);color:var(--qook-accent);border-radius:7px;cursor:pointer;padding:6px 10px;font:600 13px \"Segoe UI\";white-space:nowrap}\nbody.qk-clean .qk-only:hover{background:var(--qook-accent);color:var(--qook-contrast,#fff)}\nbody.qk-clean [data-qk-card] [data-qk-branch-list] a[data-qk-apply]{display:block!important;box-sizing:border-box;background:var(--qook-accent)!important;color:var(--qook-contrast,#fff)!important;border-radius:8px!important;text-align:center;width:100%;margin:0!important}\nbody:not(.qk-clean) .qk-only{display:none}\nbody:not(.qk-clean) .qk-hole{display:none}\n\n}");
css("html body.qk-clean.qk-clean [data-qk-trigger]{background:var(--qook-theme)!important;color:var(--qook-contrast,#fff)!important;border:1px solid var(--qook-theme)!important;border-radius:10px!important;font-weight:600!important;box-shadow:none!important}\nhtml body.qk-clean.qk-clean [data-qk-trigger]:hover{background:var(--qook-theme)!important}\nhtml body.qk-clean.qk-clean [data-qk-branch-box]{background:var(--qook-ui-surface,#fff)!important;border-color:#d7dfe2!important;box-shadow:0 14px 36px #142d4030!important;color:var(--qook-ui-text,#263941)!important;scrollbar-color:#495255 #fff}\nhtml body.qk-clean.qk-clean.qk-clean [data-qk-branch-box] [data-qk-branch-list]::before{color:var(--qook-ui-text,#254d61)!important;border-bottom:1px solid #d7dfe2;margin-bottom:8px}\nhtml body.qk-clean.qk-clean.qk-clean [data-qk-branch-box] :is(ul,li,li>a,li>a label,li>a span:not(.icheckbox_md)){background:transparent!important;color:var(--qook-ui-text,#263941)!important;border-color:#d7dfe2!important}\nhtml body.qk-clean.qk-clean.qk-clean [data-qk-branch-box] li[data-qk-option=yes]{background:var(--qook-ui-raised,#edf3f5)!important;box-shadow:inset 3px 0 var(--qook-theme)}\nhtml body.qk-clean.qk-clean.qk-clean [data-qk-branch-box] li:hover{background:#d7dfe2!important;border-radius:8px}\nhtml body.qk-clean.qk-clean.qk-clean [data-qk-branch-box] .qk-only{background:var(--qook-ui-surface,#fff)!important;border-color:#d7dfe2!important;color:var(--qook-ui-text,#254d61)!important}\nhtml body.qk-clean.qk-clean.qk-clean [data-qk-branch-box] .qk-only:hover,html body.qk-clean.qk-clean.qk-clean [data-qk-branch-box] [data-qk-branch-list] li>a[data-qk-apply]{background:var(--qook-theme)!important;color:var(--qook-contrast,#fff)!important}\nhtml body.qk-clean.qk-clean.qk-clean [data-qk-branch-box] .icheckbox_md{border-color:#91a4a5!important}\n\n\n@media screen{\nhtml body.qk-clean,html body.qk-clean #page_content{background:var(--qook-soft)!important}\nhtml body.qk-clean [data-qk-card]{box-shadow:0 1px 3px #15262108,0 0 0 1px var(--qook-edge)!important;border-radius:13px!important;color:var(--qook-panel)}\nhtml body.qk-clean [data-qk-card] .uk-text-muted{color:var(--qook-text)!important;font:500 14px/1.45 \"Segoe UI\",sans-serif!important}\nhtml body.qk-clean [data-qk-card] :is(.heading_a,.heading_b,.uk-text-large,h2,h3,h4){color:var(--qook-ink)!important;font-family:\"Segoe UI\",sans-serif!important}\nhtml body.qk-clean [data-qk-card] [data-qk-card]:not(:has(svg,table)){background:var(--qook-canvas)!important;box-shadow:none!important}\nhtml body.qk-clean [data-qk-card]>.md-card-toolbar{border-bottom:1px solid var(--qook-soft)!important;border-radius:13px 13px 0 0!important}\nhtml body.qk-clean [data-qk-card]>.md-card-toolbar :is(i,.md-icon){color:var(--qook-text)!important}\nhtml body.qk-clean [data-qk-title]:after{color:var(--qook-ui-text,var(--qook-panel));font-size:17px}\nhtml body.qk-clean :is([data-qk-month],[data-qk-commands])>.md-card-toolbar [data-qk-title]:before{content:\"\";display:inline-block;width:4px;height:16px;border-radius:2px;background:var(--qook-accent);vertical-align:-2px;margin-right:10px}\nhtml body.qk-clean [data-qk-card=\"sales\"]{background:var(--qook-ui-raised,#edf3f5)!important;box-shadow:inset 4px 0 var(--qook-theme)!important}\nhtml body.qk-clean [data-qk-card=\"sales\"] *{color:var(--qook-ui-text,#254d61)!important}\nhtml body.qk-clean [data-qk-card=\"sales\"] .uk-text-muted{color:#526973!important}\nhtml body.qk-clean [data-qk-welcome] i:not(button *,[data-qk-branch-box] *),html body.qk-clean [data-qk-card]:has(input):not([data-qk-welcome]) .material-icons{color:var(--qook-accent)!important}\nhtml body.qk-clean [data-qk-welcome] a.md-btn:not([data-qk-apply]){background:var(--qook-soft)!important;color:var(--qook-accent)!important}\nhtml body.qk-clean [data-qk-card] th{background:var(--qook-soft)!important;color:var(--qook-text)!important}\nhtml body.qk-clean [data-qk-card] svg:has(.qk-hole){filter:none!important}\nhtml body.qk-clean [data-qk-card] svg:has(.qk-hole) text{font-weight:600}\nhtml body.qk-clean svg:has(.qk-hole) :is([fill='#1f77b4' i],[style*='fill: rgb(31, 119, 180)']){fill:var(--qook-accent)!important}\nhtml body.qk-clean svg:has(.qk-hole) :is([fill='#ff7f0e' i],[style*='fill: rgb(255, 127, 14)']){fill:#273c46!important}\nhtml body.qk-clean svg:has(.qk-hole) :is([fill='#2ca02c' i],[style*='fill: rgb(44, 160, 44)']){fill:#527b98!important}\nhtml body.qk-clean svg:has(.qk-hole) :is([fill='#d62728' i],[style*='fill: rgb(214, 39, 40)']){fill:#ad7241!important}\nhtml body.qk-clean svg:has(.qk-hole) :is([fill='#9467bd' i],[style*='fill: rgb(148, 103, 189)']){fill:#78658e!important}\nhtml body.qk-clean svg:has(.qk-hole) :is([fill='#8c564b' i],[style*='fill: rgb(140, 86, 75)']){fill:#945864!important}\nhtml body.qk-clean svg:has(.qk-hole) :is([fill='#e377c2' i],[style*='fill: rgb(227, 119, 194)']){fill:var(--qook-chart)!important}\nhtml body.qk-clean svg:has(.qk-hole) :is([fill='#7f7f7f' i],[style*='fill: rgb(127, 127, 127)']){fill:#626c72!important}\nhtml body.qk-clean svg:has(.qk-hole) :is([fill='#bcbd22' i],[style*='fill: rgb(188, 189, 34)']){fill:#90813f!important}\nhtml body.qk-clean svg:has(.qk-hole) :is([fill='#17becf' i],[style*='fill: rgb(23, 190, 207)']){fill:#4e7150!important}\n}\nhtml body.qk-clean svg:has(.qk-hole)  :is([stroke='#1f77b4' i],[style*='stroke: rgb(31, 119, 180)']){stroke:var(--qook-accent)!important}\nhtml body.qk-clean svg:has(.qk-hole)  :is([stroke='#ff7f0e' i],[style*='stroke: rgb(255, 127, 14)']){stroke:#273c46!important}\nhtml body.qk-clean svg:has(.qk-hole)  :is([stroke='#2ca02c' i],[style*='stroke: rgb(44, 160, 44)']){stroke:#527b98!important}\nhtml body.qk-clean svg:has(.qk-hole)  :is([stroke='#d62728' i],[style*='stroke: rgb(214, 39, 40)']){stroke:#ad7241!important}\nhtml body.qk-clean svg:has(.qk-hole)  :is([stroke='#9467bd' i],[style*='stroke: rgb(148, 103, 189)']){stroke:#78658e!important}\nhtml body.qk-clean svg:has(.qk-hole)  :is([stroke='#8c564b' i],[style*='stroke: rgb(140, 86, 75)']){stroke:#945864!important}\nhtml body.qk-clean svg:has(.qk-hole)  :is([stroke='#e377c2' i],[style*='stroke: rgb(227, 119, 194)']){stroke:var(--qook-chart)!important}\nhtml body.qk-clean svg:has(.qk-hole)  :is([stroke='#7f7f7f' i],[style*='stroke: rgb(127, 127, 127)']){stroke:#626c72!important}\nhtml body.qk-clean svg:has(.qk-hole)  :is([stroke='#bcbd22' i],[style*='stroke: rgb(188, 189, 34)']){stroke:#90813f!important}\nhtml body.qk-clean svg:has(.qk-hole)  :is([stroke='#17becf' i],[style*='stroke: rgb(23, 190, 207)']){stroke:#4e7150!important}\nhtml body.qk-clean [data-qk-commands] [data-qk-card]{background:var(--qook-canvas)!important;box-shadow:none!important}\nhtml body.qk-clean [data-qk-card] .uk-icon-calendar{color:var(--qook-accent)!important}\n\n\n@media(min-width:960px){\n\n\n\n\n\n\n\n\nhtml body.qk-clean,html body.qk-clean #page_content{background:var(--qook-ui-raised,#f5f6f7)!important}\nhtml body.qk-clean [data-qk-welcome]>.md-card-content{padding-block:10px!important}\nhtml body.qk-clean [data-qk-card=\"sales\"]{background:var(--qook-ui-surface,#fff)!important}\nhtml body.qk-clean [data-qk-card][data-qk-metric] :is(h2,h3,h4){font:600 clamp(22px,1.55vw,28px)/1.24 \"Segoe UI\",sans-serif!important}\nhtml body.qk-clean [data-qk-commands] [data-qk-card] :is(h2,h3,h4){font:600 21px/1.25 \"Segoe UI\",sans-serif!important}\nhtml body.qk-clean [data-qk-commands] .md-card-content{padding-block:9px!important}\nhtml body.qk-clean [data-qk-commands] [data-qk-card]{background:transparent!important;border-radius:0!important;border-left:1px solid var(--qook-edge)}\nhtml body.qk-clean [data-qk-commands] .uk-grid:has(>div:nth-child(4)):not(:has(>div:nth-child(5)))>div{width:25%!important}\nhtml body.qk-clean [data-qk-trigger][data-count]::before{content:attr(data-count);color:var(--qook-contrast,#fff);margin-right:8px}\nhtml body.qk-clean [data-qk-rank] td:last-child{background-size:var(--qk-width) 5px!important}\n}\n@media(min-width:1450px){\nbody.qk-clean .qm-day{position:relative}\n}\n.qm-bars{padding:10px 18px 16px;max-height:410px;overflow:auto;scrollbar-width:thin}\n.qm-bars div{display:grid;grid-template-columns:40% 1fr 55px;align-items:center;gap:10px;font:500 13px/1.25 \"Segoe UI\",sans-serif;color:var(--qook-text);min-height:33px}\n.qm-bars b{text-align:right;font-variant-numeric:tabular-nums}\n.qm-bars i{height:7px;border-radius:6px;background:linear-gradient(to right,var(--qook-accent) var(--bar),var(--qook-soft) var(--bar))}\n.qm-barview svg:has(.qk-hole){position:absolute!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important;z-index:-1}\n.qm-switch{border:0;background:var(--qook-soft);color:var(--qook-accent);border-radius:7px;padding:5px 10px;cursor:pointer;font:600 13px \"Segoe UI\";margin-left:10px}\n\n\nhtml body.qk-clean .uk-datepicker{background:var(--qook-ui-surface,#fff)!important;color:var(--qook-ui-text,#263941)!important;border:1px solid #d7dfe2!important;border-radius:14px!important;box-shadow:0 16px 40px #09191845!important;padding:12px!important;width:min(306px,90vw)!important;box-sizing:border-box}\nhtml body.qk-clean .uk-datepicker .uk-datepicker-nav{background:var(--qook-theme)!important;color:var(--qook-contrast,#fff)!important;border-radius:9px!important;margin:0 0 9px!important;padding:7px!important}\nhtml body.qk-clean .uk-datepicker :is(.uk-datepicker-heading,.uk-datepicker-heading span,.uk-datepicker-next,.uk-datepicker-previous,i){color:var(--qook-contrast,#fff)!important;background:transparent!important}\nhtml body.qk-clean .uk-datepicker table :is(td,th){border:none!important;background:transparent!important;padding:2px!important}\nhtml body.qk-clean .uk-datepicker table th{color:#526973!important;font:600 12px \"Segoe UI\"!important}\nhtml body.qk-clean .uk-datepicker table td a{display:block!important;background:transparent!important;color:var(--qook-ui-text,#263941)!important;font:500 15px/34px \"Segoe UI\"!important;border-radius:8px!important;width:100%!important;height:34px!important}\nhtml body.qk-clean .uk-datepicker table td a.uk-datepicker-table-muted{color:#7b8b92!important}\nhtml body.qk-clean .uk-datepicker table td a:is(:hover,:focus-visible){background:#edf2f4!important;color:var(--qook-ui-text,#123e55)!important}\nhtml body.qk-clean .uk-datepicker table td a.uk-active{background:var(--qook-theme)!important;color:var(--qook-contrast,#fff)!important;font-weight:700!important}\nhtml body.qk-clean .uk-datepicker select option{background:var(--qook-ui-surface,#fff);color:var(--qook-ui-text,#123e55)}\nhtml body.qk-clean [data-qk-card]:has(input) .uk-icon-calendar{color:var(--qook-accent)!important}\n.qm-bars div[role=button]{cursor:pointer;border-radius:6px}\n.qm-bars div[role=button] span:after{content:\" >\";color:var(--qook-accent);font-size:16px}\n.qm-bars div[role=button]:focus-visible{outline:2px solid var(--qook-accent);outline-offset:-2px}\ndialog.qm-pay-detail{width:min(460px,88vw);box-sizing:border-box;max-height:80vh;overflow:auto;padding:22px;background:var(--qook-ui-surface,#fff);color:var(--qook-ui-text,#263941);border:1px solid #d7dfe2;border-radius:16px;box-shadow:0 20px 65px #0004;font:14px/1.45 \"Segoe UI\",sans-serif;font-variant-numeric:tabular-nums}\ndialog.qm-pay-detail::backdrop{background:#08171265}\n.qm-pay-detail button{float:right;background:var(--qook-theme);color:var(--qook-contrast,#fff);border:0;border-radius:9px;font:23px/32px \"Segoe UI\";width:34px;cursor:pointer}\n.qm-pay-detail header{color:var(--qook-ui-text,#254d61);font:600 20px \"Segoe UI\"}\n.qm-pay-detail p{margin:6px 0 16px;font-weight:600;font-size:22px}\n.qm-pay-detail section{display:grid;grid-template-columns:minmax(0,1fr) auto 54px;align-items:center;gap:12px;padding:12px 0;border-top:1px solid #d7dfe2}\n.qm-pay-detail strong{text-align:right;color:var(--qook-ui-text,#254d61)}\n.qm-pay-detail small{color:#526973}\n.qm-cmc{display:flex;flex-wrap:wrap;gap:9px;margin:10px 0}\n.qm-cmc span{display:flex;flex:1 1 145px;min-width:max-content;flex-direction:column;align-items:flex-start;gap:4px;white-space:nowrap;padding:10px 14px;border-radius:9px;background:var(--qook-soft);color:var(--qook-accent);font:500 14px \"Segoe UI\"}\n.qm-cmc small{flex-basis:100%;font:13px/1.45 var(--qm-type);color:var(--qook-text)}.qm-cmc span:nth-child(5){background:var(--qook-ui-raised,#edf3f5);color:var(--qook-ui-text,#254d61)}\n.qm-cmc b{font:600 19px \"Segoe UI\";font-variant-numeric:tabular-nums}\n\n\nhtml body.qk-clean [data-qm-door] :is(img,canvas,svg){filter:grayscale(1) opacity(.72)!important}\nhtml body.qk-clean [data-qk-card] svg:not(:has(.qk-hole)){filter:none!important}\nhtml body.qk-clean .uk-datepicker.qm-dual{width:min(626px,94vw)!important;padding-left:325px!important;min-height:343px!important}\n.qm-prev-month{position:absolute;left:12px;top:12px;width:290px;border-right:1px solid #d7dfe2;padding-right:11px}\n.qm-prev-month header{background:var(--qook-theme);border-radius:9px;text-align:center;color:var(--qook-contrast,#fff);font:500 14px/36px \"Segoe UI\";margin-bottom:10px;text-transform:uppercase}\n.qm-prev-month section{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}\n.qm-prev-month small{font:600 12px/21px \"Segoe UI\";color:#526973}\n.qm-prev-month button{font:500 15px/34px \"Segoe UI\";background:none;color:var(--qook-ui-text,#263941);border:0;padding:0;border-radius:8px;cursor:pointer}\n.qm-prev-month button:is(:hover,:focus-visible){background:#edf2f4;color:var(--qook-ui-text,#123e55)}\n.qm-prev-month button[aria-selected=true]{background:var(--qook-theme);color:var(--qook-contrast,#fff)}\n@media(max-width:680px){\nhtml body.qk-clean .uk-datepicker.qm-dual{padding:12px!important;width:310px!important;max-height:75vh;overflow:auto}\n.qm-prev-month{position:static;width:100%;border:none;padding:0;margin-bottom:15px}\n}\n\n\nhtml body.qk-clean .uk-datepicker.qm-weeks{width:min(365px,94vw)!important;max-height:80vh;overflow:auto}\nhtml body.qk-clean .uk-datepicker.qm-weeks>:not(.qm-six){display:none!important}\n.qm-six header{display:flex;justify-content:space-between;align-items:center;background:var(--qook-theme);border-radius:9px;padding:5px;color:var(--qook-contrast,#fff);font:600 15px \"Segoe UI\"}\n.qm-six section{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center;margin:9px 0}\n.qm-six small{color:#526973;font:600 12px/24px \"Segoe UI\"}\n.qm-six button{background:none;color:var(--qook-ui-text,#263941);border:0;border-radius:7px;cursor:pointer;font:500 16px/37px \"Segoe UI\";min-width:33px;padding:0}\n.qm-six button.qm-old{background:var(--qook-ui-raised,#f6f8f9);color:#526973}\n.qm-six button:hover,.qm-six button:focus-visible{background:var(--qook-accent);color:var(--qook-contrast,#fff)}\n.qm-six button[aria-pressed=true]{background:var(--qook-theme);color:var(--qook-contrast,#fff);font-weight:700}\n.qm-six button[aria-current=date]{box-shadow:inset 0 0 0 1px var(--qook-theme)}\n.qm-six footer{display:flex;justify-content:space-between;border-top:1px solid #d7dfe2}\n.qm-six footer button{font-size:14px;color:var(--qook-ui-text,#254d61);padding:0 10px}\nhtml body.qk-clean [data-qk-card] svg .c3-axis text,html body.qk-clean [data-qk-card] svg .c3-legend-item text{font:600 13px \"Segoe UI\",sans-serif!important;fill:#253d40!important}\nhtml body.qk-clean .c3-tooltip td,html body.qk-clean .c3-tooltip th{font:600 16px \"Segoe UI\"!important;padding:8px!important}\nhtml body.qk-clean [data-qk-card] svg text.qm-amount{font:650 var(--size,15px) \"Segoe UI\",sans-serif!important;fill:var(--qook-selected)!important;stroke:white!important;stroke-width:4px;stroke-linejoin:round;paint-order:stroke;pointer-events:none;font-variant-numeric:tabular-nums}\n\n\nhtml body.qk-clean .uk-datepicker.qm-weeks{width:min(682px,95vw)!important;max-height:90vh!important;padding:14px!important;overflow:auto}\n.qm-six .qm-months{display:grid;grid-template-columns:1fr 1fr;gap:18px}\n.qm-six .qm-months article{min-width:0}\n.qm-six .qm-months header{justify-content:center;text-transform:capitalize}\n.qm-six .qm-months section{gap:3px}\n.qm-six .qm-months button.qm-old{background:transparent;color:#81918d}\n.qm-six .qm-months button[aria-pressed=true]:not(.qm-old){background:var(--qook-theme);color:var(--qook-contrast,#fff)}\n.qm-six .qm-months button:hover{background:var(--qook-text);color:white}\n@media(max-width:650px){.qm-six .qm-months{grid-template-columns:1fr}}\n\n\n#page_content .qhr-totals{display:flex;align-items:center;gap:12px 3%;flex-wrap:wrap;margin:16px 18px 4px;padding:12px 18px;background:var(--qook-soft);border-radius:10px;font:14px/1.4 \"Segoe UI\",sans-serif;color:var(--qook-text)}\n.qhr-totals>b{background:var(--qook-ui-raised,#edf3f5);color:var(--qook-ui-text,#254d61);border-radius:7px;padding:7px 12px}\n.qhr-totals strong{display:block;color:var(--qook-ui-text,var(--qook-panel));font-size:20px;font-weight:600;font-variant-numeric:tabular-nums}\n.qhr-totals div+div strong{color:var(--qook-accent)}\n.qhr-totals small{margin-left:auto;font-size:13px;max-width:190px}\n[data-qk-card]:has(>.qhr-totals) .c3-tooltip-container{visibility:hidden!important}\n.qhr-tip{position:fixed;z-index:999999;pointer-events:none;background:var(--qook-panel);color:var(--qook-soft);padding:15px 18px;border-radius:12px;box-shadow:0 6px 25px #0003;font:14px/1.5 \"Segoe UI\",sans-serif;font-variant-numeric:tabular-nums}\n.qhr-tip[hidden]{display:none!important}\n.qhr-tip header{color:var(--qook-light);font-weight:600}\n.qhr-tip>div{display:grid;grid-template-columns:auto auto auto;gap:6px 18px;text-align:right;margin-top:8px}\n.qhr-tip span:nth-child(3n+1){text-align:left}\n.qhr-tip span,.qhr-tip footer{color:var(--qook-muted)}\n.qhr-tip b{font-weight:600}\n.qhr-tip b:nth-child(3n){color:var(--qook-light)}\n.qhr-tip footer{margin-top:10px;border-top:1px solid var(--qook-line);padding-top:7px;font-size:13px}\n\n\n#qm-forecast{background:var(--qook-ui-surface,#fff);border:1px solid var(--qook-edge);border-radius:12px;margin:22px 0 32px;padding:20px;color:var(--qook-text);font:14px/1.45 \"Segoe UI\",sans-serif;font-variant-numeric:tabular-nums}\n#qm-forecast .qf-top,#qm-forecast .qf-key{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}\n#qm-forecast b{font-size:18px;color:var(--qook-panel);border-left:3px solid var(--qook-chart);padding-left:10px;display:block;margin-bottom:5px}\n#qm-forecast select{background:var(--qook-theme);color:var(--qook-contrast,#fff);border:none;padding:7px;border-radius:7px;width:auto}\n.qf-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;margin:18px 0}\n.qf-kpis>div{background:var(--qook-canvas);border-radius:10px;padding:13px}\n.qf-kpis strong{display:block;font-size:21px;color:var(--qook-panel);font-weight:600}\n.qf-kpis>div:first-child{background:var(--qook-ui-raised,#edf3f5);color:var(--qook-ui-text,#263941);border-left:4px solid var(--qook-theme)}\n.qf-kpis>div:first-child strong{color:var(--qook-ui-text,#254d61)}\n.qf-scroll{overflow:auto}\n.qf-plot{position:relative;display:flex;height:240px;margin:16px 4px 36px 82px}\n.qf-rule{position:absolute;width:100%;border-top:1px solid var(--qook-edge)}\n.qf-rule span{position:absolute;right:101%;transform:translateY(-50%)}\n.qf-slot{flex:1;position:relative;display:flex;justify-content:center;align-items:flex-end}\n.qf-slot:hover,.qf-slot:focus{background:var(--qook-soft)}\n.qf-slot i{width:58%;border-radius:4px 4px 0 0}\n.qf-slot em{position:absolute;width:68%;height:3px;background:var(--qook-ui-warning,#df902e);box-shadow:0 0 0 1px var(--qook-ui-surface,#fff)}\n.qf-slot span{position:absolute;top:103%}\n.qf-key span:before{content:\"\";display:inline-block;width:10px;height:10px;background:var(--qook-appearance-accent,#24292b);margin-right:6px;border-radius:2px}\n.qf-key span:nth-child(2):before{background:var(--qook-projection-series,var(--qook-chart))}\n.qf-key span:nth-child(3):before{background:#df902e;height:3px;vertical-align:middle}\n.qf-key output{margin-left:auto;color:var(--qook-accent);font-weight:600}\n.qf-note{border-top:1px solid var(--qook-edge);padding-top:10px;margin-top:14px;font-size:13px}\n\n.qe-head,.qe-shift{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:9px;margin:12px 0;font:500 14px var(--qm-type);color:var(--qook-text)}\n.qe-head>div,.qe-shift>div{background:var(--qook-soft);border-radius:12px;padding:13px;min-width:0}\n.qe-head>div:first-child,.qe-head>div:nth-child(3){background:var(--qook-ui-raised,#edf3f5);color:var(--qook-ui-text,#254d61)}\n.qe-head strong,.qe-shift strong{display:block;font:600 clamp(16px,1.2vw,22px)/1.6 var(--qm-type);font-variant-numeric:tabular-nums}\n.qe-head small,.qe-shift small{display:block;font:12px/1.4 var(--qm-type);color:inherit!important}\n.qe-shift>div{background:var(--qook-ui-surface,#fff);border:1px solid var(--qook-edge)}\n.qe-trend{margin:16px 0;padding:12px;border:1px solid var(--qook-edge);border-radius:12px}\n.qe-trend>div{display:flex;flex-wrap:wrap;gap:14px;align-items:center}\n.qe-trend svg{display:block;width:100%;height:140px;background:repeating-linear-gradient(transparent 0 34px,var(--qook-soft) 34px 35px)}\n.qe-trend span{font:600 13px var(--qm-type)}\n#qm-forecast td.qe-best{color:var(--qook-accent)!important;background:var(--qook-tint)!important;font-weight:700}\n#qm-forecast input{padding:8px;border-radius:8px;border:1px solid var(--qook-edge);margin-right:8px}\nhtml body.qk-clean #page_content .qe-cmc .c3,html body.qk-clean #page_content .qe-cmc .c3 svg{display:none!important}\nhtml body.qk-clean #page_content .qe-cmc .qm-cmc+div:has(svg.c3),html body.qk-clean #page_content .qe-cmc .qm-cmc+div:has(.c3-chart){display:none!important}\nhtml body.qk-clean #page_content .qm-cmc>div{height:16px!important}\nhtml body.qk-clean #page_content .qm-bars div span em{display:block;font:12px var(--qm-type);color:var(--qook-text)}\nhtml body.qk-clean #page_content .qm-bars[data-mode=Rosca] aside{float:left;width:116px;height:116px;margin:38px 12px 8px 0}\nhtml body.qk-clean #page_content .qm-bars[data-mode=Rosca] aside span{width:82px;height:82px}\nhtml body.qk-clean #page_content .qm-bars[data-mode=Rosca] div{width:auto;cursor:pointer;grid-template-columns:12px 1fr 48px}\nhtml body.qk-clean #page_content .qe-compact .c3{zoom:.8}\nhtml body.qk-clean #page_content .qe-hide{position:absolute!important;left:-20000px!important;width:900px!important;visibility:hidden!important}\n.qe-pin{position:fixed;top:52px;right:32px;display:flex;gap:6px;z-index:990}\n.qe-pin button{border:1px solid var(--qook-text);background:var(--qook-theme);color:var(--qook-contrast,#fff);padding:8px 14px;border-radius:10px;cursor:pointer;font:600 14px var(--qm-type)}\n.qe-pin[hidden],body:not(.qk-clean) .qe-pin{display:none!important}\n.qe-share{display:block;font:12px var(--qm-type);color:var(--qook-accent)}\n.qe-person{padding:10px 15px;color:var(--qook-text);font-size:13px}\n\nhtml body.qk-clean #page_content .qe-head{background:var(--qook-ui-surface,#fff);border-radius:14px;padding:10px;margin:0 0 12px}\nhtml body.qk-clean #page_content .qm-day:has(+.qe-head)>div:is(:nth-child(2),:nth-child(5)){display:none!important}\nhtml body.qk-clean #page_content .qe-head>div:first-child strong,html body.qk-clean #page_content .qe-head>div:nth-child(3) strong{color:var(--qook-ui-text,#254d61)!important}\nhtml body.qk-clean #page_content .qe-head>div:is(:first-child,:nth-child(3)){color:var(--qook-ui-text,#263941)!important}\nhtml body.qk-clean #page_content .qe-head>div:is(:first-child,:nth-child(3)) small{color:#526973!important}\n\nhtml body.qk-clean #page_content .qe-trend svg path:nth-child(1){stroke:var(--qook-selected)!important}\nhtml body.qk-clean #page_content .qe-trend svg path:nth-child(2){stroke:var(--qook-chart)!important}\nhtml body.qk-clean #page_content .qe-trend svg path:nth-child(3){stroke:#a47739!important}\nhtml body.qk-clean #page_content .qe-trend svg path{fill:none!important}\n\n\nhtml body.qk-clean #page_content .qp-stack{display:grid;grid-template-columns:22px minmax(0,1fr);gap:14px;margin:16px 2px;container-type:inline-size}\n.qp-track{display:flex;flex-direction:column;border-radius:10px;overflow:hidden;gap:2px}\nhtml body.qk-clean #page_content .qp-stack button{border:0;cursor:pointer;box-shadow:none;min-height:0;padding:0;margin:0;width:100%;text-transform:none;line-height:1.3}\nhtml body.qk-clean #page_content .qp-list button{display:grid;grid-template-columns:10px 1fr auto 54px;align-items:center;gap:7px;background:var(--qook-ui-surface,#fff);color:var(--qook-ink);font:500 14px var(--qm-type);padding:15px 3px;border-bottom:1px solid var(--qook-soft);text-align:left;font-variant-numeric:tabular-nums}\nhtml body.qk-clean #page_content .qp-list button i{display:block;width:9px;height:9px;border-radius:50%}\nhtml body.qk-clean #page_content .qp-list button strong{white-space:nowrap;font:600 14px var(--qm-type);text-align:right}\nhtml body.qk-clean #page_content .qp-list button b{font:600 13px var(--qm-type);text-align:right;color:var(--qook-accent)}\nhtml body.qk-clean #page_content .qp-list .qp-focus{background:var(--qook-soft)}\n.qp-track .qp-focus{filter:brightness(1.3)}\n@container(max-width:325px){html body.qk-clean #page_content .qp-list button{grid-template-columns:10px 1fr auto;padding:8px 3px;gap:4px} .qp-list strong{grid-column:2;grid-row:2;justify-self:start}.qp-list b{grid-row:1/3;grid-column:3}}\n#qx-quarter tbody tr:first-child{background:var(--qook-soft);color:var(--qook-accent);font-weight:600}\n#qx-quarter td,#qx-quarter th{white-space:nowrap}\n.qx-day.qp-live{background:#fff9ec;border-radius:6px;padding:5px;flex-wrap:wrap;color:#7e5319}\n.qp-live small{width:100%;margin:2px 0!important}\nhtml body.qk-clean #page_content [data-qp-avg]{font-size:0!important}\nhtml body.qk-clean #page_content [data-qp-avg]:after{content:attr(data-qp-avg);font:600 20px var(--qm-type);color:var(--qook-ink)}\n\n\n\nbody.qk-clean #page_content [data-qx-mail]{display:none!important}\nbody.qk-clean [data-qk-rank] th[aria-sort=ascending]:after{content:\" \"}\nbody.qk-clean [data-qk-rank] th[aria-sort=descending]:after{content:\" \"}\nbody.qk-clean #qm-forecast:has(.qf-top){box-shadow:0 3px 9px #182f2905}\nbody.qk-clean #qm-forecast:not(:has(.qf-top)){color:var(--qook-accent)}\n\n\n.qm-bars{padding:0 16px 12px;scrollbar-gutter:stable;overscroll-behavior:contain}\n.qm-bars header{position:sticky;top:0;z-index:1;background:var(--qook-ui-surface,#fff);padding:12px 0;color:var(--qook-accent);font:600 14px \"Segoe UI\";border-bottom:1px solid var(--qook-soft)}\n.qm-bars small{display:block;padding:8px 0;font-size:13px;color:var(--qook-text)}\n.qm-bars div{padding:4px 0;line-height:1.3}\n.qm-bars div:hover{background:var(--qook-soft)}\nhtml body.qk-clean .qm-bars[data-mode=Pareto] div{grid-template-columns:36% 1fr 45px 53px;gap:6px}\n.qm-bars[data-mode=Pareto] strong{color:var(--qook-accent);text-align:right}\n.qm-bars[data-mode=Pareto] i{background:linear-gradient(to right,var(--qook-accent) var(--acc),var(--qook-edge) var(--acc))}\n.qm-bars .qm-limit{border-bottom:2px dotted var(--qook-bright)}\n.qm-bars aside{width:185px;height:185px;border-radius:50%;display:grid;place-items:center;margin:15px auto}\n.qm-bars aside span{width:130px;height:130px;background:var(--qook-ui-surface,#fff);border-radius:50%;display:grid;place-items:center;font:600 15px \"Segoe UI\"}\nhtml body.qk-clean .qm-bars[data-mode=Rosca] div{grid-template-columns:12px 1fr 55px}\n.qm-bars[data-mode=Rosca] i{grid-column:1;grid-row:1;background:var(--swatch);width:10px;height:10px}\n.qm-bars[data-mode=Rosca] div span{grid-column:2}\nhtml body.qk-clean select.qm-switch{font-size:13px!important;width:auto!important;height:28px!important;background:var(--qook-soft);color:var(--qook-accent);border:0}\n\n\nhtml body.qk-clean table[data-qk-rank]{width:100%!important;min-width:0!important;table-layout:fixed!important}\nhtml body.qk-clean table[data-qk-rank] :is(th,td){white-space:normal!important;overflow-wrap:anywhere;padding-inline:6px!important;box-sizing:border-box!important}\nhtml body.qk-clean table[data-qk-rank] :is(th,td):last-child{width:27%!important;text-align:right!important}\nhtml body.qk-clean table[data-qk-rank] tr:has(>:nth-child(3))>:nth-child(2){width:18%!important;text-align:right}\nhtml body.qk-clean table[data-qk-rank] th:first-child{width:auto!important}\nhtml body.qk-clean .qm-bars{height:398px;box-sizing:border-box}\n\n\n@media(min-width:960px) and (max-width:1600px){\nhtml body.qk-clean [data-qk-card]>.md-card-toolbar:has(.qm-switch) .md-card-toolbar-heading-text.qm-pay{font-size:0!important}\n.qm-pay::before{content:\"Pagamentos\";font:600 15px \"Segoe UI\";color:var(--qook-ink)}\n}\nhtml body.qk-clean table[data-qk-rank] th{height:56px!important;vertical-align:middle!important}\n\n\n@media(min-width:960px){\n\n\nhtml body.qk-clean [data-qk-commands] .uk-grid:has(>div:nth-child(4)){display:flex!important;flex-wrap:nowrap!important;margin:0!important;gap:0!important}\nhtml body.qk-clean [data-qk-commands] .uk-grid:has(>div:nth-child(4))>div{margin:0!important;padding:0!important;flex:1 1 0!important;min-width:0!important}\nhtml body.qk-clean.qk-clean [data-qk-commands] [data-qk-card][data-qk-card]{background:var(--qook-ui-surface,#fff)!important}\nhtml body.qk-clean.qk-clean [data-qk-card] button[data-qk-trigger]{width:auto!important;min-width:119px!important;padding:0 10px!important;white-space:nowrap!important;display:inline-flex!important;align-items:center;justify-content:center;gap:5px}\nhtml body.qk-clean [data-qk-trigger][data-count]::before{order:1;background:var(--qook-theme);border-radius:5px;line-height:21px;min-width:21px;margin:0}\nhtml body.qk-clean [data-qk-trigger] i{order:2}\nhtml body.qk-clean [data-qk-card]>.md-card-toolbar:has(.qm-switch){height:auto!important;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap}\nhtml body.qk-clean [data-qk-card]>.md-card-toolbar:has(.qm-switch) .md-card-toolbar-heading-text{order:-1;line-height:36px!important}\n}\n@media(max-width:1449px){\n}\n\n\n@media(min-width:960px){\nhtml body.qk-clean [data-qk-card]>.md-card-toolbar:has(.qm-switch) .md-card-toolbar-heading-text{font-size:15px!important}\nhtml body.qk-clean .qm-switch{padding:3px 6px;margin-left:5px;font-size:12px}\nhtml body.qk-clean .qm-bars div{grid-template-columns:43% 1fr 48px;overflow-wrap:anywhere}\nhtml body.qk-clean [data-qk-card] svg .c3-line{stroke-width:2.5px!important;stroke-linejoin:round;stroke-linecap:round}\nhtml body.qk-clean [data-qk-card] svg .c3-bar{stroke-linejoin:round;stroke-width:2px}\nhtml body.qk-clean [data-qk-card] svg .c3-axis path{stroke:var(--qook-edge)!important}\nhtml body.qk-clean [data-qk-card] svg .c3-grid line{stroke:var(--qook-edge)!important}\n}\n\n\n\n\n\nhtml body.qk-clean,html body.qk-clean #page_content{background:var(--qook-ui-surface,#fff)!important}\nhtml body.qk-clean #page_content [data-qk-card]{box-shadow:0 0 0 1px #dfe3e8!important;border-radius:18px!important;background:var(--qook-ui-surface,#fff)!important;color:var(--qook-ui-text,#292e36)!important;font-family:\"Segoe UI\",sans-serif}\nhtml body.qk-clean #page_content [data-qk-card] [data-qk-card]{box-shadow:none!important}\nhtml body.qk-clean #page_content [data-qk-card] .uk-text-muted{color:#646b75!important;font-weight:400!important}\nhtml body.qk-clean #page_content [data-qk-card=\"sales\"]{background:#f0f3f7!important;box-shadow:none!important}\nhtml body.qk-clean #page_content [data-qk-card=\"sales\"] *{color:#252e3c!important}\nhtml body.qk-clean #page_content [data-qk-card=\"sales\"] :is(h2,h3,h4){font:600 clamp(21px,1.55vw,26px)/1.24 \"Segoe UI\",sans-serif!important;letter-spacing:-.5px}\nhtml body.qk-clean #page_content [data-qk-card]>.md-card-toolbar{border-color:#edf0f3!important;border-radius:18px 18px 0 0!important}\nhtml body.qk-clean #page_content [data-qk-title]:before{display:none!important}\nhtml body.qk-clean #page_content [data-qk-card]>.md-card-toolbar :is(i,.md-icon),html body.qk-clean #page_content [data-qk-welcome] i:not([data-qk-branch-box] *){color:#536174!important}\nhtml body.qk-clean #page_content :is(select.qm-switch,[data-qk-welcome] a.md-btn:not([data-qk-apply])){background:#f0f2f7!important;color:#394457!important;border-radius:12px!important}\nhtml body.qk-clean #page_content .qm-bars :is(small,strong){color:#48566a!important}\nhtml body.qk-clean #page_content .qm-bars[data-mode=Pareto] i{background:linear-gradient(to right,var(--qook-ink) var(--acc),#e8eef4 var(--acc))!important;border-radius:8px}\nhtml body.qk-clean #page_content .qm-bars aside span{color:transparent!important;font-size:0!important}\nhtml body.qk-clean #page_content [data-qk-card] svg :is(.c3-chart-texts,.c3-axis-x-label,.c3-axis-y-label,.c3-axis-y2-label){display:none!important}\nhtml body.qk-clean #page_content [data-qk-card] svg :is(.c3-axis-y,.c3-axis-y2) .tick text{font:600 14px \"Segoe UI\",sans-serif!important;fill:#374254!important}\nhtml body.qk-clean #page_content [data-qk-card] svg .c3-line{stroke-width:3px!important}\n\n\nhtml body.qk-clean{--qm-type:\"Segoe UI\",Arial,sans-serif}\nhtml body.qk-clean #page_content [data-qk-card] :is(h1,h2,h3,h4,h5,h6,p,small,td,th,label,input,select,.md-btn,.md-card-toolbar-heading-text,.uk-text-muted,.qm-bars,.qm-bars div,svg text,[data-qk-trigger]),html body.qk-clean #page_content [data-qk-card],html body.qk-clean #page_content [data-qk-title]::after,html body.qk-clean :is(.qm-pay-detail,.qm-prev-month,.c3-tooltip){font-family:var(--qm-type)!important;font-variant-numeric:tabular-nums}\nhtml body.qk-clean #page_content [data-qk-card] .md-card-content :is(h2,h3,h4):not([data-qk-title],.md-card-toolbar-heading-text){font-size:clamp(20px,1.5vw,25px)!important;font-weight:600!important;line-height:1.25!important;letter-spacing:-.35px!important}\nhtml body.qk-clean #page_content [data-qk-card] .uk-text-muted{font-size:14px!important;line-height:1.4!important;font-weight:400!important}\nhtml body.qk-clean #page_content [data-qk-title]::after,html body.qk-clean #page_content .md-card-toolbar-heading-text:not([data-qk-title],.qm-pay):not(:has(.qm-switch)){font-size:17px!important;font-weight:600!important;letter-spacing:-.15px}\nhtml body.qk-clean #page_content .qm-bars div,html body.qk-clean #page_content [data-qk-rank] td{font-size:14px!important}\nhtml body.qk-clean #page_content .qm-bars :is(b,strong),html body.qk-clean #page_content [data-qk-rank] td:last-child{font-weight:600!important}\n\n\nhtml body.qk-clean #page_content{--ink:var(--qook-black);--mint:var(--qook-light);--pine:var(--qook-selected);--leaf:var(--qook-accent);--mist:var(--qook-soft);background:var(--qook-canvas)!important}\nhtml body.qk-clean #page_content [data-qk-card]{border-radius:12px!important;box-shadow:0 1px 3px #10282009,0 0 0 1px var(--qook-edge)!important}\nhtml body.qk-clean #page_content [data-qk-card]>.md-card-toolbar{background:var(--qook-canvas)!important;border-radius:12px 12px 0 0!important;border-bottom:1px solid #e4ece9!important}\nhtml body.qk-clean #page_content [data-qk-card] [data-qk-card]>.md-card-toolbar{background:var(--qook-ui-surface,#fff)!important}\nhtml body.qk-clean #page_content [data-qk-card]>.md-card-toolbar>.md-card-toolbar-heading-text{padding-left:12px!important;background:linear-gradient(var(--qook-chart),var(--qook-chart)) no-repeat left center/3px 16px!important}\nhtml body.qk-clean #page_content [data-qk-card] [data-qk-card]>.md-card-toolbar>.md-card-toolbar-heading-text{padding-left:0!important;background:none!important}\nhtml body.qk-clean #page_content [data-qk-card]>.md-card-toolbar :is(i,.md-icon),html body.qk-clean #page_content [data-qk-welcome] i:not([data-qk-branch-box] *){color:var(--leaf)!important}\nhtml body.qk-clean #page_content [data-qk-card=\"sales\"]{background:var(--qook-ui-raised,#edf3f5)!important;box-shadow:inset 4px 0 var(--qook-theme)!important}\nhtml body.qk-clean #page_content [data-qk-card=\"sales\"] *{color:var(--qook-ui-text,#254d61)!important}\nhtml body.qk-clean #page_content [data-qk-card=\"sales\"] .uk-text-muted{color:#526973!important}\nhtml body.qk-clean #page_content [data-qk-card] :is(select.qm-switch,a.md-btn:not([data-qk-apply])){background:var(--mist)!important;color:var(--pine)!important;border-radius:8px!important}\nhtml body.qk-clean #page_content [data-qk-card] select.qm-switch:hover{background:var(--pine)!important;color:var(--mint)!important}\nhtml body.qk-clean #page_content .qm-bars[data-mode=Pareto] i{background:linear-gradient(to right,var(--qook-accent) var(--acc),var(--qook-soft) var(--acc))!important}\nhtml body.qk-clean #page_content .qm-bars strong,html body.qk-clean #page_content .qm-bars header{color:var(--leaf)!important}\nhtml body.qk-clean #page_content [data-qk-card] th{background:var(--qook-soft)!important;color:var(--pine)!important}\nhtml body.qk-clean #page_content [data-qk-commands] [data-qk-card]{border-radius:0!important}\n\n\nhtml body.qk-clean{--qm-type:\"NM Sans\",\"DM Sans\",Inter,\"Segoe UI Variable\",\"Segoe UI\",Arial,sans-serif}\nhtml body.qk-clean #page_content{background:var(--qook-canvas)!important}\nhtml body.qk-clean #page_content [data-qk-card]{border-radius:14px!important;box-shadow:0 2px 5px #163e3006!important}\nhtml body.qk-clean #page_content [data-qk-card=\"sales\"]{background:var(--qook-tint)!important}\nhtml body.qk-clean #page_content .qm-bars[data-mode=Pareto] i{background:linear-gradient(to right,var(--qook-accent) var(--bar),var(--qook-soft) var(--bar))!important}\nhtml body.qk-clean #page_content .qm-bars .qm-limit{border-bottom:2px solid var(--qook-bright);background:var(--qook-soft)}\nhtml body.qk-clean #page_content [data-qk-rank] td{padding:11px 9px!important;font-variant-numeric:tabular-nums}\nhtml body.qk-clean #page_content [data-qk-rank] td:last-child{text-align:right!important}\nhtml body.qk-clean [data-qk-rank] tbody{counter-reset:position}\nhtml body.qk-clean [data-qk-rank] tbody tr:not([hidden]):not([style*=\"display: none\"]) td:first-child:before{counter-increment:position;content:counter(position,decimal-leading-zero);color:var(--qook-text);margin-right:12px;font-size:12px}\nhtml body.qk-clean [data-qm-door] .md-card-content,html body.qk-clean [data-qk-commands] .md-card-content{padding-block:8px!important}\nhtml body.qk-clean [data-qm-door] img{max-height:32px}\nhtml body.qk-clean #page_content [data-qk-welcome] .md-card-content{padding-block:6px!important}\nhtml body.qk-clean #page_content .uk-alert-warning{padding:10px 18px!important;font-size:14px!important}\nhtml body.qk-clean #page_content #qm-forecast{font:14px/1.45 var(--qm-type);font-variant-numeric:tabular-nums;margin:16px 0;padding:clamp(14px,2vw,26px);border-radius:14px;min-width:0;box-sizing:border-box;width:100%}\n#qm-forecast .qf-top b{font:600 20px var(--qm-type);letter-spacing:-.4px}\n#qm-forecast .qf-kpis{gap:12px;grid-template-columns:repeat(4,minmax(0,1fr))}\n#qm-forecast .qf-kpis>div{border:1px solid var(--qook-edge);background:var(--qook-canvas);color:var(--qook-text);padding:14px;border-radius:12px}\n#qm-forecast .qf-kpis strong{color:var(--qook-ink);font-size:clamp(18px,1.55vw,26px);letter-spacing:-.5px}\n#qm-forecast .qf-kpis small{display:block;margin-top:4px;font-size:13px}\n#qm-forecast button,.qx-sort{font:600 14px var(--qm-type);border:none;border-radius:9px;background:var(--qook-soft);color:var(--qook-accent);padding:8px 14px;cursor:pointer}\n#qm-forecast button[aria-pressed=true]{color:var(--qook-contrast,#fff);background:var(--qook-theme)}\n#qm-forecast .qx-actions{display:flex;gap:5px;flex-wrap:wrap}\n#qm-forecast .qf-plot{height:220px;isolation:isolate}\n#qm-forecast .qf-slot i{width:54%;border-radius:6px 6px 0 0}\n#qm-forecast .qf-slot em{display:none}\n#qm-forecast .qx-line{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;z-index:1}\n#qm-forecast .qf-key{justify-content:flex-start;gap:16px;font-size:13px}\n#qm-forecast .qf-key output{width:100%;padding:10px 12px;background:var(--qook-canvas);color:var(--qook-ink);box-sizing:border-box;border-radius:8px}\n#qm-forecast .qf-key span:nth-child(3):before{background:var(--qook-ui-warning,#b38b55)}\n#qm-forecast .qf-key span:nth-child(4):before{height:0;border-top:2px dashed var(--qook-accent);background:none;vertical-align:middle}\n#qm-forecast details{border-top:1px solid var(--qook-edge);padding-top:12px;margin-top:14px}\n#qm-forecast summary{cursor:pointer;color:var(--qook-accent);font-weight:600}\n#qm-forecast .qf-note{border:0;margin:0}\n#qm-forecast .qx-table{overflow:auto;margin-top:14px}\n#qm-forecast table{width:100%;border-collapse:collapse;font:14px var(--qm-type);font-variant-numeric:tabular-nums}\n#qm-forecast :is(td,th){padding:12px 10px;text-align:right;white-space:nowrap;border-bottom:1px solid var(--qook-edge)}\n#qm-forecast :is(td,th):first-child{text-align:left}\n#qm-forecast th{color:var(--qook-text);font-weight:500}\n#qm-forecast tfoot{background:var(--qook-soft);color:var(--qook-accent);font-weight:600}\n#qm-forecast .qx-share{background:linear-gradient(to right,var(--qook-bright) var(--share),#eff3f1 var(--share)) bottom/100% 4px no-repeat}\n#qm-forecast .qx-map td{padding:6px;min-width:22px;height:23px;border:3px solid white;border-radius:7px}\n#qm-forecast .qx-map td:focus{outline:2px solid #b38b55}\n@media(max-width:1200px){#qm-forecast .qf-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}\n@media(max-width:540px){#qm-forecast .qf-kpis{grid-template-columns:1fr}}\n@media(min-width:960px){\nhtml body.qk-clean #page_content .qm-day{position:relative!important;top:0;z-index:1;background:var(--qook-canvas);padding-block:8px;align-items:center}\nhtml body.qk-clean #page_content .qm-day [data-qk-metric] :is(h2,h3,h4){font-size:clamp(18px,1.55vw,27px)!important}\nhtml body.qk-clean #page_content .qm-day .md-card-content{padding:12px!important}\n}\n\n\n#qm-forecast .qx-compare{border-top:1px solid var(--qook-edge);margin-top:20px;padding-top:20px}\n#qm-forecast .qx-compare p{margin:10px 0;color:var(--qook-text)}\n#qm-forecast .qx-compare .qx-highlight{background:var(--qook-soft);border-radius:10px;padding:12px 14px;color:var(--qook-accent);font-weight:600}\n#qm-forecast .qx-compare :is(th,td):first-child{position:sticky;left:0;background:var(--qook-ui-surface,#fff);z-index:1}\n#qm-forecast .qx-compare tfoot td:first-child{background:var(--qook-soft)}\n#qm-forecast .qx-compare tr:hover td{background-color:var(--qook-soft)}\n#qm-forecast .qx-table{scrollbar-width:thin}\n#qm-forecast .qx-compare small{display:block;margin:12px 0}\n#qm-forecast .qx-compare button[hidden]{display:none!important}\n\n\nhtml body.qk-clean #page_content .qx-order-source,body.qk-clean #qx-orders[hidden]{display:none!important}\n#qx-orders{background:var(--qook-ui-surface,#fff);border:1px solid var(--qook-edge);border-radius:14px;padding:16px 20px;color:var(--qook-text);font:14px var(--qm-type);font-variant-numeric:tabular-nums}\n#qx-orders b{font:600 20px var(--qm-type);color:var(--qook-ink);padding-left:10px;border-left:3px solid var(--qook-chart)}\n#qx-orders>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-top:14px}\n#qx-orders>div>div{border-left:1px solid var(--qook-edge);padding-left:13px}\n#qx-orders strong{display:block;color:var(--qook-ink);font:600 clamp(17px,1.4vw,22px) var(--qm-type);margin-top:5px}\nhtml body.qk-clean #page_content .qm-cmc span b{font:600 19px/1.3 var(--qm-type)!important;font-variant-numeric:tabular-nums!important}\nbody.qk-clean #page_content .qx-vacant:not(:has(*)){display:none!important}\nbody.qk-clean #page_content .qx-ordered{margin:16px 0!important;width:100%!important;min-width:0;box-sizing:border-box}\nbody.qk-clean #page_content #qx-month-run{padding:22px;background:var(--qook-ui-surface,#fff);border-radius:14px;border:1px solid var(--qook-edge);color:var(--qook-ink);font:14px var(--qm-type);font-variant-numeric:tabular-nums}\n#qx-month-run[hidden]{display:none!important}\n.qx-mhead{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}\n.qx-mhead b{font-size:18px;border-left:3px solid var(--qook-chart);padding-left:12px}\n.qx-mhead strong{font-size:23px;color:var(--qook-accent)}\n.qx-mread{color:var(--qook-text);margin:10px 0 16px}\n.qx-mgraph{height:154px;display:flex;gap:3px;margin-bottom:22px;background:repeating-linear-gradient(to top,var(--qook-soft) 0 1px,transparent 1px 25%)}\n.qx-mgraph button{position:relative;flex:1;min-width:0;display:flex;align-items:flex-end;justify-content:center;cursor:pointer;background:none;border:0;padding:0}\n.qx-mgraph button i{background:var(--qook-bright);width:69%;border-radius:5px 5px 0 0}\n.qx-mgraph button:last-child i,.qx-mgraph button:is(:hover,:focus) i{background:var(--qook-selected)}\n.qx-mgraph span{position:absolute;top:102%;font:12px var(--qm-type);color:var(--qook-text)}\n#qm-forecast .qx-compare .qx-table :is(th,td){padding:12px;font-size:15px}\n#qm-forecast .qx-compare .qx-table th{font-size:13px;color:var(--qook-text);background:var(--qook-canvas)}\n#qm-forecast .qx-compare .qx-table tbody td:first-child{font-weight:600;color:var(--qook-ink)}\n#qm-forecast .qx-compare .qx-table tfoot td{font-weight:650;color:var(--qook-accent)}\n#qm-forecast .qx-compare .qx-table:first-child tbody td:nth-child(2){font-weight:650;font-size:17px}\n#qm-forecast .qx-compare .qx-table:first-child tbody td:nth-child(3){color:var(--qook-accent);font-weight:600}\n#qm-forecast .qx-compare .qx-sub{margin:22px 0 4px;font-size:16px;font-weight:600;color:var(--qook-ink)}\n\n#qm-forecast{position:relative}\n#qm-forecast .qf-key output{display:none!important}\n#qm-forecast .qx-hour-tip{position:absolute;z-index:60;pointer-events:none;border-radius:12px;background:var(--qook-selected);color:#fff;box-shadow:0 8px 25px #0003;padding:12px 16px;font:14px/1.65 var(--qm-type);font-variant-numeric:tabular-nums;white-space:nowrap}\n#qm-forecast .qx-hour-tip strong{color:var(--qook-light);font-size:16px}\n.qx-weekdays{display:grid;grid-template-columns:repeat(7,minmax(140px,1fr));gap:10px;overflow:auto;margin:16px 0;padding-bottom:8px}\n.qx-weekdays>div{border-radius:12px;padding:12px 9px;background:var(--qook-canvas);color:var(--qook-ink)}\n.qx-weekdays strong,.qx-weekdays small,.qx-metrics small{display:block;margin:6px 0;font-variant-numeric:tabular-nums}\n.qx-weekdays small,.qx-metrics small{color:var(--qook-text);font-size:13px}\n.qx-wbar{margin:10px 0;background:var(--qook-edge);border-radius:5px}\n.qx-wbar i{display:block;background:var(--qook-accent);height:5px;border-radius:5px}\n.qx-day{display:flex;justify-content:space-between;border-top:1px solid var(--qook-edge);padding:7px 0;font-size:13px}\n.qx-day span:first-child{color:var(--qook-accent);font-weight:600}\n#qm-forecast #qx-month-plan{display:contents}#qm-forecast .qx-compare .qx-table:first-child tbody td:nth-child(5){color:var(--qook-accent);font-weight:600}\n.qx-metrics{padding:18px 20px;color:var(--qook-ink);font:14px/1.45 var(--qm-type);font-variant-numeric:tabular-nums}\n.qx-metrics summary{color:var(--qook-accent);cursor:pointer;font-weight:600;margin:12px 0}\n.qx-scroll{overflow:auto;margin:10px 0}\n.qx-scroll table{width:100%;border-collapse:collapse}\n.qx-scroll :is(td,th){text-align:right;white-space:nowrap;padding:10px;border-bottom:1px solid var(--qook-edge)}\n.qx-scroll :is(td,th):first-child{text-align:left}\n.qx-scroll tfoot{background:var(--qook-soft);color:var(--qook-accent);font-weight:600}\n.qx-scroll td:last-child{font-weight:600}\n.qx-compare[hidden],.qx-hour-tip[hidden]{display:none!important}\nhtml body.qk-clean #page_content .dv-replaced,html body.qk-clean #page_content .uk-grid>div:has(>.dv-replaced:only-child),.dv-compare tr[hidden]{display:none!important}\n.dv-button{border:0;background:var(--qook-soft);color:var(--qook-accent);padding:7px 11px;border-radius:8px;cursor:pointer;font:600 13px \"Segoe UI\";margin:3px}\n.dv-button.on,.dv-button:hover{background:var(--qook-theme);color:var(--qook-contrast,#fff)}\n\n\n\n.dv-open{cursor:pointer;text-decoration:underline dotted var(--qook-chart);text-underline-offset:4px}\n.dv-modal{width:min(880px,85vw);border:0;border-radius:18px;padding:24px;max-height:78vh;overflow:auto;color:var(--qook-ink);font:14px \"Segoe UI\"}\n.dv-modal::backdrop{background:#13262388}.dv-modal>.dv-button{float:right}\n.dv-card,.dv-cost{font:14px \"Segoe UI\";color:var(--qook-selected);background:var(--qook-ui-surface,#fff);padding:18px;border:1px solid var(--qook-edge);border-radius:15px;margin:14px 0}\n.dv-duo{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(455px,100%),1fr));gap:24px;margin:18px 0}.dv-duo>div{min-width:0}\n.dv-duo b{font-size:16px}.dv-duo svg{width:100%;display:block}.dv-card small,.dv-cost small{color:var(--qook-text);display:block;margin:7px 0}\n.dv-card table{width:100%;font:13px \"Segoe UI\";font-variant-numeric:tabular-nums}.dv-card td,.dv-card th{padding:8px 4px;text-align:right;white-space:nowrap}.dv-card td:first-child,.dv-card th:first-child{text-align:left;white-space:normal}\n.dv-bar{display:grid;grid-template-columns:95px 1fr 120px;gap:10px;align-items:center;margin:12px 0}.dv-bar i{background:var(--qook-accent);height:8px;border-radius:10px}.dv-bar b{text-align:right;font-size:14px}\n.dv-share{display:flex;gap:2px;margin:10px 0;border-radius:7px;overflow:hidden}.dv-share span{background:var(--qook-selected);color:white;padding:5px;text-align:center;font-size:12px}.dv-share span:nth-child(even){background:var(--qook-accent);color:var(--qook-contrast,#fff)}\n.dv-brief{grid-column:1/-1;display:flex;gap:10px 24px;flex-wrap:wrap;font-size:13px;padding:5px;color:var(--qook-accent)}\nhtml body.qk-clean #page_content .qe-head{grid-template-columns:repeat(3,minmax(0,1fr))}\n.qe-head>div:is(:nth-child(2),:nth-child(4)){background:var(--qook-ui-raised,#f6f8f9);color:var(--qook-accent)}\nhtml body.qk-clean #page_content .qe-head>div:is(:nth-child(2),:nth-child(4)) strong{color:var(--qook-ink)!important}\nhtml body.qk-clean #page_content .qe-head>div:is(:first-child,:nth-child(3)){box-shadow:inset 3px 0 var(--qook-theme)}\nhtml body.qk-clean #header_main{background-image:none!important;box-shadow:inset 0 -2px var(--qook-theme)!important}\n.dv-card summary,.dv-cost summary{cursor:pointer;color:var(--qook-accent);font-weight:600}\nhtml body.qk-clean .qe-pin{top:7px;right:405px;z-index:1200}\n@media(max-width:1000px){html body.qk-clean .qe-pin{top:55px;right:12px}html body.qk-clean #page_content .qe-head{grid-template-columns:repeat(2,minmax(0,1fr))}}\n\nhtml body.qk-clean #page_content [data-qk-month] [data-qp-avg][data-qp-avg]{font-size:0!important;line-height:1!important}\nhtml body.qk-clean #page_content [data-qk-month] [data-qp-avg]:after{font-size:17px!important;line-height:1.5!important;white-space:nowrap}\nhtml body.qk-clean #page_content .dv-zero{display:none!important}\nhtml body.qk-clean .qe-pin button{font-size:12px!important;padding:6px 9px!important}\nhtml body.qk-clean #page_content .qm-day label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:92%}\nhtml body.qk-clean #page_content .qm-day input{min-width:105px!important}\nhtml body.qk-clean .dv-brief:empty{display:none}\nhtml body.qk-clean #page_content .qx-weekdays .qp-live{color:var(--qook-text)!important;background:var(--qook-soft);border-radius:6px}\n@media(max-width:1130px){html body.qk-clean .qe-pin{right:10px;top:auto;bottom:48px}}\n\n@media(min-width:1120px){\n#qx-month-run .qx-weekdays{grid-template-columns:repeat(7,minmax(116px,1fr));gap:6px}\n#qx-month-run .qx-weekdays>div{padding:11px 6px}\n#qx-month-run .qx-weekdays small{font-size:11.5px;white-space:normal}\n#qx-month-run .qx-weekdays strong{font-size:14px}\n#qx-month-run .qx-day{font-size:12px}\n}\nhtml body.qk-clean #page_content [data-qk-month] .dv-zero{display:none!important}\nhtml body.qk-clean .qm-bars[data-mode=Pareto]{padding-inline:5px!important}\n.dv-diff{display:flex;align-items:center;gap:12px;font-size:13px;padding:6px 0}.dv-diff i{height:7px;border-radius:10px;background:var(--qook-accent)}\nhtml body.qk-clean #page_content [data-qk-welcome] button[data-qk-trigger][data-dv-label]{font-size:0!important;max-width:100%;padding:0 8px!important}\nhtml body.qk-clean #page_content [data-qk-welcome] button[data-qk-trigger][data-dv-label]:before{content:attr(data-dv-label)!important;font:600 12px \"Segoe UI\";white-space:nowrap;padding:4px;background:none}\n\n#qm-forecast .qx-compare>.qf-top{gap:12px;align-items:center}\n#qm-forecast .qx-compare .qx-actions{background:var(--qook-soft);padding:4px;border-radius:12px;gap:3px}\n#qm-forecast .qx-compare .qx-actions button{border:0!important;background:transparent!important;color:var(--qook-text)!important;font:600 13px var(--qm-type);padding:9px 11px;border-radius:9px}\n#qm-forecast .qx-compare .qx-actions button[aria-pressed=true]{background:var(--qook-theme)!important;color:var(--qook-contrast,#fff)!important}\n#qm-forecast .qx-compare .qx-actions button:hover{box-shadow:inset 0 0 0 1px var(--qook-chart)}\n#qm-forecast .bp-period .qx-table:first-child td{font-variant-numeric:tabular-nums;white-space:nowrap}\n#qm-forecast .bp-period .qx-table:first-child th{white-space:nowrap}\n#qm-forecast .bp-period{margin-bottom:16px}\n#qm-forecast .bp-today{margin:8px 0}\nhtml body.qk-clean #page_content [data-qk-welcome] button[data-qk-trigger][data-dv-label]{padding:0 11px!important;gap:4px!important;max-width:100%!important;margin-inline:0!important;border-radius:11px!important;background:var(--qook-theme)!important}\nhtml body.qk-clean #page_content [data-qk-welcome] button[data-qk-trigger][data-dv-label]::before{font:600 13px var(--qm-type)!important;text-transform:none!important;overflow:visible;text-overflow:clip;white-space:normal!important;min-width:0;color:var(--qook-contrast,#fff)!important}\nhtml body.qk-clean #page_content [data-qk-welcome] button[data-qk-trigger][data-dv-label] i{flex:none}\nhtml body.qk-clean.qk-clean.qk-clean [data-qk-branch-box]{border:1px solid #d7dfe2!important;border-radius:17px!important;background:var(--qook-ui-surface,#fff)!important;padding:12px!important;box-shadow:0 18px 52px #142d4030!important;min-width:min(360px,85vw)!important}\nhtml body.qk-clean.qk-clean.qk-clean [data-qk-branch-box] [data-qk-branch-list][data-bp-title]::before{content:attr(data-bp-title)!important;display:block;text-align:left!important;font:600 16px var(--qm-type)!important;color:var(--qook-ui-text,#254d61)!important;padding:10px!important}\nhtml body.qk-clean.qk-clean.qk-clean [data-qk-branch-box] [data-qk-branch-list] li:has(.qk-only){border-radius:10px!important;margin:5px 0!important;box-shadow:none!important;border:1px solid #d7dfe2!important;background:#f0f3f5!important}\nhtml body.qk-clean.qk-clean.qk-clean [data-qk-branch-box] [data-qk-branch-list] li.bp-active:has(.qk-only){border-color:var(--qook-accent)!important;background:var(--qook-ui-raised,#edf3f5)!important}\nhtml body.qk-clean.qk-clean.qk-clean [data-qk-branch-box] [data-qk-branch-list] li:has(.qk-only):hover{border-color:var(--qook-ui-text,#254d61)!important}\nhtml body.qk-clean.qk-clean.qk-clean [data-qk-branch-box] [data-qk-branch-list] .qk-only{background:var(--qook-ui-surface,#fff)!important;border:1px solid var(--qook-text)!important;border-radius:9px!important;padding:6px 9px!important;font:500 12px var(--qm-type)!important}\nhtml body.qk-clean.qk-clean.qk-clean [data-qk-branch-box] [data-qk-branch-list] .qk-only:hover{background:var(--qook-theme)!important;color:var(--qook-contrast,#fff)!important}\nhtml body.qk-clean.qk-clean.qk-clean #page_content [data-qk-branch-box] [data-qk-branch-list] li>a[data-bp-apply]{font-size:0!important;background:var(--qook-theme)!important;border-radius:10px!important}\nhtml body.qk-clean [data-qk-branch-box] [data-bp-apply]::after{content:attr(data-bp-apply);font:600 14px var(--qm-type);color:var(--qook-contrast,#fff);text-transform:none}\n.qe-pin button:first-child{max-width:210px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n\n.qm-six header button{color:var(--qook-contrast,#fff)}\n.qm-six footer button:hover{color:white}\nhtml body.qk-clean #page_content [data-qk-welcome] button[data-qk-trigger][data-dv-label] i{color:var(--qook-contrast,#fff)!important}\n\n/* A data continua sendo o controle nativo. */\nbody:not(.qk-clean) .qe-head{display:none!important}\nhtml body.qk-clean #page_content .qm-day:has(+.qe-head)>div:not(:first-child),\nhtml body.qk-clean #page_content .qm-day.qe-docked:has(+.qe-head){display:none!important}\nhtml body.qk-clean #page_content [data-qk-welcome]>.md-card-content:has(>.qe-date){\n display:grid!important;grid-template-columns:220px minmax(0,1fr);align-items:center;gap:10px\n}\nhtml body.qk-clean #page_content [data-qk-welcome] .qe-date{margin:0!important;box-shadow:none!important;background:var(--qook-ui-surface,#fff)!important}\nhtml body.qk-clean #page_content .qe-date>.md-card-content{padding:4px 8px!important}\nhtml body.qk-clean #page_content .qe-head{\n container-type:inline-size;grid-template-columns:repeat(12,minmax(0,1fr));gap:12px;\n background:transparent;padding:0;box-sizing:border-box;width:100%\n}\nhtml body.qk-clean #page_content .qe-head>.qe-stat{\n grid-column:span 4;position:relative;padding:17px 19px;box-sizing:border-box;\n background:var(--qook-ui-surface,#fff);box-shadow:inset 0 0 0 1px var(--qook-edge);color:var(--qook-text)!important;\n display:flex;flex-direction:column;justify-content:center;gap:5px;overflow-wrap:anywhere\n}\nhtml body.qk-clean #page_content .qe-head>.qe-stat>strong{color:var(--qook-ink)!important;font-size:clamp(22px,2cqi,26px);line-height:1.3}\nhtml body.qk-clean #page_content .qe-head>.qe-stat:first-child{\n order:-3;grid-column:span 6;background:var(--qook-theme);color:var(--qook-contrast)!important;padding:19px 23px\n}\nhtml body.qk-clean #page_content .qe-head>.qe-stat:first-child>strong{color:inherit!important;font-size:clamp(32px,3.45cqi,42px);letter-spacing:-.8px}\n.qe-head .qe-stat time{margin-left:auto;white-space:nowrap;font:400 13px/1.4 var(--qm-type);letter-spacing:0}\n.qe-head .qe-stat time:before{content:'Atualizado �s '}\n.qe-head .qe-label{display:flex;gap:7px;align-items:center;font:600 15px/1.35 var(--qm-type)}\n.qe-head .qe-info{position:relative;cursor:help;font:400 15px/1 sans-serif}\n.qe-head .qe-info span{display:none;position:absolute;top:22px;left:-150px;width:min(240px,65cqi);font:400 13px/1.5 var(--qm-type);background:var(--qook-ink);color:white;padding:12px;border-radius:8px;box-shadow:0 4px 16px #0002}\n.qe-head .qe-info:is(:hover,:focus) span{display:block;z-index:20}\n.qe-head .qe-facts{display:flex;flex-wrap:wrap;gap:10px 18px;margin-top:7px;font-size:12px}\n.qe-head .qe-facts div{flex:1 1 auto}\n.qe-head .qe-facts b{display:block;font-size:16px;margin-top:3px}\n.qe-head .qe-progress{font-size:12px;margin-top:5px}\n.qe-head .qe-progress:before{content:'';display:block;height:5px;border-radius:6px;background:linear-gradient(to right,currentColor var(--done),color-mix(in srgb,currentColor 23%,transparent) var(--done));margin-bottom:4px}\nhtml body.qk-clean #page_content .qe-head>.qe-stat:nth-child(2){order:-2;grid-column:span 3}\nhtml body.qk-clean #page_content .qe-head>.qe-stat:nth-child(6){order:-1;grid-column:span 3}\nhtml body.qk-clean #page_content .qe-head>.qe-stat[role=button]{text-decoration:none;cursor:pointer}\n.qe-head .qe-stat[role=button]:is(:hover,:focus-visible){outline:2px solid var(--qook-chart)}\n.qe-head .qe-stat[role=button]:after{content:'Ver proje��o ?';color:var(--qook-accent);font-size:12px;margin-top:4px}\nhtml body.qk-clean #page_content .qe-head>.qe-stat>[data-direction=up]{color:var(--qook-ui-positive,#14734a)!important}\nhtml body.qk-clean #page_content .qe-head>.qe-stat>[data-direction=down]{color:var(--qook-ui-negative,#ad3931)!important}\n@container(max-width:1000px){\n html body.qk-clean #page_content .qe-head>.qe-stat:first-child{grid-column:1/-1}\n html body.qk-clean #page_content .qe-head>.qe-stat:is(:nth-child(2),:nth-child(6)){grid-column:span 6}\n}\n@container(max-width:670px){\n html body.qk-clean #page_content .qe-head>.qe-stat:nth-child(n){grid-column:1/-1}\n .qe-head .qe-stat time:before{content:''}\n .qe-head .qe-info span{left:-125px}\n}\n@media(max-width:1050px){\n html body.qk-clean #page_content [data-qk-welcome]>.md-card-content:has(>.qe-date){grid-template-columns:minmax(0,1fr)}\n}\n\n/* Filtros de contexto e indicadores executivos. */\nhtml body.qk-clean #page_content{\n --qe-shadow:0 2px 4px #122c4410,0 7px 18px #122c4412;\n --qe-depth:color-mix(in srgb,var(--qook-theme) 42%,#102239);\n}\nhtml body.qk-clean #page_content [data-qk-welcome] .uk-grid:has(>.qe-date){\n display:flex!important;align-items:center;flex-wrap:wrap;row-gap:10px\n}\nhtml body.qk-clean #page_content [data-qk-welcome] .uk-grid:has(>.qe-date)>div:not(.qe-date):not(:has([data-qk-trigger])){\n width:auto!important;flex:1 1 200px;min-width:0\n}\nhtml body.qk-clean #page_content [data-qk-welcome] .uk-grid:has(>.qe-date)>div:has([data-qk-trigger]){\n flex:0 1 auto;padding-left:12px!important;text-align:left!important\n}\nhtml body.qk-clean #page_content [data-qk-welcome] .qe-date[data-qk-card]{\n flex:0 0 218px;width:218px!important;max-width:100%;padding:0!important;box-sizing:border-box;\n border:1px solid var(--qook-chart)!important;border-radius:10px!important;\n box-shadow:0 2px 6px #14395718!important;background:var(--qook-ui-surface,#fff)!important\n}\nhtml body.qk-clean #page_content .qe-date[data-qk-card] label{\n color:var(--qook-accent)!important;font:600 13px/1.2 var(--qm-type)!important\n}\nhtml body.qk-clean #page_content .qe-date[data-qk-card] input{\n font:500 18px/1.4 var(--qm-type)!important;color:var(--qook-ink)!important;border:0!important\n}\nhtml body.qk-clean #page_content .qe-head{gap:16px}\nhtml body.qk-clean #page_content .qe-head>.qe-stat,\nhtml body.qk-clean #page_content #qx-orders{\n box-shadow:var(--qe-shadow)!important;border:1px solid #182c401a;border-radius:14px;\n font-family:var(--qm-type);font-variant-numeric:tabular-nums\n}\nhtml body.qk-clean #page_content .qe-head>.qe-stat{padding:16px 20px;justify-content:flex-start;gap:4px;color:var(--qook-ui-text,#324254)!important}\nhtml body.qk-clean #page_content .qe-head>.qe-stat .qe-label{\n font:600 20px/1.25 var(--qm-type);letter-spacing:-.3px;color:inherit;gap:8px;flex-wrap:wrap;margin:0 0 4px\n}\nhtml body.qk-clean #page_content .qe-head>.qe-stat>strong{\n font:500 clamp(24px,2.2cqi,31px)/1.18 var(--qm-type);letter-spacing:-.6px\n}\nhtml body.qk-clean #page_content .qe-head>.qe-stat>small{font:400 14px/1.4 var(--qm-type)}\nhtml body.qk-clean #page_content .qe-head>.qe-stat:first-child{\n padding:16px 20px;color:var(--qook-contrast)!important;\n background:linear-gradient(115deg,var(--qook-theme),color-mix(in srgb,var(--qook-theme) 85%,var(--qook-accent)));\n box-shadow:0 3px 6px #16263914,0 9px 20px color-mix(in srgb,var(--qook-theme) 23%,transparent)!important\n}\nhtml body.qk-clean #page_content .qe-head>.qe-stat:first-child>strong{\n color:inherit!important;font-weight:600;font-size:clamp(35px,3.6cqi,46px);letter-spacing:-1.2px\n}\nhtml body.qk-clean #page_content .qe-head>.qe-stat:first-child>small{color:inherit!important}\n.qe-stat .qe-facts{font:400 14px/1.35 var(--qm-type)}\n.qe-stat .qe-facts b{font:500 19px/1.25 var(--qm-type)}\n.qe-stat .qe-progress,.qe-stat .qe-info{font-size:14px}\nhtml body.qk-clean #page_content .qe-head>.qe-stat:nth-child(2){\n background:linear-gradient(125deg,var(--qe-depth),#13273e);color:white!important\n}\nhtml body.qk-clean #page_content .qe-head>.qe-stat:nth-child(2)>strong,\nhtml body.qk-clean #page_content .qe-head>.qe-stat:nth-child(2):after{color:white!important}\nhtml body.qk-clean #page_content .qe-head>.qe-stat:nth-child(2)>small[data-direction=down]{color:#ffb9b3!important}\nhtml body.qk-clean #page_content .qe-head>.qe-stat:nth-child(2)>small[data-direction=up]{color:#82efbf!important}\nhtml body.qk-clean #page_content .qe-head>.qe-stat:nth-child(4){border-top:3px solid var(--qook-theme);padding-top:14px}\nhtml body.qk-clean #page_content .qe-head>.qe-stat[role=button]:after{font:500 14px/1.3 var(--qm-type);margin-top:auto;padding-top:4px}\nhtml body.qk-clean #page_content .qe-head>.qe-stat:has(.qe-info:is(:hover,:focus)){z-index:4}\n@container(max-width:490px){\n .qe-head .qe-stat time{position:static;order:5}\n .qe-head .qe-stat time:before{content:'Atualizado �s '}\n}\n\n\n/* Resumo di�rio: valor e compara��o � esquerda, indicadores � direita. */\nhtml body.qk-clean #page_content .qe-head>.qe-stat:first-child{\n container-type:inline-size;display:grid;align-content:start;\n grid-template-columns:auto;grid-auto-columns:minmax(0,1fr);row-gap:4px;justify-content:stretch\n}\n.qe-head>.qe-stat:first-child>:is(.qe-label,.qe-progress,time){grid-column:1/-1}\n.qe-head>.qe-stat:first-child>.qe-facts{min-width:0;align-items:center}\n@container (min-width:565px){\n .qe-head>.qe-stat:first-child>.qe-label{grid-column:1/3}\n .qe-head>.qe-stat:first-child>strong{grid-area:2/1;align-self:center}\n .qe-head>.qe-stat:first-child>small{grid-area:3/1;max-width:35cqi}\n .qe-head>.qe-stat:first-child>.qe-facts{\n   grid-area:2/2/4/3;align-self:center;margin:0 0 0 2cqi;gap:8px 1.6cqi;\n   padding-left:2cqi;border-left:1px solid color-mix(in srgb,currentColor 30%,transparent);\n   font-size:clamp(13px,2cqi,15px)\n }\n .qe-head>.qe-stat:first-child>.qe-facts div{flex:1 1 auto;min-width:min-content}\n .qe-head>.qe-stat:first-child>.qe-facts b{font-size:clamp(16px,2.6cqi,20px);white-space:nowrap}\n .qe-head>.qe-stat:first-child>.qe-progress{grid-column:1/3}\n html body.qk-clean #page_content .qe-head>.qe-stat:first-child>strong{font-size:clamp(30px,5.6cqi,44px)}\n}\n\n.qe-head .qe-stat .qe-progress{font-weight:400;margin-top:8px}\n#qm-forecast :is(.qf-kpis,.qe-shift){gap:16px}\n#qm-forecast :is(.qf-kpis,.qe-shift)>div{padding:16px;font:500 16px/1.35 var(--qm-type)}\n#qm-forecast :is(.qf-kpis,.qe-shift) strong,#qx-orders strong{font-weight:500;margin-top:4px}\n#qm-forecast :is(.qf-kpis,.qe-shift) small{font:400 13px/1.4 var(--qm-type)}\n#qx-orders>div{gap:16px;margin-top:16px}\n@container(max-width:670px){\n html body.qk-clean #page_content .qe-head>.qe-stat .qe-label{font-size:18px}\n}");
(()=>{
const home=()=>location.pathname==='/site/' && /^#\/?(?:\?.*)?$/.test(location.hash);
const all=(q,r=document)=>Array.from(r.querySelectorAll(q));
const cardSelector='.md-card,.uk-card,.uk-panel-box';
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
const fee=s=>/^taxa (?:de )?(?:servicos?|entregas?)(?:\s*[---/]\s*(?:und?|unid\.?|unidade|kg|g|lt|l)|\s*\((?:und?|unidade|kg|g|lt|l)\))?$/.test(norm(s));
function products(h,card,target){
 const table=target||card.querySelector('table');
 if(!table)return;
 table.dataset.qkRank='';
 const rows=Array.from(table.rows).filter(r=>r.cells.length>=3&&r.cells[0].tagName==='TD');
 const values=[];
 for(const r of rows){
   const skip=fee(r.cells[0].textContent);
   r.toggleAttribute('data-qk-fee',skip);
   if(!skip)values.push([r,Number(r.cells[r.cells.length-1].textContent.replace(/[^\d,-]/g,'').replace(',','.'))]);
 }
 const max=Math.max(0,...values.map(([,n])=>n||0));
 for(const [r,n] of values)r.style.setProperty('--qk-width',max&&n>0?(100*n/max).toFixed(2)+'%':'0%');
 const period=/mes/.test(norm(h.textContent))?'M�s':'Dia';
 if(rows.length)h.dataset.qkTitle='Produtos mais vendidos  �  '+period+'  ('+values.length+')';
 else delete h.dataset.qkTitle;
}
// Centro vazado sobre o conjunto de setores. Mant�m os eventos do gr�fico original.
function donut(card){
 const svg=all('svg',card).find(s=>s.clientWidth>190&&s.clientHeight>160);
 if(!svg)return;
 const paths=all('path',svg).filter(p=>/[aA]/.test(p.getAttribute('d')||'')&&p.getBoundingClientRect().width>1&&getComputedStyle(p).fill!=='none');
 if(paths.length<2||!svg.getScreenCTM())return;
 const boxes=paths.map(p=>p.getBoundingClientRect());
 const x=Math.min(...boxes.map(b=>b.left)),y=Math.min(...boxes.map(b=>b.top));
 const w=Math.max(...boxes.map(b=>b.right))-x,h=Math.max(...boxes.map(b=>b.bottom))-y;
 if(w<130||Math.abs(w-h)>5)return;
 const matrix=svg.getScreenCTM().inverse();
 const pt=new DOMPoint(x+w/2,y+h/2).matrixTransform(matrix);
 let hole=svg.querySelector('.qk-hole');
 if(!hole){
   hole=document.createElementNS('http://www.w3.org/2000/svg','circle');
   hole.setAttribute('class','qk-hole');hole.setAttribute('aria-hidden','true');
   hole.style.cssText='fill:white;stroke:none;pointer-events:none';svg.append(hole);
 }
 hole.setAttribute('cx',pt.x);hole.setAttribute('cy',pt.y);hole.setAttribute('r',w*.245*matrix.a);
}
function branches(top){
 if(!top)return;
 const trigger=all('button',top).find(e=>norm(e.textContent).startsWith('filiais'));
 if(trigger)trigger.dataset.qkTrigger='';
 const every=all('a',top).find(e=>norm(e.textContent).endsWith('todas as filiais'));
 const list=every?.closest('ul');
 if(!list)return;
 const apply=all('a',list).find(e=>norm(e.textContent)==='aplicar');
 if(!apply)return;
 const box=list.closest('.uk-dropdown,.uk-dropdown-scrollable,.dropdown-menu')||list;
 box.dataset.qkBranchBox='';
 list.dataset.qkBranchList='';
 apply.dataset.qkApply='';
 const choices=all('li > a',list).filter(a=>a!==apply&&a!==every&&a.textContent.trim());
 const checked=a=>{
   const input=a.querySelector('input[type=checkbox]');
   if(input)return input.checked;
   const aria=a.querySelector('[aria-checked]')||a.closest('[aria-checked]');
   if(aria)return aria.getAttribute('aria-checked')==='true';
   const mark=a.querySelector('.icheckbox_md,.uk-checkbox,.icheckbox');
   if(mark)return mark.classList.contains('checked');
   const icon=a.querySelector('i,.material-icons');
   if(icon&&/[\ue5ca\ue834]|^check$/.test(icon.textContent.trim()))return getComputedStyle(icon).visibility!=='hidden'&&getComputedStyle(icon).opacity!=='0'&&getComputedStyle(icon).display!=='none';
   if(/[\ue5ca\ue834]/.test(a.textContent))return true;
   if(/[\ue835]/.test(a.textContent))return false;
   return null;
 };
 function paint(){
   for(const a of [...choices,every])a.parentElement.dataset.qkOption=checked(a)===true?'yes':'no';
 }
 paint();
 if(!list.dataset.qkWatch){
   list.dataset.qkWatch='1';
   list.addEventListener('click',()=>setTimeout(()=>branches(top),80));
 }
 for(const a of choices){
   const row=a.parentElement;
   if(row.querySelector('.qk-only')||choices.length<2||choices.some(x=>checked(x)===null))continue;
   const btn=document.createElement('button');
   btn.type='button';btn.className='qk-only';btn.textContent='S� esta';
   btn.title='Selecionar somente '+a.textContent.replace(/[\ue000-\uf8ff]/g,'').trim();
   btn.onclick=async e=>{
     e.preventDefault();e.stopPropagation();
     const target=choices.indexOf(a);btn.textContent='.';
     const fresh=()=>all('li > a',list).filter(x=>x.textContent.trim()&&norm(x.textContent)!=='aplicar'&&!norm(x.textContent).endsWith('todas as filiais'));
     if(target<0||list.dataset.qkBusy)return;
     list.dataset.qkBusy='1';
     try{
       for(const idx of [target,...choices.map((_,i)=>i).filter(i=>i!==target)]){
         const items=fresh();
         if(!list.isConnected||items.length!==choices.length)break;
         if(idx!==target&&checked(items[target])!==true)break;
         if(checked(items[idx])===(idx!==target)){
           (items[idx].querySelector('.iCheck-helper,ins,input[type=checkbox],label,.icheckbox_md')||items[idx]).click();
           for(let t=0;t<24;t++){
             await new Promise(resolve=>setTimeout(resolve,80));
             const current=fresh()[idx];
             if(current&&checked(current)===(idx===target))break;
           }
         }
       }
     }finally{delete list.dataset.qkBusy;btn.textContent='S� esta';}
     branches(top);
   };
   row.append(btn);
 }
}

function polish(cards,welcome){
  for(const table of all('table',document)){
  if(table.closest('.uk-modal,[role=dialog],#sidebar_main'))continue;
  const head=Array.from(table.rows[0]?.cells||[],cell=>norm(cell.textContent));
  if(head.length!==3||!head[0].includes('produto')||!head[1].includes('vendida')||!head[2].includes('vendido'))continue;
  let parent=table.parentElement;
  while(parent&&parent!==document.body&&parent.querySelectorAll('table').length===1){
    const title=all('h1,h2,h3,h4,h5,h6,.md-card-toolbar-heading-text',parent).find(e=>norm(e.textContent).includes('produtos mais vendidos'));
    if(title){products(title,parent,table);break}
    parent=parent.parentElement;
  }
 }
 const top=welcome?.closest(cardSelector);
 branches(top);
 if(top){
   for(const dot of all('.dot,.uk-dotnav')){
     const wrap=dot.parentElement;
     if(wrap&&wrap.children.length<=10&&!wrap.textContent.trim()&&!wrap.querySelector('input,button,table,svg,img')&&(wrap.compareDocumentPosition(top)&Node.DOCUMENT_POSITION_FOLLOWING))wrap.dataset.qkDots='';
   }
 }
 if(top)top.dataset.qkWelcome='';
 for(const card of cards){
   const metric=!card.querySelector(cardSelector+',table,input,button,.md-card-toolbar')&&card.textContent.length<300&&/vendas de hoje|recebimentos do dia|clientes atendidos|ticket medio|comandas abertas|valor total em aberto|qtde. itens em aberto|total de vendas|vendas a prazo/.test(norm(card.textContent));
   card.toggleAttribute('data-qk-metric',metric);
   for(const h of all('h1,h2,h3,h4,h5,h6',card)){
     if(h.closest(cardSelector)!==card)continue;
     const name=norm(h.textContent);
     
     if(/^(grupos de produtos|formas de pagamentos)$/.test(name))donut(card);
     if(name.startsWith('resumo de comandas em aberto'))card.dataset.qkCommands='';if(name.startsWith('resumo de comandas em aberto'))h.dataset.qkTitle='Comandas em aberto';
     if(name==='resumo do mes de referencia')card.dataset.qkMonth='';if(name==='resumo do mes de referencia')h.dataset.qkTitle='Vis�o mensal';
   }
 }
}

function render(){
 const body=document.body;
 if(!home()){body.classList.remove('qk-clean');return}
 const root=document.querySelector('#page_content')||body;
 const cards=all(cardSelector,root).filter(e=>!e.closest('.uk-modal,[role=dialog],#sidebar_main,#sidebar_secondary,#header_main'));
 const welcome=all('h1,h2,h3,h4,h5,h6',root).find(e=>/^bem-vindo/i.test(e.textContent.trim()));
 const sales=cards.find(e=>/Vendas de hoje/i.test(e.textContent)&&e.textContent.length<250);
 if(!welcome&&!sales){body.classList.remove('qk-clean');return}
 body.classList.add('qk-clean');
 for(const card of cards)card.dataset.qkCard=card===sales?'sales':'panel';
 summarySlot(sales);
 polish(cards,welcome);
 // Apenas o carrossel acima da sauda��o, nunca os gr�ficos ou o cabe�alho.
 if(!welcome)return;
 const before=e=>e&&!e.contains(welcome)&&!!(e.compareDocumentPosition(welcome)&Node.DOCUMENT_POSITION_FOLLOWING);
 const safe=e=>e&&e!==root&&e!==body&&before(e)&&
   !e.closest('#sidebar_main,#header_main,#sidebar_secondary,[role=dialog],.uk-modal')&&
   !e.querySelector('input,select,table,canvas,form,nav,#header_main,#sidebar_main,[role=alert]');
 const arrows=all('a,button,span',root).filter(e=>before(e)&&/^[??]$/.test(e.textContent.trim()));
 let banner=arrows[0]?.parentElement;
 while(safe(banner)&&!(banner.querySelector('img')&&arrows.length>=2&&arrows.every(e=>banner.contains(e))))banner=banner.parentElement;
 if(!safe(banner)||!banner.querySelector('img'))banner=all('.slideshow-container,.carousel,.uk-slideshow,[class*="banner" i],[id*="banner" i]',root).find(e=>safe(e)&&e.querySelector('img'));
 if(!safe(banner))return;
 const dots=banner.nextElementSibling;
 if(safe(dots)&&!dots.textContent.trim()&&dots.querySelector('.dot,.uk-dotnav'))dots.dataset.qkBanner='';
 while(safe(banner.parentElement)&&banner.parentElement.children.length===1)banner=banner.parentElement;
 banner.dataset.qkBanner='';
}
listen(window,'resize',schedule);
let timer;
function schedule(){
 if(timer)return;
 timer=setTimeout(()=>{timer=0;render()},160);
}
const observer=new MutationObserver(()=>{
 if(!home()&&!document.body.classList.contains('qk-clean'))return;
 // Monte a linha antes da pintura inicial. Mantenha a atualiza��o pesada agrupada.
 if(home()&&!document.querySelector('#page_content .qm-day + .qe-head')){
   const root=document.querySelector('#page_content');
   const sale=root&&all(cardSelector,root).find(e=>e.textContent.length<250&&/Vendas de hoje/i.test(e.textContent)&&!e.closest('.uk-modal,[role=dialog]'));
   if(summarySlot(sale))document.body.classList.add('qk-clean');
 }
 schedule();
});
observer.observe(document.body,{childList:true,subtree:true,characterData:true});
listen(window,'pageshow',render);
onExit(()=>{observer.disconnect();clearTimeout(timer);document.body.classList.remove('qk-clean')});
render();
})();
// Formato de Home/QueryGetChartsInfo. As datas sem linha n�o s�o vendas zero.
function chartRows(response){
 if(Number(response?.Status)!==0)throw Error('Consulta recusada');
 const raw=typeof response.ResultSet==='string'?JSON.parse(response.ResultSet):response.ResultSet;
 if(!Array.isArray(raw?.ResultSet))throw Error('Resposta inv�lida');
 return raw.ResultSet.map(row=>{
   const r=Object.fromEntries(Object.entries(row).map(([k,v])=>[k.toLowerCase(),v]));
   if(Number(r.cd_erro)!==0)throw Error('Falha na consulta');
   return r;
 });
}
const branchName=s=>String(s||'').trim().replace(/\s+/g,' ').toUpperCase();
const chartNumber=x=>x==null||String(x).trim()===''||!Number.isFinite(Number(x))?null:Number(x);
function chartBranch(rows,name){
 const list=rows.filter(r=>Number(r.tp_reg)===12&&branchName(r.dt_ultatu)===name);
 return list.length===1&&/^\d+$/.test(list[0].it_camera)?String(list[0].it_camera):null;
}
function readCharts(rows,date,name){
 const group=n=>rows.filter(r=>Number(r.tp_reg)===n);
 const selected=group(12).filter(r=>Number(r.nr_qtvend)===1);
 if(name!=='Unidade atual'&&(selected.length!==1||branchName(selected[0].dt_ultatu)!==name))throw Error('Filial diferente');
 const summary=group(8)[0];
 if(!summary||group(8).length!==1)throw Error('Resumo indispon�vel');
 const num=chartNumber,amount=num(summary.vl_vndmes),sales=num(summary.vl_vndhj),clients=num(summary.it_climes);
 if(amount==null||sales==null)throw Error('Totais indispon�veis');
 const hours=group(9).map(r=>({h:num(r.dt_movto),v:num(r.vl_vndhj),m:num(r.vl_vndmes)})).sort((a,b)=>a.h-b.h);
 const hourly=hours.length&&hours.every((r,i)=>Number.isInteger(r.h)&&r.h>=0&&r.h<24&&(!i||r.h!==hours[i-1].h)&&r.v!=null&&r.m!=null)&&Math.abs(hours.reduce((s,r)=>s+r.v,0)-sales)<.05;
 const end=Number(date.slice(0,2)),daily=Array(end).fill(null),counts=Array(end).fill(null);
 let valid=true;
 for(const r of group(7)){
   const day=num(r.dt_movto),value=num(r.vl_totvend);
   if(!Number.isInteger(day)||day<1||day>end||daily[day-1]!=null||value==null){valid=false;break}
   daily[day-1]=value;counts[day-1]=num(r.nr_qtvend);
 }
 const known=daily.filter(Number.isFinite);
 valid=valid&&known.length>0&&Math.abs(known.reduce((a,b)=>a+b,0)-amount)<.05&&Math.abs((daily.at(-1)??0)-sales)<.05;
 const hasCounts=valid&&clients!=null&&counts.filter(Number.isFinite).length===known.length&&counts.reduce((s,v)=>s+(v??0),0)===clients;
 const yearData=Array(12).fill(null);
 for(const r of group(2))if(Number(r.dt_movto)>=1&&Number(r.dt_movto)<=12)yearData[Number(r.dt_movto)-1]=num(r.vl_totvend);
 const pay={},payments=group(5).filter(r=>r.vc_usr&&num(r.vl_totvend)!=null)
   .map(r=>({data:{id:r.vc_usr},value:num(r.vl_totvend)}));
 if(payments.length){
   for(const d of paymentGroups(payments))pay[d.data.id]=d.value;
   pay.total=payments.reduce((s,d)=>s+d.value,0);
 }
 const rank={};
 for(const [key,id] of Object.entries({prodM:4,prodD:14,sellerM:3,sellerD:13})){
   rank[key]=group(id).map(r=>({n:String(r.vc_usr||'').trim(),v:num(r.vl_totvend),qty:num(r.nr_qtvend)}))
    .filter(r=>r.n&&r.v>0&&(!key.startsWith('prod')||r.qty!=null&&!/^taxas? (?:de )?(servi[c�]o|entrega|operacion)/i.test(r.n)));
 }
 return {data:hourly?hours:null,month:{amount,sales,clients,ticket:num(summary.vl_tmedmes),cost:num(group(11)[0]?.vl_vndmes),
   daily:valid?daily:null,dailyClients:hasCounts?counts:null,rank,pay,yearData,fromApi:true}};
}
const branchLists=new Map();
async function loadStore(scope,name,dates,monthly=false){
 if(signal.aborted||!onHome()||jobs.size||!dates.length)return;
 const account=identity(),id=storeKey(scope,name,dates[0]);
 let cancelled=false;
 const job={stop(){cancelled=true;jobs.delete(id)}};
 jobs.set(id,job);
 const current=()=>!cancelled&&!signal.aborted&&onHome()&&account===identity()&&document.querySelector('#qm-forecast');
 try{
   for(const date of dates){
     if(!current())break;
     const key=storeKey(scope,name,date),cache=monthly?qxMonths:stores;
     if(cache.has(key))continue;
     try{
       const api=window.angular.element(document.querySelector('main')||document.body).injector().get('FacNodeHttp');
       const query=async CONSO=>chartRows(await api.Post('QueryApi',{Query:'site/Home/QueryGetChartsInfo',
         QueryParameter:{DT_MOVTO:Number(date.split('/').reverse().join('')),CONSO}},false,undefined,20000));
       let rows,code=null;
       if(name!=='Unidade atual'){
         if(!branchLists.has(scope)){
           rows=await query(null);
           if(!current())break;
           branchLists.set(scope,rows.filter(r=>Number(r.tp_reg)===12));
         }
         code=chartBranch(branchLists.get(scope),name);
         if(!code)throw Error('Filial amb�gua');
         const selected=rows?.filter(r=>Number(r.tp_reg)===12&&Number(r.nr_qtvend)===1);
         if(selected?.length!==1||String(selected[0].it_camera)!==code)rows=null;
       }
       rows??=await query(code);
       if(!current())break;
       const {data,month}=readCharts(rows,date,name),at=Date.now();
       if(data)stores.set(key,{data,at});
       else if(!stores.has(key))stores.set(key,{failed:true,at});
       qxMonths.set(key,{...month,at});
     }catch{
       if(current()){
         cache.set(key,{failed:true,at:Date.now()});
         if(!monthly&&!qxMonths.has(key))qxMonths.set(key,{failed:true,at:Date.now()});
       }
       break;
     }
     if(dates.length>1)await new Promise(resolve=>setTimeout(resolve,150));
   }
 }finally{if(jobs.get(id)===job)jobs.delete(id)}
}
function details(item,origin){
 const dlg=document.createElement('dialog');dlg.className='qm-pay-detail';
 const add=(parent,tag,t)=>{const el=document.createElement(tag);el.textContent=t;parent.append(el);return el};
 const closeBtn=add(dlg,'button','�');closeBtn.setAttribute('aria-label','Fechar');closeBtn.onclick=()=>dlg.close();
 dlg.setAttribute('aria-label','Pagamentos em '+item.data.id);
 const money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 add(dlg,'header',item.data.id+' � M�s de refer�ncia');
 add(dlg,'p',money(item.value));
 add(dlg,'small',item.parts.length?'Participa��o de cada modalidade no grupo':'Nenhum pagamento neste grupo.');
const context=document.querySelector('#qm-forecast')?._dash;
if(context){const prev=context.ledger.map(l=>l.months[1]?.pay),v=sumAll(prev.map(m=>m?.[item.data.id])),s=sumAll(prev.map(m=>m?.total)),cur=context.read?.pay?.total;
if(v!=null&&s>0&&cur>0)add(dlg,'small','M�s anterior � '+qxPercent(v,s)+'   /   Varia��o '+((item.value/cur-v/s)*100).toLocaleString('pt-BR',{maximumFractionDigits:2,signDisplay:'exceptZero'})+' p.p.')}
 for(const part of item.parts){
 const r=add(dlg,'section','');
 add(r,'span',String(part.data.id));add(r,'b',money(part.value));add(r,'strong',(part.value/item.value).toLocaleString('pt-BR',{style:'percent',minimumFractionDigits:1}));
 }
 dlg.addEventListener('close',()=>{dlg.remove();if(origin.isConnected)origin.focus({preventScroll:true})});
 dlg.onclick=e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}};
 onExit(()=>dlg.remove()); document.body.append(dlg);dlg.showModal();
}
function cmc(){
 for(const h of document.querySelectorAll('#page_content .md-card-toolbar-heading-text')){
 if(!/^Vendas\s*x\s*Compras? no m[e�]s/i.test(h.textContent.trim()))continue;
 h.dataset.qkTitle='CMC - '+h.textContent.trim().replace(/Compra no/i,'Compras no');
 const card=h.closest('[data-qk-card]');if(!card)continue;
 const chart=card.querySelector('svg .c3-chart-bars')?.closest('svg');
 let box=card.querySelector('.qm-cmc');
 if(!chart){box?.remove();continue}
 const bars=[...chart.querySelectorAll('path.c3-bar')].map(p=>p.__data__);
 const labels=[...chart.querySelectorAll('.c3-legend-item text')].map(t=>t.textContent);
 const value=re=>{const found=bars.filter(d=>d&&re.test(d.id));if(found.length===1)return found[0].value;
 return bars.length===3&&labels.length===3?bars[labels.findIndex(t=>re.test(t))]?.value:null};
 const sales=value(/venda/i),cost=value(/compra/i),profit=value(/diferen|lucro/i);
 if(![sales,cost,profit].every(Number.isFinite)||Math.abs(sales-cost-profit)>.05){box?.remove();continue}
 const key=[sales,cost,profit].join('/');
 if(box?.dataset.key===key)continue;
 if(!box){box=document.createElement('section');box.className='qm-cmc';chart.parentElement.before(box)}
 box.replaceChildren();box.dataset.key=key;
 for(const [label,amount] of [['COMPRAS',cost],['LUCRO BRUTO EST.',profit],['VENDAS',sales]])qxNode(qxNode(box,'span',label),'b',qxMoney(amount));
 for(const [name,n] of [['CMC %',cost],['LUCRO BRUTO EST. %',profit]]){
 const el=document.createElement('span'),v=document.createElement('b');
 el.title=n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+' � '+sales.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 v.textContent=sales?(n/sales).toLocaleString('pt-BR',{style:'percent',minimumFractionDigits:2}):'-';
 el.append(name,v);box.append(el);
 }
 if(sales>0&&cost>=0&&profit>=0){const rail=qxNode(box,"div");rail.style.cssText="height:8px;flex-basis:100%;border-radius:8px;background:linear-gradient(to right,#b38b55 "+cost/sales*100+"%,var(--qook-accent) "+cost/sales*100+"%)";rail.title="Compras e diferen�a sobre as vendas";}
 qxNode(box,"small","Lucro bruto estimado = vendas - compras, sem ajuste de estoque. CMC = compras � vendas.");
 for(const label of chart.querySelectorAll(".c3-legend-item text,.c3-axis-x text"))if(/^lucro$/i.test(label.textContent.trim()))label.textContent="Diferen�a";
 }
}
function paymentGroups(source){const parts=new Map();
 const map=new Map(['Cr�dito','D�bito','Pix','Dinheiro','Outros'].map(k=>[k,0]));
 for(const d of source){
 const name=String(d.data.id).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ');
 const type=/\bPIX\b/.test(name)?'Pix':/\bDINHEIRO\b/.test(name)?'Dinheiro':/\b(?:VOUCHER|VALE|CREDITO LOJA|CREDITO DE CLIENTE)\b/.test(name)?'Outros':/\bCREDITO\b/.test(name)?'Cr�dito':/\bDEBITO\b/.test(name)?'D�bito':'Outros';
 map.set(type,map.get(type)+d.value);if(!parts.has(type))parts.set(type,[]);parts.get(type).push(d);
 }
 return [...map].map(([id,value])=>({data:{id},value,parts:parts.get(id)||[]})).sort((a,b)=>b.value-a.value);
}

const months='janeiro fevereiro mar�o abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');


let offset=0,busy=false;
function calendar(){
 const picker=document.querySelector('.uk-datepicker');
 if(!picker?.offsetWidth||!document.body.classList.contains('qk-clean')){offset=0;return}
 if(busy)return;
 const input=document.querySelector('.qe-date input,.qm-day input')||[...document.querySelectorAll('#page_content input')].find(el=>/^\d\d\/\d\d\/\d{4}$/.test(el.value));
 if(!input)return;
 const now=new Date(),format=date=>date.toLocaleDateString('pt-BR');
 const current=new Date(now.getFullYear(),now.getMonth()+offset,1,12);
 const pair=[new Date(current.getFullYear(),current.getMonth()-1,1,12),current];
 const key=format(current)+input.value;
 const prev=picker.querySelector('.qm-six');
 if(prev?.dataset.key===key)return;
 prev?.remove();
 function nativeMonth(){
 const h=picker.querySelector('.uk-datepicker-heading'),sel=h?.querySelectorAll('select');
 if(sel?.length>=2)return Number(sel[1].value)*12+sel[0].selectedIndex;
 const text=h?.textContent.toLowerCase()||'';
 return Number(text.match(/\d{4}/)?.[0])*12+months.findIndex(t=>text.includes(t));
 }
 function choose(date){
 const target=date.getFullYear()*12+date.getMonth();
 busy=true;
 function step(){
 const diff=target-nativeMonth();
 if(!Number.isFinite(diff)||Math.abs(diff)>120){busy=false;return}
 if(diff){
 const arrow=picker.querySelector(diff<0?'.uk-datepicker-previous':'.uk-datepicker-next');
 const before=nativeMonth();arrow?.click();
 if(nativeMonth()===before){busy=false;return}
 requestAnimationFrame(step);return;
 }
 const day=[...picker.querySelectorAll('table td a:not(.uk-datepicker-table-muted)')].find(el=>Number(el.textContent)===date.getDate());
 busy=false;offset=0;day?.click();
 }
 step();
 }
 const pane=document.createElement('div');pane.className='qm-six';pane.dataset.key=key;
 const node=(tag,t,parent)=>{const n=document.createElement(tag);n.textContent=t;parent.append(n);return n};
 const button=(parent,t,label,fn)=>{const n=node('button',t,parent);n.type='button';n.setAttribute('aria-label',label);n.onclick=e=>{e.preventDefault();e.stopPropagation();fn()};return n};
 const wrap=node('div','',pane);wrap.className='qm-months';
 const weekdays=['DOM','SEG','TER','QUA','QUI','SEX','S�B'];
 const start=[0,1,6,2,5,3,4].find(w=>pair.every(m=>(m.getDay()-w+7)%7+new Date(m.getFullYear(),m.getMonth()+1,0).getDate()<=35));
 for(const m of pair){
 const col=node('article','',wrap);
 node('header',months[m.getMonth()]+' '+m.getFullYear(),col);
 const grid=node('section','',col);
 for(let j=0;j<7;j++)node('small',weekdays[(start+j)%7],grid);
 const gap=(m.getDay()-start+7)%7;
 for(let i=0;i<35;i++){
 const date=new Date(m.getFullYear(),m.getMonth(),1+i-gap,12);
 const day=button(grid,date.getDate(),format(date),()=>choose(date));
 day.title=format(date);
 if(date.getMonth()!==m.getMonth()){day.className='qm-old';day.tabIndex=-1}
 else{day.setAttribute('aria-pressed',String(format(date)===input.value));if(format(date)===format(now))day.setAttribute('aria-current','date')}
 }
 }
 const foot=node('footer','',pane);
 button(foot,'< Anterior','M�s anterior',()=>{offset--;calendar()});
 button(foot,'Hoje','Selecionar hoje',()=>choose(now));
 button(foot,'Pr�ximo >','M�s seguinte',()=>{offset++;calendar()});
 picker.classList.add('qm-weeks');picker.append(pane);
 if(picker.getBoundingClientRect().right>innerWidth-8)picker.style.left=Math.max(6,innerWidth-picker.offsetWidth-18)+'px';
}
listen(document,'click',()=>requestAnimationFrame(calendar),true);
listen(document,'focusin',()=>requestAnimationFrame(calendar),true);
every(calendar,250);
function palette(){
 for(const icon of document.querySelectorAll('#page_content canvas,#page_content .peity,#page_content .md-card-content img,#page_content svg:not(.c3 svg)')){
 if(icon.clientWidth>100||icon.clientHeight>85||!icon.closest('[data-qk-card]')||! /clientes registrados/i.test(icon.closest('[data-qk-card]').textContent))continue;
 icon.style.setProperty('filter','grayscale(1) opacity(.72)','important');
 }
 for(const h of document.querySelectorAll('#page_content .md-card-toolbar-heading-text')){
 const card=h.closest('[data-qk-card]');
 if(!card)continue;
 if(/portaria/i.test(h.textContent)){
 card.setAttribute('data-qm-door','');
 for(const icon of card.querySelectorAll('canvas,img,svg,.peity,.uk-float-right,.md-card-icon')){
 if(icon.clientWidth>110||icon.clientHeight>100||icon.closest('.md-card-toolbar'))continue;
 icon.style.setProperty('filter','grayscale(1) opacity(.72)','important');
 }
 continue;
}
 if(!/vendas?\s|compra no/i.test(h.textContent))continue;
 const svg=card.querySelector('svg:has(.c3-chart-bars,.c3-chart-lines)');
 if(!svg||svg.querySelector('.qk-hole'))continue;
 const labels=[...svg.querySelectorAll('.c3-legend-item text')].map(t=>t.textContent);
 const color=id=>{const i=labels.indexOf(id),name=String(id);
 if(/compra/i.test(name))return '#b38b55';
 if(/lucro|diferen/i.test(name))return '#24292b';
 if(/cliente|quantidade/i.test(name))return 'var(--qook-panel)';
 if(/vendas? no dia/i.test(name))return 'var(--qook-ink)';
 return ['var(--qook-chart)','#353b3c','#9a7961','var(--qook-chart)'][Math.max(i,0)%4]};
 const paint=(el,col,fill,stroke)=>{
 if(!el)return;
 if(fill)el.style.setProperty('fill',col,'important');
 if(stroke)el.style.setProperty('stroke',col,'important');
 };
 for(const p of svg.querySelectorAll('path.c3-bar,path.c3-line,.c3-circle,path.c3-area')){
 const d=p.__data__,id=d?.id??d?.[0]?.id??p.closest('.c3-target')?.__data__?.id;
 paint(p,color(id),!p.classList.contains('c3-line'),!p.classList.contains('c3-area'));
 }
 for(const g of svg.querySelectorAll('.c3-legend-item')){
 const tile=g.querySelector('.c3-legend-item-tile')||g.querySelector('line,rect:not(.c3-legend-item-event)');paint(tile,color(g.querySelector('text')?.textContent),true,true);
 }
 }
}
function qWeight(cut){return cut<14?.75:cut<16?0:cut<20?.5:cut<22?.75:.25}
function qProjection(rows,cut){
 const sum=(list,k)=>list.reduce((a,r)=>a+r[k],0);
 const closed=rows.filter(r=>r.h<cut),actual=sum(closed,'v'),base=sum(closed,'m');
 const factor=base>0?actual/base:null;
 const values=rows.map(r=>r.h<cut?r.v:Math.max(r.m*(cut<14?1:(factor??1)),r.h===cut?r.v:0));
 return {actual,base,factor,values,total:values.reduce((a,b)=>a+b,0)};
}
const stores=new Map(),jobs=new Map();
const cleanName=a=>(a?.textContent||'').replace(/[\ue000-\uf8ff]/g,'').trim().replace(/\s+/g,' ').toUpperCase();
function choicesQ(doc){
 const all=[...doc.querySelectorAll('#page_content a')].find(a=>/TODAS AS FILIAIS$/.test(cleanName(a)));
 const links=[...(all?.closest('ul')?.querySelectorAll('li > a')||[])];
 const apply=[...(all?.closest("ul")?.querySelectorAll("a")||[])].find(a=>cleanName(a)==='APLICAR');
 const options=links.filter(a=>a!==all&&a!==apply&&cleanName(a));
 const checked=a=>{
 const input=a.querySelector('input[type=checkbox]');if(input)return input.checked;
 const aria=a.querySelector('[aria-checked]')||a.closest('[aria-checked]');if(aria)return aria.getAttribute('aria-checked')==='true';
 const mark=a.querySelector('.icheckbox_md,.uk-checkbox,.icheckbox');if(mark)return mark.classList.contains('checked');
 const icon=a.querySelector('i,.material-icons');
 if(icon&&/[\ue5ca\ue834]|^check$/.test(icon.textContent.trim())){const css=doc.defaultView.getComputedStyle(icon);return css.visibility!=='hidden'&&css.display!=='none'&&css.opacity!=='0'}
 return /[\ue5ca\ue834]/.test(a.textContent)
 };
 return {options,apply,names:options.filter(checked).map(cleanName).sort()};
}
let committed=null,revision=0;
listen(document,'click',e=>{
 if(e.target.closest?.('[data-qk-apply]')){
 committed=choicesQ(document).names;revision++;
 pendingSummary(document.querySelector('#page_content .qe-head'),'Conferindo vendas por filial.');
 for(const j of [...jobs.values()])j.stop();
 }
},true);
const storeKey=(scope,name,date)=>JSON.stringify([scope,name,date]);
function projectStore(rows,history,cut,past){
 const map=new Map((history||[]).map(r=>[r.h,r.v]));
 const paired=rows.some(r=>map.get(r.h)>0),w=paired?qWeight(cut):0;
 const adjusted=rows.map(r=>({...r,m:map.has(r.h)?r.m*(1-w)+map.get(r.h)*w:r.m}));
 const p=qProjection(past?adjusted.map(r=>r.h>=cut?{...r,v:0}:r):adjusted,cut);
 // Round each branch's cumulative path before combining branches.
 let running=0,prior=0;
 const values=p.values.map(v=>{
 running+=v;
 const cents=Math.round(running*100),delta=cents-prior;
 prior=cents;return delta/100
 });
 return {...p,values,adjusted,paired,map,total:prior/100};
}
function qRunning(card,svg,rows,day,today,hour){
 let bar=card.querySelector('.qhr-totals');
 const id=JSON.stringify([day,today,hour,rows]);
 if(bar?._id===id&&bar._svg===svg)return;
 bar?.remove();
 const now=new Date(),live=day===today,minute=now.getMinutes();
 const fmt=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
 const money=n=>fmt.format(n/100),pad=n=>String(n).padStart(2,'0');
 const time=live?pad(hour)+':'+pad(minute):'23:59';
 let v=0,m=0;
 const totals=rows.map(r=>{
 const future=live&&r.h>hour,partial=live&&r.h===hour;
 const sale=Math.round(r.v*100),mean=Math.round(r.m*100*(partial?minute/60:1));
 v+=sale;m+=mean;
 return {h:r.h,future,partial,sale:future?'-':money(sale),mean:money(mean),v:future?'-':money(v),m:money(m+(future?Math.round((rows.find(x=>x.h===hour)?.m||0)*100*(1-minute/60)):0))};
 });
 const last=totals.filter(t=>!t.future).pop();
 bar=document.createElement('div');bar.className='qhr-totals';bar._id=id;bar._svg=svg;
 bar.innerHTML='<b>At� '+time+'</b><div>Vendas acumuladas<strong>'+(last?.v||money(0))+'</strong></div><div>M�dia anual acumulada<strong>'+(last?.m||money(0))+'</strong></div><small>'+(live?'Leitura do gr�fico � m�dia proporcional aos minutos':'Fechamento do dia')+'</small>';
 const toolbar=card.querySelector('.md-card-toolbar');
 if(toolbar)toolbar.after(bar);else card.prepend(bar);
 const tip=document.createElement('div');tip.className='qhr-tip';tip.hidden=true;tip.setAttribute('role','tooltip');bar.append(tip);
 if(!svg._qhrBound){
 svg._qhrBound=true;
 svg.addEventListener('pointermove',e=>svg._qhrHover?.(e),{passive:true});
 svg.addEventListener('pointerleave',()=>svg._qhrHide?.());
 }
 svg._qhrHide=()=>{tip.hidden=true};
 svg._qhrHover=e=>{
 const rects=[...svg.querySelectorAll('.c3-event-rects rect.c3-event-rect')];
 const index=rects.findIndex(el=>{const r=el.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<r.right&&e.clientY>=r.top&&e.clientY<=r.bottom});
 const i=rects.length===rows.length?index:rows.findIndex(r=>r.h===parseInt(card.querySelector('.c3-tooltip th')?.textContent,10));
 const t=totals[i];if(!t){tip.hidden=true;return}
 if(tip.dataset.idx!==String(i)){
 tip.dataset.idx=i;
 const clients=[...svg.querySelectorAll('.c3-circle')].map(p=>p.__data__).find(d=>d?.index===i&&/cliente/i.test(d.id));
 tip.innerHTML='<header>'+pad(t.h)+':00 - '+(t.partial?time:pad(t.h)+':59')+(t.partial?' � Parcial':t.future?' � Hor�rio futuro':'')+'</header><div><span></span><span>Na hora</span><span>Acumulado</span><span>Vendas</span><b>'+t.sale+'</b><b>'+t.v+'</b><span>M�dia anual</span><b>'+t.mean+'</b><b>'+t.m+'</b></div>'+(Number.isFinite(clients?.value)?'<footer>M�dia de clientes na hora � '+clients.value.toLocaleString('pt-BR',{maximumFractionDigits:2})+'</footer>':'');
 }
 tip.hidden=false;
 const w=tip.offsetWidth,h=tip.offsetHeight;
 tip.style.left=Math.max(6,e.clientX+w+24>innerWidth?e.clientX-w-14:e.clientX+14)+'px';
 tip.style.top=Math.max(6,Math.min(innerHeight-h-10,e.clientY-h/2))+'px';
 };
}

function qForecast(){
 const root=document.querySelector('#page_content');
 const h=[...document.querySelectorAll('#page_content .md-card-toolbar-heading-text')].find(t=>/Vendas por hora/i.test(t.textContent.trim()));
 const card=h?.closest('[data-qk-card]'),svg=card?.querySelector('svg:has(.c3-chart-bars)');
 let box=root?.querySelector('#qm-forecast');
 const date=[...document.querySelectorAll('#page_content input')].find(el=>/^\d{2}\/\d{2}\/\d{4}$/.test(el.value))?.value?.match(/^(\d\d)\/(\d\d)\/(\d{4})$/);
 if(!svg||!date){pendingSummary(root?.querySelector('.qe-head'),'Aguardando os dados de vendas por hora.');box?.remove();root?.querySelector('.qhr-totals')?.remove();return}
 const day=+date[3]*10000+ +date[2]*100+ +date[1],now=new Date(),today=now.getFullYear()*10000+(now.getMonth()+1)*100+now.getDate();
 const bars=[...svg.querySelectorAll('path.c3-bar')].map(p=>p.__data__).filter(Boolean);
 const slots=[...new Set([...svg.querySelectorAll('.c3-axis-x .tick text')].map(t=>parseInt(t.textContent,10)))];
 const avg=bars.filter(d=>/vendas? no ano/i.test(d.id)),sales=bars.filter(d=>/vendas? no dia/i.test(d.id));
 const rows=avg.map((d,i)=>({h:slots[i],m:d.value,v:sales[i]?.value??0}));
 if(!rows.length||rows.length!==slots.length||sales.length!==rows.length||rows.some((r,i)=>!Number.isFinite(r.m)||!Number.isFinite(r.v)||!(r.h>=0&&r.h<24)||i&&r.h<=rows[i-1].h)||day>today){pendingSummary(root.querySelector('.qe-head'),day>today?'Data futura sem proje��o.':'Aguardando o gr�fico de vendas.');box?.remove();card.querySelector('.qhr-totals')?.remove();return}
 qRunning(card,svg,rows,day,today,now.getHours());
 if(!box){box=document.createElement('section');box.id='qm-forecast';card.after(box)}
 const past=day<today;
 const cut=past?(box.dataset.day===String(day)?Number(box.querySelector('select')?.value):rows[Math.floor(rows.length*.6)].h):now.getHours();
 const target=new Date(+date[3],+date[2]-1,+date[1]-7,12).toLocaleDateString('pt-BR');
 const branch=document.querySelector('[data-qk-welcome] ul:nth-of-type(2)')?.textContent.replace(/\s/g,'')||[...document.querySelectorAll('[data-qk-welcome] ul')][1]?.textContent.replace(/\s/g,'')||'';
 const scope=identity()+'|'+branch+'|'+(document.querySelector('#header_main [title="Empresa"]')?.textContent||'');
 const list=choicesQ(document);
 if(!committed&&list.names.length)committed=list.names;
 const names=committed?.length?committed:['Unidade atual'];
 const weight=qWeight(cut),money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const snapshot=JSON.stringify([scope,revision,names,date[0],rows]);
 const pending=msg=>{pendingSummary(root.querySelector(".qe-head"),msg);if(box.dataset.key!==msg){box.dataset.key=msg;box.removeAttribute('data-day');box.textContent=msg}};
 if(box._snapshot!==snapshot){for(const j of [...jobs.values()])j.stop();root.querySelectorAll('#qx-month-plan,#qx-quarter').forEach(e=>e.remove());box._dash=null;box._snapshot=snapshot;box._since=Date.now();pending('Conferindo vendas por filial.');return}
 if(Date.now()-box._since<1300)return;
 const sumRows=rows.reduce((n,r)=>n+r.v,0);
 const shown=root.querySelector('[data-qk-card="sales"]')?.textContent.match(/R\$\s*([\d.]+,\d{2})/);
 const confirmed=Number(shown?.[1].replace(/\./g,'').replace(',','.'));
 if(Number.isFinite(confirmed)&&Math.abs(confirmed-sumRows)>.05)return pending('Aguardando a atualiza��o das vendas por hora.');
 const parts=[];
 for(const name of names){
 const own=storeKey(scope,name,date[0]),wk=storeKey(scope,name,target);

 if(names.length===1){
 stores.set(own,{data:rows,at:Date.now()});
 if(!qxMonths.get(own)?.failed&&Math.abs((qxMonths.get(own)?.sales??Infinity)-sumRows)>.05){
 qxMonths.delete(own);
 const m=qxReadMonth(document,date[0],sumRows);if(m?.daily)qxMonths.set(own,{...m,at:Date.now()})
 }
 }
 const need=[];
 for(const d of [date[0],target]){
 const k=storeKey(scope,name,d),entry=stores.get(k);
 if(entry?.failed&&Date.now()-entry.at>120000)stores.delete(k);
 if(!stores.has(k))need.push(d);
 }
 if(need.length)loadStore(scope,name,need);
 const item=stores.get(own),hist=stores.get(wk);
 if(!item?.data){if(item?.failed){
   pending('N�o foi poss�vel confirmar as vendas de '+name+'. ');
   if(!box.querySelector('button'))control(box,'Tentar novamente',()=>{branchLists.delete(scope);stores.delete(own);qxMonths.delete(own)});
   return;
 }continue}
 const p=projectStore(item.data,hist?.data,cut,past);
 parts.push({...p,name,source:item.data,loading:!hist});
 }
 if(parts.length!==names.length)return pending('Consultando vendas por filial � '+parts.length+' de '+names.length);
if(!past&&names.length>1&&Math.abs(parts.reduce((t,p)=>t+p.source.reduce((s,r)=>s+r.v,0),0)-sumRows)>.05&&box._lag!==snapshot){box._lag=snapshot;for(const name of names){const k=storeKey(scope,name,date[0]);if(Date.now()-(stores.get(k)?.at||0)>90000){stores.delete(k);qxMonths.delete(k)}}if(names.some(n=>!stores.has(storeKey(scope,n,date[0]))))return pending('Sincronizando hor�rios das filiais.')}
 const sum=fn=>parts.reduce((s,p)=>s+fn(p),0);
 const at=(p,h)=>p.adjusted.findIndex(r=>r.h===h);
 const mismatch=rows.some(r=>(past||r.h<cut)&&Math.abs(r.v-sum(p=>p.source.find(x=>x.h===r.h)?.v||0))>.05);
 if(mismatch){
 if(box._retry!==snapshot){box._retry=snapshot;for(const name of names)stores.delete(storeKey(scope,name,date[0]));return pending('Atualizando vendas individuais.')}
 return pending('Os valores das lojas ainda n�o conferem com o painel. Atualize as vendas por hora para recalcular.');
 }
 const adjusted=rows.map(r=>({...r,m:sum(p=>p.adjusted[at(p,r.h)]?.m||0)}));
 const values=rows.map(r=>sum(p=>p.values[at(p,r.h)]||0));
 const total= Math.round(sum(p=>Math.round(p.total*100)))/100,actual=sum(p=>p.actual),base=sum(p=>p.base),factor=base>0?actual/base:null;
 const paired=parts.every(p=>p.paired),map=new Map(rows.map(r=>[r.h,sum(p=>p.map.get(r.h)||0)]));
 const note='Modelo din�mico � '+parts.map(p=>p.name+' '+money(p.total)+' ('+(p.loading?'consultando hist�rico, provis�rio':p.paired&&weight?(1-weight)*100+'% anual + '+weight*100+'% de '+target:'100% anual')+')').join(' + ')+(parts.length>1?' � Proje��es calculadas separadamente e somadas.':'');
 const key=JSON.stringify([day,cut,rows,past,parts.map(p=>p.loading),note,values,adjusted,parts.map(p=>[p.actual,p.base,[...p.map]])]);if(box.dataset.key===key&&!root.querySelector('.qe-head[data-wait]'))return;
 box.dataset.key=key;box.dataset.day=day;
 const hour=n=>String(n).padStart(2,'0')+'h';
 const peak=Math.max(...values,...adjusted.map(r=>r.m),1);
 const step=10**Math.floor(Math.log10(peak/4)),max=4*Math.ceil(peak/4/step)*step;
 const pct=n=>Math.max(0,n/max*100)+'%';
 const change=factor===null?'Sem base':(factor-1).toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'});
 const final=rows.reduce((a,r)=>a+r.v,0);
 const info=past?'Simula��o de '+date[0]+' � Fechamento real '+money(final):'Atualizado com as horas encerradas at� '+hour(cut);
 box.innerHTML='<div class="qf-top"><div><b>Proje��o de faturamento por hora</b><div>'+info+'</div></div>'+
 (past?'<label>Simular �s <select>'+rows.map(r=>'<option value="'+r.h+'" '+(cut===r.h?'selected':'')+'>'+hour(r.h)+'</option>').join('')+'</select></label>':'')+'</div>'+
 '<div class="qf-kpis">'+[['Estimativa do dia',money(total)],['Horas encerradas',money(actual)],['Base nas mesmas horas',money(base)],['Varia��o sobre a base',change]].map(([l,v])=>'<div>'+l+'<strong>'+v+'</strong></div>').join('')+'</div>'+
 '<div class="qf-scroll"><div class="qf-plot" style="min-width:'+rows.length*42+'px">'+
 [0,1,2,3,4].map(i=>'<div class="qf-rule" style="bottom:'+i*25+'%"><span>'+Math.round(max*i/4).toLocaleString('pt-BR')+'</span></div>').join('')+
 rows.map((r,i)=>'<div class="qf-slot" tabindex="0" data-i="'+i+'" aria-label="'+hour(r.h)+' '+money(values[i])+'"><i style="height:'+pct(values[i])+';background:'+(r.h<cut?'var(--qook-appearance-accent,#24292b)':'var(--qook-projection-series,var(--qook-chart))')+'"></i><em style="bottom:'+pct(adjusted[i].m)+'"></em><span>'+hour(r.h)+'</span></div>').join('')+'</div></div>'+
 '<div class="qf-key"><span>Realizado</span><span>Estimativa</span><span>Base hor�ria</span><output></output></div>'+
 '<div class="qf-note">'+note.replaceAll('&','&amp;').replaceAll('<','&lt;')+' � '+(cut<14?'At� 13h59, soma as vendas encerradas � previs�o das horas restantes sem extrapolar a manh�.':factor===null?'Sem base encerrada para ajustar o ritmo.':'As horas restantes seguem a propor��o entre vendas e base das horas encerradas.')+'</div>';
 qxExecutive(box,parts,scope,date[0],cut,total,actual,base,rows,values,adjusted,map,paired,past);
 const select=box.querySelector('select');if(select)select.onchange=()=>{qForecast();box.querySelector('select')?.focus()};
}

const qxMoney=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const qxPercent=(a,b)=>b>0?(a/b).toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:1,minimumFractionDigits:1}):'-';
const qxDiff=(a,b)=>b>0?(a/b-1).toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'}):'-';

function qxSeries(rows,values,adjusted,map,acc){
 let v=0,b=0,w=0;
 return rows.map((r,i)=>{
 v+=values[i];b+=adjusted[i].m;w+=map.get(r.h)||0;
 return {h:r.h,v:acc?v:values[i],b:acc?b:adjusted[i].m,w:acc?w:map.get(r.h)||0,running:v}
 })
}
function qxGraph(box,rows,values,adjusted,map,cut,paired){
 const plot=box.querySelector('.qf-plot'),key=box.querySelector('.qf-key'),out=key.querySelector('output');
 const actions=qxNode(box.querySelector('.qf-top'),'div',null,'qx-actions');
 const buttons=['Por hora','Acumulado'].map(t=>qxNode(actions,'button',t));
 buttons.forEach((b,i)=>{b.type='button';b.onclick=()=>{box._acc=!!i;draw()}});
 if(paired)out.before(Object.assign(document.createElement('span'),{textContent:'Semana anterior'}));
 function draw(){
 box.querySelector('.qx-hour-tip')?.remove();const acc=!!box._acc,series=qxSeries(rows,values,adjusted,map,acc).filter((v,i)=>rows[i].v>0||v.w>1||adjusted[i].m>=1||rows[i].h>=10&&rows[i].h<24),n=series.length;
if(!n)return;
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(!!i===acc)));
 const peak=Math.max(1,...series.flatMap(r=>[r.v,r.b,paired?r.w:0]));
 const step=10**Math.floor(Math.log10(peak/4)),max=4*Math.ceil(peak/4/step)*step;
 plot.querySelectorAll('.qf-rule span').forEach((e,i)=>e.textContent=Math.round(max*i/4).toLocaleString('pt-BR'));
 plot.querySelector('.qx-line')?.remove();
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('class','qx-line');svg.setAttribute('viewBox','0 0 1000 240');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');plot.append(svg);
 function line(points,color,dash,width){
 const p=document.createElementNS(svg.namespaceURI,'polyline');
 p.setAttribute('points',points.join(' '));p.setAttribute('fill','none');p.setAttribute('stroke',color);p.setAttribute('stroke-width',width);p.setAttribute('vector-effect','non-scaling-stroke');if(dash)p.setAttribute('stroke-dasharray',dash);svg.append(p)
 }
 const pts=k=>series.map((r,i)=>1000*(i+.5)/n+','+(240-240*r[k]/max));
 const end=series.filter(r=>r.h<cut).length;
 if(end&&end<n)line([1000*end/n+',0',1000*end/n+',240'],'#839b93','3 5',1);
 if(paired)line(pts('w'),'#788b86','5 5',2);
 line(pts('b'),'#a47739','3 5',2);
 if(acc){line(pts('v').slice(0,end),'var(--qook-ink)','',3.5);line(pts('v').slice(Math.max(0,end-1)),'var(--qook-chart)','8 4',3.5)}
 plot.querySelectorAll('.qf-slot').forEach((el,i)=>{
const r=series.find(x=>x.h===rows[i].h);el.style.display=r?'':'none';if(!r)return;const bar=el.querySelector('i');
 bar.style.display=acc?'none':'';bar.style.height=100*r.v/max+'%';
 const description=r.h+'h � '+(r.h<cut?'Realizado ':'Estimativa ')+qxMoney(r.v)+' � Base '+qxMoney(r.b)+(paired?' � Semana anterior '+qxMoney(r.w):'')+(!acc?' � Acumulado '+qxMoney(r.running):'');
 el.setAttribute('aria-label',description);
 const showTip=()=>{
 const tip=box.querySelector('.qx-hour-tip')||qxNode(box,'div',null,'qx-hour-tip');
 tip.setAttribute('role','tooltip');tip.replaceChildren();tip.hidden=false;
 const parts=description.split(' � ');qxNode(tip,'strong',parts.shift());
 parts.forEach(t=>qxNode(tip,'div',t));
 const rect=el.getBoundingClientRect(),ref=box.getBoundingClientRect();
 tip.style.left=Math.max(4,Math.min(ref.width-tip.offsetWidth-5,rect.left+rect.width/2-ref.left-tip.offsetWidth/2))+'px';
 tip.style.top=(rect.top-ref.top+(rect.top>tip.offsetHeight+65?-tip.offsetHeight-5:10))+'px'
 };
 const hide=()=>{const t=box.querySelector('.qx-hour-tip');if(t)t.hidden=true};
 el.onmouseenter=el.onfocus=el.onclick=showTip;el.onmouseleave=el.onblur=hide;
 el.onkeydown=e=>{if(e.key==='Escape')hide()};
 });
 }
 draw()
}
function qxDate(date,offset){
 const [d,m,y]=date.split('/').map(Number);
 return new Date(y,m-1,d-offset,12)
}
function qxHistory(parts,scope,date,cut){
 const days=[];
 for(let k=1;k<=35;k++){
 const dt=qxDate(date,k),label=dt.toLocaleDateString('pt-BR');
 const series=parts.map(p=>stores.get(storeKey(scope,p.name,label))?.data);
 if(series.every(Boolean))days.push({k,day:dt.getDay(),series})
 }
 const errors=[],sim=[];
 for(const d of days.filter(d=>d.k<=28)){
 const prev=days.find(p=>p.k===d.k+7);
 if(!prev||!d.series.every(s=>s.some(r=>r.h>=cut&&r.v>0)&&s.some(r=>r.h<cut&&r.v>0)))continue;
 const real=d.series.reduce((a,s)=>a+s.reduce((v,r)=>v+r.v,0),0);
 const est=d.series.reduce((a,s,i)=>a+projectStore(s,prev.series[i],cut,true).total,0);
 if(est>0&&real>0){errors.push(real/est);sim.push([pt(qxDate(date,d.k)),est,real])}
 }
 return {days:days.filter(d=>d.k<=28),sim,errors:errors.sort((a,b)=>a-b)}
}
function qxExplore(box,parts,scope,date,cut,total){
 const area=qxNode(box,'details'),summary=qxNode(area,'summary','Precis�o hist�rica e movimento por hora � Faixa de proje��o');
 const info=qxNode(area,'p','Consulta sob demanda das quatro semanas anteriores. Os dados ficam apenas nesta p�gina.');
 const btn=qxNode(area,'button','Consultar hist�rico');btn.type='button';
 const body=qxNode(area,'div',null,'qx-table');
 const ref=JSON.stringify([scope,parts.map(p=>p.name),date,cut]);
 if(box._history!==ref){box._history=ref;box._ready=false}
 function render(){
 const {days,errors,sim}=qxHistory(parts,scope,date,cut);
 body.replaceChildren();
 info.textContent=days.length+' dias dispon�veis nas �ltimas quatro semanas � M�dia das vendas por hora. C�lulas vazias indicam aus�ncia de dados.';
 if(!days.length)return;
const rates=[14,16,18,20,22].map(h=>{const sample=qxHistory(parts,scope,date,h).errors;return [h+'h',sample.length,sample.length?qxPercent(sample.reduce((s,v)=>s+Math.abs(1-1/v),0),sample.length):'-']});qxNode(body,'b','Precis�o simulada � �ltimas quatro semanas');qxGrid(body,['Corte','Dias v�lidos','Erro absoluto m�dio (%)'],rates);
 const hours=[...new Set(days.flatMap(d=>d.series.flatMap(s=>s.map(r=>r.h))))].sort((a,b)=>a-b);
 const grid=[1,2,3,4,5,6,0].map(i=>hours.map(h=>{
 const samples=days.filter(d=>d.day===i).map(d=>d.series.map(s=>s.find(r=>r.h===h)?.v)).filter(s=>s.every(Number.isFinite));
 return samples.length?samples.reduce((a,s)=>a+s.reduce((x,y)=>x+y,0),0)/samples.length:null
 }));
 const highest=Math.max(1,...grid.flat().filter(Number.isFinite));
 const tip=qxNode(body,'p','Passe o mouse ou toque para consultar o valor.');
 const table=qxNode(body,'table',null,'qx-map'),head=table.createTHead().insertRow();
 for(const t of ['Dia',...hours.map(h=>h+'h')])qxNode(head,'th',t);
 const tbody=table.createTBody();
 grid.forEach((row,i)=>{
 const tr=tbody.insertRow(),label=['Seg','Ter','Qua','Qui','Sex','S�b','Dom'][i];qxNode(tr,'th',label);
 row.forEach((v,j)=>{
 const cell=tr.insertCell();if(v===null)return;
 cell.style.setProperty('background','color-mix(in srgb,var(--qook-accent) '+Math.round(100*v/highest)+'%,var(--qook-soft))','important');
 cell.tabIndex=0;cell.title=label+' � '+hours[j]+'h � '+qxMoney(v);cell.setAttribute('aria-label',cell.title);
 cell.onfocus=cell.onmouseenter=cell.onclick=()=>tip.textContent=cell.title
 })
 });
 if(sim.length){
 const detail=qxNode(body,'details');
 qxNode(detail,'summary','Precis�o �s '+cut+'h � erro percentual absoluto m�dio '+qxPercent(errors.reduce((a,r)=>a+Math.abs(1-1/r),0),errors.length)+' � '+sim.length+' de 28 dias');
 qxGrid(detail,['Data','Simulado','Real','Desvio'],sim.map(([d,e,r])=>[d,fmtCash(e),fmtCash(r),qxDiff(e,r)]));
 qxNode(detail,'small','Simula��es com horas encerradas e movimento antes e depois do corte. Sem previs�es arquivadas.')
 }else qxNode(body,'p','Sem dias compar�veis neste hor�rio.');
 const eligible=errors.length>=14&&parts.every(p=>!p.loading&&(!qWeight(cut)||p.paired))&&total>0;
 qxNode(body,'p',eligible?'Faixa indicativa �s '+cut+'h � '+qxMoney(total*errors[Math.floor(.1*(errors.length-1))])+' a '+qxMoney(total*errors[Math.ceil(.9*(errors.length-1))])+' � Percentis 10 e 90 da raz�o entre realizado e projetado em '+errors.length+' simula��es retrospectivas com as m�dias dispon�veis. N�o � garantia de fechamento.':'Faixa indispon�vel � '+errors.length+' simula��es compar�veis. S�o necess�rios ao menos 14 dias v�lidos e uma proje��o completa.');
 }
 let timer;
 function next(){
 clearTimeout(timer);
 if(!area.isConnected||!area.open||!box._ready||!document.body.classList.contains('qk-clean'))return;
 let pending=0;
 for(const p of parts){
 const need=[];
 for(let k=1;k<=35;k++){
 const d=qxDate(date,k).toLocaleDateString('pt-BR');

 if(!stores.has(storeKey(scope,p.name,d)))need.push(d)
 }
 pending+=need.length;
 if(need.length)loadStore(scope,p.name,need.slice(0,3))
 }
 if(pending){info.textContent='Consultando hist�rico � '+pending+' consultas restantes. Feche a se��o para pausar.';timer=later(next,1600)}
 else{render();btn.hidden=false;btn.textContent='Revisar consultas indispon�veis'}
 }
 btn.onclick=()=>{
 for(const p of parts)for(let k=1;k<=35;k++){
 const id=storeKey(scope,p.name,qxDate(date,k).toLocaleDateString('pt-BR'));
 if(stores.get(id)?.failed)stores.delete(id)
 }
 box._ready=true;btn.hidden=true;next()
 };
 area.ontoggle=()=>{box._expanded=area.open;if(box._ready)next()};
 if(box._expanded)area.open=true
}
// Compara��o de quatro meses em reais, com corte comum de dias completos.
const qxMonths=new Map();
const weekNames=['Segunda','Ter�a','Quarta','Quinta','Sexta','S�bado','Domingo'];
const wd=d=>(d.getDay()+6)%7;
const pt=d=>d.toLocaleDateString('pt-BR');
const plus=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12);
const cents=n=>Math.round(n*100)/100;
const sumAll=a=>a.length&&a.every(Number.isFinite)?cents(a.reduce((s,n)=>s+n,0)):null;
const avgAll=a=>a.length&&a.every(Number.isFinite)?a.reduce((s,n)=>s+n,0)/a.length:null;
const fmtCash=v=>Number.isFinite(v)?qxMoney(v):'-';
function completeWindows(date,past,n){
 const closed=qxDate(date,past?0:1),end=plus(closed,-((closed.getDay()+7)%7));
 return Array.from({length:4},(_,i)=>Array.from({length:n},(_,j)=>plus(end,1-n*(i+1)+j)))
}
function monthSeries(ref,months){
 const map=new Map();
 months.forEach((m,i)=>m?.daily?.forEach((v,j)=>map.set(pt(new Date(ref.getFullYear(),ref.getMonth()-i,j+1,12)),v)));
 return map
}
function cleanDay(map,name,d){

 return map.get(pt(d))
}
function monthEstimate(name,map,ref,past,today,month){
 const last=new Date(ref.getFullYear(),ref.getMonth()+1,0,12).getDate();
 const remain=weekNames.map(()=>0),samples=weekNames.map(()=>[]);
 for(let i=1;i<=last-ref.getDate();i++)remain[wd(plus(ref,i))]++;
 for(let i=past?0:1;i<58;i++){
 const d=plus(ref,-i),k=wd(d),v=map.get(pt(d));
 if(samples[k].length<4&&Number.isFinite(v))samples[k].push(v)
 }
 const means=samples.map(a=>avgAll(a));
 const future=sumAll(remain.map((n,k)=>!n?0:means[k]==null?null:cents(n*means[k])));
 const closed=Array.from({length:ref.getDate()-(past?0:1)},(_,i)=>cleanDay(map,name,plus(ref,1+i-ref.getDate())));
 const done=Number.isFinite(month?.amount)&&Number.isFinite(month?.sales)?cents(month.amount-(past?0:month.sales)):(closed.length?sumAll(closed):0);
 return {remain,means,future,limited:samples.some((a,i)=>remain[i]&&a.length<4),estimate:sumAll([done,past?0:today,future])}
}
function monthGroups(date,daily,live){
 const ref=qxDate(date,0);
 return weekNames.map((label,i)=>{
 const list=daily.map((v,j)=>({v,d:plus(ref,j+1-ref.getDate()),complete:!live||j<daily.length-1})).filter(r=>wd(r.d)===i);
 return {label,list,total:sumAll(list.filter(r=>r.complete).map(r=>r.v)),mean:avgAll(list.filter(r=>r.complete).map(r=>r.v))}
 })
}
function qxGrid(parent,head,body,footer){
 const t=qxNode(qxNode(parent,'div',null,'qx-scroll'),'table');
 const tr=t.createTHead().insertRow();for(const h of head)qxNode(tr,'th',h);
 const tb=t.createTBody();
 for(const row of body){const line=tb.insertRow();for(const v of row)line.insertCell().textContent=v}
 if(footer){const f=t.createTFoot().insertRow();for(const v of footer)f.insertCell().textContent=v}
 return t
}
function closedIndex(ref,past){
 return past&&plus(ref,1).getDate()===1?0:1
}
function quarterRows(ref,past,ledger){
 const offset=closedIndex(ref,past),month=ref.getMonth(),start=month-month%3;
 return Array.from({length:4},(_,k)=>{
 const first=new Date(ref.getFullYear(),start-3*k,1,12);
 const ids=[0,1,2].map(j=>month-start+3*k-j).filter(i=>i>=offset);
 const names=ids.map(i=>new Date(ref.getFullYear(),month-i,1,12).toLocaleDateString('pt-BR',{month:'short'}).replace('.',''));
 const series=ledger.map(l=>ids.map(i=>l.months[i]?.amount));
 const totals=series.map(sumAll),total=sumAll(totals);
 return {name:(1+Math.floor(first.getMonth()/3))+'� tri '+first.getFullYear(),label:names.join(' � ')||'Sem m�s fechado',ids,totals,total,mean:total==null?null:cents(total/ids.length)}
 })
}


function qxMonthly(root,date,ledger,past){
 const month=document.createDocumentFragment();
 const ref=qxDate(date,0),idx=ref.getMonth()%3+1;
 const panel=(parent,id)=>{
 let section=parent.querySelector('#'+id);
 if(!section){section=document.createElement('section');section.id=id;section.className='qx-metrics';const h=parent.querySelector('.md-card-toolbar');if(h)h.after(section);else parent.prepend(section)}
 section.replaceChildren();return section
 };
 const section=panel(month,'qx-month-plan');
 const now=ledger.map(l=>l.months[0]?.amount);
 const projections=ledger.map(l=>monthEstimate(l.name,l.map,ref,past,l.p.loading?null:Math.max(l.p.total,l.p.source.reduce((s,r)=>s+r.v,0)),l.months[0]));
 const amounts=projections.map(v=>v.estimate),rem=projections[0].remain;
 const top=qxNode(section,'div',null,'qx-mhead');qxNode(top,'b','Proje��o de fechamento do m�s');qxNode(top,'strong',fmtCash(sumAll(amounts)));
 qxNode(section,'p','Ap�s '+date+' � '+weekNames.map((t,k)=>t.slice(0,3)+' '+rem[k]).join('   �   '));
 const left=projections.map(o=>o.future);
 qxGrid(section,['Filial','Acumulado real','Dias ap�s a data','Proje��o do m�s'],ledger.map((l,i)=>[l.name,fmtCash(now[i]),fmtCash(left[i]),fmtCash(amounts[i])]),['Total',fmtCash(sumAll(now)),fmtCash(sumAll(left)),fmtCash(sumAll(amounts))]);
 const detail=qxNode(section,'details');qxNode(detail,'summary','M�dias utilizadas por dia da semana');
 qxGrid(detail,['Dia','Restantes',...ledger.map(l=>l.name),'M�dia somada'],weekNames.map((day,k)=>{const av=projections.map(p=>p.means[k]);return [day,rem[k],...av.map(fmtCash),fmtCash(sumAll(av))]}));
 qxNode(section,'small',(past?'Acumulado at� a data':'Dias encerrados + proje��o de hoje')+' + dias restantes pela m�dia de at� quatro ocorr�ncias registradas por dia da semana.'+(amounts.some(v=>v==null)?' Aguardando hist�rico suficiente.':''));

 const card=[...root.querySelectorAll('.md-card-toolbar-heading-text')].find(e=>/^Vendas mensais/i.test(e.textContent.trim()))?.closest('[data-qk-card]');
 if(!card)return {section,amounts};
 const q=panel(card,'qx-quarter'),quarters=quarterRows(ref,past,ledger);
 qxNode(q,'b','�ltimos quatro trimestres � meses fechados');
 qxNode(q,'small','Refer�ncia '+date+' � A m�dia mensal usa apenas os meses listados. Valores pendentes aparecem como tra�o.');
 const many=ledger.length>1;
 qxGrid(q,['Trimestre','Meses fechados',...(many?ledger.map(l=>l.name):[]),'Vendas','M�dia mensal','Evolu��o da m�dia'],quarters.map((r,i)=>[r.name,r.label,...(many?r.totals.map(fmtCash):[]),fmtCash(r.total),fmtCash(r.mean),r.mean!=null&&quarters[i+1]?.mean>0?qxDiff(r.mean,quarters[i+1].mean):"-"]));
 if(many){
 const more=qxNode(q,'details');qxNode(more,'summary','M�dias mensais por filial');
 qxGrid(more,['Trimestre',...ledger.map(l=>l.name),'Total'],quarters.map(r=>[r.name,...r.totals.map(v=>fmtCash(v==null?null:v/r.ids.length)),fmtCash(r.mean)]))
 }
 const n=ref.getMonth()+1-closedIndex(ref,past);
 const values=Array.from({length:n},(_,j)=>sumAll(ledger.map(l=>l.months[ref.getMonth()-j]?.amount)));
 if(n>1&&values.some(Number.isFinite)&&typeof trend==='function')trend(q,'Meses encerrados � vendas, m�dia m�vel de 3 meses',[values,values.map((v,i)=>i<2?null:avgAll(values.slice(i-2,i+1)))],12);
 if(closedIndex(ref,past))qxNode(q,'small','M�s de refer�ncia em andamento at� '+date+' � '+fmtCash(root.querySelector('#qm-forecast')?._dash?.amount??sumAll(now))+' � somente informativo.');


 return {section,amounts};
}
function qxPeriods(date,live){
 const ref=qxDate(date,0),d=ref.getDate();
 const periods=Array.from({length:10+ref.getMonth()%3},(_,i)=>{
 const end=new Date(ref.getFullYear(),ref.getMonth()+1-i,0,12);
 const last=i?end:ref;
 return {label:last.toLocaleDateString('pt-BR',{month:'short',year:'2-digit'}),date:last.toLocaleDateString('pt-BR'),size:last.getDate()}
 });
 return {periods,limit:Math.min(d-(live?1:0),...periods.map(p=>p.size))}
}
function qxReadMonth(doc,date,sales){
 const cash=t=>{const m=t.match(/R\$\s*([\d.]+,\d\d)/);return m?Number(m[1].replaceAll('.','').replace(',','.')):null};
 const titles=[...doc.querySelectorAll('#page_content .md-card-toolbar-heading-text')];
 const card=titles.find(e=>/resumo do m[e�]s de refer[e�]ncia/i.test(e.textContent))?.closest('.md-card');
 const nodes=card?[...card.querySelectorAll('div,span,li,h2,h3,h4,p,small,strong')]:[];
 const field=re=>{
 let e=nodes.find(n=>re.test(n.textContent.trim()));
 for(let i=0;e&&e!==card&&i<5;i++,e=e.parentElement){
 const t=e.textContent.trim();if(t.length<150&&cash(t)!=null&&(t.match(/R\$/g)||[]).length===1)return cash(t)
 }
 return null
 };
 const total=field(/^total de vendas\s*:?$/i)??cash(card?.textContent.match(/total de vendas\s*:?\s*R\$\s*[\d.]+,\d\d/i)?.[0]||'');
 const ticket=field(/^ticket m[e�]dio\s*:?$/i);
 const day=qxDate(date,0).getDate();
 const title=titles.find(e=>/vendas? (di[a�]rias?|por dia|dia a dia)/i.test(e.textContent)&&!/semana/i.test(e.textContent));
 const svg=title?.closest('.md-card')?.querySelector('svg:has(.c3-chart)');
 let daily=null;
 if(svg){
 const ticks=[...svg.querySelectorAll('.c3-axis-x .tick text')].map(n=>n.textContent.trim());
 const byId=new Map();
 for(const p of svg.querySelectorAll('path.c3-bar,circle.c3-circle')){
 const r=p.__data__;if(!r||!Number.isFinite(r.value)||/m[e�]dia|ano anterior|m[e�]s anterior|meta|quantidade/i.test(r.id))continue;
 if(!byId.has(r.id))byId.set(r.id,[]);byId.get(r.id).push(r)
 }
 for(const seq of byId.values()){
 seq.sort((a,b)=>a.index-b.index);
 if(seq.length===day-1&&sales===0&&date===pt(new Date())&&total!=null&&Math.abs(seq.reduce((a,r)=>a+r.value,0)-total)<.05&&seq.every((r,i)=>r.index===i)){daily=[...seq.map(r=>r.value),0];break}
 if(seq.length<day||seq.length>31||!seq.every((r,i)=>r.index===i))continue;
 const valid=ticks.length>=day&&ticks.slice(0,day).every((t,i)=>Number(t.match(/^(\d{1,2})(?:\D|$)/)?.[1])===i+1);
 const vals=seq.slice(0,day).map(r=>r.value);
 if(Math.abs(vals[day-1]-sales)>.05||(!valid&&sales===0))continue;
 if(total!=null&&Math.abs(vals.reduce((a,b)=>a+b,0)-total)>.05)continue;
 if(!valid&&total==null)continue;
 daily=vals;break
 }
 }
 const cm=titles.find(t=>/^Vendas\s*x\s*Compra/i.test(t.textContent.trim()))?.closest('.md-card');
 const cb=[...(cm?.querySelectorAll('path.c3-bar')||[])].map(e=>e.__data__).filter(Boolean);
 const purchase=cb.find(d=>/compra/i.test(d.id))?.value;
 const revenue=cb.find(d=>/venda/i.test(d.id))?.value;
 const cost=total!=null&&Math.abs(revenue-total)<.05&&Number.isFinite(purchase)?purchase:null;
 const count=card?.textContent.match(/clientes atendidos\s*:?\s*([\d.]+)/i)?.[1];
 const clients=count?Number(count.replaceAll('.','')):null;
 let dailyClients=null;
 if(svg&&clients!=null){
 const series=[...svg.querySelectorAll('circle.c3-circle,path.c3-bar')].map(e=>e.__data__).filter(d=>d&&/client/i.test(d.id)&&Number.isFinite(d.value)).sort((a,b)=>a.index-b.index);
 if(series.length===day-1&&date===pt(new Date())&&sales===0)series.push({index:day-1,value:0});
 if(series.length===day&&series.every((d,i)=>d.index===i)&&series.reduce((a,d)=>a+d.value,0)===clients)dailyClients=series.map(d=>d.value)
 }
 const yr=titles.find(h=>/^Vendas mensais/i.test(h.textContent.trim()))?.closest('.md-card');
 const annual=[...(yr?.querySelectorAll('path.c3-bar')||[])].map(e=>e.__data__).filter(d=>d&&/vend/i.test(d.id)&&Number.isFinite(d.value)).sort((a,b)=>a.index-b.index);
 const m=qxDate(date,0).getMonth();
 const yearData=annual.length>=m+1&&annual.every((r,j)=>r.index===j)&&total!=null&&Math.abs(annual[m].value-total)<.05?annual.map(r=>r.value):null;
 const amount=total??daily?.reduce((a,b)=>a+b,0);
 return Number.isFinite(amount)&&amount>=sales-.05?{amount,ticket,daily,sales,clients,cost,dailyClients,yearData,...(typeof dvExtract==="function"?dvExtract(doc,titles):{})}:null
}
function qxComparison(box,parts,scope,date,past,actual,base,total,cut,rows){
 const {periods}=qxPeriods(date,!past);
 const area=qxNode(box,'section',null,'qx-compare');
 const requestRevision=revision;
 if(!past)for(const p of parts){
 const id=storeKey(scope,p.name,date),m=qxMonths.get(id);
 if(m&&Date.now()-m.at>120000)qxMonths.delete(id)
 }
 box.querySelector('details').before(area);
 const nameKey=JSON.stringify([scope,date,parts.map(p=>p.name)]);
 if(box._nameKey!==nameKey){box._nameKey=nameKey;box._extended=false;box._view='28'}
 const title=qxNode(area,'div',null,'qf-top');
 qxNode(title,'b','Desempenho por filial');
 const actions=qxNode(title,'div',null,'qx-actions');
 const info=qxNode(area,'p'),content=qxNode(area,'div'),status=qxNode(area,'p');
 const retry=qxNode(area,'button','Tentar novamente');retry.type='button';retry.hidden=true;
 const data=(p,d)=>{
 const found=qxMonths.get(storeKey(scope,p.name,d));
 const i=periods.findIndex(m=>m.date===d);
 if(i<1||found?.amount!=null)return found;
 const dt=qxDate(d,0),year=dt.getFullYear();
 for(const m of periods.slice(0,i)){
 if(qxDate(m.date,0).getFullYear()!==year)continue;
 const value=qxMonths.get(storeKey(scope,p.name,m.date))?.yearData?.[dt.getMonth()];
 if(Number.isFinite(value))return {amount:value,annualOnly:true}
 }
 return found
 };
 const fmt=x=>Number.isFinite(x)?qxMoney(x):'-';
 const diff=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?qxDiff(a,b):'-';
 const sum=a=>a.every(Number.isFinite)?a.reduce((s,n)=>s+n,0):null;
 const average=a=>a.length&&a.every(Number.isFinite)?sum(a)/a.length:null;
 const modes=[['7','7 dias'],['14','14 dias'],['28','28 dias'],['current','M�s atual completo'],['previous','M�s anterior completo']];
 const tabs=modes.map(([mode,label])=>{
 const b=qxNode(actions,'button',label);b.type='button';b.onclick=()=>{box._view=mode;draw();b.focus?.({preventScroll:true})};return b
 });
 function table(head,records,foot,parent=content){
 const wrap=qxNode(parent,'div',null,'qx-table'),t=qxNode(wrap,'table');
 const hr=t.createTHead().insertRow();for(const h of head)qxNode(hr,'th',h);
 const body=t.createTBody();
 for(const r of [...records,foot]){
 const tr=(r===foot?t.createTFoot():body).insertRow();
 for(const val of r){const td=tr.insertCell();td.textContent=val;if(/^[-+-].*%$/.test(val))td.style.color=val.startsWith('+')?'var(--qook-accent)':'#945333'}
 }
 return body
 }
 function draw(){
 const selectedDate=document.querySelector(".qe-date input,.qm-day input")?.value;
 if(requestRevision!==revision||!area.isConnected||(selectedDate&&selectedDate!==date))return;
 content.replaceChildren();
 tabs.forEach((t,i)=>t.setAttribute('aria-pressed',String(box._view===modes[i][0])));
 const ledger=parts.map(p=>({name:p.name,months:periods.map(m=>data(p,m.date)),p}));
 for(const l of ledger)l.map=monthSeries(qxDate(date,0),l.months);
const refDate=qxDate(date,0),rawDay=sumAll(rows.map(r=>r.v)),native=qxReadMonth(document,date,rawDay);
const single=ledger.length===1?ledger[0].months[0]:null;
const read=single?.fromApi&&Math.abs(single.sales-rawDay)<.05?{...native,...single}:native;


const ctx=box._dash={date,ledger,names:ledger.map(l=>l.name).join(' + '),amount:read?.amount,read,scope,past};
 box.querySelector('#qx-month-plan')?.remove();
 const {section,amounts}=qxMonthly(document.querySelector('#page_content'),date,ledger,past);
 if(typeof executiveView==='function'){
 document.querySelector('#page_content').querySelectorAll('.qe-shift').forEach(e=>e.remove());
 executiveView(box,ledger,date,past,total,rows,cut,amounts,section,scope)
 }
 area.hidden=false;

 const live=sum(rows.map(r=>r.v));
 const sales=ledger.map(l=>l.months[0]?.sales??sum(l.p.source.map(r=>r.v)));
 const ok=Math.abs(sum(sales)-live)<.05;
 if(!ok){const original=ledger.map(l=>sum(l.p.source.map(r=>r.v)));if(Math.abs(sum(original)-live)<.05)sales.splice(0,sales.length,...original)}
 const validSales=Math.abs(sum(sales)-live)<.05;
 const dayRows=ledger.map(({name,p,months},i)=>[name,validSales?fmt(sales[i]):'-',fmt(p.actual),diff(p.actual,p.base),fmt(p.total),qxPercent(p.total,total),fmt(months[0]?.amount==null?null:validSales?months[0].amount-months[0].sales+sales[i]:months[0].amount-months[0].sales+p.actual)]);
const monthSum=read?.amount??sum(ledger.map(l=>l.months[0]?.amount));
 const body=table(['Filial',validSales?'Vendas do dia':'Fechadas at� '+cut+'h','Proje��o do dia',validSales?'M�s at� a data':'M�s at� '+cut+'h','Proje��o do m�s','vs. base � '+cut+'h'],dayRows.map((r,i)=>[r[0],validSales?r[1]:fmt(ledger[i].p.actual),r[4],r[6],fmtCash(amounts[i]),r[3]]),['Consolidado',fmt(validSales?live:actual),fmt(total),fmt(validSales||monthSum==null?monthSum:monthSum-live+actual),fmtCash(sumAll(amounts)),diff(actual,base)]);
const share=qxNode(content,'div',null,'dv-share');ledger.forEach((l,i)=>{const v=validSales?sales[i]:l.p.actual,base=validSales?live:actual;if(base>0&&v>0){let bar=qxNode(share,'span',l.name+' � '+qxPercent(v,base));bar.style.flex=v;bar.title=fmtCash(v)}});
const more=section.querySelector('.dv-compare');if(more)content.append(more);content.append(section);
for(const tr of body.parentElement.rows)if(tr.rowIndex)linkPlan(tr.cells[4],section)
 if(validSales&&live>0&&parts.length>1){
 const order=ledger.map((l,i)=>({name:l.name,value:sales[i]})).sort((a,b)=>b.value-a.value);
 const [leader,next]=order;
 const gap=leader.value-next.value;
 qxNode(content,'p',gap<.005?'Dia � Lideran�a empatada':'Dia � '+leader.name+' � frente de '+next.name+' por '+fmt(gap)+(next.value>0?' ('+diff(leader.value,next.value)+')':'')+' � '+qxPercent(leader.value,live)+' das vendas','qx-highlight');
 }else if(!validSales)qxNode(content,'small','Consultas em hor�rios diferentes � vendas por filial at� '+cut+'h. O topo usa a leitura ao vivo do ERP.');
const n=Number(box._view)||28;
const monthly=['current','previous'].includes(box._view);
const lastMonth=box._view==='previous',idx=lastMonth?1:0;
const focusMonth=new Date(refDate.getFullYear(),refDate.getMonth()-idx,1,12);
const finish=new Date(focusMonth.getFullYear(),focusMonth.getMonth()+1,0,12);
const full=lastMonth||past&&refDate.getDate()===finish.getDate();
const panel=qxNode(content,'section',null,'bp-period');
content.prepend(panel);
if(monthly){
 const count=full?finish.getDate():refDate.getDate()-(past?0:1);
 const dates=Array.from({length:count},(_,i)=>plus(focusMonth,i));
 info.textContent=pt(focusMonth)+' a '+pt(finish)+' � '+(full?'M�s encerrado � valores do ERP':'Proje��o at� o fim do m�s � '+count+' dias fechados at� a refer�ncia');
 const closedRows=ledger.map(l=>{const m=l.months[idx];return full||past?m?.amount:m?.amount!=null&&m.sales!=null?cents(m.amount-m.sales):null});
 const final=full?closedRows:amounts,all=sumAll(final),done=sumAll(closedRows);
 const make=(name,v,f,clients,cost)=>full?[name,fmt(v),fmt(v==null?null:v/count),clients==null?'-':clients.toLocaleString('pt-BR'),fmt(clients>0&&v!=null?v/clients:null),cost!=null&&v>0?qxPercent(cost,v):'-',f!=null&&all>0?qxPercent(f,all):'-']:[name,fmt(v),fmt(count&&v!=null?v/count:null),fmt(f!=null&&v!=null?f-v:null),fmt(f),f!=null&&all>0?qxPercent(f,all):'-'];
 const labels=full?['Filial','Vendas','M�dia di�ria','Clientes','Ticket m�dio','CMC','Participa��o']:['Filial','Dias fechados','M�dia di�ria','A faturar�','Proje��o do m�s','Participa��o prevista'];
 const grid=table(labels,ledger.map((l,i)=>make(l.name,closedRows[i],final[i],l.months[idx]?.clients,l.months[idx]?.cost)),make('Consolidado',done,all,sumAll(ledger.map(l=>l.months[idx]?.clients)),sumAll(ledger.map(l=>l.months[idx]?.cost))),panel);
 if(!full){for(const r of grid.parentElement.rows)if(r.rowIndex)linkPlan(r.cells[4],section);
 qxNode(panel,'small','� '+(past?'Estimativa para os dias posteriores � refer�ncia.':'Inclui a proje��o integral de hoje e os dias seguintes. Hoje fica fora da m�dia.'))}
 const hist=qxNode(panel,'details');qxNode(hist,'summary','Vendas por dia � '+periods[idx].label);
 table(['Data',...ledger.map(l=>l.name),'Consolidado'],dates.map(d=>{const vs=ledger.map(l=>full?l.map.get(pt(d)):cleanDay(l.map,l.name,d));return [weekNames[wd(d)].slice(0,3)+' '+pt(d).slice(0,5),...vs.map(fmt),fmt(sumAll(vs))]}),['Total',...closedRows.map(fmt),fmt(done)],hist);
}else{
 const range=completeWindows(date,past,n);
 const covered=ledger.map(l=>range.slice(0,2).map(w=>w.map(d=>cleanDay(l.map,l.name,d)).filter(Number.isFinite)));
 const vs=covered.map(pair=>pair.map(sumAll));
 const sums=[0,1].map(i=>sumAll(vs.map(v=>v[i])));
 const label=w=>pt(w[0]).slice(0,5)+' - '+pt(w.at(-1)).slice(0,5);
 const make=(name,[v,prev],counts)=>{
   const display=(x,i)=>x!=null&&counts[i]<n?fmt(x)+(counts[i]<0?' � parcial':' � '+counts[i]+'/'+n+' dias'):fmt(x);
   const complete=counts.every(c=>c===n);
   return [name,display(v,0),display(prev,1),fmt(!complete||v==null||prev==null?null:v-prev),complete?diff(v,prev):'-',fmt(v==null||counts[0]!==n?null:v/n),counts[0]===n&&covered.every(p=>p[0].length===n)&&sums[0]>0?qxPercent(v,sums[0]):'-'];
 };
 table(['Filial',label(range[0]),label(range[1]),'Diferen�a','Varia��o','M�dia di�ria','Participa��o'],ledger.map((l,i)=>make(l.name,vs[i],covered[i].map(a=>a.length))),make('Consolidado',sums,[0,1].map(i=>covered.every(p=>p[i].length===n)?n:-1)),panel);
 if(covered.some(p=>p.some(a=>a.length<n)))qxNode(panel,'small','Totais parciais somam apenas datas dispon�veis. A compara��o exige os dois per�odos completos.');

}
const todayPanel=qxNode(content,'details',null,'bp-today');
qxNode(todayPanel,'summary','Dia e proje��es � '+date);todayPanel.open=!monthly;
const firstTable=body.parentElement.parentElement;
if(firstTable&&firstTable!==content){todayPanel.append(firstTable,share);const highlight=content.querySelector('.qx-highlight');if(highlight)todayPanel.append(highlight)}
if(monthly)return;
 const windows=completeWindows(date,past,n);
 const dates=windows.map(w=>pt(w[0]).slice(0,5)+' - '+pt(w.at(-1)).slice(0,5));
 info.textContent='Per�odos consecutivos de '+n+' dias � Segunda a domingo � �ltimo fechamento em '+pt(windows[0].at(-1));
const comp=qxNode(content,'details');qxNode(comp,'summary','Hist�rico � '+n+' dias por per�odo e evolu��o di�ria');comp.open=!!box._hist;comp.ontoggle=()=>{if(comp.isConnected)box._hist=comp.open};
const detail=qxNode(comp,'details');qxNode(detail,'summary','Horas encerradas e varia��o por filial');
 table(['Filial','Vendido at� '+cut+'h','Refer�ncia','Varia��o'],ledger.map(({name,p})=>[name,fmt(p.actual),fmt(p.base),diff(p.actual,p.base)]),['Consolidado',fmt(actual),fmt(base),diff(actual,base)],detail);
 qxNode(content,'div','Vendas em semanas completas','qx-sub');
 const values=ledger.map(l=>windows.map(w=>sumAll(w.map(d=>cleanDay(l.map,l.name,d)))));
 const totals=windows.map((_,i)=>sumAll(values.map(v=>v[i])));
 const line=(name,v)=>[name,...v.map(fmt),fmt(average(v.slice(1))),diff(v[0],v[1]),diff(v[0],average(v.slice(1)))];
 const tb=table(['Filial',...dates,'M�dia anterior','vs. anterior','vs. m�dia'],ledger.map((l,i)=>line(l.name,values[i])),line('Consolidado',totals));
 const max=Math.max(1,...values.flat().filter(Number.isFinite));
 [...tb.rows].forEach((r,i)=>values[i].forEach((v,j)=>{if(Number.isFinite(v)){r.cells[j+1].className='qx-share';r.cells[j+1].style.setProperty('--share',100*v/max+'%')}}));
 const trend=qxNode(content,'details');qxNode(trend,'summary','Evolu��o di�ria do �ltimo per�odo');
 table(['Dia',...parts.map(p=>p.name),'Total','vs. mesmo dia anterior'],windows[0].map((d,j)=>{
 const vals=ledger.map(l=>cleanDay(l.map,l.name,d)),prev=ledger.map(l=>cleanDay(l.map,l.name,windows[1][j]));
 return [weekNames[wd(d)].slice(0,3)+' '+pt(d).slice(0,5),...vals.map(fmt),fmt(sumAll(vals)),diff(sumAll(vals),sumAll(prev))]
 }),['Total',...values.map(v=>fmt(v[0])),fmt(totals[0]),diff(totals[0],totals[1])],trend);

 const closedMonths=qxNode(content,'details');qxNode(closedMonths,'summary','Fechamentos mensais do ERP � Valores reais');
 table(['Filial',...periods.slice(1,4).map(m=>m.label)],ledger.map(l=>[l.name,...l.months.slice(1,4).map(m=>fmt(m?.amount))]),['Consolidado',...[1,2,3].map(i=>fmt(sum(ledger.map(l=>l.months[i]?.amount))))],closedMonths);
 const main=0;
 const ranked=ledger.map((l,i)=>({name:l.name,n:values[i][main],prev:values[i][main+1],ticket:l.months[main]?.ticket})).sort((a,b)=>b.n-a.n);
 if(ranked.length>1&&ranked.every(l=>Number.isFinite(l.n))&&totals[main]>0){
 const first=ranked[0],second=ranked[1];
 const gap=first.n-second.n;
 qxNode(content,'p',gap<.005?'Lideran�a empatada em '+dates[main]:first.name+' supera '+second.name+' em '+fmt(gap)+(second.n>0?' ('+diff(first.n,second.n)+')':'')+' � '+dates[main],'qx-highlight');
 const count=n;
 const ranking=qxNode(content,'details');qxNode(ranking,'summary','Ranking, m�dia di�ria e participa��o');
 table(['Posi��o � Filial','Participa��o','M�dia/dia','? vs. m�s ant.','Dist�ncia do l�der','? participa��o'],ranked.map((l,i)=>[(i+1)+' � '+l.name,qxPercent(l.n,totals[main]),fmt(l.n/count),Number.isFinite(l.prev)?fmt(l.n-l.prev):'-',fmt(first.n-l.n),totals[main+1]>0?((l.n/totals[main]-l.prev/totals[main+1])*100).toLocaleString('pt-BR',{maximumFractionDigits:2,signDisplay:'exceptZero'})+' p.p.':'-']),['Consolidado','100%',fmt(totals[main]/count),Number.isFinite(totals[main+1])?fmt(totals[main]-totals[main+1]):'-','-','-'],ranking)
 }
 const mi=closedIndex(qxDate(date,0),past);if(ledger.some(l=>l.months[mi]?.ticket>0)){
 const ticket=qxNode(content,'details');qxNode(ticket,'summary','Ticket m�dio � '+periods[mi].label+' � fechado');
 for(const l of ledger)qxNode(ticket,'p',l.name+' � '+fmt(l.months[mi]?.ticket))
 }
while(comp.nextSibling)comp.append(comp.nextSibling);
if(values.every(v=>v[1]>0&&v[0]!=null))comp.firstChild.textContent='Hist�rico � '+n+' dias  /  '+ledger.map((l,i)=>l.name+' '+diff(values[i][0],values[i][1])).join('   �   ');
 }
 const expand=control(area,'Carregar hist�rico completo',()=>{box._extended=true;expand.hidden=true;if(!busy&&!parts.some(p=>p.loading))pump()});
 expand.hidden=!!box._extended;
 let last='',busy=false;
 function pump(){
 if(signal.aborted||!area.isConnected||box._nameKey!==nameKey||!document.body.classList.contains("qk-clean"))return;
 let pending=0,failed=0;
 for(const p of parts){
 const need=[];
 for(const m of periods.slice(0,box._extended?periods.length:4)){
 const key=storeKey(scope,p.name,m.date),entry=periods.indexOf(m)<7?qxMonths.get(key):data(p,m.date);
 if(!entry)need.push(m.date);
 else if(entry.failed)failed++;
 }
 pending+=need.length;
 if(need.length)loadStore(scope,p.name,need.slice(0,4),true)
 }
 busy=!!pending;
 const key=JSON.stringify([pending,failed,parts.map(p=>periods.map(m=>[data(p,m.date)?.amount,data(p,m.date)?.match?.value]))]);
if(key!==last){if(last&&(box.querySelector('dialog[open]')||document.activeElement?.closest?.('.dv-cost'))){later(pump,1800);return}last=key;draw()}
 status.textContent=pending?'Consultando hist�rico � '+pending+' per�odos restantes':failed?'Alguns per�odos n�o puderam ser conferidos.':'Fonte � Cloudfy. Dias sem registro n�o entram nas m�dias. Tra�os indicam dados insuficientes ou base zero.';
 retry.hidden=!!pending||!failed;
 if(pending)later(pump,1600)
 }
 retry.onclick=()=>{for(const p of parts)for(const m of periods){const k=storeKey(scope,p.name,m.date);if(qxMonths.get(k)?.failed)qxMonths.delete(k)}last='';pump()};
 if(parts.some(p=>p.loading)){draw();status.textContent='Carregando refer�ncias das filiais.'}else pump()
}

function qxExecutive(box,parts,scope,date,cut,total,actual,base,rows,values,adjusted,map,paired,past){
 const note=box.querySelector('.qf-note'),explain=qxNode(box,'details');
 qxNode(explain,'summary','Como a proje��o foi calculada');explain.append(note);
 const provisional=parts.some(p=>p.loading);
 const kpi=box.querySelector('.qf-kpis');kpi.replaceChildren();
const sold=rows.reduce((s,r)=>s+r.v,0);
 const prior=parts.reduce((s,p)=>s+[...p.map].reduce((a,[h,v])=>a+(h<cut?v:0),0),0);
 for(const [label,value,sub] of [
 [provisional?'Proje��o provis�ria':'Proje��o de fechamento',qxMoney(total),qxMoney(Math.max(0,total-sold))+' restantes'],
 ['Horas encerradas',qxMoney(actual),paired?qxDiff(actual,prior)+' vs. semana anterior':'At� '+cut+'h'],
 ['Esperado at� '+cut+'h',qxMoney(base),'Refer�ncia ponderada'],
 ['Varia��o',qxDiff(actual,base),qxMoney(actual-base)+' sobre a base']]){
 const node=qxNode(kpi,'div',label);qxNode(node,'strong',value);qxNode(node,'small',sub)
 }
 qxGraph(box,rows,values,adjusted,map,cut,paired);
 qxComparison(box,parts,scope,date,past,actual,base,total,cut,rows);
 if(!provisional&&choicesQ(document).options.length&&parts.every(p=>p.name!=='Unidade atual'))qxExplore(box,parts,scope,date,cut,total)
}
function executiveView(box,ledger,date,past,total,rows,cut,amounts,section,scope){
 const root=document.querySelector('#page_content'),day=root.querySelector('.qm-day');
 if(!day)return;
 const ref=qxDate(date,0),live=rows.reduce((a,r)=>a+r.v,0),forecast=sumAll(amounts);
 const settled=ledger.map(l=>l.months[closedIndex(ref,past)]);const months=ledger.map(l=>l.months[0]),sum=f=>sumAll(months.map(m=>m?f(m):null));
 const sales=box._dash?.amount??sum(m=>m.amount),clients=sum(m=>m.clients),cost=sum(m=>m.cost);
 const rate=(x,y)=>Number.isFinite(x)&&y>0?(x/y).toLocaleString('pt-BR',{style:'percent',minimumFractionDigits:2}):'-';
 const windows=completeWindows(date,past,28);
 const period=(l,k)=>sumAll(windows[k].map(d=>cleanDay(l.map,l.name,d)));
 const totals=k=>sumAll(ledger.map(l=>period(l,k)));
 const grow=(x,y)=>Number.isFinite(x)&&y>0?qxDiff(x,y):'-';
 const previous=ledger.map(l=>stores.get(storeKey(scope,l.name,pt(plus(ref,-7))))?.data);
 const last=before=>sumAll(previous.map((s,i)=>s?s.filter(r=>r.h<before).reduce((a,r)=>a+r.v,0):null));
 const closed=rows.filter(r=>r.h<cut).reduce((a,r)=>a+r.v,0);
 const header=day.nextElementSibling;
 if(!box.isConnected||!header?.matches('.qe-head'))return;
 const ticket=day.lastElementChild?.textContent.match(/R\$\s*[\d.]+,\d\d/)?.[0];
 const key='qook.goal.'+JSON.stringify([scope,ledger.map(l=>l.name).sort(),date.slice(3)]);
 let goal=0;try{goal=Number(localStorage.getItem(key))||0}catch{}
 const duration=new Date(ref.getFullYear(),ref.getMonth()+1,0).getDate();
 const counts=(l,k)=>sumAll(windows[k].map(d=>{
 const j=(ref.getFullYear()-d.getFullYear())*12+ref.getMonth()-d.getMonth();

 return l.months[j]?.dailyClients?.[d.getDate()-1]
 }));
 const ticketGrowth=list=>{
 const price=k=>{const people=sumAll(list.map(l=>counts(l,k))),rev=sumAll(list.map(l=>period(l,k)));return rev!=null&&people>0?rev/people:null};
 return grow(price(0),price(1))
 };
 const yesterday=plus(ref,-1),lastSales=sumAll(ledger.map(l=>l.map.get(pt(yesterday)))),lastClients=sumAll(ledger.map(l=>l.months[yesterday.getMonth()===ref.getMonth()?0:1]?.dailyClients?.[yesterday.getDate()-1]));
 const lastTicket=lastClients>0&&lastSales!=null?fmtCash(lastSales/lastClients):'-';
 const base=sumAll(ledger.map(l=>l.p.base));
 const previousDay=last(24);
 const week=grow(closed,last(cut)),monthChange=grow(totals(0),totals(1));
 const monthName=ref.toLocaleString('pt-BR',{month:'long'});
 const gap=(goal,actual)=>Number.isFinite(goal)&&Number.isFinite(actual)?
   goal>actual?'Faltam '+fmtCash(goal-actual):goal===actual?'Proje��o atingida':fmtCash(actual-goal)+' acima da proje��o':'';
 const cards=[
 [past?'Vendas de '+date:'Vendas de hoje',fmtCash(live),week==='-'?'Sem compara��o semanal':week+' at� '+cut+'h vs. '+pt(plus(ref,-7)).slice(0,5)],
 [past?'Simula��o do dia':'Proje��o de fechamento',fmtCash(total),past?'Simula��o at� '+cut+'h':gap(total,live)],
 ['Vendas de '+monthName,fmtCash(sales),'Acumulado at� '+date.slice(0,5)],
 ['Proje��o mensal',forecast==null?'Sem base suficiente':fmtCash(forecast),forecast==null?'Consulte o hist�rico por filial':ledger.some(l=>monthEstimate(l.name,l.map,ref,past,l.p.total,l.months[0]).limited)?'Estimativa com hist�rico curto':'At� '+duration+'/'+date.slice(3,5)],
 ['CMC � '+pt(new Date(ref.getFullYear(),ref.getMonth()-closedIndex(ref,past),1,12)).slice(3),rate(sumAll(settled.map(m=>m?.cost)),sumAll(settled.map(m=>m?.amount))),settled.every(m=>m?.cost!=null)?fmtCash(sumAll(settled.map(m=>m.cost)))+' em compras':'Compras n�o dispon�veis'],
 ['Desempenho at� '+cut+'h',grow(closed,base),base>0?closed===base?'Dentro do esperado':fmtCash(Math.abs(closed-base))+(closed>base?' acima':' abaixo')+' do esperado':'Sem refer�ncia hor�ria']
 ];
 delete header.dataset.wait;
 buildSummary(header,cards);
 const [hero,projection,month,plan,cmc,performance]=header.children;
 function variation(card,text){
   const el=qxNode(card,'small',text);
   if(/^[+--]/.test(text))el.dataset.direction=text.startsWith('+')?'up':'down';
 }
 if(total>0&&!past){
   const progress=qxNode(hero,'div',rate(live,total)+' da proje��o di�ria','qe-progress');
   progress.style.setProperty('--done',Math.max(0,Math.min(100,100*live/total))+'%');
 }
 const stamp=qxNode(hero.querySelector('.qe-label'),'time',new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}));
 stamp.title='Hor�rio de atualiza��o do resumo neste navegador';
 if(previousDay>0)variation(projection,grow(total,previousDay)+' vs. '+pt(plus(ref,-7)).slice(0,5));
 if(monthChange!=='-')variation(month,monthChange+' em 28 dias vs. 28 anteriores');
 if(forecast!=null)variation(plan,gap(forecast,sales));
 variation(cmc,'M�s encerrado');
 if(base>0){
   variation(performance,'Esperado at� '+cut+'h � '+fmtCash(base));
   if(closed!==base)performance.querySelector('strong').dataset.direction=closed>base?'up':'down';
 }
 const turn=qxNode(box,'div',null,'qe-shift');
 box.querySelector('.qf-key')?.after(turn);
 for(const [label,a,b] of [['Almo�o',10,16],['Tarde',16,18],['Jantar',18,24],['Madrugada',0,10]]){
 const subset=rows.filter(r=>r.h>=a&&r.h<b);if(!subset.some(r=>r.v>0||r.m>=1))continue;
 const v=subset.reduce((s,r)=>s+r.v,0);
 const proj=sumAll(ledger.map(l=>l.p.source.reduce((s,r,i)=>s+(r.h>=a&&r.h<b?l.p.values[i]:0),0)));
 const e=qxNode(turn,'div',label+' � '+a+'-'+b+'h');qxNode(e,'strong',fmtCash(v));qxNode(e,'small',b<=cut?'Encerrado':'Previsto '+fmtCash(proj))
 }
 const keep=(e,id)=>{const token=key+id;e.open=!!box[token];e.ontoggle=()=>{if(e.isConnected)box[token]=e.open};return e};
 const goals=keep(qxNode(section,'details'),'goal'),summary=qxNode(goals,'summary');
 const update=()=>{summary.textContent=goal?'Meta '+fmtCash(goal)+' � '+rate(sales,goal)+' atingidos'+(sales!=null&&duration>ref.getDate()?' � '+fmtCash(Math.max(0,goal-(past?sales:sales-live+total))/(duration-ref.getDate()))+'/dia ap�s a data, considerando o fechamento':''):'Definir meta mensal � '+ledger.map(l=>l.name).join(' + ');
 header.children[3].querySelector("small").textContent=goal&&forecast!=null?rate(forecast,goal)+' da meta � saldo projetado '+fmtCash(forecast-goal)+(cards[3][2].includes('curto')?' � hist�rico curto':''):cards[3][2]};
 update();const field=qxNode(goals,'input');field.setAttribute('aria-label','Meta mensal em reais');field.placeholder='Meta em reais';field.value=box._draft?.key===key?box._draft.value:goal||'';field.oninput=()=>box._draft={key,value:field.value};if(box._draft?.key===key)goals.open=true;field.inputMode='decimal';
 const save=qxNode(goals,'button','Salvar meta');save.type='button';
 const err=qxNode(goals,'small','Meta local para o m�s e a sele��o de filiais. Deixe vazio para remover.');
 save.onclick=()=>{let v=field.value.trim().replace(/^R\$\s*/,'');if(v.includes(',')||/^\d{1,3}(\.\d{3})+$/.test(v))v=v.replaceAll('.','').replace(',','.');
 if(v&&!/^\d+(\.\d{1,2})?$/.test(v)){err.textContent='Informe um valor em reais.';return}
 try{localStorage.setItem(key,String(+v));delete box._draft;goal=+v;update();goals.open=false}catch{err.textContent='Armazenamento indispon�vel.'}};
 if(ledger.length>1){
 const more=keep(qxNode(section,'details'),'compare');qxNode(more,'summary','Comparar filiais � crescimento, clientes, ticket e CMC');
more.classList.add('dv-compare')
 const settledTotal=f=>sumAll(settled.map(m=>m?f(m):null)),net=settledTotal(m=>m.amount),people=settledTotal(m=>m.clients),bought=settledTotal(m=>m.cost);
 qxNode(more,'small','Indicadores mensais � '+pt(new Date(ref.getFullYear(),ref.getMonth()-closedIndex(ref,past),1,12)).slice(3)+' � �ltimo m�s fechado');
 const fields=[['Varia��o em 28 dias',ledger.map(l=>grow(period(l,0),period(l,1))),grow(totals(0),totals(1))],
 ['Clientes no m�s',settled.map(m=>m?.clients??'-'),people??'-'],
 ['Ticket m�dio no m�s',settled.map(m=>fmtCash(m?.ticket)),fmtCash(people>0&&net!=null?net/people:null)],
 ['Varia��o do ticket � 28 dias',ledger.map(l=>ticketGrowth([l])),ticketGrowth(ledger)],
 ['CMC',settled.map(m=>rate(m?.cost,m?.amount)),rate(bought,net)],
 ['Lucro bruto estimado',settled.map(m=>fmtCash(m?.cost!=null?m.amount-m.cost:null)),fmtCash(bought!=null&&net!=null?net-bought:null)]];
 qxGrid(more,['Indicador',...ledger.map(l=>l.name),'Total'],fields.map(([name,vs,t])=>[name,...vs,t]));
 for(const [i,tr] of [...more.querySelectorAll('tbody tr')].entries()){
 const vals=fields[i][1].map(v=>Number(String(v).replace(/[^0-9,--]/g,'').replace('-','-').replace(',','.')));
 if(fields[i][1].some(v=>!/[0-9]/.test(v)))continue;
 const best=(i===4?Math.min:Math.max)(...vals);
 vals.forEach((v,j)=>{if(v===best&&vals.some(x=>x!==v))tr.cells[j+1].classList.add('qe-best')})
 }
 qxNode(more,'small','Destaque para o menor CMC e os maiores valores nas outras linhas. Crescimento em semanas completas.')
const grid=more.querySelector('table');const strip=qxNode(more,'div',null,'dv-tabs');grid.parentElement.before(strip);
const bars=qxNode(more,'section');grid.parentElement.before(bars);
const renderBars=i=>{bars.replaceChildren();const vs=fields[i][1],nums=vs.map(v=>typeof v==='number'?v:brNum(v));if(vs.some(v=>!/[0-9]/.test(v)))return;const peak=Math.max(1,...nums.map(Math.abs));ledger.forEach((l,j)=>{const el=qxNode(bars,'div',l.name+'  '+vs[j],'dv-diff');const bar=qxNode(el,'i');bar.style.width=55*Math.abs(nums[j])/peak+'%';if(nums[j]<0)bar.style.background='#ab743a'})};
for(const [label,ids] of [['Todos',[]],['Crescimento',[0,3]],['Clientes',[1]],['Ticket',[2,3]],['CMC',[4,5]]])control(strip,label,()=>{renderBars(ids[0]??0);for(const [i,r] of [...grid.tBodies[0].rows].entries())r.hidden=ids.length&&!ids.includes(i);for(const b of strip.children)b.classList.toggle('on',b.textContent===label)});
 }
 if(forecast!=null&&sales!=null&&ledger.every(l=>l.months[0]?.daily?.every(Number.isFinite))){
 const actual=[],projected=[],hist=[];let a=0,h=0,f=0;
 const estimates=ledger.map(l=>monthEstimate(l.name,l.map,ref,past,l.p.total,l.months[0]));
 for(let i=1;i<=duration;i++){
 const d=plus(ref,i-ref.getDate()),v=sumAll(ledger.map(l=>l.months[0].daily?.[i-1]));
 if(i<=ref.getDate()){a+=v;actual.push(a)}
 const mean=sumAll(estimates.map(e=>e.means[wd(d)]));
 if(mean!=null)h+=mean;else h=NaN;
 hist.push(h);
 if(i===ref.getDate())f=forecast-sumAll(estimates.map(e=>e.future));
 if(i>ref.getDate())f+=mean;
 projected.push(i<ref.getDate()?null:f)
 }
 trend(section,'Vendas acumuladas � realizado, proje��o, m�dia hist�rica por dia da semana',[actual,projected,hist],duration);
 }
const modal=qxNode(section,'dialog',null,'dv-modal');modal.setAttribute('aria-label','Proje��o do m�s');control(modal,'Fechar �',()=>modal.close());for(const child of [...section.children])if(child!==modal&&!child.classList.contains('dv-compare'))modal.append(child);

linkPlan(plan,section);
 projection.tabIndex=0;projection.setAttribute('role','button');
 projection.onclick=()=>box.scrollIntoView({block:'center',behavior:'smooth'});
 projection.onkeydown=e=>{if(e.target===projection&&['Enter',' '].includes(e.key)){e.preventDefault();projection.click()}};
 for(const el of [projection,plan])el.querySelector('.qe-info').onclick=e=>e.stopPropagation();
}
function trend(parent,title,sets,n){
 const chart=qxNode(parent,'div',null,'qe-trend'),legend=qxNode(chart,'div');
 const colors=['var(--qook-selected)','var(--qook-chart)','#a47739'];
 const max=Math.max(1,...sets.flat().filter(Number.isFinite));
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 900 132');svg.setAttribute('preserveAspectRatio','none');chart.append(svg);
 const labels=title.split(' � ');qxNode(legend,'b',labels[0]);
 sets.forEach((set,k)=>{
 const label=qxNode(legend,'span','? '+labels[1].split(', ')[k]);label.style.color=colors[k];
 const path=document.createElementNS(svg.namespaceURI,'path');let points='';
 set.forEach((v,i)=>{if(Number.isFinite(v))points+=(i&&Number.isFinite(set[i-1])?'L':'M')+(5+890*i/(n-1))+','+(126-v*119/max)+' '});
 path.setAttribute('d',points);path.style.setProperty('stroke',colors[k],'important');path.style.setProperty('fill','none','important');path.setAttribute('fill','none');path.setAttribute('stroke-width','2.5');path.setAttribute('vector-effect','non-scaling-stroke');if(k)path.setAttribute('stroke-dasharray',k===1?'8 4':'3 4');svg.append(path)
 });
 const out=qxNode(chart,'small',n===12?'Jan - Dez':'01 - '+n);
 svg.onmousemove=e=>{const i=Math.max(0,Math.min(n-1,Math.round((e.clientX-svg.getBoundingClientRect().left)/svg.getBoundingClientRect().width*(n-1))));
 out.textContent=(n===12?'M�s ':'Dia ')+(i+1)+' � '+sets.map((s,k)=>labels[1].split(', ')[k]+' '+fmtCash(s[i])).join(' � ')};
}
function enhance(root,row,box){
 let pin=root.querySelector('.qe-pin');
 if(!pin){
 pin=qxNode(root,'div',null,'qe-pin');
 for(const [label,selector] of [['Filiais','[data-qk-trigger]'],['Data','.qe-date input,.qm-day input']]){
 const b=qxNode(pin,'button',label);b.type='button';b.onclick=()=>{const e=root.querySelector(selector);if(e){e.scrollIntoView({block:'center',behavior:'instant'});e.focus();e.click()}}
 }
 const scroll=()=>{if(!pin.isConnected){window.removeEventListener('scroll',scroll,true);return}pin.hidden=(row._date?.isConnected?row._date:row).getBoundingClientRect().bottom>60};
 listen(window,'scroll',scroll,true);scroll()
 }
const input=(row._date||row).querySelector('input');if(input){const label=(input.value===pt(new Date())?'':'Hist�rico � ')+input.value;if(pin.lastChild.textContent!==label)pin.lastChild.textContent=label}
const trigger=root.querySelector('[data-qk-trigger]');if(trigger)branchLook(trigger,box,pin);
 for(const h of root.querySelectorAll('.md-card-toolbar-heading-text')){
 const card=h.closest('[data-qk-card]');if(!card)continue;
 const t=h.textContent.trim();
 if(/^Vendas\s*x\s*Compra/i.test(t))card.classList.toggle('qe-cmc',!!card.querySelector('.qm-cmc'));
 if(/^Venda/i.test(t)&&!card.classList.contains('qe-cmc'))card.classList.add('qe-compact');
 if(/^Vendas por hora/i.test(t)){
 const actions=box?.querySelector('.qx-actions');
 if(actions&&box.querySelector('.qf-plot')){
 if(!actions.querySelector('.qe-toggle')){
 const b=qxNode(actions,'button','M�dia anual','qe-toggle');b.type='button';
 b.onclick=()=>{box._annual=!box._annual;card.classList.toggle('qe-hide',!box._annual);b.textContent=box._annual?'Ocultar m�dia anual':'M�dia anual';if(box._annual)card.scrollIntoView({block:'center'})}
 }
 card.classList.toggle('qe-hide',!box._annual)
 }else card.classList.remove('qe-hide')
 }
 if(/top\s*10\s+atendente/i.test(t)){
 const table=card.querySelector('table');if(!table)continue;
 const raw=/dia/i.test(t)?row.querySelector('[data-qk-card="sales"]')?.textContent:root.querySelector('.qm-cmc span:nth-child(3) b')?.textContent;
 const parse=x=>Number(x?.match(/[\d.]+,\d\d/)?.[0].replaceAll('.','').replace(',','.'));
 const base=parse(raw);
 for(const r of table.tBodies[0]?.rows||[]){
 if(r.cells.length!==2)continue;
 const v=parse(r.cells[1].textContent),name=r.cells[0];
 if(!Number.isFinite(v)||!base)continue;
 let small=name.querySelector('.qe-share')||qxNode(name,'small',null,'qe-share');
 const share=qxPercent(v,base)+' das vendas';if(small.textContent!==share)small.textContent=share
 }
 if(!card.querySelector('.qe-person'))qxNode(card,'div','Atendimentos e ticket por vendedor indispon�veis neste ranking.','qe-person')
 }
 }
}
function qxLayout(){
 const root=document.querySelector('#page_content'),sale=root?.querySelector('[data-qk-card="sales"]'),row=sale?.closest('.uk-grid'),box=root?.querySelector('#qm-forecast');
 if(!row)return;
 qxOrder(root,row,box);enhance(root,row,box);
dvLayout(root,box);
 const mail=[...root.querySelectorAll('[data-qk-welcome] ul')].find(u=>u.textContent.includes('@')&&!u.querySelector('button,input,[data-qk-trigger]')&&u.textContent.length<130);
 if(mail&&!mail.hasAttribute('data-qx-mail'))mail.setAttribute('data-qx-mail','');
 for(const table of root.querySelectorAll('table[data-qk-rank]')){
 const head=table.tHead?.rows[0];if(!head||!table.tBodies.length)continue;
 for(const [i,th] of [...head.cells].entries()){
 if(th.querySelector('a,button')||th.hasAttribute('aria-sort')||!th.textContent.trim())continue;
 th.tabIndex=0;th.style.cursor='pointer';th.title='Ordenar por '+th.textContent.trim();th.setAttribute('aria-sort','none');
 const sort=()=>{
 const desc=th.getAttribute('aria-sort')==='ascending'||(i>0&&th.getAttribute('aria-sort')==='none');
 const body=table.tBodies[0],rows=[...body.rows];
 if(rows.some(r=>r.cells.length!==head.cells.length||/^(total|subtotal)\b/i.test(r.cells[0].textContent.trim())))return;
 const key=r=>r.cells[i].textContent.trim();
 const num=v=>Number(v.replace(/[^\d,-]/g,'').replace(',','.'));
 rows.sort((a,b)=>(desc?-1:1)*(i&&/\d/.test(key(a))&&/\d/.test(key(b))?num(key(a))-num(key(b)):key(a).localeCompare(key(b),'pt-BR')));
 for(const r of rows)body.append(r);
 for(const cell of head.cells)cell.setAttribute('aria-sort',cell===th?(desc?'descending':'ascending'):'none')
 };
 th.addEventListener('click',sort);th.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();sort()}})
 }
 }
}


function refine(){
 if(!document.body.classList.contains('qk-clean'))return;
 summarySlot(document.querySelector('#page_content [data-qk-card="sales"]'));
 cmc();palette();qForecast();
 const btn=document.querySelector('[data-qk-trigger]');
 const count=document.querySelectorAll('[data-qk-option="yes"]:has(.qk-only)').length;
 if(btn){if(count)btn.dataset.count=count;else delete btn.dataset.count}
 qxLayout();
 for(const h of document.querySelectorAll('#page_content h1,#page_content h2,#page_content h3,#page_content h4,#page_content h5,#page_content h6,#page_content .md-card-toolbar-heading-text')){
 const name=h.textContent.trim();
 if(!/top\s*10\s+atendente/i.test(name))continue;
 let card=h.parentElement;
 while(card&&!card.querySelector('table')&&!card.matches('#page_content,body'))card=card.parentElement;
 if(!card||card.querySelectorAll('table').length!==1)continue;
 const table=card.querySelector('table');
 if(!/atendente/i.test(table.rows[0]?.cells[0]?.textContent||'')||table.rows[0].cells.length!==2)continue;
 const rows=[...table.rows].slice(1).filter(r=>r.cells.length===2);
 const vals=rows.map(r=>Number(r.cells[1].textContent.replace(/[^\d,-]/g,'').replace(',','.')));
 const max=Math.max(0,...vals.filter(Number.isFinite));
 table.dataset.qkRank='';
 rows.forEach((r,i)=>r.style.setProperty('--qk-width',(max&&vals[i]>0?100*vals[i]/max:0)+'%'));
 h.dataset.qkTitle='Atendentes � '+(/dia/i.test(h.textContent)?'Dia':'M�s')+' ('+rows.length+')';
 }
 for(const hole of document.querySelectorAll('svg .qk-hole')){
 const svg=hole.closest('svg'),card=svg.closest('[data-qk-card]'),head=card?.querySelector('.md-card-toolbar-heading-text');
 if(!head||! /^(grupos de produtos|formas de pagamento)/i.test(head.textContent.trim()))continue;
 const groups=/^grupos/i.test(head.textContent.trim());
 head.classList.toggle("qm-pay",!groups);const host=svg.parentElement;
 const data=[...svg.querySelectorAll('.c3-chart-arc path')].map(p=>p.__data__);
 const prev=host.querySelector('.qm-bars');
 if(!data.length||data.some(d=>d?.data?.id==null||!Number.isFinite(d.value)||d.value<0)){
 host.classList.remove('qm-barview');prev?.remove();head.querySelector('.qm-switch')?.remove();continue}
 const source=data.filter(d=>d.value>0&&!(groups&&/^taxas?\s+operacion(?:al|ais)$/i.test(String(d.data.id).trim()))).sort((a,b)=>b.value-a.value);
  const entries=groups?source.filter(d=>!/^outros?$/i.test(String(d.data.id).trim())):paymentGroups(source);
 const key=JSON.stringify(source.map(d=>[d.data.id,d.value]));
 if(prev?.dataset.key===key)continue;
 prev?.remove();
 const sum=source.reduce((a,d)=>a+d.value,0);
 const money=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const pct=v=>(v/sum).toLocaleString('pt-BR',{style:'percent',minimumFractionDigits:1});
 const box=document.createElement('section');box.className='qm-bars';box.dataset.key=key;
 host.classList.add('qm-barview');host.append(box);
 let toggle=head.querySelector('.qm-switch');
 if(!toggle){
 toggle=document.createElement('select');toggle.className='qm-switch';toggle.setAttribute('aria-label','Visualiza��o de '+head.textContent.trim());
 for(const label of (groups?['Barras','Pareto','Rosca']:['Acumulado','Barras','Pareto','Rosca']))toggle.add(new Option(label,label));
 toggle.value=groups?"Pareto":"Acumulado";toggle.onclick=e=>e.stopPropagation();head.append(toggle);
 }
 const colors=['#24292b','var(--qook-chart)','#e59a32','#6654a3','var(--qook-accent)','#909993','#498b68','#68777e','#918239','#597951','#4f9bad','#986650','var(--qook-text)','#8e789d','#71665b','#85714e','#48544f','#b26751','#617858','#6c587d'];
 function render(){
 const mode=toggle.value;
 box.replaceChildren();box.dataset.mode=mode;
 if(!sum){box.textContent='Sem valores para exibir';return}
 const info=document.createElement('header');
 info.textContent=(groups?'Sem taxas operacionais':'Total dos pagamentos')+' � '+money(sum);
  box.append(info);
 const hidden=groups&&entries.length!==source.length;
 if(hidden){
 const note=document.createElement('small');
 note.textContent='O total inclui Outros ('+pct(source.filter(d=>!entries.includes(d)).reduce((s,d)=>s+d.value,0))+').';
 box.append(note);
 }
 if(!groups&&mode==='Acumulado'){
 const stack=qxNode(box,'section',null,'qp-stack'),track=qxNode(stack,'section',null,'qp-track'),legend=qxNode(stack,'section',null,'qp-list');
 const tones={'Cr�dito':'var(--qook-selected)','D�bito':'var(--qook-chart)','Pix':'#7563a8','Dinheiro':'#ad7131','Outros':'#83999b'};
 for(const [i,item] of entries.entries()){
 const name=String(item.data.id),color=tones[name]||colors[i%colors.length];
 const seg=qxNode(track,'button'),btn=qxNode(legend,'button');
 const desc=name+' � '+money(item.value)+' � '+pct(item.value);
 seg.style.flex=item.value/sum+' 1 0%';seg.style.setProperty('background',color,'important');
 const mark=qxNode(btn,'i');mark.style.setProperty('background',color,'important');
 qxNode(btn,'span',name);qxNode(btn,'strong',money(item.value));qxNode(btn,'b',pct(item.value));
 for(const el of [btn,seg]){el.type='button';el.title=desc;el.setAttribute('aria-label','Detalhar '+desc);
 el.onclick=()=>details(item,el);
 el.onfocus=el.onmouseenter=()=>{seg.classList.add('qp-focus');btn.classList.add('qp-focus')};
 el.onblur=el.onmouseleave=()=>{seg.classList.remove('qp-focus');btn.classList.remove('qp-focus')}}
 }
 return
 }


 let acc=0,stops=[];
 if(mode==='Pareto'){
 const cap=document.createElement('small');cap.textContent='Grupo  �  Participa��o  �  Acumulado';box.append(cap);
 }
 for(const [i,item] of entries.entries()){
 const name=String(item.data.id),value=item.value;
 const line=document.createElement('div'),label=document.createElement('span'),bar=document.createElement('i'),v=document.createElement('b');
 label.textContent=name;qxNode(label,'em',money(value));
 const color=colors[i%colors.length];
 stops.push(color+' '+100*acc/sum+'% '+100*(acc+value)/sum+'%');acc+=value;
 line.style.setProperty('--swatch',color);if(mode==='Pareto'&&acc-value<sum*.5)line.style.background='var(--qook-soft)';
 bar.style.setProperty('--bar',100*value/entries[0].value+'%');
 v.textContent=pct(value);
 line.title=name+' � '+money(value)+' � '+pct(value)+(groups&&/^outros$/i.test(name)?' � Agrupado pelo Cloudfy':'');
  line.append(label,bar,v);
 if(!groups){
 line.tabIndex=0;line.setAttribute('role','button');line.setAttribute('aria-label','Detalhar '+name+' � '+money(value));
 line.onclick=()=>details(item,line);
 line.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();line.click()}};
 }
 if(mode==='Pareto'){
 const cumul=document.createElement('strong');cumul.textContent=pct(acc);line.append(cumul);
 line.style.setProperty('--acc',100*acc/sum+'%');
 if(acc>=sum*.8&&acc-value<sum*.8)line.className='qm-limit';
 }
 box.append(line);
 }
 if(mode==='Rosca'){
 if(hidden)stops.push('var(--qook-edge) '+100*acc/sum+'% 100%');const ring=document.createElement('aside');ring.style.background='conic-gradient('+stops.join(',')+')';
 const total=document.createElement('span');total.textContent=money(sum);ring.append(total);info.after(ring);
 }
 box.scrollTop=0;
 }
 toggle.onchange=render;render();
 }
}

every(refine,1100);

function qxOrder(root,row,box){
 if(!row.classList.contains('qm-day'))return;
 const find=re=>[...root.querySelectorAll('.md-card-toolbar-heading-text')].find(h=>re.test(h.textContent.trim()))?.closest('[data-qk-card]');
 const month=root.querySelector('[data-qk-month]');
 let run=root.querySelector('#qx-month-run');
 if(!run){run=document.createElement('section');run.id='qx-month-run'}
 const source=root.querySelector('[data-qk-commands]');
 let orders=root.querySelector('#qx-orders');
 if(!orders){orders=document.createElement('section');orders.id='qx-orders'}
 const metrics=source?[...source.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(e=>!e.closest('.md-card-toolbar')&&e.textContent.trim()):[];
 const values=metrics.map(e=>e.textContent.trim());
 const ready=values.length===4;
 if(source)source.classList.toggle('qx-order-source',ready);
 orders.hidden=!ready;
 if(ready&&orders._sig!==JSON.stringify(values)){
 orders._sig=JSON.stringify(values);orders.replaceChildren();
 qxNode(orders,'b','Comandas em aberto');
 const grid=qxNode(orders,'div');
 const labels=['Comandas abertas','Valor total em aberto','Qtde. de itens em aberto','�ltima atualiza��o'];
const openCount=Number(values[0].replaceAll('.','')),openCash=brNum(values[1]);
values.forEach((v,i)=>{if(i===2){qxNode(qxNode(grid,'div','Ticket em aberto'),'strong',fmtCash(openCount>0?openCash/openCount:null));if(Number.isFinite(Number(v)))v=Number(v).toLocaleString('pt-BR')}const cell=qxNode(grid,'div',labels[i]);qxNode(cell,'strong',v)})
 }
 let last=row,changed=false;
 for(const el of [root.querySelector('.qe-head'),orders,box,find(/^Vendas por hora/i),find(/^Vendas\s*x\s*Compra/i),run,month]){
 if(!el||el.contains(row)||row.contains(el)||el===last||el.contains(last)||el.closest('.uk-modal,.md-card-fullscreen'))continue;
 if(last.nextElementSibling!==el){
 const old=el.parentElement;
 last.after(el);changed=true;
 if(old&&old!==row.parentElement&&old!==root&&!old.children.length&&!old.textContent.trim())old.classList.add('qx-vacant')
 }
 if(!el.classList.contains('qx-ordered'))el.classList.add('qx-ordered');
 last=el
 }
 if(changed)requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
 const date=[...row.querySelectorAll('input')].find(e=>/^\d\d\/\d\d\/\d{4}$/.test(e.value))?.value;
 const sold=Number(row.querySelector('[data-qk-card="sales"]')?.textContent.match(/R\$\s*([\d.]+,\d\d)/)?.[1].replaceAll('.','').replace(',','.'));
 if(!date||!Number.isFinite(sold)){run.hidden=true;return}
const ctx=box?._dash?.date===date?box._dash:null, key=[date,sold,revision,ctx?.read?.daily?.length,ctx?.names,ctx?.read?.clients,month?.querySelectorAll("h1,h2,h3,h4,h5,h6").length].join('|');
 const annualCard=find(/^Vendas mensais/i);
 if(annualCard&&!annualCard.querySelector('#qx-quarter')&&typeof qxReadMonth==='function'){
 const checked=qxReadMonth(document,date,sold);
 if(checked?.yearData){
 const ref=qxDate(date,0),q=qxNode(annualCard,'section',null,'qx-metrics');q.id='qx-quarter';
 annualCard.querySelector('.md-card-toolbar')?.after(q);
 const ledger=[{months:qxPeriods(date,date===pt(new Date())).periods.map((m,i)=>({amount:i===0?checked.amount:checked.yearData[ref.getMonth()-i]}))}];
 qxNode(q,'b','�ltimos quatro trimestres � meses fechados');
 qxGrid(q,['Trimestre','Meses fechados','Vendas','M�dia mensal'],quarterRows(ref,date!==pt(new Date()),ledger).map(r=>[r.name,r.label,fmtCash(r.total),fmtCash(r.mean)]));
 }
 }
 if(run._key===key&&!run.hidden)return;
 const data=ctx?.read||qxReadMonth(document,date,sold);
 run.hidden=!data?.daily?.length||data.daily.includes(null);if(run.hidden)return;
 run._key=key;run.replaceChildren();
 const head=qxNode(run,'div',null,'qx-mhead');
 qxNode(head,'b','Vendas acumuladas do m�s');qxNode(head,'strong',qxMoney(data.amount));
const live=date===pt(new Date());

const groups=monthGroups(date,data.daily,live);
 const days=data.daily.slice(0,live?-1:undefined);
 head.lastChild.textContent=fmtCash(sumAll(days));head.firstChild.textContent='Vendas acumuladas do m�s � dias fechados';

 if(live)qxNode(run,'small','Hoje em andamento � '+fmtCash(sold)+' � Acumulado parcial '+fmtCash(data.amount)+' � Fora dos totais fechados e das m�dias.');
 if(month){
 const tags=[...month.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(el=>!el.closest('.md-card-toolbar')&&!el.closest('.qm-bars'));
 const amounts=tags.filter(el=>/^\s*R\$/i.test(el.textContent));
 const nums=tags.filter(el=>/^\s*[\d.]+\s*$/.test(el.textContent));
 const adjust=(el,v)=>{if(!el)return;if(live){el.dataset.qpAvg=v;el.style.setProperty('font-size','0px','important');el.setAttribute('aria-label',v+' � dias fechados')}else if(el.hasAttribute('data-qp-avg')){el.style.removeProperty("font-size");delete el.dataset.qpAvg;el.removeAttribute('aria-label')}};

const people=data.dailyClients?.slice(0,days.length)||[];
adjust(amounts[1],fmtCash(avgAll(days)));adjust(amounts[2],sumAll(people)>0?fmtCash(sumAll(days)/sumAll(people)):'-');
for(const el of amounts.slice(3)){
 const label=el.previousElementSibling,zero=brNum(el.textContent)===0;
 if(label&&/^(Vendas a prazo|Recebimentos)\s*:?$/i.test(label.textContent.trim())){label.classList.toggle('dv-zero',zero);el.classList.toggle('dv-zero',zero)}
 else if(el.parentElement.querySelectorAll('h1,h2,h3,h4,h5,h6').length===1&&/recebimentos|vendas a prazo/i.test(el.parentElement.textContent))el.parentElement.classList.toggle('dv-zero',zero)
}
if(amounts[2])amounts[2].title='Ticket em dias fechados';
adjust(nums[1],people.length?Math.round(avgAll(people)).toLocaleString('pt-BR'):'-')
 }
 qxNode(run,'p','M�dia di�ria � '+fmtCash(avgAll(days))+'  �  '+days.length+' dias completos');
 const grid=qxNode(run,'div',null,'qx-weekdays'),peak=Math.max(1,...groups.map(g=>g.mean||0));
 for(const g of groups){
 const column=qxNode(grid,'div');column.style.background='color-mix(in srgb,var(--qook-bright) '+Math.round(50*(g.mean||0)/peak)+'%,var(--qook-canvas))';
 qxNode(column,'b',g.label);
 const line=qxNode(column,'div',null,'qx-wbar');qxNode(line,'i').style.width=100*(g.mean||0)/peak+'%';
qxNode(column,'strong',fmtCash(g.mean));qxNode(column,'small','Total '+fmtCash(g.total));if(g.mean===peak)column.style.boxShadow='inset 0 3px var(--qook-accent)'
 for(const {d,v,complete} of g.list){const e=qxNode(column,'div',null,complete?'qx-day':'qx-day qp-live');const holiday={'01/01':'Ano Novo','21/04':'Tiradentes','01/05':'Dia do Trabalho','07/09':'Independ�ncia','12/10':'Aparecida','02/11':'Finados','15/11':'Rep�blica','20/11':'Consci�ncia Negra','25/12':'Natal'}[pt(d).slice(0,5)];if(holiday){e.title=holiday;e.style.borderBottom='2px dotted #9e763f'}if(!complete)qxNode(e,'small','Em andamento');qxNode(e,'span',String(d.getDate()).padStart(2,'0')+(complete?'':'*'));qxNode(e,'span',v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}))}
 }
 if(live)qxNode(run,'small','* Dia em andamento, fora das m�dias. Valores em reais.');
}

function branchLook(trigger,box,pin){
 const selection=choicesQ(document);if(!trigger._bpApplied||committed)trigger._bpApplied=committed||selection.names;const current=box?._dash?.ledger?.map(l=>l.name)||committed||(trigger._bpApplied?.length?trigger._bpApplied:selection.names);
 const friendly=s=>s.toLocaleLowerCase('pt-BR').replace(/(^|[ -])([a-z�-�])/gi,(_,space,c)=>space+c.toUpperCase());
 const names=current.map(friendly),all=names.join(' + '),label=names.length>1?names.length+' filiais selecionadas':all||'Selecionar filiais';
 const desc=names.length>1?'Consolidado de '+names.length+' filiais � '+names.join(', '):'Filial � '+label;
 if(trigger.dataset.dvLabel!==label)trigger.dataset.dvLabel=label;
 if(trigger.title!==desc){trigger.title=desc;trigger.setAttribute('aria-label',desc+' � Alterar sele��o')}
 if(pin.firstChild.textContent!==label)pin.firstChild.textContent=label;
 pin.firstChild.title=desc;
 const column=trigger.closest('[data-qk-welcome] .uk-grid>div');if(column&&column.querySelector('button[data-qk-trigger]')&&!column.querySelector('a[href*="claud"]')){column.style.setProperty('width','min(245px,100%)','important');column.style.setProperty('min-width','min(245px,100%)','important')}
 trigger.style.setProperty('max-width','100%','important');trigger.style.setProperty('width','max-content','important');
 const list=document.querySelector('[data-qk-branch-list]');if(!list)return;
 const k=selection.names.length,n=selection.options.length;
 const title='Selecionar filiais   �   '+k+' de '+n;
 if(list.dataset.bpTitle!==title)list.dataset.bpTitle=title;
 if(selection.apply){const a=selection.apply;a.setAttribute('aria-label',k===1?'Aplicar 1 filial':'Aplicar '+k+' filiais');a.style.setProperty('background','var(--qook-theme)','important');a.style.setProperty('color','var(--qook-contrast,#fff)','important');a.style.setProperty('border-radius','10px','important')}
 list.style.setProperty('overflow-x','hidden','important');list.style.setProperty('padding-inline','10px','important');list.style.setProperty('box-sizing','border-box','important');
 const popup=list.closest('[data-qk-branch-box]');popup?.style.setProperty('overflow-x','hidden','important');
 for(const a of selection.options){const li=a.closest('li');if(li)li.classList.toggle('bp-active',selection.names.includes(cleanName(a)))}
}


const brNum=v=>Number(String(v).replace(/[^\d,.-]/g,'').replace(/\./g,'').replace(',','.'));

function linkPlan(el,section){
 el.tabIndex=0;el.setAttribute('role','button');el.title='Abrir proje��o, m�dias e meta';el.classList.add('dv-open');
 el.onclick=()=>section.querySelector('dialog')?.showModal();
 el.onkeydown=e=>{if(e.target===el&&['Enter',' '].includes(e.key)){e.preventDefault();el.click()}}
}
function dvExtract(doc,titles){
 const rank={},pay={};
 for(const h of titles){
 const t=h.textContent.trim(),card=h.closest('.md-card');if(!card)continue;
 if(/^formas de pagamento/i.test(t)){
 const list=[...card.querySelectorAll('.c3-chart-arc path')].map(p=>p.__data__).filter(d=>d?.data?.id&&Number.isFinite(d.value));
 if(list.length){for(const d of paymentGroups(list))pay[d.data.id]=d.value;pay.total=sumAll(list.map(d=>d.value))}
 }
 if(!/top\s*10/i.test(t))continue;
 const person=/atendente/i.test(t),key=(person?'seller':'prod')+(/dia/i.test(t)?'D':'M');
 rank[key]=[...card.querySelectorAll('tbody tr')].map(r=>{
 const c=[...r.cells].map(x=>x.textContent.trim()),n=c[0]?.replace(/\d+(,\d+)?%\s*das vendas.*$/i,'').trim();
 return {n,v:brNum(c.at(-1)),qty:person?null:brNum(c[1])}
 }).filter(r=>r.n&&r.v>0&&!/^(?:total|taxas? (?:de )?(servi[c�]o|entrega|operacion))/i.test(r.n))
 }
 return {rank,pay}
}
function dvRanks(root,dash,host){
 const cards=[...root.querySelectorAll('.md-card-toolbar-heading-text')].filter(h=>/top\s*10/i.test(h.textContent)).map(h=>h.closest('[data-qk-card]')).filter(Boolean);
 const rank=dash.read?.rank;if(!rank||!rank.prodM?.length||!rank.sellerM?.length||!rank.prodD?.length||!rank.sellerD?.length)return;
 const nav=qxNode(host,'div',null,'dv-tabs'),group=qxNode(host,'section',null,'dv-duo');
 const prior=dash.ledger.map(l=>l.months[1]),before=prior.length===1?prior[0]?.rank:null;
 const show=(type,b)=>{
 group.replaceChildren();for(const btn of nav.children)btn.classList.toggle('on',btn===b);
 const pool=type==='P'?before:rank;
 const sum=type==='P'?prior[0].amount:type==='D'?dash.read.sales:dash.read.amount;
 for(const k of ['prod','seller']){
 const product=k==='prod',panel=qxNode(group,'div'),items=pool[k+(type==='D'?'D':'M')]||[],auto=items.filter(r=>!product&&/^PDV$/i.test(r.n)),rows=items.filter(r=>!auto.includes(r)).sort((a,b)=>b.v-a.v).slice(0,10);
 qxNode(panel,'b',(product?'Produtos mais vendidos':'Atendentes')+' � '+rows.length);
 const table=qxGrid(panel,[product?'Produto':'Atendente',...(product?['Qtd.','Pre�o m�dio']:[]),'Venda','%'],rows.map(r=>[r.n.replace(/ - UND$/i,''),...(product?[r.qty.toLocaleString('pt-BR'),fmtCash(r.qty>0?r.v/r.qty:null)]:[]),fmtCash(r.v),sum>0?qxPercent(r.v,sum):'-']));
 for(const [i,tr] of [...table.tBodies[0].rows].entries())tr.cells[0].style.background='linear-gradient(to right,var(--qook-tint) '+(100*rows[i].v/rows[0].v)+'%,transparent 0) left bottom/100% 3px no-repeat';
 for(const [j,th] of [...table.tHead.rows[0].cells].entries()){th.tabIndex=0;th.title='Ordenar';th.style.cursor='pointer';th.onclick=()=>{const sign=th._desc?-1:1;th._desc=!th._desc;const body=table.tBodies[0];for(const tr of [...body.rows].sort((a,b)=>sign*(j?brNum(b.cells[j].textContent)-brNum(a.cells[j].textContent):a.cells[j].textContent.localeCompare(b.cells[j].textContent))))body.append(tr)};th.onkeydown=e=>{if(e.key==='Enter')th.click()}}
 if(auto.length)qxNode(panel,'small','PDV separado � '+fmtCash(sumAll(auto.map(r=>r.v))));
 }
 };
 for(const [type,label] of [['D','Dia'],['M','M�s'],['P','M�s anterior']]){
 if(type==='P'&&!(before?.prodM?.length&&before?.sellerM?.length))continue;
 const btn=control(nav,label,()=>{root._rank=type;show(type,btn)});if(type===(root._rank||'D'))show(type,btn)
 }
 if(!group.children.length)nav.firstChild.click();
if(prior.length>1&&prior.every(m=>m?.rank?.prodM?.length&&m?.rank?.sellerM?.length)){
const history=qxNode(host,'details');qxNode(history,'summary','M�s anterior � rankings por filial');for(const [i,m] of prior.entries()){
qxNode(history,'b',dash.ledger[i].name);
const pair=qxNode(history,'section',null,'dv-duo');
for(const k of ['prodM','sellerM'])qxGrid(qxNode(pair,'div'),[k==='prodM'?'Produto':'Atendente','Venda','%'],m.rank[k].filter(r=>!/^PDV$/i.test(r.n)).map(r=>[r.n,fmtCash(r.v),qxPercent(r.v,m.amount)]))
}
}
 qxNode(host,'small','Participa��o nas vendas do ERP � recorte dispon�vel ap�s retirar taxas e separar PDV.');cards.forEach(c=>c.classList.add('dv-replaced'))
}
function dvWeeks(root,dash,parent){
 const ref=qxDate(dash.date,0),nav=qxNode(parent,'div',null,'dv-tabs');qxNode(nav,'b','M�dia por dia da semana');
 const chart=qxNode(parent,'div'),weekly=[...root.querySelectorAll('.md-card-toolbar-heading-text')].find(h=>/^Venda m�dia semanal/i.test(h.textContent.trim()))?.closest('[data-qk-card]');
 const annual=Array(7).fill(null);
 for(const bar of weekly?.querySelectorAll('path.c3-bar,circle.c3-circle')||[]){const r=bar.__data__;if(r&&!/client|qtd|quant/i.test(r.id)&&r.index<7)annual[(r.index+6)%7]=r.value}
 const paint=(n,b)=>{
 chart.replaceChildren();for(const btn of nav.querySelectorAll('button'))btn.classList.toggle('on',btn===b);
 const ds=n?completeWindows(dash.date,dash.past,n*7)[0]:[];
 const vals=n?weekNames.map((_,k)=>avgAll(ds.filter(d=>wd(d)===k).map(d=>sumAll(dash.ledger.map(l=>cleanDay(l.map,l.name,d)))))):annual;
 const peak=Math.max(1,...vals.filter(Number.isFinite));if(vals.some(x=>x==null)){qxNode(chart,'small','Hist�rico incompleto para este per�odo.');return}
 vals.forEach((v,i)=>{const row=qxNode(chart,'div',null,'dv-bar');qxNode(row,'span',weekNames[i]);qxNode(row,'i').style.width=100*v/peak+'%';qxNode(row,'b',fmtCash(v))});
 qxNode(chart,'small',n?pt(ds[0])+' a '+pt(ds.at(-1))+' � semanas completas':'M�dia anual original do ERP � informativa');
 if(weekly)weekly.classList.add('dv-replaced')
 };
 for(const n of [4,12,0]){if(!n&&annual.includes(null))continue;const b=control(nav,n?n+' semanas':'Ano � ERP',()=>{root._wk=n;paint(n,b)});if(n===(root._wk??4))paint(n,b)}
 if(!chart.children.length)nav.querySelector('button').click()
}

function dvLayout(root,box){
 const ctx=box?._dash,month=root.querySelector('[data-qk-month]'),old=root.querySelector('#dv-extra');
 if(!ctx||!month||!ctx.read?.daily||ctx.read.daily.includes(null)){root.querySelector('.dv-cost')?.remove();old?.remove();root.querySelectorAll('.dv-replaced').forEach(e=>e.classList.remove('dv-replaced'));return}
 if(old?._ctx===ctx)return;
 old?.remove();root.querySelectorAll('.dv-replaced').forEach(e=>e.classList.remove('dv-replaced'));
 const host=qxNode(root,'section',null,'dv-card');host.id='dv-extra';host._ctx=ctx;month.after(host);
 dvRanks(root,ctx,host);
 const duo=qxNode(host,'section',null,'dv-duo'),d=qxNode(duo,'div'),w=qxNode(duo,'div'),data=ctx.read;
 const vals=data.daily,clients=data.dailyClients;
 const source=[...root.querySelectorAll('.md-card-toolbar-heading-text')].find(h=>/^Vendas di�rias/i.test(h.textContent.trim()))?.closest('[data-qk-card]');
 qxNode(d,'b','Vendas di�rias � ERP');qxNode(d,'small',' Vendas  /  '+(clients?'Clientes em verde  /  ':'')+'M�dia m�vel de 7 dias em tracejado');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 540 210');d.append(svg);
 const el=(tag,props)=>{const x=document.createElementNS(svg.namespaceURI,tag);for(const k in props)x.setAttribute(k,props[k]);svg.append(x);return x};
 const scale=175/Math.max(1,...vals),step=530/vals.length,tip=qxNode(d,'small','Passe o mouse para consultar o dia.'),line=[],cs=[];
 vals.forEach((v,i)=>{
 const dt=plus(qxDate(ctx.date,0),i+1-vals.length),x=5+(i+.5)*step,live=!ctx.past&&i===vals.length-1;
 const col=el('rect',{x:x-step*.36,y:185-v*scale,width:step*.72,height:v*scale,rx:3,fill:live?'var(--qook-muted)':wd(dt)>4?'var(--qook-chart)':'var(--qook-selected)'});
 if(i>=6&&!live)line.push(x+','+(185-avgAll(vals.slice(i-6,i+1))*scale));
 if(clients)cs.push(x+','+(185-175*clients[i]/Math.max(1,...clients)));
 if(vals.length<=18||i%2===0)el('text',{x,y:204,'text-anchor':'middle','font-size':12}).textContent=i+1;
 const pad=el('rect',{x:x-step/2,y:0,width:step,height:185,fill:'transparent',tabindex:0});
 const label=pt(dt)+(live?' � parcial':'')+' � '+fmtCash(v)+(clients?' � '+clients[i]+' clientes � ticket '+fmtCash(clients[i]?v/clients[i]:null):'');
 pad.setAttribute('aria-label',label);pad.onmouseenter=pad.onfocus=()=>tip.textContent=label
 });
 for(const pts of [line,cs])if(pts.length)el('polyline',{points:pts.join(' '),stroke:pts===line?'#b98c4c':'var(--qook-chart)','stroke-width':3,'stroke-dasharray':pts===line?'5 4':'none',fill:'none','pointer-events':'none'});
 if(clients)source?.classList.add('dv-replaced');
 dvWeeks(root,ctx,w);
 const door=root.querySelector('[data-qm-door]');if(door){const fold=qxNode(host,'details');qxNode(fold,'summary','Portaria � registros de clientes');fold.open=!!root._door;fold.ontoggle=()=>{if(fold.isConnected)root._door=fold.open};for(const e of door.querySelectorAll('h1,h2,h3,h4,h5,h6'))if(/pessoas/i.test(e.textContent))qxNode(fold,'p',(fold.children.length===1?'Dia � ':'M�s � ')+e.textContent);if(fold.children.length>1){control(fold,'Ver quadro original',()=>{door.classList.remove('dv-replaced');door.scrollIntoView({block:'center'})});door.classList.add('dv-replaced')}else fold.remove()}
 const cmc=root.querySelector('.qm-cmc');if(cmc){
 cmc.parentElement.querySelector('.dv-cost')?.remove();
 const cost=qxNode(cmc.parentElement,'details',null,'dv-cost');cmc.after(cost);
 const idx=closedIndex(qxDate(ctx.date,0),ctx.past),series=Array.from({length:6},(_,i)=>{const m=idx+i,s=sumAll(ctx.ledger.map(l=>l.months[m]?.amount)),c=sumAll(ctx.ledger.map(l=>l.months[m]?.cost));return {m:qxPeriods(ctx.date,!ctx.past).periods[m].label,v:s>0&&c!=null?100*c/s:null}});
 const avg=avgAll(series.slice(0,3).map(o=>o.v)),pct=v=>v==null?'-':v.toFixed(2).replace('.',',')+'%';
 const label=qxNode(cost,'summary'),input=qxNode(cost,'input'),key='qook.cmc.'+ctx.scope+ctx.names;
 input.type='number';input.min=0;input.max=100;input.step='0.01';input.placeholder='Meta CMC (%)';input.value=localStorage.getItem(key)||'';
 const update=()=>{label.textContent='CMC fechado � '+series[0].m+'  '+pct(series[0].v)+'   /   M�dia de 3 meses '+pct(avg)+(input.value&&series[0].v!=null?'   /   Meta '+pct(+input.value)+' � desvio '+(series[0].v-input.value).toFixed(2).replace('.',',')+' p.p.':'   /   Hist�rico e meta')};update();
 control(cost,'Salvar meta local',()=>{if(input.reportValidity()){localStorage.setItem(key,input.value);update()}});
 for(const o of series){const r=qxNode(cost,'div',null,'dv-bar');qxNode(r,'span',o.m);qxNode(r,'i').style.width=Math.min(100,o.v||0)+'%';qxNode(r,'b',pct(o.v))}
 }
}
onExit(()=>{
  for(const job of [...jobs.values()]) job.stop();
  stores.clear();
  qxMonths.clear();
  document.querySelectorAll('.qe-head,.qe-pin,#qm-forecast,#qx-month-run,#qx-orders').forEach(n=>n.remove());
});
});
});
});
})();

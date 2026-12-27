// ==UserScript==
// @name         Qook Dashboard [Experimental]
// @namespace    qook.cloudfy.experimental
// @version      0.1.45
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @noframes
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/experimental/qook-dashboard.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/experimental/qook-dashboard.user.js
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
install('qook-dashboard','experimental',mount=>{
mount('cloudfy-experimental',()=>{
const experimentalStyle="/* Copyright 2014 The DM Sans Project Authors (https://github.com/googlefonts/dm-fonts) DMSans-Italic[opsz,wght].ttf: Copyright 2014 The DM Sans Project Authors (https://github.com/googlefonts/dm-fonts)\n\nThis Font Software is licensed under the SIL Open Font License, Version 1.1.\nThis license is copied below, and is also available with a FAQ at:\nhttp://scripts.sil.org/OFL\n\n\n-----------------------------------------------------------\nSIL OPEN FONT LICENSE Version 1.1 - 26 February 2007\n-----------------------------------------------------------\n\nPREAMBLE\nThe goals of the Open Font License (OFL) are to stimulate worldwide\ndevelopment of collaborative font projects, to support the font creation\nefforts of academic and linguistic communities, and to provide a free and\nopen framework in which fonts may be shared and improved in partnership\nwith others.\n\nThe OFL allows the licensed fonts to be used, studied, modified and\nredistributed freely as long as they are not sold by themselves. The\nfonts, including any derivative works, can be bundled, embedded,\nredistributed and/or sold with any software provided that any reserved\nnames are not used by derivative works. The fonts and derivatives,\nhowever, cannot be released under any other type of license. The\nrequirement for fonts to remain under this license does not apply\nto any document created using the fonts or their derivatives.\n\nDEFINITIONS\n\"Font Software\" refers to the set of files released by the Copyright\nHolder(s) under this license and clearly marked as such. This may\ninclude source files, build scripts and documentation.\n\n\"Reserved Font Name\" refers to any names specified as such after the\ncopyright statement(s).\n\n\"Original Version\" refers to the collection of Font Software components as\ndistributed by the Copyright Holder(s).\n\n\"Modified Version\" refers to any derivative made by adding to, deleting,\nor substituting -- in part or in whole -- any of the components of the\nOriginal Version, by changing formats or by porting the Font Software to a\nnew environment.\n\n\"Author\" refers to any designer, engineer, programmer, technical\nwriter or other person who contributed to the Font Software.\n\nPERMISSION & CONDITIONS\nPermission is hereby granted, free of charge, to any person obtaining\na copy of the Font Software, to use, study, copy, merge, embed, modify,\nredistribute, and sell modified and unmodified copies of the Font\nSoftware, subject to the following conditions:\n\n1) Neither the Font Software nor any of its individual components,\nin Original or Modified Versions, may be sold by itself.\n\n2) Original or Modified Versions of the Font Software may be bundled,\nredistributed and/or sold with any software, provided that each copy\ncontains the above copyright notice and this license. These can be\nincluded either as stand-alone text files, human-readable headers or\nin the appropriate machine-readable metadata fields within text or\nbinary files as long as those fields can be easily viewed by the user.\n\n3) No Modified Version of the Font Software may use the Reserved Font\nName(s) unless explicit written permission is granted by the corresponding\nCopyright Holder. This restriction only applies to the primary font name as\npresented to the users.\n\n4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font\nSoftware shall not be used to promote, endorse or advertise any\nModified Version, except to acknowledge the contribution(s) of the\nCopyright Holder(s) and the Author(s) or with their explicit written\npermission.\n\n5) The Font Software, modified or unmodified, in part or in whole,\nmust be distributed entirely under this license, and must not be\ndistributed under any other license. The requirement for fonts to\nremain under this license does not apply to any document created\nusing the Font Software.\n\nTERMINATION\nThis license becomes null and void if any of the above conditions are\nnot met.\n\nDISCLAIMER\nTHE FONT SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND,\nEXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF\nMERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT\nOF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE\nCOPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,\nINCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL\nDAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING\nFROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM\nOTHER DEALINGS IN THE FONT SOFTWARE.\n */\n@font-face{font-family:\"DM Sans\";font-style:normal;font-weight:100 1000;font-display:swap;src:url(data:font/woff2;base64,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) format(\"woff2\")}\n\n#page_content_inner #banner-line,\n#page_content_inner .dx-hide,\n.qdx-active>.home-cards-topo,\n.qdx-active>.home-cards-topo~:not(.qdx),.qdx[hidden]{display:none!important}\n.qdx{--edge:#dfe6ec;--dim:#556678;--ink:var(--qook-ink);--accent:var(--qook-accent);font:500 14px/1.45 \"DM Sans\",sans-serif;color:var(--ink);font-variant-numeric:tabular-nums;container-type:inline-size;margin:18px 0 32px;clear:both}\n.qdx *{box-sizing:border-box;font-family:inherit}\n.qdx header,.qdx .dx-period{display:flex;align-items:center;gap:10px;flex-wrap:wrap}\n.qdx header{justify-content:space-between;margin-bottom:16px}\n.qdx header small{color:var(--accent);font-weight:750;letter-spacing:.08em;text-transform:uppercase}\n.qdx h2,.qdx h3{font:700 23px/1.3 \"DM Sans\",sans-serif;letter-spacing:-.025em;margin:4px 0;color:var(--ink)}\n.qdx h3{font-size:17px;margin:0 0 14px}\n.qdx button{cursor:pointer;background:white;border:1px solid var(--edge);border-radius:8px;color:var(--dim);padding:9px 14px;font:650 14px \"DM Sans\",sans-serif}\n.qdx nav{display:flex;gap:4px;overflow:auto;margin-bottom:18px;border-bottom:1px solid #cbd5df}\n.qdx nav button{white-space:nowrap;background:none;border:0;border-radius:0;border-bottom:3px solid transparent;padding:12px 16px}\n.qdx button:hover,.qdx button[aria-pressed=true]{background:var(--qook-tint);color:var(--accent)}\n.qdx nav button[aria-pressed=true]{border-color:var(--accent)}\n.qdx .dx-grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:16px}\n.qdx .dx-period{grid-column:1/-1}\n.qdx .dx-period b{margin-right:auto}\n.qdx section,.qdx article{grid-column:span var(--span,3);background:white;padding:20px;border:1px solid var(--edge);border-radius:14px;box-shadow:0 2px 4px #142d4705;min-width:0;overflow-wrap:anywhere}\n.qdx article{color:var(--dim);font-weight:650}\n.qdx strong{display:block;font-size:clamp(21px,2.12cqi,34px);line-height:1.3;letter-spacing:-.035em;margin:7px 0 10px;color:var(--ink)}\n.qdx article small{font-size:12px;font-weight:500}\n.qdx article.dx-main{background:var(--accent);border-color:transparent;color:white}\n.qdx .dx-main strong{color:white}\n.qdx p{font-size:14px;color:var(--dim);margin:8px 0}\n.qdx p b{color:var(--ink)}\n.qdx .dx-status{display:inline-block;background:var(--qook-tint);color:var(--accent);padding:5px 10px;font-weight:700;border-radius:7px;font-size:12px}\n.qdx .dx-list{max-height:244px;overflow:auto;padding-right:5px}\n.qdx .dx-list div{display:grid;grid-template-columns:1fr auto;gap:6px;margin:12px 0}\n.qdx .dx-list i{height:5px;border-radius:5px;background:var(--qook-chart);flex-basis:auto}\n.qdx .dx-list i{grid-column:1/-1}\n.qdx .dx-chart-window{overflow-x:auto}\n.qdx .dx-chart{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:9px;margin:16px 10px 28px;min-width:calc(84px + var(--slots) * 25px)}\n.qdx .dx-axis{position:relative;height:186px;min-width:9ch;text-align:right;color:var(--dim);font-size:11px}\n.qdx .dx-axis span{position:absolute;right:0;bottom:var(--level);transform:translateY(50%);white-space:nowrap}\n.qdx .dx-bars{position:relative;display:flex;height:186px;box-shadow:inset 0 1px var(--edge);background:repeating-linear-gradient(to top,var(--edge) 0 1px,transparent 1px 25%)}\n.qdx .dx-bars>div{flex:1;position:relative;display:flex;align-items:end;justify-content:center}\n.qdx .dx-bars i{position:absolute;bottom:0;left:50%;transform:translateX(-50%);width:72%;max-width:48px;border-radius:4px 4px 0 0}\n.qdx .dx-bars .dx-realized{background:var(--qook-bright)}\n.qdx .dx-bars .dx-forecast-bar{box-shadow:inset 0 0 0 1px var(--accent);background:var(--qook-tint)}\n.qdx .dx-bars .peak,.qdx .dx-bars>div:hover .dx-realized{background:var(--accent)}\n.qdx .dx-bars .dx-realized.negative{background:#b93b41}\n.qdx .dx-bars>div>small{position:absolute;top:104%;font-size:11px;color:var(--dim);white-space:nowrap}\n.qdx table{width:100%;border-collapse:collapse;font-size:14px}\n.qdx td,.qdx th{text-align:right;padding:10px 4px;border-bottom:1px solid var(--edge)}\n.qdx td:first-child,.qdx th:first-child{text-align:left}\n.qdx th{font-size:12px;color:var(--dim)}\n@container (max-width:950px){.qdx article{grid-column:span 6}.qdx section{grid-column:1/-1}}\n@container (max-width:540px){.qdx article{grid-column:1/-1}.qdx .dx-grid{gap:10px}.qdx section,.qdx article{padding:14px}.qdx table{font-size:12px}}\n.qdx .dx-controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}\n.qdx [data-slot]:empty{display:none}\n.qdx [data-slot]>div{width:auto!important;padding:0!important;margin:0!important;float:none!important}\n.qdx .dx-branches{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 12px}\n.dx-native-picker,.qdx .dx-branches:empty,.qdx .dx-native-ai,.qdx [data-slot=\"branches\"]>[hidden]{display:none!important}\n.qdx .dx-branches button,.qdx .dx-ai{white-space:nowrap}\n.qdx .dx-branches .dx-all-branches{position:relative;margin-inline-start:8px}\n.qdx .dx-all-branches::before{content:'';position:absolute;left:-8px;top:8px;bottom:8px;border-left:1px solid var(--edge)}\n.qdx .dx-branches button[aria-pressed=true],.qdx .dx-ai,.qdx .dx-ai:hover{background:var(--accent);color:white;border-color:transparent}\n.qdx .dx-ai{min-height:40px}\n.qdx .dx-ai:hover{filter:brightness(.9)}\n.qdx .dx-ai::before{content:'✦';margin-right:7px}\n.qdx [data-slot=\"date\"] .md-card{box-shadow:none;background:white;border:1px solid var(--edge);border-radius:8px;margin:0}\n.qdx [data-slot=\"date\"] .md-card-content{padding:6px 12px}\n.qdx [data-slot=\"date\"] input{min-width:100px;color:var(--ink);font:650 14px \"DM Sans\",sans-serif}\n.qdx [data-slot=\"date\"] label{color:var(--dim);font-family:inherit}\n.qdx [data-slot=\"date\"] :is(i,.material-icons){color:var(--accent)}\n.qdx :is(.dx-controls,.dx-branches) button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}\n.qdx .dx-bar-list>:is(button,div){width:100%;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 8px;text-align:left;border:0;padding:8px 5px;color:var(--ink)}\n.qdx .dx-bar-list i{grid-column:1/-1;height:4px;background:var(--qook-chart);border-radius:4px}\n.qdx .dx-bar-total{display:flex;justify-content:flex-end;align-items:baseline;gap:8px;flex-wrap:wrap}\n.qdx .dx-bar-list small{color:var(--dim)}\n.qdx .dx-bar-label small{white-space:nowrap;margin-inline-start:4px}\n.qdx .dx-bar-total b{white-space:nowrap}\n.qdx .dx-bar-total small{min-width:5ch;text-align:right;color:var(--dim)}\n.qdx .dx-detail>button{margin-bottom:14px}\n.qdx .dx-detail summary,.qdx .dx-detail details>div{display:flex;justify-content:space-between;gap:12px;padding:12px;border-bottom:1px solid var(--edge)}\n.qdx .dx-detail summary{cursor:pointer;background:var(--qook-tint);border-radius:6px}\n.qdx .dx-detail summary span:before{content:'›';display:inline-block;margin-right:8px}\n.qdx .dx-detail details[open] summary span:before{transform:rotate(90deg)}\n.qdx .dx-detail details>div{padding-left:32px}\n\n.qdx .dx-grid{--metric-inline:20px;--metric-block:14px}\n.qdx .dx-grid>article{padding:var(--metric-block) var(--metric-inline)}\n.qdx .dx-metric-head{display:flex;align-items:center;min-height:27px;line-height:1.35}\n@container (max-width:540px){.qdx .dx-grid{--metric-inline:14px}}\n.qdx .dx-grid>article strong{display:flex;align-items:center;min-height:32px;margin:5px 0 6px;font-size:clamp(19px,1.65cqi,28px)}\n.qdx[aria-busy=true]{position:relative}\n.qdx[aria-busy=true] :is(.dx-grid,.dx-detail){opacity:.5;pointer-events:none}\n.qdx[aria-busy=true] .dx-branches{opacity:.65}\n.qdx .dx-loading{position:absolute;top:32%;left:50%;transform:translate(-50%,-12px);background:white;border:1px solid var(--edge);border-radius:8px;padding:8px 14px;color:var(--accent);font-weight:700;white-space:nowrap;z-index:1}\n\n.qdx .dx-rank-controls,.qdx .dx-rank-controls>div{display:flex;align-items:center;gap:5px;flex-wrap:wrap}\n.qdx .dx-rank-controls{justify-content:space-between;margin-bottom:8px}\n.qdx .dx-rank-controls button{padding:5px 8px;font-size:12px}\n.qdx .dx-rank-track{display:flex;overflow-x:hidden;scroll-snap-type:x mandatory}\n.qdx .dx-rank-slide{flex:0 0 100%;min-width:0;height:196px;overflow-y:auto;overflow-x:hidden;scroll-snap-align:start;scrollbar-gutter:stable;scrollbar-color:var(--accent) var(--edge);scrollbar-width:thin}\n\n.qdx .dx-rank-controls button:disabled{background:#f1f3f5;color:#737b84;cursor:default}\n\n.qdx .dx-client-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}\n.qdx .dx-grid>article.dx-cmc{padding:0}\n.qdx .dx-cmc button{width:100%;height:100%;display:flex;flex-direction:column;align-items:flex-start;text-align:left;padding:var(--metric-block) var(--metric-inline);background:transparent;border:0;border-radius:inherit}\n.qdx .dx-cmc button:hover{background:var(--qook-tint)}\n\n.qdx .dx-channel-bar{display:flex;justify-content:flex-end;height:5px;margin:4px 0 0;background:var(--accent);border-radius:8px;overflow:hidden}\n.qdx .dx-channel-bar i{display:block;background:#70a9db}\n\n.dx-experimental-view .dx-native-loading{display:none!important}\n\n.qdx .dx-channels strong.dx-channel-swap{display:grid;align-items:center;justify-items:start;min-width:0}\n.qdx .dx-channels .dx-channel-icon{display:block;width:1em;height:1em;flex:0 0 1em;color:var(--accent)}\n\n.qdx .dx-channels .dx-channel-icon :is([stroke],g[stroke]>*){stroke:var(--accent)!important}\n.qdx .dx-channels .dx-channel-icon [fill=\"currentColor\"]{fill:var(--accent)!important}\n.qdx .dx-channels .dx-channel-icon :is([fill=\"none\"],g[fill=\"none\"]>*){fill:none!important}\n.qdx .dx-channel-label{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}\n\n.qdx .dx-projection-progress{display:flex;align-items:center;gap:8px;margin-top:6px}\n.qdx .dx-projection-progress progress{flex:1;min-width:0}\n.qdx .dx-projection-progress[hidden]{display:none}\n.qdx .dx-projection-progress progress{width:100%;height:5px;border:0;appearance:none;border-radius:6px;background:var(--edge);accent-color:var(--accent)}\n.qdx .dx-projection-progress progress::-webkit-progress-bar{background:var(--edge);border-radius:6px}\n.qdx .dx-projection-progress progress::-webkit-progress-value{background:var(--accent);border-radius:6px}\n.qdx .dx-projection-progress progress::-moz-progress-bar{background:var(--accent);border-radius:6px}\n.qdx .dx-main .dx-projection-progress progress,.qdx .dx-main .dx-projection-progress progress::-webkit-progress-bar{background:#ffffff48}\n.qdx .dx-main .dx-projection-progress progress::-webkit-progress-value{background:white}\n.qdx .dx-main .dx-projection-progress progress::-moz-progress-bar{background:white}\n\n.qdx .dx-chart-meta,.qdx .dx-chart-legend{display:flex;align-items:center;gap:6px 12px;flex-wrap:wrap}\n.qdx .dx-chart-meta{justify-content:space-between}\n.qdx .dx-chart-legend{font-size:12px;color:var(--dim)}\n.qdx .dx-chart-legend span::before{content:'';display:inline-block;width:10px;height:8px;margin-inline-end:5px;border-radius:2px;background:var(--qook-bright)}\n.qdx .dx-chart-legend .dx-key-forecast::before{background:var(--qook-tint);box-shadow:inset 0 0 0 1px var(--accent)}\n.qdx .dx-chart-legend .dx-key-annual::before{height:0;border-top:2px dashed var(--dim);vertical-align:middle}\n.qdx .dx-bars .dx-annual-line{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:1}\n.qdx .dx-annual-line path{fill:none!important;stroke:var(--dim)!important;stroke-width:1.5;stroke-dasharray:4 3}\n\n.qdx .dx-chart-legend{margin-inline-start:auto}\n.qdx .dx-bars small.dx-chart-current{font-weight:800;color:var(--ink)}\n.qdx .dx-chart-tooltip{pointer-events:none;position:fixed;inset:auto;margin:0;width:max-content;min-width:205px;max-width:calc(100vw - 16px);padding:12px 14px;background:white;color:var(--ink);border:1px solid var(--edge);border-radius:10px;box-shadow:0 6px 18px #1c38502b;font-size:12px}\n.qdx .dx-chart-tooltip>b{display:block;font-size:17px;margin-bottom:7px}\n.qdx .dx-chart-tooltip dl{margin:0;display:grid;grid-template-columns:1fr auto;gap:5px 8px}\n.qdx .dx-chart-tooltip dt{font-weight:500;color:var(--dim);white-space:nowrap}\n.qdx .dx-chart-tooltip dd{margin:0;text-align:right;font-weight:750;white-space:nowrap}\n.qdx .dx-channel-swap{display:inline-grid;align-items:center;overflow:hidden;line-height:1.2;white-space:nowrap;font-variant-numeric:tabular-nums}\n.qdx .dx-channel-swap>:is(.dx-channel-percent,.dx-channel-amount){display:flex;align-items:center;justify-content:flex-start;gap:7px;grid-area:1/1;transition:transform .42s cubic-bezier(.22,1,.36,1),opacity .36s ease,filter .36s ease}\n.qdx .dx-channel-percent{transform:translateY(0);opacity:1;filter:blur(0)}\n.qdx .dx-channel-amount{transform:translateY(85%);opacity:0;filter:blur(3px);font-size:.83em}\n.qdx :is(.dx-channels,.dx-swap-trigger):is(:hover,:focus-within) .dx-channel-percent{transform:translateY(-85%);opacity:0;filter:blur(3px)}\n.qdx :is(.dx-channels,.dx-swap-trigger):is(:hover,:focus-within) .dx-channel-amount{transform:translateY(0);opacity:1;filter:blur(0)}\n@media (prefers-reduced-motion:reduce){.qdx .dx-channel-swap>:is(.dx-channel-percent,.dx-channel-amount){transition:none}}\n\n.qdx .dx-chart-month{font-size:.84em;color:var(--dim);font-weight:650}\n.qdx .dx-chart-tooltip>b small{font-size:.72em;font-weight:650;color:var(--dim)}\n.qdx .dx-cmc button>progress{width:100%;height:5px;margin-top:7px;border:0;appearance:none;border-radius:8px;background:var(--edge);accent-color:var(--accent)}\n.qdx .dx-cmc progress::-webkit-progress-bar{background:var(--edge);border-radius:8px}\n.qdx .dx-cmc progress::-webkit-progress-value{background:var(--accent);border-radius:8px}\n.qdx .dx-cmc progress::-moz-progress-bar{background:var(--accent);border-radius:8px}\n\n.qdx .dx-metric-pair{display:grid;width:100%;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:12px;text-align:left}\n.qdx .dx-metric-pair>.dx-metric-head{align-items:center;gap:4px 6px;flex-wrap:wrap}\n.qdx .dx-grid>article .dx-metric-pair>strong{font-size:clamp(19px,1.6cqi,28px)}\n.qdx .dx-grid>article[data-projection-progress] .dx-metric-pair>strong:last-child{font-weight:550;opacity:.8}\n.qdx .dx-clients-period{display:inline-flex;gap:4px;margin-inline-start:auto}\n.qdx .dx-clients-period button{padding:3px 6px;font-size:11px}\n.qdx .dx-channel-swap{min-width:0}\n\n.qdx .dx-chart-month{display:inline-grid;overflow:hidden;vertical-align:bottom;line-height:1.35}\n.qdx .dx-chart-month>span{grid-area:1/1}\n.qdx .dx-period-changing>span:first-child{animation:dx-period-out .38s cubic-bezier(.22,1,.36,1) both}\n.qdx .dx-period-changing>span:last-child{animation:dx-period-in .38s cubic-bezier(.22,1,.36,1) both}\n@keyframes dx-period-out{to{transform:translateY(-85%);opacity:0;filter:blur(2px)}}\n@keyframes dx-period-in{from{transform:translateY(85%);opacity:0;filter:blur(2px)}}\n.qdx .dx-tab-content.next,.qdx .dx-tab-content.prev{animation:dx-tab-slide .34s cubic-bezier(.22,1,.36,1) both}\n.qdx .dx-tab-content.next{--dx-tab-offset:24px}\n.qdx .dx-tab-content.prev{--dx-tab-offset:-24px}\n@keyframes dx-tab-slide{from{transform:translateX(var(--dx-tab-offset));opacity:0}to{transform:none;opacity:1}}\n@media (prefers-reduced-motion:reduce){.qdx .dx-period-changing>span,.qdx .dx-tab-content.next,.qdx .dx-tab-content.prev{animation:none}.qdx .dx-period-changing>span:first-child{display:none}}\n\n.qdx .dx-compare h3{margin:0 0 12px}\n.qdx .dx-compare-status{margin:10px 0;color:var(--dim)}\n.qdx .dx-compare-legend,.qdx .dx-compare-key{display:flex;gap:10px;flex-wrap:wrap;color:var(--dim);font-size:12px;margin:0 0 10px}\n.qdx .dx-compare-legend span:before,.qdx .dx-compare-share li span:before{content:'';display:inline-block;background:var(--branch,var(--accent));width:8px;height:8px;border-radius:50%;margin-right:5px}\n.qdx .dx-compare-key span:last-child:before{background:var(--qook-bright)}\n.qdx .dx-compare-share{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap}\n.qdx .dx-compare-donut{display:grid;place-items:center;width:95px;aspect-ratio:1;border-radius:50%}\n.qdx .dx-compare-donut b{display:grid;place-items:center;width:69%;aspect-ratio:1;border-radius:50%;background:white;font-size:13px}\n.qdx .dx-compare-share ol{list-style:none;margin:0;padding:0;font-size:12px}\n.qdx .dx-compare-share li{display:flex;justify-content:space-between;gap:8px;margin:4px 0}\n.qdx .dx-compare-change{display:grid;grid-template-columns:minmax(64px,1fr) minmax(0,1fr) auto;align-items:center;gap:8px;margin:10px 0;font-size:12px}\n.qdx .dx-compare-change i{display:block;width:var(--size);height:6px;background:var(--bar);border-radius:5px}\n.qdx .dx-compare-scroll{overflow-x:auto}\n\n.qdx .dx-branches .dx-compare-apply{background:var(--accent);border-color:transparent;color:white}\n.qdx .dx-branches .dx-compare-apply:disabled{opacity:.45;cursor:default}\n\n.qdx .dx-dashboard-audit-link{border:0;background:transparent;padding:0;color:var(--accent);font-size:11px;font-weight:750;letter-spacing:.07em}\n.qdx .dx-dashboard-audit-link:hover{text-decoration:underline;background:transparent}\n.dx-dashboard-audit{width:min(860px,calc(100vw - 32px));max-height:85vh;padding:20px;border:1px solid #dce3e9;border-radius:12px;color:#223043;background:white}\n.dx-dashboard-audit::backdrop{background:#17253866}\n.dx-dashboard-audit header{display:flex;align-items:center;justify-content:space-between;gap:12px}\n.dx-dashboard-audit h2,.dx-dashboard-audit h3{margin:0}\n.dx-dashboard-audit button{border:1px solid #dce3e9;border-radius:7px;background:white;padding:6px 12px}\n.dx-audit-table{overflow:auto}\n.dx-dashboard-audit table{border-collapse:collapse;width:100%}\n.dx-dashboard-audit th,.dx-dashboard-audit td{padding:8px;text-align:left;border-bottom:1px solid #dce3e9;white-space:nowrap}\n.dx-dashboard-audit small{display:block;color:#526377}\n.dx-dashboard-audit ul{max-height:170px;overflow:auto;padding-inline-start:20px}\n\n.qdx .dx-compare-grid>.kpi{grid-column:span 4}\n@media(max-width:860px){.qdx .dx-compare-grid>.kpi{grid-column:1/-1}}\n\n\n.qdx .dx-compare-metrics{margin-bottom:12px}\n.qdx .dx-compare-metrics>article{--span:3}\n.qdx .dx-compare-group{display:flex;align-items:flex-end;gap:2px;width:88%;height:100%}\n.qdx .dx-compare-group>i{flex:1;min-width:0;border-radius:4px 4px 0 0}\n.qdx .dx-comparison-hour .dx-annual-line path{stroke-dasharray:none}\n.qdx .dx-compare [data-compare-hours]>small{font-size:11px;color:var(--dim)}\n.qdx .dx-compare .dx-chart-tooltip dt{white-space:normal}\n\n.qdx .dx-compare-metrics>article{--span:4;container-type:inline-size}\n.qdx .dx-compare-metrics .dx-metric-pair{grid-template-columns:minmax(0,1.7fr) minmax(0,1fr)}\n.qdx .dx-grid.dx-compare-metrics>article .dx-metric-pair>strong{white-space:nowrap;font-size:clamp(11px,5.5cqi,28px)}\n.qdx .dx-compare-overview{margin-bottom:16px}\n.qdx .dx-compare-overview-scroll{height:168px;overflow-y:auto;scrollbar-gutter:stable}\n.qdx .dx-compare-overview-scroll .dx-compare-share{align-items:flex-start}\n.qdx .dx-compare-donut{flex-shrink:0}\n.qdx [data-compare-ranking]>.dx-clients-period{display:flex;justify-content:flex-end;margin-bottom:8px}\n.qdx button[data-compare-sort]{padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer}\n.qdx [data-compare-ranking] tfoot{font-weight:750}\n.qdx .dx-bars .dx-compare-group>i{position:static;transform:none;width:auto;max-width:none}\n@container (max-width:820px){.qdx .dx-compare-metrics>article{--span:12}}\n\n.qdx .dx-compare-overview>section{min-width:0}\n.qdx .dx-compare-overview-scroll{height:258px}\n.qdx .dx-compare-overview-scroll .dx-compare-share{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;justify-content:center;min-height:100%;gap:14px}\n.qdx .dx-compare-share li>span{min-width:0;overflow-wrap:anywhere}\n.qdx .dx-compare-share li>b{white-space:nowrap}\n.qdx .dx-comparison-branches{min-width:calc(80px + var(--slots)*118px);margin:16px 0 69px}\n.qdx .dx-compare-tower-caption{display:grid;justify-items:center;gap:3px;position:absolute;top:100%;padding:5px 3px 0;width:100%;min-width:0;font-size:11px;text-align:center}\n.qdx .dx-compare-tower-caption>b{width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.qdx .dx-compare-tower-caption>strong{margin:0;line-height:1.2;font-size:12px;white-space:nowrap}\n.qdx .dx-compare-tower-caption .dx-channel-swap{justify-items:center;color:var(--dim)}\n.qdx .dx-compare-changes{display:grid;gap:12px;list-style:none;margin:0;padding:0}\n.qdx .dx-compare-change{grid-template-columns:minmax(0,1fr) max-content;gap:6px 12px;margin:0}\n.qdx .dx-compare-change>b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.qdx .dx-compare-change>.dx-channel-swap{justify-items:end;font-weight:650}\n.qdx .dx-compare-change-track{grid-column:1/-1;border-radius:5px;background:var(--edge);height:6px}\n@container(max-width:540px){.qdx .dx-compare-overview-scroll .dx-compare-share{grid-template-columns:1fr;justify-items:center;align-content:center}}\n.qdx .dx-day-switch{display:flex;gap:4px;margin-bottom:12px}\n.qdx .dx-day-switch button{padding:5px 10px;font-size:12px}\n.qdx .dx-channel-value{min-width:0;display:grid;justify-items:start}\n.qdx .dx-channel-value:last-child{justify-items:end;text-align:right}\n.qdx .dx-channel-name{display:inline-flex;align-items:center;gap:6px;color:var(--dim);font-size:12px}\n.qdx .dx-channel-name .dx-channel-icon{width:19px;height:19px}\n.qdx .dx-channel-value:last-child .dx-channel-swap{justify-items:end}\n.qdx .dx-channel-value .dx-channel-swap{max-width:100%}\n.qdx .dx-channel-value .dx-channel-amount{white-space:normal;overflow-wrap:anywhere}";
// Histórico por movimento, sem persistir o XLSX nem dados de clientes.
const experimentalForecast=(()=>{
  const dateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Belem',year:'numeric',month:'2-digit',day:'2-digit'});
  const clockFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Belem',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  const dateKey=(value)=>String(value??'').trim()
    .replace(/^(\d{2})\/(\d{2})\/(\d{4})$/,'$3-$2-$1')
    .replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3')
    .replace(/^(\d{4}-\d{2}-\d{2})T.*$/,'$1');
  const shift=(date,days)=>new Date(Date.parse(date+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
  const hourIndex=hour=>(hour+19)%24;
  function projectionClock(hour,minute,second){
    const beforeStart=hour<5;
    const cut=beforeStart?0:hourIndex(hour);
    return {cut,beforeStart,fraction:beforeStart?0:(minute*60+second)/3600,
      elapsed:beforeStart?0:cut*60+minute,
      label:[hour,minute].map(value=>String(value).padStart(2,'0')).join(':')};
  }
  const sum=(values,start=0,end=24)=>values.slice(start,end).reduce((a,b)=>a+b,0);
  const name=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
  const numeric=value=>value==null||String(value).trim()===''?NaN:Number(value);
  const median=values=>{
    const sorted=[...values].sort((a,b)=>a-b), center=Math.floor(sorted.length/2);
    return sorted.length%2?sorted[center]:(sorted[center-1]+sorted[center])/2;
  };

  function baseline(days,covered,date,asOf){
    const samples=[];
    let eligible=0;
    for(let week=1;week<=8;week++){
      const candidate=shift(date,-week*7);
      if(candidate>=asOf||!covered.has(candidate))continue;
      eligible++;
      if(days[candidate]&&samples.length<6)samples.push(days[candidate]);
    }
    if(samples.length>=3)return Array.from({length:24},(_,hour)=>median(samples.map(sample=>sample[hour])));
    // Um dia da semana sem movimento só é esperado como fechado com cobertura recorrente.
    if(!samples.length&&eligible>=4&&Object.keys(days).length>=3)return Array(24).fill(0);
    return null;
  }

  function hourForecast(actual,base,cut,fraction=0){
    const remaining=Array(24).fill(0);
    for(const [start,end] of [[0,11],[11,24]]){
      if(cut>=end)continue;
      const done=Math.max(start,cut);
      const expected=sum(base,start,end);
      if(expected<=0)continue;
      const partial=cut>=start&&fraction>0;
      const expectedDone=sum(base,start,done)+(partial?base[cut]*fraction:0);
      const observed=sum(actual,start,done)+(partial?actual[cut]:0);
      const pace=expectedDone>0?observed/expectedDone:1;
      const weight=Math.max(0,Math.min(1,expectedDone/expected));
      const factor=Math.max(0,1+weight*(pace-1));
      for(let i=done;i<end;i++){
        const estimate=base[i]*factor;
        remaining[i]=partial&&i===cut?estimate*(1-fraction):Math.max(0,estimate-actual[i]);
      }
    }
    let cumulative=0,rounded=0;
    return remaining.map(value=>{
      cumulative+=value;
      const next=Math.round(cumulative), difference=next-rounded;
      rounded=next;
      return difference;
    });
  }
  function forecastDay(actual,base,cut,sales,fraction=0,remaining=hourForecast(actual,base,cut,fraction)){
    return sales+sum(remaining);
  }

  function futureDates(days,covered,today){
    const nextMonth=shift(today.slice(0,7)+'-01',32).slice(0,7)+'-01';
    const amounts=[];
    for(let date=shift(today,1);date<nextMonth;date=shift(date,1)){
      const expected=baseline(days,covered,date,today);
      amounts.push(expected?Math.round(sum(expected)):null);
    }
    return amounts;
  }
  function forecastMonth(days,covered,today,live,day,amounts=futureDates(days,covered,today)){
    if(day==null||amounts.some(value=>value===null))return null;
    return live.month-live.sales+day+amounts.reduce((amount,value)=>amount+value,0);
  }

  function decode(response){
    if(Number(response?.Status)!==0)throw Error('Consulta recusada');
    const packed=typeof response.ResultSet==='string'?JSON.parse(response.ResultSet):response.ResultSet;
    const rows=packed?.ResultSet??packed;
    if(!Array.isArray(rows))throw Error('Resposta inválida');
    return rows.map(row=>Object.fromEntries(Object.entries(row).map(([key,value])=>[key.toLowerCase(),value])));
  }

  function liveSeries(rows,code,date){
    const selected=rows.filter(row=>Number(row.tp_reg)===12&&Number(row.nr_qtvend)===1);
    if(selected.length!==1||String(selected[0].it_camera)!==code)throw Error('Filial diferente');
    if(rows.some(row=>row.cd_erro!=null&&Number(row.cd_erro)!==0))throw Error('Consulta de vendas inválida');
    const summaries=rows.filter(row=>Number(row.tp_reg)===8);
    const sales=Math.round(numeric(summaries[0]?.vl_vndhj)*100);
    const month=Math.round(numeric(summaries[0]?.vl_vndmes)*100);
    if(summaries.length!==1||!Number.isFinite(sales)||!Number.isFinite(month))throw Error('Resumo indisponível');
    const actual=Array(24).fill(0), annual=Array(24).fill(null), seen=new Set();
    for(const row of rows.filter(row=>Number(row.tp_reg)===9)){
      const hour=numeric(row.dt_movto), value=numeric(row.vl_vndhj);
      if(!Number.isInteger(hour)||hour<0||hour>=24||!Number.isFinite(value)||seen.has(hour))throw Error('Série horária inválida');
      seen.add(hour);
      const index=hourIndex(hour),mean=numeric(row.vl_vndmes);
      actual[index]=Math.round(value*100);
      annual[index]=Number.isFinite(mean)?Math.round(mean*100):null;
    }
    if(Math.abs(sum(actual)-sales)>=5)throw Error('Série horária incompleta');
    const delta=sales-sum(actual);
    if(delta){
      const last=actual.findLastIndex(value=>value!==0);
      actual[last<0?0:last]+=delta;
    }
    let daily=null;
    if(date){
      const count=Number(date.slice(-2)), values=Array(count).fill(null);
      let complete=true;
      for(const row of rows.filter(row=>Number(row.tp_reg)===7)){
        const day=numeric(row.dt_movto), value=numeric(row.vl_totvend);
        if(!Number.isInteger(day)||day<1||day>count||!Number.isFinite(value)||values[day-1]!==null){
          complete=false;
          break;
        }
        values[day-1]=Math.round(value*100);
      }
      if(complete&&Math.abs(sum(values)-month)<5&&Math.abs((values.at(-1)??0)-sales)<5){
        values[count-1]=sales;
        const rounding=month-sum(values);
        if(rounding&&count>1){
          const prior=values.slice(0,-1).findLastIndex(value=>value!==null);
          values[prior<0?0:prior]=(values[prior<0?0:prior]??0)+rounding;
        }
        if(sum(values)===month)daily=values;
      }
    }
    return {actual,annual,daily,sales,month};
  }

  // Lê o diretório ZIP e os XMLs necessários, sem executar fórmulas.
  async function readSalesSheet(buffer){
    const bytes=new Uint8Array(buffer), view=new DataView(buffer);
    const u16=offset=>view.getUint16(offset,true), u32=offset=>view.getUint32(offset,true);
    let end=bytes.length-22;
    const limit=Math.max(0,bytes.length-65557);
    while(end>=limit&&u32(end)!==0x06054b50)end--;
    if(end<limit)throw Error('XLSX inválido');
    const decoder=new TextDecoder(), entries=new Map();
    for(let count=0,pos=u32(end+16);count<u16(end+10);count++){
      if(u32(pos)!==0x02014b50)throw Error('Diretório XLSX inválido');
      entries.set(decoder.decode(bytes.subarray(pos+46,pos+46+u16(pos+28))),pos);
      pos+=46+u16(pos+28)+u16(pos+30)+u16(pos+32);
    }
    async function xml(path){
      const pos=entries.get(path);
      if(pos==null)return null;
      const local=u32(pos+42), offset=local+30+u16(local+26)+u16(local+28);
      const size=u32(pos+24), method=u16(pos+10);
      if(size>64000000||![0,8].includes(method))throw Error('XLSX incompatível');
      let content=bytes.subarray(offset,offset+u32(pos+20));
      if(method===8){
        const reader=new Blob([content]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        content=new Uint8Array(size);
        let written=0;
        try{
          for(;;){
            const {done,value}=await reader.read();
            if(done)break;
            content.set(value,written);
            written+=value.length;
          }
        }finally{await reader.cancel();}
        if(written!==size)throw Error('XLSX incompleto');
      }
      const document=new DOMParser().parseFromString(decoder.decode(content),'application/xml');
      if(document.querySelector('parsererror'))throw Error('XML inválido');
      return document;
    }
    const [book,relationships,strings]=await Promise.all([
      xml('xl/workbook.xml'),xml('xl/_rels/workbook.xml.rels'),xml('xl/sharedStrings.xml')
    ]);
    const id=book?.querySelector('sheet')?.getAttribute('r:id');
    const path=[...relationships?.querySelectorAll('Relationship')||[]]
      .find(entry=>entry.getAttribute('Id')===id)?.getAttribute('Target');
    if(!path)throw Error('Aba de vendas indisponível');
    const sheet=await xml(path.startsWith('/')?path.slice(1):'xl/'+path);
    if(!sheet)throw Error('Aba de vendas indisponível');
    const text=node=>[...node.querySelectorAll('t')].map(part=>part.textContent).join('');
    const shared=[...strings?.querySelectorAll('si')||[]].map(text);
    const base1904=/^(1|true)$/.test(book.querySelector('workbookPr')?.getAttribute('date1904')||'');
    return {sheet,text,shared,base1904};
  }

  async function readHistory(buffer,branches,startDate,endDate,includeCoupons){
    const {sheet,text,shared,base1904}=await readSalesSheet(buffer);
    const fields=['filial','caixa','data','cupom','hora','total cupom'];
    const lookup=new Map(branches.map(branch=>[name(branch.label),branch.code]));
    const history=Object.fromEntries(branches.map(branch=>[branch.code,{}])), seen=new Set();
    const coupons=Object.fromEntries(branches.map(b=>[b.code,{count:0,sales:0}]));
    let columns;
    for(const row of sheet.querySelectorAll('sheetData row')){
      const cells=new Map();
      for(const cell of row.querySelectorAll('c')){
        const column=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
        if(!column||columns&&!Object.values(columns).includes(column))continue;
        const type=cell.getAttribute('t'), value=cell.querySelector('v')?.textContent??'';
        cells.set(column,String(type==='s'?shared[Number(value)]??'':type==='inlineStr'?text(cell):value).trim());
      }
      if(!columns){
        const titles=new Map([...cells].map(([column,value])=>[name(value),column]));
        if(fields.every(field=>titles.has(field)))columns=Object.fromEntries(fields.map(field=>[field,titles.get(field)]));
        continue;
      }
      const get=field=>cells.get(columns[field])??'';
      const label=get('filial'), coupon=get('cupom');
      if(!label||!/^\d+$/.test(coupon))continue;
      const code=lookup.get(name(label));
      if(!code)throw Error('Filial inesperada no XLSX');
      const rawDate=get('data');
      const date=/^\d{5}(?:\.\d+)?$/.test(rawDate)
        ?new Date(Date.UTC(base1904?1904:1899,base1904?0:11,base1904?1:30)+Math.floor(Number(rawDate))*86400000).toISOString().slice(0,10)
        :dateKey(rawDate);
      const rawHour=get('hora'), parts=rawHour.match(/^(\d{1,2}):[0-5]\d(?::[0-5]\d)?$/);
      const serial=numeric(rawHour);
      const hour=parts?Number(parts[1]):serial>=0&&serial<1?Math.min(23,Math.floor(Math.round(serial*86400)/3600)):NaN;
      const rawValue=get('total cupom').replace(/[R$\s]/g,'');
      const value=numeric(rawValue.includes(',')?rawValue.replace(/\./g,'').replace(',','.'):rawValue);
      const key=JSON.stringify([code,get('caixa'),date,coupon]);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<startDate||date>endDate||
        !Number.isInteger(hour)||hour<0||hour>23||!Number.isFinite(value)||seen.has(key))throw Error('Cupom incompleto ou duplicado');
      seen.add(key);
      if(includeCoupons){coupons[code].count++;coupons[code].sales+=Math.round(value*100);}
      (history[code][date]??=Array(24).fill(0))[hourIndex(hour)]+=Math.round(value*100);
    }
    if(!columns)throw Error('Colunas de vendas indisponíveis');
    return includeCoupons?{history,coupons}:history;
  }

  async function exportHistory(socket,branches,de,ate,signal,includeCoupons=false){
    let reply;
    try{
      reply=await socket.OpenApi('ReportApiWs',{
        CaminhoReport:'H02SF0104D/RelCupomVenda',ReportName:'H02SF0104D_REPORT_NAME',
        ReportSaveName:'Qook_historico_projecao',TypeExport:2,
        Parameters:{
          QueryParameters:{
            ENT_VC_FILIAL:branches.map(branch=>branch.code).join('@.@'),
            ENT_DT_INI:Number(de.replaceAll('-','')),ENT_DT_FIM:ate.replaceAll('-',''),
            ENT_IT_NFCE:'0',ENT_IT_TPREL:'1',ENT_IT_TPCUP:'1',ENT_VC_GRUPOS:''
          },
          Parameters:{RelSubTitulo:'Histórico para projeção'},OrderBy:[],TypeExport:2
        }
      },null,null,null,false);
    }catch(error){
      if(name(error?.message??error).includes('nao ha dados para popular este arquivo excel'))return null;
      throw error;
    }
    const buffer=await fetchSalesExport(reply,signal);
    return buffer?readHistory(buffer,branches,de,ate,includeCoupons):null;
  }

  async function fetchSalesExport(reply,signal){
    if(signal.aborted)return null;
    const result=typeof reply==='string'?JSON.parse(reply):reply;
    if(!result?.Finalizar||!result.Retorno)throw Error('Exportação indisponível');
    const url=new URL(result.Retorno);
    if(url.origin!=='https://api.cloudfy.net.br'||!/\.xlsx$/i.test(url.pathname))throw Error('URL de exportação inválida');
    const response=await fetch(url,{cache:'no-store',signal});
    if(!response.ok)throw Error('Falha ao ler o histórico');
    return response.arrayBuffer();
  }

  async function exportDailySales(socket,code,de,ate,signal){
    let reply;
    try{
      reply=await socket.OpenApi('ReportApiWs',{
        CaminhoReport:'H02SF0104C/RelPosVendasValores',ReportName:'H02SF0104C_REPORT_NAME',
        ReportSaveName:'Qook_resumo_vendas_'+code+'_'+de+'_'+ate,TypeExport:2,
        Parameters:{
          QueryParameters:{
            ENT_VC_FILIAL:code,ENT_IT_PERIOD:'02',ENT_IT_EXIB:'01',ENT_VC_CAIXA:'',
            ENT_DT_INI:de.replaceAll('-',''),ENT_DT_FIM:Number(ate.replaceAll('-',''))
          },
          Parameters:{RelSubTitulo:'Resumo diário de vendas',DescricaoTitulo:'Total de vendas',
            TituloColuna01:'Dia',TituloColuna02:'Total de vendas'},
          OrderBy:[],TypeExport:2
        }
      },null,null,null,false);
    }catch(error){
      if(name(error?.message??error).includes('nao ha dados para popular este arquivo excel'))return new Map();
      throw error;
    }
    const buffer=await fetchSalesExport(reply,signal);
    if(!buffer)return new Map();
    const {sheet,text,shared,base1904}=await readSalesSheet(buffer);
    const days=new Map();
    let dateColumn,valueColumn;
    for(const row of sheet.querySelectorAll('sheetData row')){
      const cells=new Map([...row.querySelectorAll('c')].map(cell=>{
        const column=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
        const type=cell.getAttribute('t'), value=cell.querySelector('v')?.textContent??'';
        return [column,String(type==='s'?shared[Number(value)]??'':type==='inlineStr'?text(cell):value).trim()];
      }));
      if(!dateColumn||!valueColumn){
        for(const [column,value] of cells){
          if(name(value)==='dia')dateColumn=column;
          if(name(value)==='total de vendas')valueColumn=column;
        }
        continue;
      }
      const rawDate=cells.get(dateColumn)??'';
      if(!rawDate||/^total\b/i.test(rawDate))continue;
      const date=/^\d{5}(?:\.\d+)?$/.test(rawDate)
        ?new Date(Date.UTC(base1904?1904:1899,base1904?0:11,base1904?1:30)+Math.floor(Number(rawDate))*86400000).toISOString().slice(0,10)
        :dateKey(rawDate);
      const rawValue=(cells.get(valueColumn)??'').replace(/[R$\s]/g,'');
      const amount=numeric(/^-?\d{1,3}(?:,\d{3})+\.\d+$/.test(rawValue)?rawValue.replaceAll(',',''):
        rawValue.includes(',')?rawValue.replaceAll('.','').replace(',','.'):rawValue);
      if(date<de||date>ate||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(amount)||days.has(date))
        throw Error('Linha diária inválida ou duplicada no Resumo de Vendas');
      days.set(date,Math.round(amount*100));
    }
    if(!dateColumn||!valueColumn)throw Error('Colunas do Resumo de Vendas indisponíveis');
    return days;
  }

  async function exportDailyPurchases(socket,code,de,ate,signal){
    let reply;
    try{
      reply=await socket.OpenApi('ReportApiWs',{
        CaminhoReport:'H02SF0130B/RelSintetico',ReportName:'H02SF0130B_REPORT_NAME',
        ReportSaveName:'Qook_compras_'+code+'_'+de+'_'+ate,TypeExport:2,
        Parameters:{QueryParameters:{ENT_VC_FILIAL:code,ENT_IT_CONSOL:'0',
          ENT_IT_TPREL:'01',ENT_IT_TPDATA:'1',ENT_IT_BONIF:'00',ENT_IT_INTG:'01',
          ENT_DT_INI:Number(de.replaceAll('-','')),ENT_DT_FIM:Number(ate.replaceAll('-',''))},
          Parameters:{RelSubTitulo:'Compras por data da compra'},OrderBy:[],TypeExport:2}
      },null,null,null,false);
    }catch(error){
      if(name(error?.message??error).includes('nao ha dados para popular este arquivo excel'))return {days:new Map(),suppliers:new Map(),documents:0};
      throw error;
    }
    const buffer=await fetchSalesExport(reply,signal);
    if(!buffer)throw Error('Exportação de compras indisponível.');
    const {sheet,text,shared,base1904}=await readSalesSheet(buffer);
    const days=new Map(),suppliers=new Map();
    let dateColumn,valueColumn,supplierColumn,documents=0;
    for(const row of sheet.querySelectorAll('sheetData row')){
      const cells=new Map([...row.querySelectorAll('c')].map(cell=>{
        const column=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
        const type=cell.getAttribute('t'), value=cell.querySelector('v')?.textContent??'';
        return [column,String(type==='s'?shared[Number(value)]??'':type==='inlineStr'?text(cell):value).trim()];
      }));
      if(!dateColumn||!valueColumn){
        for(const [column,value] of cells){
          if(name(value)==='data')dateColumn=column;
          if(name(value)==='total da compra')valueColumn=column;
          if(name(value)==='fornecedor')supplierColumn=column;
        }
        continue;
      }
      const raw=cells.get(dateColumn)??'';
      if(!raw||/^total\b/i.test(raw))continue;
      const date=/^\d{5}(?:\.\d+)?$/.test(raw)
        ?new Date(Date.UTC(base1904?1904:1899,base1904?0:11,base1904?1:30)+Math.floor(Number(raw))*86400000).toISOString().slice(0,10)
        :dateKey(raw);
      const value=(cells.get(valueColumn)??'').replace(/[R$\s]/g,'');
      const amount=value?numeric(value.includes(',')?value.replaceAll('.','').replace(',','.'):value):NaN;
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<de||date>ate||!Number.isFinite(amount))
        throw Error('Linha inválida no relatório sintético de compras.');
      const cents=Math.round(amount*100),supplier=cells.get(supplierColumn)||'Fornecedor não informado';
      days.set(date,(days.get(date)??0)+cents);
      suppliers.set(supplier,(suppliers.get(supplier)??0)+cents);
      documents++;
    }
    if(!dateColumn||!valueColumn)throw Error('Colunas do relatório de compras indisponíveis.');
    return {days,suppliers,documents};
  }

  const memory=new Map();
  const annualRequests=new Map();
  async function annual(reference,labels){
    const injector=window.angular?.element(document.body).injector();
    const user=injector?.get('FacAppParameter').getUser();
    const company=user?.CompanyBranch?.CompanyNumber;
    if(company==null||user.UserNr==null)return null;
    const now=new Date(), today=dateFormat.format(now), year=reference.slice(0,4);
    const lastClosed=shift(today,Number(clockFormat.format(now).slice(0,2))<5?-2:-1);
    const start=year+'-01-01', end=year+'-12-31'<lastClosed?year+'-12-31':lastClosed;
    if(!/^\d{4}$/.test(year)||end<start)return null;
    const key='qook.annual-sales.v1:'+user.UserNr+'/'+company+'/'+year;
    if(annualRequests.get(key)?.end!==end){
      const request=(async()=>{
        try{
          const cached=JSON.parse(localStorage.getItem(key));
          if(cached?.end===end&&Array.isArray(cached.rows))return cached.rows;
        }catch{}
        const api=injector.get('FacNodeHttp');
        const reply=await api.Post('QueryApi',{Query:'site/H02SF0104E/RelFechamento',QueryParameter:{
          ENT_DT_INI:Number(start.replaceAll('-','')),ENT_DT_FIM:end.replaceAll('-','')
        }},false,undefined,60000);
        const dates=new Map(), movements=new Set();
        for(const row of decode(reply)){
          const date=dateKey(row.cc077_dt_movto), code=String(row.cc077_nr_filial??'');
          const label=name(row.ad002_vc_filial), sales=numeric(row.cc077_vl_vendas);
          if(date<start||date>end||Number(row.cc077_it_situac)!==2||
            !code||!label||!Number.isFinite(sales))continue;
          const movement=JSON.stringify([code,date,row.cc077_nr_caixa,row.cc077_nr_movto]);
          if(movements.has(movement))continue;
          movements.add(movement);
          const id=JSON.stringify([code,label,date]);
          dates.set(id,(dates.get(id)??0)+Math.round(sales*100));
        }
        const rows=[...dates].map(([id,value])=>[...JSON.parse(id),value]);
        try{localStorage.setItem(key,JSON.stringify({end,rows}));}catch{}
        return rows;
      })();
      annualRequests.set(key,{end,request});
      request.catch(()=>{if(annualRequests.get(key)?.request===request)annualRequests.delete(key);});
    }
    const rows=await annualRequests.get(key).request;
    const selected=new Set(labels.map(name)), current=String(user.CompanyBranch.BranchNumber??'');
    const selectedDates=new Map(), found=new Set();
    for(const [code,label,date,value] of rows){
      if(selected.size?!selected.has(label):code!==current)continue;
      found.add(label);
      selectedDates.set(date,(selectedDates.get(date)??0)+value);
    }
    if(selected.size&&found.size!==selected.size)return null;
    return averagesByDay(selectedDates);
  }

  function averagesByDay(dates){
    const totals=Array(31).fill(0), counts=Array(31).fill(0);
    for(const [date,cents] of dates){
      const slot=Number(date.slice(-2))-1;
      totals[slot]+=cents;
      counts[slot]++;
    }
    return totals.map((value,index)=>counts[index]?value/counts[index]/100:null);
  }

  function create(signal,paint){
    let pending=false,requested='',token=0,queued=null,companyBranches;
    const liveCache=new Map();
    function invalidate(){requested='';queued=null;token++;}
    async function run(today,labels,snapshot,notify){
      const injector=window.angular?.element(document.body).injector();
      const user=injector?.get('FacAppParameter').getUser();
      const company=user?.CompanyBranch?.CompanyNumber, current=user?.CompanyBranch?.BranchNumber;
      if(company==null||user.UserNr==null||current==null)throw Error('Sessão indisponível');
      const api=injector.get('FacNodeHttp');
      const query=(path,parameters)=>api.Post('QueryApi',{Query:path,QueryParameter:parameters},false,undefined,20000).then(decode);
      const companyKey=user.UserNr+'/'+company+'/'+today;
      if(companyBranches?.key!==companyKey){
        const list=(await query('site/Corp/QueryGetFilial',{Transacao:'H02SF0104D'}))
          .map(row=>({code:String(row.ad002_nr_filial??''),label:String(row.ad002_vc_filial??'').trim()}))
          .filter(branch=>/^\d+$/.test(branch.code)&&branch.label);
        companyBranches={key:companyKey,list};
        liveCache.clear();
      }
      const branches=companyBranches.list;
      if(signal.aborted||!notify())return;
      if(!branches.length||new Set(branches.map(b=>name(b.label))).size!==branches.length||
        new Set(branches.map(b=>b.code)).size!==branches.length)throw Error('Filiais indisponíveis');
      const wanted=labels.length
        ?labels.map(label=>branches.find(branch=>name(branch.label)===name(label)))
        :[branches.find(branch=>branch.code===String(current))];
      if(wanted.some(branch=>!branch))throw Error('Seleção de filiais indisponível');

      const first=shift(today,-56), last=shift(today,-1);
      const codes=branches.map(branch=>branch.code).sort().join(',');
      const storageKey='qook.forecast.v1:'+user.UserNr+'/'+company+'/'+codes;
      const buildHistory=async()=>{
        let saved=memory.get(storageKey);
        try{
          const stored=JSON.parse(localStorage.getItem(storageKey));
          if(stored?.through&&(!saved?.through||stored.through>=saved.through))saved=stored;
        }catch{}
        if(!saved?.days||!Array.isArray(saved.covered))saved={days:{},covered:[],through:''};
        if(saved.through===last)return saved;
        const covered=new Set(saved.covered.filter(date=>date>=first&&date<=last));
        for(const branch of branches){
          const entries=Object.entries(saved.days[branch.code]??{}).filter(([date])=>date>=first&&date<=last);
          saved.days[branch.code]=Object.fromEntries(entries);
        }
        const next=saved.through&&saved.through>=first?shift(saved.through,1):first;
        for(let de=next;de<=last;){
          if(signal.aborted||!notify())return null;
          const ate=shift(de,30)<last?shift(de,30):last;
          const rows=await exportHistory(injector.get('FacNodeWs'),branches,de,ate,signal);
          if(signal.aborted||!notify())return null;
          if(rows){
            for(const branch of branches)Object.assign(saved.days[branch.code],rows[branch.code]);
            for(let date=de;date<=ate;date=shift(date,1))covered.add(date);
          }
          saved.through=ate;
          saved.covered=[...covered];
          memory.set(storageKey,saved);
          try{localStorage.setItem(storageKey,JSON.stringify(saved));}catch{}
          de=shift(ate,1);
        }
        return saved;
      };
      const history=navigator.locks
        ?await navigator.locks.request(storageKey,buildHistory):await buildHistory();
      if(!history||!notify()||signal.aborted)return;
      const covered=new Set(history.covered), times=[];
      let day=0,month=0;
      const charts=[];
      let dayComplete=true,monthComplete=true;
      for(const branch of wanted){
        if(!notify()||signal.aborted)return;
        const days=history.days[branch.code]??{}, base=baseline(days,covered,today,today);
        const when=new Date();
        if(dateFormat.format(when)!==today)return null;
        const [hour,minute,second]=clockFormat.format(when).split(':').map(Number);
        const clock=projectionClock(hour,minute,second);
        const cacheKey=JSON.stringify([companyKey,branch.code,snapshot,hour,minute]);
        let sample=liveCache.get(cacheKey);
        if(!sample){
          const rows=await query('site/Home/QueryGetChartsInfo',{DT_MOVTO:Number(today.replaceAll('-','')),CONSO:branch.code});
          sample={live:liveSeries(rows,branch.code,today),clock};
          if(liveCache.size>=32)liveCache.delete(liveCache.keys().next().value);
          liveCache.set(cacheKey,sample);
        }
        const {live,clock:sampleClock}=sample;
        const {cut,fraction}=sampleClock;
        times.push(sampleClock);
        const hourly=base?hourForecast(live.actual,base,cut,fraction):null;
        const prediction=hourly?forecastDay(live.actual,base,cut,live.sales,fraction,hourly):null;
        const future=futureDates(days,covered,today);
        const monthly=forecastMonth(days,covered,today,live,prediction,future);
        charts.push({live,hourly,future});
        if(prediction==null)dayComplete=false;
        else day+=prediction;
        if(monthly==null)monthComplete=false;
        else month+=monthly;
      }
      const firstTime=times[0],lastTime=times.at(-1);
      const elapsedLabel=time=>Math.floor(time.elapsed/60)+'h'+String(time.elapsed%60).padStart(2,'0');
      const period=lastTime?.beforeStart?'Dia operacional começa às 05h':firstTime?.label===lastTime?.label
        ?firstTime&&elapsedLabel(firstTime)+' decorridas · até '+firstTime.label
        :elapsedLabel(firstTime)+'–'+elapsedLabel(lastTime)+' decorridas';
      const combine=values=>{
        if(values.some(value=>!value))return null;
        return values[0].map((_,i)=>{
          const cells=values.map(value=>value[i]);
          return cells.some(value=>value==null)?null:cells.reduce((a,b)=>a+b,0);
        });
      };
      const daily=combine(charts.map(chart=>chart.live.daily?.map(value=>value??0)));
      return {day:dayComplete?day:null,month:monthComplete?month:null,period,cutoff:lastTime?.label,
        hourly:{actual:combine(charts.map(chart=>chart.live.actual)),
          forecast:combine(charts.map(chart=>chart.hourly)),annual:combine(charts.map(chart=>chart.live.annual))},
        daily:{actual:daily,forecast:combine(charts.map(chart=>chart.future)),
          today:dayComplete?day-charts.reduce((total,chart)=>total+chart.live.sales,0):null}
      };
    }

    function refresh(reference,labels,revision,snapshot){
      const today=dateFormat.format(new Date());
      if(dateKey(reference)&&dateKey(reference)!==today){
        invalidate();
        paint(null,'Disponível para hoje');
        return;
      }
      const key=JSON.stringify([today,labels,revision]);
      if(key===requested)return;
      requested=key;
      const id=++token;
      const valid=()=>!signal.aborted&&id===token;
      const execute=async()=>{
        if(!valid())return;
        pending=true;
        try{
          const result=await run(today,labels,snapshot,valid);
          if(valid()&&result)paint(result,'Histórico insuficiente');
        }catch(error){
          if(valid()){
            paint(null,'Dados indisponíveis');
            console.warn('[Qook Projeções]',error.message);
          }
        }finally{
          pending=false;
          const next=queued;
          queued=null;
          if(next)void next();
        }
      };
      paint(null,'Calculando…');
      if(pending)queued=execute;
      else void execute();
    }
    return {refresh,invalidate};
  }
  return {create,annual,decode,dateKey,shift,name,exportHistory,exportDailySales,exportDailyPurchases};
})();
const branchComparison=(()=>{
  const {decode,shift,name,exportHistory,exportDailySales,create:makeForecast}=experimentalForecast;
  const brl=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  const pct=new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1});
  const signed=new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'});
  const signedMoney=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',signDisplay:'exceptZero'});
  const countFormat=new Intl.NumberFormat('pt-BR');
  const short=new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1});
  const weekdays=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
  const palette=['#216fbb','#7953b4','#007f78','#ad5a16','#507922','#aa447c','#436781','#785632'];
  const money=value=>value==null?'—':brl.format(value/100);
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const add=values=>values.reduce((total,value)=>total+value,0);
  const variation=(current,prior)=>current!=null&&prior>0?(current-prior)/prior:null;
  const dateLabel=date=>date.split('-').reverse().join('/');
  const dateRange=(de,ate)=>dateLabel(de)+' a '+dateLabel(ate);
  const average=values=>values.length?add(values)/values.length:null;
  const hourLabel=index=>String((index+5)%24).padStart(2,'0')+'h';

  function period(reference){
    const de=reference.slice(0,7)+'-01', priorEnd=shift(de,-1);
    const ate=reference;
    const day=String(Math.min(Number(reference.slice(-2)),Number(priorEnd.slice(-2)))).padStart(2,'0');
    return {de,ate,priorFrom:priorEnd.slice(0,7)+'-01',priorTo:priorEnd.slice(0,8)+day};
  }

  function hourlyAverage(days){
    const buckets=Array.from({length:24},()=>[]);
    for(const values of Object.values(days)){
      const first=values.findIndex(value=>value!==0);
      const last=values.findLastIndex(value=>value!==0);
      for(let i=first;i>=0&&i<=last;i++)buckets[i].push(values[i]);
    }
    return buckets.map(average);
  }

  function summarize(branches,days,range){
    return branches.map((branch,index)=>{
      const byDate=days.get(branch.code)??new Map();
      const current=[...byDate].filter(([date])=>date>=range.de&&date<=range.ate);
      const prior=[...byDate].filter(([date])=>date>=range.priorFrom&&date<=range.priorTo);
      const byWeekday=Array.from({length:7},()=>[]);
      for(const [date,value] of current){
        const weekday=(new Date(date+'T12:00:00Z').getUTCDay()+6)%7;
        byWeekday[weekday].push(value);
      }
      const sales=current.length?add(current.map(([,v])=>v)):null;
      const previous=prior.length?add(prior.map(([,v])=>v)):null;
      return {...branch,color:palette[index%palette.length],sales,previous,change:variation(sales,previous),weekly:byWeekday.map(average)};
    }).sort((a,b)=>(b.sales??-Infinity)-(a.sales??-Infinity));
  }

  const empty='<p class="dx-compare-empty">Sem dados para o período selecionado.</p>';
  const legend=rows=>'<div class="dx-compare-legend">'+rows.map(row=>
    '<span style="--branch:'+row.color+'">'+escape(row.label)+'</span>').join('')+'</div>';
  function salesBars(rows,{chartFrame,valueSwap}){
    if(!rows.length)return empty;
    const maximum=Math.max(1,...rows.map(row=>Math.max(0,row.sales??0)/100));
    return chartFrame(rows.length,maximum,scale=>rows.map(row=>{
      const current=money(row.sales), previous=money(row.previous);
      const change=row.change==null?'—':signed.format(row.change);
      const height=Math.max(0,row.sales??0)/scale;
      return '<div class="dx-compare-tower dx-swap-trigger" tabindex="0"><i style="height:'+height+
        '%;background:'+row.color+'"></i><div class="dx-compare-tower-caption"><b title="'+escape(row.label)+'">'+
        escape(row.label)+'</b><strong>'+current+'</strong>'+
        valueSwap(change,previous,'Variação '+change+' · Vendas do período anterior '+previous)+'</div></div>';
    }).join(''),'dx-comparison-branches');
  }
  function shareChart(rows,total){
    const nonnegative=rows.filter(row=>row.sales>0);
    if(total<=0||!nonnegative.length||rows.some(row=>row.sales<0))return empty;
    let edge=0;
    const segments=nonnegative.map(row=>{
      const start=edge;edge+=row.sales/total*100;
      return row.color+' '+start+'% '+edge+'%';
    }).join(',');
    return '<div class="dx-compare-share"><div role="img" aria-label="Participação no faturamento" class="dx-compare-donut" style="background:conic-gradient('+segments+')"><b>'+
      escape(short.format(total/100))+'</b></div><ol>'+nonnegative.map(row=>
        '<li style="--branch:'+row.color+'"><span>'+escape(row.label)+'</span><b>'+pct.format(row.sales/total)+'</b></li>').join('')+'</ol></div>';
  }
  function changeChart(rows,{valueSwap}){
    const sorted=rows.filter(row=>row.change!=null).sort((a,b)=>b.change-a.change);
    if(!sorted.length)return empty;
    const max=Math.max(.01,...sorted.map(row=>Math.abs(row.change)));
    return '<ol class="dx-compare-changes">'+sorted.map(row=>{
      const change=signed.format(row.change), amount=signedMoney.format((row.sales-row.previous)/100);
      return '<li class="dx-compare-change dx-swap-trigger" tabindex="0"><b title="'+escape(row.label)+'">'+escape(row.label)+'</b>'+
        valueSwap(change,amount,'Variação '+change+' · '+amount)+
        '<span class="dx-compare-change-track" aria-hidden="true"><i style="--size:'+
        Math.abs(row.change)/max*100+'%;--bar:'+(row.change<0?'#ae4848':'#248366')+'"></i></span></li>';
    }).join('')+'</ol>';
  }
  function ranking(rows,total,coupons,sort){
    const ticket=stats=>stats?.count?stats.sales/stats.count:null;
    const totals=coupons?Object.values(coupons).reduce((sum,row)=>({
      count:sum.count+row.count,sales:sum.sales+row.sales
    }),{count:0,sales:0}):null;
    const share=value=>value!=null&&total>0?value/total:null;
    const columns=[
      ['Filial',row=>row.label,escape],
      ['Vendas',row=>row.sales,money],
      ['Clientes atendidos',row=>coupons?.[row.code]?.count,value=>value==null?'—':countFormat.format(value)],
      ['Ticket médio',row=>ticket(coupons?.[row.code]),money],
      ['CMC',()=>0,value=>pct.format(value)],
      ['Participação',row=>share(row.sales),value=>value==null?'—':pct.format(value)]
    ];
    const [column,direction]=sort;
    const sorted=[...rows].sort((a,b)=>{
      const value=columns[column][1], x=value(a), y=value(b);
      if(x==null||y==null)return Number(x==null)-Number(y==null);
      return direction*(typeof x==='string'?x.localeCompare(y,'pt-BR'):x-y);
    });
    const sumKnown=field=>rows.some(row=>row[field]!=null)?add(rows.map(row=>row[field]??0)):null;
    const footer=[null,sumKnown('sales'),totals?.count,ticket(totals),0,total>0?1:null];
    return '<div class="dx-compare-scroll"><table><thead><tr>'+columns.map(([title],i)=>
      '<th scope="col" aria-sort="'+(i===column?(direction>0?'ascending':'descending'):'none')+
      '"><button type="button" data-compare-sort="'+i+'">'+title+
      (i===column?(direction>0?' ▲':' ▼'):'')+'</button></th>').join('')+
      '</tr></thead><tbody>'+sorted.map((row,i)=>'<tr><th scope="row">'+(i+1)+'. '+escape(row.label)+'</th>'+
        columns.slice(1).map(([,value,format])=>'<td>'+format(value(row))+'</td>').join('')+'</tr>').join('')+
      '</tbody><tfoot><tr><th scope="row">TOTAL</th>'+
      columns.slice(1).map(([, ,format],i)=>'<td>'+format(footer[i+1])+'</td>').join('')+'</tr></tfoot></table></div>';
  }
  const reais=cents=>cents==null?null:cents/100;

  function weeklyChart(rows,{chartFrame,chartPoint}){
    const maximum=Math.max(0,...rows.flatMap(row=>row.weekly.map(value=>Math.abs(reais(value)??0))));
    if(!maximum)return empty;
    return legend(rows)+chartFrame(7,maximum,scale=>weekdays.map((day,index)=>{
      const values=rows.map(row=>[row.label,reais(row.weekly[index]),row.color]);
      const bars='<div class="dx-compare-group">'+values.map(([,value,color])=>
        '<i style="height:'+Math.max(0,(value??0)/scale*100)+'%;background:'+color+'"></i>').join('')+'</div>';
      return chartPoint(day,values.map(([label,value])=>[label,value]),bars);
    }).join(''),'dx-comparison-week');
  }

  function hourChart(rows,hours,{chartFrame,chartPoint}){
    const curves=rows.map(row=>({...row,values:hourlyAverage(hours[row.code]??{}).map(reais)}))
      .filter(row=>row.values.some(value=>value!==null));
    const maximum=Math.max(0,...curves.flatMap(row=>row.values.map(value=>Math.abs(value??0))));
    if(!maximum)return empty;
    return legend(curves)+chartFrame(24,maximum,scale=>{
      const y=value=>100-Math.max(0,value/scale)*100;
      const lines=curves.map(row=>{
        const path=row.values.map((value,i)=>value==null?'':(i&&row.values[i-1]!=null?'L':'M')+(i+.5)+','+y(value)).join(' ');
        return '<path style="stroke:'+row.color+'!important;fill:none" vector-effect="non-scaling-stroke" stroke-width="2" d="'+path+'"/>';
      }).join('');
      const points=Array.from({length:24},(_,i)=>chartPoint(hourLabel(i),curves.map(row=>[row.label,row.values[i]]))).join('');
      return points+'<svg class="dx-annual-line" viewBox="0 0 24 100" preserveAspectRatio="none" aria-hidden="true">'+lines+'</svg>';
    },'dx-comparison-hour');
  }

  function create(signal,ui){
    const {card,metricPair,actualMetric,paintActualMetric,salesLabels}=ui;
    const node=document.createElement('div');
    node.className='dx-compare';
    const reports=new Map(), couponCache=new Map();
    let clientPeriod='month', rankingSort=[1,-1], paintProjection=()=>{};
    const projections=makeForecast(signal,result=>paintProjection(result));
    const dialog=document.createElement('dialog');
    dialog.className='dx-dashboard-audit';
    dialog.setAttribute('aria-label','Auditor Qook Dashboard');
    let companyKey='',revision=0,initialized=false,requested='',latest,reload,audit=null;
    const events=[];

    function renderAudit(){
      const detail=audit?'<p><b>Data de referência:</b> '+dateLabel(audit.reference)+
        ' · <b>Atual:</b> '+dateRange(audit.range.de,audit.range.ate)+
        ' · <b>Anterior:</b> '+dateRange(audit.range.priorFrom,audit.range.priorTo)+'</p>'+
        '<p>Fonte: Resumo de Vendas por Dia (XLSX).</p>'+
        '<div class="dx-audit-table"><table><thead><tr><th>Filial</th><th>Atual</th><th>Anterior</th></tr></thead><tbody>'+
        audit.rows.map(row=>'<tr><th scope="row">'+escape(row.label)+' <small>#'+escape(row.code)+'</small></th>'+
          row.stats.map(cell=>'<td><b>'+money(cell.sales)+'</b><small>'+escape(cell.status)+'</small></td>').join('')+
        '</tr>').join('')+'</tbody></table></div><p>'+
        audit.current+' de '+audit.rows.length+' filiais têm dados nos dois períodos.</p>':
        '<p>Abra o Comparativo de filiais e aguarde uma consulta para ver o detalhamento.</p>';
      dialog.innerHTML='<header><h2>Auditor · Qook Dashboard</h2><form method="dialog"><button type="submit">Fechar</button></form></header>'+
        detail+'<h3>Log de consultas</h3><ul>'+events.map(entry=>'<li>'+escape(entry)+'</li>').join('')+'</ul>';
    }

    function log(message){
      events.unshift(new Date().toLocaleTimeString('pt-BR')+' · '+message);
      if(events.length>30)events.pop();
      if(dialog.open)renderAudit();
    }
    function openAudit(){
      if(!dialog.isConnected)document.body.append(dialog);
      renderAudit();
      if(!dialog.open)dialog.showModal();
    }
    function closeAudit(){dialog.remove();}
    function show(reference,labels){
      latest={reference,labels};
      const injector=window.angular?.element(document.body).injector();
      const user=injector?.get('FacAppParameter').getUser();
      const company=user?.CompanyBranch?.CompanyNumber;
      if(company==null||user.UserNr==null){node.textContent='Empresa indisponível.';return;}
      const key=user.UserNr+'/'+company;
      if(initialized&&key===companyKey){void reload?.();return;}
      if(companyKey&&companyKey!==key){audit=null;events.length=0;}
      companyKey=key;initialized=true;revision++;requested='';reload=null;reports.clear();couponCache.clear();clientPeriod='month';
      node.textContent='Consultando filiais…';

      const api=injector.get('FacNodeHttp'), socket=injector.get('FacNodeWs');
      const query=(Query,QueryParameter)=>api.Post('QueryApi',{Query,QueryParameter},false,undefined,60000).then(decode);
      query('site/Corp/QueryGetFilial',{Transacao:'H02SF0104D'}).then(rows=>{
        if(signal.aborted||companyKey!==key)return;
        const branches=rows.map(row=>({code:String(row.ad002_nr_filial??'').trim(),label:String(row.ad002_vc_filial??'').trim()}))
          .filter(branch=>/^\d+$/.test(branch.code)&&branch.label);
        if(!branches.length){node.textContent='Nenhuma filial disponível para o relatório.';return;}
        node.innerHTML='<p role="status" class="dx-compare-status"></p><div class="dx-compare-results"></div>';
        const status=node.querySelector('.dx-compare-status'), results=node.querySelector('.dx-compare-results');
        async function load(){
          const {reference,labels}=latest;
          const range=period(reference),{de,ate}=range;
          const selected=new Set(labels.map(name));
          const chosen=selected.size?branches.filter(branch=>selected.has(name(branch.label)))
            :branches;
          const signature=JSON.stringify([de,ate,reference,chosen.map(b=>b.code),[...selected]]);
          if(signature===requested)return;
          requested=signature;
          const id=++revision, active=()=>id===revision&&!signal.aborted&&companyKey===key;
          audit=null;
          projections.invalidate();
          if(!de||de>ate||!chosen.length||selected.size&&chosen.length!==selected.size){
            status.textContent=de>ate?'Data de referência indisponível.':
              'Selecione as filiais para o comparativo.';
            results.replaceChildren();
            log(status.textContent);
            return;
          }
          const branchKey=chosen.map(b=>b.code).join(',');
          log('Comparativo · '+dateRange(de,ate)+' · '+chosen.length+' filiais');
          status.textContent='Consultando resumo de vendas…';
          results.replaceChildren();

          try{
            const windows=[[de,ate],[range.priorFrom,range.priorTo]];
            const audited=chosen.map(branch=>({...branch,stats:[]}));
            const days=new Map(chosen.map(branch=>[branch.code,new Map()]));
            const jobs=audited.flatMap(branch=>windows.map(([from,to],index)=>({branch,from,to,index})));
            let next=0, failures=0;
            async function worker(){
              while(active()&&next<jobs.length){
                const {branch,from,to,index}=jobs[next++];
                const key=branch.code+'|'+from+'|'+to;
                const label='Resumo diário XLSX · '+branch.label+' · '+dateRange(from,to);
                let request=reports.get(key);
                const cached=Boolean(request);
                if(!request){
                  request=exportDailySales(socket,branch.code,from,to,signal);
                  reports.set(key,request);
                  request.catch(()=>{if(reports.get(key)===request)reports.delete(key);});
                }
                try{
                  const exported=await request;
                  if(!active())return;
                  for(const [date,value] of exported)days.get(branch.code).set(date,value);
                  const sales=exported.size?add([...exported.values()]):null;
                  const status=exported.size?exported.size+' dias · '+(cached?'cache':'XLSX recebido'):'Sem dados';
                  branch.stats[index]={sales,status};
                  log(label+' · '+status);
                }catch(error){
                  if(!active())return;
                  failures++;
                  branch.stats[index]={sales:null,status:'Falha na consulta'};
                  log(label+' · falha · '+(error?.message??'erro desconhecido'));
                }
              }
            }
            await Promise.all(Array.from({length:Math.min(3,jobs.length)},worker));
            if(!active())return;
            const rows=summarize(chosen,days,range);
            const total=add(rows.map(row=>row.sales??0)), hasCurrent=rows.some(row=>row.sales!=null);
            const comparable=rows.filter(row=>row.sales!=null&&row.previous!=null);
            const comparedSales=add(comparable.map(row=>row.sales));
            const comparedPrevious=add(comparable.map(row=>row.previous));
            const delta=variation(comparedSales,comparedPrevious);
            const pctChange=delta==null?'—':signed.format(delta);
            const growth=comparable.length?signedMoney.format((comparedSales-comparedPrevious)/100):'—';
            const daily=add(chosen.map(branch=>days.get(branch.code).get(ate)??0));
            const labels=salesLabels(reference);
            audit={reference,range,rows:audited,current:comparable.length};
            log('Comparáveis · '+audit.current+'/'+chosen.length);
            status.textContent=failures?failures+' consultas de vendas falharam. Os totais disponíveis são parciais.':'';
            if(failures)requested='';
            results.innerHTML='<div class="dx-grid dx-compare-metrics">'+
              actualMetric(labels.day,money(failures?null:daily),'day',true,'vs. projeção')+
              actualMetric(labels.month,money(hasCurrent||!failures?total:null),'month',false,'vs. projeção')+
              '<article>'+metricPair('Crescimento em vendas',growth,'Variação',pctChange)+'</article></div>'+
              '<div class="dx-grid dx-compare-overview">'+
              card('Vendas por filial',salesBars(rows,ui),6)+
              card('Participação no faturamento','<div class="dx-compare-overview-scroll">'+shareChart(rows,total)+'</div>',3)+
              card('Variação por filial','<div class="dx-compare-overview-scroll">'+changeChart(rows,ui)+'</div>',3)+'</div>'+
              '<div class="dx-grid dx-compare-grid">'+
              card('Ranking de filiais','<div data-compare-ranking></div>',12)+
              card('Vendas por dia da semana',weeklyChart(rows,ui),6)+
              card('Vendas por hora','<div data-compare-hours><p>Carregando histórico por hora…</p></div>',6)+'</div>';

            paintProjection=result=>{
              if(!active())return;
              for(const [period,actual] of [['day',daily],['month',total]]){
                const metric=results.querySelector('[data-projection-progress="'+period+'"]');
                paintActualMetric(metric,failures?null:actual,result?.[period]);
              }
            };
            if(!failures)projections.refresh(reference,chosen.map(branch=>branch.label),id,signature);

            function loadCoupons(from,to){
              const cacheKey=branchKey+'|'+from+'|'+to;
              if(!couponCache.has(cacheKey)){
                const request=exportHistory(socket,chosen,from,to,signal,true).then(exported=>{
                  if(active())log('Cupons XLSX · '+dateRange(from,to)+(exported?' · recebido':' · sem dados'));
                  return exported;
                });
                couponCache.set(cacheKey,request);
                request.catch(()=>{if(couponCache.get(cacheKey)===request)couponCache.delete(cacheKey);});
              }
              return couponCache.get(cacheKey);
            }
            const monthly=loadCoupons(de,ate);
            const rankingNode=results.querySelector('[data-compare-ranking]');
            let coupons=null, clientRevision=0;
            function paintRanking(){
              rankingNode.innerHTML='<div class="dx-clients-period" role="group" aria-label="Período de clientes atendidos">'+
              ['month','year'].map((value,index)=>'<button type="button" data-compare-client-period="'+value+
                '" aria-pressed="'+(clientPeriod===value)+'">'+['Mês','Ano'][index]+'</button>').join('')+'</div>'+
                ranking(rows,total,coupons,rankingSort);
            }
            async function updateClients(){
              const revision=++clientRevision;
              const period=clientPeriod;
              const current=()=>active()&&clientRevision===revision;
              coupons=null;
              rankingNode.setAttribute('aria-busy','true');
              paintRanking();
              try{
                const stats=Object.fromEntries(chosen.map(({code})=>[code,{count:0,sales:0}]));
                const merge=report=>{
                  if(!report)return;
                  for(const [code,values] of Object.entries(report.coupons)){
                    stats[code].count+=values.count;
                    stats[code].sales+=values.sales;
                  }
                };
                merge(await monthly);
                if(period==='year')for(let from=reference.slice(0,4)+'-01-01';from<de;){
                  if(!current())return;
                  const next=new Date(Date.UTC(Number(from.slice(0,4)),Number(from.slice(5,7)),1)).toISOString().slice(0,10);
                  merge(await loadCoupons(from,shift(next,-1)));
                  from=next;
                }
                if(current()){coupons=stats;paintRanking();}
              }catch(error){
                if(current()){
                  rankingNode.insertAdjacentHTML('beforeend','<small>Consulta de cupons incompleta.</small>');
                  log('Cupons XLSX · falha · '+(error?.message??'erro desconhecido'));
                  requested='';
                }
              }finally{
                if(current())rankingNode.removeAttribute('aria-busy');
              }
            }
            rankingNode.addEventListener('click',event=>{
              const button=event.target.closest('button');
              if(!button)return;
              if(button.hasAttribute('data-compare-sort')){
                const column=Number(button.dataset.compareSort);
                rankingSort=[column,rankingSort[0]===column?-rankingSort[1]:column===0?1:-1];
                paintRanking();
                rankingNode.querySelector('[data-compare-sort="'+column+'"]')?.focus();
              }else if(button.hasAttribute('data-compare-client-period')&&button.dataset.compareClientPeriod!==clientPeriod){
                clientPeriod=button.dataset.compareClientPeriod;
                void updateClients();
              }
            });
            void updateClients();
            const hours=results.querySelector('[data-compare-hours]');
            try{
              const exported=await monthly;
              if(active())hours.innerHTML=hourChart(rows,exported?.history??{},ui)+
                '<small>A média usa o intervalo entre a primeira e a última venda registrada de cada dia.</small>';
            }catch{
              if(active())hours.textContent='Não foi possível carregar as vendas por hora.';
            }
          }catch(error){
            if(active()){
              status.textContent='Não foi possível consultar o resumo de vendas deste período.';
              log('Resumo de Vendas · falha na consulta');
              console.warn('[Qook Comparativo]',error?.message??error);
            }
          }
        }
        reload=load;
        void load();
      }).catch(error=>{
        if(!signal.aborted&&companyKey===key){
          node.textContent='Não foi possível carregar as filiais. Reabra a aba para tentar novamente.';
          initialized=false;
          console.warn('[Qook Comparativo]',error?.message??error);
        }
      });
    }
    return {node,show,openAudit,closeAudit};
  }
  return {create};
})();
// A tela inicial continua dona dos filtros, permissões e consultas.
Qook.screen(()=>location.pathname==='/site/' && /^(?:#\/?(?:\?.*)?)?$/.test(location.hash),
({onExit,css,every,signal})=>{
  syncQookTheme();
  css(experimentalStyle);
  const currency=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  const valid=n=>n!=null && n!=='' && Number.isFinite(Number(n));
  const money=n=>valid(n)?currency.format(n):'—';
  const escape=v=>String(v??'—').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const tabs=['Visão geral','Vendas','Compras e CMC','Comparativo de filiais'];
  const empty='<p>Sem dados para a seleção atual.</p>';
  const card=(name,body,width=6)=>`<section style="--span:${width}"><h3>${name}</h3>${body}</section>`;
  const future=(name,desc,width)=>card(name,`<span class="dx-status">Em desenvolvimento</span><p>${desc}</p>`,width);
  const projectionDifference=new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'});
  const metricPair=(title,value,secondaryTitle,secondaryValue,controls='')=>`<span class="dx-metric-pair">
    <span class="dx-metric-head">${escape(title)}</span>
    <span class="dx-metric-head">${escape(secondaryTitle)}${controls}</span>
    <strong>${escape(value)}</strong><strong>${escape(secondaryValue)}</strong>
  </span>`;
  const actualMetric=(title,value,period,main=false,changeLabel='Variação')=>`<article${main?' class="dx-main"':''} data-projection-progress="${period}">
    ${metricPair(title,value,changeLabel,'—')}
    <div class="dx-projection-progress" hidden><progress max="100" aria-label="Avanço da projeção"></progress><small></small></div>
  </article>`;
  function paintActualMetric(card,actual,projected){
    const content=card.querySelector('.dx-projection-progress');
    const change=card.querySelector('.dx-metric-pair>strong:last-child');
    const available=Number.isFinite(actual)&&projected>0;
    content.hidden=!available;
    if(!available){change.textContent='—';return;}
    const ratio=actual/projected;
    const reached=percent.format(ratio);
    const bar=content.querySelector('progress');
    bar.value=Math.min(100,Math.max(0,ratio*100));
    bar.setAttribute('aria-valuetext',reached+' da projeção');
    content.querySelector('small').textContent=reached;
    change.textContent=projectionDifference.format(ratio-1);
  }
  const metric=(name,value,note,main=false)=>`<article${main?' class="dx-main"':''}><div class="dx-metric-head">${name}</div><strong>${escape(value)}</strong>${note?`<small>${escape(note)}</small>`:''}</article>`;
  const series=data=>Object.values(data||{}).filter(s=>s?.Tipo==='bar');
  function chartCeiling(maximum){
    const step=10**(Math.floor(Math.log10(maximum))-1);
    return Math.ceil(maximum/step)*step;
  }
  function chartValues(series){
    const values=new Map();
    (series?.DataY||[]).forEach((value,index)=>{
      const label=String(series.DataX?.[index]??'').trim();
      const match=label.match(/^(\d{1,2})(?:[:/]\d{2}(?::\d{2}|\/\d{4})?|h)?$/i);
      const iso=label.match(/^\d{4}-\d{2}-(\d{2})$/);
      if((match||iso)&&valid(value))values.set(Number((match||iso)[1]),Number(value));
    });
    return values;
  }
  function annualSeries(data){
    return Object.entries(data||{}).find(([key,item])=>
      item?.DataY&&/media|mean|annual|anual/i.test(
        [key,item.Label,item.Name,item.Title,item.Legend,item.Descricao].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'')))?.[1];
  }
  function dashboardDate(s){
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Belem'}).format(new Date());
    const reference=String(s.RS?.DataRef??'').trim()
      .replace(/^(\d{2})\/(\d{2})\/(\d{4})$/,'$3-$2-$1')
      .replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3')
      .replace(/^(\d{4}-\d{2}-\d{2})T.*$/,'$1');
    return /^\d{4}-\d{2}-\d{2}$/.test(reference)?reference:today;
  }
  function chartPoints(s,mode,result,yearly){
    const reference=dashboardDate(s), dateDay=Number(reference.slice(-2));
    const now=new Date(),today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Belem'}).format(now);
    const currentHour=reference===today
      ?Number(new Intl.DateTimeFormat('en-GB',{timeZone:'America/Belem',hour:'2-digit',hourCycle:'h23'}).format(now)):null;
    const nativeHours=series(s.ChartVendaHora);
    const avgHour=annualSeries(s.ChartVendaHora)||
      (nativeHours.length===2?nativeHours.find(v=>v.Color!=='orange'):null);
    const nativeAnnual=chartValues(avgHour), hourly=result?.hourly;
    const hourlyMean=Array.from({length:24},(_,i)=>
      hourly?.annual?.[i]==null?nativeAnnual.get((i+5)%24)??null:hourly.annual[i]/100);
    if(mode==='hour'){
      const native=chartValues(nativeHours.find(v=>v.Color==='orange'));
      return Array.from({length:24},(_,i)=>{
        const hour=(i+5)%24;
        return {label:String(hour).padStart(2,'0')+'h',highlight:hour===currentHour,
          actual:hourly?.actual?hourly.actual[i]/100:native.get(hour)??null,
          forecast:hourly?.forecast?.[i]==null?null:hourly.forecast[i]/100,
          annual:hourlyMean[i]};
      });
    }
    const native=chartValues(series(s.ChartVendaDiaria)[0]);
    const monthly=result?.daily, date=new Date(reference+'T12:00:00Z');
    const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
    return Array.from({length:last},(_,i)=>{
      const day=i+1, forecast=day===dateDay?monthly?.today:monthly?.forecast?.[day-dateDay-1];
      return {label:String(day).padStart(2,'0'),highlight:day===dateDay,
        actual:day<=dateDay?(monthly?.actual?monthly.actual[i]/100:native.get(day)??null):null,
        forecast:forecast==null?null:forecast/100,
        annual:yearly?.[i]??null};
    });
  }
  let dailyGrouping='month';
  function weekdayTotals(points,reference){
    const first=new Date(reference.slice(0,7)+'-01T12:00:00Z').getUTCDay();
    const totals=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(label=>({label,actual:null}));
    points.forEach((point,index)=>{
      const group=totals[(first+6+index)%7];
      if(point.actual!=null)group.actual=(group.actual??0)+point.actual;
      if(point.highlight)group.highlight=true;
    });
    return totals;
  }
  function chartMonth(s,format){
    return new Intl.DateTimeFormat('pt-BR',{month:format,timeZone:'UTC'})
      .format(new Date(dashboardDate(s)+'T12:00:00Z'));
  }
  function salesLabels(reference){
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Belem'}).format(new Date());
    const isToday=!reference||reference===today;
    return {
      day:isToday?'Vendas de hoje até então':'Vendas da data de referência',
      month:isToday?'Vendas do mês até então':'Vendas do mês até a data de referência'
    };
  }
  function chartPoint(label,entries,bars='',detail='',highlight=false){
    const description=[label,detail,...entries.map(([name,value])=>name+' '+money(value))].filter(Boolean).join(' · ');
    return `<div tabindex="0" aria-label="${escape(description)}" data-chart-point>${bars}
      <small${highlight?' class="dx-chart-current"':''}>${escape(label)}</small>
      <div class="dx-chart-tooltip" popover="manual" aria-hidden="true">
        <b>${escape(label)}${detail?` <small>${escape(detail)}</small>`:''}</b>
        <dl>${entries.map(([name,value])=>`<dt>${escape(name)}</dt><dd>${money(value)}</dd>`).join('')}</dl>
      </div></div>`;
  }
  function chartFrame(slots,maximum,plot,variant='',formatTick=money){
    const scale=chartCeiling(maximum);
    const ticks=Array.from({length:5},(_,i)=>`<span style="--level:${i*25}%">${formatTick(scale*i/4)}</span>`).join('');
    return `<div class="dx-chart-window"><div class="dx-chart ${variant}" style="--slots:${slots}"><div class="dx-axis" aria-hidden="true">${ticks}</div><div class="dx-bars">${plot(scale)}</div></div></div>`;
  }
  function graph(points,mode,period,month){
    const hasForecast=points.some(p=>p.forecast!=null);
    const hasAnnual=points.some(p=>p.annual!=null);
    const high=points.reduce((a,b)=>b.actual>0&&(!a||b.actual>a.actual)?b:a,null);
    const maximum=Math.max(1,...points.map(p=>Math.max(Math.abs(p.actual??0)+(p.forecast??0),p.annual??0)));
    const averageLabel='Média do ano';
    return '<div class="dx-chart-meta">'+
      (high?(mode==='hour'?`<p>Pico de vendas · <b>${high.label} · ${money(high.actual)}</b></p>`:''):'<p>Sem vendas registradas para a seleção.</p>')+
      '<div class="dx-chart-legend"><span>Realizado</span>'+
      (hasForecast?`<span class="dx-key-forecast"${period?' title="'+escape(period)+'"':''}>Previsto</span>`:'')+
      (hasAnnual?'<span class="dx-key-annual">'+averageLabel+'</span>':'')+
      '</div></div>'+
      chartFrame(points.length,maximum,scale=>{
    const path=points.map((p,i)=>p.annual==null?'':`${i&&points[i-1].annual!=null?'L':'M'}${i+.5},${100-p.annual*100/scale}`).join(' ');
      return `${points.map(({actual,forecast,annual,label,highlight})=>{
        const actualHeight=100*Math.abs(actual??0)/scale, forecastHeight=100*(forecast??0)/scale;
        const bars=`<i class="dx-realized${actual<0?' negative':mode==='hour'&&high?.label===label?' peak':''}" style="height:${actualHeight}%"></i>
          ${forecastHeight>0?`<i class="dx-forecast-bar" style="bottom:${actualHeight}%;height:${forecastHeight}%"></i>`:''}`;
        return chartPoint(label,mode==='weekday'?[['Total realizado',actual]]:[['Realizado',actual],['Previsto',forecast],[averageLabel,annual]],bars,mode==='day'?month:'',highlight);
      }).join('')}${hasAnnual?`<svg class="dx-annual-line" viewBox="0 0 ${points.length} 100" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" vector-effect="non-scaling-stroke"/></svg>`:''}
      `;
    });
  }
  const paymentLabels=['Dinheiro','Cartão de débito','Cartão de crédito','Pix','Voucher','Pagamento online'];
  function paymentIndex(label){
    const name=label.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
    if(/\b(ONLINE|IFOOD|99\s?FOOD|BRENDI|GOOMER)\b/.test(name))return 5;
    if(/\bPIX\b/.test(name))return 3;
    if(/\b(VOUCHER|VALE)\b/.test(name))return 4;
    if(/\bDINHEIRO\b/.test(name))return 0;
    if(/\bDEBITO\b/.test(name))return 1;
    if(/\bCREDITO\b/.test(name)&&!/CREDITO (DE CLIENTE|LOJA)/.test(name))return 2;
    return -1;
  }
  function payments(data){
    const groups=paymentLabels.map(label=>({label,total:0,parts:[]}));
    groups.push({label:'Outras formas registradas',total:0,parts:[]});
    for(const [name,values] of Object.entries(data||{})){
      const subgroups=new Map();
      let total=0;
      for(const [index,value] of (values.DataY||[]).entries()){
        if(!valid(value))continue;
        total+=Number(value);
        const label=String(values.DataX?.[index]??name).trim()||name;
        subgroups.set(label,(subgroups.get(label)||0)+Number(value));
      }
      if(!subgroups.size)continue;
      const index=paymentIndex(name);
      const group=groups[index<0?groups.length-1:index];
      group.total+=total;
      group.parts.push({name,total,subgroups});
    }
    return {groups};
  }
  const percent=new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1});
  function barRow(label,value,total,max,{index,quantity,position}={}){
    const share=Number.isFinite(value)&&total>0?percent.format(value/total):'—';
    const width=Number.isFinite(value)?Math.abs(value)*100/max:0;
    const units=quantity?'<small>'+escape(quantity)+'</small>':'';
    const content='<span class="dx-bar-label">'+position+'. '+escape(label)+' '+units+'</span>'+
      '<span class="dx-bar-total"><small aria-label="Participação: '+share+'">'+share+'</small><b>'+money(value)+'</b></span>'+
      '<i aria-hidden="true" style="width:'+width+'%"></i>';
    return index===undefined?'<div>'+content+'</div>':'<button type="button" data-payment="'+index+'">'+content+'</button>';
  }
  function paymentSummary({groups}){
    const rows=groups.map((group,index)=>({...group,index})).filter(row=>row.total!==0).sort((a,b)=>b.total-a.total);
    if(!rows.length)return empty;
    const total=rows.reduce((sum,row)=>sum+row.total,0);
    const max=Math.max(1,...rows.map(row=>Math.abs(row.total)));
    return '<div class="dx-bar-list">'+rows.map((row,index)=>barRow(row.label,row.total,total,max,{index:row.index,position:index+1})).join('')+'</div>';
  }
  function paymentDetail(group){
    return `<div class="dx-detail">
      <button type="button" data-payment-back>‹ Voltar à visão geral</button>
      <section><h3>${group.label}</h3><strong>${group.parts.length?money(group.total):'—'}</strong>
      ${group.parts.length?group.parts.map(({name,total,subgroups})=>
        `<details open><summary><span>${escape(name)}</span><b>${money(total)}</b></summary>
        ${[...subgroups].filter(([label])=>label!==name||subgroups.size>1).map(([label,value])=>
          `<div><span>${escape(label)}</span><b>${money(value)}</b></div>`).join('')}</details>`).join(''):empty}
      </section></div>`;
  }
  function salesNumber(value){
    if(typeof value==='number')return value;
    const clean=String(value??'').replace(/[^\d,.-]/g,'');
    return Number(clean.includes(',')?clean.replace(/\./g,'').replace(',','.'):clean);
  }
  function ranking(rows,product,total){
    if(!rows?.length)return empty;
    const ranked=rows.map(row=>({row,value:valid(row.VL_TOT)?salesNumber(row.VL_TOT):NaN}))
      .sort((a,b)=>(Number.isFinite(b.value)?b.value:-Infinity)-(Number.isFinite(a.value)?a.value:-Infinity));
    const max=Math.max(1,...ranked.map(item=>item.value).filter(Number.isFinite).map(Math.abs));
    return '<div class="dx-bar-list">'+ranked.map(({row,value},index)=>{
      const name=String(row.VC_USR??'—');
      const unit=product?name.match(/\s*[-–—]\s*(UND|KG)\s*$/i):null;
      const label=unit?name.slice(0,unit.index):name;
      const quantity=product&&valid(row.NR_QTDE)
        ?String(row.NR_QTDE)+(unit?(unit[1].toUpperCase()==='UND'?' und.':' kg'):''):'';
      return barRow(label,value,total,max,{quantity,position:index+1});
    }).join('')+'</div>';
  }
  const rankingLabels=['Produtos','Grupo de produtos','Vendedores'];
  function rankingCard(s){
    const groups=Object.entries(s.ChartGrupoProduto||{}).flatMap(([name,series])=>{
      const values=(series?.DataY||[]).filter(valid);
      return values.length?[{VC_USR:name,VL_TOT:values.reduce((sum,value)=>sum+Number(value),0)}]:[];
    });
    const total=salesNumber(month?s.VL_VNDMES:s.VL_VNDHJ);
    const switches=(labels,key,selected)=>labels.map((label,i)=>
      '<button type="button" data-'+key+'="'+i+'" aria-pressed="'+(i===selected)+'"'+
      (key==='period'&&i===0&&rankSlide===1?' disabled':'')+'>'+label+'</button>').join('');
    return card('Ranking de vendas',
      '<div class="dx-rank-controls"><div role="group" aria-label="Ranking">'+switches(rankingLabels,'rank',rankSlide)+
      '</div><div role="group" aria-label="Período">'+switches(['Dia','Mês'],'period',Number(month))+
      '</div></div><div class="dx-rank-track" tabindex="0" aria-label="Rankings com rolagem horizontal">'+
      [
        ranking(month?s.TotalProd:s.TotalProdDia,true,total),
        ranking(groups,false,salesNumber(s.VL_VNDMES)),
        ranking(month?s.TotalVendedor:s.TotalVendedorDia,false,total)
      ].map((body,index)=>'<div class="dx-rank-slide" tabindex="0" role="region" aria-label="'+rankingLabels[index]+'">'+body+'</div>').join('')+
      '</div>',4);
  }
  let rankSlide=0;
  let tab=0,month=false,clientsMonth=false,original=false,payment=null,top,dispose;
  function clientsCard(s){
    const controls=`<span class="dx-clients-period" role="group" aria-label="Período de clientes atendidos">
      ${['Dia','Mês'].map((label,i)=>`<button type="button" data-clients-period="${i}" aria-pressed="${i===Number(clientsMonth)}">${label}</button>`).join('')}
    </span>`;
    return `<article class="dx-clients">${metricPair(
      'Clientes atendidos',clientsMonth?s.IT_CLIMES:s.IT_CLIHJ,
      'Ticket médio',clientsMonth?s.VL_TMEDMES:s.VL_TMEDHJ,controls
    )}</article>`;
  }
  function purchaseRatio(chart){
    const data=series(chart);
    const sold=data.find(r=>r.Color==='#7cb342')?.DataY?.[0];
    const bought=data.find(r=>r.Color==='#ffa000')?.DataY?.[0];
    const ratio=valid(bought)&&valid(sold)&&sold>0?(bought/sold).toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:2}):'—';
    return {sold,bought,ratio};
  }
  function valueSwap(primary,secondary,description,tag='span'){
    return `<${tag} class="dx-channel-swap">
      <span class="dx-channel-percent" aria-hidden="true">${primary}</span>
      <span class="dx-channel-amount" aria-hidden="true">${secondary}</span>
      <span class="dx-channel-label">${escape(description)}</span>
    </${tag}>`;
  }
  function channelCard({groups}){
    const delivery=groups.find(group=>group.label==='Pagamento online').total;
    const total=groups.reduce((sum,group)=>sum+group.total,0);
    const presencial=total-delivery;
    const available=total>0&&delivery>=0&&presencial>=0;
    const share=available?delivery/total:0;
    const table='<svg class="dx-channel-icon" xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="6.5" rx="10" ry="3.5" fill="currentColor"/><path d="M12 9v8m0 0c-3.8 0-6 2-6 4m6-4c3.8 0 6 2 6 4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>', bike='<svg class="dx-channel-icon" xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="17.5" r="3.4"/><circle cx="19" cy="17.5" r="3.4"/><path d="m19 17.5-4.5-11h3M5 17.5h7l3-6H8l-3 6M6 10h4"/></g><path fill="currentColor" d="M10 10h5l1 3-4 3H8z"/></svg>';
    const swap=(label,ratio,total,icon)=>{
      const ratioText=available?percent.format(ratio):'—';
      const amountText=available?money(total):'—';
      return `<div class="dx-channel-value"><span class="dx-channel-name">${icon}${label}</span>${valueSwap(ratioText,amountText,label+' '+ratioText+' · '+amountText,'strong')}</div>`
    };
    return `<article class="dx-channels"${available?' tabindex="0"':''}><div class="dx-metric-head">Presencial vs Delivery</div>
      <div class="dx-client-metrics">${swap('Presencial',1-share,presencial,table)}${swap('Delivery',share,delivery,bike)}</div>
      ${available?`<div class="dx-channel-bar" aria-hidden="true"><i style="width:${share*100}%"></i></div>`:''}
    </article>`;
  }
  function animatedPeriod(value,previous){
    return '<span class="dx-chart-month'+(previous&&previous!==value?' dx-period-changing':'')+'">'+
      (previous&&previous!==value?'<span aria-hidden="true">'+escape(previous)+'</span>':'')+
      '<span>'+escape(value)+'</span></span>';
  }
  function createPurchases(signal){
    const {decode,shift,name,exportDailySales,exportDailyPurchases}=experimentalForecast;
    const pct=value=>value==null?'–':percent.format(value);
    const sum=values=>[...values].reduce((total,value)=>total+value,0);
    const ratio=(bought,sold)=>sold>0?bought/sold:null;
    const delta=(value,prior)=>prior>0?new Intl.NumberFormat('pt-BR',{style:'percent',signDisplay:'exceptZero',maximumFractionDigits:1}).format(value/prior-1):'–';
    const pp=(value,prior)=>value==null||prior==null?'–':
      new Intl.NumberFormat('pt-BR',{signDisplay:'exceptZero',maximumFractionDigits:1}).format((value-prior)*100)+' p.p.';
    let key='',cacheKey='',ready=null,pending=null,mode='accumulated',sort='label',descending=false;
    const node=document.createElement('div');
    const formatDate=iso=>iso.split('-').reverse().join('/');
    function ranges(reference){
      const from=reference.slice(0,7)+'-01', priorEnd=shift(from,-1);
      return {from,to:reference,priorFrom:priorEnd.slice(0,7)+'-01',
        priorTo:priorEnd.slice(0,8)+String(Math.min(+reference.slice(-2),+priorEnd.slice(-2))).padStart(2,'0')};
    }
    function draw(){
      const {rows,range}=ready;
      const totals={};
      for(const field of ['bought','sold','priorBought','priorSold'])totals[field]=sum(rows.map(row=>row[field]));
      const cmc=ratio(totals.bought,totals.sold), prior=ratio(totals.priorBought,totals.priorSold);
      let accBought=0,accSold=0;
      const days=[];
      for(let day=range.from;day<=range.to;day=shift(day,1)){
        const bought=sum(rows.map(row=>row.purchases.get(day)??0)),sold=sum(rows.map(row=>row.sales.get(day)??0));
        accBought+=bought;accSold+=sold;
        days.push({day,bought,sold,value:mode==='daily'?ratio(bought,sold):ratio(accBought,accSold)});
      }
      const graph=chartFrame(days.length,Math.max(1,...days.map(day=>Math.abs(day.value??0)*100)),scale=>days.map(({day,value})=>
        '<div tabindex="0" aria-label="'+formatDate(day)+' • CMC '+pct(value)+'" title="'+formatDate(day)+' • CMC '+pct(value)+'">'+
        (value==null?'':'<i class="dx-realized'+(value<0?' negative':'')+'" style="height:'+Math.abs(value)*10000/scale+'%"></i>')+
        '<small>'+day.slice(-2)+'</small></div>').join(''),'dx-purchases-chart',value=>pct(value/100));
      const amounts=chartFrame(days.length,Math.max(1,...days.map(day=>day.bought/100)),scale=>days.map(({day,bought,sold})=>
        chartPoint(day.slice(-2),[['Compras',bought/100],['Vendas',sold/100]],
          '<i class="dx-realized'+(bought<0?' negative':'')+'" style="height:'+Math.min(100,Math.abs(bought)/scale)+'%"></i>',formatDate(day))).join(''));
      const suppliers=new Map();
      for(const row of rows)for(const [label,value] of row.suppliers)suppliers.set(label,(suppliers.get(label)??0)+value);
      const largest=[...suppliers].sort((a,b)=>b[1]-a[1]).slice(0,8);
      const maximum=Math.max(1,...largest.map(([,value])=>value));
      const supplierList=largest.length?'<div class="dx-bar-list">'+largest.map(([label,value])=>
        '<div><span>'+escape(label)+'</span><span class="dx-bar-total"><b>'+money(value/100)+'</b><small>'+
        pct(totals.bought>0?value/totals.bought:null)+'</small></span><i aria-hidden="true" style="width:'+
        Math.max(0,value/maximum*100)+'%"></i></div>').join('')+'</div>':'<p>Sem fornecedores no período.</p>';
      const columns=[['label','Filial'],['bought','Compras'],['sold','Vendas'],['cmc','CMC'],['change','Variação']];
      const display=[...rows].sort((a,b)=>{
        const x=a[sort],y=b[sort];
        if(x==null||y==null)return Number(x==null)-Number(y==null);
        return (descending?-1:1)*(typeof x==='string'?x.localeCompare(y,'pt-BR'):x-y);
      });
      const line=(label,bought,sold,rate,old)=>'<tr><td>'+escape(label)+'</td><td>'+money(bought/100)+
        '</td><td>'+money(sold/100)+'</td><td>'+pct(rate)+'</td><td>'+pp(rate,old)+'</td></tr>';
      const table='<div class="dx-compare-scroll"><table><thead><tr>'+columns.map(([field,label])=>
        '<th scope="col"'+(field===sort?' aria-sort="'+(descending?'descending':'ascending')+'"':'')+
        '><button type="button" data-cmc-sort="'+field+'">'+label+'</button></th>').join('')+
        '</tr></thead><tbody>'+display.map(row=>line(row.label,row.bought,row.sold,row.cmc,row.priorCmc)).join('')+
        '</tbody><tfoot>'+line('Total',totals.bought,totals.sold,cmc,prior)+'</tfoot></table></div>';
      const metric=(label,value,change,main=false)=>'<article style="--span:4"'+(main?' class="dx-main"':'')+
        '><div class="dx-metric-head">'+label+'</div><strong>'+value+'</strong><small>'+change+' vs. período anterior</small></article>';
      node.innerHTML='<p class="dx-period">'+formatDate(range.from)+' a '+formatDate(range.to)+
        ' · Comparação '+formatDate(range.priorFrom)+' a '+formatDate(range.priorTo)+'</p><div class="dx-grid">'+
        metric('CMC',pct(cmc),pp(cmc,prior),true)+metric('Compras',money(totals.bought/100),delta(totals.bought,totals.priorBought))+
        metric('Vendas',money(totals.sold/100),delta(totals.sold,totals.priorSold))+
        card('Evolução do CMC','<div class="dx-day-switch" role="group" aria-label="Evolução do CMC">'+
          ['accumulated','daily'].map((value,index)=>'<button type="button" data-cmc-mode="'+value+'" aria-pressed="'+(mode===value)+'">'+
          ['Acumulado','Diário'][index]+'</button>').join('')+'</div>'+graph,12)+
        card('CMC por filial',table,12)+card('Compras por dia',amounts,8)+
        card('Principais fornecedores','<p>'+suppliers.size.toLocaleString('pt-BR')+' fornecedores · '+
          sum(rows.map(row=>row.documents)).toLocaleString('pt-BR')+' lançamentos de compra</p>'+supplierList,4)+'</div>'+
        '<p>CMC = compras ÷ vendas. Compras pelo total do relatório sintético da Cloudfy. Esse relatório não identifica transferências e devoluções separadamente.</p>';
    }
    node.addEventListener('click',event=>{
      const button=event.target.closest('button');
      const {cmcMode,cmcSort}=button?.dataset??{};
      if(cmcMode)mode=cmcMode;
      else if(cmcSort){descending=sort===cmcSort?!descending:cmcSort!=='label';sort=cmcSort;}
      else return;
      draw();
      node.querySelector(cmcMode?'[data-cmc-mode="'+cmcMode+'"]':'[data-cmc-sort="'+cmcSort+'"]')?.focus();
    });
    async function show(reference,labels){
      const injector=window.angular?.element(document.body).injector();
      const user=injector?.get('FacAppParameter').getUser();
      const company=user?.CompanyBranch;
      const next=JSON.stringify([user?.UserNr,company?.CompanyNumber,company?.BranchNumber,reference,labels]);
      if(next===cacheKey&&ready){key=next;pending=null;draw();return;}
      if(next===key&&pending)return;
      key=next;
      node.innerHTML='<p role="status">Consultando compras e vendas na Cloudfy…</p>';
      const request={};pending=request;
      const live=()=>!signal.aborted&&pending===request;
      try{
        if(company?.CompanyNumber==null||user.UserNr==null)throw Error('Sessão indisponível.');
        const api=injector.get('FacNodeHttp'),socket=injector.get('FacNodeWs');
        const all=decode(await api.Post('QueryApi',{Query:'site/Corp/QueryGetFilial',
          QueryParameter:{Transacao:'H02SF0130B'}},false,undefined,20000));
        const chosen=labels.length?labels.map(label=>all.filter(row=>name(row.ad002_vc_filial??'')===name(label))):
          [all.filter(row=>String(row.ad002_nr_filial)===String(company.BranchNumber))];
        if(chosen.some(matches=>matches.length!==1))throw Error('Seleção de filiais indisponível para compras.');
        const range=ranges(reference),rows=[];
        for(const [branch] of chosen){
          if(!live())return;
          const code=String(branch.ad002_nr_filial);
          if(!/^\d+$/.test(code))throw Error('Código de filial inválido.');
          const read=(from,to)=>Promise.all([exportDailyPurchases(socket,code,from,to,signal),exportDailySales(socket,code,from,to,signal)]);
          const [{days:purchases,suppliers,documents},sales]=await read(range.from,range.to);
          if(!live())return;
          const [{days:previousPurchases},previousSales]=await read(range.priorFrom,range.priorTo);
          const bought=sum(purchases.values()),sold=sum(sales.values()),priorBought=sum(previousPurchases.values()),priorSold=sum(previousSales.values());
          const cmc=ratio(bought,sold),priorCmc=ratio(priorBought,priorSold);
          rows.push({label:branch.ad002_vc_filial,purchases,sales,suppliers,documents,bought,sold,priorBought,priorSold,cmc,priorCmc,
            change:cmc==null||priorCmc==null?null:cmc-priorCmc});
        }
        if(live()){ready={rows,range};cacheKey=next;draw();}
      }catch(error){
        if(live())node.textContent='Não foi possível consultar Compras e CMC. '+(error?.message||'Tente abrir a aba novamente.');
      }finally{if(live())pending=null;}
    }
    return {node,show};
  }

  function view(s,period,previous){
    const hours=(width=8)=>card('Vendas por hora '+animatedPeriod(period.year,previous?.year),'<div data-sales-chart="hour"></div>',width);
    const daily=()=>card('Vendas por dia '+animatedPeriod(period.month,previous?.month),'<div class="dx-day-switch" role="group" aria-label="Agrupar vendas por"><button type="button" data-day-group="month">Dia do mês</button><button type="button" data-day-group="weekday">Dia da semana</button></div><div data-sales-chart="day"></div>',8);
    const {day:dayLabel,month:monthLabel}=salesLabels(dashboardDate(s));
    const paymentGroups=payments(s.ChartFormaPagamento);
    const cmc=purchaseRatio(s.ChartCompras);
    const sales=actualMetric(dayLabel,s.VL_VNDHJ,'day',true)+
      `<article data-forecast="day">${metricPair('Projeção de vendas do dia','—','Até','—')}</article>`+
      clientsCard(s)+
      `<article class="dx-cmc"><button type="button" data-cmc>
        ${metricPair('Compras do mês',money(cmc.bought),'CMC',cmc.ratio)}
        ${cmc.ratio==='—'?'':`<progress max="100" value="${Math.max(0,Math.min(100,cmc.bought/cmc.sold*100))}"
          aria-label="Compras sobre vendas" aria-valuetext="${cmc.ratio} das vendas de ${money(cmc.sold)}"
          title="Compras ${money(cmc.bought)} · Vendas ${money(cmc.sold)}"></progress>`}
      </button></article>`+
      actualMetric(monthLabel,s.VL_VNDMES,'month')+
      `<article data-forecast="month">${metricPair('Projeção de vendas do mês','—','Até','—')}</article>`+
      `<article>${metricPair('Comandas em aberto',s.IT_CMDABERTAS,'Valor em aberto',s.VL_CMDABERTAS)}</article>`+channelCard(paymentGroups);
    switch(tab){
      case 0:return sales+daily()+card('Formas de pagamento',paymentSummary(paymentGroups),4)+hours()+rankingCard(s);
      case 1:return hours(12)+
        future('Comparativo de 28 dias','Evolução das vendas frente ao período anterior.',4)+
        future('Mapa de calor','Vendas por horário e dia da semana nas últimas 10 semanas.',12);
      case 2:return '<div data-purchases style="grid-column:1/-1"></div>';
    }
  }
  const branchLabel=link=>link.textContent.replace(/[\ue000-\uf8ff]/g,'').trim();
  function branchChecked(link){
    const input=link.control||link.closest('li')?.querySelector('input[type=checkbox]')||link.querySelector('input[type=checkbox]');
    if(input)return input.checked;
    const aria=link.querySelector('[aria-checked]')||link.closest('[aria-checked]');
    if(aria)return aria.getAttribute('aria-checked')==='true';
    const mark=link.querySelector('.icheckbox_md,.uk-checkbox,.icheckbox');
    if(mark)return mark.classList.contains('checked');
    const icon=link.querySelector('i,.material-icons');
    if(icon&&/[\ue5ca\ue834]|^check$/.test(icon.textContent.trim())){
      const style=getComputedStyle(icon);
      return style.visibility!=='hidden'&&style.opacity!=='0'&&style.display!=='none';
    }
    return false;
  }
  function mountBranches(native,slot,onSelection,draft,onApply){
    const buttons=new Map();
    let popup;
    const makeButton=(name,action)=>{
      if(!buttons.has(name)){
        const button=document.createElement('button');
        button.type='button';
        buttons.set(name,button);
      }
      const button=buttons.get(name);
      button.onclick=action;
      return button;
    };
    const toggle=link=>(link.querySelector('.iCheck-helper,ins,input[type=checkbox],label,.icheckbox_md')||link).click();
    function render(){
      const page=native.closest('#page_content')||document;
      const all=[...page.querySelectorAll('a,label')].find(item=>/^todas\s+as\s+filiais$/i.test(branchLabel(item)));
      const findApply=container=>Array.from(container?.querySelectorAll('a,button,input[type=button],input[type=submit]')||[])
        .find(item=>/^aplicar$/i.test(item.value||branchLabel(item)));
      const dropdown=all?.closest('.uk-dropdown,.dropdown-menu')||all?.closest('.uk-dropdown-scrollable');
      const list=all?.closest('ul');
      const menu=[dropdown,list,list?.parentElement,native].find(container=>container?.contains(all)&&findApply(container));
      if(!menu)return;
      const apply=findApply(menu);
      const choices=[...(list||menu).querySelectorAll('li > a,label')].filter(item=>item!==all&&item!==apply&&
        !item.contains(all)&&!item.contains(apply)&&!item.matches('a label')&&branchLabel(item)&&
        !!(item.control||item.querySelector('input,.iCheck-helper,.icheckbox_md,[aria-checked],i,.material-icons')||item.closest('li')?.querySelector('input[type=checkbox]')||/[\ue5ca\ue834\ue835]/.test(item.textContent)));
      if(!apply||!choices.length)return;
      if(menu!==popup){
        popup?.classList.remove('dx-native-picker');
        popup=menu;
        popup.classList.add('dx-native-picker');
        if(!native.contains(popup))observer.observe(popup,{subtree:true,childList:true,attributes:true,characterData:true});
      }
      const select=selected=>{
        if(slot.closest('[aria-busy=true]'))return;
        for(const link of selected)if(!branchChecked(link))toggle(link);
        for(const link of choices)if(!selected.includes(link)&&branchChecked(link))toggle(link);
        apply.click();
        render();
      };
      const current=choices.filter(branchChecked).map(branchLabel);
      onSelection(current);
      let desired;
      if(draft){
        draft.names??=new Set(choices.map(branchLabel));
        const branches=choices.map((link,index)=>{
          const name=branchLabel(link);
          const button=makeButton(index,event=>{
            if(event.ctrlKey||event.metaKey){
              if(draft.names.has(name))draft.names.delete(name);
              else draft.names.add(name);
            }else draft.names=new Set([name]);
            render();
          });
          button.textContent=name;
          button.setAttribute('aria-pressed',String(draft.names.has(name)));
          return button;
        });
        const allSelected=choices.every(link=>draft.names.has(branchLabel(link)));
        const every=makeButton('all',()=>{
          draft.names=new Set(allSelected?[]:choices.map(branchLabel));
          render();
        });
        every.className='dx-all-branches';
        every.textContent='Todas';
        every.setAttribute('aria-pressed',String(allSelected));
        const applyButton=makeButton('apply',()=>onApply([...draft.names]));
        applyButton.className='dx-compare-apply';
        applyButton.textContent='Aplicar';
        applyButton.disabled=!draft.names.size;
        desired=[...branches,every,applyButton];
      }else{
        const allSelected=choices.every(branchChecked);
        const branches=choices.map((link,index)=>{
          const button=makeButton(index,()=>select([link]));
          button.textContent=branchLabel(link);
          button.setAttribute('aria-pressed',String(!allSelected&&branchChecked(link)));
          return button;
        });
        const every=makeButton('all',()=>select(choices));
        every.className='dx-all-branches';
        every.textContent='Todas';
        every.setAttribute('aria-pressed',String(allSelected));
        desired=[...branches,every];
      }
      for(const child of [...slot.children])if(!desired.includes(child))child.remove();
      desired.forEach((child,index)=>{
        if(slot.children[index]!==child)slot.insertBefore(child,slot.children[index]||null);
      });
    }
    const observer=new MutationObserver(render);
    observer.observe(native,{subtree:true,childList:true,attributes:true,characterData:true});
    native.hidden=true;
    const refresh=setInterval(render,600);
    render();
    return ()=>{
      observer.disconnect();
      clearInterval(refresh);
      popup?.classList.remove('dx-native-picker');
      native.hidden=false;
    };
  }
  function attach(row,s){
    const host=row.parentElement;
    const panel=document.createElement('div');
    panel.className='qdx';
    panel.hidden=true;
    row.after(panel);
    const page=host.parentElement;
    const date=row.firstElementChild;
    const welcome=[...page.children].find(child=>child.querySelector('[ng-bind="User.UserEmail"]'));
    const controls=[
      [date,'date'],
      [welcome?.querySelector('.home-dash-seletor-filiais'),'branches'],
      [welcome?.querySelector('.home-cloudia-btn-width'),'ai']
    ].filter(([control])=>control).map(([control,slot])=>{
      const marker=document.createComment('qook-'+slot);
      control.before(marker);
      return {control,slot,marker};
    });
    let releaseBranches;
    const restore=()=>{
      releaseBranches?.();
      releaseBranches=null;
      controls.forEach(({control,marker})=>{
        control.classList.remove('dx-native-ai');
        marker.after(control);
      });
    };
    let frame,focusSelector,forecastValue=null,forecastStatus='Calculando…';
    let projectionRevision=0,projectionSnapshot='',wasLoading=false;
    let branchLabels=controls.some(control=>control.slot==='branches')?null:[];
    let yearly=null,yearlyKey='';
    const drawCharts=()=>{
      const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Belem'}).format(new Date());
      for(const chart of panel.querySelectorAll('[data-sales-chart]')){
        const mode=chart.dataset.salesChart;
        const projection=dashboardDate(s)===today?forecastValue:null;
        const points=chartPoints(s,mode,projection,yearly);
        const weekly=mode==='day'&&dailyGrouping==='weekday';
        chart.innerHTML=graph(weekly?weekdayTotals(points,dashboardDate(s)):points,weekly?'weekday':mode,projection?.period,chartMonth(s,'short'));
        if(mode==='day')for(const button of chart.previousElementSibling.querySelectorAll('[data-day-group]')){
          button.setAttribute('aria-pressed',String(button.dataset.dayGroup===dailyGrouping));
        }
      }
    };
    const paintForecast=(result=forecastValue,status=forecastStatus)=>{
      forecastValue=result;
      forecastStatus=status;
      drawCharts();
      for(const card of panel.querySelectorAll('[data-forecast]')){
        const value=result?.[card.dataset.forecast];
        card.querySelector('strong').textContent=value==null?'—':money(value/100);
        const cutoff=card.querySelector('strong:last-child');
        cutoff.textContent=value==null?'—':card.dataset.forecast==='month'
          ?dashboardDate(s).slice(-2):result.cutoff?.replace(':','h')??'—';
        card.title=value==null?status:result.period||'';
      }
      for(const card of panel.querySelectorAll('[data-projection-progress]')){
        if(card.closest('.dx-compare'))continue;
        const period=card.dataset.projectionProgress;
        const projected=result?.[period];
        const raw=period==='day'?s.VL_VNDHJ:s.VL_VNDMES;
        const actual=raw==null||String(raw).trim()===''?NaN:salesNumber(raw)*100;
        paintActualMetric(card,actual,projected);
      }
    };
    const forecast=experimentalForecast.create(signal,paintForecast);
    const refreshForecast=()=>{
      if(original||tab!==0||payment!==null||panel.hidden||!row.isConnected||
        !s.DashPermissao||s.LoadingChart||branchLabels===null)return;
      if(branchLabels.length===0&&controls.some(control=>control.slot==='branches')){
        paintForecast(null,'Selecione uma filial');
        return;
      }
      const reference=dashboardDate(s);
      const key=JSON.stringify([reference.slice(0,4),branchLabels,new Date().toISOString().slice(0,10)]);
      if(key!==yearlyKey){
        yearlyKey=key;
        yearly=null;
        drawCharts();
        experimentalForecast.annual(reference,branchLabels).then(result=>{
          if(signal.aborted||yearlyKey!==key||!panel.isConnected)return;
          yearly=result;
          drawCharts();
        }).catch(error=>{
          if(!signal.aborted&&yearlyKey===key)console.warn('[Qook Média anual]',error.message);
        });
      }
      forecast.refresh(s.RS?.DataRef,branchLabels,projectionRevision,projectionSnapshot);
    };
    const loading=document.createElement('div');
    loading.className='dx-loading';
    loading.setAttribute('role','status');
    loading.textContent='Atualizando dados…';
    const comparison=branchComparison.create(signal,{chartFrame,chartPoint,card,metricPair,actualMetric,paintActualMetric,salesLabels,valueSwap});
    const purchases=createPurchases(signal);
    const refreshPurchases=()=>{
      const slot=panel.querySelector('[data-purchases]');
      if(!slot||s.LoadingChart||branchLabels===null)return;
      if(!branchLabels.length&&controls.some(control=>control.slot==='branches')){
        slot.textContent='Selecione uma filial.';
        return;
      }
      if(purchases.node.parentNode!==slot)slot.append(purchases.node);
      void purchases.show(dashboardDate(s),branchLabels);
    };
    const compareDraft={names:null,applied:[]};
    const refreshComparison=()=>{
      if(tab===3&&!original&&!panel.hidden&&!s.LoadingChart&&branchLabels!==null){
        comparison.show(dashboardDate(s),compareDraft.applied);
      }
    };
    let previousPeriod,previousTab=null;
    function render(){
      frame=0;
      if(tab!==3){compareDraft.names=null;compareDraft.applied=[];}
      if(!original&&s.DashPermissao&&(s.LoadingChart||s.VL_VNDHJ==null)){
        if(!panel.hidden&&host.classList.contains('qdx-active')){
          panel.setAttribute('aria-busy','true');
          if(!loading.isConnected)panel.append(loading);
        }
        return;
      }
      panel.removeAttribute('aria-busy');
      loading.remove();
      restore();
      welcome?.classList.remove('dx-hide');
      host.classList.remove('qdx-active');
      panel.hidden=true;
      if(!s.DashPermissao)return;
      try{
        const period={month:chartMonth(s,'long'),year:dashboardDate(s).slice(0,4)};
        const direction=previousTab===null||previousTab===tab?'':tab>previousTab?' next':' prev';
        const body=original?'':payment===null
          ?`<div class="dx-tab-content${direction}">${tab===3?'<div data-branch-comparison></div>':`<div class="dx-grid">${view(s,period,previousPeriod)}</div>`}</div>`
          :paymentDetail(payments(s.ChartFormaPagamento).groups[payment]);
        if(!original&&payment===null){previousTab=tab;previousPeriod=period;}
        panel.innerHTML=`<header><div><button type="button" class="dx-dashboard-audit-link" data-dashboard-audit title="Abrir auditor">QOOK DASHBOARD</button><h2>${escape([s.CompanyName,s.BranchName].filter(Boolean).join(' · ')||'Resumo da operação')}</h2></div>
          <div class="dx-controls">${original?'':'<div data-slot="date"></div><div data-slot="ai"></div>'}
          <button data-toggle>${original?'Voltar ao Experimental':'Visão Cloudfy'}</button></div></header>`+
          (original?'':`<div class="dx-branches" role="group" aria-label="Filiais"></div><div data-slot="branches"></div><nav>${tabs.map((t,i)=>`<button data-tab="${i}" aria-pressed="${tab===i&&payment===null}">${t}</button>`).join('')}</nav>${body}`);
        if(!original){
          for(const {control,slot} of controls){
            const target=panel.querySelector('[data-slot="'+slot+'"]');
            target.append(control);
            if(slot==='branches')releaseBranches=mountBranches(control,panel.querySelector('.dx-branches'),labels=>{
              if(JSON.stringify(branchLabels)===JSON.stringify(labels))return;
              branchLabels=labels;
              forecast.invalidate();
              refreshForecast();
              refreshComparison();
              refreshPurchases();
            },tab===3?compareDraft:null,labels=>{
              compareDraft.applied=labels;
              refreshComparison();
            });
            if(slot==='ai'){
              const action=control.matches('button,a[ng-click],.md-btn')?control:control.querySelector('button,a[ng-click],.md-btn');
              if(action){
                const button=document.createElement('button');
                button.type='button';
                button.className='dx-ai';
                button.textContent='Pergunte para a Claud.IA';
                button.addEventListener('click',()=>action.click());
                target.append(button);
                control.classList.add('dx-native-ai');
              }
            }
          }
          welcome?.classList.add('dx-hide');
          host.classList.add('qdx-active');
        }
        panel.hidden=false;
        refreshPurchases();
        const comparisonSlot=panel.querySelector('[data-branch-comparison]');
        if(comparisonSlot){
          comparisonSlot.append(comparison.node);
          refreshComparison();
        }
        const nav=panel.querySelector('nav'), activeTab=nav?.querySelector('[aria-pressed="true"]');
        if(activeTab&&nav.scrollWidth>nav.clientWidth){
          const x=activeTab.getBoundingClientRect().left-nav.getBoundingClientRect().left+nav.scrollLeft;
          nav.scrollTo({left:Math.max(0,x-(nav.clientWidth-activeTab.offsetWidth)/2),
            behavior:direction&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'});
        }
        paintForecast();
        refreshForecast();
        const track=panel.querySelector('.dx-rank-track');
        if(track){
          track.scrollLeft=rankSlide*track.clientWidth;
          track.addEventListener('scrollend',()=>{
            if(!track.clientWidth)return;
            setRank(Math.round(track.scrollLeft/track.clientWidth));
          });
        }
        if(focusSelector)panel.querySelector(focusSelector)?.focus({preventScroll:true});
        focusSelector=null;
      }catch(error){restore();welcome?.classList.remove('dx-hide');host.classList.remove('qdx-active');console.error('[Qook Dashboard]',error);}
    }
    function setRank(index){
      rankSlide=index;
      const day=panel.querySelector('[data-period="0"]');
      if(day)day.disabled=index===1;
      if(index===1&&!month){
        month=true;
        focusSelector='[data-rank="1"]';
        schedule();
      }
      panel.querySelectorAll('[data-rank]').forEach(button=>
        button.setAttribute('aria-pressed',String(Number(button.dataset.rank)===index)));
    }
    let activeTip;
    function hideChartTip(){
      if(activeTip?.matches(':popover-open'))activeTip.hidePopover();
      activeTip=null;
    }
    function showChartTip(point){
      const tip=point.querySelector('.dx-chart-tooltip');
      if(!tip?.showPopover||tip===activeTip)return;
      hideChartTip();
      tip.showPopover();
      activeTip=tip;
      const slot=point.getBoundingClientRect(), box=tip.getBoundingClientRect();
      tip.style.left=Math.max(8,Math.min(innerWidth-box.width-8,slot.left+(slot.width-box.width)/2))+'px';
      tip.style.top=Math.max(8,slot.top-box.height-12)+'px';
    }
    panel.addEventListener('pointerover',event=>{
      const point=event.target.closest('[data-chart-point]');
      if(point&&event.pointerType!=='touch')showChartTip(point);
    });
    panel.addEventListener('pointerout',event=>{
      const point=event.target.closest('[data-chart-point]');
      if(point&&!point.contains(event.relatedTarget))hideChartTip();
    });
    panel.addEventListener('focusin',event=>{
      if(event.target.matches('[data-chart-point]:focus-visible'))showChartTip(event.target);
    });
    panel.addEventListener('focusout',hideChartTip);
    window.addEventListener('scroll',hideChartTip,true);
    window.addEventListener('resize',hideChartTip);
    panel.addEventListener('mousedown',event=>{
      if(event.target.closest('.dx-bars'))event.preventDefault();
    });
    panel.onclick=e=>{
      const button=e.target.closest('button');
      if(button?.hasAttribute('data-dashboard-audit')){comparison.openAudit();return;}
      if(!button||button.closest('[data-slot]')||panel.hasAttribute('aria-busy')&&!button.hasAttribute('data-toggle'))return;
      const {dataset}=button;
      if(dataset.dayGroup){dailyGrouping=dataset.dayGroup;drawCharts();return;}
      if('toggle' in dataset){original=!original;if(original)forecast.invalidate();syncNativeLoading();focusSelector='[data-toggle]';}
      else if('rank' in dataset){
        const track=panel.querySelector('.dx-rank-track');
        const index=Number(dataset.rank);
        if(index===1&&!month){
          setRank(index);
          return;
        }
        setRank(index);
        track.scrollTo({left:index*track.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
        return;
      }
      else if('clientsPeriod' in dataset){
        clientsMonth=dataset.clientsPeriod==='1';
        focusSelector=`[data-clients-period="${dataset.clientsPeriod}"]`;
      }
      else if('cmc' in dataset){tab=tabs.indexOf('Compras e CMC');focusSelector=`[data-tab="${tab}"]`;}
      else if('period' in dataset){month=!!Number(dataset.period);focusSelector=`[data-period="${dataset.period}"]`;}
      else if('payment' in dataset){payment=Number(dataset.payment);focusSelector='[data-payment-back]';}
      else if('paymentBack' in dataset){focusSelector=`[data-payment="${payment}"]`;payment=null;}
      else if('tab' in dataset){tab=Number(dataset.tab);payment=null;focusSelector=`[data-tab="${tab}"]`;}
      else return;
      schedule();
    };
    function schedule(){if(!frame)frame=requestAnimationFrame(render);}
    const unwatch=s.$watchGroup(('LoadingChart DashPermissao RS.DataRef BranchName CompanyName VL_VNDHJ IT_CLIHJ VL_TMEDHJ VL_VNDMES VL_VNDMED IT_CLIMES VL_TMEDMES IT_CMDABERTAS VL_CMDABERTAS ChartVendaHora ChartVendaDiaria ChartFormaPagamento ChartGrupoProduto ChartCompras TotalProd TotalProdDia TotalVendedor TotalVendedorDia').split(' '),()=>{
      if(s.LoadingChart)wasLoading=true;
      else{
        const hourly=series(s.ChartVendaHora).find(item=>item.Color==='orange');
        const snapshot=JSON.stringify([s.RS?.DataRef,s.BranchName,s.CompanyName,s.VL_VNDHJ,s.VL_VNDMES,hourly?.DataX,hourly?.DataY]);
        if(wasLoading||snapshot!==projectionSnapshot)projectionRevision++;
        wasLoading=false;
        projectionSnapshot=snapshot;
      }
      schedule();
    });
    schedule();
    return ()=>{comparison.closeAudit();hideChartTip();window.removeEventListener('scroll',hideChartTip,true);window.removeEventListener('resize',hideChartTip);
      unwatch();forecast.invalidate();cancelAnimationFrame(frame);restore();controls.forEach(({marker})=>marker.remove());panel.remove();welcome?.classList.remove('dx-hide');host.classList.remove('qdx-active');};
  }
  let nativeRoot,nativeObserver;
  function syncNativeLoading(){
    if(!nativeRoot)return;
    nativeRoot.classList.toggle('dx-experimental-view',!original);
    if(original)return;
    const isLoading=text=>/^carregando dashboards\s*(?:\.{3}|…)?$/i.test(text.trim());
    const walker=document.createTreeWalker(nativeRoot,NodeFilter.SHOW_TEXT);
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      if(!isLoading(node.nodeValue))continue;
      let box=node.parentElement;
      if(box.closest('.qdx,script,style'))continue;
      while(box.parentElement!==nativeRoot&&!box.parentElement.querySelector('.qdx,.home-cards-topo')&&
        isLoading(box.parentElement.textContent))box=box.parentElement;
      box.classList.add('dx-native-loading');
    }
  }
  function releaseNativeLoading(){
    nativeObserver?.disconnect();
    nativeRoot?.classList.remove('dx-experimental-view');
    nativeRoot?.querySelectorAll('.dx-native-loading').forEach(box=>box.classList.remove('dx-native-loading'));
    nativeRoot=null;
  }
  function discover(){
    const root=document.querySelector('#page_content_inner');
    if(root!==nativeRoot){
      releaseNativeLoading();
      if(root){
        nativeRoot=root;
        nativeObserver=new MutationObserver(records=>{
          if(records.some(record=>!record.target.parentElement?.closest('.qdx')&&!record.target.closest?.('.qdx')))syncNativeLoading();
        });
        nativeObserver.observe(root,{subtree:true,childList:true,characterData:true});
        syncNativeLoading();
      }
    }
    if(top?.isConnected)return;
    dispose?.(); dispose=top=null;
    const row=document.querySelector('#page_content_inner .home-cards-topo');
    if(!row)return;
    let s=window.angular?.element(row)?.scope?.();
    while(s&&!Object.hasOwn(s,'DashPermissao'))s=s.$parent;
    if(!s?.$watchGroup)return;
    dispose=attach(row,s);top=row;
  }
  onExit(()=>{dispose?.();releaseNativeLoading();});
  every(discover,900);
  discover();
});
});
});
})();

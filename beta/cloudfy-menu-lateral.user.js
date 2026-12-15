// ==UserScript==
// @name         Cloudfy — Menu lateral [Beta]
// @namespace    qook.cloudfy.beta
// @version      0.2.0
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-menu-lateral.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-menu-lateral.user.js
// ==/UserScript==

// Qook Tools · somente um canal executa em cada página.
((runTool) => {
  'use strict';
  const meta = GM_info.script;
  const id = 'cloudfy-menu-lateral';
  const channel = meta.namespace.endsWith('.beta') ? 'beta' : 'scripts';
  const root = document.documentElement;
  const marker = 'data-qook-' + id;
  const report = () => document.dispatchEvent(new CustomEvent('qook:version', {
    detail: JSON.stringify({ id, channel, version: meta.version, active: root.getAttribute(marker) === channel })
  }));
  document.addEventListener('qook:inventory', report);
  report();
  const preferred = localStorage.getItem('qook.channel.' + id);
  function start() {
    if (root.hasAttribute(marker)) return;
    root.setAttribute(marker, channel);
    report();
    runTool();
  }
  if (preferred && preferred !== channel) setTimeout(start, 750);
  else start();

})(() => {
  'use strict';
  const selector = '#sidebar_main .menu_section > ul > li';
  const direct = (n, tag) => n.querySelector(':scope > '+tag);
  const css = document.createElement('style');
  css.textContent = `
    #sidebar_main .menu_section > ul > li.qm-fly > ul {display:none!important}
    #sidebar_main .menu_section > ul > li.qm-fly > a:after {content:"›"!important;transform:none!important;font:22px/20px Arial!important;color:#78909c}
    #sidebar_main .menu_section > ul > li.qm-open > a {background:#edf3f6!important;box-shadow:inset 3px 0 #607d8b;color:#294853!important}
    #qt-flyout {position:fixed;z-index:1100;display:flex;flex-direction:column;box-sizing:border-box;background:white;color:#37474f;border:1px solid #dce2e5;border-radius:5px;box-shadow:0 6px 24px #172e4026;font:15px/1.45 Roboto,"Segoe UI",Arial,sans-serif;overflow:hidden;animation:qt-arrive 155ms ease-out}
    #qt-flyout header {display:flex;align-items:center;justify-content:space-between;padding:13px 18px 13px 24px;font-size:17px;font-weight:600;background:#101010;color:#fff;border-bottom:1px solid #e3e7e9}
    #qt-flyout button {cursor:pointer;font:inherit;color:inherit;background:transparent;border:0;text-align:left;box-sizing:border-box;border-radius:3px}
    #qt-flyout header button {font:23px/30px Arial;width:32px;text-align:center;color:#fff}
    #qt-flyout .qt-scroll {overflow:auto;overscroll-behavior:contain;padding:18px 20px 22px}
    #qt-flyout .qt-cols {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}
    #qt-flyout .qt-one {grid-template-columns:minmax(0,1fr)}
    #qt-flyout .qt-cols button {display:block;padding:9px 12px;width:100%;overflow-wrap:anywhere}
    #qt-flyout button[aria-current] {color:#c83232;font-weight:500}
    #qt-flyout button:hover,#qt-flyout button:focus-visible {background:#eaf2f6;color:#154e70}
    #qt-flyout button:focus-visible {outline:2px solid #3580ac}
    #qt-flyout .qt-group {margin:16px 0 5px;padding:8px 12px;background:#101010;color:white;border-radius:3px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.25px}
    #qt-flyout .qt-group:first-child {margin-top:0}
    #qt-flyout button,#sidebar_main .menu_section>ul>li.qm-fly>a {transition:background-color .14s,color .14s,box-shadow .14s}
    #qt-flyout .qt-cols button {margin:2px 0}
    #qt-flyout header button:hover {background:#333;color:white}
    #qt-flyout .qt-cols>div {min-width:0}
    @keyframes qt-arrive {from{opacity:0;transform:translateX(-9px)}to{opacity:1;transform:translateX(0)}}
    @media(prefers-reduced-motion:reduce){
      #qt-flyout,#qt-flyout button,#sidebar_main .menu_section>ul>li.qm-fly>a {animation:none;transition:none}
    }
  `;
  document.head.append(css);
  const panel = document.createElement('nav');
  panel.id='qt-flyout';
  let current, timer, frame;
  const label = a => (a.querySelector('.menu_title') || a).textContent.trim();
  function rows(ul,depth=0) {
    const result=[];
    for(const li of ul.children) {
      if(li.tagName!=='LI'||li.matches('[hidden],.ng-hide,.uk-hidden,.disabled,.submenu-title,[aria-hidden=true]')||getComputedStyle(li).display==='none') continue;
      if(li.classList.contains('menu_subtitle')) {
        result.push({heading:true,text:li.textContent.trim(),depth});
        continue;
      }
      const a=direct(li,'a');
      if(!a || a.matches('[hidden],.ng-hide,.uk-hidden,.disabled,[aria-disabled=true]') || getComputedStyle(a).display==='none'||!label(a)) continue;
      const child=direct(li,'ul');
      const nested=child?rows(child,depth+1):[];
      if(nested.length) result.push({heading:true,text:label(a),depth},...nested);
      else if(!a.getAttribute('ng-click')?.includes('submenuToggle')) result.push({a,text:label(a),depth});
    }
    return result;
  }
  function split(items,wide) {
    if(!wide || items.length<7) return [items];
    let cut=0;
    for(let i=1;i<items.length;i++) {
      if(items[i].depth || items[i-1].heading) continue;
      if(Math.abs(items.length/2-i)<Math.abs(items.length/2-cut)) cut=i;
    }
    return cut?[items.slice(0,cut),items.slice(cut)]:[items];
  }
  function close(restore=false) {
    clearTimeout(timer);
    if(!current) return;
    const trigger=direct(current,'a');
    current.classList.remove('qm-open');
    trigger?.setAttribute('aria-expanded','false');
    current=null;
    panel.remove();
    panel.replaceChildren();
    if(restore) trigger?.focus({preventScroll:true});
  }
  function position() {
    if(!current) return;
    const box=current.getBoundingClientRect();
    if(!current.isConnected || box.right<5 || box.bottom<0 || box.top>=innerHeight) return close();
    const top=Math.max(10,document.querySelector('#header_main')?.getBoundingClientRect().bottom || 0,
      document.querySelector('#page_heading')?.getBoundingClientRect().bottom || 0);
    const floor=top>innerHeight-200?10:top+8;
    panel.style.left=box.right+8+'px';
    panel.style.maxHeight=innerHeight-floor-14+'px';
    panel.style.top=Math.max(floor,Math.min(box.top-12,innerHeight-panel.offsetHeight-14))+'px';
  }
  function open(li,focus=false) {
    const anchor=direct(li,'a'), list=direct(li,'ul');
    if(!anchor||!list) return false;
    const items=rows(list);
    if(!items.some(r=>r.a)) return false;
    const space=innerWidth-li.getBoundingClientRect().right-22;
    if(space<290) return false;
    close();
    current=li;
    li.classList.add('qm-open');
    anchor.setAttribute('aria-expanded','true');
    panel.setAttribute('aria-label',label(anchor));
    const header=document.createElement('header');
    header.textContent=label(anchor);
    const dismiss=document.createElement('button');
    dismiss.type='button';dismiss.textContent='×';dismiss.setAttribute('aria-label','Fechar menu');
    dismiss.onclick=()=>close(true);
    header.append(dismiss);
    const scroll=document.createElement('div'), cols=document.createElement('div');
    const groups=split(items,space>=610);
    panel.style.width=Math.min(space,groups.length===1?410:830)+'px';
    scroll.className='qt-scroll';
    cols.className='qt-cols'+(groups.length===1?' qt-one':'');
    for(const group of groups) {
      const col=document.createElement('div');
      for(const {a,text,depth} of group) {
        const item=document.createElement(a?'button':'div');
        item.textContent=text;
        item.style.paddingLeft=12+Math.min(depth,5)*14+'px';
        if(a) {
          item.type='button';
          if(a.parentElement.classList.contains('act_item') || (a.hash && a.hash===location.hash)) item.setAttribute('aria-current','page');
          item.onclick=()=>{
            const valid=li.contains(a)&&a.isConnected&&rows(list).some(r=>r.a===a);
            close();
            if(valid) a.click();
          };
        } else item.className='qt-group';
        col.append(item);
      }
      cols.append(col);
    }
    scroll.append(cols);
    panel.append(header,scroll);
    document.body.append(panel);
    position();
    if(focus) cols.querySelector('button')?.focus();
    return true;
  }
  const triggerFor=e=>e.target.closest?.(selector+'.qm-fly > a')?.parentElement;
  document.addEventListener('click',e=>{
    const li=triggerFor(e);
    if(!li||!e.isTrusted||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey) return;
    clearTimeout(timer);
    if(current===li) {
      if(e.detail===0) panel.querySelector('.qt-cols button')?.focus();
    }
    else if(!open(li,e.detail===0)) return;
    e.preventDefault(); e.stopImmediatePropagation();
  },true);
  document.addEventListener('pointerdown',e=>{
    clearTimeout(timer);
    if(current&&!panel.contains(e.target)&&!triggerFor(e)) close();
  },true);
  // Um intervalo curto evita abrir categorias durante a passagem pela barra.
  const leave = () => {
    clearTimeout(timer);
    if(current) timer=setTimeout(()=>close(),340);
  };
  document.addEventListener('pointerover',e=>{
    if(e.pointerType!=='mouse') return;
    if(panel.contains(e.target)) { clearTimeout(timer); return; }
    const li=triggerFor(e);
    if(!li || li.contains(e.relatedTarget)) return;
    clearTimeout(timer);
    if(li!==current) timer=setTimeout(()=>{
      if(li.isConnected && li.matches('.qm-fly:hover')) open(li);
    },current?190:115);
  });
  document.addEventListener('pointerout',e=>{
    if(e.pointerType!=='mouse') return;
    const area=panel.contains(e.target)?panel:triggerFor(e);
    if(area && !area.contains(e.relatedTarget)) leave();
  });
  window.addEventListener('blur',()=>close());
  document.addEventListener('keydown',e=>{
    const li=triggerFor(e);
    if(li && e.key==='ArrowRight' && open(li,true)) e.preventDefault();
    if(!current) return;
    if(e.key==='Escape'||(panel.contains(e.target)&&e.key==='ArrowLeft')){
      e.preventDefault();e.stopPropagation();close(true);
    } else if(panel.contains(e.target)&&['ArrowUp','ArrowDown'].includes(e.key)){
      const links=[...panel.querySelectorAll('button')],i=links.indexOf(e.target);
      e.preventDefault(); links[(i+links.length+(e.key==='ArrowUp'?-1:1))%links.length].focus();
    }
  },true);
  document.addEventListener('focusin',e=>{
    if(current&&!current.contains(e.target)&&!panel.contains(e.target)) close();
  });
  function sync() {
    const nodes=document.querySelectorAll(selector);
    const width=nodes[0]?.getBoundingClientRect().right || 0;
    const enabled=!document.body.classList.contains("sidebar_mini") && innerWidth>=760 && innerWidth-width>=312;
    for(const li of nodes) {
      const a=direct(li,'a'), ul=direct(li,'ul');
      const active=Boolean(enabled&&ul?.querySelector('a')&&a?.getAttribute('ng-click')?.includes('submenuToggle'));
      li.classList.toggle('qm-fly',active);
      if(active) a.setAttribute('aria-expanded',String(current===li));
      else if(a?.hasAttribute('data-qt-trigger')) a.removeAttribute('aria-expanded');
      a?.toggleAttribute('data-qt-trigger',active);
    }
    if(current&&!current.matches('.qm-fly')) close();
    if(current) position();
  }
  function schedule(){
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(sync);
  }
  const observer=new MutationObserver(changes=>{
    if(changes.some(c=>c.target.closest?.('#sidebar_main')||[...c.addedNodes,...c.removedNodes].some(n=>n.nodeType===1&&(n.id==='sidebar_main'||n.querySelector('#sidebar_main'))))){
      if(current) close();
      schedule();
    }
  });
  observer.observe(document.body,{childList:true,subtree:true});
  window.addEventListener('resize',()=>{close();schedule();});
  window.addEventListener('hashchange',()=>close());
  document.addEventListener('scroll',e=>{if(current&&!panel.contains(e.target)) position();},true);
  sync();
});

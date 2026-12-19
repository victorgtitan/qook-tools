// ==UserScript==
// @name         Cloudfy — Menu lateral [Beta]
// @namespace    qook.cloudfy.beta
// @version      0.3.2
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
  // O Menu lateral externo 1.9.8 anexa a folha completa antes de registrar
  // seus eventos. O Painel Clean sozinho não usa estes dois seletores.
  function externalMenu(node) {
    if (node.nodeName !== 'STYLE') return false;
    const style=node.textContent;
    return style.includes('#sidebar_main ul.qm-fly:popover-open') &&
      style.includes('#sidebar_main ul.qm-park:not(:popover-open)');
  }
  if ([...document.head.querySelectorAll('style')].some(externalMenu)) return;

  const controller=new AbortController();
  const {signal}=controller;
  const capture={capture:true,signal};
  const originals=new WeakMap();
  const selector = '#sidebar_main .menu_section > ul > li';
  const direct = (n, tag) => n.querySelector(':scope > '+tag);
  const css = document.createElement('style');
  css.textContent = `
    #sidebar_main .menu_section.qm-ready>ul>li>a {
      display:flex;align-items:center;gap:11px;margin:2px 8px;padding:9px 12px;
      min-height:40px;box-sizing:border-box;border-radius:6px;color:#34434b;
      font:500 14px/20px Roboto,"Segoe UI",Arial,sans-serif;transition:background-color .14s,color .14s;
    }
    #sidebar_main .qm-ready>ul>li>a .menu_icon {float:none;width:21px;margin:0;flex:none;line-height:1}
    #sidebar_main .qm-ready>ul>li>a .menu_icon i {font-size:20px;color:inherit;vertical-align:middle}
    #sidebar_main .qm-ready>ul>li>a .menu_title {padding:0;margin:0;white-space:normal;overflow-wrap:anywhere}
    #sidebar_main .qm-ready>ul>li.qm-fly>ul {display:none!important}
    #sidebar_main .qm-ready>ul>li.qm-fly>a:after {
      content:""!important;position:static!important;width:6px;height:6px;border:solid currentColor;
      border-width:1.5px 1.5px 0 0;transform:rotate(45deg)!important;margin:0 2px 0 auto;opacity:.65;flex:none;
    }
    #sidebar_main .qm-ready>ul>li.qm-active>a {box-shadow:inset 3px 0 var(--qm-theme,#607d8b);background:#edf3f5;color:#254d61}
    #sidebar_main .qm-ready>ul>li>a:hover {background:#f0f3f5}
    #sidebar_main .qm-ready>ul>li.qm-open>a {background:var(--qm-theme,#607d8b)!important;color:var(--qm-text,#fff)!important}
    #sidebar_main .qm-ready>ul>li.qm-open>a span,#sidebar_main .qm-ready>ul>li.qm-open>a i {color:inherit!important}
    #qt-flyout {position:fixed;z-index:1100;display:flex;flex-direction:column;box-sizing:border-box;
      background:#fff;color:#263941;border:1px solid #d7dfe2;border-radius:10px;
      box-shadow:0 12px 36px #142d4030,0 2px 6px #142d4012;overflow:hidden;
      font:14px/1.42 Roboto,"Segoe UI",Arial,sans-serif;animation:qt-arrive .14s ease-out}
    #qt-flyout * {box-sizing:border-box}
    #qt-flyout header {display:flex;align-items:center;gap:14px;padding:10px 12px 10px 20px;
      background:var(--qm-theme,#607d8b);color:var(--qm-text,#fff);min-height:54px;font-size:16px;font-weight:600}
    #qt-flyout button {cursor:pointer;font:inherit;color:inherit;background:transparent;border:0;
      text-align:left;border-radius:5px;transition:background-color .12s,color .12s}
    #qt-flyout header button {margin-left:auto;font:22px/32px Arial;width:32px;padding:0;text-align:center}
    #qt-flyout header button:hover {background:#ffffff24}
    #qt-flyout .qt-search {display:flex;align-items:center;gap:10px;margin:14px 18px 0;
      background:#f6f8f9;border:1px solid #dce4e7;border-radius:6px;padding:0 12px;color:#627984}
    #qt-flyout .qt-search:focus-within {border-color:#427c98;box-shadow:0 0 0 2px #427c9820}
    #qt-flyout .qt-search input {width:100%;min-width:0;height:36px;outline:none;border:none;
      background:transparent;font:inherit;color:#233942;padding:0;box-shadow:none}
    #qt-flyout .qt-search i {font-size:19px;color:inherit}
    #qt-flyout .qt-scroll {overflow:auto;overscroll-behavior:contain;padding:12px;min-height:0}
    #qt-flyout .qt-cols {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    #qt-flyout .qt-one {grid-template-columns:minmax(0,1fr)}
    #qt-flyout .qt-cols>div {min-width:0}
    #qt-flyout .qt-cols>div+div {border-left:1px solid #e4eaed;padding-left:12px}
    #qt-flyout .qt-cols button {display:flex;align-items:center;gap:8px;width:100%;padding:8px 11px;
      min-height:36px;overflow-wrap:anywhere;white-space:normal}
    #qt-flyout button[aria-current] {color:#205674;background:#e8f2f7;font-weight:600}
    #qt-flyout button[aria-current]:after {content:"";margin-left:auto;background:var(--qm-theme,currentColor);
      height:6px;width:6px;flex:none;border-radius:50%}
    #qt-flyout .qt-cols button:is(:hover,:focus-visible) {background:#edf2f4;color:#123e55}
    #qt-flyout button:focus-visible,#sidebar_main .qm-ready>ul>li>a:focus-visible {outline:2px solid #5294b5;outline-offset:-2px}
    #qt-flyout .qt-group {display:flex;align-items:center;gap:10px;margin:12px 0 3px;
      padding:6px 11px;font-size:11px;font-weight:700;letter-spacing:.065em;text-transform:uppercase;color:#161d21}
    #qt-flyout .qt-group:after {content:"";height:1px;background:#e0e6e9;flex:1}
    #qt-flyout .qt-group:first-child {margin-top:0}
    #qt-flyout .qt-empty {padding:12px;color:#536a76}
    @keyframes qt-arrive {from{opacity:0;transform:translateX(-6px)}to{opacity:1;transform:none}}
    @media(prefers-reduced-motion:reduce){
      #qt-flyout,#qt-flyout button,#sidebar_main .qm-ready>ul>li>a {animation:none;transition:none}
    }
  `;
  document.head.append(css);
  const panel = document.createElement('nav');
  panel.id='qt-flyout';
  let current, frame;
  const label = a => (a.querySelector('.menu_title') || a).textContent.trim();
  function rows(ul,depth=0) {
    const result=[];
    for(const li of ul.children) {
      if(li.tagName!=='LI'||li.matches('[hidden],.ng-hide,.uk-hidden,.disabled,.submenu-title,[aria-hidden=true]')||getComputedStyle(li).display==='none') continue;
      if(li.classList.contains('menu_subtitle')) {
        result.push({heading:true,subtitle:true,text:li.textContent.trim(),depth});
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
  const isActive=a=>a.parentElement.classList.contains('act_item') ||
    Boolean(a.hash && a.hash!=='#' && a.hash===location.hash);
  const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function filterItems(items,term) {
    const words=normalize(term.trim()).split(/\s+/);
    const visible=new Set();
    let path=[];
    for(const item of items) {
      path=path.filter(h=>h.depth<item.depth || (h.subtitle && !item.subtitle && h.depth===item.depth));
      if(item.heading) {path.push(item);continue;}
      const text=normalize([...path,item].map(x=>x.text).join(' '));
      if(words.every(word=>text.includes(word))) {
        path.forEach(h=>visible.add(h));
        visible.add(item);
      }
    }
    return items.filter(item=>visible.has(item));
  }
  function split(items,wide) {
    if(!wide || items.length<7) return [items];
    let cut=0;
    for(let i=1;i<items.length;i++) {
      if(items[i].depth || items[i-1].heading) continue;
      if(!items[i].heading && items.slice(0,i).some(h=>h.subtitle && !h.depth)) continue;
      if(Math.abs(items.length/2-i)<Math.abs(items.length/2-cut)) cut=i;
    }
    return cut?[items.slice(0,cut),items.slice(cut)]:[items];
  }
  function close(restore=false) {
    if(!current) return;
    const trigger=direct(current,'a');
    current.classList.remove('qm-open');
    if(trigger?.hasAttribute('data-qt-trigger')) trigger.setAttribute('aria-expanded','false');
    trigger?.removeAttribute('aria-controls');
    current=null;
    panel.remove();
    panel.replaceChildren();
    if(restore) trigger?.focus({preventScroll:true});
  }
  // A engrenagem troca a classe app_theme_* e o fundo efetivo da barra.
  function syncTheme() {
    const header=document.querySelector('#header_main');
    if(!header) return;
    const color=getComputedStyle(header).backgroundColor;
    if(!color || color==='transparent' || color==='rgba(0, 0, 0, 0)') return;
    const [r,g,b]=color.match(/[0-9.]+/g)?.map(Number) || [];
    const text=(299*r+587*g+114*b)/1000>155?'#17252b':'#fff';
    document.body.style.setProperty('--qm-theme',color);
    document.body.style.setProperty('--qm-text',text);
  }
  function position() {
    if(!current) return;
    const box=current.getBoundingClientRect();
    if(!current.isConnected || box.right<5 || box.width===0 || box.bottom<0 || box.top>=innerHeight) return close();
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
    if(current===li) {
      if(focus) panel.querySelector('input,.qt-cols button')?.focus();
      return true;
    }
    const items=rows(list);
    if(!items.some(r=>r.a)) return false;
    const space=innerWidth-li.getBoundingClientRect().right-22;
    if(space<290) return false;
    close();
    syncTheme();
    current=li;
    li.classList.add('qm-open');
    anchor.setAttribute('aria-expanded','true');
    anchor.setAttribute('aria-controls',panel.id);
    panel.setAttribute('aria-label',label(anchor));
    const header=document.createElement('header');
    header.textContent=label(anchor);
    const dismiss=document.createElement('button');
    dismiss.type='button';dismiss.textContent='×';dismiss.setAttribute('aria-label','Fechar menu');
    dismiss.onclick=()=>close(true);
    header.append(dismiss);
    const scroll=document.createElement('div'), cols=document.createElement('div');
    const wide = space>=630 && items.filter(r=>r.a).length>=9;
    panel.style.width=Math.min(space,wide?730:385)+'px';
    scroll.className='qt-scroll';
    const search=items.filter(r=>r.a).length>=8 ? document.createElement('input') : null;
    panel.append(header);
    if(search) {
      const box=document.createElement('label');
      box.className='qt-search';
      const icon=document.createElement('i');
      icon.className='material-icons';
      icon.setAttribute('aria-hidden','true');
      icon.textContent='search';
      search.type='search';
      search.autocomplete='off';
      search.placeholder='Buscar em '+label(anchor);
      search.setAttribute('aria-label',search.placeholder);
      box.append(icon,search);
      panel.append(box);
      search.oninput=()=>render(search.value);
    }
    scroll.append(cols);
    panel.append(scroll);
    function render(term) {
      const visible=filterItems(items,term);
      const groups=split(visible,wide);
      cols.replaceChildren();
      cols.className='qt-cols'+(groups.length===1?' qt-one':'');
      scroll.scrollTop=0;
      if(!visible.length) {
        const empty=document.createElement('div');
        empty.className='qt-empty';
        empty.setAttribute('role','status');
        empty.textContent='Nenhuma opção encontrada nesta categoria.';
        cols.append(empty);
        return;
      }
      for(const group of groups) {
        const col=document.createElement('div');
        for(const {a,text,depth} of group) {
          const item=document.createElement(a?'button':'div');
          item.textContent=text;
          item.style.paddingLeft=11+Math.min(Math.max(0,depth-1),4)*12+'px';
          if(a) {
            item.type='button';
            if(isActive(a)) item.setAttribute('aria-current','page');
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
    }
    render('');
    document.body.append(panel);
    position();
    if(focus) (search || cols.querySelector('button'))?.focus();
    return true;
  }
  const triggerFor=e=>e.target.closest?.(selector+'.qm-fly > a')?.parentElement;
  document.addEventListener('click',e=>{
    const li=triggerFor(e);
    if(!li||!e.isTrusted||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey) return;
    if(current===li) close();
    else if(!open(li,e.detail===0)) return;
    e.preventDefault(); e.stopImmediatePropagation();
  },capture);
  document.addEventListener('pointerdown',e=>{
    if(current&&!panel.contains(e.target)&&!triggerFor(e)) close();
  },capture);
  window.addEventListener('blur',()=>close(),{signal});
  document.addEventListener('keydown',e=>{
    const li=triggerFor(e);
    if(li && e.key===' ') {
      e.preventDefault();e.stopPropagation();
      if(li===current) close(); else open(li,true);
      return;
    }
    if(!current) return;
    const inSearch=panel.contains(e.target) && e.target.tagName==='INPUT';
    if(e.isComposing) return;
    if(inSearch && e.key==='Enter') {
      e.preventDefault();e.stopPropagation();
      panel.querySelector('.qt-cols button')?.click();
      return;
    }
    if(inSearch && e.key==='Escape' && e.target.value) {
      e.preventDefault();e.stopPropagation();
      e.target.value='';e.target.oninput();
      return;
    }
    if(e.key==='Escape'||(!inSearch&&panel.contains(e.target)&&e.key==='ArrowLeft')){
      e.preventDefault();e.stopPropagation();close(true);
    } else if(panel.contains(e.target)&&['ArrowUp','ArrowDown'].includes(e.key)){
      const links=[...panel.querySelectorAll('input,.qt-cols button')],i=links.indexOf(e.target);
      if(!links.length) return;
      e.preventDefault();
      const up=e.key==='ArrowUp';
      links[i<0?(up?links.length-1:0):(i+links.length+(up?-1:1))%links.length].focus();
    }
  },capture);
  document.addEventListener('focusin',e=>{
    if(current&&!current.contains(e.target)&&!panel.contains(e.target)) close();
  },{signal});
  function sync() {
    syncTheme();
    const nodes=document.querySelectorAll(selector);
    const width=document.querySelector('#sidebar_main')?.getBoundingClientRect().right || 0;
    const enabled=!document.body.classList.contains("sidebar_mini") && innerWidth>=760 && innerWidth-width>=312;
    document.querySelectorAll('#sidebar_main .menu_section').forEach(section=>section.classList.toggle('qm-ready',enabled));
    for(const li of nodes) {
      const a=direct(li,'a'), ul=direct(li,'ul');
      const active=Boolean(enabled&&ul?.querySelector('a')&&a?.getAttribute('ng-click')?.includes('submenuToggle'));
      li.classList.toggle('qm-fly',active);
      li.classList.toggle('qm-active',enabled&&[...li.querySelectorAll('a')].some(isActive));
      if(active) {
        if(!originals.has(a)) originals.set(a,a.getAttribute('aria-expanded'));
        a.setAttribute('data-qt-trigger','');
        a.setAttribute('aria-expanded',String(current===li));
      } else restoreTrigger(a);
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
  const themeObserver=new MutationObserver(schedule);
  for(const node of [document.body,document.documentElement]) {
    themeObserver.observe(node,{attributes:true,attributeFilter:['class']});
  }
  window.addEventListener('resize',()=>{close();schedule();},{signal});
  window.addEventListener('hashchange',()=>{close();schedule();},{signal});
  document.addEventListener('scroll',e=>{if(current&&!panel.contains(e.target)) position();},capture);
  function restoreTrigger(a) {
    if(!a || !originals.has(a)) return;
    const before=originals.get(a);
    originals.delete(a);
    a.removeAttribute('data-qt-trigger');
    if(a.classList.contains('qm-open')) return;
    if(before===null) a.removeAttribute('aria-expanded');
    else a.setAttribute('aria-expanded',before);
  }
  // A ordem de execução dos dois userscripts pode variar. A troca vale até
  // recarregar, pois remover apenas o CSS externo não desliga seus eventos.
  const watchMenu=new MutationObserver(changes=>{
    if(!changes.some(c=>[...c.addedNodes].some(externalMenu))) return;
    watchMenu.disconnect();
    controller.abort();
    observer.disconnect();
    themeObserver.disconnect();
    cancelAnimationFrame(frame);
    close();
    css.remove();
    document.querySelectorAll('#sidebar_main .menu_section.qm-ready').forEach(s=>s.classList.remove('qm-ready'));
    for(const li of document.querySelectorAll(selector)) {
      li.classList.remove('qm-fly','qm-active','qm-open');
      restoreTrigger(direct(li,'a'));
    }
    document.body.style.removeProperty('--qm-theme');
    document.body.style.removeProperty('--qm-text');
  });
  watchMenu.observe(document.head,{childList:true});
  sync();
});

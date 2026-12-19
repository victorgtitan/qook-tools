// ==UserScript==
// @name         Qook Interface [Beta]
// @namespace    qook.cloudfy.beta
// @version      1.1.0
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-interface.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-interface.user.js
// ==/UserScript==

// Gerado por .github/interface.mjs. Edite os módulos de origem.
(() => {
  'use strict';
  const id = 'qook-interface';
  const channel = 'beta';
  const root = document.documentElement;
  const marker = 'data-qook-' + id;
  const report = () => document.dispatchEvent(new CustomEvent('qook:version', {
    detail: JSON.stringify({id,channel,version:GM_info.script.version,active:root.getAttribute(marker)===channel})
  }));
  document.addEventListener('qook:inventory',report);
  report();
  const preferred = localStorage.getItem('qook.channel.'+id);
  if (preferred && preferred!==channel) setTimeout(start,750);
  else start();

  function start() {
    if (root.hasAttribute(marker)) return;
    root.setAttribute(marker,channel);
    report();
    load();
  }

  // Compartilha os marcadores dos avulsos. Só a primeira cópia de cada função roda.
  function mount(legacyId,run) {
    const key = 'data-qook-'+legacyId;
    if (root.hasAttribute(key)) return;
    root.setAttribute(key,id);
    try { run(); }
    catch (error) {
      console.error('[Qook Interface]',legacyId,error);
    }
  }

  function load() {
    mount('cloudfy-linhas-por-pagina', () => {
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
      window.setInterval(atualizarGrades, 600);
    });

    mount('cloudfy-menu-lateral', () => {
      'use strict';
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
      },true);
      document.addEventListener('pointerdown',e=>{
        if(current&&!panel.contains(e.target)&&!triggerFor(e)) close();
      },true);
      window.addEventListener('blur',()=>close());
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
      },true);
      document.addEventListener('focusin',e=>{
        if(current&&!current.contains(e.target)&&!panel.contains(e.target)) close();
      });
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
      const themeObserver=new MutationObserver(schedule);
      for(const node of [document.body,document.documentElement]) {
        themeObserver.observe(node,{attributes:true,attributeFilter:['class']});
      }
      window.addEventListener('resize',()=>{close();schedule();});
      window.addEventListener('hashchange',()=>{close();schedule();});
      document.addEventListener('scroll',e=>{if(current&&!panel.contains(e.target)) position();},true);
      sync();
    });

    mount('cloudfy-grupos-abertos', () => {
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

    mount('cloudfy-dashboard-periodo', () => {
      'use strict';

      const day = 86400000;
      const iso = time => new Date(time).toISOString().slice(0,10);
      const key = time => Number(iso(time).replaceAll('-',''));
      const br = time => iso(time).split('-').reverse().join('/');
      const money = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
      const count = new Intl.NumberFormat('pt-BR');

      function calendar(value) {
        const s = String(value).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
        const time = Date.parse(s+'T00:00:00Z');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(time) || iso(time)!==s)
          throw Error('Confira as datas do período.');
        return time;
      }

      function read(service,date,conso) {
        return new Promise((resolve,reject)=>{
          const fail = () => {
            clearTimeout(timer);
            reject(Error('Não foi possível consultar '+br(date)+'. Tente novamente.'));
          };
          const timer = setTimeout(fail,45000);
          try {
            service.Exec({Query:'Home/QueryGetChartsInfo',Parameters:{DT_MOVTO:key(date),CONSO:conso},
              ShowWaitWindow:false,Timeout:40000,OnError:fail,OnSucess(rows) {
                clearTimeout(timer);
                if (!Array.isArray(rows)) return fail();
                try {
                  resolve(rows.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k.toUpperCase(),v]))));
                } catch { fail(); }
              }});
          } catch { fail(); }
        });
      }

      // Cada resposta contém acumulados desde o primeiro dia do mês consultado.
      async function aggregate(start,end,query,active,progress) {
        if (start>end) throw Error('A data inicial deve ser anterior ou igual à data de referência.');
        const dates = [];
        if (new Date(start).getUTCDate()!==1) dates.push([start-day,-1]);
        for (let t=start;t<=end;) {
          const d = new Date(t);
          const last = Math.min(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0),end);
          dates.push([last,1]);
          t=last+day;
        }
        const totals = {VL_VNDMES:0,IT_CLIMES:0,VL_PRZMES:0,VL_RECMES:0};
        const groups = new Map(), payments = new Map();
        let i=0;
        for (const [date,sign] of dates) {
          if (!active()) return;
          progress(++i,dates.length);
          const rows = await query(date);
          if (!active()) return;
          const summaries = rows.filter(r=>Number(r.TP_REG)===8);
          const invalid = () => { throw Error('Dados incompletos em '+br(date)+'. Confira a consulta.'); };
          if (summaries.length!==1 || rows.some(r=>Number(r.CD_ERRO||0)!==0)) invalid();
          function amount(value,scale) {
            if (value==null || String(value).trim()==='' || !Number.isFinite(Number(value))) invalid();
            return sign*Math.round(Number(value)*scale);
          }
          for (const k of Object.keys(totals)) totals[k]+=amount(summaries[0][k], k==='IT_CLIMES'?1:100);
          for (const row of rows) {
            const map = Number(row.TP_REG)===5 ? payments : Number(row.TP_REG)===6 ? groups : null;
            if (!map) continue;
            const name = row.VC_USR || 'Sem identificação';
            map.set(name,(map.get(name)||0)+amount(row.VL_TOTVEND,100));
          }
        }
        const days=(end-start)/day+1;
        return {...totals,days,groups,payments};
      }

      function render(panel,start,end,result) {
        const {VL_VNDMES:sales,IT_CLIMES:clients,VL_PRZMES:credit,VL_RECMES:received,days}=result;
        const currency = cents => money.format(cents/100);
        panel.innerHTML = '<div class="uk-flex uk-flex-middle uk-flex-space-between uk-flex-wrap"><strong></strong><button type="button" class="md-btn md-btn-flat md-btn-small">Limpar período</button></div>'+
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:12px 0"></div>'+
          '<details><summary style="cursor:pointer">Grupos de produtos e formas de pagamento</summary><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:20px"></div></details>';
        panel.querySelector('strong').textContent='Resumo do período · '+br(start)+' a '+br(end);
        for (const [title,value] of [
          ['Vendas',currency(sales)],['Média diária',currency(sales/days)],
          ['Atendimentos',count.format(clients)],['Atendimentos por dia',count.format(Math.round(clients/days))],
          ['Ticket médio',clients?currency(sales/clients):'—'],['Vendas a prazo',currency(credit)],['Recebimentos a prazo',currency(received)]
        ]) {
          const cell=document.createElement('div');
          cell.innerHTML='<span class="uk-text-muted uk-text-small"></span><h3 class="uk-margin-remove"></h3>';
          cell.firstChild.textContent=title;
          cell.lastChild.textContent=value;
          panel.children[1].append(cell);
        }
        for (const [label,map] of [['Grupo de produtos',result.groups],['Forma de pagamento',result.payments]]) {
          const table=document.createElement('table');
          table.className='uk-table uk-table-striped uk-table-condensed';
          table.style.margin='10px 0 auto';
          table.innerHTML='<thead><tr><th>'+label+'</th><th class="uk-text-right">Valor</th></tr></thead><tbody></tbody>';
          for (const [name,cents] of [...map].sort((a,b)=>b[1]-a[1])) {
            if (!cents) continue;
            const row=table.tBodies[0].insertRow();
            row.insertCell().textContent=name;
            const value=row.insertCell();
            value.className='uk-text-right uk-text-nowrap';
            value.textContent=currency(cents);
          }
          if (!table.tBodies[0].rows.length) table.tBodies[0].insertRow().insertCell().textContent='Sem dados';
          panel.querySelector('details div').append(table);
        }
      }

      function mount(top,card,scope,service) {
        const field=document.createElement('div');
        field.innerHTML='<label class="uk-text-muted uk-text-small">Data inicial (opcional)<input type="date" class="md-input" style="width:100%;box-sizing:border-box" title="O período termina na data de referência"></label>';
        const input=field.querySelector('input');
        card.prepend(field);
        const area=document.createElement('div');
        area.className='md-card uk-margin-top uk-margin-bottom';
        area.hidden=true;
        area.innerHTML='<div class="md-card-content" aria-live="polite"></div>';
        top.after(area);
        const panel=area.firstChild;
        let revision=0,timer,conso;
        function refresh() {
          clearTimeout(timer);
          const token=++revision;
          const active=()=>card.isConnected && revision===token && area.isConnected && !scope.$$destroyed;
          panel.textContent='';
          area.hidden=true;
          if (scope.LoadingChart || !scope.RS.DataRef) return;
          input.max=String(scope.RS.DataRef).replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3');
          if (!input.value) return;
          area.hidden=false;
          timer=setTimeout(async()=>{
            if (!active()) return;
            try {
              const start=calendar(input.value), end=calendar(scope.RS.DataRef);
              const result=await aggregate(start,end,date=>read(service,date,conso),active,
                (i,n)=>{panel.textContent='Consultando período… '+i+' de '+n;});
              if (!active()) return;
              render(panel,start,end,result);
              panel.querySelector('button').onclick=()=>{input.value='';refresh();};
            } catch (error) {
              if (!active()) return;
              panel.textContent=error.message+' ';
              const retry=document.createElement('button');
              retry.type='button';
              retry.className='md-btn md-btn-flat md-btn-small';
              retry.textContent='Atualizar';
              retry.onclick=refresh;
              panel.append(retry);
            }
          },450);
        }
        input.oninput=refresh;
        // A Cloudfy substitui FiliaisAcesso ao concluir a aplicação do filtro.
        const stop=scope.$watchGroup(['RS.DataRef','LoadingChart','FiliaisAcesso'],()=>{
          if (!scope.LoadingChart) {
            conso=(scope.FiliaisAcesso||[]).filter(f=>f.Checked).map(f=>f.IT_CAMERA).join('@')||null;
          }
          refresh();
        });
        return ()=>{
          revision++;
          clearTimeout(timer);
          stop();
          field.remove();
          area.remove();
        };
      }

      let current,dispose;
      function scan() {
        if (current?.isConnected) return;
        if (dispose) { dispose(); dispose=null; current=null; }
        const top=document.querySelector('.home-cards-topo');
        if (!top || !window.angular) return;
        const card=top.querySelector('.md-card-content');
        const anchor=top.querySelector('[ng-bind="VL_VNDHJ"]') || card;
        if (!card || !anchor) return;
        const el=window.angular.element(anchor);
        let scope=el.scope();
        while (scope && !(scope.DashPermissao && scope.RS && scope.montarPromptCloudIA)) scope=scope.$parent;
        if (!scope || scope.$$destroyed) return;
        const service=el.injector()?.get('FacQuery');
        if (!service?.Exec) return;
        dispose=mount(top,card,scope.AutoRef || scope,service);
        current=card;
      }
      setInterval(scan,700);
      scan();
    });
  }
})();

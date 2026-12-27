// ==UserScript==
// @name         Qook Produtos [Beta]
// @namespace    qook.cloudfy.beta
// @version      1.1.1
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @noframes
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-produtos.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-produtos.user.js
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

install('qook-produtos','beta',mount=>{
mount('cloudfy-copia-produto',()=>{
  'use strict';
  const route = () => /^#\/H02SF0102B(?:[/?&]|$)/i.test(location.hash);
  const nameSelector = '[skn-field="RS.CC040_VC_PRODNEW"],[skn-form-name="H02SF0102B2_TITLE"]';
  const installed = new WeakSet();
  function scopeAt(node, method) {
    const a = angular.element(node);
    for (let s = a.scope?.() || a.isolateScope?.(); s; s = s.$parent)
      if (Object.hasOwn(s, method) && typeof s[method] === 'function') return s;
  }
  function parsePrice(text) {
    const t = String(text ?? '').trim();
    if (!/^(?:\d{1,8}|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(t) && !/^\d{1,8}\.\d{1,2}$/.test(t)) return null;
    const value = Number(t.includes(',') || /\.\d{3}$/.test(t) ? t.replaceAll('.', '').replace(',', '.') : t);
    return Number.isFinite(value) && value <= 99999999.99 ? value.toFixed(2) : null;
  }
  function mount(modal, save, divider, s, parent, injector) {
    const source = angular.copy(s.RS.PROD);
    const app = injector.get('FacAppParameter');
    const root = injector.get('$rootScope');
    const user = app.getUser();
    const cc = injector.get('FacCCParameter');
    const context = () => {
      const c = cc.getCCParameter();
      return JSON.stringify([c?.AD001_NR_EMPRESA,c?.AD002_NR_FILIAL]);
    };
    const key = context();
    const wrap = document.createElement('section');
    wrap.className = 'qook-copy';
    wrap.innerHTML = `
      <small>Cópia rápida · Beta 0.2.0</small>
      <style>
      .uk-modal:has(.qook-copy){align-items:flex-start!important;overflow-y:auto!important}
      .uk-modal-dialog:has(.qook-copy){width:min(900px,calc(100vw - 48px))!important;max-width:100%!important;margin:5vh auto!important;align-self:flex-start!important;box-sizing:border-box}
      .uk-modal-dialog:has(.qook-copy),.uk-modal-dialog :has(.qook-copy),main[ng-controller="H02SF0102B-2"]:has(.qook-copy){height:auto!important;min-height:0!important;max-height:none!important}
      .uk-modal-dialog:has(.qook-copy),.uk-modal-dialog:has(.qook-copy) :is(input,label,button,small,span,div,h3,h4),.qook-copy,.qook-copy *{text-transform:uppercase!important}
      .qook-copy{margin:18px 0 8px;color:#424242}
      .qook-copy .qc-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr));gap:18px;margin:14px 0}
      .qook-copy label{display:block;color:#666;font-size:12px}
      .qook-copy input.qc-input{font:inherit;font-size:16px;color:#333;box-sizing:border-box;padding:7px 2px;width:100%;border:0;border-bottom:1px solid #bbb;background:white}
      .qook-copy input.qc-input:focus{outline:none;border-color:#2196f3;box-shadow:0 1px #2196f3}
      .qook-copy .qc-toggle{display:flex;gap:12px;align-items:center;font-size:14px;min-height:35px}
      .qook-copy input.qc-service{appearance:none;cursor:pointer;width:34px;height:14px;position:relative;border-radius:10px;background:#ccc;margin:0 2px}
      .qook-copy input.qc-service:before{content:'';position:absolute;top:-3px;left:0;width:20px;height:20px;border-radius:50%;background:#fafafa;box-shadow:0 1px 4px #0004}
      .qook-copy input.qc-service:checked{background:#90caf9}
      .qook-copy input.qc-service:checked:before{left:14px;background:#1e88e5}
      .qook-copy .qc-status:not(:empty){padding:10px;background:#edf5fa;color:#38566a}
      .qook-copy .qc-status.qc-error{background:#fff0ec;color:#ab3023}
      .qook-copy small{color:#757575;font-size:12px}
      .qook-copy com-auto-complete{display:block;min-width:0}
      </style>
      <div class="qc-row">
        <label>Cód. referência<input class="qc-input qc-ref" maxlength="30" autocomplete="off" placeholder="Gerar automaticamente"></label>
        <label>Preço de venda (R$)<input class="qc-input qc-price" inputmode="decimal" autocomplete="off"><small>À vista e a prazo</small></label>
        <label>Taxa de serviço<span class="qc-toggle"><input class="qc-service" type="checkbox" role="switch"><span></span></span></label>
      </div>
      <div class="qc-row qc-selects"></div>
      <div class="qc-status" role="status"></div>`;
    const find = sel => wrap.querySelector(sel);
    const ref = find('.qc-ref'), price = find('.qc-price'), service = find('.qc-service'), status = find('.qc-status');
    price.value = parsePrice(source.CC040_VL_VVISTA)?.replace('.', ',') || '';
    service.checked = String(source.CC040_IT_SERV) === '0';
    const label = () => service.nextElementSibling.textContent = service.checked ? 'Cobrar' : 'Não cobrar';
    service.onchange = label;
    label();
    ref.oninput = () => { ref.value = ref.value.toUpperCase(); };
    const selectors = s.$new();
    selectors.Components = {};
    selectors.RS = { CC040_NR_CODGRP: source.CC040_NR_CODGRP, CC040_VC_DESCGRP: source.CC024_VC_DESCGRP || source.CC040_VC_DESCGRP,
      CC040_VC_CODUND: source.CC040_VC_CODUND };
    const template = `<div class="qc-group"><com-auto-complete skn-id="Components.CC040_NR_CODGRP"
      skn-cod-field="RS.CC040_NR_CODGRP" skn-desc-field="RS.CC040_VC_DESCGRP" skn-query-name="H02SF0102B/QuerySearchGrupoProd"
      skn-alias-cod="CC024_NR_CODGRP" skn-tree-view-sup="CC024_NR_CODSUP" skn-alias-desc="CC024_VC_DESCGRP" skn-label-field="H02SF0102B_GRP_PROD" skn-required="true">
      <com-column skn-field="CC024_NR_CODGRP" skn-text="H02SF0102B_NR_CODGRP"></com-column>
      <com-column skn-field="CC024_VC_DESCGRP" skn-text="H02SF0102B_VC_DESCGRP"></com-column></com-auto-complete></div>
      <div class="qc-unit"><com-auto-complete skn-id="Components.CC040_VC_CODUND" skn-alias-cod="CC020_VC_CODUND"
      skn-cod-field="RS.CC040_VC_CODUND" skn-desc-field="CC040_VC_DESCUND" skn-alias-desc="CC020_VC_DESCUND"
      skn-label-field="H02SF0102B_UND_MEDIDA" skn-query-name="H02SF0102B/QuerySearchUnidMedida" skn-required="true">
      <com-column skn-field="CC020_VC_CODUND" skn-text="H02SF0102B_VC_CODUND"></com-column>
      <com-column skn-field="CC020_VC_DESCUND" skn-text="H02SF0102B_VC_DESCUND"></com-column></com-auto-complete></div>`;
    divider.before(wrap);
    try { injector.get('$compile')(template)(selectors, clone => angular.element(find('.qc-selects')).append(clone));
    } catch (err) { wrap.remove(); selectors.$destroy(); throw err; }
    installed.add(s);
    const originalName = source.CC040_VC_PROD.trim();
    if (s.RS.CC040_VC_PRODNEW === originalName + ' - CÓPIA') s.RS.CC040_VC_PRODNEW = originalName;
    const field = modal.querySelector('[skn-field="RS.CC040_VC_PRODNEW"] input,input[skn-field="RS.CC040_VC_PRODNEW"],input:not(.qook-copy input)');
    const upper = value => String(value ?? '').toLocaleUpperCase('pt-BR');
    s.RS.CC040_VC_PRODNEW = upper(s.RS.CC040_VC_PRODNEW);
    field?.addEventListener('input',e=>{
      if(e.isComposing) return;
      const start=field.selectionStart, end=field.selectionEnd;
      field.value=upper(field.value);
      if(start!=null) field.setSelectionRange(start,end);
    },true);
    s.$evalAsync(()=>{});
    let busy = false, sent = false, timer;
    const alive = () => !s.$$destroyed && !parent.$$destroyed && wrap.isConnected && route() && context() === key && user === app.getUser();
    function message(text, error = false) {
      status.classList.toggle('qc-error', error);
      status.textContent = text;
    }
    function block(value) {
      busy = value;
      wrap.inert = value;
      save.setAttribute('aria-disabled', String(value));
      save.style.opacity = value ? '.55' : '';
      const name = modal.querySelector('[skn-field="RS.CC040_VC_PRODNEW"]');
      if (name) name.inert = value;
    }
    function fail(text) {
      clearTimeout(timer);
      block(false);
      message(text, true);
      ref.focus(); ref.select();
    }
    function submit() {
      if (busy || sent) return;
      if (!alive()) return message('A sessão mudou. Reabra a cópia.',true);
      const name = upper(s.RS.CC040_VC_PRODNEW).trim();
      const code = upper(ref.value.trim());
      const amount = parsePrice(price.value);
      const {CC040_NR_CODGRP:group, CC040_VC_CODUND:unit} = selectors.RS;
      if (!name || name.length > 60) return message('Informe uma descrição de até 60 caracteres.',true);
      if (amount === null) {price.focus();return message('Confira o preço de venda.',true)}
      if (!group || !unit) return message('Selecione o grupo e a unidade de medida.',true);
      const charge = service.checked ? '0' : '1';
      block(true);
      root.H02SF0102B2_EXEC = false;
      message('Preparando a cópia…');
      const draft = angular.copy(source);
      const valid = () => alive() && parent.RS === draft && busy;
      timer = setTimeout(() => {
        if (busy) message('Sem confirmação. Confira a manutenção de produtos antes de repetir a operação.',true);
      },45000);
      parent.RS = draft;
      draft.COPY_PRODUCT = true;
      parent.onAfterSearch(draft, () => {
        if (!valid()) return;
        parent.OnDetalhesFac(() => {
          if (!valid()) return;
          parent.SearchFornecedor();
          parent.SearchObservacao();
          // Aguarda as consultas iniciadas pelo controlador antes de substituir os códigos.
          const http = injector.get('$http');
          const started = Date.now();
          function finish() {
            if (!valid() || sent) return;
            if (Date.now()-started > 30000) return fail('A leitura do produto demorou demais. Confira a conexão.');
            if (http.pendingRequests.some(r => String(r.url).includes('QueryApi')))
              return setTimeout(finish,100);
            parent.$evalAsync(() => {
              if (!valid() || sent) return;
              parent.RSFornecedor.Atualizar = true;
              parent.RSObservacoes.Atualizar = true;
              Object.assign(draft, {CC040_NR_PROD:undefined,CC040_VC_PROD:name,CC040_NR_CODGRP:group,
                CC040_VC_CODUND:unit,CC040_VL_VVISTA:amount,CC040_VL_VPRAZO:amount,CC040_IT_SERV:charge});
              parent.RSCodBars = code ? [{VC_REF:code}] : [];
              sent = true;
              message('Salvando produto…');
              parent.OnSave('I', result => {
                clearTimeout(timer);
                if (!alive()) return;
                if (result === 'U' && draft.CC040_NR_PROD) {
                  root.H02SF0102B2_EXEC = false;
                  s.onFechar();
                } else {
                  sent = false;
                  fail('Confira a mensagem da Cloudfy e corrija os campos. Se a referência já estiver em uso, altere-a ou deixe em branco.');
                }
              });
            });
          }
          setTimeout(finish,180);
        });
      });
    }
    // Mantém a janela nativa aberta até o retorno da inclusão.
    s.onCopiar = submit;
    save.addEventListener('click', e => {
      e.preventDefault();e.stopImmediatePropagation();
      s.$evalAsync(submit);
    }, true);
    s.$on('$destroy', () => clearTimeout(timer));
  }
  const trigger = '[skn-on-click="onCopiar()"],[skn-text="H02SF0102B2_COPIAR"]';
  const visible = n => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden';
  function lookup(root, predicate) {
    const pending = [root];
    while (pending.length) {
      const scope = pending.pop();
      if (!scope || scope.$$destroyed) continue;
      if (predicate(scope)) return scope;
      for (let child = scope.$$childHead; child; child = child.$$nextSibling) pending.push(child);
    }
  }
  const ready = x => x && !x.$$destroyed && Object.hasOwn(x,'onClickRowCopy') &&
    x.OnSave && x.onAfterSearch && x.OnDetalhesFac;
  const isCopy = x => x && !x.$$destroyed && Object.hasOwn(x,'onCopiar') && x.onFechar && x.RS?.PROD;
  let last, since;
  function scan() {
    if (!route() || !window.angular) return;
    let save = [...document.querySelectorAll(trigger)].find(visible);
    if (!save) {
      const dialog = '.uk-modal,.uk-modal-dialog,[role="dialog"],.modal,main';
      save = [...document.querySelectorAll('button,a,.md-btn,[role="button"]')].find(n =>
        /^copiar$/i.test(n.textContent.trim()) && visible(n) &&
        /copiar produto|nova descrição para produto/i.test(n.closest(dialog)?.textContent));
    }
    if (!save) { last = null; return; }
    if (save !== last) { last = save; since = Date.now(); }
    let modal = save.closest('main,com-title-pane,.uk-modal-dialog,[role="dialog"],.uk-modal,.modal');
    if (!modal || modal.querySelector('.qook-copy')) return;
    let divider = [...modal.querySelectorAll('hr')].find(n=>n.compareDocumentPosition(save)&4);
    if (!divider) {
      divider = save;
      while (divider.parentElement !== modal && !divider.parentElement.querySelector('input,textarea'))
        divider = divider.parentElement;
    }
    function warn(text) {
      if (Date.now()-since < 1400) return;
      let note = modal.querySelector('.qc-note');
      if (!note) {
        note = document.createElement('div');
        note.className = 'qc-note';
        note.style.cssText = 'padding:10px;background:#fff4db;color:#704b00';
        divider.before(note);
      }
      note.textContent = 'Cópia rápida 0.2.0 · ' + text + ' A cópia padrão continua disponível.';
    }
    try {
      const injector = angular.element(save).injector() || angular.element(document.body).injector();
      if (!injector) return warn('Aplicação indisponível.');
      const root = injector.get('$rootScope');
      const host = modal.querySelector(nameSelector) || save;
      const local = scopeAt(host,'onCopiar') || scopeAt(modal,'onCopiar');
      const s = isCopy(local) ? local : lookup(root,x=>isCopy(x) && (!root.H02SF0102B_PROD || x.RS.PROD===root.H02SF0102B_PROD));
      if (!s || !s.RS.CC040_VC_PRODNEW) return warn('Cadastro da cópia indisponível.');
      if (installed.has(s)) return;
      const row = s.RS.PROD;
      if (!row.CC040_NR_PROD) return warn('Produto sem identificação.');
      if (row.CC040_NR_GRADE || row.CC040_IT_PRCGRADE == 2 || row.CC040_IT_PCFILIAL == 2)
        return warn('Produto com grade ou preço por filial.');
      const parent = [...document.querySelectorAll('main,[skn-on-save],com-crud')]
        .map(n=>scopeAt(n,'onClickRowCopy')).find(ready) || lookup(root,ready);
      if (!parent) return warn('Manutenção de produtos indisponível.');
      mount(modal,save,divider,s,parent,injector);
      modal.querySelector('.qc-note')?.remove();
    } catch (err) {
      if (!modal.querySelector('.qc-note')) console.warn('Qook Cópia 0.2.0',err.name);
      warn('Falha ao carregar campos (' + err.name + ').');
    }
  }
  Qook.poll(screen=>screen==='H02SF0102B',scan,350);
  scan();
});
mount('cloudfy-precos-multiloja',()=>{
  'use strict';
  const fields = `CC040_NR_PROD CC040_VC_PROD CC040_NR_CODGRP CC040_VC_CODUND CC040_IT_PROD
    CC040_IT_COMP CC040_VC_LOCEST CC040_IT_FRAC CC040_NR_GRADE CC040_IT_PRCGRADE
    CC040_IT_PCFILIAL CC040_VL_CUSTO CC040_VL_VVISTA CC040_VL_VPRAZO CC040_NR_UPROD
    CC040_VC_NCM CC040_NR_QTDEREC CC040_IT_PEREC CC040_NR_QTDDVAL CC040_NR_CONFTRB
    CC040_IT_ORIGEM CC040_IT_CFOP CC040_IT_CFOPSP CC040_NR_MVA CC040_VC_CEST
    CC040_IT_TPVENDA CC040_IT_IMPEMB CC040_IT_IMPVAL CC040_NR_CODTARA CC040_VC_OBS
    CC040_IT_CTRLEST CC040_NR_CCVEN CC040_NR_CCCOM CC040_IT_SITUAC CC040_VL_MARKUP
    CC040_VC_CODUNDR CC040_NR_TXCONVR CC040_IT_CCPRD CC040_VC_GTIN CC040_VC_GTINTRIB
    CC040_NR_ANEXPRD CC040_VC_LAYPRICE CC040_IT_CODIMG CC040_IT_BAINSVEN ENT_IT_FINTNUT
    ENT_NR_TACOPRD ENT_NR_TXTACO ENT_NR_QTDCAS ENT_IT_PTDECI ENT_VC_UNPCAS
    ENT_IT_QTDPOR ENT_IT_SERV ENT_VC_CODTER ENT_NR_CONVTERC ENT_IT_CONEST
    ENT_NR_METAKDS`.split(/\s+/);

  const title = 'Alterar preços multiloja em lote',
    B = 'H02SF0102B',
    P = 'H02SF0103P',
    O = 'H02SF0106O';
  const assert = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const esc = (x) =>
    String(x ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const norm = (x) =>
    String(x ?? '')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase();
  const match = (text, q) =>
    norm(q)
      .trim()
      .split(/\s+/)
      .every((s) => norm(text).includes(s));
  function cents(value) {
    const m = /^(\d{1,8})(?:[.,](\d{1,2}))?$/.exec(String(value).trim());
    assert(m, 'Informe um valor de 0 a 99.999.999,99 com até duas casas.');
    return Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0'));
  }
  const decimal = (v) => (v / 100).toFixed(2),
    money = (v) => decimal(v).replace('.', ',');
  const id = (x) => String(x.cc040_nr_prod);
  const common = (x) => String(x.cc040_it_pcfilial) === '1';
  const price = (x, p) => [
    cents(x[p + '_vl_vvista']),
    cents(x[p + '_vl_vprazo']),
    p === 'cc040' ? null : String(x.cc042_it_vendapdv),
  ];
  function calc(v, op, n) {
    let a = n;
    if (op === 'plus' || op === 'minus') a = v + (op === 'plus' ? n : -n);
    if (op === 'up' || op === 'down') {
      const factor = 10000 + (op === 'up' ? n : -n);
      a = Number((BigInt(v) * BigInt(factor) + 5000n) / 10000n);
    }
    assert(a > 0 && a <= 9999999999, 'A beta aceita novos preços de R$ 0,01 até R$ 99.999.999,99.');
    return a;
  }
  const style = document.createElement('style');
  style.textContent = `
  main.qm-active>:not(#qm){display:none!important}
  main.qm-active{min-width:0}
  #qm{box-sizing:border-box;width:100%;max-width:100%;padding:16px;padding-left:calc(16px + var(--qm-left,0px));padding-right:calc(16px + var(--qm-right,0px));min-width:0;color:#424242;container-type:inline-size}
  #qm .md-card,#qm .scroll{min-width:0;max-width:100%;box-sizing:border-box}
  #qm .scroll{overscroll-behavior:contain}
  #qm .sort[title]{overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-height:18px;max-height:36px;padding:0;margin-bottom:7px}
  #qm #hint{margin:10px 0 5px;line-height:1.5;font-size:12px}
  #qm #dest summary{padding:7px 12px;border:1px solid #d4dce0;border-radius:2px}
  #qm #dest summary:after{content:" ▾";color:#607d8b}
  #qm .bar:first-of-type+.bar{padding-right:22px}
  #qm .bar>*{min-width:0;max-width:100%}
  #qm [data-act="apply"]{margin-left:auto}
  @container(max-width:850px){#qm .grow{flex-basis:100%}#qm .shops{position:static;width:auto}#qm #dest{max-width:100%}#qm .bar{gap:8px}}
  @container(max-width:620px){#qm table tr>:nth-child(2){position:static;min-width:150px;width:150px}#qm table tr>th:nth-child(2){position:sticky;left:auto;z-index:3}#qm table tr>:first-child{width:90px;min-width:90px;max-width:90px}}
  #qm .md-card{margin:0 0 14px;padding:15px}
  #qm .bar{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
  #qm .head{background:#607d8b;color:white;padding:13px 16px;font-weight:500;margin:-15px -15px 14px}
  #qm .grow{flex:1;min-width:150px} #qm .right{margin-left:auto}
  #qm .scroll{overflow:auto;max-height:56vh;margin:12px 0;border:1px solid #ddd}
  #qm table{min-width:100%;width:max-content;border-collapse:separate;border-spacing:0;margin:0}
  #qm th,#qm td{width:166px;max-width:166px;padding:8px;background:white;border-bottom:1px solid #ddd;vertical-align:middle;box-sizing:border-box;white-space:normal;overflow-wrap:anywhere}
  #qm th{position:sticky;top:0;z-index:3;background:#f3f6f7;vertical-align:bottom;color:#455a64}
  #qm tr>:nth-child(1),#qm tr>:nth-child(2){position:sticky;left:0;width:110px;min-width:110px;max-width:110px;z-index:2}
  #qm tr>:nth-child(2){left:110px;width:218px;min-width:218px;max-width:218px;box-shadow:2px 0 3px #0001}
  #qm tr>th:nth-child(-n+2){z-index:4}
  #qm .sort{background:none;border:0;text-align:left;color:inherit;font:inherit;cursor:pointer;width:100%;padding:0 0 7px}
  #qm input:not([type=checkbox]),#qm select{background:#fff;color:#37474f;font:inherit;padding:6px;border:0;border-bottom:1px solid #bbb;box-sizing:border-box;max-width:100%;min-height:32px}
  #qm th input{width:100%;border:1px solid #ddd!important}
  #qm input[type=checkbox]{appearance:auto!important;position:static!important;opacity:1!important;width:18px;height:18px;accent-color:#009688;vertical-align:middle;margin:0 5px 0 0}
  #qm .cash{width:105px;text-align:right}
  #qm .off,#qm .off input{background:#f3f4f5!important;color:#87949a}
  #qm .diff{background:#fff1cc}#qm .diff input{border-color:#ef9800}
  #qm small{display:block;color:#607d8b}#qm .err{color:#b71c1c}
  #qm details{position:relative}#qm summary{cursor:pointer}
  #qm .shops{position:absolute;top:100%;background:white;padding:15px;width:270px;max-height:300px;overflow:auto;box-shadow:0 3px 14px #0003;z-index:9}
  #qm .shops label{display:block;margin:8px}
  #qm .foot{padding-top:10px}#qm .notice{white-space:pre-line;max-height:140px;overflow:auto}
  #qm .notice:not(:empty){background:#e3f2fd;padding:10px;margin-bottom:12px}
  #qm .notice.err{background:#ffebee}
  #qm button:disabled{opacity:.55;cursor:default}
  #qm .changed{border-left:4px solid #ffa000}
  #qm .qm-switch{display:inline-flex;align-items:center;cursor:pointer}
  #qm .qm-switch input:checked{accent-color:#2196f3}
  #qm .qm-switch input{cursor:pointer}
  #qm .md-btn{margin:0}
  #qm [hidden]{display:none!important}
  #qm .qm-switch input[data-field][type=checkbox]{appearance:none!important;position:relative!important;width:32px;height:14px;border-radius:12px;border:0;background:#ccc;margin:0 8px 0 0}
  #qm .qm-switch input[data-field]:before{content:"";display:block;position:absolute;top:-3px;left:0;width:20px;height:20px;border-radius:50%;background:#fafafa;box-shadow:0 1px 4px #0005}
  #qm .qm-switch input[data-field]:checked{background:#90caf9}
  #qm .qm-switch input[data-field]:checked:before{left:12px;background:#1e88e5}
  #qm .qm-switch input[data-field]:indeterminate:before{left:6px;background:#ff9800}
  #qm .qm-switch input[data-field]:disabled{opacity:.38;cursor:default}
  #qm .cash{width:96px}
  `;
  document.head.append(style);
  let active,
    waiting = 0;
  const onRoute = () => location.hash.split(/[?&]/)[0] === '#/' + B;
  const routeLink = () =>
    [...document.querySelectorAll('a, [ng-click], [data-ng-click]')].find(
      (a) =>
        !a.closest('main,#qm-menu') &&
        (a.getAttribute('href')?.endsWith('#/' + B) ||
          /^manuten[cç][aã]o de produtos$/i.test(a.textContent.trim()) ||
          a.getAttribute('ng-click')?.includes(B) ||
          a.getAttribute('data-ng-click')?.includes(B)),
    );
  function tick() {
    if (active && (!onRoute() || !active.el.isConnected || !active.valid())) active.close();
    active?.layout.schedule();
    const anchor = routeLink();
    if (anchor && !document.getElementById('qm-menu')) {
      const li = document.createElement('li'),
        a = document.createElement('a');
      li.id = 'qm-menu';
      a.href = '#/' + B;
      a.className = anchor.className;
      a.textContent = title;
      li.append(a);
      (anchor.closest('li') || anchor).after(li);
      a.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (active) return;
        if (
          onRoute() &&
          !confirm(
            'Abrir o editor sobre a manutenção de produtos? Finalize qualquer edição antes de continuar.',
          )
        )
          return;
        waiting = Date.now() + 15000;
        if (!onRoute()) anchor.click();
        setTimeout(tick, 150);
      };
    }
    const main = document.querySelector('main');
    const fallback = document.getElementById('qm-open');
    if (fallback && (!onRoute() || active)) fallback.remove();
    if (!active && onRoute() && main && !fallback && !anchor) {
      const start = document.createElement('button');
      start.id = 'qm-open';
      start.type = 'button';
      start.className = 'md-btn md-btn-primary';
      start.textContent = title;
      start.onclick = () => {
        waiting = Date.now() + 15000;
        tick();
      };
      main.prepend(start);
    }
    if (!waiting || active) return;
    if (Date.now() > waiting) {
      waiting = 0;
      alert('Abra Manutenção de produtos e tente novamente.');
      return;
    }
    if (!main || !onRoute() || !window.angular) return;
    const inj = angular.element(main).injector();
    if (!inj || inj.get('FacAppParameter').getCurrentTransaction() !== B) return;
    waiting = 0;
    try {
      open(main, inj);
    } catch (e) {
      active?.close();
      alert(e.message);
    }
  }
  setInterval(tick, 700);
  tick();
  window.addEventListener('beforeunload', (e) => {
    if (active?.dirty()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  // A barra lateral pode deslocar o conteúdo ou ficar sobre ele.
  // Desconta só a interseção real, inclusive durante a transição.
  function followSidebar(el, main) {
    let frame = 0,
      until = 0,
      stopped = false,
      observed;
    const observer = new ResizeObserver(schedule);
    function measure() {
      frame = 0;
      if (stopped || !el.isConnected) return;
      const rect = el.getBoundingClientRect();
      let edge = 0;
      const menu = document.getElementById('qm-menu');
      const panel =
        menu?.closest('aside,nav,#sidebar_main,.sidebar_main,[role="navigation"]') || menu?.parentElement;
      if (observed !== panel) {
        if (observed) observer.unobserve(observed);
        observed = panel;
        if (panel) observer.observe(panel);
      }
      const candidates = new Set(
        document.querySelectorAll('#sidebar_main,aside.sidebar_main,body>aside,body>nav'),
      );
      for (let node = menu?.parentElement; node && node !== document.body; node = node.parentElement)
        candidates.add(node);
      for (const node of candidates) {
        if (main.contains(node) || node.contains(main)) continue;
        const b = node.getBoundingClientRect();
        if (
          b.width < 35 ||
          b.width > innerWidth * 0.8 ||
          b.left > 100 ||
          b.bottom < 0 ||
          b.top > innerHeight ||
          b.right <= 0
        )
          continue;
        const css = getComputedStyle(node);
        if (css.visibility === 'hidden' || css.opacity === '0') continue;
        if (
          node === panel ||
          node.id === 'sidebar_main' ||
          ['fixed', 'sticky', 'absolute'].includes(css.position) ||
          node.matches('aside,nav')
        )
          edge = Math.max(edge, b.right);
      }
      const set = (name, n) => {
        const v = Math.max(0, Math.ceil(n)) + 'px';
        if (el.style.getPropertyValue(name) !== v) el.style.setProperty(name, v);
      };
      set('--qm-left', edge - rect.left);
      set('--qm-right', rect.right - document.documentElement.clientWidth);
      if (performance.now() < until) frame = requestAnimationFrame(measure);
    }
    function schedule() {
      if (!stopped && !frame) frame = requestAnimationFrame(measure);
    }
    function animate(e) {
      if (e?.target instanceof Node && el.contains(e.target)) return;
      until = performance.now() + 600;
      schedule();
    }
    const changes = new MutationObserver(() => animate());
    for (const node of [document.documentElement, document.body, main])
      changes.observe(node, { attributes: true, attributeFilter: ['class', 'style'] });
    const events = ['transitionrun', 'transitionend', 'click', 'animationstart'];
    events.forEach((name) => document.addEventListener(name, animate, true));
    window.addEventListener('resize', schedule);
    observer.observe(main);
    observer.observe(el);
    measure();
    return {
      schedule,
      stop() {
        stopped = true;
        cancelAnimationFrame(frame);
        observer.disconnect();
        changes.disconnect();
        events.forEach((name) => document.removeEventListener(name, animate, true));
        window.removeEventListener('resize', schedule);
      },
    };
  }
  function open(main, inj) {
    const app = inj.get('FacAppParameter'),
      cc = inj.get('FacCCParameter'),
      http = inj.get('FacNodeHttp');
    const company = cc.getCCParameter(),
      user = app.getUser();
    assert(
      company?.AD001_NR_EMPRESA != null && company.CC001_IT_PREDIFFI == 1,
      'Confira o parâmetro de preços por filial na empresa ativa.',
    );
    const key = () =>
      JSON.stringify([
        cc.getCCParameter()?.AD001_NR_EMPRESA,
        cc.getCCParameter()?.AD002_NR_FILIAL,
        document.querySelector('[title="Empresa"]')?.textContent.trim(),
      ]);
    const initial = key(),
      el = document.createElement('section');
    el.id = 'qm';
    main.append(el);
    main.classList.add('qm-active');
    const layout = followSidebar(el, main);
    const $ = (s) => el.querySelector(s),
      all = (s) => [...el.querySelectorAll(s)];
    let shops = [],
      catalog = [],
      rows = [],
      picked = new Set(),
      editing = false,
      busy = false,
      locked = false;
    let filters = {},
      sort = 1,
      dir = 1,
      page = 0,
      size = 50,
      shown = [],
      targets = new Set();
    const changed = (r) => r.base && !same(r.base, r.now);
    const dirty = () => rows.filter(changed);
    const valid = () =>
      el.isConnected &&
      onRoute() &&
      key() === initial &&
      app.getUser() === user &&
      app.getCurrentTransaction() === B;
    active = {
      el,
      valid,
      dirty: () => dirty().length || busy,
      layout,
      close() {
        layout.stop();
        el.remove();
        main.classList.remove('qm-active');
        active = null;
      },
    };
    const check = () => assert(valid(), 'A sessão ou a filial mudou. Reabra o editor.');
    function notice(t = '', err = false) {
      const n = $('.notice');
      if (n) {
        n.textContent = t;
        n.classList.toggle('err', err);
      }
    }
    async function run(fn) {
      if (busy) return;
      busy = true;
      try {
        check();
        el.inert = true;
        await fn();
      } catch (e) {
        notice(e.message || 'Falha de comunicação. Confira a sessão.', true);
      } finally {
        busy = false;
        el.inert = false;
      }
    }
    async function post(endpoint, p) {
      check();
      const result = await http.Post(endpoint, p, false, undefined, 45000);
      check();
      assert(String(result?.Status) === '0', 'Falha em ' + (p.Query || endpoint));
      return typeof result.ResultSet === 'string' ? JSON.parse(result.ResultSet) : result.ResultSet;
    }
    async function query(path, params) {
      const a = await post('QueryApi', {
        Query: 'site/' + path,
        ...(params ? { QueryParameter: params } : {}),
      });
      assert(Array.isArray(a?.ResultSet), 'Resposta inesperada em ' + path);
      return a.ResultSet.map((r) =>
        Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase(), v])),
      );
    }
    const products = () => query(B + '/QueryGetProduto', { ENT_IT_SITUAC: 1 });
    const branches = async () =>
      (await query(P + '/QueryGetFiliais'))
        .map((x) => ({
          id: String(x.ad002_nr_filial),
          name: x.ad002_vc_filial,
        }))
        .sort((a, b) => Number(a.id) - Number(b.id));
    const individual = async (r) => {
      const data = await query(B + '/QuerySearchCodBarras', { NR_PROD: r.id });
      assert(data.length === shops.length, 'Quantidade de filiais ou códigos de barras divergente.');
      return shops.map((s) => {
        const x = data.find((d) => String(d.cc042_nr_filial) === s.id);
        assert(
          x &&
            x.ad002_it_situac == 1 &&
            x.cc045_vc_bar === r.raw.cc045_vc_bar &&
            x.cc045_vc_codref === r.raw.cc045_vc_codref &&
            !x.cc045_vc_carc &&
            !x.cc046_nr_cdcat &&
            !x.cc046_nr_cdsubcat,
          'Filial inativa, variação ou código divergente.',
        );
        return price(x, 'cc042');
      });
    };
    const snapshot = async (r) => {
      const values = await individual(r);
      if (common(r.raw)) {
        const c = price(r.raw, 'cc040');
        assert(
          values.every((v) => v[0] === c[0] && v[1] === c[1] && v[2] === 'null'),
          'Preço comum divergente.',
        );
        return [c];
      }
      assert(
        values.every((v) => ['0', '1'].includes(v[2])),
        'Venda PDV indefinida.',
      );
      return values;
    };
    function records(data) {
      const count = new Map();
      data.forEach((x) => count.set(id(x), (count.get(id(x)) || 0) + 1));
      return data
        .filter((x) => x.cc040_it_situac == 1 && ['20', '30'].includes(String(x.cc040_it_prod)))
        .map((raw) => {
          const code = id(raw);
          const blocked =
            count.get(code) !== 1 ||
            !/^\d+$/.test(code) ||
            raw.cc040_nr_grade != null ||
            raw.cc040_it_prcgrade == 2 ||
            !['1', '2'].includes(String(raw.cc040_it_pcfilial));
          return {
            id: code,
            raw,
            ref: raw.cc045_vc_codref || code,
            name: raw.cc040_vc_prod,
            group: String(raw.cc040_vc_arvgrp || raw.cc024_vc_descgrp || '')
              .split('|')
              .filter(Boolean)
              .join(' › '),
            blocked,
          };
        });
    }
    async function load() {
      el.innerHTML =
        '<div class="md-card"><div class="notice">Consultando filiais e produtos…</div><button class="md-btn" data-act="exit">Voltar</button></div>';
      [shops, catalog] = await Promise.all([branches(), products().then(records)]);
      assert(
        shops.length > 1 &&
          shops.every((s) => /^\d+$/.test(s.id) && s.name) &&
          new Set(shops.map((s) => s.id)).size === shops.length,
        'Filiais inválidas.',
      );
      picked.clear();
      rows = [];
      editing = false;
      reset();
    }
    async function edit() {
      assert(picked.size, 'Selecione produtos.');
      const list = catalog.filter((r) => picked.has(r.id));
      const issues = [],
        ready = [];
      let n = 0;
      for (const r of list) {
        notice('Preparando produtos · ' + ++n + ' de ' + list.length);
        try {
          r.base = common(r.raw) ? [price(r.raw, 'cc040')] : await snapshot(r);
        } catch (e) {
          check();
          issues.push(r.ref + ' — ' + e.message);
          continue;
        }
        ready.push(r);
        r.now = structuredClone(r.base);
        r.source = null;
      }
      assert(ready.length, issues.join('\n') || 'Sem produtos disponíveis.');
      rows = ready;
      editing = true;
      reset();
      if (issues.length) {
        const detail = document.createElement('details'),
          label = document.createElement('summary'),
          report = document.createElement('div');
        detail.className = 'err';
        label.textContent = issues.length + ' fora da edição · Ver motivos';
        report.style.whiteSpace = 'pre-line';
        report.style.maxHeight = '140px';
        report.style.overflow = 'auto';
        report.textContent = issues.join('\n');
        detail.append(label, report);
        $('.notice').before(detail);
      }
    }

    const btn = (a, t, primary = false) =>
      '<button type="button" class="md-btn ' +
      (primary ? 'md-btn-primary' : '') +
      '" data-act="' +
      a +
      '">' +
      t +
      '</button>';
    const options = (items) =>
      items.map(([k, t]) => '<option value="' + k + '">' + esc(t) + '</option>').join('');
    const ops = [
      ['set', 'Fixar preço (R$)'],
      ['plus', 'Acrescentar R$'],
      ['minus', 'Subtrair R$'],
      ['up', 'Acrescentar %'],
      ['down', 'Subtrair %'],
      ['on', 'Ativar Venda PDV'],
      ['off', 'Desativar Venda PDV'],
      ['common', 'Ativar preço comum'],
      ['split', 'Desativar preço comum'],
    ];
    const box = (attr, label, on, disabled = false) =>
      '<label class="qm-switch"><input type="checkbox" ' +
      attr +
      (on ? ' checked' : '') +
      (disabled ? ' disabled' : '') +
      '>' +
      esc(label) +
      '</label>';
    function reset() {
      filters = {};
      sort = 1;
      dir = 1;
      page = 0;
      targets = new Set(shops.map((_, i) => i));
      const cols = editing
        ? ['Código', 'Produto', 'Preço comum', 'Todas as filiais', ...shops.map((s) => s.name)]
        : ['Código', 'Produto', 'Grupo', 'Barras', 'Preço comum', 'Preço à vista'];
      el.innerHTML =
        '<div class="md-card"><div class="head bar">' +
        title +
        ' · Beta <span class="right">' +
        shops.length +
        ' filiais</span></div>' +
        '<div class="bar">' +
        btn('exit', 'Voltar') +
        '<input class="grow" id="search" placeholder="Pesquisar por código, produto ou grupo">' +
        '<select id="size" aria-label="Linhas por página">' +
        options([25, 50, 75, 100, 200].map((v) => [v, v + ' linhas'])) +
        '</select>' +
        (editing
          ? btn('undo', 'Descartar') + btn('save', 'Salvar alterações', true)
          : btn('edit', 'Editar selecionados', true)) +
        '</div></div>' +
        '<div class="md-card"><div class="head">' +
        (editing ? 'Operações em lote' : 'Selecione os produtos de venda ativos') +
        '</div>' +
        (editing
          ? '<div class="bar"><select id="op">' +
            options(ops) +
            '</select><input id="value" placeholder="Valor" inputmode="decimal" style="width:105px">' +
            '<select id="source" hidden><option value="">Filial de origem</option>' +
            options(shops.map((s, i) => [i, s.name])) +
            '</select>' +
            '<details id="dest"><summary></summary><div class="shops">' +
            box('id="allShops"', 'Todas as filiais', true) +
            shops.map((s, i) => box('data-shop="' + i + '"', s.name, true)).join('') +
            '</div></details>' +
            btn('apply', 'Aplicar aos filtrados', true) +
            '</div><small id="hint"></small>'
          : '<small>Produtos com grade, códigos internos duplicados ou modo desconhecido ficam bloqueados.</small>') +
        '<div class="bar foot"><strong id="count"></strong><span class="right" id="changes"></span></div>' +
        '<div class="notice" role="status"></div><div class="scroll"><table class="uk-table"><thead><tr>' +
        cols
          .map(
            (c, i) =>
              '<th>' +
              (i === 0 && !editing ? box('id="pickAll" aria-label="Selecionar filtrados"', '', false) : '') +
              '<button class="sort" title="' +
              esc(c) +
              '" data-sort="' +
              i +
              '">' +
              esc(c) +
              ' <span></span></button><input aria-label="Filtrar ' +
              esc(c) +
              '" data-filter="' +
              i +
              '" placeholder="Filtrar"></th>',
          )
          .join('') +
        '</tr></thead><tbody></tbody></table></div><div class="bar">' +
        btn('prev', 'Anterior') +
        '<span id="page"></span>' +
        btn('next', 'Próxima') +
        '<small class="right">' +
        (editing
          ? 'Amarelo indica edição local. Salvar inclui também alterações ocultas pelo filtro.'
          : 'A seleção inclui as outras páginas.') +
        '</small></div></div>';
      $('#size').value = size;
      if (editing) toolbar();
      draw();
    }
    function toolbar() {
      const op = $('#op').value,
        mode = ['common', 'split'].includes(op);
      $('#source').hidden = op !== 'common';
      $('#dest').hidden = mode;
      $('#value').hidden = mode || ['on', 'off'].includes(op);
      $('#dest summary').textContent =
        targets.size === shops.length ? 'Todas as filiais' : targets.size + ' filiais';
      $('#allShops').checked = targets.size === shops.length;
      $('#allShops').indeterminate = targets.size > 0 && targets.size < shops.length;
      $('#hint').textContent = mode
        ? 'O modo vale para o produto inteiro. A origem fornece os dois preços.'
        : 'O reajuste usa o preço à vista e iguala o preço a prazo. Preço comum exige todas as filiais. Venda PDV somente no modo individual.';
    }
    const isCommon = (r) => (editing ? r.now.length === 1 : common(r.raw));
    function value(r, i) {
      if (i === 0) return r.ref;
      if (i === 1) return r.name;
      if (!editing)
        return [r.group, r.raw.cc045_vc_bar, common(r.raw) ? 'Sim' : 'Não', Number(r.raw.cc040_vl_vvista)][
          i - 2
        ];
      if (i === 2) return isCommon(r) ? 'Sim' : 'Não';
      const c = i === 3 ? (isCommon(r) ? r.now[0] : null) : !isCommon(r) && r.now[i - 4];
      return c ? c[0] : null;
    }
    function text(r, i) {
      if (i === 0) return r.ref + ' ' + r.id;
      const v = value(r, i);
      if (editing && i >= 3 && v != null) {
        const c = r.now[i === 3 ? 0 : i - 4];
        return (
          money(v) +
          ' ' +
          money(c[1]) +
          ' ' +
          (c[2] === '1' ? 'sim ativo' : c[2] === '0' ? 'não desligado' : '')
        );
      }
      return !editing && i === 5 ? String(v.toFixed(2)).replace('.', ',') : v;
    }
    function cell(r, i) {
      const c = isCommon(r),
        rep = i === -1 && !c;
      if (c && i >= 0) return '<td class="off">—</td>';
      const k = i === -1 ? 0 : i,
        v = r.now[k],
        diff = !rep && !same(v, r.base[k]);
      const attr = 'data-index="' + i + '"';
      const toggle = box('data-field="pdv" ' + attr + ' aria-label="Venda PDV"', '', !rep && v[2] === '1', c);
      return (
        '<td class="' +
        (diff ? 'diff' : '') +
        '">' +
        toggle +
        '<input inputmode="decimal" class="cash" aria-label="Preço" data-field="price" ' +
        attr +
        ' value="' +
        (rep ? '' : money(v[0])) +
        '" placeholder="Replicar">' +
        '<small>' +
        (rep ? 'Replicar em todas' : c ? 'Preço comum' : 'Venda PDV') +
        (!rep && v[0] !== v[1] ? ' · Prazo R$ ' + money(v[1]) : '') +
        '</small></td>'
      );
    }
    function row(r) {
      return (
        '<tr data-id="' +
        r.id +
        '"><td class="' +
        (changed(r) ? 'changed' : '') +
        '">' +
        (!editing ? box('data-pick', '', picked.has(r.id), r.blocked) : '') +
        esc(r.ref) +
        (editing && changed(r)
          ? '<br><button type="button" data-act="revert" title="Desfazer neste produto" style="color:#1565c0;background:none;border:0;cursor:pointer">Desfazer</button>'
          : '') +
        '</td><td>' +
        esc(r.name) +
        '<small>' +
        esc(editing ? r.group : r.blocked ? 'Indisponível' : '') +
        '</small></td>' +
        (editing
          ? '<td class="' +
            (common(r.raw) !== isCommon(r) ? 'diff' : '') +
            '">' +
            box('data-field="mode"', isCommon(r) ? 'Sim' : 'Não', isCommon(r)) +
            (r.source != null ? '<small>' + esc(shops[r.source].name) + '</small>' : '') +
            '</td>' +
            cell(r, -1) +
            shops.map((_, i) => cell(r, i)).join('')
          : [2, 3, 4, 5].map((i) => '<td>' + esc(text(r, i)) + '</td>').join('')) +
        '</tr>'
      );
    }
    function affected(list) {
      const set = new Set();
      list.forEach((r) =>
        shops.forEach((_, i) => {
          if (isCommon(r) || common(r.raw) || !same(r.base[i], r.now[i])) set.add(i);
        }),
      );
      return set.size;
    }
    function summary() {
      const list = dirty();
      $('#count').textContent = shown.length + ' de ' + (editing ? rows : catalog).length + ' produtos';
      $('#changes').textContent = editing
        ? list.length + ' produtos alterados · ' + affected(list) + ' filiais afetadas'
        : picked.size + ' selecionados';
      if (editing) $('[data-act=save]').disabled = !list.length || locked;
      else {
        const available = shown.filter((r) => !r.blocked),
          n = available.filter((r) => picked.has(r.id)).length;
        $('#pickAll').checked = n > 0 && n === available.length;
        $('#pickAll').indeterminate = n > 0 && n < available.length;
      }
    }
    const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
    function draw() {
      const q = $('#search').value;
      const terms = Object.entries(filters).filter(([, v]) => v.trim());
      shown = (editing ? rows : catalog).filter(
        (r) =>
          match([r.id, r.ref, r.name, r.group, r.raw.cc045_vc_bar].join(' '), q) &&
          terms.every(([k, v]) => match(text(r, +k), v)),
      );
      shown.sort((a, b) => {
        const x = value(a, sort),
          y = value(b, sort);
        return (
          dir * (typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(x ?? '', y ?? ''))
        );
      });
      const pages = Math.max(1, Math.ceil(shown.length / size));
      page = Math.max(0, Math.min(page, pages - 1));
      $('#page').textContent = page + 1 + ' de ' + pages;
      $('[data-act=prev]').disabled = !page;
      $('[data-act=next]').disabled = page + 1 >= pages;
      all('[data-sort]').forEach(
        (b, i) => (b.querySelector('span').textContent = i === sort ? (dir === 1 ? '↑' : '↓') : ''),
      );
      $('tbody').innerHTML =
        shown
          .slice(page * size, (page + 1) * size)
          .map(row)
          .join('') || '<tr><td colspan="4">Nenhum registro encontrado.</td></tr>';
      const byId = new Map(rows.map((r) => [r.id, r]));
      all('tbody [data-index="-1"][type=checkbox]').forEach((b) => {
        const r = byId.get(b.closest('tr').dataset.id);
        if (!isCommon(r)) {
          b.checked = r.now.every((v) => v[2] === '1');
          b.indeterminate = !b.checked && r.now.some((v) => v[2] === '1');
        }
      });
      summary();
    }
    function apply(list, op, n, indices, source) {
      assert(!locked, 'Recarregue a seleção após a falha.');
      assert(list.length, 'Sem produtos disponíveis.');
      const patches = [];
      for (const r of list) {
        const c = isCommon(r);
        let now = structuredClone(r.now),
          origin = r.source;
        if (op === 'common') {
          if (c) continue;
          assert(Number.isInteger(source) && shops[source], 'Escolha uma filial de origem.');
          now = [[...now[source].slice(0, 2), null]];
          origin = source;
        } else if (op === 'split') {
          if (!c) continue;
          now = shops.map(() => [...now[0].slice(0, 2), '1']);
          origin = null;
        } else {
          const pdv = op === 'on' || op === 'off';
          if (c && (pdv || indices.length !== shops.length)) continue;
          for (const k of c ? [0] : indices) {
            if (pdv) now[k][2] = op === 'on' ? '1' : '0';
            else now[k][0] = now[k][1] = calc(now[k][0], op, n);
          }
        }
        if (!same(now, r.now)) patches.push({ r, now, origin });
      }
      patches.forEach(({ r, now, origin }) => {
        r.now = now;
        r.source = origin;
      });
      draw();
      const skipped = list.length - patches.length;
      notice(
        !patches.length
          ? 'Nenhuma mudança. Confira o valor, o modo de preço e as filiais selecionadas.'
          : skipped
            ? patches.length +
              ' de ' +
              list.length +
              ' produtos modificados. Os demais já tinham esse valor ou não se aplicam ao destino.'
            : '',
      );
    }

    // A troca simples de modo usa a rotina nativa em lote.
    function plan(r) {
      const c = r.now.length === 1;
      if (common(r.raw) !== c) {
        if (!c && r.now.every((v) => same(v, [...r.base[0].slice(0, 2), '1']))) return 'split';
        if (c && r.source != null && same(r.now[0], [...r.base[r.source].slice(0, 2), null]))
          return 'origin' + r.source;
      }
      if (c && common(r.raw) && r.now[0][0] > 0 && r.now[0][0] === r.now[0][1]) return 'prices';
      return 'full';
    }
    async function success(path, params) {
      const result = await query(path, params);
      assert(
        result.length === 1 && String(result[0].cd_erro) === '0',
        result[0]?.ds_erro || 'Sem confirmação de ' + path,
      );
      return result[0];
    }
    async function batch(kind, list) {
      if (kind === 'prices') {
        const payload = list
          .map((r) => [r.id, decimal(r.now[0][0]), decimal(r.now[0][1])].join('@'))
          .join('|');
        return success(O + '/SalvarProdutos', { ENT_VC_PROD: payload });
      }
      const params = {};
      for (const name of 'ALTUND ALTGRP ALTFRAC ALTPROD ALTCCCOM ALTCCVEN ALTCEST MARKUP ALTCTRB ALTNCM ALTCFOP ALTORG ALTSIT ALTSERV ALTBAINSVEN ALTCCPRD ALTCOMPLX ALTBLC ALTPRC ALTEMB ALTVAL'.split(
        ' ',
      ))
        params['ENT_IT_' + name] = '0';
      return success(P + '/PCC0103003_EXEC', {
        ...params,
        ENT_NR_QTDDVAL: null,
        ENT_NR_PROD: list.map((r) => r.id).join('@.@'),
        ENT_IT_ALTPCFIL: 1,
        ENT_IT_PCFILIAL: kind === 'split' ? '2' : '1',
        ENT_NR_FILORI: kind === 'split' ? null : shops[list[0].source].id,
      });
    }
    // O perfil completo só replica o formato simples identificado nos testes.
    async function prepare(r, extra) {
      const x = r.raw;
      assert(
        extra &&
          extra.cc040_it_complx == null &&
          x.cc040_it_comp == 1 &&
          x.cc040_it_prod == 20 &&
          x.cc040_it_ccprd == null &&
          x.cc040_nr_infnut == null &&
          x.cc040_vc_infnut == null &&
          x.cc040_nr_rendsec == null &&
          x.cc040_nr_uprod == null &&
          x.cc045_vc_bar &&
          x.cc045_vc_codref &&
          cents(x.cc040_vl_custo) === 0,
        'Cadastro fora do perfil simples validado (venda, custo zero, sem receita ou composição especial).',
      );
      const islands = await query(B + '/QueryGetIlhasImpressaoVinculadas', {
        ENT_NR_PROD: r.id,
        ENT_NR_CODGRP: x.cc040_nr_codgrp,
      });
      assert(!islands.length, 'Vínculo de impressão exige edição nativa nesta beta.');
      const param = { Action: 'U', CC040_IT_COMPLX: 1, CC040_NR_RENDSEC: null, ENT_VC_ILHAS: null };
      for (const key of fields) {
        const field = key.replace(/^ENT_/, 'CC040_').toLowerCase();
        assert(Object.hasOwn(x, field), 'Campo ausente no cadastro ' + field);
        param[key] = x[field];
      }
      param.CC040_VL_CUSTO = 0;
      param.CC040_IT_PCFILIAL = isCommon(r) ? '1' : '2';
      if (isCommon(r)) {
        param.CC040_VL_VVISTA = decimal(r.now[0][0]);
        param.CC040_VL_VPRAZO = decimal(r.now[0][1]);
      }
      return param;
    }
    async function full(r, param) {
      const GUID = crypto.randomUUID().replaceAll('-', '');
      const Parameter = r.now.map(([a, b, pdv], i) => ({
        NR_NUM01: r.id,
        VC_ALFA01: r.raw.cc045_vc_bar,
        VC_ALFA02: r.raw.cc045_vc_codref,
        NR_NUM02: isCommon(r) ? '0.00' : 0,
        NR_NUM03: decimal(a),
        NR_NUM04: decimal(b),
        IT_INT03: isCommon(r) ? 0 : shops[i].id,
        IT_INT04: pdv ?? '1',
      }));
      const result = await post('MultiParamInsertLegacy', { GUID, TypeReg: 1, Schema: 'CC', Parameter });
      assert(
        Number(result?.Inserted) === Parameter.length,
        'Quantidade de registros temporários divergente.',
      );
      const ret = await success(B + '/PCC02001_EXEC', { ...param, CC040_VC_GUID: GUID });
      assert(String(ret.nr_prod) === r.id, 'Identificador de retorno divergente.');
      await post('LogApi', {
        Log: { VC_TRANSACTION: B, IT_OCORR: 30, VC_OCORR: 'Atualizou registro.' },
        Transaction: B,
      });
      await post('SyncTableApi', { CurrentProfile: B });
    }
    function confirmSave(msg) {
      if (!window.UIkit?.modal?.confirm || UIkit.modal.confirm.length < 3)
        return Promise.resolve(confirm(msg));
      return new Promise((resolve) =>
        UIkit.modal.confirm(
          esc(msg).replace(/\n/g, '<br>'),
          () => resolve(true),
          () => resolve(false),
          { labels: { Ok: 'Salvar alterações', Cancel: 'Cancelar' }, bgclose: false, keyboard: false },
        ),
      );
    }
    async function save() {
      const list = dirty();
      if (!list.length || locked) return;
      const n = list.filter((r) => common(r.raw) !== isCommon(r)).length;
      const heavy = list.filter((r) => plan(r) === 'full');
      const visible = new Set(shown);
      const hidden = list.filter((r) => !visible.has(r)).length;
      const msg =
        'Salvar ' +
        list.length +
        ' produtos em ' +
        affected(list) +
        ' filiais? ' +
        hidden +
        ' fora do filtro atual.\n' +
        n +
        ' trocas de modo. O preço comum substitui os valores individuais.\n' +
        heavy.length +
        ' cadastros exigem gravação completa. Não há reversão automática.\n' +
        list
          .slice(0, 8)
          .map((r) => r.ref + ' · ' + r.name)
          .join('\n') +
        (list.length > 8 ? '\n…' : '');
      if (!(await confirmSave(msg))) return;
      check();
      notice('Conferindo cadastro e filiais antes da gravação…');
      const [fresh, branchesNow, extras] = await Promise.all([
        products(),
        branches(),
        heavy.length ? query(P + '/QueryGetProdutos') : [],
      ]);
      assert(same(shops, branchesNow), 'Filiais alteradas. Reabra o editor.');
      const groups = new Map(),
        prepared = new Map(),
        errors = [];
      const freshById = new Map(),
        extraById = new Map();
      for (const x of fresh) freshById.set(id(x), freshById.has(id(x)) ? null : x);
      for (const x of extras) extraById.set(id(x), extraById.has(id(x)) ? null : x);
      for (const [i, r] of list.entries()) {
        notice('Conferindo ' + (i + 1) + ' de ' + list.length + ' · ' + r.ref);
        try {
          // Em preço comum puro, os dois valores já vêm no cadastro recém-consultado.
          const latest = freshById.get(r.id);
          assert(
            latest &&
              same(latest, r.raw) &&
              (plan(r) === 'prices'
                ? same([price(latest, 'cc040')], r.base)
                : same(await snapshot(r), r.base)),
            'Cadastro alterado desde a seleção. Recarregue.',
          );
          const k = plan(r);
          if (k === 'full') prepared.set(r, await prepare(r, extraById.get(r.id)));
          if (!groups.has(k)) groups.set(k, []);
          groups.get(k).push(r);
        } catch (e) {
          errors.push(r.ref + ' — ' + e.message);
        }
      }
      assert(
        !errors.length,
        'Nada enviado. Use Desfazer nos itens indicados ou recarregue a seleção.\n' + errors.join('\n'),
      );
      let sent = [],
        done = 0;
      try {
        for (const [k, group] of groups) {
          const limit = k === 'full' ? 1 : k === 'prices' ? 50 : 2;
          for (let i = 0; i < group.length; i += limit) {
            sent = group.slice(i, i + limit);
            notice('Salvando ' + (done + 1) + ' de ' + list.length + ' · ' + sent[0].ref);
            if (k === 'full') await full(sent[0], prepared.get(sent[0]));
            else await batch(k, sent);
            done += sent.length;
          }
        }
      } catch (e) {
        errors.push('Envio interrompido em ' + sent.map((r) => r.ref).join(', ') + ' — ' + e.message);
      }
      locked = true;
      try {
        notice('Relendo valores gravados…');
        const after = new Map((await products()).map((x) => [id(x), x]));
        let verified = 0;
        for (const r of list) {
          try {
            notice('Conferindo retorno · ' + r.ref + ' · ' + (verified + 1) + ' de ' + list.length);
            const raw = after.get(r.id);
            assert(
              raw && common(raw) === isCommon(r) && same(await snapshot({ ...r, raw }), r.now),
              'Modo, preço ou Venda PDV sem confirmação.',
            );
            r.raw = raw;
            r.base = structuredClone(r.now);
            r.source = null;
            verified++;
          } catch (e) {
            errors.push(r.ref + ' — ' + e.message);
          }
        }
        locked = !!errors.length;
        draw();
        notice(
          verified +
            ' de ' +
            list.length +
            ' produtos conferidos.' +
            (locked
              ? '\nConfira antes de repetir. Clique em Recarregar para voltar à seleção.\n' +
                errors.join('\n')
              : ''),
          locked,
        );
      } finally {
        if (locked) {
          $('[data-act=undo]').textContent = 'Recarregar';
          $('[data-act=save]').disabled = true;
        }
      }
    }
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('.cash')) {
        e.preventDefault();
        e.target.blur();
      }
    });
    el.oninput = (e) => {
      const t = e.target;
      if (t.id === 'search' || t.hasAttribute('data-filter')) {
        if (t.dataset.filter != null) filters[t.dataset.filter] = t.value;
        page = 0;
        draw();
        $('.scroll').scrollTop = 0;
      }
    };
    el.onchange = (e) => {
      const t = e.target,
        d = t.dataset;
      try {
        if (t.id === 'size') {
          size = +t.value;
          page = 0;
          draw();
        }
        if (t.id === 'op') toolbar();
        if (t.id === 'pickAll') {
          for (const r of shown) if (!r.blocked) picked[t.checked ? 'add' : 'delete'](r.id);
          draw();
        }
        if (t.id === 'allShops' || d.shop != null) {
          if (t.id === 'allShops') all('[data-shop]').forEach((b) => (b.checked = t.checked));
          targets = new Set(all('[data-shop]:checked').map((b) => +b.dataset.shop));
          toolbar();
        }
        const code = t.closest('tr')?.dataset.id;
        if (d.pick != null) {
          picked[t.checked ? 'add' : 'delete'](code);
          summary();
        }
        if (!d.field) return;
        const r = rows.find((x) => x.id === code),
          i = +d.index;
        if (d.field === 'mode') {
          let source;
          if (t.checked) {
            if (!$('#source').hidden && $('#source').value !== '') source = +$('#source').value;
            else {
              const answer = prompt(
                'Código da filial de origem\n' + shops.map((s) => s.id + ' — ' + s.name).join('\n'),
              );
              if (answer == null) {
                draw();
                return;
              }
              source = shops.findIndex((s) => s.id === answer.trim());
            }
          }
          apply([r], t.checked ? 'common' : 'split', 0, [], source);
        } else {
          const indices = i < 0 ? shops.map((_, j) => j) : [i];
          apply(
            [r],
            d.field === 'price' ? 'set' : t.checked ? 'on' : 'off',
            d.field === 'price' ? cents(t.value) : 0,
            indices,
          );
        }
      } catch (error) {
        draw();
        notice(error.message, true);
      }
    };
    el.onclick = (e) => {
      const button = e.target.closest('button');
      if (!button || busy) return;
      const { act, sort: s } = button.dataset;
      if (s != null) {
        dir = sort === +s ? -dir : 1;
        sort = +s;
        page = 0;
        draw();
        return;
      }
      run(async () => {
        if (act === 'exit' || act === 'undo') {
          if (dirty().length && !confirm('Descartar as edições locais pendentes?')) return;
          if (locked || (act === 'exit' && editing)) {
            locked = false;
            await load();
            return;
          }
          if (act === 'exit') {
            active.close();
            return;
          }
          rows.forEach((r) => {
            r.now = structuredClone(r.base);
            r.source = null;
          });
          draw();
          notice();
        }
        if (act === 'revert' && !locked) {
          const r = rows.find((row) => row.id === button.closest('tr').dataset.id);
          r.now = structuredClone(r.base);
          r.source = null;
          draw();
          notice();
        }
        if (act === 'edit') await edit();
        if (act === 'save') await save();
        if (act === 'prev' || act === 'next') {
          page += act === 'prev' ? -1 : 1;
          draw();
          $('.scroll').scrollTop = 0;
        }
        if (act === 'apply') {
          const op = $('#op').value;
          assert($('#dest').hidden || targets.size, 'Selecione pelo menos uma filial.');
          $('#dest').open = false;
          apply(
            shown,
            op,
            $('#value').hidden ? 0 : cents($('#value').value),
            [...targets],
            $('#source').value === '' ? null : +$('#source').value,
          );
        }
      });
    };
    run(load);
  }
});
mount('cloudfy-insumos-produtos',()=>{
  'use strict';
  const route = () => /^#\/H02SF0104S(?:[/?&]|$)/i.test(location.hash);
  const columns = [
    ['QIP_NR_QTD', 'Qtd. na receita', 4],
    ['QIP_NR_REND', 'Rendimento', 4],
    ['QIP_NR_CONSUMO', 'Qtd. por unidade', 4],
    ['QIP_VL_UNIT', 'Custo unitário (R$)', 2],
    ['QIP_VL_TOTAL', 'Custo na receita (R$)', 2]
  ];
  const clean = v => String(v ?? '').trim().toUpperCase();
  const number = v => clean(v) && Number.isFinite(Number(v)) ? Number(v) : null;
  const round = n => Number(n.toFixed(10));

  // O relatório traz códigos de exibição. A ficha exige o ID interno do produto.
  function indexByCode(records, id, ref) {
    const index = new Map();
    for (const row of records) {
      for (const key of new Set([clean(row[id]), clean(row[ref])])) {
        if (!key) continue;
        if (!index.has(key)) index.set(key, []);
        index.get(key).push(row);
      }
    }
    return (key, name, field) => (index.get(clean(key)) || []).filter(r => clean(r[field]) === clean(name));
  }

  // Arredonda só após somar as parcelas, inclusive nos empates como 12,655.
  function decimal(value, places) {
    const scale = 10 ** places;
    return Math.sign(value) * Math.round(round(Math.abs(value) * scale)) / scale;
  }

  function values(product, parts, lastCosts) {
    const units = new Set(parts.map(p => clean(p.CC041_VC_CODUND)));
    const yieldQty = number(product.CC040_NR_QTDEREC);
    const result = {QIP_NR_REND: yieldQty, QIP_VC_UND: null, QIP_NR_QTD: null,
      QIP_NR_CONSUMO: null, QIP_VL_UNIT: null, QIP_VL_TOTAL: null};
    if (!parts.length || units.size !== 1 || units.has('') ||
        new Set(parts.map(p => p.CC041_NR_PRODCOMP)).size !== 1) return result;
    result.QIP_VC_UND = [...units][0];
    const quantities = parts.map(p => number(p.CC041_NR_QTPRODCOMP));
    if (quantities.includes(null)) return result;
    const total = round(quantities.reduce((a,b) => a+b,0));
    result.QIP_NR_QTD = total;
    if (yieldQty > 0) result.QIP_NR_CONSUMO = decimal(total / yieldQty,4);
    // CC041_VL_CUSTOM e CC040_VL_CUSTO são custos médios e não entram no cálculo.
    const costs = parts.map(p => lastCosts.get(clean(p.CC041_NR_PRODCOMP)) ?? number(p.CC041_VL_CUSTO));
    if (!costs.includes(null)) {
      if (new Set(costs).size === 1) result.QIP_VL_UNIT = costs[0];
      result.QIP_VL_TOTAL = decimal(costs.reduce((sum,c,i) => sum + c * quantities[i],0),2);
    }
    return result;
  }

  const batchSize = 50, intervalMs = 30;
  const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
  // Uma fila por página, inclusive quando Visualizar é acionado novamente.
  let queue = Promise.resolve();
  let nextRequest = 0, count = 0;
  function query(service, name, params, alive) {
    const task = queue.then(async () => {
      const pause = nextRequest - Date.now();
      if (pause > 0) await wait(pause);
      if (!alive()) return [];
      if (name === "QueryGetProduto") count = 0;
      const pauseAfter = name === "QuerySearchProdComposto" && ++count % batchSize === 0;
      try {
        const result = await request(service,name,params);
        nextRequest = pauseAfter ? Date.now() + intervalMs : 0;
        return result;
      } catch (error) {
        nextRequest = Date.now() + 1000;
        throw error;
      }
    });
    queue = task.catch(() => {});
    return task;
  }

  function request(service, name, params) {
    return new Promise((resolve,reject) => {
      const timer = setTimeout(() => reject(Error('Tempo esgotado')), 45000);
      const fail = () => { clearTimeout(timer); reject(Error('Consulta indisponível')); };
      try {
        service.Exec({Query:'H02SF0102B/' + name, Parameters:params, ShowWaitWindow:false, Timeout:40000, OnError:fail,
          OnSucess(rows) {
            clearTimeout(timer);
            if (!Array.isArray(rows)) return fail();
            resolve(rows.map(row => Object.fromEntries(Object.entries(row).map(([k,v]) => [k.toUpperCase(),v]))));
          }});
      } catch { fail(); }
    });
  }

  async function enrich(rows, service, alive, progress) {
    const catalog = await query(service,'QueryGetProduto',{ENT_IT_SITUAC:1},alive);
    if (!alive()) return;
    const lastCosts = new Map(catalog.map(p => [clean(p.CC040_NR_PROD),number(p.CC040_VL_CULTCOM)]));
    const find = indexByCode(catalog,'CC040_NR_PROD','CC045_VC_CODREF');
    const tasks = new Map(), updates = new Map();
    for (const row of rows) {
      const matches = find(row.CC040_VC_CODPRO,row.CC040_VC_PRO,'CC040_VC_PROD');
      const id = matches[0]?.CC040_NR_PROD;
      if (!id || matches.some(p => p.CC040_NR_PROD !== id)) continue;
      if (!tasks.has(id)) tasks.set(id,{product:matches[0], targets:[]});
      tasks.get(id).targets.push(row);
    }
    let done = 0;
    if (tasks.size) progress(0,tasks.size);
    for (const [id,{product,targets}] of tasks) {
      if (!alive()) return;
      try {
        const recipe = await query(service,'QuerySearchProdComposto',{NR_PROD:id},alive);
        if (!alive()) return;
        const direct = recipe.filter(p => String(p.TP_REG)==='1' && !Number(p.CC041_NR_SEQPAI)
          && clean(p.CC041_NR_PROD)===clean(id));
        const lookup = indexByCode(direct,'CC041_NR_PRODCOMP','CC045_VC_CODREF');
        for (const row of targets) {
          const parts = lookup(row.CC040_VC_CODINS,row.CC040_VC_INS,'CC041_VC_PRODCOMP');
          updates.set(row,values(product,parts,lastCosts));
        }
      } catch { /* Mantém a linha disponível, sem inventar custos ou quantidades. */ }
      if (alive()) progress(++done,tasks.size);
    }
    return updates;
  }

  function workbook(rows,visible) {
    const utf = new TextEncoder();
    const xml = v => String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const ns = 'http://schemas.openxmlformats.org/';
    const sheet = ns+'spreadsheetml/2006/main';
    const rel = ns+'officeDocument/2006/relationships';
    const link = (kind,target) => `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${kind}" Target="${target}"/></Relationships>`;
    const groups = new Map();
    for (const row of rows) {
      const key = JSON.stringify([row.CC040_VC_CODPRO,row.CC040_VC_PRO]);
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(row);
    }
    const units = [...new Set(rows.map(r=>r.QIP_VC_UND).filter(Boolean))];
    const numFormats = ['0.0000','"R$" #,##0.00',...units.map(u =>
      '0.0000###### "' + String(u).replace(/["\\]/g,'') + '"')];
    const formats = numFormats.map((f,i)=>'<numFmt numFmtId="'+(164+i)+'" formatCode="'+xml(f).replaceAll('"','&quot;')+'"/>').join('');
    const xf = (font,fill,align,extra='',num=0) =>
      `<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="0" xfId="0" applyAlignment="1" applyFont="1" applyFill="1" applyNumberFormat="1"><alignment horizontal="${align}" vertical="center" ${extra}/></xf>`;
    const styles = [xf(0,0,'general'),xf(1,2,'left'),xf(2,3,'left','wrapText="1"'),xf(0,0,'left','indent="2" wrapText="1"'),
      ...numFormats.map((_,i)=>xf(0,0,'right','',164+i))];
    const totalStyle = styles.push(xf(2,3,'right','',165))-1;
    const styleSheet = `<styleSheet xmlns="${sheet}"><numFmts count="${numFormats.length}">${formats}</numFmts>
      <fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FF284957"/><sz val="11"/><name val="Calibri"/></font></fonts>
      <fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF526F7C"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE0EEF3"/></patternFill></fill></fills>
      <borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
      <cellXfs count="${styles.length}">${styles.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const extra = [
      ['CC040_VC_BXVEND','Baixa na venda',18,0],
      ['QIP_NR_REND','Rendimento',18,4],
      ['QIP_NR_CONSUMO','Qtd. por unidade',22,4],
      ['QIP_VL_UNIT','Custo unitário (R$)',23,5],
      ['QIP_VL_TOTAL','Custo na receita (R$)',25,5]
    ].filter(([key])=>visible.has(key));
    const headings = ['Código','Produto / Insumo','Qtd. na receita',...extra.map(c=>c[1])];
    const widths = [17,56,24,...extra.map(c=>c[2])];
    const unitCol = extra.findIndex(([key])=>key==='QIP_VL_UNIT');
    const lines = [];
    function add(data,style,child=false,group=null) {
      const n = lines.length+1;
      const height = Math.max(child?21:26,16*Math.ceil(String(data[1]).length/44));
      const cells = data.map((v,j)=>{
        const attrs = 'r="'+String.fromCharCode(65+j)+n+'" s="'+style[j]+'"';
        if (group && extra[j-3]?.[0]==='QIP_VL_TOTAL') {
          const col = String.fromCharCode(65+j);
          const range = col+(n+1)+':'+col+(n+group.length);
          const complete = group.every(row=>Number.isFinite(row.QIP_VL_TOTAL));
          const sum = complete ? decimal(group.reduce((acc,row)=>acc+row.QIP_VL_TOTAL,0),2) : '';
          const formula = 'IF(COUNT('+range+')='+group.length+',SUM('+range+'),"")';
          return '<c '+attrs+' t="'+(complete?'n':'str')+'"><f>'+formula+'</f><v>'+sum+'</v></c>';
        }
        if (v==null) return '<c '+attrs+'/>';
        if (child && extra[j-3]?.[0]==='QIP_VL_TOTAL' && Number.isFinite(data[2]) &&
            unitCol>=0 && Number.isFinite(data[3+unitCol])) {
          const ref = String.fromCharCode(68+unitCol)+n;
          return '<c '+attrs+' t="n"><f>IF(COUNT(C'+n+','+ref+')=2,ROUND(C'+n+'*'+ref+',2),"")</f><v>'+v+'</v></c>';
        }
        if (Number.isFinite(v)) return '<c '+attrs+' t="n"><v>'+v+'</v></c>';
        return '<c '+attrs+' t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
      });
      lines.push(`<row r="${n}" ht="${height}" customHeight="1" outlineLevel="${child?1:0}">${cells.join('')}</row>`);
    }
    add(headings,headings.map(()=>1));
    for (const group of groups.values()) {
      const p = group[0];
      add([p.CC040_VC_CODPRO,p.CC040_VC_PRO,null,...extra.map(([k])=>k==='QIP_NR_REND'?p[k]:null)],headings.map((_,j)=>extra[j-3]?.[0]==='QIP_VL_TOTAL'?totalStyle:2),false,group);
      for (const r of group) {
        const unit = units.indexOf(r.QIP_VC_UND);
        add([r.CC040_VC_CODINS,r.CC040_VC_INS,r.QIP_NR_QTD,...extra.map(([k])=>k==='QIP_NR_REND'?null:r[k])],
          [0,3,unit<0?4:6+unit,...extra.map(c=>c[3])],true);
      }
    }
    const files = {
      '[Content_Types].xml': `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      '_rels/.rels': link('officeDocument','xl/workbook.xml'),
      'xl/workbook.xml': `<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="Insumos vs Produtos" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': link('worksheet','worksheets/sheet1.xml').replace('</Relationships>',`<Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`),
      'xl/styles.xml':styleSheet,
      'xl/worksheets/sheet1.xml': `<worksheet xmlns="${sheet}"><sheetPr><outlinePr summaryBelow="0"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18" outlineLevelRow="1"/><cols>${widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')}</cols><sheetData>${lines.join('')}</sheetData></worksheet>`
    };
    // ZIP sem compressão. As referências ficam como texto, inclusive zeros à esquerda.
    const short = n => [n&255,n>>>8&255], long = n => [...short(n),...short(n>>>16)];
    const bytes = (...items) => Uint8Array.from(items.flat());
    const local = [], central = [];
    let offset = 0, size = 0;
    for (const [path,content] of Object.entries(files)) {
      const name = [...utf.encode(path)], data = utf.encode(content);
      let crc = -1;
      for (const b of data) {
        crc ^= b;
        for (let i=0;i<8;i++) crc = (crc>>>1) ^ ((crc&1) ? 0xedb88320 : 0);
      }
      const fields = [short(20),short(0),short(0),short(0),short(33),long(~crc),long(data.length),long(data.length),short(name.length),short(0)];
      const head = bytes(long(0x04034b50),fields.flat(),name);
      const entry = bytes(long(0x02014b50),short(20),fields.flat(),short(0),short(0),short(0),long(0),long(offset),name);
      local.push(head,data); central.push(entry);
      offset += head.length+data.length; size += entry.length;
    }
    return new Blob([...local,...central,bytes(long(0x06054b50),long(0),short(central.length),short(central.length),long(size),long(offset),short(0))],
      {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }


  async function download(grid) {
    const rows = await grid.GetDataReport();
    const visible = grid.Columns.filter(c => c.sknVisible !== false && c.sknField);
    if (!visible.length || !rows?.length) throw Error('Selecione as colunas e confira os filtros.');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(workbook(rows,new Set(visible.map(c=>c.sknField))));
    link.download = 'Insumos por produto.xlsx';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),60000);
  }

  function register(grid,compile) {
    let prefs = {};
    try { prefs = JSON.parse(localStorage.getItem(grid.getNomeTransacao())) || {}; } catch {}
    for (const [key,title,places] of columns) {
      if (grid.Columns.some(c => c.sknField === key)) continue;
      const fmt = places && new Intl.NumberFormat('pt-BR',{minimumFractionDigits:places, maximumFractionDigits:key==='QIP_NR_CONSUMO' || key==='QIP_VL_TOTAL' ? places : 10});
      const holder = angular.element('<div></div>');
      holder.data('$comDataGridController',{AddColumn(col) {
        col.getColumnText = () => title;
        col.sknVisible = prefs[title+key] !== false;
        col.sknReportTotalizar = false;
        col.GetLabelField = row => {
          const v = typeof row === 'object' ? row?.[key] : row;
          if (v == null) return undefined;
          const label = fmt ? fmt.format(v) : v;
          return key==='QIP_NR_QTD' && row?.QIP_VC_UND ? label+' '+row.QIP_VC_UND : label;
        };
        // ReportApi transforma zero numérico em null antes de chamar a fábrica.
        // Object(0) passa pela verificação booleana e serializa como número no JSON.
        col.sknCellFactoryReport = ({Data}) => key==='QIP_NR_QTD' && Data?.QIP_VC_UND
          ? col.GetLabelField(Data) : Data?.[key] === 0 ? Object(0) : Data?.[key];
        grid.Columns.push(col);
        if (grid.ColumnsReport && grid.ColumnsReport !== grid.Columns) grid.ColumnsReport.push(col);
      }});
      const node = angular.element('<com-column skn-field="'+key+'" skn-text="'+title+
        '" skn-align="'+(places?'right':'center')+'" skn-sort-numerico="'+!!places+'"></com-column>');
      holder.append(node);
      compile(node)(grid);
    }
  }

  const mounted = new WeakSet();
  function bind(grid,bar,injector,root) {
    root.classList.add('qip-report');
    const style = document.createElement('style');
    style.textContent = `
      .qip-report .qip-loading {display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 12px}
      .qip-report .qip-loading[hidden] {display:none}
      .qip-report .qip-loading progress {flex:1 1 160px;height:5px;border:0;border-radius:3px;
        overflow:hidden;background:#e3ebee;accent-color:#607d8b}
      .qip-report progress::-webkit-progress-bar {background:#e3ebee}
      .qip-report progress::-webkit-progress-value {background:#607d8b;transition:width 100ms linear}
      .qip-report progress::-moz-progress-bar {background:#607d8b}
      .qip-report .uk-overflow-container {overflow-x:auto}
      .qip-report table.uk-table {width:100%;table-layout:auto!important}
      .qip-report table.uk-table :is(th,td) {
        box-sizing:border-box; width:auto!important; max-width:none!important;
        padding:9px 10px!important; white-space:normal!important; overflow-wrap:anywhere;
      }
      .qip-report table.uk-table thead th {white-space:nowrap!important}
      .qip-report table.uk-table thead th>div {padding-right:22px;line-height:20px}
      .qip-report table.uk-table thead input {width:100%;min-width:0;max-width:100%;box-sizing:border-box}
      .qip-report table.uk-table tbody td.clAlign-right {white-space:nowrap!important}
      .qip-report table.uk-table tbody td span {white-space:inherit;overflow-wrap:anywhere}
      .qip-report table.uk-table thead th:nth-child(2),
      .qip-report table.uk-table thead th:nth-child(4) {min-width:210px;width:19%!important}
    `;
    root.append(style);
    register(grid,injector.get('$compile'));
    const service = injector.get('FacQuery');
    const context = () => {
      const company = injector.get('FacCCParameter').getCCParameter();
      return [company?.AD001_NR_EMPRESA,company?.AD002_NR_FILIAL].join('/');
    };
    const loading = document.createElement('div');
    loading.className = 'qip-loading uk-text-small';
    loading.hidden = true;
    const label = document.createElement('span');
    const meter = document.createElement('progress');
    meter.setAttribute('aria-label','Fichas técnicas processadas');
    loading.append(label,meter);
    bar.before(loading);
    const note = document.createElement('span');
    note.className = 'uk-text-muted uk-text-small';
    note.setAttribute('role','status');
    note.style.marginRight = 'auto';
    const excel = document.createElement('button');
    excel.type = 'button';
    excel.className = 'md-btn md-btn-success md-btn-wave-light';
    excel.textContent = 'XLSX';
    excel.title = 'Exportar insumos agrupados por produto, com quantidades e unidades';
    excel.style.marginRight = '10px';
    excel.onclick = () => download(grid).catch(() => {
      note.textContent = 'Confira as colunas e os filtros ou use Exportar.';
    });
    bar.prepend(note,excel);
    let version = 0, busy = false;
    const original = grid.OnExport;
    grid.OnExport = function(...args) {
      if (busy) { note.textContent = 'Aguarde as fichas técnicas para exportar.'; return; }
      return original.apply(this,args);
    };
    grid.$watchCollection('sknDataProvider', async rows => {
      const run = ++version, company = context();
      const alive = () => run === version && !grid.$$destroyed && route() &&
        grid.sknDataProvider === rows && context() === company;
      busy = !!rows?.length;
      excel.disabled = true;
      note.textContent = '';
      loading.hidden = !busy;
      meter.removeAttribute('value');
      label.textContent = 'Consultando produtos…';
      if (!busy) return;
      try {
        const updates = await enrich(rows,service,alive,(n,total) => {
          meter.max = total;
          meter.value = n;
          label.textContent = 'Fichas técnicas · '+n+' de '+total+' · '+Math.floor(n*100/total)+'%';
        });
        if (!alive()) return;
        grid.$evalAsync(() => {
          if (!alive()) return;
          let missing = 0;
          for (const row of rows) {
            const data = updates.get(row);
            row.QIP_VC_UND = data?.QIP_VC_UND ?? null;
            for (const [key] of columns) row[key] = data?.[key] ?? null;
            if (columns.some(([key]) => row[key] == null)) missing++;
          }
          grid.setDataProvider(rows);
          loading.hidden = true;
          busy = false;
          excel.disabled = false;
          note.textContent = missing ? missing+' de '+rows.length+' linhas com dados incompletos. Campos vazios indicam dados indisponíveis.' : '';
        });
      } catch {
        if (alive()) {
          loading.hidden = true;
          busy = false;
          excel.disabled = false;
          note.textContent = 'Fichas indisponíveis. Confira o acesso a Produtos e clique em Visualizar novamente.';
        }
      }
    });
    mounted.add(grid);
  }
  function mount() {
    if (!route() || !window.angular) return;
    for (const bar of document.querySelectorAll('.comToolBar')) {
      for (let node=bar.parentElement;node;node=node.parentElement) {
        const el = angular.element(node), grid = el.isolateScope?.();
        if (!Array.isArray(grid?.Columns) || !grid.setDataProvider) continue;
        if (!mounted.has(grid) && !grid.$$destroyed &&
            ['CC040_VC_CODINS','CC040_VC_CODPRO','CC040_VC_BXVEND'].every(k => grid.Columns.some(c => c.sknField===k))) {
          bind(grid,bar,el.injector(),node);
        }
        break;
      }
    }
  }
  Qook.poll(screen=>screen==='H02SF0104S',mount,500);
  mount();
});
mount('cloudfy-cadastro-produto',()=>{
  const formSelector = 'com-crud[skn-query-search="H02SF0102B/QueryGetProduto"][skn-model="RS"]';
  const pricePairs = new Map([
    ['RS.CC040_VL_VPRAZO', ['CC040_VL_VVISTA', 'CC040_VL_CUSTO']],
    ['RSFilial.VL_PRAZO', ['VL_VISTA', 'VL_CUSTO']],
    ['RSGradeFilial.VL_PRAZO', ['VL_VISTA', 'VL_CUSTO']],
    ['RSCodBarGrade.VL_PRAZO', ['VL_VISTA', 'VL_CUSTO']]
  ]);
  const priceFields = [...pricePairs.keys()].map(name => `[skn-field="${name}"]`).join(',');
  const isEmpty = value => value == null || value === '';

  function productScope(form) {
    const angularForm = window.angular?.element(form);
    for (let scope = angularForm?.scope(); scope; scope = scope.$parent) {
      if (Object.hasOwn(scope, 'OnNew') && typeof scope.OnNew === 'function' &&
          typeof scope.OnSave === 'function' && scope.Components && scope.RS) return scope;
    }
    return null;
  }

  function applyProductDefaults(record) {
    if (!record || Number(record.CC040_NR_PROD) > 0) return;
    record.CC040_IT_FRAC = '0';
    for (const field of ['CC040_VL_CUSTO', 'CC040_VL_VVISTA', 'CC040_VL_VPRAZO']) {
      if (isEmpty(record[field])) record[field] = '0.00';
    }
  }

  function mountProductForm(form, scope, signal) {
    const initialized = new WeakSet();
    const initializedPrices = new WeakSet();
    const controls = new Map();
    const mode = () => scope.Components.CRUD?.Mode;
    const originalOnNew = scope.OnNew;
    function onNew(...args) {
      const result = originalOnNew.apply(this, args);
      applyProductDefaults(scope.RS);
      if (scope.RS && !Number(scope.RS.CC040_NR_PROD)) initialized.add(scope.RS);
      return result;
    }
    scope.OnNew = onNew;
    const stopDefaults = scope.$watchGroup([mode, () => scope.RS], ([currentMode, record]) => {
      if (currentMode !== 'I' || !record || initialized.has(record)) return;
      initialized.add(record);
      applyProductDefaults(record);
    });
    scope.$evalAsync();

    function addControl(field, input, fieldScope, record, cash, term) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'qook-product-price-link';
      button.setAttribute('aria-label', 'Vincular preço a prazo ao preço à vista');
      const icon = document.createElement('i');
      icon.className = 'material-icons';
      icon.setAttribute('aria-hidden', 'true');
      button.append(icon);
      const wrapper = input.parentElement;
      wrapper.classList.add('qook-product-price-pair');
      wrapper.append(button);
      const productId = scope.RS.CC040_NR_PROD;
      const active = () => !signal.aborted && mode() === 'U' &&
        scope.RS?.CC040_NR_PROD === productId && input.isConnected &&
        fieldScope.$eval(field.getAttribute('skn-field').split('.')[0]) === record;
      let linked = true;
      function sync() {
        if (linked && active() && !input.disabled && record[term] !== record[cash]) record[term] = record[cash];
      }
      function render() {
        input.readOnly = linked;
        button.setAttribute('aria-pressed', String(linked));
        button.title = linked ? 'Desvincular os preços' : 'Igualar o preço a prazo ao preço à vista';
        icon.textContent = linked ? 'link' : 'link_off';
      }
      const stopPrices = fieldScope.$watchGroup([() => record[cash], () => record[term], () => input.disabled], sync);
      button.addEventListener('click', () => {
        if (!active() || input.disabled) return;
        fieldScope.$evalAsync(() => {
          if (!active() || input.disabled) return;
          linked = !linked;
          sync();
          render();
        });
      });
      render();
      fieldScope.$evalAsync(sync);
      return {
        active,
        refresh() { button.disabled = input.disabled; },
        remove() {
          stopPrices();
          if (linked) input.readOnly = false;
          wrapper.classList.remove('qook-product-price-pair');
          button.remove();
        }
      };
    }

    function scan() {
      for (const [input, control] of controls) {
        if (control.active()) control.refresh();
        else {
          control.remove();
          controls.delete(input);
        }
      }
      const currentMode = mode();
      if (currentMode !== 'I' && currentMode !== 'U') return;
      for (const field of form.querySelectorAll(priceFields)) {
        const input = field.querySelector('input[ng-model="sknField"]');
        if (!input?.getClientRects().length) continue;
        const name = field.getAttribute('skn-field');
        const [model, term] = name.split('.');
        const [cash, cost] = pricePairs.get(name);
        const fieldScope = window.angular.element(field).scope();
        const record = fieldScope?.$eval(model);
        if (!record) continue;
        if (currentMode === 'I' && model !== 'RS' && !initializedPrices.has(record)) {
          initializedPrices.add(record);
          fieldScope.$evalAsync(() => {
            if (signal.aborted || mode() !== 'I' || fieldScope.$eval(model) !== record) return;
            for (const key of [cash, term, cost]) {
              if (isEmpty(record[key])) record[key] = '0.00';
            }
          });
        }
        if (currentMode === 'U' && !controls.has(input) && !input.readOnly) {
          controls.set(input, addControl(field, input, fieldScope, record, cash, term));
        }
      }
    }

    return {
      scan,
      close() {
        stopDefaults();
        if (scope.OnNew === onNew) scope.OnNew = originalOnNew;
        for (const control of controls.values()) control.remove();
        controls.clear();
      }
    };
  }

  Qook.screen(route => route === 'H02SF0102B', ({ signal, every, css, onExit }) => {
    let form;
    let scope;
    let editor;
    css(`
      ${formSelector} .qook-product-price-pair { position: relative; }
      ${formSelector} .qook-product-price-pair > input { padding-inline-end: 32px; }
      ${formSelector} .qook-product-price-link {
        position: absolute; inset-inline-end: 0; bottom: 2px; z-index: 1;
        padding: 2px 4px; border: 0; background: transparent; color: inherit;
        line-height: 1; cursor: pointer;
      }
      ${formSelector} .qook-product-price-link[aria-pressed="true"] { color: var(--qook-accent, #1976d2); }
      ${formSelector} .qook-product-price-link:disabled { opacity: .45; cursor: default; }
    `);
    function scan() {
      const nextForm = [...document.querySelectorAll(formSelector)].find(node => node.getClientRects().length);
      const nextScope = nextForm && productScope(nextForm);
      if (nextForm !== form || nextScope !== scope) {
        editor?.close();
        form = nextForm;
        scope = nextScope;
        editor = scope ? mountProductForm(form, scope, signal) : null;
      }
      editor?.scan();
    }
    scan();
    every(scan, 250);
    onExit(() => editor?.close());
  });
});
});
})();

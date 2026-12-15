// ==UserScript==
// @name         Cloudfy — Cópia rápida de produto [Beta]
// @namespace    qook.cloudfy.beta
// @version      0.2.0
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-copia-produto.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-copia-produto.user.js
// ==/UserScript==

// Qook Tools · somente um canal executa em cada página.
((runTool) => {
  'use strict';
  const meta = GM_info.script;
  const id = 'cloudfy-copia-produto';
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
  setInterval(scan,350);
  scan();
});

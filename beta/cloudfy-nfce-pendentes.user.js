// ==UserScript==
// @name         Cloudfy - NFC-e — Cupons pendentes [Beta]
// @namespace    qook.cloudfy.beta
// @version      0.2.0
// @match        https://app.cloudfy.net.br/site/*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-nfce-pendentes.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-nfce-pendentes.user.js
// ==/UserScript==

// Qook Tools · somente um canal executa em cada página.
((runTool) => {
  'use strict';
  const meta = GM_info.script;
  const id = 'cloudfy-nfce-pendentes';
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
  const screen = /^#\/H02SF0109H(?:[/?&]|$)/i;
  const pending = row => String(row?.CC081_IT_SITUAC) === '40';
  const list = scope => scope.DP?.DpNFE;
  const inPending = scope => screen.test(location.hash) && !scope.$$destroyed &&
    !scope.EmitirNfe && String(scope.FieldAtual) === '40' && Array.isArray(list(scope));

  function findTable() {
    for (const toolbar of document.querySelectorAll('.comToolBar')) {
      for (let node = toolbar.parentElement; node; node = node.parentElement) {
        const grid = angular.element(node).isolateScope?.();
        if (!Array.isArray(grid?.Columns)) continue;
        if (!grid.Columns.some(c => c.sknField === 'CC081_VC_NNFE')) break;
        for (const candidate of [grid.sknCompilerScope, grid, angular.element(node).scope?.()]) {
          for (let scope = candidate; scope; scope = scope.$parent) {
            if (Object.hasOwn(scope,'OnRowFactor') && typeof scope.CorrigirNFCe === 'function' &&
                typeof scope.DownloadXML === 'function') return { scope, toolbar, grid };
          }
        }
        break;
      }
    }
  }

  // Reproduz a multiplicação decimal e o arredondamento do subtotal da linha
  // antes de somar. A grade usa vírgula e o objeto de emissão usa ponto.
  function decimal(value) {
    let str = String(value ?? '').trim();
    if (str.includes(',')) str = str.replaceAll('.', '').replace(',', '.');
    if (!/^\d+(?:\.\d+)?$/.test(str)) throw Error('Valor inválido na conferência dos itens.');
    const [whole, fraction = ''] = str.split('.');
    return [BigInt(whole + fraction), 10n ** BigInt(fraction.length)];
  }

  function cents(amount, quantity = 1) {
    const [a, b] = decimal(amount);
    const [q, d] = decimal(quantity);
    const divisor = b * d;
    return (a * q * 100n + divisor / 2n) / divisor;
  }

  // Soma apenas os valores já calculados para itens com grupo de ICMS.
  // A ficha omite o campo monetário nos itens com CST 06.
  function contribution(items, tax) {
    let sum = 0n;
    for (const item of items) {
      if (!String(item.CC073_IT_STICMS ?? '').trim()) return null;
      const value = item['CC073_VL_' + tax];
      if (value == null || value === '') {
        if (!/^0?6$/.test(String(item['CC073_IT_ST' + tax]))) return null;
        continue;
      }
      sum += cents(value);
    }
    return sum;
  }

  function alignTotals(scope) {
    const row = scope.Correcao;
    const rejected = String(row?.CC081_IT_SITUAC) === '90' &&
      ['564','531','602','603'].includes(String(row.CC081_IT_CODRET));
    if (!pending(row) && !rejected) return;
    const items = scope.RS?.CC073, totals = scope.Totais;
    if (!Array.isArray(items) || !items.length || !totals) return;
    let products = 0n, base = 0n, complete = true;
    for (const item of items) {
      products += cents(item.CC073_VL_PROD, item.CC073_NR_QTD);
      const value = item.CC073_VL_BCICMS;
      if (value == null || value === '') complete = false;
      else base += cents(value);
    }
    // Só corrige diferenças compatíveis com arredondamento por item.
    const tolerance = BigInt(Math.ceil(items.length / 2));
    const check = (key, expected) => {
      const diff = cents(totals[key]) - expected;
      if (diff > tolerance || diff < -tolerance)
        throw Error('Diferença acima do arredondamento esperado. Revise os itens e os totais antes de emitir.');
    };
    check('TotalProdutos', products);
    if (complete) check('TotalBCICMS', base);
    const updates = { TotalProdutos: Number(products) / 100 };
    if (complete) updates.TotalBCICMS = Number(base) / 100;
    for (const tax of ['PIS', 'COFINS']) {
      const key = 'Total' + tax;
      const expected = contribution(items, tax);
      if (expected == null || totals[key] == null) continue;
      check(key, expected);
      updates[key] = Number(expected) / 100;
    }
    // O assistente copia estes mesmos totais para CC072_VL_PIS e CC072_VL_COFINS.
    // Preserve a composição do campo Total da Cloudfy e o valor comercial da NFC-e.
    if (updates.TotalPIS != null || updates.TotalCOFINS != null) {
      const keys = ['TotalICMS', 'TotalICMSST', 'TotalPIS', 'TotalCOFINS', 'TotalIPI'];
      const parts = keys.map(key => updates[key] ?? totals[key]);
      if (parts.every(n => Number.isFinite(n))) updates.Total = parts.reduce((sum,n) => sum+n,0);
    }
    Object.assign(totals, updates);
  }

  function fiscalKey(value) {
    const key = String(value || '').trim();
    if (!/^\d{44}$/.test(key) || key.slice(20,22)!=='65') return null;
    return { series:Number(key.slice(22,25)), number:Number(key.slice(25,34)) };
  }

  function parseFiscal(series, number) {
    if (!/^\d{1,3}$/.test(series) || Number(series)<1 || Number(series)>889)
      throw Error('Informe uma série de 1 a 889. A opção automática mantém a configuração da Cloudfy.');
    if (!/^\d{1,9}$/.test(number) || Number(number)<1)
      throw Error('Informe um número de NFC-e entre 1 e 999999999.');
    return {series:Number(series),number:Number(number)};
  }

  function fiscalEditor(scope) {
    let box, source, requested, enabled, series, number, warning;
    const eligible = row => ['40','90'].includes(String(row?.CC081_IT_SITUAC));
    function reset() {
      box?.remove();
      box = source = requested = null;
    }
    function sync() {
      const row = scope.Correcao;
      if (!scope.EmitirNfe || row!==source || !eligible(row)) reset();
      if (!scope.EmitirNfe || !eligible(row) || Number(scope.DP?.WizardStep)!==4) return;
      const section = document.querySelector('section[ng-show="DP.WizardStep == 4"] [ng-click="Emitir()"]')?.closest('section');
      if (!section) return;
      if (box) {
        if (!section.contains(box)) section.prepend(box);
        return;
      }
      source = row;
      box = document.createElement('div');
      box.className = 'md-card md-card-content uk-margin-bottom';
      box.style.padding = '16px';
      box.innerHTML = `<div style="display:flex;align-items:center;gap:12px 24px;flex-wrap:wrap">
        <strong>Numeração fiscal da NFC-e</strong><span class="uk-text-muted"></span>
        <label style="cursor:pointer"><input type="checkbox"> Informar série e número manualmente</label></div>
        <div hidden style="margin-top:16px">
          <div style="display:flex;gap:20px;flex-wrap:wrap">
            <label>Série fiscal<input type="text" inputmode="numeric" class="md-input" autocomplete="off" style="width:100px"></label>
            <label>Número da NFC-e<input type="text" inputmode="numeric" class="md-input" autocomplete="off" style="width:180px"></label>
          </div>
          <p class="uk-text-muted">Beta · A Cloudfy pode substituir a numeração. Confira a disponibilidade antes de emitir e verifique a chave retornada.</p>
          <div class="uk-text-danger" role="alert"></div>
        </div>`;
      [enabled,series,number] = box.querySelectorAll('input');
      warning = box.querySelector('[role=alert]');
      const old = fiscalKey(row.CC081_VC_CHAVE);
      series.value = String(old?.series || Number(row.CC081_NR_SERIENC) || '');
      number.value = String(old?.number || Number(row.CC081_NR_NFE) || '');
      box.querySelector('span').textContent = 'Caixa '+row.CC081_NR_CAIXA+' · Cupom '+row.CC081_NR_CUPOM+
        (old ? ' · Chave anterior: série '+old.series+', nº '+old.number : '');
      enabled.onchange = () => {
        box.lastElementChild.hidden = !enabled.checked;
        warning.textContent = '';
        if (enabled.checked) series.focus();
      };
      box.onkeydown = event => {
        if (event.key==='Enter') { event.preventDefault(); event.stopPropagation(); }
      };
      const heading = section.querySelector('h2');
      if (heading) heading.after(box); else section.prepend(box);
    }
    function submit(send) {
      requested = null;
      if (!box || !enabled.checked) return send();
      if (source!==scope.Correcao || !eligible(source) || !scope.EmitirNfe ||
          Number(scope.DP?.WizardStep)!==4 || !box.isConnected) {
        window.alert('Confira o cupom e reabra a revisão antes de emitir.');
        return;
      }
      let choice;
      try { choice = parseFiscal(series.value.trim(),number.value.trim()); }
      catch (err) { warning.textContent = err.message; return; }
      warning.textContent = '';
      if (!window.confirm('Cupom '+source.CC081_NR_CUPOM+' · Caixa '+source.CC081_NR_CAIXA+
        '\nSolicitar série '+choice.series+' e NFC-e nº '+choice.number+'?\n\n'+
        'A disponibilidade e a aceitação pelo servidor não foram verificadas. Confirme somente se a venda ainda não foi autorizada.')) return;
      requested = choice;
      // Emitir lê Correcao sincronamente. A grade e a identificação de origem ficam intactas.
      const original = scope.Correcao;
      scope.Correcao = {...original,CC081_NR_SERIENC:choice.series,CC081_NR_NFE:choice.number};
      try { return send(); }
      finally { scope.Correcao = original; }
    }
    const stop = scope.$watchGroup(['EmitirNfe','Correcao','DP.WizardStep','RS.ChaveNFE'],()=>{
      if (!scope.EmitirNfe || scope.Correcao!==source) return reset();
      if (!requested || Number(scope.DP?.WizardStep)!==5 || !scope.RS?.ChaveNFE) return;
      const actual = fiscalKey(scope.RS.ChaveNFE);
      const choice = requested;
      requested = null;
      if (!actual || actual.series!==choice.series || actual.number!==choice.number) {
        window.alert('Numeração solicitada: série '+choice.series+', nº '+choice.number+'.\n'+
          (actual?'Chave retornada: série '+actual.series+', nº '+actual.number+'.':'Não foi possível conferir a chave retornada.')+
          '\nConfira a situação da nota na Cloudfy antes de qualquer nova emissão.');
      }
    });
    return {sync,submit,dispose(){stop();reset();}};
  }

  function installTotals(scope, fiscal) {
    const step = scope.GoToStep4, emit = scope.Emitir;
    if (typeof step !== 'function' || typeof emit !== 'function') return () => {};
    function review() {
      try { alignTotals(scope); return true; }
      catch (err) { window.alert(err.message); return false; }
    }
    function goToReview() {
      const result = step.apply(this, arguments);
      review();
      return result;
    }
    function manualEmission() {
      return fiscal.submit(() => { if (review()) return emit.apply(this, arguments); });
    }
    scope.GoToStep4 = goToReview;
    scope.Emitir = manualEmission;
    return () => {
      if (scope.GoToStep4 === goToReview) scope.GoToStep4 = step;
      if (scope.Emitir === manualEmission) scope.Emitir = emit;
    };
  }

  // A grade recria as linhas ao filtrar, paginar e voltar da janela tributária.
  function installTaxAccess(scope) {
    const selector = '[ng-click^="SelecionaProduto(RS.CC073["]';
    const modal = 'main[ng-controller="H02SF0109H-2"]';
    const buttons = new Set();
    let waiting = false, timer;
    function resolve(tr) {
      const grid = scope.Components?.DataGridProd;
      const items = scope.RS?.CC073;
      const data = angular.element(tr).scope?.()?.Data;
      const index = data?.sknIndex;
      if (!grid || !Number.isInteger(index) || index < 0 || !Array.isArray(items) ||
          !items[index] || grid.sknDataProvider?.[index] !== items[index] ||
          !grid.sknDataProviderFiltered?.includes(data)) return null;
      return items[index];
    }
    function opened() {
      return !!document.querySelector(modal);
    }
    function release() {
      waiting = false;
      clearTimeout(timer);
    }
    function click(event) {
      if (!screen.test(location.hash) || !scope.EmitirNfe || scope.$$destroyed) return;
      const target = event.target.closest?.('.qook-tax-info,' + selector);
      const tr = target?.closest('tr');
      if (!tr || typeof scope.SelecionaProduto !== 'function') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (waiting || opened()) return;
      const product = resolve(tr);
      if (!product) {
        window.alert('A lista de produtos mudou. Confira a linha e clique novamente.');
        return;
      }
      waiting = true;
      scope.$evalAsync(() => {
        if (!waiting || !tr.isConnected || !scope.EmitirNfe || scope.$$destroyed ||
            !screen.test(location.hash) || resolve(tr) !== product || opened()) {
          release();
          return;
        }
        try {
          scope.SelecionaProduto(product);
          timer = setTimeout(() => {
            release();
            if (!opened() && scope.EmitirNfe && screen.test(location.hash) && !scope.$$destroyed)
              window.alert('A Cloudfy ainda não abriu Informações tributárias. Confira se a janela carregou antes de tentar de novo.');
          }, 12000);
        } catch (error) {
          release();
          console.warn('[Qook] Falha ao abrir Informações tributárias',error);
          window.alert('A Cloudfy não conseguiu abrir Informações tributárias.');
        }
      });
    }
    function sync() {
      if (!scope.EmitirNfe || opened()) {
        release();
        return;
      }
      for (const button of buttons) if (!button.isConnected) buttons.delete(button);
      if (!scope.Components?.DataGridProd || typeof scope.SelecionaProduto !== 'function') return;
      for (const badge of document.querySelectorAll('tr .uk-badge-notification')) {
        const tr = badge.closest('tr');
        if (!tr || tr.querySelector('.qook-tax-info') || !resolve(tr)) continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'qook-tax-info md-icon material-icons md-color-blue-500';
        button.title = 'Informações tributárias';
        button.setAttribute('aria-label',button.title);
        button.textContent = 'trending_down';
        button.style.cssText = 'border:0;background:transparent;padding:0;margin-left:5px;vertical-align:middle;cursor:pointer;font-size:20px';
        badge.after(button);
        buttons.add(button);
      }
    }
    document.addEventListener('click',click,true);
    return { sync, dispose() {
      release();
      document.removeEventListener('click',click,true);
      for (const button of buttons) button.remove();
      buttons.clear();
    }};
  }

  function addActions({ scope, toolbar, grid }) {
    const fiscal = fiscalEditor(scope);
    const removeTotals = installTotals(scope, fiscal);
    const tax = installTaxAccess(scope);
    const original = scope.OnRowFactor;
    const ids = new WeakMap();
    let seq = 0, opening = null, timeout;
    const bar = document.createElement('span');
    bar.style.cssText = 'display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 8px';
    const status = document.createElement('small');
    status.setAttribute('role','status');
    status.style.color = '#526572';

    function ready(row, index) {
      return toolbar.isConnected && inPending(scope) && pending(row) &&
        list(scope)[index] === row && grid.sknDataProvider?.[index] === row;
    }
    function run(row, index, xml) {
      if (!ready(row,index) || opening) return;
      status.textContent = '';
      if (xml) {
        scope.DownloadXML(row,true);
        return;
      }
      opening = row;
      status.textContent = 'Consultando cupom ' + row.CC081_NR_CUPOM + '…';
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        if (opening === row && ready(row,index)) {
          status.textContent = 'A correção ainda não abriu. Confira o retorno da Cloudfy antes de tentar novamente.';
        }
        opening = null;
      }, 15000);
      try {
        scope.CorrigirNFCe(row);
      } catch (error) {
        opening = null;
        status.textContent = 'Não foi possível abrir a correção.';
        throw error;
      }
    }

    // A grade compila o menu uma vez por célula. Revalide a identidade após filtros e recargas.
    function invoke(event, index, token, xml) {
      event.preventDefault();
      event.stopPropagation();
      const row = list(scope)?.[index];
      if (row && ids.get(row) === token) run(row,index,xml);
    }
    function factory(data,index) {
      const row = list(scope)?.[index];
      if (!inPending(scope) || !pending(row) || !Number.isSafeInteger(index) || index < 0)
        return original.apply(this,arguments);
      if (!ids.has(row)) ids.set(row,++seq);
      const args = '$event,' + index + ',' + ids.get(row);
      return '<i class="md-icon material-icons md-color-blue-500" data-uk-tooltip title="Baixar XML" ng-click="qookPending(' + args + ',true)">file_download</i>' +
        '<i class="md-icon material-icons md-color-red-500" data-uk-tooltip title="Corrigir NFC-e" ng-click="qookPending(' + args + ',false)">build</i>';
    }
    scope.qookPending = invoke;
    scope.OnRowFactor = factory;
    function action(label, xml) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'md-btn md-btn-small' + (xml ? '' : ' md-btn-primary');
      button.textContent = label;
      button.onclick = event => {
        event.preventDefault();
        event.stopPropagation();
        if (!inPending(scope)) return;
        const rows = list(scope).filter(r => r.sknCheckBoxActive);
        if (rows.length !== 1 || !pending(rows[0])) {
          status.textContent = 'Selecione apenas um cupom pendente.';
          return;
        }
        const row = rows[0], index = list(scope).indexOf(row);
        scope.$evalAsync(() => run(row,index,xml));
      };
      bar.append(button);
      return button;
    }
    const edit = action('Corrigir NFC-e',false);
    const xml = action('Baixar XML',true);
    bar.append(status);
    toolbar.append(bar);
    let previous;
    function sync() {
      fiscal.sync();
      tax.sync();
      const visible = inPending(scope);
      bar.style.display = visible ? 'inline-flex' : 'none';
      if (!visible || previous !== list(scope)) {
        previous = list(scope);
        clearTimeout(timeout);
        opening = null;
        status.textContent = '';
      }
      edit.disabled = xml.disabled = !!opening;
    }
    sync();
    return { sync, alive: () => bar.isConnected && !scope.$$destroyed && !grid.$$destroyed,
      dispose() {
        clearTimeout(timeout);
        fiscal.dispose();
        tax.dispose();
        removeTotals();
        bar.remove();
        if (scope.OnRowFactor === factory) scope.OnRowFactor = original;
        if (scope.qookPending === invoke) delete scope.qookPending;
      }
    };
  }

  let active;
  function mount() {
    if (active && (!screen.test(location.hash) || !active.alive())) {
      active.dispose();
      active = null;
    }
    if (!window.angular || !screen.test(location.hash)) return;
    if (active) return active.sync();
    const table = findTable();
    if (table) active = addActions(table);
  }
  setInterval(mount,400);
  mount();
});

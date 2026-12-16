// ==UserScript==
// @name         Cloudfy - NFC-e — Cupons pendentes [Beta]
// @namespace    qook.cloudfy.beta
// @version      0.1.2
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

  function installTotals(scope) {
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
      if (review()) return emit.apply(this, arguments);
    }
    scope.GoToStep4 = goToReview;
    scope.Emitir = manualEmission;
    return () => {
      if (scope.GoToStep4 === goToReview) scope.GoToStep4 = step;
      if (scope.Emitir === manualEmission) scope.Emitir = emit;
    };
  }

  function addActions({ scope, toolbar, grid }) {
    const removeTotals = installTotals(scope);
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

// ==UserScript==
// @name         Cloudfy - Entrada de mercadorias [Beta]
// @namespace    qook.cloudfy.beta
// @version      0.1.0
// @match        https://app.cloudfy.net.br/site/*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-entrada-mercadorias.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-entrada-mercadorias.user.js
// ==/UserScript==

// Qook Tools · somente um canal executa em cada página.
((runTool) => {
  'use strict';
  const meta = GM_info.script;
  const id = 'cloudfy-entrada-mercadorias';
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
  const route = /^#\/H02SF0130A(?:[/?&]|$)/i;
  const format = new Intl.NumberFormat('pt-BR', {
    useGrouping: false, minimumFractionDigits: 4, maximumFractionDigits: 4
  });

  function attach(output, scope, util) {
    const section = output.closest('section');
    const line = output.closest('[ng-show*="ProdutoImportar.Conversao"]');
    if (!section || !line) return;
    const field = document.createElement('span');
    field.className = 'qook-received';
    field.innerHTML = `<input type="text" inputmode="decimal" autocomplete="off"
      aria-label="Quantidade recebida em estoque" placeholder="Informar">
      <span></span><small role="alert"></small>`;
    const [input, unit, error] = field.children;
    output.after(field);
    output.hidden = true;
    line.classList.add('qook-conversion');
    let dirty = false;

    function reset() {
      dirty = false;
      error.textContent = '';
      input.removeAttribute('aria-invalid');
      const item = scope.DP.ProdutoImportar;
      unit.textContent = item?.UnidadeMedida || '';
      input.disabled = !unit.textContent || !(util.ParseValor(item?.CP032_NR_QTD) > 0);
      const value = item?.Conversao ? util.ParseValor(scope.CalcQtd().split(' ')[0]) : NaN;
      input.value = value > 0 ? format.format(value) : '';
    }

    function fail(message) {
      error.textContent = message;
      input.setAttribute('aria-invalid', 'true');
      return false;
    }

    function commit() {
      if (!dirty) return true;
      const item = scope.DP.ProdutoImportar;
      const raw = input.value.trim();
      const target = Number(raw.replace(',', '.'));
      if (!/^\d+(?:[,.]\d{1,4})?$/.test(raw) || !(target > 0) || !Number.isSafeInteger(Math.round(target * 1e4)))
        return fail('Informe uma quantidade positiva com até 4 casas decimais. Esc para cancelar.');
      const purchase = util.ParseValor(item.CP032_NR_QTD);
      const factor = Math.round(target / purchase * 1e6);
      if (!Number.isSafeInteger(factor) || factor <= 0)
        return fail('Confira a quantidade da compra e a conversão. Esc para cancelar.');

      // A etapa seguinte recebe o fator, não a quantidade digitada.
      const previous = item.Conversao;
      let accepted = false;
      item.Conversao = (factor / 1e6).toFixed(6).replace('.', ',');
      try {
        const result = scope.CalcQtd().split(' ')[0];
        accepted = util.ParseValor(result) === target;
      } finally {
        if (!accepted) item.Conversao = previous;
      }
      if (!accepted) return fail('A conversão com 6 casas não reproduz essa quantidade. Ajuste ou pressione Esc.');
      scope.$apply();
      reset();
      return true;
    }

    input.onfocus = () => input.select();
    input.oninput = () => { dirty = true; error.textContent = ''; };
    input.onblur = commit;
    input.onkeydown = event => {
      if (!['Enter', 'Escape'].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape') reset();
      if (commit()) input.blur();
    };
    function guard(event) {
      if (dirty && event.target.closest('button, a, [role="button"], com-tool-button-bar, [skn-on-click*="PopUpNenhumProduto"]') && !commit()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        input.focus();
      }
    }
    section.addEventListener('click', guard, true);
    const unwatch = scope.$watchGroup([
      'DP.WizardStep', 'DP.ProdutoImportar', 'DP.ProdutoImportar.CC044_NR_PROD',
      'DP.ProdutoImportar.UnidadeMedida', 'DP.ProdutoImportar.CP032_NR_QTD',
      'DP.ProdutoImportar.Conversao'
    ], reset);
    return () => {
      unwatch();
      section.removeEventListener('click', guard, true);
      line.classList.remove('qook-conversion');
      output.hidden = false;
      field.remove();
    };
  }

  const style = document.createElement('style');
  style.textContent = `
    .qook-conversion.ng-hide:not(.ng-hide-animate).ng-hide { display:block!important }
    .qook-received { display:flex; align-items:baseline; gap:5px; flex-wrap:wrap; color:#ef8c00 }
    .qook-received input { width:9ch; max-width:100%; padding:0; border:0; background:transparent;
      border-bottom:1px solid #aaa; color:inherit; font:inherit; outline:none }
    .qook-received input:focus { border-color:#1976d2; box-shadow:0 1px #1976d2 }
    .qook-received small { flex-basis:100%; font:normal 13px/1.4 sans-serif; color:#b71c1c }
    .qook-received small:empty { display:none }`;
  document.head.append(style);
  let active, detach;
  function sync() {
    if (active?.isConnected && route.test(location.hash)) return;
    detach?.();
    active = detach = null;
    if (!route.test(location.hash) || !window.angular) return;
    const output = document.querySelector('span[ng-bind="CalcQtd()"]');
    if (!output) return;
    const element = angular.element(output);
    const scope = element.scope?.();
    const injector = element.injector?.();
    if (!scope?.DP || !scope.CalcQtd || !injector?.has('FacUtil')) return;
    detach = attach(output, scope, injector.get('FacUtil'));
    if (detach) active = output;
  }
  setInterval(sync, 500);
  sync();
});

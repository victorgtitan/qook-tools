// ==UserScript==
// @name         Qook Interface
// @namespace    qook.cloudfy
// @version      1.0.0
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/scripts/qook-interface.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/scripts/qook-interface.user.js
// ==/UserScript==

// Gerado por .github/interface.mjs. Edite os módulos de origem.
(() => {
  'use strict';
  const id = 'qook-interface';
  const channel = 'scripts';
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
        'H02SF0101R', // Praças de terminais, incluindo a Seleção personalizada
        'H02SF0103A',
        'H02SF0109H',
        'H02SF0201E',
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

        for (const elemento of document.querySelectorAll('[ng-bind="CurrentPageString"]')) {
          if (elemento.closest('.ng-hide')) continue;
          const grade = localizarGrade(elemento, angular);
          if (!grade || grade.scope.$$destroyed || grades.get(grade.scope)?.slot.isConnected) continue;
          criarSeletor(grade.node, grade.scope, angular);
        }
      }

      atualizarGrades();
      window.setInterval(atualizarGrades, 600);
    });
  }
})();

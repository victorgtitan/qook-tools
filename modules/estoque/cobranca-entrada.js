  'use strict';
  const categorySelector = '[skn-id="Components.FI011_NR_CAT"]';
  const fields = [
    {model: 'FI020_NR_CONTA', code: 'FI020_NR_CONTA', description: 'FI020_VC_CONTA',
      query: 'QueryGetContaBancaria', label: 'Conta bancária', required: true},
    {model: 'CC006_NR_CC', code: 'AD030_NR_CC', description: 'AD030_VC_CC',
      query: 'QueryGetCentroCustoAdm', label: 'Centro de custo administrativo'}
  ];

  function column(row, name) {
    return row[name] ?? row[name.toLowerCase()];
  }

  function options(query, name) {
    return new Promise((resolve, reject) => query.Exec({
      Query: 'H02SF0130A/' + name,
      OnSucess: rows => resolve(Array.isArray(rows) ? rows : []),
      OnError: reject
    }));
  }

  function showChoices(native, field, rows, scope, current) {
    const choices = rows.map(row => ({
      code: column(row, field.code),
      label: column(row, field.description)
    })).filter(choice => choice.code != null && choice.label);
    if (!choices.length) return;

    const panel = document.createElement('div');
    panel.className = 'qook-charge-choices';
    const label = document.createElement('div');
    label.textContent = field.label + (field.required ? ' *' : '');
    label.className = 'qook-charge-label';
    const rail = document.createElement('div');
    rail.className = 'qook-charge-rail';
    rail.setAttribute('role', 'group');
    rail.setAttribute('aria-label', field.label);
    panel.append(label, rail);

    function button(text, action) {
      const element = document.createElement('button');
      element.type = 'button';
      element.textContent = text;
      element.addEventListener('click', () => scope.$evalAsync(() => {
        if (current()) action();
      }));
      rail.append(element);
      return element;
    }

    const buttons = choices.map(choice => button(choice.label, () => {
      scope.DP[field.model] = choice.code;
    }));
    const clear = button('Limpar seleção', () => scope.Components[field.model].Clear());
    const unwatch = scope.$watch('DP.' + field.model, value => {
      const selected = choices.findIndex(choice => String(choice.code) === String(value));
      buttons.forEach((item, index) => item.setAttribute('aria-pressed', String(index === selected)));
      clear.hidden = selected < 0;
      // Uma conta herdada do fornecedor pode estar fora da consulta.
      native.classList.toggle('qook-charge-replaced', value == null || value === '' || selected >= 0);
    });

    native.append(panel);
    return () => {
      unwatch();
      native.classList.remove('qook-charge-replaced');
      panel.remove();
    };
  }

  Qook.screen(screen => screen === 'H02SF0130A', ({css, every, onExit, signal, identity}) => {
    css(`
      .qook-charge-choices { display:none }
      .qook-charge-replaced { min-width:0 }
      .qook-charge-replaced > :not(.qook-charge-choices) { display:none!important }
      .qook-charge-replaced > .qook-charge-choices { display:block; min-width:0 }
      .qook-charge-label { margin-bottom:5px; font-size:13px }
      .qook-charge-rail { display:flex; flex-wrap:nowrap; gap:8px; overflow-x:auto;
        max-width:100%; padding:3px 3px 7px }
      .qook-charge-rail button { flex:none; white-space:nowrap; border:1px solid #8b9aaa60;
        border-radius:8px; padding:10px 14px; font:inherit; font-weight:700;
        color:var(--qook-charge-text,#536172); background:var(--qook-charge-surface,#fff); cursor:pointer }
      body.dark_theme .qook-charge-rail { --qook-charge-text:#e9eef4; --qook-charge-surface:#253246 }
      .qook-charge-rail button[aria-pressed="true"] { color:white; background:#155b9e; border-color:#155b9e }
      .qook-charge-rail button:focus-visible { outline:2px solid #1976d2; outline-offset:1px }
      .qook-charge-rail button[hidden] { display:none }
    `);

    const branch = identity();
    const defaulted = new WeakSet();
    let active;
    function detach() {
      const previous = active;
      active = undefined;
      previous?.cleanup.forEach(remove => remove());
    }

    function sync() {
      if (signal.aborted || branch !== identity()) return;
      const category = document.querySelector(categorySelector);
      const element = category && window.angular?.element(category);
      let scope = element?.isolateScope?.()?.$parent;
      while (scope && !scope.DP) scope = scope.$parent;
      const purchase = scope?.Compra;
      if (active && active.category === category && active.purchase === purchase) return;
      detach();
      if (!purchase || !scope.DP || !scope.Components?.FI011_NR_CAT) return;

      const validator = category.closest('[ng-if="!Compra.CobrancaImportada"]');
      const query = element.injector()?.get('FacQuery');
      if (!validator || !query) return;
      const controls = fields.map(field => ({
        field, native: validator.querySelector('[skn-id="Components.' + field.model + '"]')
      }));
      if (controls.some(({field, native}) => !native || !scope.Components[field.model]?.Clear)) return;

      const state = {category, purchase, cleanup: []};
      active = state;
      const current = () => !signal.aborted && active === state && category.isConnected &&
        scope.Compra === purchase && branch === identity();

      if (!defaulted.has(purchase)) {
        if (scope.DP.FI011_NR_CAT) defaulted.add(purchase);
        else {
          options(query, 'QueryGetCatFinanceira').then(rows => {
            const supplier = rows.find(row => String(column(row, 'FI011_NR_CAT')) === '19');
            if (!current() || !supplier) return;
            scope.$evalAsync(() => {
              if (!current()) return;
              defaulted.add(purchase);
              if (!scope.DP.FI011_NR_CAT) scope.DP.FI011_NR_CAT = column(supplier, 'FI011_NR_CAT');
            });
          }).catch(() => {});
        }
      }

      for (const {field, native} of controls) {
        options(query, field.query).then(rows => {
          if (!current() || !native.isConnected) return;
          scope.$evalAsync(() => {
            if (!current() || !native.isConnected) return;
            const remove = showChoices(native, field, rows, scope, current);
            if (remove) state.cleanup.push(remove);
          });
        }).catch(() => {});
      }
    }

    onExit(detach);
    every(sync, 400);
    sync();
  });

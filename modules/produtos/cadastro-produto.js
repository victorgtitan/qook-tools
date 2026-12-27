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

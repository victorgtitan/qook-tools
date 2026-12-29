const payableCards = [
  { key: 'H02SF0201I_A_PAGAR_HJ', amount: 'FI030_VL_PAGHJ', label: 'A pagar hoje', overdue: false },
  { key: 'H02SF0201I_A_PAGAR_EM_ATRASO', amount: 'FI030_VL_PAGATR', label: 'Pagamentos atrasados', overdue: true }
];
const payableCurrency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const payableCount = new Intl.NumberFormat('pt-BR');

function payableDate(value) {
  const date = String(value ?? '');
  return /^\d{8}$/.test(date) ? date.slice(6) + '/' + date.slice(4, 6) + '/' + date.slice(0, 4) : '—';
}

function previousPayableDay(value) {
  const date = String(value);
  const previous = new Date(Date.UTC(+date.slice(0, 4), +date.slice(4, 6) - 1, +date.slice(6) - 1));
  return Number(previous.toISOString().slice(0, 10).replaceAll('-', ''));
}

function queryPayableTitles(injector, context, overdue, isCurrent) {
  const guid = injector.get('FacUtil').GenerateUUID();
  const parameters = {
    ENT_IT_TPDATA: 30, // Vencimento, como no Gerenciador financeiro.
    ENT_DT_INI: overdue ? 19000101 : context.date,
    ENT_DT_FIM: overdue ? previousPayableDay(context.date) : context.date,
    ENT_IT_TPMOVTO: 10,
    ENT_IT_SITUAC: 12, // A vencer + vencidos. O corte é a data de referência do dashboard.
    ENT_VC_GUID: guid
  };
  return new Promise((resolve, reject) => {
    let finished = false;
    const timer = setTimeout(fail, 30000);
    function finish(callback, value) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      callback(value);
    }
    function fail() {
      finish(reject, new Error('A Cloudfy não retornou os lançamentos.'));
    }
    function search() {
      if (finished || !isCurrent()) return fail();
      injector.get('FacQuery').Exec({
        Query: 'H02SF0201E/PFI0201004_EXEC',
        Parameters: parameters,
        ShowWaitWindow: false,
        OnSucess(rows) {
          if (!Array.isArray(rows)) return fail();
          finish(resolve, rows);
        },
        OnError: fail
      });
    }
    try {
      // Mesmo parâmetro temporário de filiais usado pelo Gerenciador financeiro.
      injector.get('FacMultiParam').Insert(
        context.branches.map(branch => ({ IT_INT01: Number(branch) })),
        () => {
          try { search(); } catch { fail(); }
        },
        guid, 10, 'FI'
      );
    } catch { fail(); }
  });
}

function payableRows(records, context, overdue) {
  return records.map(record => {
    const date = Number(record.FI030_DT_VENC);
    const branch = String(record.FI030_NR_FILIAL);
    const value = record.FI030_VL_TOTAL;
    const total = Math.round(Number(value) * 100);
    const expectedDate = overdue ? date < context.date : date === context.date;
    if (!context.branches.includes(branch) || (context.company && String(record.FI030_NR_EMPRESA) !== context.company) ||
      !expectedDate || !/^\d{8}$/.test(String(date)) || Number(record.FI030_IT_TPMOVTO) !== 10 ||
      ![10, 15].includes(Number(record.FI030_IT_SITUAC)) || value == null || value === '' || !Number.isSafeInteger(total)) {
      throw new Error('A consulta retornou lançamentos fora do recorte.');
    }
    return { date, record, total };
  }).sort((left, right) => left.date - right.date);
}

function payableBalance(rows) {
  const values = rows.map(({ FI020_VL_SDO: value }) => value == null || String(value).trim() === '' ? NaN : Math.round(Number(value) * 100));
  return values.length && values.every(Number.isSafeInteger) ? values.reduce((sum, value) => sum + value, 0) : null;
}

function suggestPayables(rows, balance) {
  const selected = new Set();
  for (const row of rows) {
    if (row.total > 0 && row.total <= balance) {
      selected.add(row);
      balance -= row.total;
    }
  }
  return selected;
}

function queryPayableBalance(context) {
  return new Promise(resolve => {
    const timer = setTimeout(() => finish(null), 20000);
    function finish(value) {
      clearTimeout(timer);
      resolve(value);
    }
    try {
      context.injector.get('FacQuery').Exec({
        Query: 'H02SF0201I/QueryGetContasBancarias',
        Parameters: { ENT_DT_REF: context.date, ENT_VC_FILIAIS: context.branches.join('@.@') },
        ShowWaitWindow: false,
        OnSucess: rows => finish(Array.isArray(rows) ? payableBalance(rows) : null),
        OnError: () => finish(null)
      });
    } catch { finish(null); }
  });
}

Qook.screen(route => route === 'H02SF0201I', ({ signal, listen, onExit, every, css, identity }) => {
  const cards = new Set();
  let dialog;
  const cardSelector = '[data-qook-payable-card]';
  css(`
    ${cardSelector}{cursor:pointer}
    ${cardSelector}:hover,${cardSelector}:focus-visible{outline:2px solid var(--qook-accent,#1976d2);outline-offset:2px}
    dialog.qook-payable-dialog{padding:0;border:0;background:transparent;width:min(1260px,calc(100vw - 32px));max-width:none;max-height:calc(100vh - 32px);color:inherit}
    .qook-payable-dialog::backdrop{background:rgba(0,0,0,.6)}
    .qook-payable-dialog>.qook-payable-panel{box-sizing:border-box;padding:24px;margin:0;border-radius:12px}
    .qook-payable-dialog .qook-payable-table{overflow:auto;max-height:44vh;border:1px solid var(--qook-border,#dce3eb);border-radius:8px}
    .qook-payable-dialog .qook-payable-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:14px 0}
    .qook-payable-dialog .qook-payable-summary>div{border:1px solid var(--qook-border,#dce3eb);border-radius:8px;padding:12px}
    .qook-payable-dialog .qook-payable-summary strong{display:block;font-size:19px;margin-top:4px;font-variant-numeric:tabular-nums}
    .qook-payable-dialog .qook-payable-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin:12px 0}
    .qook-payable-dialog .qook-payable-table table{margin:0}
    .qook-payable-dialog .qook-payable-table th{position:sticky;top:0;background:var(--qook-surface,#fff);white-space:nowrap}
    .qook-payable-dialog .qook-payable-table tr.qook-payable-selected{background:var(--qook-soft,#eaf4ff)}
    .qook-payable-dialog input[type=checkbox]{width:17px;height:17px;accent-color:var(--qook-accent,#1976d2)}
    .qook-payable-dialog .qook-payable-table td:last-child,
    .qook-payable-dialog .qook-payable-table th:last-child{text-align:right;white-space:nowrap}
  `);

  function closeDialog() {
    if (!dialog) return;
    const closing = dialog;
    dialog = undefined;
    closing.close();
    closing.remove();
  }

  function syncCards() {
    for (const card of cards) {
      if (!card.isConnected) cards.delete(card);
    }
    for (const config of payableCards) {
      const card = document.querySelector('[translate="' + config.key + '"]')?.closest('.md-card');
      if (!card || cards.has(card)) continue;
      card.setAttribute('data-qook-payable-card', config.key);
      card.setAttribute('role', 'button');
      card.setAttribute('aria-haspopup', 'dialog');
      card.tabIndex = 0;
      cards.add(card);
    }
  }

  function contextFor(card, config) {
    let scope = window.angular?.element(card).scope();
    while (scope && typeof scope.onAplicarFiliais !== 'function') scope = scope.$parent;
    if (!scope || scope.$$destroyed) return null;
    const date = Number(scope.VARS?.ENT_DT_REF);
    const branches = String(scope.VARS?.FiltroFiliaisAplicadas ?? '').split('@.@').filter(Boolean);
    const amount = card.querySelector('[ng-bind="' + config.amount + '"]')?.textContent.trim() || '';
    if (!/^\d{8}$/.test(String(date)) || !branches.length || branches.some(branch => !/^\d+$/.test(branch)) ||
      !/^R\$\s*[\d.]+,\d{2}$/.test(amount)) return null;
    const injector = window.angular.element(card).injector();
    const company = String(injector.get('FacAppParameter').getUser()?.CompanyBranch?.CompanyNumber ?? '');
    return {
      scope, injector, date, branches, company,
      key: JSON.stringify([identity(), date, branches, amount]),
      amount: Number(amount.replace(/\D/g, ''))
    };
  }

  function showRows(body, rows, context, balance) {
    const total = rows.reduce((sum, row) => sum + row.total, 0);
    body.textContent = '';
    qxNode(body, 'p', payableCount.format(rows.length) + ' lançamentos · Total ' + payableCurrency.format(total / 100));
    if (total !== context.amount) {
      qxNode(body, 'p', 'O total da consulta difere do card (' + payableCurrency.format(context.amount / 100) + '). Atualize o dashboard para conferir.', 'uk-alert uk-alert-warning');
    }
    const money = cents => cents === null ? 'Indisponível' : payableCurrency.format(cents / 100);
    const summary = qxNode(body, 'div', null, 'qook-payable-summary');
    function metric(label) {
      const tile = qxNode(summary, 'div');
      qxNode(tile, 'span', label, 'uk-text-muted');
      return qxNode(tile, 'strong');
    }
    metric('Saldo das contas filtradas').textContent = money(balance);
    const selectedValue = metric('Total selecionado');
    const remainingValue = metric('Saldo após seleção');
    const toolbar = qxNode(body, 'div', null, 'qook-payable-toolbar');
    const suggest = qxNode(toolbar, 'button', 'Selecionar o que cabe no saldo', 'md-btn md-btn-primary');
    const clear = qxNode(toolbar, 'button', 'Limpar seleção', 'md-btn md-btn-flat');
    suggest.type = clear.type = 'button';
    suggest.disabled = balance === null || balance <= 0 || !rows.length;
    const status = qxNode(toolbar, 'span', '', 'uk-text-muted');
    status.setAttribute('role', 'status');
    const controls = new Map();
    let selection = new Set();
    function update() {
      const selected = [...selection].reduce((sum, row) => sum + row.total, 0);
      const remaining = balance === null ? null : balance - selected;
      const shortfall = remaining !== null && remaining < 0 && selection.size > 0;
      selectedValue.textContent = money(selected);
      remainingValue.textContent = money(remaining);
      remainingValue.classList.toggle('md-color-red-600', remaining !== null && remaining < 0);
      status.textContent = shortfall ? 'Faltam ' + money(-remaining) + ' para cobrir a seleção' : payableCount.format(selection.size) + ' selecionados';
      clear.disabled = !selection.size;
      for (const [entry, checkbox] of controls) {
        checkbox.checked = selection.has(entry);
        checkbox.closest('tr').classList.toggle('qook-payable-selected', checkbox.checked);
      }
    }
    suggest.addEventListener('click', () => {
      selection = suggestPayables(rows, balance);
      update();
    });
    clear.addEventListener('click', () => {
      selection.clear();
      update();
    });
    update();
    if (!rows.length) {
      qxNode(body, 'p', 'Nenhum lançamento em aberto para este recorte.', 'uk-text-muted');
      return;
    }
    const scroll = qxNode(body, 'div', null, 'qook-payable-table');
    const table = qxNode(scroll, 'table', null, 'uk-table uk-table-striped uk-table-hover uk-table-condensed');
    const header = qxNode(qxNode(table, 'thead'), 'tr');
    for (const label of ['Selecionar', 'Vencimento', 'Filial', 'Descrição', 'Fornecedor', 'Documento', 'Categoria', 'Valor']) {
      qxNode(header, 'th', label).scope = 'col';
    }
    const list = qxNode(table, 'tbody');
    for (const entry of rows) {
      const { date, record, total } = entry;
      const row = qxNode(list, 'tr');
      const checkbox = qxNode(qxNode(row, 'td'), 'input');
      checkbox.type = 'checkbox';
      checkbox.disabled = total <= 0;
      checkbox.setAttribute('aria-label', 'Selecionar ' + (record.FI030_VC_LANC || record.FI030_VC_NRDOC || 'lançamento') + ' · ' + money(total));
      controls.set(entry, checkbox);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selection.add(entry);
        else selection.delete(entry);
        update();
      });
      for (const value of [payableDate(date), record.AD002_VC_FILIAL, record.FI030_VC_LANC,
        record.AD020_VC_PESSOA, record.FI030_VC_NRDOC, record.FI011_VC_CAT, payableCurrency.format(total / 100)]) {
        qxNode(row, 'td', value || '—');
      }
    }
  }

  async function open(card) {
    const config = payableCards.find(item => item.key === card.getAttribute('data-qook-payable-card'));
    if (!config) return;
    closeDialog();
    const context = contextFor(card, config);
    const popup = qxNode(document.body, 'dialog', null, 'qook-payable-dialog');
    dialog = popup;
    const panel = qxNode(popup, 'section', null, 'md-card qook-payable-panel');
    const heading = qxNode(panel, 'header', null, 'uk-modal-header');
    const title = qxNode(heading, 'h2', config.label, 'uk-modal-title');
    title.id = 'qook-payable-title';
    popup.setAttribute('aria-labelledby', title.id);
    if (context) qxNode(heading, 'div', 'Data de referência ' + payableDate(context.date), 'uk-text-muted');
    const body = qxNode(panel, 'div');
    body.setAttribute('aria-live', 'polite');
    const footer = qxNode(panel, 'footer', null, 'uk-modal-footer uk-text-right');
    const close = qxNode(footer, 'button', 'Fechar', 'md-btn md-btn-flat');
    close.type = 'button';
    close.autofocus = true;
    close.addEventListener('click', () => { if (popup === dialog) closeDialog(); });
    popup.addEventListener('cancel', event => {
      event.preventDefault();
      if (popup === dialog) closeDialog();
    });
    popup.showModal();
    if (!context) {
      body.textContent = 'Aguarde o carregamento do dashboard e clique novamente.';
      return;
    }
    function isCurrent() {
      if (signal.aborted || popup !== dialog || !card.isConnected) return false;
      const current = contextFor(card, config);
      return current?.scope === context.scope && current.key === context.key;
    }
    try {
      if (!context.injector.get('FacUtil').CheckPermissions('H02SF0201E')) {
        body.textContent = 'Seu usuário precisa de acesso ao Gerenciador financeiro para consultar os lançamentos.';
        return;
      }
      body.textContent = 'Consultando lançamentos…';
      const [rows, balance] = await Promise.all([
        queryPayableTitles(context.injector, context, config.overdue, isCurrent),
        queryPayableBalance(context)
      ]);
      if (isCurrent()) showRows(body, payableRows(rows, context, config.overdue), context, balance);
      else if (popup === dialog) closeDialog();
    } catch {
      if (isCurrent()) body.textContent = 'Não foi possível consultar os lançamentos. Feche e tente novamente.';
      else if (popup === dialog) closeDialog();
    }
  }

  listen(document, 'click', event => {
    const card = event.target.closest?.(cardSelector);
    if (card) void open(card);
  });
  listen(document, 'keydown', event => {
    if (!event.repeat && (event.key === 'Enter' || event.key === ' ') && event.target.matches?.(cardSelector)) {
      event.preventDefault();
      void open(event.target);
    }
  });
  onExit(() => {
    closeDialog();
    for (const card of cards) {
      for (const attr of ['data-qook-payable-card', 'role', 'aria-haspopup', 'tabindex']) card.removeAttribute(attr);
    }
  });
  syncCards();
  every(syncCards, 500);
});

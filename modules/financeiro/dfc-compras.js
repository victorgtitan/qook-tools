// O total e os títulos vêm da própria consulta do Demonstrativo Financeiro.
Qook.screen(route => route === 'H02SF0201M', ({signal, onExit, css, identity}) => {
  const summaryQuery = 'site/H02SF0201M/PFI0201029_EXEC';
  const drilldownQuery = 'site/H02SF0201M/PFI0201044_EXEC';
  const purchaseQuery = 'site/H02SF0130A/QueryGetCompras';
  const purchaseDetailQuery = 'site/H02SF0130A/QueryGetCompra';
  const productGroupQuery = 'site/H02SF0130B/QuerySearchGrupoProd';
  const productsQuery = 'site/H02SF0102B/QueryGetProduto';
  const money = new Intl.NumberFormat('pt-BR', {style: 'currency', currency: 'BRL'});
  const format = amount => money.format(amount / 100);
  const code = value => /^\d+$/.test(String(value ?? '').trim()) ? String(Number(value)) : '';
  const fold = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toUpperCase();
  const documentId = value => fold(value).replace(/\s+/g, '').replace(/\d+/g, n => n.replace(/^0+(?=\d)/, ''));
  const candidateDocument = value => documentId(value).replace(/-\d+$/, '');

  function cents(value) {
    const match = String(value ?? '').trim().match(/^(-?)(\d+)(?:\.(\d+))?$/);
    if (!match) return null;
    const [, sign, integer, fraction = ''] = match, decimal = fraction.padEnd(3, '0');
    const parsed = (Number(integer) * 100 + Number(decimal.slice(0, 2)) + Number(decimal[2] >= '5')) * (sign ? -1 : 1);
    return Number.isSafeInteger(parsed) ? parsed : null;
  }

  function rows(response) {
    if (Number(response?.Status) !== 0) throw Error('A Cloudfy recusou a consulta.');
    const raw = typeof response.ResultSet === 'string' ? JSON.parse(response.ResultSet) : response.ResultSet;
    if (!Array.isArray(raw?.ResultSet)) throw Error('A Cloudfy retornou um formato de consulta inesperado.');
    return raw.ResultSet.map(row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key.toLowerCase(), value])));
  }

  function titlesFrom(detail, expectedTotal) {
    const titles = detail.filter(row => row.fi030_dt_movto != null);
    const footers = detail.filter(row => row.fi030_dt_movto == null && fold(row.fi030_vc_lanc) === 'TOTAL:');
    const amounts = titles.map(row => cents(row.fi030_vl_total));
    if (amounts.includes(null) || amounts.reduce((a, b) => a + b, 0) !== expectedTotal ||
        footers.length > 1 || (footers.length && cents(footers[0].fi030_vl_total) !== expectedTotal)) {
      throw Error('Os títulos consultados divergem do total de Fornecedores no demonstrativo.');
    }
    return titles.map((row, index) => ({
      amount: amounts[index], branch: code(row.fi030_nr_filial), supplier: code(row.fi030_nr_pessoa),
      document: documentId(row.fi030_vc_nrdoc)
    }));
  }

  function purchaseIndex(entries, titles, currentBranch) {
    const wanted = new Set(titles.flatMap(({document, supplier}) => document && supplier
      ? [document, candidateDocument(document)] : []));
    const index = new Map();
    for (const row of entries) {
      const supplier = code(row.cp030_nr_fornec);
      const doc = documentId(row.cp030_vc_nrdoc);
      const id = code(row.cp030_nr_compra), seq = code(row.cp030_nr_seq);
      if (!doc || !id || !seq || !wanted.has(doc)) continue;
      if (!index.has(doc)) index.set(doc, new Map());
      const branch = code(row.cp030_nr_filial) || currentBranch;
      index.get(doc).set(id + '/' + seq, {id, seq, branch, supplier});
    }
    return index;
  }

  function candidatesFor(title, index) {
    const keys = new Set([title.document, candidateDocument(title.document)]);
    const entries = new Map();
    for (const key of keys) {
      for (const [id, entry] of index.get(key) ?? []) {
        if (entry.branch === title.branch && (!entry.supplier || entry.supplier === title.supplier)) entries.set(id, entry);
      }
    }
    return [...entries.values()];
  }

  function readPurchase(data, id, currentBranch) {
    const [header, second] = data.filter(row => row.tp_reg === '0' || row.tp_reg === 0);
    if (!header || second) throw Error('A entrada não tem um cabeçalho único.');
    const purchase = {
      id, supplier: code(header.cp030_nr_fornec), branch: code(header.cp030_nr_filial) || currentBranch,
      total: cents(header.cp030_vl_total), payments: [], items: []
    };
    for (const row of data) {
      if (code(row.cp033_nr_parcela) && code(row.cp033_nr_lancfin) !== '' && Number(row.cp033_nr_lancfin) > 0) {
        purchase.payments.push({
          id: [id, row.cp033_nr_parcela, row.cp033_nr_lancfin, row.cp033_nr_seqfin].join('/'),
          document: documentId(row.cp033_vc_nrdoc), category: code(row.cp033_nr_cat),
          total: cents(row.cp033_vl_total) ?? cents(row.cp033_vl_parcela)
        });
      }
      if (code(row.cp032_nr_item)) {
        purchase.items.push({
          item: code(row.cp032_nr_item), group: code(row.cp032_nr_codgrp),
          product: code(row.cc044_nr_prod) || code(row.cp032_nr_prod), amount: cents(row.cp032_vl_total)
        });
      }
    }
    return purchase;
  }

  function matchPayments(title, purchases, category) {
    if (title.amount >= 0 || !title.document || !title.supplier || !title.branch) return [];
    return purchases.flatMap(purchase => {
      if (purchase?.supplier !== title.supplier || purchase.branch !== title.branch) return [];
      return purchase.payments.filter(payment => payment.document === title.document && payment.category === category &&
        payment.total === -title.amount).map(payment => ({purchase, payment}));
    });
  }

  function divide(amount, weights) {
    const base = weights.reduce((sum, [, value]) => sum + value, 0);
    if (!base) return [];
    const allocations = weights.map(([key, value], index) => {
      const product = BigInt(amount) * BigInt(value), divisor = BigInt(base);
      return {key, index, amount: Number(product / divisor), fraction: product % divisor};
    });
    const remaining = amount - allocations.reduce((sum, row) => sum + row.amount, 0);
    const remainderOrder = [...allocations].sort((a, b) => a.fraction === b.fraction ? a.index - b.index : a.fraction > b.fraction ? -1 : 1);
    for (const row of remainderOrder.slice(0, remaining)) row.amount++;
    return allocations.map(row => [row.key, row.amount]);
  }

  function groupWeights(purchase, groups) {
    const weights = new Map();
    if (!(purchase.total > 0) || !purchase.items.length || new Set(purchase.items.map(row => row.item)).size !== purchase.items.length ||
        purchase.items.some(row => row.amount == null || row.amount < 0)) return [];
    for (const row of purchase.items) {
      const key = groups.has(row.group) ? row.group : '';
      weights.set(key, (weights.get(key) ?? 0) + row.amount);
    }
    const itemsTotal = [...weights.values()].reduce((sum, value) => sum + value, 0);
    const paymentsTotal = purchase.payments.reduce((sum, row) => sum + (row.total ?? 0), 0);
    const extra = Math.max(0, purchase.total - itemsTotal, paymentsTotal - itemsTotal);
    if (extra) weights.set('', (weights.get('') ?? 0) + extra);
    return [...weights].filter(([, value]) => value > 0).sort(([a], [b]) => a.localeCompare(b));
  }

  function reconcile(titles, matches, groups) {
    const claims = new Map(), totals = new Map(), weights = new Map();
    for (const list of matches) for (const {payment} of list) claims.set(payment.id, (claims.get(payment.id) ?? 0) + 1);
    let other = 0, classified = 0;
    for (const [index, title] of titles.entries()) {
      const [match] = matches[index];
      let known = 0;
      if (matches[index].length === 1 && claims.get(match.payment.id) === 1) {
        const {purchase} = match;
        if (!weights.has(purchase.id)) weights.set(purchase.id, groupWeights(purchase, groups));
        for (const [key, value] of divide(-title.amount, weights.get(purchase.id))) {
          if (!key || !value) continue;
          totals.set(key, (totals.get(key) ?? 0) - value);
          known -= value;
        }
      }
      if (known) classified++;
      other += title.amount - known;
    }
    return {totals, other, classified};
  }

  function groupCatalog(data) {
    const groups = new Map();
    for (const row of data) {
      const id = code(row.cc024_nr_codgrp), name = String(row.cc024_vc_descgrp ?? '').trim();
      if (id && name) groups.set(id, {name, parent: code(row.cc024_nr_codsup)});
    }
    return groups;
  }

  function groupPath(id, groups) {
    const names = [], visited = new Set();
    while (groups.has(id) && !visited.has(id)) {
      visited.add(id);
      const {name, parent} = groups.get(id);
      names.unshift(name);
      id = parent;
    }
    return names.join(' › ');
  }

  function baseMonth(parameters) {
    const start = String(parameters.ENT_DT_INI ?? '');
    const end = String(parameters.ENT_DT_FIM ?? '');
    return Number(parameters.ENT_IT_REGIME) === 30 && Number(parameters.ENT_IT_PERIOD) === 30 &&
      /^\d{8}$/.test(start) && /^\d{8}$/.test(end) && start.slice(0, 6) === end.slice(0, 6)
      ? start.slice(0, 6) + '00' : null;
  }

  function suppliersFrom(data, month) {
    const lines = data.filter(row => fold(row.fi011_vc_cat) === 'FORNECEDORES');
    if (lines.length !== 1) return null;
    const line = lines[0];
    const field = Object.keys(line).find(key => /^fi030_vc_m\d\d$/.test(key) && String(line[key]) === month);
    if (!field) return null;
    const slot = field.slice(-2), total = cents(line['fi030_vl_m' + slot]), category = code(line.fi011_nr_cat);
    return total && category ? {category, month, slot, total} : null;
  }

  function purchaseStart(date) {
    const value = String(date);
    const year = Number(value.slice(0, 4)), month = Number(value.slice(4, 6));
    return month === 1 ? (year - 1) * 10000 + 1201 : year * 10000 + (month - 1) * 100 + 1;
  }

  const angular = window.angular;
  const injector = angular?.element(document.body).injector();
  const api = injector?.get('FacNodeHttp');
  const post = api?.Post;
  if (typeof post !== 'function') return;
  const activeIdentity = identity();
  const currentBranch = code(injector.get('FacAppParameter').getUser()?.CompanyBranch?.BranchNumber);
  const alive = () => !signal.aborted && identity() === activeIdentity;
  const query = async (Query, QueryParameter) => rows(await post.call(api, 'QueryApi', {Query, QueryParameter}, false, undefined, 30000));

  let report = null, request = null, generation = 0, frame = null;
  let trigger, inline, modal;
  let openingTimer;
  function clearRequest() {
    clearTimeout(openingTimer);
    request = null;
    inline?.remove();
    modal?.remove();
    inline = modal = null;
  }

  function paint(node, job) {
    node.replaceChildren();
    if (!job.result) {
      const status = qxNode(node, 'p', job.status, job.failed ? 'qook-dfc-error' : '');
      status.setAttribute('role', 'status');
      return;
    }
    const {totals, other, classified, groups, titleCount, failed} = job.result;
    const heading = qxNode(node, 'strong', 'Compras por grupo');
    heading.className = 'qook-dfc-heading';
    const list = qxNode(node, 'dl', null, 'qook-dfc-list');
    const entries = [...totals].map(([key, amount]) => [groupPath(key, groups), amount]);
    entries.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]) || a[0].localeCompare(b[0], 'pt-BR'));
    for (const [label, amount] of [...entries, ['Outras compras', other], ['Total de Fornecedores', job.report.total]]) {
      qxNode(list, 'dt', label);
      qxNode(list, 'dd', format(amount));
    }
    const coverage = [`${classified} de ${titleCount} títulos com valor atribuído a um grupo.`];
    if (failed) coverage.push(`${failed} ${failed === 1 ? 'entrada com falha na consulta' : 'entradas com falha na consulta'}.`);
    if (job.groupLookupFailed) coverage.push('A consulta complementar ao cadastro de produtos falhou.');
    qxNode(node, 'p', coverage.join(' '));
  }

  function rowAnchor() {
    const root = document.querySelector('#page_content_inner');
    if (!root || !report) return null;
    const row = [...root.querySelectorAll('table tbody tr[ng-repeat]')].find(line =>
      fold(line.cells[0]?.firstElementChild?.textContent ?? line.cells[0]?.textContent) === 'FORNECEDORES');
    if (!row) return null;
    const link = [...row.querySelectorAll('a[ng-click^="onDetalhaLanc("]')].find(a =>
      Number(a.getAttribute('ng-click').match(/,\s*(\d+)\s*\)/)?.[1]) === Number(report.slot) && a.getClientRects().length);
    return link ? {cell: row.cells[0], link} : null;
  }

  function modalAnchor() {
    return document.querySelector('.uk-modal.uk-open main[ng-controller="H02SF0201M-2"] .md-card-content');
  }

  function update() {
    frame = null;
    if (!alive()) return;
    const anchor = rowAnchor();
    if (trigger && (!anchor || trigger.parentElement !== anchor.cell)) {
      trigger.remove();
      trigger = null;
    }
    if (anchor && !trigger) {
      trigger = qxNode(anchor.cell, 'button', 'Compras por grupo', 'qook-dfc-trigger');
      trigger.type = 'button';
      trigger.onclick = event => {
        event.stopPropagation();
        if (request?.report === report && request.result) {
          request.expanded = !request.expanded;
          schedule();
          return;
        }
        if (request && !request.failed) return;
        const current = rowAnchor();
        if (!current) return;
        clearRequest();
        const job = request = {report, expanded: true, opened: false, status: 'Abrindo os títulos de Fornecedores…'};
        openingTimer = setTimeout(() => {
          if (!job.opened && request === job) fail(job, Error('O detalhamento de Fornecedores não foi carregado. Tente novamente.'));
        }, 20000);
        current.link.click();
        schedule();
      };
    }
    if (trigger) {
      trigger.disabled = Boolean(request && !request.result && !request.failed);
      trigger.setAttribute('aria-expanded', String(Boolean(request?.expanded)));
    }
    if (!request) return;
    if (anchor && request.expanded) {
      if (inline?.parentElement !== anchor.cell) {
        inline?.remove();
        inline = qxNode(anchor.cell, 'div', null, 'qook-dfc-panel');
        inline.onclick = event => event.stopPropagation();
      }
      if (inline.dataset.state !== String(request.revision ?? 0)) {
        paint(inline, request);
        inline.dataset.state = String(request.revision ?? 0);
      }
    } else if (inline) {
      inline.remove();
      inline = null;
    }
    const target = request.opened ? modalAnchor() : null;
    if (modal && modal.parentElement !== target) {
      modal.remove();
      modal = null;
    }
    if (target && !modal) {
      modal = document.createElement('div');
      modal.className = 'qook-dfc-panel';
      target.prepend(modal);
    }
    if (modal && modal.dataset.state !== String(request.revision ?? 0)) {
      paint(modal, request);
      modal.dataset.state = String(request.revision ?? 0);
    }
  }

  function schedule() {
    if (frame == null && alive()) frame = requestAnimationFrame(update);
  }

  function refresh(job, status) {
    job.status = status;
    job.revision = (job.revision ?? 0) + 1;
    schedule();
  }

  function fail(job, error) {
    if (request !== job || !alive()) return;
    job.failed = true;
    refresh(job, error.message || 'Não foi possível detalhar as compras.');
  }

  async function load(job, parameters, detail) {
    try {
      const titles = titlesFrom(detail, job.report.total);
      refresh(job, 'Consultando as entradas de mercadorias…');
      const [entries, catalog] = await Promise.all([
        query(purchaseQuery, {DtIni: purchaseStart(parameters.ENT_DT_INI), DtFim: parameters.ENT_DT_FIM, ENT_IT_TPCP: '3'}),
        query(productGroupQuery, {})
      ]);
      if (request !== job || !alive()) return;
      const groups = groupCatalog(catalog);
      if (!groups.size) throw Error('Não foi possível carregar o cadastro de grupos de produtos.');
      if (entries.length && !entries.some(row => Object.hasOwn(row, 'cp030_vc_nrdoc') && Object.hasOwn(row, 'cp030_nr_compra'))) {
        throw Error('A consulta de entradas não retornou os identificadores usados no cruzamento.');
      }
      const index = purchaseIndex(entries, titles, currentBranch);
      const candidates = titles.map(title => title.amount < 0 ? candidatesFor(title, index) : []);
      const unique = [...new Map(candidates.flat().map(entry => [entry.id + '/' + entry.seq, entry])).values()];
      const purchases = new Map();
      let next = 0, completed = 0, failed = 0;
      const progress = () => refresh(job, `Conferindo notas e parcelas (${completed}/${unique.length})…`);
      if (unique.length) progress();
      async function worker() {
        while (next < unique.length && request === job && alive()) {
          const entry = unique[next++], key = entry.id + '/' + entry.seq;
          try {
            const data = await query(purchaseDetailQuery, {ENT_NR_COMPRA: entry.id, ENT_NR_SEQ: entry.seq});
            purchases.set(key, readPurchase(data, key, currentBranch));
          } catch {
            failed++;
          }
          completed++;
          if (completed % 10 === 0 && request === job) progress();
        }
      }
      await Promise.all(Array.from({length: Math.min(3, unique.length)}, worker));
      if (request !== job || !alive()) return;
      const itemsWithoutGroup = [...purchases.values()].flatMap(purchase => purchase.items)
        .filter(item => item.product && !groups.has(item.group));
      if (itemsWithoutGroup.length) {
        try {
          const data = await query(productsQuery, {ENT_IT_SITUAC: 1});
          const byProduct = new Map(data.map(row => [code(row.cc040_nr_prod), code(row.cc040_nr_codgrp)]));
          for (const item of itemsWithoutGroup) item.group = byProduct.get(item.product) ?? item.group;
        } catch {
          job.groupLookupFailed = true;
        }
      }
      if (request !== job || !alive()) return;
      const matches = titles.map((title, i) => {
        const possible = candidates[i].map(entry => purchases.get(entry.id + '/' + entry.seq));
        return possible.some(purchase => !purchase) ? [] : matchPayments(title, possible, job.report.category);
      });
      job.result = {...reconcile(titles, matches, groups), groups, titleCount: titles.length, failed};
      refresh(job, '');
    } catch (error) {
      fail(job, error);
    }
  }

  function watchPost(endpoint, payload, ...args) {
    const result = post.call(this, endpoint, payload, ...args);
    if (!alive() || endpoint !== 'QueryApi') return result;
    const parameters = payload?.QueryParameter ?? {};
    if (payload?.Query === summaryQuery) {
      const sequence = ++generation, month = baseMonth(parameters);
      report = null;
      clearRequest();
      schedule();
      if (month) Promise.resolve(result).then(value => {
        if (sequence !== generation || !alive()) return;
        report = suppliersFrom(rows(value), month);
        schedule();
      }).catch(() => {});
    } else if (payload?.Query === drilldownQuery && request && !request.opened && !request.failed &&
        code(parameters.ENT_NR_CATF) === report?.category && String(parameters.ENT_DT_BASE) === report.month &&
        Number(parameters.ENT_IT_REG) === 30 && Number(parameters.ENT_IT_PERIOD) === 30) {
      const job = request;
      job.opened = true;
      clearTimeout(openingTimer);
      refresh(job, 'Carregando o detalhamento de Fornecedores…');
      Promise.resolve(result).then(value => {
        if (request === job && alive()) return load(job, parameters, rows(value));
      }).catch(error => fail(job, error));
    }
    return result;
  }

  api.Post = watchPost;
  css(`
    .qook-dfc-trigger{margin-left:10px;padding:3px 8px;border:1px solid #9bb5d0;border-radius:4px;background:#fff;color:#194c77;cursor:pointer;font:inherit}
    .qook-dfc-trigger:disabled{opacity:.65;cursor:wait}
    .qook-dfc-trigger:focus-visible{outline:2px solid #194c77;outline-offset:2px}
    .qook-dfc-panel{margin:8px 0 10px;padding:7px 11px;max-width:620px;border-left:3px solid #5081af;background:#f5f8fc;color:#213144;white-space:normal}
    .qook-dfc-panel p{margin:4px 0;font-size:12px}.qook-dfc-error{color:#9b261d}
    .qook-dfc-list{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 16px;margin:5px 0}
    .qook-dfc-list dd{margin:0;text-align:right;font-variant-numeric:tabular-nums}.qook-dfc-list dt:last-of-type,.qook-dfc-list dd:last-of-type{border-top:1px solid #a9b9ca;padding-top:4px;font-weight:bold}
  `);
  const observer = new MutationObserver(schedule);
  observer.observe(document.querySelector('#main_view') || document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style']});
  onExit(() => {
    observer.disconnect();
    if (frame != null) cancelAnimationFrame(frame);
    if (api.Post === watchPost) api.Post = post;
    trigger?.remove();
    clearRequest();
  });
});

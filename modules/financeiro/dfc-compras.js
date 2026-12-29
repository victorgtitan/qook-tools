// O total e os títulos vêm da própria consulta do Demonstrativo Financeiro.
Qook.screen(route => route === 'H02SF0201M', ({signal, onExit, identity}) => {
  const summaryQuery = 'site/H02SF0201M/PFI0201029_EXEC';
  const drilldownQuery = 'site/H02SF0201M/PFI0201044_EXEC';
  const purchaseQuery = 'site/H02SF0130A/QueryGetCompras';
  const purchaseDetailQuery = 'site/H02SF0130A/QueryGetCompra';
  const productGroupQuery = 'site/H02SF0130B/QuerySearchGrupoProd';
  const productsQuery = 'site/H02SF0102B/QueryGetProduto';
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

  function cascade(totals, groups, other) {
    const roots = new Map();
    for (const [id, amount] of totals) {
      const path = [], seen = new Set();
      let key = id;
      while (groups.has(key) && !seen.has(key)) {
        seen.add(key);
        path.unshift(key);
        key = groups.get(key).parent;
      }
      let tree = roots;
      for (const group of path) {
        if (!tree.has(group)) tree.set(group, {id: group, amount: 0, label: groups.get(group).name, children: new Map()});
        const line = tree.get(group);
        line.amount += amount;
        tree = line.children;
      }
    }
    roots.set('other', {id: 'other', label: 'Outras compras', amount: other, children: new Map()});
    return roots;
  }

  function nativeRows(parent, slot, result) {
    let next = -1;
    function build(tree, category, depth) {
      return [...tree.values()].flatMap(group => {
        const id = String(next--);
        const row = {...parent, fi011_nr_cat: id, fi011_nr_catsup: category,
          fi011_nr_nivel: String(depth), fi011_vc_cat: (depth > rootDepth ? '\u200b' + '\u2003'.repeat(depth - rootDepth) + '└ ' : '') + group.label,
          fi030_vl_total: (group.amount / 100).toFixed(2)};
        for (const field of Object.keys(row)) {
          if (/^fi030_vl_m/.test(field)) row[field] = field.endsWith(slot) ? row.fi030_vl_total : '0.00';
          if (/^fi030_it_m/.test(field)) row[field] = '0';
          if (/^fi030_(nr_pcm|pc_total)/.test(field)) row[field] = '0.00';
        }
        return [row, ...build(group.children, id, depth + 1)];
      });
    }
    const rootDepth = Number(parent.fi011_nr_nivel) + 1;
    return build(cascade(result.totals, result.groups, result.other), parent.fi011_nr_cat, rootDepth);
  }

  const angular = window.angular;
  const injector = angular?.element(document.body).injector();
  const api = injector?.get('FacNodeHttp');
  const post = api?.Post;
  if (typeof post !== 'function') return;
  const activeIdentity = identity();
  const currentBranch = code(injector.get('FacAppParameter').getUser()?.CompanyBranch?.BranchNumber);
  const alive = () => !signal.aborted && identity() === activeIdentity;
  const query = async (Query, QueryParameter) => rows(await post.call(api, 'QueryApi', {Query, QueryParameter}, false));
  let request;
  let purchaseView = 'group';
  const viewFilter = document.createElement('select');
  viewFilter.className = 'md-btn md-btn-wave qook-dfc-purchase-view';
  viewFilter.setAttribute('aria-label', 'Apresentação das compras');
  for (const [value, label] of [['group', 'Compras por grupo'], ['category', 'Compras por categoria']]) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    viewFilter.append(option);
  }
  viewFilter.addEventListener('change', () => { purchaseView = viewFilter.value; });

  function mountViewFilter() {
    if (!alive() || viewFilter.isConnected) return;
    const buttons = document.querySelectorAll('#page_content_inner button');
    const regime = [...buttons].find(button => fold(button.textContent).startsWith('REGIME DE '));
    if (!regime) return;
    const wrapper = regime.closest('[data-uk-dropdown]');
    (wrapper && wrapper.querySelectorAll('button').length === 1 ? wrapper : regime).after(viewFilter);
  }

  const filterStyle = document.createElement('style');
  filterStyle.textContent = '.qook-dfc-purchase-view{width:auto;margin:0 8px;vertical-align:middle;background-color:white;text-align:left;cursor:pointer}';
  document.head.append(filterStyle);
  const filterObserver = new MutationObserver(mountViewFilter);
  filterObserver.observe(document.querySelector('#main_view') || document.body, {childList: true, subtree: true});
  mountViewFilter();

  async function load(job, parameters, detail) {
    try {
      const titles = titlesFrom(detail, job.report.total);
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
      let failed = 0;
      // A consulta nativa aceita um identificador de entrada por chamada.
      for (let offset = 0; offset < unique.length && request === job && alive(); offset += 100) {
        const batch = unique.slice(offset, offset + 100);
        let next = 0;
        async function worker() {
          while (next < batch.length && request === job && alive()) {
            const entry = batch[next++], key = entry.id + '/' + entry.seq;
            try {
              const data = await query(purchaseDetailQuery, {ENT_NR_COMPRA: entry.id, ENT_NR_SEQ: entry.seq});
              purchases.set(key, readPurchase(data, key, currentBranch));
            } catch { failed++; }
          }
        }
        await Promise.all(Array.from({length: Math.min(3, batch.length)}, worker));
      }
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
      return job.result;
    } catch (error) {
      throw error;
    }
  }

  function watchPost(endpoint, payload, ...args) {
    const pending = post.call(this, endpoint, payload, ...args);
    if (!alive() || endpoint !== 'QueryApi' || payload?.Query !== summaryQuery) return pending;
    const filters = payload.QueryParameter ?? {}, month = baseMonth(filters);
    const job = request = {};
    if (!month || purchaseView === 'category') return pending;
    return pending.then(async response => {
      try {
        const data = rows(response);
        job.report = suppliersFrom(data, month);
        if (!job.report || request !== job || !alive()) return response;
        const [branches, accounts] = await Promise.all([
          filters.ENT_VC_FILIAIS ? [] : query('site/H02SF0201M/QueryGetFiliais', {}),
          filters.ENT_VC_CONTAS ? [] : query('site/H02SF0201M/QueryGetContasBancarias', {})
        ]);
        if (request !== job || !alive()) return response;
        const parameters = {...filters, ENT_VC_FILIAIS: filters.ENT_VC_FILIAIS || branches.map(row => row.ad002_nr_filial).join('@.@'),
          ENT_VC_CONTAS: filters.ENT_VC_CONTAS || accounts.map(row => row.fi020_nr_conta).join('@.@'),
          ENT_IT_REG: 30, ENT_IT_TIPO: filters.ENT_IT_SITUAC, ENT_IT_TOTAL: 0,
          ENT_NR_CATF: job.report.category, ENT_DT_BASE: month};
        delete parameters.ENT_IT_REGIME;
        delete parameters.ENT_IT_SITUAC;
        const detail = await query(drilldownQuery, parameters);
        if (request !== job || !alive()) return response;
        const result = await load(job, parameters, detail);
        if (!result || request !== job || !alive()) return response;
        const original = typeof response.ResultSet === 'string' ? JSON.parse(response.ResultSet) : response.ResultSet;
        const index = data.findIndex(row => code(row.fi011_nr_cat) === job.report.category);
        const injected = nativeRows(data[index], job.report.slot, result);
        const updated = {...original, ResultSet: [...original.ResultSet.slice(0, index + 1), ...injected, ...original.ResultSet.slice(index + 1)]};
        return {...response, ResultSet: typeof response.ResultSet === 'string' ? JSON.stringify(updated) : updated};
      } catch (error) {
        console.warn('[Qook Financeiro] Compras por grupo:', error.message);
        return response;
      }
    });
  }
  api.Post = watchPost;
  onExit(() => {
    filterObserver.disconnect();
    viewFilter.remove();
    filterStyle.remove();
    if (api.Post === watchPost) api.Post = post;
  });
});

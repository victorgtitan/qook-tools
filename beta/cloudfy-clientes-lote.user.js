// ==UserScript==
// @name         Cloudfy - Clientes em lote [Beta]
// @namespace    qook.cloudfy.beta
// @version      1.1.1
// @match        https://app.cloudfy.net.br/site/*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-clientes-lote.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-clientes-lote.user.js
// ==/UserScript==

// Qook Tools · somente um canal executa em cada página.
((runTool) => {
  'use strict';
  const meta = GM_info.script;
  const id = 'cloudfy-clientes-lote';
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
  const screen = 'H02SF0103A';
  const id = 'qook-clientes-lote';
  const onScreen = () => location.hash.split(/[?&]/)[0] === '#/' + screen;
  const string = value => String(value ?? '');
  const fields = [
    ['AD020_NR_TPCLI', 'Tipo cliente/fornecedor'],
    ['AD020_IT_CATEG', 'Categoria de pessoa', [['1', 'Cliente'], ['3', 'Cliente e fornecedor']]],
    ['CC006_IT_SITVENDA', 'Venda a prazo', [['1', 'Ativo'], ['8', 'Inativo']]],
    ['CC006_IT_DDVENC', 'Dia de vencimento'],
    ['CC006_NR_VLRLIM', 'Limite de saldo (R$)'],
    ['CC006_IT_NEGAT', 'Negativado', [['1', 'Sim'], ['2', 'Não']]],
    ['CC006_VC_MOTIV', 'Motivo da negativação']
  ];
  const sameFields = `
    AD020_NR_EMPRESA AD020_NR_PESSOA AD020_VC_CPFCNPJ AD020_VC_RG AD020_VC_TPPESS
    AD020_IT_CATEG AD020_NR_TPCLI AD020_VC_CODTERC AD020_DT_NASC AD020_VC_PESSOA
    AD020_VC_PESRES AD020_VC_ENDR AD020_NR_ENDR AD020_VC_COMENDR AD020_VC_BAIRRO
    AD020_VC_CIDADE AD020_NR_CEP AD020_NR_PAIS AD020_VC_UF AD020_IT_DDDTEL AD020_NR_TEL
    AD020_IT_DDDCEL AD020_NR_CEL AD020_VC_INSCEST AD020_VC_EMAIL AD020_IT_WHATSAPP
    AD020_IT_SMS AD020_IT_EMAIL AD020_VC_OBS AD020_IT_SITUAC AD020_DT_SITUAC
    CC006_IT_SITVENDA CC006_IT_DDVENC CC006_NR_VLRLIM CC006_VC_SENHA CC006_IT_PARPPON
    CC006_IT_PERCL CC006_IT_DDCL CC006_IT_ANTPOS CC006_IT_PRZREC CC006_IT_TPCP
    CC006_IT_TPPRC CC006_NR_CAT CC006_IT_TPDOC CC006_NR_CONTA CC006_NR_CC
    CC006_VC_CTCCRE AD020_IT_CONEST
  `.trim().split(/\s+/);
  function payload(record) {
    const p = { Action: 'U' };
    for (const key of sameFields) p[key] = record[key];
    if (p.AD020_NR_TPCLI === '0' || p.AD020_NR_TPCLI === 0) p.AD020_NR_TPCLI = null;
    if (!p.AD020_VC_CIDADE) delete p.AD020_VC_UF;
    if (!p.AD020_NR_TEL) { delete p.AD020_IT_DDDTEL; delete p.AD020_NR_TEL; }
    if (!p.AD020_NR_CEL) { delete p.AD020_IT_DDDCEL; delete p.AD020_NR_CEL; }
    p.ENT_NR_MVARED = record.CC006_NR_MVARED;
    p.ENT_IT_NEGAT = record.CC006_IT_NEGAT;
    p.ENT_VC_MOTIV = record.CC006_VC_MOTIV;
    p.ENT_NR_TPOP = record.CC006_NR_TPOP;
    p.ENT_IT_FTABPRE = record.CC006_IT_FTABPRE;
    p.ENT_IT_REGTRB = record.AD020_IT_REGTRB;
    return p;
  }
  function context() {
    const main = document.querySelector('main');
    const ng = window.angular;
    const injector = main && ng?.element(main).injector();
    if (!injector || !onScreen()) throw new Error('Abra Manutenção de clientes.');
    const company = injector.get('FacCCParameter').getCCParameter();
    const key = JSON.stringify([company?.AD001_NR_EMPRESA, company?.AD002_NR_FILIAL,
      document.querySelector('[title="Empresa"]')?.textContent.trim()]);
    if (company?.AD001_NR_EMPRESA == null) throw new Error('Empresa ativa não identificada.');
    return { key, service: injector.get('FacQuery') };
  }
  function query(ctx, name, params) {
    if (context().key !== ctx.key) throw new Error('Empresa ou filial alterada.');
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Consulta sem confirmação.')), 45000);
      const fail = () => { clearTimeout(timer); reject(new Error('Falha na consulta Cloudfy.')); };
      try {
        ctx.service.Exec({
          Query: screen + '/' + name, Parameters: params,
          OnSucess(result) {
            clearTimeout(timer);
            if (!Array.isArray(result)) return fail();
            resolve(result.map(row => Object.fromEntries(
              Object.entries(row).map(([k, v]) => [k.toUpperCase(), v])
            )));
          },
          OnError: fail
        });
      } catch { fail(); }
    });
  }
  async function fetchClient(ctx, code) {
    const result = await query(ctx, 'PCC0103032_EXEC', { ENT_NR_PESSOA: code });
    const record = result[0];
    if (result.length !== 1 || string(record.AD020_NR_PESSOA) !== code ||
        Number(record.CD_ERRO) !== 0) throw new Error('Cadastro não localizado.');
    return record;
  }
  function normalized(key, value) {
    const raw = string(value).trim();
    if (key === 'AD020_NR_TPCLI') return raw || '0';
    if (key === 'CC006_NR_VLRLIM' && raw && Number.isFinite(Number(raw))) return Number(raw).toFixed(2);
    if (key === 'CC006_IT_DDVENC' && /^\d+$/.test(raw)) return String(Number(raw));
    return raw;
  }
  function collect(row) {
    const changes = {};
    for (const [key, input] of row.inputs) {
      let value = input.value.trim();
      if (key === 'CC006_NR_VLRLIM') value = value.replace(',', '.');
      if (normalized(key, value) !== normalized(key, row.record[key])) changes[key] = value || null;
    }
    if (!Object.keys(changes).length) return changes;

    const next = { ...row.record, ...changes };
    if (string(next.CC006_IT_SITVENDA) === '1') {
      if (string(next.AD020_IT_SITUAC) === '8') throw new Error('Cliente inativo.');
      if (!/^\d+$/.test(string(next.CC006_IT_DDVENC)) ||
          Number(next.CC006_IT_DDVENC) < 1 || Number(next.CC006_IT_DDVENC) > 30)
        throw new Error('Informe um vencimento de 1 a 30.');
      if (!/^\d+(\.\d{1,2})?$/.test(string(next.CC006_NR_VLRLIM)))
        throw new Error('Informe um limite válido com até duas casas decimais.');
    }
    if (changes.CC006_NR_VLRLIM != null && !/^\d+(\.\d{1,2})?$/.test(changes.CC006_NR_VLRLIM))
      throw new Error('Limite de saldo inválido.');
    if (string(next.CC006_IT_NEGAT) === '1' && !string(next.CC006_VC_MOTIV).trim())
      throw new Error('Informe o motivo da negativação.');
    return changes;
  }
  function element(tag, value = '') {
    const n = document.createElement(tag);
    n.textContent = value;
    return n;
  }
  function button(label, click, primary = false) {
    const b = element('button', label);
    b.type = 'button';
    b.className = 'md-btn' + (primary ? ' md-btn-primary' : '');
    b.onclick = click;
    return b;
  }
  async function listClients(ctx, progress) {
    const api = window.angular.element(document.querySelector('main'))
      .injector().get('FacNodeHttp');
    const rows = new Map();
    let expected = null;

    for (let offset = 0; ;) {
      if (context().key !== ctx.key) throw new Error('A empresa ativa mudou.');

      const response = await api.Post('QuerySearchApi', {
        Query: 'site/' + screen + '/QueryGetClientes',
        SearchField: ['AD020_NR_PESSOA', 'AD020_VC_PESSOA'].map(Field => ({
          Field, Value: '', Operacao: 1
        })),
        OffSet: offset,
        Limit: 100,
        GerarCount: offset === 0,
        OrderBy: [{ Field: 'AD020_NR_PESSOA', Direction: 1 }]
      }, false, undefined, 45000);

      if (context().key !== ctx.key) throw new Error('A empresa ativa mudou.');
      if (!response || (response.Status != null && Number(response.Status) !== 0)) {
        throw new Error('A API recusou a consulta de clientes.');
      }

      const result = typeof response.ResultSet === 'string'
        ? JSON.parse(response.ResultSet) : response.ResultSet;
      const page = result?.ResultSet;

      if (!Array.isArray(page)) throw new Error('Resposta inesperada na listagem.');

      if (offset === 0 && result.LineCount != null && result.LineCount !== '') {
        const count = Number(result.LineCount);
        if (Number.isSafeInteger(count) && count >= page.length) expected = count;
      }

      for (const raw of page) {
        const row = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.toUpperCase(), v]));
        const code = string(row.AD020_NR_PESSOA);

        if (!/^\d+$/.test(code) || rows.has(code)) {
          throw new Error('A API repetiu ou omitiu um código. Recarregue a lista.');
        }

        rows.set(code, row);
      }

      offset += page.length;
      progress(rows.size);

      if (expected !== null && offset > expected) {
        throw new Error('O total mudou durante a consulta. Recarregue a lista.');
      }

      if (!page.length || offset === expected) {
        if (expected !== null && offset !== expected) {
          throw new Error('A API encerrou a consulta antes de retornar todos os clientes.');
        }
        return [...rows.values()];
      }
    }
  }

  function open() {
    if (document.getElementById(id + '-dialog')) return;

    const dialog = element('dialog');
    dialog.id = id + '-dialog';
    dialog.style.cssText = 'width:min(1480px,96vw);max-height:90vh;overflow:auto;padding:20px;border:1px solid #ddd';
    const info = element('p');
    info.setAttribute('role', 'status');

    const catalog = element('section');
    const work = element('section');
    const mass = element('fieldset');
    mass.append(element('legend', 'Alterar colunas em lote'));
    const rows = new Map();
    const marked = new Set();
    const types = new Map([['0', 'Nenhum']]);
    const massInputs = new Map();
    let ctx, clients = [], busy = false, uncertain = false;

    function locked(value) {
      busy = value;
      for (const control of dialog.querySelectorAll('button,input,select')) control.disabled = value;
      save.disabled = value || uncertain || !rows.size;
      add.disabled = value || !marked.size || uncertain;
      apply.disabled = value || !rows.size || uncertain;
    }

    function control(key, label, options, value = '', isBulk = false) {
      const choices = key === 'AD020_NR_TPCLI' ? [...types] : options;
      const input = element(choices ? 'select' : 'input');
      input.className = choices ? 'uk-form-small' : 'md-input';
      input.setAttribute('aria-label', label);

      if (choices) {
        if (isBulk) input.add(new Option('Selecione…', ''));
        for (const [code, name] of choices) input.add(new Option(name, code));
        if (!isBulk && !choices.some(([code]) => code === value)) {
          input.add(new Option(value || 'Não definido', value));
        }
      }

      input.value = value;
      return input;
    }

    const fold = value => string(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

    function grid(host, columns, source, firstCell) {
      const scroll = element('div');
      scroll.style.overflowX = 'auto';
      const table = element('table');
      table.className = 'uk-table uk-table-striped';
      const header = table.createTHead();
      const titles = header.insertRow();
      const filters = header.insertRow();
      const body = table.createTBody();
      const status = element('span');
      const inputs = [];
      let page = 0;

      titles.append(element('th', 'Ação'));
      filters.insertCell();

      for (const [label] of columns) {
        titles.append(element('th', label));
        const input = element('input');
        input.type = 'search';
        input.placeholder = 'Filtrar';
        input.setAttribute('aria-label', 'Filtrar ' + label);
        input.style.width = '100%';
        input.oninput = () => { page = 0; render(); };
        inputs.push(input);
        filters.insertCell().append(input);
      }

      const prev = button('Anterior', () => { page--; render(); });
      const next = button('Próxima', () => { page++; render(); });
      const bar = element('div');
      bar.append(prev, status, next);
      scroll.append(table);
      host.append(scroll, bar);

      function filtered() {
        const terms = inputs.map(input => fold(input.value.trim()));
        return source().filter(entry => columns.every(([, read], index) =>
          !terms[index] || fold(read(entry)).includes(terms[index])
        ));
      }

      function render() {
        const results = filtered();
        const pages = Math.max(1, Math.ceil(results.length / 25));
        page = Math.max(0, Math.min(page, pages - 1));
        body.replaceChildren();

        for (const entry of results.slice(page * 25, page * 25 + 25)) {
          const tr = body.insertRow();
          tr.insertCell().append(firstCell(entry));
          for (const [, read, editor] of columns) {
            const cell = tr.insertCell();
            if (editor) cell.append(editor(entry));
            else cell.textContent = string(read(entry));
          }
        }

        status.textContent = ' Página ' + (page + 1) + '/' + pages + ' · ' + results.length + ' registros ';
        prev.disabled = busy || page === 0;
        next.disabled = busy || page >= pages - 1;
      }

      return { render, filtered };
    }

    const add = button('Adicionar marcados ao lote', async () => {
      locked(true);
      try {
        for (const code of [...marked]) {
          info.textContent = 'Carregando ficha ' + code + '…';
          const record = await fetchClient(ctx, code);
          const inputs = new Map(fields.map(([key, label, options]) => [
            key, control(key, label + ' · ' + code, options, normalized(key, record[key]))
          ]));
          rows.set(code, { code, record, inputs });
          marked.delete(code);
        }
        show(true);
        info.textContent = rows.size + ' cliente(s) no lote.';
      } catch (error) {
        info.textContent = error.message + ' · ' + rows.size + ' cliente(s) já adicionados.';
      } finally {
        refresh();
      }
    }, true);

    const mark = button('Marcar todos os filtrados', () => {
      for (const record of list.filtered()) {
        const code = string(record.AD020_NR_PESSOA);
        if (!rows.has(code)) marked.add(code);
      }
      refresh();
    });

    const clear = button('Limpar marcações', () => { marked.clear(); refresh(); });
    catalog.append(mark, clear, add);

    const list = grid(catalog, [
      ['Código', r => r.AD020_NR_PESSOA],
      ['Nome', r => r.AD020_VC_PESSOA],
      ['Tipo cliente/fornecedor', r => r.AD020_VC_TPCLI],
      ['Situação cadastral', r => ({ '1': 'Ativo', '8': 'Inativo' })[r.AD020_IT_SITUAC] || r.AD020_IT_SITUAC],
      ['Cidade', r => r.AD020_VC_CIDADE]
    ], () => clients, record => {
      const code = string(record.AD020_NR_PESSOA);
      if (rows.has(code)) return element('span', 'No lote');
      const input = element('input');
      input.type = 'checkbox';
      input.checked = marked.has(code);
      input.setAttribute('aria-label', 'Marcar cliente ' + code);
      input.onchange = () => {
        if (input.checked) marked.add(code);
        else marked.delete(code);
        updateCount();
        add.disabled = !marked.size || uncertain;
      };
      return input;
    });

    const apply = button('Aplicar ao lote filtrado', () => {
      try {
        const changes = [...massInputs].filter(([, pair]) => pair.enabled.checked);
        if (!changes.length) throw new Error('Marque as colunas que deseja alterar.');

        for (const [key, pair] of changes) {
          if (pair.input.tagName === 'SELECT' && !pair.input.value) {
            throw new Error('Selecione um valor para ' + fields.find(field => field[0] === key)[1] + '.');
          }
        }

        const targets = batch.filtered();
        for (const row of targets) {
          for (const [key, pair] of changes) row.inputs.get(key).value = pair.input.value;
        }
        info.textContent = 'Alterações preparadas em ' + targets.length + ' cliente(s). Revise e salve.';
        refresh();
      } catch (error) {
        info.textContent = error.message;
      }
    });

    work.append(mass);
    const batch = grid(work, [
      ['Código', row => row.code],
      ['Nome', row => row.record.AD020_VC_PESSOA],
      ...fields.map(([key, label]) => [
        label,
        row => {
          const input = row.inputs.get(key);
          return input.selectedOptions?.[0]?.textContent ?? input.value;
        },
        row => row.inputs.get(key)
      ])
    ], () => [...rows.values()], row => button('Remover', () => {
      rows.delete(row.code);
      refresh();
    }));

    function rebuildMass() {
      mass.replaceChildren(element('legend', 'Alterar colunas em lote'));
      for (const [key, label, options] of fields) {
        const line = element('label', label + ' ');
        line.style.cssText = 'display:inline-flex;align-items:center;gap:6px;margin:4px 12px 8px 0';
        const enabled = element('input');
        enabled.type = 'checkbox';
        enabled.setAttribute('aria-label', 'Aplicar coluna ' + label);
        const input = control(key, 'Novo valor · ' + label, options, '', true);
        line.prepend(enabled);
        line.append(input);
        mass.append(line);
        massInputs.set(key, { enabled, input });
      }
      mass.append(apply);
    }

    const listTab = button('Lista de clientes', () => show(false));
    const batchTab = button('Lote', () => show(true));

    function show(working) {
      catalog.hidden = working;
      work.hidden = !working;
    }

    function updateCount() {
      add.textContent = 'Adicionar marcados (' + marked.size + ')';
      batchTab.textContent = 'Lote (' + rows.size + ')';
    }

    function refresh() {
      updateCount();
      locked(false);
      list.render();
      batch.render();
    }

    const save = button('Salvar alterações', async () => {
      let active, uncertainRequest = false, done = 0;

      try {
        const pending = [];
        for (const row of rows.values()) {
          active = row.code;
          const changes = collect(row);
          if (Object.keys(changes).length) pending.push({ row, changes });
        }

        if (!pending.length) {
          info.textContent = 'Nenhuma alteração pendente.';
          return;
        }

        if (!confirm('Gravar alterações em ' + pending.length + ' cliente(s)?')) return;
        locked(true);

        for (const { row, changes } of pending) {
          active = row.code;
          info.textContent = 'Gravando cliente ' + active + ' · ' + done + '/' + pending.length;
          const latest = await fetchClient(ctx, active);
          if (fields.some(([key]) => normalized(key, latest[key]) !== normalized(key, row.record[key]))) {
            throw new Error('Cadastro alterado desde o carregamento. Remova e adicione o cliente novamente.');
          }

          uncertainRequest = true;
          const result = await query(ctx, 'PCC0103022_EXEC', payload({ ...latest, ...changes }));
          if (result.length !== 1 || result[0].CD_ERRO == null || Number(result[0].CD_ERRO) !== 0 ||
              string(result[0].AD020_NR_PESSOA) !== active) {
            throw new Error('A Cloudfy não confirmou a gravação.');
          }

          const updated = await fetchClient(ctx, active);
          if (Object.entries(changes).some(([key, value]) =>
            normalized(key, updated[key]) !== normalized(key, value)
          )) throw new Error('A releitura não confirmou os valores.');

          row.record = updated;

          for (const [key, input] of row.inputs) input.value = normalized(key, updated[key]);
          const summary = clients.find(client => string(client.AD020_NR_PESSOA) === active);
          if (summary) summary.AD020_VC_TPCLI = types.get(normalized('AD020_NR_TPCLI', updated.AD020_NR_TPCLI))
            ?? updated.AD020_VC_TPCLI;

          uncertainRequest = false;
          done++;
        }
        info.textContent = done + ' cliente(s) salvo(s).';
      } catch (error) {
        uncertain = uncertainRequest;
        info.textContent = 'Cliente ' + active + ' · ' + error.message + ' Salvos: ' + done +
          (uncertain ? '. Feche e reabra o editor para conferir antes de repetir.' : '');
      } finally {
        refresh();
      }
    }, true);

    const load = button('Carregar lista da API', async () => {
      if (rows.size) {
        info.textContent = 'Remova os clientes do lote ou feche o editor antes de recarregar.';
        return;
      }

      locked(true);
      clients = [];
      marked.clear();
      list.render();

      try {
        ctx = context();
        const result = await query(ctx, 'QueryGetDescricaoCli', {});
        types.clear();
        types.set('0', 'Nenhum');
        for (const type of result) {
          if (type.AD041_NR_TPCLI != null) types.set(string(type.AD041_NR_TPCLI), string(type.AD041_VC_TPCLI));
        }
        rebuildMass();
        clients = await listClients(ctx, count => { info.textContent = 'Carregando lista · ' + count + ' clientes…'; });
        info.textContent = clients.length + ' cliente(s) carregado(s) da API.';
        show(false);
      } catch (error) {
        info.textContent = error.message;
      } finally {
        refresh();
      }
    });

    dialog.append(element('h2', 'Clientes em lote'), listTab, batchTab, load,
      save, button('Fechar', () => dialog.close()), info, catalog, work);
    dialog.oncancel = event => { if (busy) event.preventDefault(); };
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    show(false);
    refresh();
    dialog.showModal();
    load.click();
  }

  function mount() {
    const existing = document.getElementById(id);
    if (!onScreen()) { existing?.remove(); return; }
    if (existing) return;
    const heading = [...document.querySelectorAll('main h3')].find(n =>
      n.textContent.includes('Consulte, altere ou cadastre clientes'));
    if (!heading) return;
    const b = button('Clientes em lote', open, true);
    b.id = id;
    heading.after(b);
  }
  mount();
  setInterval(mount, 600);
});

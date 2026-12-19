// ==UserScript==
// @name         Qook Clientes [Beta]
// @namespace    qook.cloudfy.beta
// @version      1.0.0
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @noframes
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-clientes.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-clientes.user.js
// ==/UserScript==

// Gerado a partir de core/ e modules/. Edite os arquivos de origem.
(()=>{
'use strict';
if(window.top!==window.self)return;
// Um registro por aba, inclusive com vários pacotes instalados.
function runtime() {
  const symbol=Symbol.for('qook.core.v1');
  if(window[symbol]) return window[symbol];
  const tasks=new Set();
  const route=()=>location.hash.split(/[?&]/)[0].replace(/^#\/?/,'').split('/')[0].toUpperCase();
  function identity(){
    try {
      const ng=window.angular;
      const app=ng?.element(document.body).injector()?.get('FacAppParameter');
      const user=app?.getUser(), b=user?.CompanyBranch;
      if(b?.CompanyNumber!=null && b.BranchNumber!=null)
        return [user.UserNr,b.CompanyNumber,b.BranchNumber].join('/');
    } catch {}
    return document.querySelector('#header_main [title="Empresa"]')?.textContent.trim()||'';
  }
  function refresh(){
    for(const update of tasks) {
      try {update();} catch(error){console.error('[Qook Core]',error);}
    }
  }
  function poll(test,fn,interval) {
    let timer;
    function update(){
      if(test(route())) {
        if(timer==null) timer=setInterval(fn,interval);
      } else if(timer!=null) {
        clearInterval(timer);
        timer=null;
        fn(); // última passagem para desmontar os componentes da tela anterior
      }
    }
    tasks.add(update);
    update();
  }
  function screen(test,mount){
    let current,stop;
    function update(){
      const next=test(route())?identity():null;
      if(next===current) return;
      stop?.();
      current=next;
      if(next===null) return;
      const controller=new AbortController(), signal=controller.signal;
      const onExit=fn=>signal.addEventListener('abort',fn,{once:true});
      stop=()=>controller.abort();
      const listen=(target,event,fn,capture=false)=>target.addEventListener(event,fn,{capture,signal});
      const every=(fn,ms)=>{const timer=setInterval(fn,ms);onExit(()=>clearInterval(timer));};
      const later=(fn,ms)=>setTimeout(()=>{if(!signal.aborted)fn();},ms);
      const css=text=>{
        const node=document.createElement('style');
        node.textContent=text;
        document.head.append(node);
        onExit(()=>node.remove());
      };
      try {mount({signal,listen,onExit,every,later,css,identity});}
      catch(error){stop();console.error('[Qook Core]',error);}
    }
    tasks.add(update);
    update();
    // A troca de filial pode ocorrer sem alterar o endereço.
    poll(test,update,1200);
  }
  window.addEventListener('hashchange',refresh);
  window.addEventListener('pageshow',refresh);
  return window[symbol]=Object.freeze({poll,screen,identity});
}
const Qook=runtime();
function install(id,channel,load) {
  const root=document.documentElement;
  const marker='data-qook-'+id;
  const report=()=>document.dispatchEvent(new CustomEvent('qook:version',{
    detail:JSON.stringify({id,channel,version:GM_info.script.version,active:root.getAttribute(marker)===channel})
  }));
  document.addEventListener('qook:inventory',report);
  report();
  const preferred=localStorage.getItem('qook.channel.'+id);
  if(preferred && preferred!==channel) setTimeout(start,750);
  else start();
  function start(){
    if(root.hasAttribute(marker)) return;
    root.setAttribute(marker,channel);
    report();
    load(mount);
  }
  function mount(legacy,run){
    const key='data-qook-'+legacy;
    if(root.hasAttribute(key))return;
    root.setAttribute(key,id);
    try {run();} catch(error){console.error('[Qook]',legacy,error);}
  }
}

install('qook-clientes','beta',mount=>{
mount('cloudfy-clientes-lote',()=>{
  'use strict';
  const screen = 'H02SF0103A';
  const id = 'qook-clientes-lote';
  const onScreen = () => location.hash.split(/[?&]/)[0] === '#/' + screen;
  const string = value => String(value ?? '');
  const yesNo = [['1','Sim'],['0','Não']];
  const fields = [
    ['AD020_IT_SITUAC', 'Situação', [['1','Ativo'],['8','Inativo']]],
    ['AD020_NR_TPCLI', 'Tipo cliente/fornecedor'],
    ['AD020_IT_CATEG', 'Categoria de pessoa', [['1', 'Cliente'], ['3', 'Cliente e fornecedor']]],
    ['CC006_IT_SITVENDA', 'Venda a prazo', [['1', 'Ativo'], ['8', 'Inativo']]],
    ['CC006_IT_DDVENC', 'Dia de vencimento'],
    ['CC006_NR_VLRLIM', 'Limite de saldo (R$)'],
    ['CC006_IT_NEGAT', 'Negativado', [['1', 'Sim'], ['2', 'Não']]],
    ['CC006_VC_MOTIV', 'Motivo da negativação'],
    ['AD020_IT_WHATSAPP','WhatsApp',yesNo],
    ['AD020_IT_SMS','SMS',yesNo],
    ['AD020_IT_EMAIL','Envio de e-mail',yesNo],
    ['AD020_VC_OBS','Observações']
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
    return { key, company, service: injector.get('FacQuery') };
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

    if (changes.AD020_IT_SITUAC === '8' && !changes.CC006_IT_SITVENDA) changes.CC006_IT_SITVENDA = '8';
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

  function open(selection, gridScope) {
    if (document.getElementById(id + '-dialog')) return;

    const dialog = element('dialog');
    let modified = false;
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

    async function populate() {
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
        if (selection.length) { uncertain = true; show(true); }
        info.textContent = error.message + ' · ' + rows.size + ' cliente(s) já adicionados.';
      } finally {
        refresh();
      }
    }
    const add = button('Adicionar marcados ao lote', populate, true);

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
        if (changes.some(([key,pair])=>key==='AD020_IT_SITUAC' && pair.input.value==='8')) {
          const sale=massInputs.get('CC006_IT_SITVENDA');
          if(sale.enabled.checked && sale.input.value==='1')throw Error('Um cliente inativo não pode vender a prazo.');
          if(!sale.enabled.checked)changes.push(['CC006_IT_SITVENDA',{input:{value:'8'}}]);
        }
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

        if (context().key !== ctx.key) throw Error('Empresa ou filial alterada. Reabra a tela.');
        if (!pending.length) {
          info.textContent = 'Nenhuma alteração pendente.';
          return;
        }

        const keys = new Set(pending.flatMap(item => Object.keys(item.changes)));
        const labels = fields.filter(([key]) => keys.has(key)).map(([,label]) => label);
        if (!confirm('Gravar alterações em ' + pending.length + ' cliente(s)?\n' + labels.join(', '))) return;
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

          modified = true;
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
        if (done || uncertainRequest) {
          try { await syncClients(ctx); } catch { info.textContent += ' Sincronização não confirmada.'; }
        }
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
        if (selection.length) {
          clients = selection.map(row=>({...row}));
          for (const client of selection) marked.add(string(client.AD020_NR_PESSOA));
          await populate();
          return;
        }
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
    if (selection.length) {
      listTab.remove(); batchTab.remove(); load.remove(); catalog.remove();
      show(true);
    }
    dialog.className='qcl-panel md-card';
    dialog.oncancel = event => { if (busy) event.preventDefault(); };
    dialog.onclose = () => {
      dialog.remove();
      if (modified || uncertain) reload(gridScope, ctx);
    };
    document.body.append(dialog);
    show(Boolean(selection.length));
    refresh();
    dialog.showModal();
    load.click();
  }

  function modelXlsx(matrix) {
    const utf = new TextEncoder();
    const xml = v => String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const ns = 'http://schemas.openxmlformats.org/';
    const sheet = ns+'spreadsheetml/2006/main';
    const rel = ns+'officeDocument/2006/relationships';
    const link = (kind,target) => `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${kind}" Target="${target}"/></Relationships>`;
    const files = {
      '[Content_Types].xml': `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
      '_rels/.rels': link('officeDocument','xl/workbook.xml'),
      'xl/workbook.xml': `<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="Clientes" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': link('worksheet','worksheets/sheet1.xml'),
      'xl/worksheets/sheet1.xml': `<worksheet xmlns="${sheet}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${[42,20,24,22].map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')}</cols><sheetData>${matrix.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join('')+'</row>').join('')}</sheetData><autoFilter ref="A1:D${matrix.length}"/></worksheet>`
    };
    // ZIP sem compressão. As referências ficam como texto, inclusive zeros à esquerda.
    const short = n => [n&255,n>>>8&255], long = n => [...short(n),...short(n>>>16)];
    const bytes = (...items) => Uint8Array.from(items.flat());
    const local = [], central = [];
    let offset = 0, size = 0;
    for (const [path,content] of Object.entries(files)) {
      const name = [...utf.encode(path)], data = utf.encode(content);
      let crc = -1;
      for (const b of data) {
        crc ^= b;
        for (let i=0;i<8;i++) crc = (crc>>>1) ^ ((crc&1) ? 0xedb88320 : 0);
      }
      const fields = [short(20),short(0),short(0),short(0),short(33),long(~crc),long(data.length),long(data.length),short(name.length),short(0)];
      const head = bytes(long(0x04034b50),fields.flat(),name);
      const entry = bytes(long(0x02014b50),short(20),fields.flat(),short(0),short(0),short(0),long(0),long(offset),name);
      local.push(head,data); central.push(entry);
      offset += head.length+data.length; size += entry.length;
    }
    return new Blob([...local,...central,bytes(long(0x06054b50),long(0),short(central.length),short(central.length),long(size),long(offset),short(0))],
      {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }

  const headings = ['Nome','CPF','Venda a prazo','Saldo limite'];
  const plain = v => string(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const digits = v => string(v).replace(/\D/g,'');
  const brl = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  function cpfOf(raw) {
    const cpf = digits(raw).padStart(11,'0');
    if (!/^[\d.\s-]+$/.test(raw) || cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return '';
    for (let n=9;n<=10;n++) {
      let sum=0;
      for (let j=0;j<n;j++) sum+=Number(cpf[j])*(n+1-j);
      if ((sum*10%11)%10 !== Number(cpf[n])) return '';
    }
    return cpf;
  }
  // Lê apenas os XMLs da planilha, sem executar macros ou fórmulas.
  async function excelFiles(file) {
    if (file.size>10000000) throw Error('Use um arquivo XLSX de até 10 MB.');
    const data=new Uint8Array(await file.arrayBuffer()), view=new DataView(data.buffer);
    const u=i=>view.getUint16(i,true), v=i=>view.getUint32(i,true);
    let end=data.length-22;
    while(end>=0 && v(end)!==0x06054b50) end--;
    if(end<0) throw Error('Salve como Pasta de Trabalho do Excel (.xlsx).');
    const decoder=new TextDecoder(), files=new Map();
    for(let i=0,p=v(end+16);i<u(end+10);i++) {
      if(v(p)!==0x02014b50) throw Error('Arquivo Excel inválido.');
      const name=decoder.decode(data.subarray(p+46,p+46+u(p+28)));
      files.set(name,p);
      p+=46+u(p+28)+u(p+30)+u(p+32);
    }
    return async name=>{
      const p=files.get(name);
      if(p==null) return null;
      const start=v(p+42), pos=start+30+u(start+26)+u(start+28);
      const size=v(p+24), method=u(p+10);
      if(size>16000000 || ![0,8].includes(method)) throw Error('Planilha muito grande ou compactação incompatível.');
      let bytes=data.subarray(pos,pos+v(p+20));
      if(method===8){
        const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        bytes=new Uint8Array(size);
        let offset=0;
        for(;;){
          const {value,done}=await reader.read();
          if(done)break;
          bytes.set(value,offset);offset+=value.length;
        }
        if(offset!==size)throw Error('Arquivo incompleto.');
      }
      let crc=-1;
      for(const b of bytes){
        crc^=b;
        for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
      }
      if((~crc>>>0)!==v(p+16))throw Error('Arquivo corrompido.');
      const xml=new DOMParser().parseFromString(decoder.decode(bytes),'application/xml');
      if(xml.querySelector('parsererror')) throw Error('XML da planilha inválido.');
      return xml;
    };
  }
  async function readExcel(file) {
    const read=await excelFiles(file);
    const book=await read('xl/workbook.xml'), rel=await read('xl/_rels/workbook.xml.rels');
    const first=book?.querySelector('sheet');
    const ref=first?.getAttribute('r:id');
    const path=[...rel?.querySelectorAll('Relationship')||[]].find(r=>r.getAttribute('Id')===ref)?.getAttribute('Target');
    if(!path || first.getAttribute('state')==='hidden') throw Error('Use a primeira aba visível do modelo.');
    const sheet=await read(path.startsWith('/')?path.slice(1):'xl/'+path);
    if(!sheet)throw Error('Aba não localizada.');
    const strings=await read('xl/sharedStrings.xml');
    const text=node=>[...node.querySelectorAll('t')].map(t=>t.textContent).join('').trim();
    const shared=[...strings?.querySelectorAll('si')||[]].map(text);
    const rows=[];
    for(const row of sheet.querySelectorAll('sheetData row')){
      const values=['','','',''];
      for(const cell of row.querySelectorAll('c')){
        const col=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
        if(!/^[A-D]$/.test(col))continue;
        if(cell.querySelector('f') || cell.getAttribute('t')==='e')throw Error('Cole somente valores na linha '+row.getAttribute('r')+'.');
        const t=cell.getAttribute('t'),raw=cell.querySelector('v')?.textContent.trim()||'';
        values[col.charCodeAt(0)-65]=t==='s'?shared[raw]||'':t==='inlineStr'?text(cell):raw;
      }
      if(values.some(Boolean))rows.push({line:row.getAttribute('r'),values});
    }
    const head=rows.shift();
    if(!head || !rows.length || ![['nome','nomecompleto'],['cpf'],['vendaaprazo','aprazo','ativadesativavendaaprazo'],['saldolimite','limite','limitedesaldo']].every((names,i)=>names.includes(plain(head.values[i]))))
      throw Error('Preencha o modelo na ordem Nome, CPF, Venda a prazo e Saldo limite.');
    return rows;
  }
  function validate(rows, clients) {
    const known=new Set(clients.map(c=>digits(c.AD020_VC_CPFCNPJ)).filter(Boolean).map(v=>v.padStart(11,'0')));
    const counts=new Map();
    for(const r of rows){
      r.cpf=cpfOf(r.values[1]);counts.set(r.cpf,(counts.get(r.cpf)||0)+1);
    }
    for(const r of rows){
      const [name,,flag,limit]=r.values;
      const key=string(flag).normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase(), amount=limit.replace(/^R\$\s*/i,'').trim();
      r.sale=['sim','ativo','ativa','ativar','1','s','true'].includes(key)?'1':
        ['nao','inativo','inativa','desativado','desativar','desativa','0','8','n','false'].includes(key)?'8':null;
      const money=/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(amount)?amount.replaceAll('.',''):amount;
      r.limit=Number(money.replace(',','.'));
      r.error=!name || name.length>150?'Nome inválido':!r.cpf?'CPF inválido':counts.get(r.cpf)>1?'CPF repetido no arquivo':
        known.has(r.cpf)?'CPF já cadastrado':!r.sale?'Informe Sim ou Não':
        !/^\d{1,12}([.,]\d{1,2})?$/.test(money)?'Limite inválido':'';
    }
  }
  function insertion(r, day) {
    const name=r.values[0].trim().toUpperCase();
    return {Action:'I',AD020_VC_PESSOA:name,AD020_VC_PESRES:name.split(/\s+/)[0].slice(0,60),
      AD020_VC_CPFCNPJ:r.cpf,AD020_VC_TPPESS:'PF',AD020_IT_CATEG:'1',AD020_IT_SITUAC:1,
      AD020_IT_CONEST:'9',CC006_IT_SITVENDA:r.sale,CC006_IT_DDVENC:day,
      CC006_NR_VLRLIM:r.limit,ENT_IT_FTABPRE:0,AD020_IT_WHATSAPP:0,AD020_IT_SMS:0,AD020_IT_EMAIL:0};
  }
  async function syncClients(ctx) {
    if(context().key!==ctx.key)throw Error('Empresa ou filial alterada.');
    const api=angular.element(document.querySelector('main')).injector().get('FacNodeHttp');
    const response=await api.Post('SyncTableApi',{CurrentProfile:screen},false,null,60000);
    if(response?.Status!=null && Number(response.Status)!==0)throw Error('Falha na sincronização.');
  }
  function reload(grid,ctx){
    if(!grid.$$destroyed && onScreen() && context().key===ctx.key)grid.$evalAsync(()=>grid.Refresh());
  }
  function importDialog(grid) {
    const ctx=context(), d=element('dialog');
    d.className='qcl-panel md-card';
    const header=element('h2','Criar clientes por Excel');
    const model=button('Baixar modelo',()=>{
      const link=element('a');
      link.href=URL.createObjectURL(modelXlsx([headings]));
      link.download='Clientes.xlsx';link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),5000);
    });
    const input=element('input');input.type='file';input.accept='.xlsx';
    const day=element('input');day.type='number';day.required=true;day.min=1;day.max=30;day.value=10;day.style.width='65px';
    const label=element('label','Dia de vencimento ');label.append(day);
    const bar=element('div');bar.className='qcl-bar';bar.append(model,input,label);
    const info=element('p');info.setAttribute('role','status');
    const wrap=element('div');wrap.style.cssText='overflow:auto;max-height:48vh';
    const table=element('table');table.className='uk-table uk-table-striped';wrap.append(table);
    const tr=table.createTHead().insertRow();
    for(const name of ['Linha',...headings,'Conferência'])tr.append(element('th',name));
    const body=table.createTBody();
    let rows=[],busy=false,touched=false;
    const close=button('Fechar',()=>d.close());
    const create=button('Criar clientes',submit,true);
    const foot=element('div');foot.className='qcl-bar';foot.style.justifyContent='flex-end';foot.append(close,create);
    d.append(header,element('p','Primeira aba · Pessoa física · Venda a prazo em Sim ou Não · Limite em reais. As permissões de contato iniciam desativadas.'),bar,info,wrap,foot);
    function lock(value){
      busy=value;input.disabled=close.disabled=day.disabled=value;
      create.disabled=value||!rows.length||rows.some(r=>r.error||r.done);
    }
    function preview(){
      body.replaceChildren();
      let errors=0;
      for(const r of rows){
        const line=body.insertRow();
        for(const val of [r.line,r.values[0],r.cpf||r.values[1],r.sale?(r.sale==='1'?'Sim':'Não'):r.values[2],r.error?r.values[3]:brl.format(r.limit)])line.insertCell().textContent=val;
        r.status=line.insertCell();r.status.textContent=r.error||'Pronto';
        if(r.error){errors++;r.status.style.color='#b3261e'}
      }
      info.textContent=rows.length+' registro(s) · '+(errors?errors+' com erro. Corrija e reabra o arquivo.':'Confira antes de criar.');
    }
    async function check(){
      const clients=await query(ctx,'QueryGetClientes',{});
      validate(rows,clients);preview();
    }
    input.onchange=async()=>{
      const file=input.files[0];if(!file)return;
      rows=[];body.replaceChildren();lock(true);info.textContent='Conferindo planilha e cadastros…';
      try{
        const required=['OBRTEL','OBREMAIL','OBREND'].filter(k=>ctx.company['CC001_IT_'+k]===undefined||String(ctx.company['CC001_IT_'+k])==='1');
        if(required.length)throw Error('Esta empresa exige '+required.map(k=>({OBRTEL:'telefone',OBREMAIL:'e-mail',OBREND:'endereço'})[k]).join(', ')+'. Use o cadastro completo.');
        rows=await readExcel(file);await check();
      }catch(e){rows=[];info.textContent=e.message}
      finally{input.value='';lock(false)}
    };
    async function submit(){
      if(busy||!rows.length||rows.some(r=>r.error||r.done))return;
      if(!day.value||!day.checkValidity()){day.reportValidity();day.focus();return}
      if(!confirm('Criar '+rows.length+' cliente(s) com vencimento no dia '+day.value+'?'))return;
      lock(true);
      let current,done=0,started=false;
      try{
        await check();
        if(rows.some(r=>r.error))return;
        for(const r of rows){
          current=r;
          info.textContent='Criando '+(done+1)+' de '+rows.length;
          const params=insertion(r,Number(day.value));
          r.done=true;started=touched=true;
          const result=await query(ctx,'PCC0103022_EXEC',params);
          const out=result[0];
          if(result.length!==1||string(out.CD_ERRO)!=='0'||!/^\d+$/.test(out.AD020_NR_PESSOA))
            throw Error(out?.DS_ERRO||'Gravação sem confirmação.');
          const saved=await fetchClient(ctx,string(out.AD020_NR_PESSOA));
          if(string(saved.AD020_VC_PESSOA).trim().toUpperCase()!==params.AD020_VC_PESSOA||digits(saved.AD020_VC_CPFCNPJ)!==r.cpf||string(saved.CC006_IT_SITVENDA)!==r.sale||
            saved.CC006_NR_VLRLIM==null||Number(saved.CC006_NR_VLRLIM)!==r.limit||
            (r.sale==='1'&&Number(saved.CC006_IT_DDVENC)!==Number(day.value)))
            throw Error('Cadastro '+out.AD020_NR_PESSOA+' criado. Confira os dados na ficha.');
          r.status.textContent='Criado · '+out.AD020_NR_PESSOA;done++;
        }
        info.textContent=done+' cliente(s) criados e conferidos.';
      }catch(e){
        if(current)current.status.textContent=e.message;
        info.textContent=done+' confirmado(s). '+e.message+' Confira antes de repetir. Demais linhas não processadas.';
        if(!started)rows=[];
      }finally{
        if(started)try{await syncClients(ctx)}catch{info.textContent+=' Sincronização não confirmada.'}
        lock(false);
      }
    }
    d.oncancel=e=>{if(busy)e.preventDefault()};
    d.onclose=()=>{d.remove();if(touched)reload(grid,ctx)};
    document.body.append(d);lock(false);d.showModal();
  }
  const cols=[['QCL_VC_PRAZO','Venda a prazo'],['QCL_VC_LIMITE','Limite'],['QCL_VC_SALDO','Saldo atual']];
  function attachColumns(g){
    const compile=angular.element(document.querySelector('main')).injector().get('$compile');
    let prefs={};
    try { prefs=JSON.parse(localStorage.getItem(g.getNomeTransacao())||'{}')||{}; } catch {}
    for(const [key,label] of cols){
      if(g.Columns.some(c=>c.sknField===key))continue;
      // O componente com-column registra a coluna no controlador pai durante o link.
      const holder=angular.element('<div></div>');
      holder.data('$comDataGridController',{AddColumn(column){
        column.getColumnText=()=>label;
        // O ng-bind de leitura única aguarda enquanto o valor for undefined.
        column.GetLabelField=row=>row?.[key];
        column.sknVisible=prefs[label+key]!==false;
        g.Columns.push(column);
        if(g.ColumnsReport && g.ColumnsReport!==g.Columns)g.ColumnsReport.push(column);
      }});
      const node=angular.element('<com-column skn-field="'+key+'" skn-text="'+label+'" skn-align="'+(key===cols[0][0]?'center':'right')+'"></com-column>');
      holder.append(node);
      compile(node)(g);
    }
  }
  function financialValues(record) {
    const fmt=value=>value==null||value===''||!Number.isFinite(Number(value))?'—':brl.format(Number(value));
    return [({'1':'Sim','8':'Não'})[record.CC006_IT_SITVENDA]||'—',fmt(record.CC006_NR_VLRLIM),fmt(record.CC006_VL_SDOATU)];
  }
  function bind(g,host,ctx){
    const bar=element('span');bar.id=id;bar.className='qcl-bar';
    const selected=()=>(g.sknDataProvider||[]).filter(r=>r.sknCheckBoxActive);
    const edit=button('Alterar em lote',()=>{
      if(context().key!==ctx.key)return;
      const rows=selected();
      open(rows,g);
    },true);
    const excel=button('Criar por Excel',()=>{if(context().key===ctx.key)importDialog(g)});
    const note=element('small');
    let full=false;
    const loadAll=button('Consultar todos',()=>{
      if(!alive()||running)return;
      if(!confirm('Consultar o crédito de todos os clientes da tabela para filtrar as novas colunas?'))return;
      full=true;done=new WeakSet();failed=0;missing=false;
      tick().catch(console.error);
    });
    loadAll.classList?.add('md-btn-small');
    loadAll.title='Carregar os dados de crédito de todas as páginas';
    bar.append(edit,excel,loadAll,note);
    host.prepend(bar);
    let columnsReady=false;
    try {
      attachColumns(g);
      columnsReady=cols.every(([key])=>g.Columns.some(c=>c.sknField===key));
      if (columnsReady && !g.sknServerSide && g.sknDataProvider?.length) g.setDataProvider(g.sknDataProvider);
    } catch (error) {
      console.warn('[Qook] Colunas de crédito indisponíveis',error);
    }
    if(!columnsReady){
      loadAll.hidden=true;
      note.textContent='Colunas de crédito indisponíveis.';
    }
    let running=false,provider,done=new WeakSet(),failed=0,missing=false;
    function alive(){
      return onScreen() && bar.isConnected && !g.$$destroyed && context().key===ctx.key;
    }
    async function tick(){
      if(!alive()){bar.remove();return}
      const data=g.sknDataProvider;
      if(!Array.isArray(data))return;
      const count=selected().length;
      edit.textContent='Alterar em lote'+(count?' ('+count+')':'');edit.title=count?'Editar a seleção da tabela':'Abrir a lista de clientes para selecionar';
      if(!columnsReady || running || !Array.isArray(g.sknDataProviderFiltered))return;
      if(provider!==data){provider=data;done=new WeakSet();failed=0;missing=false;note.textContent=''}
      const page=g.sknDataProviderFiltered;
      for(const item of page){
        const row=data[item.sknIndex];
        if(row && done.has(row))cols.forEach(([k])=>item[k]=row[k]);
      }
      const rows=(full?data:page.map(r=>data[r.sknIndex])).filter(r=>r?.AD020_NR_PESSOA!=null&&!done.has(r));
      loadAll.hidden=!failed && data.length<=page.length;
      loadAll.disabled=!!rows.length;
      if(!rows.length){full=false;return}
      running=true;
      let index=0;
      async function worker(){
        while(index<rows.length && alive() && data===g.sknDataProvider){
          const row=rows[index++],code=string(row.AD020_NR_PESSOA);
          note.textContent='Consultando crédito · '+index+'/'+rows.length;
          let values;
          try{
            const detail=await fetchClient(ctx,code);
            values=financialValues(detail);
            if(values[2]==='—')missing=true;
          }catch{values=['Erro','—','—'];failed++}
          if(!alive()||data!==g.sknDataProvider)return;
          done.add(row);
          cols.forEach(([key],i)=>row[key]=values[i]);
          const shown=g.sknDataProviderFiltered?.find?.(r=>data[r.sknIndex]===row);
          if(shown)cols.forEach(([key],i)=>shown[key]=values[i]);
          g.$evalAsync();
        }
      }
      try{
        await Promise.all([worker(),worker()]);
        if(alive() && data===g.sknDataProvider){
          note.textContent=[failed?failed+' falha(s) · atualize a tabela':'',missing?'— saldo não informado pela ficha':''].filter(Boolean).join(' · ');
          if(full)g.$evalAsync(()=>{if(data===g.sknDataProvider&&!g.sknServerSide)g.setDataProvider(data)});
          else g.$evalAsync();
        }
      }finally{running=false;full=false;loadAll.disabled=false}
    }
    return {bar,g,tick,host};
  }
  const style=element('style',`
    .qcl-bar{display:inline-flex;align-items:center;flex-wrap:wrap;gap:10px;margin:4px 10px 4px 0}
    .qcl-bar small{color:#607d8b}
    .comToolBar > #qook-clientes-lote{float:left;display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:0;max-width:100%}
    #qook-clientes-lote .md-btn{margin:0}
    #qook-clientes-lote [hidden]{display:none!important}
    #qook-clientes-lote small:empty{display:none}
    .qcl-panel{width:min(1050px,94vw);max-height:90vh;overflow:auto;border:0;padding:20px;color:#354851;margin:auto}
    .qcl-panel::backdrop{background:#172d3980}
    .qcl-panel h2{background:#607d8b;color:white;font:500 16px/1.5 Roboto,Arial;padding:14px 20px;margin:-20px -20px 16px}
    .qcl-panel .qcl-bar{display:flex}
    .qcl-panel th{white-space:nowrap;background:#f2f6f7;color:#405865}
    .qcl-panel select,.qcl-panel input:not([type=checkbox]){border:0;border-bottom:1px solid #bccbd1;background:white;min-height:32px;box-sizing:border-box}
    .qcl-panel td :is(select,input){min-width:120px}
    .qcl-panel td:nth-child(3){min-width:190px}
    .qcl-panel fieldset{border:1px solid #dce5e8;margin:14px 0;padding:14px}
    .qcl-panel [role=status]{color:#435d69;font-weight:500}
    .qcl-panel [hidden]{display:none!important}
  `);
  document.head.append(style);
  let current;
  function clientTable(){
    for(const host of document.querySelectorAll('.comToolBar')){
      if(!host.getClientRects().length)continue;
      for(let node=host.parentElement;node;node=node.parentElement){
        const g=angular.element(node).isolateScope?.();
        if(!Array.isArray(g?.Columns)||typeof g.ReloadPagination!=='function')continue;
        if(!g.$$destroyed && g.Columns.some(c=>c.sknField==='AD020_NR_PESSOA') &&
            g.Columns.some(c=>c.sknField==='AD020_VC_CPFCNPJ'))return {g,host};
        break;
      }
    }
    return null;
  }
  function mount(){
    if(!onScreen()||!window.angular){current?.bar.remove();current=null;return}
    if(!current?.bar.isConnected || current.g.$$destroyed || current.bar.parentElement!==current.host){
      current?.bar.remove();
      current=null;
      const table=clientTable();
      if(!table)return;
      const {g,host}=table;
      current=bind(g,host,context());
      g.$evalAsync();
    }
    const instance=current;
    instance.tick().catch(error=>{
      console.warn('[Qook] Atualização da tabela de clientes',error);
    });
  }
  Qook.poll(screen=>screen==='H02SF0103A',mount,600);
  mount();
});
});
})();

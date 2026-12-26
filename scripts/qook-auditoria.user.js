// ==UserScript==
// @name         Qook Auditoria
// @namespace    qook.cloudfy
// @version      1.1.2
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @noframes
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/scripts/qook-auditoria.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/scripts/qook-auditoria.user.js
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

install('qook-auditoria','scripts',mount=>{
mount('cloudfy-auditoria-praca',()=>{
  'use strict';

  const instance = Symbol.for('qook.cloudfy.editor-praca');
  if (window[instance]) return;
  window[instance] = true;

  const route = 'H02SF0101R';
  const panelId = 'qook-praca-editor';
  const fieldSelector = '[skn-field="RS.CC038_VC_PRACA"]';
  const colorNames = [
    'Vermelho', 'Azul', 'Verde', 'Amarelo', 'Laranja', 'Roxo', 'Rosa',
    'Turquesa', 'Ciano', 'Índigo', 'Marrom', 'Cinza', 'Azul acinzentado',
    'Lima', 'Âmbar', 'Laranja escuro', 'Verde escuro', 'Azul claro'
  ];
  let mounted;

  const code = value => {
    const text = String(value ?? '').trim();
    return /^\d+$/.test(text) ? text.replace(/^0+(?=\d)/, '') : '';
  };

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function current() {
    if (location.hash.split(/[/?&]/)[1] !== route || !window.angular) return null;
    const field = [...document.querySelectorAll(fieldSelector)].find(node => node.getClientRects().length);
    const main = field?.closest('main');
    const injector = main && angular.element(main).injector();
    if (!injector) return null;

    const app = injector.get('FacAppParameter');
    if (app.getCurrentTransaction() !== route) return null;
    const crud = main.querySelector('[skn-model="RS"][skn-query-search="H02SF0101R/QueryGetPraca"]');
    const model = angular.element(crud || main).isolateScope()?.sknModel
      || angular.element(main).scope()?.RS || app.getControllerScope()?.RS;
    const id = code(model?.CC038_NR_PRACA);
    if (!id || id === '0') return null;

    return {
      main, field, injector, id,
      name: model.CC038_VC_PRACA || id,
      company: injector.get('FacCCParameter').getCCParameter(),
      user: app.getUser()
    };
  }

  function same(a, b) {
    return a && b && a.main === b.main && a.id === b.id &&
      a.company === b.company && a.user === b.user;
  }

  async function query(context, endpoint, parameters, acceptNullResult = false) {
    if (!same(context, current())) throw new Error('A praça ou a sessão mudou. Abra a praça e rode a auditoria de novo.');
    const http = context.injector.get('FacNodeHttp');
    const response = await http.Post(endpoint, parameters, false, undefined, 45000);
    if (String(response?.Status) !== '0') throw new Error('A Cloudfy recusou a consulta ' + parameters.Query + '.');
    const result = typeof response.ResultSet === 'string' ? JSON.parse(response.ResultSet) : response.ResultSet;
    const rows = result?.ResultSet;
    const countText = String(result?.LineCount ?? '').trim();
    const count = /^\d+$/.test(countText) ? Number(countText) : null;
    const empty = rows === null || (rows === undefined && count === 0) || (acceptNullResult && result === null);
    if (!Array.isArray(rows) && !empty) {
      throw new Error('A Cloudfy retornou um formato inesperado em ' + parameters.Query + '.');
    }
    return {
      rows: (rows || []).map(row => Object.fromEntries(
        Object.entries(row).map(([key, value]) => [key.toUpperCase(), value])
      )),
      count: Number.isSafeInteger(count) ? count : null
    };
  }

  async function catalog(context, progress) {
    const rows = [];
    const signatures = new Set();
    let total;
    for (let offset = 0; ; ) {
      progress('Carregando cadastro de produtos… ' + offset + ' registros lidos.');
      const page = await query(context, 'QuerySearchApi', {
        Query: 'site/H02SF0102B/QueryGetProduto',
        QueryParameter: { ENT_IT_SITUAC: 1 },
        SearchField: [{ Field: 'CC040_VC_PROD', Value: '', Operacao: 1 }],
        OrderBy: [{ Field: 'CC040_NR_PROD', Direction: 1 }],
        OffSet: offset,
        Limit: 500,
        GerarCount: offset === 0
      });
      if (offset === 0) total = page.count;
      if (!page.rows.length) {
        if (total !== null && offset !== total) {
          throw new Error('A quantidade retornada divergiu do total do cadastro. Rode a auditoria novamente.');
        }
        return rows;
      }
      const signature = JSON.stringify(page.rows.map(row => [
        row.CC040_NR_PROD, row.CC045_VC_CODREF, row.CC045_VC_BAR
      ]));
      if (signatures.has(signature)) throw new Error('A paginação do cadastro repetiu uma página.');
      signatures.add(signature);
      rows.push(...page.rows);
      offset += page.rows.length;
      if (total !== null && offset > total) {
        throw new Error('A quantidade retornada divergiu do total do cadastro. Rode a auditoria novamente.');
      }
      if (offset === total) return rows;
    }
  }

  function normalize(value) {
    return String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
  }

  function activeProducts(rows) {
    const products = new Map();
    for (const row of rows) {
      const id = code(row.CC040_NR_PROD);
      const type = String(row.CC040_IT_PROD);
      const active = String(row.CC040_IT_SITUAC);
      if (!id || !['10', '20', '30'].includes(type) || !['1', '2'].includes(active)) {
        throw new Error('O cadastro retornou um produto sem código, tipo ou situação reconhecidos.');
      }
      if (active !== '1' || type === '10' || products.has(id)) continue;
      const [group = '', ...subgroups] = String(row.CC040_VC_ARVGRP || row.CC024_VC_DESCGRP || '')
        .split(/\s*[|›>]\s*/).map(part => part.trim()).filter(Boolean);
      products.set(id, {
        id, name: String(row.CC040_VC_PROD || ''), ref: String(row.CC045_VC_CODREF || ''),
        group, subgroup: subgroups.join(' › '), barcode: String(row.CC045_VC_BAR || ''),
        price: row.CC040_VL_VVISTA ?? null,
        groupId: row.CC040_NR_CODGRP
      });
    }
    return [...products.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }));
  }

  function matchReferences(text, rows) {
    const key = value => String(value ?? '').trim().toUpperCase();
    const index = new Map();
    for (const row of rows) {
      const ref = key(row.QOOK_REF);
      if (!index.has(ref)) index.set(ref, []);
      index.get(ref).push(row);
    }
    const selected = [];
    const issues = [];
    const seen = new Set();
    for (const token of String(text || '').split(/[\r\n\t;,]+/)) {
      const ref = key(token.replace(/^[\s"“”]+|[\s"“”]+$/g, ''));
      if (!ref) continue;
      const matches = index.get(ref) || [];
      if (seen.has(ref)) issues.push(ref + ' — repetido');
      else if (!matches.length) issues.push(ref + ' — não encontrado');
      else if (matches.length > 1) issues.push(ref + ' — referência ambígua');
      else selected.push(matches[0]);
      seen.add(ref);
    }
    return { selected, issues };
  }

  function placeEditor(context) {
    const grid = context?.main.querySelector('#divdrapdrop');
    if (!grid?.getClientRects().length) return null;
    const scope = angular.element(grid).scope();
    return typeof scope?.OnGrupoSelecionado === 'function' && Array.isArray(scope.GruposMain)
      ? { grid, scope, group: scope.ExibindoAtual }
      : null;
  }

  function groupMembers(context, cache, groupId) {
    if (!cache.has(groupId)) {
      cache.set(groupId, query(context, 'QueryApi', {
        Query: 'site/H02SF0101R/QueryGetProdGrp',
        QueryParameter: { ENT_NR_GRP: groupId }
      }).then(({ rows }) => rows.map(row => {
        const id = code(row.CC040_NR_PROD);
        if (!id) throw new Error('O grupo ' + groupId + ' retornou um produto sem código interno.');
        return id;
      })).catch(error => {
        cache.delete(groupId);
        throw error;
      }));
    }
    return cache.get(groupId);
  }

  function walkPlace(items, path, visit) {
    for (const item of items) {
      const type = String(item.CC039_IT_TIPO);
      if (type === '1') {
        walkPlace(item.Produtos || [], [...path, item.CC039_VC_GRUPO || 'Sem nome'], visit);
      } else {
        visit(item, type, path.join(' › '));
      }
    }
  }

  async function indexPlace(context, cache, groups, progress) {
    const paths = new Map();
    const products = new Map();
    const references = [];
    function mark(id, path) {
      if (!paths.has(id)) paths.set(id, new Set());
      paths.get(id).add(path || 'Raiz da praça');
    }

    walkPlace(groups, [], (item, type, path) => {
      const id = code(item.CC039_NR_COD);
      if (!id || !['2', '3'].includes(type)) throw new Error('A praça retornou um vínculo em formato desconhecido.');
      if (type === '2') {
        mark(id, path);
        products.set(id, {
          id, name: item.CC039_VC_GRUPO || 'Produto ' + id,
          ref: String(item.CC045_VC_CODREF || ''), price: item.CC040_VL_VVISTA
        });
      }
      else references.push({ id, path });
    });
    for (const { id, path } of references) {
      progress('Consultando produtos do grupo ' + id + '…');
      for (const productId of await groupMembers(context, cache, id)) mark(productId, path);
    }
    return { paths, products };
  }

  async function printIsland(context, product) {
    let groupId = product.groupId;
    let name = product.name;
    let ref = product.ref;
    if (groupId === undefined) {
      const { rows } = await query(context, 'QueryApi', {
        Query: 'site/H02SF0102B/QueryGetProdutoPontual',
        QueryParameter: { ENT_NR_PROD: product.id }
      });
      const detail = rows.find(row => code(row.CC040_NR_PROD) === product.id);
      if (!detail || !Object.hasOwn(detail, 'CC040_NR_CODGRP')) {
        throw new Error('O cadastro do produto não retornou seu grupo.');
      }
      groupId = detail.CC040_NR_CODGRP;
      name = detail.CC040_VC_PROD || name;
      ref = detail.CC045_VC_CODREF || ref;
    }
    const { rows } = await query(context, 'QueryApi', {
      Query: 'site/H02SF0102B/QueryGetIlhasImpressaoVinculadas',
      QueryParameter: { ENT_NR_PROD: product.id, ENT_NR_CODGRP: groupId }
    }, true);
    const linked = rows.some(row => {
      const id = code(row.CC030_NR_ILHA);
      return id && id !== '0';
    });
    if (rows.length && !linked) throw new Error('A consulta não identificou os códigos das ilhas.');
    return { state: linked ? 'linked' : 'missing', name, ref };
  }

  async function appendSelection(context, cache, target, selected) {
    const { scope, group } = target;
    function stillOpen() {
      return same(context, current()) && placeEditor(context)?.group === group;
    }
    if (!group || !Array.isArray(group.Produtos) || !stillOpen()) {
      throw new Error('O grupo de destino mudou. Abra o grupo novamente.');
    }
    const linkedGroups = () => group.Produtos.filter(item => String(item.CC039_IT_TIPO) === '3')
      .map(item => code(item.CC039_NR_COD));
    const links = linkedGroups();
    const indirectIds = new Set();
    for (const id of links) {
      if (!id) throw new Error('O grupo de destino tem um vínculo sem código.');
      for (const member of await groupMembers(context, cache, id)) indirectIds.add(member);
    }
    // Usa o modelo original da praça, que o botão Salvar da Cloudfy serializa.
    return new Promise((resolve, reject) => {
      scope.$evalAsync(() => {
        try {
          if (!stillOpen()) throw new Error('O grupo de destino mudou. Abra o grupo novamente.');
          if (links.join(',') !== linkedGroups().join(',')) {
            throw new Error('Os vínculos do grupo mudaram. Tente adicionar novamente.');
          }
          const existing = new Set(productsIn(group).map(item => code(item.CC039_NR_COD)));
          const entries = [];
          for (const product of selected) {
            if (existing.has(product.id) || indirectIds.has(product.id)) continue;
            if (!product.name.trim() || /@\.@|#@#/.test(product.name)) {
              throw new Error('O nome do produto ' + product.id + ' não pode ser gravado nesta praça.');
            }
            existing.add(product.id);
            entries.push({
              CC039_IT_TIPO: 2, CC039_NR_COD: product.id,
              CC039_NR_CODSUP: group.CC039_NR_COD || 1, CC039_VC_GRUPO: product.name,
              CC045_VC_CODREF: product.ref, CC040_VL_VVISTA: product.price,
              CC039_IT_COR: group.CC039_IT_COR, CC039_IT_ICONE: null,
              Produtos: [], Pai: group, Novo: false
            });
          }
          for (const entry of entries) group.Produtos.push(entry);
          resolve({ added: entries.length, skipped: selected.length - entries.length });
        } catch (error) {
          reject(error);
        }
      });
    });
  }

  function additionMessage({ added, skipped }) {
    if (!added) return 'Os produtos selecionados já estão no grupo aberto.';
    const skippedText = skipped ? ' Já no grupo: ' + skipped + '.' : '';
    return 'Produtos adicionados: ' + added + '.' + skippedText + ' Clique em Salvar na Cloudfy para gravar.';
  }

  function action(label, primary = false) {
    const button = element('button', label, 'md-btn' + (primary ? ' md-btn-primary' : ''));
    button.type = 'button';
    return button;
  }

  function renderAudit(host, controls) {
    const selected = new Set();
    const filters = ['', '', '', '', ''];
    let products = [];
    let paths = new Map();
    let islands = new Map();
    let checkingIslands = false;
    let onlyMissing = false;
    let showInside = false;
    let page = 0;
    let adding = false;
    const pageSize = 30;

    const boxes = element('div', null, 'qook-audit-boxes');
    function box(label) {
      const button = element('button', null, 'md-card qook-audit-box');
      button.type = 'button';
      const amount = element('strong', '0');
      button.append(element('span', label), amount);
      boxes.append(button);
      return { button, amount };
    }
    const outside = box('Fora da praça');
    const inside = box('Dentro da praça');
    const warning = box('Sem ilha de impressão');
    warning.button.classList.add('qook-island-alert');
    const islandSummary = element('p');
    islandSummary.setAttribute('role', 'status');

    const toolbar = element('div', null, 'qook-audit-toolbar');
    const target = element('span');
    const add = action('Adicionar ao grupo aberto', true);
    const clear = action('Limpar seleção');
    toolbar.append(target, add, clear);

    const scroll = element('div', null, 'uk-overflow-container qook-audit-table');
    const table = element('table', null, 'uk-table uk-table-striped uk-table-condensed');
    const head = table.createTHead();
    const titles = head.insertRow();
    const filterRow = head.insertRow();
    const selectPage = element('input');
    selectPage.type = 'checkbox';
    selectPage.setAttribute('aria-label', 'Selecionar produtos desta página');
    const selectTitle = element('th');
    selectTitle.append(selectPage);
    titles.append(selectTitle);
    filterRow.append(element('td'));
    for (const [index, name] of ['Código / referência', 'Produto', 'Grupo', 'Subgrupo', 'Local na praça'].entries()) {
      const title = element('th', name);
      title.scope = 'col';
      titles.append(title);
      const input = element('input', null, 'md-input');
      input.type = 'search';
      input.placeholder = 'Filtrar';
      input.setAttribute('aria-label', 'Filtrar por ' + name);
      input.addEventListener('input', () => {
        filters[index] = normalize(input.value);
        page = 0;
        draw();
      });
      filterRow.insertCell().append(input);
    }
    const body = table.createTBody();
    scroll.append(table);

    const footer = element('div', null, 'qook-audit-toolbar');
    const previous = action('Anterior');
    const next = action('Próxima');
    const counter = element('span');
    counter.setAttribute('aria-live', 'polite');
    footer.append(previous, next, counter);
    host.append(boxes, islandSummary, toolbar, scroll, footer);

    function updateSelection(visible) {
      const group = controls.target()?.group;
      target.textContent = group ? 'Destino — ' + group.CC039_VC_GRUPO : 'Abra um grupo para adicionar produtos.';
      add.disabled = adding || !group || !selected.size;
      add.textContent = selected.size ? 'Adicionar ao grupo (' + selected.size + ')' : 'Adicionar ao grupo aberto';
      clear.disabled = adding || !selected.size;
      const selectable = visible.filter(product => !product.placeOnly);
      const checked = selectable.filter(product => selected.has(product.id)).length;
      selectPage.checked = selectable.length > 0 && checked === selectable.length;
      selectPage.indeterminate = checked > 0 && checked < selectable.length;
      selectPage.disabled = adding || !selectable.length;
    }

    let visible = [];
    function draw() {
      const insideCount = products.filter(product => paths.has(product.id)).length;
      const results = [...islands.values()];
      const missing = results.filter(result => result.state === 'missing').length;
      const unverified = results.filter(result => result.state === 'unverified').length;
      const pending = insideCount - results.length;
      inside.amount.textContent = insideCount;
      outside.amount.textContent = products.length - insideCount;
      inside.button.setAttribute('aria-pressed', String(showInside && !onlyMissing));
      outside.button.setAttribute('aria-pressed', String(!showInside));
      warning.button.setAttribute('aria-pressed', String(onlyMissing));
      warning.amount.textContent = !checkingIslands && pending ? 'Verificar' : pending && !missing ? '…' : missing;
      islandSummary.textContent = checkingIslands && pending
        ? 'Verificando ilhas de impressão (' + results.length + ' de ' + insideCount + ')…'
        : unverified ? unverified + ' produto(s) não verificado(s). Use Atualizar auditoria para tentar novamente.' : '';
      islandSummary.hidden = !islandSummary.textContent;
      const matches = products.filter(product => {
        if (paths.has(product.id) !== showInside) return false;
        const island = islands.get(product.id);
        if (onlyMissing && island?.state !== 'missing') return false;
        const place = [...(paths.get(product.id) || [])].join(' · ');
        return [product.id + ' ' + (island?.ref || product.ref || ''), island?.name || product.name,
          product.group, product.subgroup, place]
          .every((value, index) => normalize(value).includes(filters[index]));
      });
      const pages = Math.max(1, Math.ceil(matches.length / pageSize));
      page = Math.min(page, pages - 1);
      visible = matches.slice(page * pageSize, (page + 1) * pageSize);
      previous.disabled = page === 0;
      next.disabled = page + 1 >= pages;
      counter.textContent = 'Página ' + (page + 1) + ' de ' + pages + ' · ' + matches.length + ' produtos';
      body.replaceChildren();
      if (!visible.length) {
        const cell = body.insertRow().insertCell();
        cell.colSpan = 6;
        cell.textContent = onlyMissing && pending ? 'Verificando produtos da praça…' : 'Nenhum produto encontrado.';
      }
      for (const product of visible) {
        const tr = body.insertRow();
        const check = element('input');
        check.type = 'checkbox';
        check.checked = selected.has(product.id);
        check.disabled = adding || product.placeOnly;
        check.setAttribute('aria-label', 'Selecionar ' + product.name);
        check.addEventListener('change', () => {
          if (check.checked) selected.add(product.id);
          else selected.delete(product.id);
          updateSelection(visible);
        });
        tr.insertCell().append(check);
        const reference = tr.insertCell();
        const island = islands.get(product.id);
        const ref = island?.ref || product.ref;
        reference.append(element('strong', ref || product.id));
        if (ref && ref !== product.id) {
          reference.append(element('small', 'ID ' + product.id, 'uk-display-block uk-text-muted'));
        }
        const productCell = tr.insertCell();
        productCell.append(element('span', island?.name || product.name));
        if (island?.state === 'missing' || island?.state === 'unverified') {
          const label = island.state === 'missing' ? 'Sem ilha de impressão' : 'Ilha não verificada';
          productCell.append(element('span', label, 'qook-island-badge uk-display-block'));
        }
        tr.insertCell().append(element('strong', product.group || '—'));
        tr.insertCell().textContent = product.subgroup || '—';
        tr.insertCell().textContent = [...(paths.get(product.id) || [])].join(' · ') || '—';
      }
      updateSelection(visible);
    }

    function changeList(inPlace, alertsOnly = false) {
      showInside = inPlace;
      onlyMissing = alertsOnly;
      page = 0;
      if (inPlace && !checkingIslands) {
        checkingIslands = true;
        controls.verifyIslands();
      }
      draw();
    }
    outside.button.addEventListener('click', () => changeList(false));
    inside.button.addEventListener('click', () => changeList(true));
    warning.button.addEventListener('click', () => changeList(true, true));
    previous.addEventListener('click', () => { page--; draw(); });
    next.addEventListener('click', () => { page++; draw(); });
    clear.addEventListener('click', () => { selected.clear(); draw(); });
    selectPage.addEventListener('change', () => {
      for (const product of visible) {
        if (product.placeOnly) continue;
        if (selectPage.checked) selected.add(product.id);
        else selected.delete(product.id);
      }
      draw();
    });
    add.addEventListener('click', async () => {
      if (adding || !selected.size) return;
      const destination = controls.target();
      if (!destination?.group) return;
      adding = true;
      const picked = products.filter(product => selected.has(product.id));
      draw();
      try {
        await controls.add(destination, picked, () => {
          for (const product of picked) selected.delete(product.id);
        });
      } catch (error) {
        controls.status(error);
      } finally {
        adding = false;
        draw();
      }
    });

    return {
      update(nextProducts, nextPaths, nextIslands, verifyIslands) {
        products = nextProducts;
        paths = nextPaths;
        islands = nextIslands;
        checkingIslands = verifyIslands;
        const ids = new Set(products.map(product => product.id));
        for (const id of selected) if (!ids.has(id)) selected.delete(id);
        draw();
      },
      refreshIslands() { draw(); },
      updateTarget() { updateSelection(visible); }
    };
  }

  function mount(context) {
    const panel = element('section', null, 'md-card uk-margin-small-bottom');
    panel.id = panelId;
    const content = element('div', null, 'md-card-content');
    const button = action('Auditar praça', true);
    const status = element('p');
    status.setAttribute('role', 'status');
    const data = element('div');
    data.hidden = true;
    content.append(button, element('strong', '  ' + context.name), status, data);
    panel.append(content);
    const card = context.field.closest('.md-card');
    if (card && context.main.contains(card)) card.before(panel);
    else context.main.prepend(panel);

    let productRequest;
    let catalogReady = false;
    let auditor;
    let picker;
    let toolsPanel;
    let cascadePanel;
    let closed = false;
    let auditRevision = 0;
    let lastTarget;
    let verifyIslands = false;
    let startIslandScan;
    const groupCache = new Map();
    let islandCache = new Map();
    const progress = message => { status.textContent = message?.message || String(message); };
    const target = () => placeEditor(context);
    const loadProducts = (report = progress, force = false) => {
      if (force && catalogReady) productRequest = null;
      if (!productRequest) {
        catalogReady = false;
        productRequest = catalog(context, report).then(activeProducts).then(products => {
          catalogReady = true;
          return products;
        }).catch(error => {
          productRequest = null;
          throw error;
        });
      }
      return productRequest;
    };

    async function refresh(products) {
      const revision = ++auditRevision;
      const editor = target();
      if (!editor) throw new Error('A praça ainda está carregando.');
      const { paths, products: placeProducts } = await indexPlace(context, groupCache, editor.scope.GruposMain, progress);
      if (closed || revision !== auditRevision || !same(context, current())) return;
      const eligibleIds = new Set(products.map(product => product.id));
      const extra = [...paths.keys()].filter(id => !eligibleIds.has(id)).map(id => ({
        ...(placeProducts.get(id) || { id, name: 'Produto ' + id }),
        placeOnly: true
      }));
      const allProducts = [...products, ...extra];
      const inside = allProducts.filter(product => paths.has(product.id));
      const cache = islandCache;
      const islands = new Map();
      for (const product of inside) {
        const result = cache.get(product.id)?.result;
        if (result) islands.set(product.id, result);
      }
      auditor ||= renderAudit(data, { target, add, status: progress, verifyIslands() {
        verifyIslands = true;
        startIslandScan?.();
      } });
      auditor.update(allProducts, paths, islands, verifyIslands);
      data.hidden = false;
      progress('Produtos da praça em edição e produtos ativos de venda disponíveis.');
      const pending = inside.filter(product => !islands.has(product.id)).values();
      const isCurrent = () => !closed && revision === auditRevision && same(context, current());
      async function worker() {
        for (const product of pending) {
          if (!isCurrent()) return;
          let result;
          try {
            let entry = cache.get(product.id);
            if (!entry) {
              entry = {};
              cache.set(product.id, entry);
              entry.promise = printIsland(context, product).then(value => {
                entry.result = value;
                return value;
              }).catch(error => {
                cache.delete(product.id);
                throw error;
              });
            }
            result = await entry.promise;
          } catch {
            result = { state: 'unverified' };
          }
          if (!isCurrent()) return;
          islands.set(product.id, result);
          if (islands.size % 12 === 0 || islands.size === inside.length) auditor.refreshIslands();
        }
      }
      startIslandScan = () => {
        startIslandScan = null;
        for (let index = 0; index < 4; index++) void worker();
      };
      if (verifyIslands) startIslandScan();
    }

    async function add(destination, products, onAdded) {
      const result = await appendSelection(context, groupCache, destination, products);
      onAdded();
      if (auditor) {
        try {
          await refresh(await loadProducts());
        } catch (error) {
          data.hidden = true;
          progress(additionMessage(result) + ' A auditoria precisa ser atualizada. ' + error.message);
          return;
        }
      }
      progress(additionMessage(result));
    }

    button.addEventListener('click', async () => {
      button.disabled = true;
      auditRevision++;
      groupCache.clear();
      islandCache = new Map();
      try {
        await refresh(await loadProducts(progress, Boolean(auditor)));
        button.textContent = 'Atualizar auditoria';
      } catch (error) {
        data.hidden = true;
        progress(error);
      } finally {
        button.disabled = false;
      }
    });

    function openPicker(sourceButton) {
      if (picker || sourceButton.disabled) return;
      const destination = target();
      if (!destination?.group) return;
      sourceButton.disabled = true;
      try {
        progress('Grupo de destino — ' + destination.group.CC039_VC_GRUPO);
        const scope = destination.scope.$new();
        const modal = context.injector.get('FacModal');
        let byId = new Map();
        let pickerClosed = false;
        let ownPicker;
        let pickerLoaded = false;
        const state = scope.Picker = {
          Rows: [], Destination: destination.group.CC039_VC_GRUPO, Status: 'Carregando catálogo…'
        };

        async function reloadProducts() {
          if (pickerClosed || state.Loading || state.Adding) return;
          state.Loading = true;
          state.Preview = null;
          try {
            const products = await loadProducts(message => {
              if (!pickerClosed) scope.$evalAsync(() => { state.Status = message; });
            }, pickerLoaded);
            pickerLoaded = true;
            if (pickerClosed) return;
            scope.$evalAsync(() => {
              if (pickerClosed) return;
              const checked = new Set(state.Rows.filter(row => row.sknCheckBoxActive).map(row => row.QOOK_ID));
              byId = new Map(products.map(product => [product.id, product]));
              state.Rows = products.map(product => ({
                QOOK_ID: product.id, QOOK_REF: product.ref || product.id, QOOK_PRODUCT: product.name,
                QOOK_GROUP: product.group, QOOK_SUBGROUP: product.subgroup, QOOK_BARCODE: product.barcode,
                sknCheckBoxActive: checked.has(product.id)
              }));
              state.Status = products.length ? products.length + ' produtos ativos de venda disponíveis.'
                : 'O cadastro não retornou produtos ativos dos tipos Venda ou Ambos.';
              state.Loading = false;
            });
          } catch (error) {
            if (!pickerClosed) scope.$evalAsync(() => {
              state.Status = 'Não foi possível carregar o catálogo. ' + (error?.message || String(error));
              state.Loading = false;
            });
          }
        }

        // A grade executa o mesmo callback na inicialização e no botão de recarga.
        scope.ReloadPicker = () => { void reloadProducts(); };
        scope.CheckReferences = () => {
          state.Preview = matchReferences(state.Codes, state.Rows);
        };
        scope.AddPickedProducts = async rows => {
          if (state.Loading || state.Adding) return;
          const selected = (rows || []).map(row => byId.get(row.QOOK_ID)).filter(Boolean);
          if (!selected.length) {
            state.Status = 'Selecione os produtos que deseja adicionar.';
            return;
          }
          state.Adding = true;
          try {
            await add(destination, selected, () => {
              if (!pickerClosed) ownPicker?.close();
            });
          } catch (error) {
            if (!pickerClosed) scope.$evalAsync(() => {
              state.Status = error?.message || String(error);
              state.Adding = false;
            });
          }
        };
        try {
          const id = modal.CreateModal(`
            <div class="md-card"><div class="md-card-content">
              <h3 class="heading_b uk-margin-small-bottom">Seleção personalizada</h3>
              <p>Grupo de destino — <strong ng-bind="Picker.Destination"></strong></p>
              <p role="status" ng-bind="Picker.Status"></p>
              <button type="button" class="md-btn md-btn-primary uk-margin-small-bottom"
                ng-click="Picker.Grid.ClickBtnCheckBox()"
                ng-disabled="Picker.Loading || Picker.Adding || !Picker.Grid || !Picker.Rows.length">
                Adicionar selecionados
              </button>
              <button type="button" class="md-btn uk-margin-small-bottom"
                ng-click="Picker.TextOpen = !Picker.TextOpen" ng-disabled="Picker.Adding"
                ng-attr-aria-expanded="{{!!Picker.TextOpen}}">Adição em texto</button>
              <div ng-if="Picker.TextOpen" class="uk-margin-bottom uk-form">
                <label for="qook-product-codes">Referências dos produtos, uma por linha</label>
                <textarea id="qook-product-codes" class="uk-width-1-1 uk-margin-small-bottom"
                  rows="5" placeholder="1234&#10;PA0001&#10;500019&#10;COMBO-01HB"
                  ng-model="Picker.Codes" ng-change="Picker.Preview = null"
                  ng-disabled="Picker.Adding" spellcheck="false"></textarea>
                <button type="button" class="md-btn" ng-click="CheckReferences()"
                  ng-disabled="Picker.Loading || Picker.Adding || !Picker.Rows.length || !Picker.Codes">
                  Conferir códigos
                </button>
                <button type="button" class="md-btn md-btn-primary" ng-if="Picker.Preview.selected.length"
                  ng-disabled="Picker.Loading || Picker.Adding"
                  ng-click="AddPickedProducts(Picker.Preview.selected)">
                  Adicionar ao grupo ({{Picker.Preview.selected.length}})
                </button>
                <div ng-if="Picker.Preview" role="status" class="uk-margin-small-top"
                  style="max-height:210px;overflow:auto;overflow-wrap:anywhere">
                  <strong>{{Picker.Preview.selected.length}} para adicionar · {{Picker.Preview.issues.length}} ignorados</strong>
                  <div ng-repeat="issue in Picker.Preview.issues track by $index"
                    style="color:#ad4614" ng-bind="issue"></div>
                  <div ng-repeat="item in Picker.Preview.selected track by item.QOOK_ID"
                    ng-bind="item.QOOK_REF + ' — ' + item.QOOK_PRODUCT"></div>
                </div>
              </div>
              <com-data-grid skn-id="Picker.Grid" skn-data-provider="Picker.Rows"
                skn-auto-inicialize="true" skn-on-before-search="ReloadPicker()"
                skn-check-box-header="true" skn-btn-check-box-hide="true"
                skn-btn-check-box-on-click="AddPickedProducts(Data)"
                skn-table-name="Produtos ativos de venda" skn-show-excel-csv="false">
                <com-column skn-field="QOOK_REF" skn-text="Referência"></com-column>
                <com-column skn-field="QOOK_PRODUCT" skn-text="Produto"></com-column>
                <com-column skn-field="QOOK_GROUP" skn-text="Grupo"></com-column>
                <com-column skn-field="QOOK_SUBGROUP" skn-text="Subgrupo"></com-column>
                <com-column skn-field="QOOK_BARCODE" skn-text="Código de barras"></com-column>
              </com-data-grid>
            </div></div>`, scope, 16, true, 1120);
          const handle = modal.ShowModal(id, () => {
            pickerClosed = true;
            picker = null;
            scope.$destroy();
            sourceButton.disabled = false;
          }, false, true);
          ownPicker = { close: () => modal.HideModal(handle) };
          picker = ownPicker;
          scope.$evalAsync();
        } catch (error) {
          pickerClosed = true;
          scope.$destroy();
          throw error;
        }
      } catch (error) {
        progress(error);
      } finally {
        if (!picker) sourceButton.disabled = false;
      }
    }

    return {
      panel,
      sync() {
        const editor = target();
        const placeChanged = lastTarget !== editor?.group;
        lastTarget = editor?.group;
        if (placeChanged) {
          picker?.close();
          toolsPanel?.remove();
          auditor?.updateTarget();
        }
        const grid = editor?.grid;
        if (!grid || editor.group || cascadePanel?.root.parentElement !== grid.parentElement) {
          cascadePanel?.remove();
          cascadePanel = null;
        }
        if (grid && !editor.group && !cascadePanel) {
          cascadePanel = cascadeTools(context, editor, loadProducts, () => {
            if (auditor) void loadProducts().then(refresh).catch(error => progress(error));
          });
        }
        if (!editor?.group || !grid) return;
        if (!toolsPanel?.isConnected || toolsPanel.parentElement !== grid.parentElement) {
          toolsPanel?.remove();
          toolsPanel = groupTools(context, editor, groupCache, openPicker, () => {
            if (auditor) void loadProducts().then(refresh).catch(error => {
              data.hidden = true;
              progress(error);
            });
          });
        }
      },
      close() {
        closed = true;
        cascadePanel?.remove();
        picker?.close();
        toolsPanel?.remove();
        panel.remove();
      }
    };
  }

  function productsIn(group) {
    return Array.isArray(group?.Produtos)
      ? group.Produtos.filter(item => String(item?.CC039_IT_TIPO) === '2')
      : [];
  }

  function plazaGroups(items, parent = null, path = [], groups = []) {
    for (const item of items) {
      if (String(item.CC039_IT_TIPO) !== '1' || !Array.isArray(item.Produtos)) continue;
      const next = [...path, item.CC039_VC_GRUPO || 'Sem nome'];
      groups.push({ group: item, parent, items, path: next.join(' › ') });
      plazaGroups(item.Produtos, item, next, groups);
    }
    return groups;
  }

  function groupDestinations(groups, origin, wholeGroup) {
    const blocked = new Set([origin]);
    const parent = groups.find(entry => entry.group === origin)?.parent;
    if (wholeGroup) {
      // A lista vem na ordem da árvore: o pai sempre precede os filhos.
      for (const entry of groups) {
        if (blocked.has(entry.parent)) blocked.add(entry.group);
      }
      blocked.add(parent);
    }
    return groups.filter(entry => !blocked.has(entry.group));
  }

  function productPrice(product) {
    const raw = product.CC040_VL_VVISTA;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    const text = String(raw ?? '').replace(/^\s*R\$/, '').replace(/\s/g, '');
    if (!/^-?\d+(?:\.\d+)*(?:,\d+)?$/.test(text)) return null;
    const price = Number(text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text);
    return Number.isFinite(price) ? price : null;
  }

  function sortedProducts(group, order, direction, keywords) {
    const products = productsIn(group);
    const name = item => String(item.CC039_VC_GRUPO ?? '');
    const multiplier = direction === 'desc' ? -1 : 1;
    if (order === 'name') {
      return products.sort((a, b) => multiplier * name(a).localeCompare(name(b), 'pt-BR', {
        numeric: true, sensitivity: 'base'
      }));
    }
    if (order === 'price') {
      return products.sort((a, b) => {
        const first = productPrice(a);
        const second = productPrice(b);
        if (first === null) return second === null ? 0 : 1;
        if (second === null) return -1;
        return multiplier * (first - second);
      });
    }
    const ranks = new Map(products.map(product => {
      const title = normalize(name(product));
      const position = keywords.findIndex(keyword => title.includes(keyword));
      return [product, position < 0 ? keywords.length : position];
    }));
    return products.sort((a, b) => ranks.get(a) - ranks.get(b));
  }

  function confirmGroup(context, editor) {
    const active = current();
    if (!same(context, active) || placeEditor(active)?.group !== editor.group) {
      throw new Error('O grupo aberto mudou. Abra o grupo novamente.');
    }
  }

  function angularUpdate(scope, update) {
    return new Promise((resolve, reject) => {
      scope.$evalAsync(() => {
        try { resolve(update()); }
        catch (error) { reject(error); }
      });
    });
  }

  async function moveGroupItems(context, cache, editor, mode, destination, selected) {
    confirmGroup(context, editor);
    const { scope, group } = editor;
    const wholeGroup = mode === 'group';
    const groupLinks = () => destination?.Produtos.filter(item => String(item.CC039_IT_TIPO) === '3')
      .map(item => code(item.CC039_NR_COD)) || [];
    const links = wholeGroup ? [] : groupLinks();
    const linkedIds = new Set();
    for (const id of links) {
      if (!id) throw new Error('O destino tem um vínculo sem código.');
      for (const productId of await groupMembers(context, cache, id)) linkedIds.add(productId);
    }

    return angularUpdate(scope, () => {
      confirmGroup(context, editor);
      const groups = plazaGroups(scope.GruposMain);
      const source = groups.find(entry => entry.group === group);
      const allowed = groupDestinations(groups, group, wholeGroup);
      if (!source || (destination ? !allowed.some(entry => entry.group === destination) : !wholeGroup || !source.parent)) {
        throw new Error('Escolha um destino disponível nesta praça.');
      }
      if (wholeGroup) {
        source.items.splice(source.items.indexOf(group), 1);
        (destination ? destination.Produtos : scope.GruposMain).push(group);
        group.Pai = destination;
        group.CC039_NR_CODSUP = destination ? destination.CC039_NR_COD || 1 : null;
        return 'Grupo movido com todos os itens e subgrupos.';
      }

      if (links.join(',') !== groupLinks().join(',')) {
        throw new Error('Os vínculos do destino mudaram. Tente mover novamente.');
      }
      const products = productsIn(group);
      const candidates = mode === 'all' ? products : products.filter(product => selected.has(product));
      if (!candidates.length) throw new Error('Selecione pelo menos um produto.');
      const existing = new Set(productsIn(destination).map(item => code(item.CC039_NR_COD)));
      const moving = candidates.filter(product => {
        const id = code(product.CC039_NR_COD);
        if (!id) throw new Error('Há um produto sem código no grupo de origem.');
        if (existing.has(id) || linkedIds.has(id)) return false;
        existing.add(id);
        return true;
      });
      const movingSet = new Set(moving);
      for (let index = group.Produtos.length - 1; index >= 0; index--) {
        if (movingSet.has(group.Produtos[index])) group.Produtos.splice(index, 1);
      }
      for (const product of moving) {
        product.Pai = destination;
        product.CC039_NR_CODSUP = destination.CC039_NR_COD || 1;
        destination.Produtos.push(product);
      }
      if (movingSet.has(scope.ObjetoAlteracao)) scope.SetarGrupo(group);
      const skipped = candidates.length - moving.length;
      return moving.length + ' produto(s) movido(s).' +
        (skipped ? ' Duplicados no destino, mantidos na origem: ' + skipped + '.' : '');
    });
  }

  function groupTools(context, editor, cache, onPick, onMove) {
    const { grid, scope, group } = editor;
    const root = element('section', null, 'qook-group-tools');
    const buttons = element('div', null, 'qook-audit-toolbar');
    const sortButton = action('Ordenar grupo');
    const moveButton = action('Mover em lote');
    const choose = action('Seleção personalizada');
    choose.setAttribute('data-qook-pick-products', '');
    const colors = typeof scope.getCardStyle === 'function' ? createColors(context, scope, group) : null;
    const feedback = element('span');
    feedback.setAttribute('role', 'status');
    buttons.append(sortButton, moveButton, choose);
    if (colors) buttons.append(colors.toggle);
    buttons.append(feedback);
    root.append(buttons);

    function select(label, choices) {
      const control = element('select', null, 'md-input');
      control.setAttribute('aria-label', label);
      for (const [value, text] of choices) {
        const option = element('option', text);
        option.value = value;
        control.append(option);
      }
      return control;
    }

    const sortPanel = element('div', null, 'qook-group-panel');
    sortPanel.id = 'qook-group-sort';
    const sortMode = select('Critério de ordenação', [
      ['name', 'Nome'], ['price', 'Preço'], ['keywords', 'Palavras-chave']
    ]);
    const direction = select('Direção da ordenação', [['asc', 'A → Z'], ['desc', 'Z → A']]);
    const keywordBox = element('div', null, 'qook-group-keywords');
    const keywordInput = element('textarea', null, 'md-input');
    keywordInput.setAttribute('aria-label', 'Palavras-chave em ordem de prioridade');
    keywordInput.placeholder = 'LATA\nKS\nPET';
    keywordInput.rows = 3;
    keywordBox.append(element('label', 'Uma palavra ou termo por linha, em ordem de prioridade.'), keywordInput);
    const sortApply = action('Aplicar ordenação', true);
    sortPanel.append(sortMode, direction, keywordBox, sortApply);
    root.append(sortPanel);

    function updateSort() {
      keywordBox.hidden = sortMode.value !== 'keywords';
      direction.hidden = !keywordBox.hidden;
      const labels = sortMode.value === 'price' ? ['Menor preço primeiro', 'Maior preço primeiro'] : ['A → Z', 'Z → A'];
      [...direction.options].forEach((option, index) => { option.textContent = labels[index]; });
      sortApply.disabled = productsIn(group).length < 2;
    }
    sortMode.addEventListener('change', updateSort);
    sortApply.addEventListener('click', () => {
      const criterion = sortMode.value;
      const order = direction.value;
      const keywords = [...new Set(keywordInput.value.split(/[\n,;]+/).map(normalize).filter(Boolean))];
      if (criterion === 'keywords' && !keywords.length) {
        feedback.textContent = 'Informe pelo menos uma palavra-chave.';
        keywordInput.focus();
        return;
      }
      scope.$evalAsync(() => {
        try {
          if (!root.isConnected) return;
          confirmGroup(context, editor);
          const sorted = sortedProducts(group, criterion, order, keywords);
          let next = 0;
          group.Produtos = group.Produtos.map(item => String(item.CC039_IT_TIPO) === '2' ? sorted[next++] : item);
          openPanel(null);
          feedback.textContent = 'Produtos ordenados. Clique em Salvar na Cloudfy para gravar.';
        } catch (error) {
          feedback.textContent = error.message;
        }
      });
    });

    const movePanel = element('div', null, 'qook-group-panel');
    movePanel.id = 'qook-group-move';
    const moveMode = select('O que mover', [
      ['all', 'Todos os produtos deste grupo'], ['selected', 'Selecionar produtos'],
      ['group', 'Grupo inteiro, com subgrupos']
    ]);
    const destinationSelect = select('Grupo de destino', []);
    const productList = element('div', null, 'qook-group-products');
    const moveApply = action('Mover para o destino', true);
    movePanel.append(moveMode, destinationSelect, productList, moveApply);
    root.append(movePanel);
    if (colors) root.append(colors.feedback, colors.panel);
    let destinations = new Map();
    let moving = false;

    function updateMove() {
      const prior = destinations.get(destinationSelect.value);
      const groups = plazaGroups(scope.GruposMain);
      const wholeGroup = moveMode.value === 'group';
      const source = groups.find(entry => entry.group === group);
      const allowed = groupDestinations(groups, group, wholeGroup);
      destinations = new Map();
      if (wholeGroup && source?.parent) destinations.set('root', null);
      for (const [index, entry] of allowed.entries()) destinations.set(String(index), entry.group);
      destinationSelect.replaceChildren();
      const placeholder = element('option', 'Escolha o destino');
      placeholder.value = '';
      destinationSelect.append(placeholder);
      for (const [value, destination] of destinations) {
        const option = element('option', allowed.find(entry => entry.group === destination)?.path || 'Raiz da praça');
        option.value = value;
        destinationSelect.append(option);
      }
      destinationSelect.value = [...destinations].find(([, destination]) => destination === prior)?.[0] ?? '';
      productList.replaceChildren();
      productList.hidden = moveMode.value !== 'selected';
      if (!productList.hidden) {
        for (const product of productsIn(group)) {
          const label = element('label');
          const check = element('input');
          check.type = 'checkbox';
          check.product = product;
          label.append(check, document.createTextNode(' ' + (product.CC039_VC_GRUPO || product.CC039_NR_COD)));
          productList.append(label);
        }
      }
      moveApply.disabled = moving || !destinations.size || (!wholeGroup && !productsIn(group).length);
    }

    moveMode.addEventListener('change', updateMove);
    moveApply.addEventListener('click', async () => {
      if (moving) return;
      if (!destinations.has(destinationSelect.value)) {
        feedback.textContent = 'Escolha o destino.';
        destinationSelect.focus();
        return;
      }
      const selected = new Set([...productList.querySelectorAll('input:checked')].map(check => check.product));
      moving = true;
      moveApply.disabled = true;
      try {
        const result = await moveGroupItems(context, cache, editor, moveMode.value, destinations.get(destinationSelect.value), selected);
        openPanel(null);
        feedback.textContent = result + ' Clique em Salvar na Cloudfy para gravar.';
        onMove();
      } catch (error) {
        feedback.textContent = error?.message || String(error);
      } finally {
        moving = false;
        moveApply.disabled = false;
      }
    });

    function openPanel(panel) {
      sortPanel.hidden = panel !== sortPanel;
      movePanel.hidden = panel !== movePanel;
      colors?.setOpen(panel === colors.panel);
      sortButton.setAttribute('aria-expanded', String(!sortPanel.hidden));
      moveButton.setAttribute('aria-expanded', String(!movePanel.hidden));
      if (panel === sortPanel) updateSort();
      if (panel === movePanel) updateMove();
    }

    sortButton.setAttribute('aria-controls', sortPanel.id);
    moveButton.setAttribute('aria-controls', movePanel.id);
    sortButton.addEventListener('click', () => openPanel(sortPanel.hidden ? sortPanel : null));
    moveButton.addEventListener('click', () => openPanel(movePanel.hidden ? movePanel : null));
    choose.addEventListener('click', () => {
      openPanel(null);
      onPick(choose);
    });
    colors?.toggle.addEventListener('click', () => openPanel(colors.panel.hidden ? colors.panel : null));
    openPanel(null);

    const container = grid.parentElement;
    let nativeSort = container.querySelector('[skn-text="H02SF0101R_ORDER_ALFABET"], [skn-on-click="Ordenar()"], [ng-click="Ordenar()"]');
    nativeSort ||= [...container.querySelectorAll('button, a')].find(button =>
      normalize(button.textContent).replace(/\s+/g, ' ').endsWith('ordenar alfabeticamente')
    );
    while (nativeSort && nativeSort.parentElement !== container) nativeSort = nativeSort.parentElement;
    const addCard = container.querySelector('.cfy-praca-card--add');
    if (nativeSort) nativeSort.setAttribute('data-qook-native-sort-row', '');
    (nativeSort || addCard || grid).before(root);
    return root;
  }

  const styles = element('style', `
    #qook-auditoria-praca,
    section:has(> [aria-controls="qook-cores-praca"]) { display: none !important; }
    #qook-praca-editor [hidden] { display: none !important; }
    .qook-audit-boxes { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; }
    .qook-audit-box {
      padding: 12px 16px; text-align: left; cursor: pointer; color: inherit;
      background: #fff; border: 1px solid #ddd; border-left: 4px solid #90a4ae;
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      font: inherit; font-weight: 500;
    }
    .qook-audit-box strong { font-size: 24px; }
    .qook-audit-box[aria-pressed="true"] { border-color: #1976d2; background: #eef6ff; }
    .qook-audit-box.qook-island-alert { border-left-color: #d98014; }
    .qook-audit-box.qook-island-alert[aria-pressed="true"] { border-color: #d98014; background: #fff4e2; }
    .qook-island-badge { margin-top: 2px; color: #8a4100; font-size: .86em; font-weight: 600; }
    .qook-audit-toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
    .qook-audit-table .md-input { box-sizing: border-box; width: 100%; min-width: 78px; }
    .qook-audit-table td { vertical-align: middle; }
    .qook-group-tools [hidden] { display: none !important; }
    .qook-group-tools + [data-qook-native-sort-row] { display: none !important; }
    .qook-group-tools > .qook-audit-toolbar { margin: 0; }
    .qook-group-tools .qook-group-panel { margin-top: 12px; }
    .qook-group-panel {
      display: flex; align-items: flex-start; flex-wrap: wrap; gap: 10px;
      padding: 12px; margin: 0 0 12px; border: 1px solid #ddd; border-radius: 4px;
    }
    .qook-group-panel select { width: auto; max-width: 100%; }
    .qook-group-keywords label, .qook-group-products label { display: block; }
    .qook-group-products { flex-basis: 100%; max-height: 240px; overflow: auto; }
    .qook-group-products label { padding: 4px; }
  `);
  document.head.append(styles);

  setInterval(() => {
    const context = current();
    if (!mounted?.editor.panel.isConnected || !same(context, mounted.context)) {
      mounted?.editor.close();
      mounted = context ? { context, editor: mount(context) } : null;
    }
    mounted?.editor.sync();
  }, 600);
  function cascadeCatalog(groups, products) {
    const nodes = new Map();
    for (const row of groups) {
      const id = code(row.CC024_NR_CODGRP);
      const parent = code(row.CC024_NR_CODSUP);
      const name = String(row.CC024_VC_DESCGRP ?? '').trim();
      if (!id || !name || nodes.has(id)) throw new Error('O cadastro retornou grupos inválidos ou repetidos.');
      nodes.set(id, { id, parent, name, children: [], products: [] });
    }

    const byPath = new Map();
    for (const node of nodes.values()) {
      const path = [node.name];
      const visited = new Set([node.id]);
      let ancestor = node;
      while (ancestor.parent && ancestor.parent !== '0') {
        ancestor = nodes.get(ancestor.parent);
        if (!ancestor || visited.has(ancestor.id)) throw new Error('A hierarquia do cadastro está incompleta ou contém um ciclo.');
        visited.add(ancestor.id);
        path.unshift(ancestor.name);
      }
      node.path = path.join(' › ');
      const key = normalize(node.path);
      byPath.set(key, byPath.has(key) ? null : node);
      nodes.get(node.parent)?.children.push(node);
    }

    for (const product of products) {
      const groupId = code(product.groupId);
      const key = normalize([product.group, product.subgroup].filter(Boolean).join(' › '));
      if (nodes.has(groupId)) {
        nodes.get(groupId).products.push(product);
      } else if (key) {
        const node = byPath.get(key);
        if (node === null) throw new Error('O produto ' + product.id + ' pertence a um caminho de grupos ambíguo.');
        node?.products.push(product);
      }
    }
    const byName = (a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true });
    for (const node of nodes.values()) node.children.sort(byName);
    return [...nodes.values()].sort((a, b) => a.path.localeCompare(b.path, 'pt-BR', { numeric: true }));
  }

  async function cascadeProducts(context, root, isCurrent, progress) {
    const branch = [];
    function copy(node) {
      const entry = { ...node, products: [] };
      branch.push(entry);
      entry.children = node.children.map(copy);
      return entry;
    }
    const selected = copy(root);
    let next = 0;
    let completed = 0;
    let needsCatalog = false;
    async function worker() {
      while (isCurrent() && !needsCatalog && next < branch.length) {
        const node = branch[next++];
        const { rows, count } = await query(context, 'QueryApi', {
          Query: 'site/H02SF0101R/QueryGetProdGrp',
          QueryParameter: { ENT_NR_GRP: node.id }
        }, true);
        if (!isCurrent()) return;
        // A consulta da praça nem sempre informa situação e tipo. Nessa
        // resposta, use o catálogo para preservar a elegibilidade dos itens.
        if (count > rows.length || rows.some(row =>
          !code(row.CC040_NR_PROD) || !['1', '2'].includes(String(row.CC040_IT_SITUAC)) ||
          !['10', '20', '30'].includes(String(row.CC040_IT_PROD)) ||
          (code(row.CC040_NR_CODGRP) && code(row.CC040_NR_CODGRP) !== node.id) ||
          !String(row.CC040_VC_PROD ?? '').trim()
        )) {
          needsCatalog = true;
          return;
        }
        node.products = activeProducts(rows);
        progress(++completed, branch.length);
      }
    }
    await Promise.all(Array.from({ length: Math.min(branch.length, 4) }, worker));
    return needsCatalog ? null : selected;
  }

  function cascadeDraft(node, color) {
    if (!colorNames[Number(color) - 1]) throw new Error('Selecione a cor dos cartões.');
    let groups = 0;
    let products = 0;
    function validName(name) {
      if (!name.trim() || /@\.@|#@#/.test(name)) {
        throw new Error('Nome incompatível com a praça: ' + (name || '(vazio)'));
      }
      return name;
    }
    function folder(source, parent = null) {
      groups++;
      const group = {
        CC039_IT_TIPO: 1, CC039_NR_CODSUP: parent ? 1 : null,
        CC039_IT_COR: color, CC039_VC_GRUPO: validName(source.name), Produtos: [], Pai: parent, Novo: false
      };
      group.Produtos = source.children.map(child => folder(child, group));
      for (const product of source.products) {
        products++;
        group.Produtos.push({
          CC039_IT_TIPO: 2, CC039_NR_COD: product.id, CC039_NR_CODSUP: 1,
          CC039_IT_COR: color, CC039_VC_GRUPO: validName(product.name), CC045_VC_CODREF: product.ref,
          CC040_VL_VVISTA: product.price, Produtos: [], Pai: group, Novo: false
        });
      }
      return group;
    }
    return { root: folder(node), groups, products };
  }

  function cascadeTools(context, editor, loadProducts, onCreated) {
    const { scope, grid } = editor;
    const root = element('div', null, 'qook-group-tools qook-cascade-tools');
    const toggle = action('Em cascata');
    const panel = element('div', null, 'qook-group-panel');
    const colors = typeof scope.getCardStyle === 'function' ? createColors(context, scope, null) : null;
    const select = element('select');
    select.setAttribute('aria-label', 'Grupo do cadastro de produtos');
    const selectPlaceholder = () => select.replaceChildren(new Option('Selecione um grupo de produtos', ''));
    const color = element('select');
    color.setAttribute('aria-label', 'Cor inicial dos cartões');
    color.add(new Option('Selecione a cor inicial', ''));
    colorNames.forEach((name, index) => color.add(new Option(name, String(index + 1))));
    const create = action('Criar grupo na praça', true);
    const status = element('span');
    status.setAttribute('role', 'status');
    panel.id = 'qook-praca-cascata';
    panel.hidden = true;
    toggle.setAttribute('aria-controls', panel.id);
    toggle.setAttribute('aria-expanded', 'false');
    selectPlaceholder();
    select.disabled = create.disabled = true;
    panel.append(select, color, create, status);
    root.append(panel);
    if (colors) root.append(colors.feedback, colors.panel);
    colors?.toggle.addEventListener('click', () => {
      panel.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      colors.setOpen(colors.panel.hidden);
    });

    let nodes = [];
    let groupRows = [];
    let selectionRevision = 0;
    let loadedBranch;
    let draft;
    let loading = false;
    function stillOpen() {
      const active = current();
      const editorNow = placeEditor(active);
      return root.isConnected && same(context, active) && editorNow?.scope === scope &&
        editorNow.grid === grid && !editorNow.group;
    }

    toggle.addEventListener('click', async () => {
      panel.hidden = !panel.hidden;
      colors?.setOpen(false);
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
      if (panel.hidden || loading || nodes.length) return;
      loading = true;
      status.textContent = 'Consultando grupos…';
      try {
        const { rows } = await query(context, 'QueryApi', {
          Query: 'site/H02SF0101R/QuerySearchGrupoProd', QueryParameter: {}
        });
        if (!stillOpen()) return;
        groupRows = rows;
        nodes = cascadeCatalog(rows, []);
        for (const node of nodes) select.add(new Option(node.path, node.id));
        select.disabled = !nodes.length;
        status.textContent = nodes.length ? '' : 'Nenhum grupo encontrado no cadastro.';
      } catch (error) {
        if (stillOpen()) status.textContent = error.message;
      } finally {
        loading = false;
      }
    });

    function preview() {
      draft = null;
      create.disabled = true;
      if (!loadedBranch) return;
      try {
        const candidate = cascadeDraft(loadedBranch, color.value || '1');
        status.textContent = (candidate.groups - 1) + ' subgrupo(s) · ' + candidate.products + ' produto(s) ativos de venda ou uso misto.';
        if (color.value) {
          draft = candidate;
          create.disabled = false;
        }
      } catch (error) {
        status.textContent = error.message;
      }
    }
    select.addEventListener('change', async () => {
      const revision = ++selectionRevision;
      const isCurrent = () => revision === selectionRevision && stillOpen();
      const node = nodes.find(entry => entry.id === select.value);
      loadedBranch = draft = null;
      create.disabled = true;
      status.textContent = '';
      if (!node) return;
      status.textContent = 'Consultando produtos de ' + node.name + '…';
      try {
        let branch = await cascadeProducts(context, node, isCurrent, (done, total) => {
          status.textContent = 'Consultando produtos · ' + done + ' de ' + total + ' grupos';
        });
        if (!isCurrent()) return;
        if (!branch) {
          const report = message => { if (isCurrent()) status.textContent = message; };
          report('Conferindo situação e tipo dos produtos no catálogo…');
          const products = await loadProducts(report);
          if (!isCurrent()) return;
          branch = cascadeCatalog(groupRows, products).find(entry => entry.id === node.id);
        }
        loadedBranch = branch;
        preview();
      } catch (error) {
        if (!isCurrent()) return;
        select.value = '';
        status.textContent = error.message;
      }
    });
    color.addEventListener('change', preview);

    create.addEventListener('click', async () => {
      if (!draft || create.disabled) return;
      const pending = draft;
      create.disabled = select.disabled = color.disabled = true;
      try {
        await angularUpdate(scope, () => {
          if (!stillOpen()) throw new Error('A praça mudou. Abra a ferramenta novamente.');
          const name = normalize(pending.root.CC039_VC_GRUPO);
          if (scope.GruposMain.some(item => String(item.CC039_IT_TIPO) === '1' && normalize(item.CC039_VC_GRUPO) === name)) {
            throw new Error('Já existe um grupo com esse nome na praça.');
          }
          scope.GruposMain.push(pending.root);
        });
        loadedBranch = draft = null;
        select.value = '';
        status.textContent = 'Grupo criado com ' + (pending.groups - 1) + ' subgrupo(s) e ' +
          pending.products + ' produto(s). Clique em Salvar na Cloudfy.';
        onCreated();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        select.disabled = color.disabled = false;
        create.disabled = !draft;
      }
    });

    const container = grid.parentElement;
    let nativeSort = container.querySelector('[skn-text="H02SF0101R_ORDER_ALFABET"], [skn-on-click="Ordenar()"], [ng-click="Ordenar()"]');
    nativeSort ||= [...container.querySelectorAll('button, a')].find(button =>
      normalize(button.textContent).replace(/\s+/g, ' ').endsWith('ordenar alfabeticamente')
    );
    if (nativeSort) nativeSort.after(toggle);
    else root.prepend(toggle);
    if (colors) toggle.after(colors.toggle);
    while (nativeSort && nativeSort.parentElement !== container) nativeSort = nativeSort.parentElement;
    if (nativeSort) nativeSort.after(root);
    else grid.before(root);
    return {
      root,
      remove() {
        toggle.remove();
        colors?.toggle.remove();
        root.remove();
      }
    };
  }

  function placeColorTargets(items, targets = { folders: [], products: [] }) {
    for (const item of items) {
      const type = String(item.CC039_IT_TIPO);
      if (type === '1') {
        targets.folders.push(item);
        placeColorTargets(item.Produtos || [], targets);
      } else if (type === '2') {
        targets.products.push(item);
      }
    }
    return targets;
  }

  function paintPlaceCards(items, sequence) {
    items.forEach((item, index) => {
      item.CC039_IT_COR = sequence[Math.floor(index / 2) % sequence.length];
    });
  }

  function createColors(context, scope, group) {
    const picked = [];
    const toggle = action('Cores em lote');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'qook-cores-praca-v2');

    const feedback = element('p', null, 'uk-margin-small-top');
    feedback.setAttribute('role', 'status');
    feedback.hidden = true;
    const panel = element('div', null, 'uk-margin-small-top');
    panel.id = 'qook-cores-praca-v2';
    panel.hidden = true;
    const instruction = element('p', 'Clique nas cores na ordem que quiser. A sequência se repete a cada dois cartões, separadamente para grupos e produtos.');
    const selection = element('select');
    selection.setAttribute('aria-label', 'Aplicar cores em');
    selection.add(new Option('Grupos, subgrupos e produtos', 'all'));
    selection.add(new Option('Grupos e subgrupos', 'folders'));
    selection.add(new Option('Produtos', 'products'));
    selection.value = group ? 'all' : 'folders';
    const targets = () => {
      const found = placeColorTargets(group ? [group] : scope.GruposMain);
      if (selection.value === 'products') found.folders.length = 0;
      if (selection.value === 'folders') found.products.length = 0;
      return found;
    };
    selection.addEventListener('change', update);
    const palette = element('div');
    palette.style.cssText = 'display:flex; flex-wrap:wrap; gap:4px;';
    const summary = element('p');
    summary.setAttribute('aria-live', 'polite');
    const apply = element('button', 'Aplicar cores', 'md-btn md-btn-primary');
    apply.type = 'button';
    apply.disabled = true;

    const cards = colorNames.map((name, index) => {
      const id = String(index + 1);
      const button = element('button', null, 'cfy-praca-card');
      button.type = 'button';
      button.style.cssText = 'width:100px; height:100px; border:0;';
      button.setAttribute('aria-label', name);
      const style = scope.getCardStyle({ CC039_IT_COR: id });
      button.style.background = style.background;
      button.style.boxShadow = style['box-shadow'];
      const body = element('span', null, 'cfy-praca-card__body');
      body.append(element('span', name, 'cfy-praca-card__name'));
      const order = element('span', null, 'cfy-praca-card__price');
      order.setAttribute('aria-hidden', 'true');
      button.append(body, order);
      palette.append(button);
      button.addEventListener('click', () => {
        const index = picked.indexOf(id);
        if (index === -1) picked.push(id);
        else picked.splice(index, 1);
        update();
      });
      return { id, button, order };
    });

    function update() {
      for (const { id, button, order } of cards) {
        const position = picked.indexOf(id) + 1;
        button.setAttribute('aria-pressed', String(position > 0));
        button.style.border = position ? '3px solid currentColor' : '0';
        order.hidden = position === 0;
        order.textContent = position ? String(position) : '';
      }
      const { folders, products } = targets();
      apply.disabled = picked.length === 0 || folders.length + products.length === 0;
      summary.textContent = picked.length
        ? 'Sequência — ' + picked.map(id => colorNames[Number(id) - 1]).join(' → ')
        : 'Selecione as cores para montar a sequência.';
    }

    function setOpen(open) {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) update();
    }

    apply.addEventListener('click', () => {
      if (apply.disabled) return;
      const sequence = picked.slice();
      apply.disabled = true;
      scope.$evalAsync(() => {
        const active = current();
        const editor = placeEditor(active);
        if (!same(context, active) || !panel.isConnected || editor?.scope !== scope ||
            (editor.group || null) !== (group || null)) return;
        const { folders, products } = targets();
        paintPlaceCards(folders, sequence);
        paintPlaceCards(products, sequence);
        feedback.hidden = false;
        feedback.textContent = folders.length + ' grupo(s) e subgrupo(s) · ' + products.length +
          ' produto(s). Clique em Salvar na Cloudfy para gravar as cores.';
        setOpen(false);
        toggle.focus();
      });
    });

    panel.append(instruction, selection, palette, summary, apply);
    return { toggle, feedback, panel, setOpen };
  }
});
});
})();

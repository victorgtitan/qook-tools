// ==UserScript==
// @name         Qook Financeiro [Beta]
// @namespace    qook.cloudfy.beta
// @version      1.1.0
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @noframes
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-financeiro.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-financeiro.user.js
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
function qxNode(parent,tag,t,cls){
 const e=document.createElement(tag);if(t!=null)e.textContent=t;if(cls)e.className=cls;parent.append(e);return e
}
function control(parent,label,fn){
 const b=qxNode(parent,'button',label,'dv-button');b.type='button';b.onclick=fn;return b
}
// A barra nativa mantém background-color.
function qookPalette(rgb){
  const mix=(base,ratio)=>base.map((v,i)=>Math.round(v+(rgb[i]-v)*ratio));
  const dark=[13,15,19],white=[255,255,255];
  const limit=(color,min,max)=>color.map(v=>Math.max(min,Math.min(max,v)));
  // As cores claras da engrenagem precisam de uma versão legível sobre cartões brancos.
  const luminance=color=>color.reduce((total,n,i)=>{
    const v=n/255;
    return total+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  },0);
  function shade(ratio,ceiling){
    while(ratio>.05&&luminance(mix(dark,ratio))>ceiling)ratio-=.025;
    return mix(dark,ratio);
  }
  return {
    theme:rgb,
    contrast:luminance(rgb)>.179?[0,0,0]:white,
    black:mix(dark,.055),
    panel:mix([24,27,32],.065),
    hover:mix([33,36,41],.10),
    selected:shade(.32,.055),
    line:mix([47,51,57],.16),
    light:limit(mix(white,.40),158,255),
    bright:limit(mix(white,.57),124,255),
    muted:mix([198,204,212],.13),
    ink:mix([29,33,40],.07),
    text:mix([66,74,84],.09),
    accent:shade(.84,.112),
    chart:shade(1,.25),
    tint:mix(white,.13),
    soft:mix(white,.06),
    edge:mix([233,235,238],.05),
    canvas:mix([248,249,250],.022)
  };
}
function syncQookTheme(){
  const key=Symbol.for('qook.theme.v1');
  if(window[key])return;
  const root=document.documentElement;
  if(!root.style)return;
  let prior='',header,frame=0;
  function update(){
    frame=0;
    const next=document.getElementById('header_main');
    if(header!==next){
      bar.disconnect();header=next;
      if(header)bar.observe(header,{attributes:true,attributeFilter:['class','style']});
    }
    const bg=header&&getComputedStyle(header).backgroundColor;
    const channels=bg?.match(/[\d.]+/g)?.map(Number);
    const rgb=channels?.length>=3&&channels[3]!==0?channels.slice(0,3):[96,125,139];
    if(prior===rgb.join())return;
    prior=rgb.join();
    for(const [name,color] of Object.entries(qookPalette(rgb)))
      root.style.setProperty('--qook-'+name,'rgb('+color.join(',')+')');
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(update)}
  const bar=new MutationObserver(schedule);
  const changes=new MutationObserver(schedule);
  changes.observe(root,{attributes:true,attributeFilter:['class']});
  changes.observe(document.body,{attributes:true,attributeFilter:['class','style'],childList:true});
  changes.observe(document.head,{childList:true});
  document.addEventListener('load',e=>{if(e.target?.tagName==='LINK')schedule()},true);
  document.addEventListener('transitionend',e=>{if(e.target===header)schedule()},true);
  window.addEventListener('hashchange',schedule);
  window.addEventListener('pageshow',schedule);
  window[key]=schedule;
  update();
}
install('qook-financeiro','beta',mount=>{
mount('cloudfy-conciliador-bancario',()=>{
  'use strict';

  const ROUTE = /^#\/H02SF0201K(?:[/?&]|$)/i;
  const HEADING = '[ng-bind*="H02SF0201K_LANCTO_IMPORTADO_DO_SEU_BANCO"]';
  const REPEAT = '[ng-repeat^="CONCILIACAO in DP_CONC"]';
  const PAGINATION = '[skn-active-index="VARS.PaginaAtual"]';
  const PAGE_SIZE = 10;
  const TOLERANCIA_CENTAVOS = 1;
  const MAX_COMBINATIONS = 5;
  const COMBINATION_BUDGET = 250000;
  const LOCATE_GRID = '.gridLocalizarLancamentos, [skn-id="Components.DataGridApagarAreceber"]';
  const CONCILIATE = '[ng-click="onConcilia(CONCILIACAO)"]';
  const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  let mounted;
  let locateHints;

  function element(tag, classes, text) {
    const node = document.createElement(tag);
    if (classes) node.className = classes;
    if (text != null) node.textContent = text;
    return node;
  }

  function button(text, classes = 'md-btn md-btn-small') {
    const node = element('button', classes, text);
    node.type = 'button';
    return node;
  }

  function normalize(value) {
    return String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
  }

  function cents(value) {
    const raw = String(value ?? '').trim().replace(/^R\$\s*/i, '');
    const decimal = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw;
    const number = Number(decimal);
    return raw && Number.isFinite(number) ? Math.round(number * 100) : 0;
  }

  const defaults = () => ({ bps: 0, groups: [{ name: 'PIX', terms: ['PIX'] }] });
  let prefs = defaults();

  function validatePrefs(value) {
    if (!Number.isInteger(value?.bps) || value.bps < 0 || value.bps >= 10000 ||
        !Array.isArray(value.groups) || !value.groups.length) throw Error('Confira a taxa e os agrupadores.');
    const names = new Set();
    for (const { name, terms } of value.groups) {
      if (typeof name !== 'string' || !normalize(name) || names.has(normalize(name)) ||
          !Array.isArray(terms) || !terms.length || terms.some(term => typeof term !== 'string' || !normalize(term)))
        throw Error('Use nomes distintos e ao menos uma palavra-chave por grupo.');
      names.add(normalize(name));
    }
    return value;
  }

  function readPrefs(key) {
    try { return validatePrefs(JSON.parse(localStorage.getItem(key))); }
    catch { return defaults(); }
  }

  function matchesGroup(text, group) {
    const words = value => normalize(value).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const history = ' ' + words(text) + ' ';
    return group.terms.some(term => words(term) && history.includes(' ' + words(term) + ' '));
  }

  function pixRate(movement) {
    return movement?.FI022_VC_SINAL === 'C' && matchesGroup(movement.FI022_VC_HIST, prefs.groups[0]) ? prefs.bps : 0;
  }

  function pixTitle(name) {
    return matchesGroup(name, prefs.groups[0]) || /\bpix\b/.test(normalize(name));
  }

  // A diferença nativa é bruta. Apenas a busca compara o líquido com o extrato.
  function compareAmounts(amount, target, bps) {
    const fee = Math.round(amount * bps / 10000);
    const difference = amount - target;
    return { difference, fee, residual: difference - fee };
  }

  function grossRange(value, bps) {
    const factor = 10000 / (10000 - bps);
    return [Math.max(1, Math.ceil((value - TOLERANCIA_CENTAVOS - .5) * factor)),
      Math.floor((value + TOLERANCIA_CENTAVOS + .5) * factor)];
  }

  function* indexedMatches(index, sign, value, bps) {
    if (!index) return;
    const [low, high] = grossRange(value, bps);
    for (let amount = low; amount <= high; amount++) {
      const rows = index.get(sign + ':' + amount);
      if (!rows || amount === value) continue;
      const match = compareAmounts(amount, value, bps);
      if (Math.abs(match.residual) > TOLERANCIA_CENTAVOS) continue;
      for (const row of rows) {
        if (!bps || pixTitle(row.FI030_VC_LANC)) yield { row, amount, ...match };
      }
    }
  }

  function editPreferences(key, save) {
    const dialog = element('dialog', 'qb-settings');
    dialog.setAttribute('aria-label', 'Parâmetros do extrato');
    const form = element('form');
    const rows = element('div');
    function field(label, value) {
      const wrap = element('label', null, label);
      const input = element('input', 'md-input');
      input.required = true;
      input.value = value;
      wrap.append(input);
      return { wrap, input };
    }
    const rate = field('Taxa esperada de PIX (%)', (prefs.bps / 100).toFixed(2).replace('.', ','));
    rate.input.inputMode = 'decimal';
    function addRow(group, pix) {
      const row = element('div', 'qb-rule');
      const name = field(pix ? 'Nome do grupo PIX' : 'Nome do grupo', group.name);
      const terms = field('Palavras-chave do extrato', group.terms.join(', '));
      row.append(name.wrap, terms.wrap);
      if (!pix) {
        const remove = button('Remover');
        remove.onclick = () => row.remove();
        row.append(remove);
      }
      rows.append(row);
      return name.input;
    }
    prefs.groups.forEach((group, i) => addRow(group, i === 0));
    const add = button('+ Agrupador');
    add.onclick = () => addRow({ name: '', terms: [] }, false).focus();
    const cancel = button('Cancelar');
    cancel.onclick = () => dialog.close();
    const submit = button('Salvar', 'md-btn qb-save');
    submit.type = 'submit';
    const error = element('p');
    error.setAttribute('role', 'alert');
    const footer = element('footer');
    footer.append(cancel, submit);
    form.append(element('h3', null, 'Parâmetros do extrato'),
      element('p', null, 'Configuração desta conta neste navegador. Separe as palavras ou expressões por vírgula.'),
      rows, add, rate.wrap, element('small', null, 'Só para entradas do primeiro grupo. A tolerância de R$ 0,01 é aplicada após a taxa.'),
      error, footer);
    form.onsubmit = event => {
      event.preventDefault();
      const raw = rate.input.value.trim();
      if (!/^\d{1,2}([.,]\d{1,2})?$/.test(raw)) {
        error.textContent = 'Informe uma taxa de 0 a 99,99%.';
        return;
      }
      const groups = [...rows.children].map(row => {
        const [name, terms] = row.querySelectorAll('input');
        return { name: name.value.trim(), terms: terms.value.split(',').map(t => t.trim()).filter(t => /[\p{L}\p{N}]/u.test(t)) };
      });
      let next;
      try { next = validatePrefs({ bps: cents(raw), groups }); }
      catch (e) { error.textContent = e.message; return; }
      try { save(key, next); }
      catch { error.textContent = 'Não foi possível salvar. Confira a conta e o armazenamento do navegador.'; return; }
      dialog.close();
    };
    dialog.append(form);
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
  }

  function dateLabel(value) {
    const date = String(value ?? '');
    return /^\d{8}$/.test(date)
      ? date.slice(6, 8) + '/' + date.slice(4, 6) + '/' + date.slice(0, 4)
      : '';
  }

  function locate() {
    if (!ROUTE.test(location.hash) || !window.angular) return null;
    for (const heading of document.querySelectorAll(HEADING)) {
      const main = heading.closest('main');
      const line = heading.closest('.uk-grid, com-line');
      if (!main?.getClientRects().length) continue;
      let scope = angular.element(heading).scope();
      while (scope && (!Object.hasOwn(scope, 'DP_CONC') || typeof scope.OnClickAgrupar !== 'function')) {
        scope = scope.$parent;
      }
      if (line?.parentElement && scope && !scope.$$destroyed) return { main, line, scope };
    }
    return null;
  }

  function extract(data) {
    const entries = [];
    for (const record of data) {
      if (String(record.FI023_NR_CONC) === '-1') continue;
      for (const movement of record.FI022 || []) {
        const title = movement.FI022_VC_HIST || 'Sem histórico';
        const date = movement.FI022_DT_MOVTO_DESC || dateLabel(movement.FI022_DT_MOVTO);
        const value = Math.abs(cents(movement.FI022_VL_MOVTO));
        const formatted = currency.format(value / 100);
        entries.push({
          record, movement, title, date: date || 'Sem data', value, formatted,
          dateKey: String(movement.FI022_DT_MOVTO || ''),
          sign: movement.FI022_VC_SINAL,
          searchable: normalize([title, movement.FI022_VC_DOCTO, date, formatted,
            movement.FI022_VL_MOVTO, String(record.FI023_IT_SITCON) === '20' ? 'conciliado' : 'pendente'].join(' '))
        });
      }
    }
    return entries;
  }

  function isPending(entry) {
    return String(entry.record.FI023_IT_SITCON) === '10';
  }

  function candidateDifference(entry) {
    if (!isPending(entry) || !entry.value || !['C', 'D'].includes(entry.sign)) return null;
    const financial = (entry.record.FI021 || []).filter(item => item.FI021_VC_SINAL === entry.sign);
    const amounts = financial.map(item => Math.abs(cents(item.FI021_VL_MOVTO))).filter(Boolean);
    if (entry.record.FI022.length === 1 && amounts.length > 1 && amounts.length === entry.record.FI021.length) {
      amounts.push(amounts.reduce((sum, value) => sum + value, 0));
    }
    let best = null;
    for (const amount of amounts) {
      const difference = compareAmounts(amount, entry.value, pixRate(entry.movement)).residual;
      if (Math.abs(difference) <= TOLERANCIA_CENTAVOS &&
          (best === null || Math.abs(difference) < Math.abs(best))) best = difference;
    }
    return best;
  }

  function adjustment(difference) {
    return (difference > 0 ? 'Redução sugerida de ' : 'Acréscimo sugerido de ') +
      currency.format(Math.abs(difference) / 100);
  }

  function checkbox(label) {
    const node = button('', 'qook-bank-check');
    node.setAttribute('role', 'checkbox');
    node.setAttribute('aria-label', label);
    node.setAttribute('aria-checked', 'false');
    return node;
  }

  function markCheckbox(node, state, disabled) {
    node.disabled = disabled;
    node.setAttribute('aria-checked', state);
  }

  function matches(entry, input, sign) {
    if (sign && entry.sign !== sign) return false;
    if (!input) return true;
    if (/^(?:r\$\s*)?\d[\d.,]*$/.test(input) && entry.value === cents(input)) return true;
    return input.split(/\s+/).every(term => entry.searchable.includes(term));
  }

  function nearbyTitles(records, bankValue, bankSign, bps) {
    const movementType = bankSign === 'C' ? '20' : bankSign === 'D' ? '10' : '';
    if (!movementType || !bankValue) return [];
    return (records || []).flatMap(record => {
      if (String(record.FI030_IT_TPMOVTO) !== movementType || String(record.FI021_IT_SITCON) === '20') return [];
      const amount = Math.abs(cents(record.FI030_VL_LANC));
      if (bps && !pixTitle(record.FI030_VC_LANC)) return [];
      const { difference, residual, fee } = compareAmounts(amount, bankValue, bps);
      return amount && difference && Math.abs(residual) <= TOLERANCIA_CENTAVOS
        ? [{ record, amount, difference, residual, fee }] : [];
    }).sort((a, b) => Math.abs(a.residual) - Math.abs(b.residual));
  }

  function titlesByDay(rows, day, account) {
    const indexed = new Map();
    for (const row of rows || []) {
      if (!matchesAccount(row, account)) continue;
      if (String(row.FI030_DT_VENC) !== day || String(row.FI021_IT_SITCON) === '20') continue;
      const type = String(row.FI030_IT_TPMOVTO);
      const sign = type === '10' ? 'D' : type === '20' ? 'C' : '';
      const amount = Math.abs(cents(row.FI030_VL_LANC));
      if (!sign || !amount) continue;
      const key = sign + ':' + amount;
      if (!indexed.has(key)) indexed.set(key, []);
      indexed.get(key).push(row);
    }
    return indexed;
  }

  function matchesAccount(row, account) {
    const titleAccount = String(row.FI030_NR_CONTA ?? '').trim();
    return !titleAccount || titleAccount === '0' || titleAccount === account;
  }

  function creditGroupData(record) {
    const movements = record?.LCTOAGRUPADO;
    if (!Array.isArray(movements) || movements.length < 2) return null;
    const date = String(movements[0].FI022_DT_MOVTO ?? '');
    if (!/^\d{8}$/.test(date) || !movements.every(item =>
      String(item.FI022_DT_MOVTO) === date && item.FI022_VC_SINAL === 'C' &&
      positiveId(item.FI022_NR_SEQMFIS))) return null;
    const rule = prefs.groups.find(group => movements.every(item => matchesGroup(item.FI022_VC_HIST, group)));
    if (!rule) return null;
    const bps = rule === prefs.groups[0] ? prefs.bps : 0;
    const value = movements.reduce((sum, item) => sum + Math.abs(cents(item.FI022_VL_MOVTO)), 0);
    return value ? { date, value, movements, rule, bps } : null;
  }

  function positiveId(value) {
    return /^\d+$/.test(String(value ?? '')) && Number(value) > 0;
  }

  function groupedTitles(index, group, owners, used, account) {
    const linked = new Map();
    for (const movement of group.movements) {
      const owner = owners.get(movement);
      if (owner?.FI022?.length !== 1 || String(owner.FI023_IT_SITCON) !== '10') continue;
      const amount = Math.abs(cents(movement.FI022_VL_MOVTO));
      for (const row of owner.FI021 || []) {
        const id = String(row.FI021_NR_SEQMFIN ?? '');
        if (positiveId(id) && !used.has(id) && row.FI021_VC_SINAL === 'C' &&
            String(row.FI021_IT_SITCON) !== '20' && matchesAccount(row, account) &&
            amount > 0 && Math.abs(compareAmounts(Math.abs(cents(row.FI021_VL_MOVTO)), amount, group.bps).residual) <= TOLERANCIA_CENTAVOS) {
          linked.set(id, { amount: Math.abs(cents(row.FI021_VL_MOVTO)), row });
        }
      }
    }

    const titles = new Map();
    for (const [key, rows] of index) {
      if (!key.startsWith('C:')) continue;
      const amount = Number(key.slice(2));
      if (amount > grossRange(group.value, group.bps)[1]) continue;
      for (const row of rows) {
        const id = String(row.FI021_NR_SEQMFIN ?? '');
        const name = row.FI030_VC_LANC || linked.get(id)?.row.FI021_VC_HIST || '';
        if (positiveId(id) && !used.has(id) && !titles.has(id) &&
            ((group.rule === prefs.groups[0] ? pixTitle(name) : matchesGroup(name, group.rule)) || linked.get(id)?.amount === amount)) {
          titles.set(id, { id, amount, row: { ...row, FI030_VC_LANC: name } });
        }
      }
    }
    for (const [id, { amount, row }] of linked) {
      const date = String(row.FI030_DT_VENC ?? row.FI021_DT_MOVTO ?? '');
      if (!titles.has(id) && date === group.date) {
        titles.set(id, { id, amount, row: { ...row, FI030_VC_LANC: row.FI021_VC_HIST || '' } });
      }
    }
    return [...titles.values()].sort((a, b) => b.amount - a.amount);
  }

  function findCombinations(titles, target, bps) {
    const [low, limit] = grossRange(target, bps);
    const sums = new Map([[0, [[]]]]);
    let work = 0;
    let incomplete = false;
    // Cada título entra uma única vez. Da mesma soma, bastam as menores combinações exibíveis.
    for (const title of titles) {
      const pending = new Map();
      for (const [sum, options] of sums) {
        const total = sum + title.amount;
        if (++work > COMBINATION_BUDGET) {
          incomplete = true;
          break;
        }
        if (total <= limit) {
          pending.set(total, options.map(items => [...items, title]));
        }
      }
      for (const [total, options] of pending) {
        const merged = [...(sums.get(total) || []), ...options];
        merged.sort((a, b) => a.length - b.length);
        sums.set(total, merged.slice(0, MAX_COMBINATIONS));
      }
      if (incomplete) break;
    }
    const candidates = [];
    for (let amount = low; amount <= limit; amount++) {
      const match = compareAmounts(amount, target, bps);
      if (Math.abs(match.residual) > TOLERANCIA_CENTAVOS) continue;
      for (const items of sums.get(amount) || []) {
        if (items.length) candidates.push({ items, amount, ...match });
      }
    }
    candidates.sort((a, b) =>
      Math.abs(a.residual) - Math.abs(b.residual) || a.items.length - b.items.length);
    return { candidates: candidates.slice(0, MAX_COMBINATIONS), incomplete };
  }

  function loadTitlesForDay(main, day) {
    return new Promise((resolve, reject) => {
      const injector = angular.element(main).injector();
      const facade = injector.get('FacQuery');
      const guid = injector.get('FacUtil').GenerateUUID();
      facade.Exec({
        Query: 'H02SF0201K/PFI0201025_EXEC',
        Parameters: { ENT_DT_INI: Number(day), ENT_DT_FIM: Number(day), ENT_VC_GUID: guid },
        ShowWaitWindow: false,
        OnSucess(rows) {
          if (Array.isArray(rows)) resolve(rows);
          else reject(new Error('A Cloudfy não retornou a lista de títulos.'));
        },
        OnError: reject
      });
    });
  }

  function syncLocateHints() {
    let grid;
    let scope;
    if (ROUTE.test(location.hash) && window.angular) {
      for (const node of document.querySelectorAll(LOCATE_GRID)) {
        const modal = node.closest('.uk-modal');
        if (!modal || modal.classList.contains('ng-hide') || !node.getClientRects().length) continue;
        let parent = angular.element(node).scope();
        while (parent && (!parent.DP || typeof parent.onConciliaK1 !== 'function')) parent = parent.$parent;
        if (parent && !parent.$$destroyed) {
          grid = node;
          scope = parent;
          break;
        }
      }
    }
    if (grid && locateHints?.grid === grid && locateHints.panel.isConnected) return;
    locateHints?.destroy();
    locateHints = null;
    if (!grid || !scope) return;

    const panel = element('section', 'qook-bank-near-panel');
    panel.hidden = true;
    panel.setAttribute('aria-label', 'Sugestões por valor próximo');
    grid.before(panel);
    const bankSign = scope.$root.H02SF0201K_FI023_VC_SINAL;

    function render() {
      const bankValue = Math.abs(cents(scope.VARS?.FI023_VL_MOVTO));
      const suggestions = nearbyTitles(scope.DP.DP_CONTAS, bankValue, bankSign, mounted?.rateFor(bankValue, bankSign) || 0);
      panel.hidden = !suggestions.length;
      panel.replaceChildren();
      if (!suggestions.length) return;
      panel.append(element('strong', null, 'Valor próximo · Extrato ' + currency.format(bankValue / 100)));
      const list = element('ul', null);
      for (const { record, amount, difference, fee } of suggestions) {
        const date = dateLabel(record.FI030_DT_VENC);
        const description = [record.FI030_VC_LANC || 'Título', date, currency.format(amount / 100),
          fee && 'Taxa esperada ' + currency.format(fee / 100), adjustment(difference)].filter(Boolean).join(' · ');
        list.append(element('li', null, description));
      }
      panel.append(list, element('small', null,
        'Confira se a diferença corresponde a taxa ou desconto. Se for o caso, selecione o título na grade e revise a opção nativa Conciliar com pendência.'));
    }

    const stopRows = scope.$watchCollection(() => scope.DP.DP_CONTAS, render);
    const stopValue = scope.$watch('VARS.FI023_VL_MOVTO', render);
    const stopDestroy = scope.$on('$destroy', destroy);
    let closed = false;
    function destroy() {
      if (closed) return;
      closed = true;
      stopRows();
      stopValue();
      stopDestroy();
      panel.remove();
    }
    locateHints = { grid, panel, destroy };
    render();
  }

  function mount({ main, line, scope }) {
    const layout = line.parentElement;
    const root = element('section', 'qook-bank');
    const tools = element('div', 'md-card qook-bank-card');
    const filters = element('div', 'qook-bank-filters');
    const search = element('input', 'md-input');
    search.type = 'search';
    search.placeholder = 'Buscar histórico, documento ou valor';
    search.setAttribute('aria-label', 'Pesquisar no extrato');
    const type = element('select', 'md-input');
    type.setAttribute('aria-label', 'Filtrar tipo de movimento');
    for (const [value, label] of [['', 'Todos'], ['D', 'Somente débitos'], ['C', 'Somente créditos']]) {
      const option = element('option', null, label);
      option.value = value;
      type.append(option);
    }
    const dropdown = element('div', 'qb-dropdown');
    dropdown.append(type);
    filters.append(search, dropdown);
    const selection = element('section', 'qook-bank-selection');
    selection.setAttribute('aria-label', 'Seleção agrupada');
    const selectionText = element('strong','qb-total');
    selectionText.setAttribute('aria-live', 'polite');
    const clearSelection = button('Limpar seleção');
    const combinationStatus = element('small', 'qook-bank-combination-status');
    combinationStatus.hidden = true;
    combinationStatus.setAttribute('role', 'status');
    const selectionLabel = element('span', 'qb-selection-label');
    const inspect = button('Data e itens', 'qb-review');
    inspect.setAttribute('aria-expanded','false');
    inspect.onclick = () => {
      const open = inspect.getAttribute('aria-expanded') !== 'true';
      inspect.setAttribute('aria-expanded',String(open));
      inspect.textContent = open ? 'Recolher' : 'Data e itens';
    };
    clearSelection.className = 'qb-clear';
    const summaryBar = element('header','qb-heading');
    summaryBar.append(selectionLabel, clearSelection);
    const balance = element('div','qb-balance');
    const summaryInfo = element('div','qb-info');
    balance.append(summaryInfo,inspect,selectionText);
    selection.append(summaryBar,balance,combinationStatus);
    const count = element('div', 'qook-bank-count');
    const lookupStatus = element('small', 'qook-bank-lookup-status');
    lookupStatus.setAttribute('role', 'status');
    const list = element('div', 'qook-bank-list');
    const heading = element('header', 'qb-heading', 'Extrato bancário');
    const settings = button('Parâmetros', 'qb-settings-button');
    heading.append(count, settings);
    tools.append(heading, filters, lookupStatus, list);
    root.append(tools);
    line.before(root);
    const detailHint = element('aside', 'qook-bank-detail-hint');
    const hintText = element('p', 'md-card qook-bank-hint-text', 'Selecione um lançamento para ver os detalhes.');
    detailHint.append(selection, hintText);
    root.after(detailHint);
    layout.classList.add('qook-bank-layout');
    line.classList.add('qook-bank-hidden');

    let data;
    let dataFilters;
    let records = [];
    let entries = [];
    let active;
    let preview;
    let owners = new Map();
    let rendered = [];
    let dayChecks = [];
    let detail;
    let frame;
    let timer;
    let lookupTimer;
    let lookupRunning = false;
    let titlesCache = new Map();
    let failedDates = new Set();
    let directAction;
    let groupSearch;
    const submitted = new WeakSet();
    const submittedTitles = new Set();
    let closed = false;
    let counted = false;
    let dialog;
    let storageKey;
    function accountKey() {
      const account = scope.VARS?.RS_CONTA_SELECIONADA?.FI020_NR_CONTA;
      const identity = Qook.identity();
      return account != null && identity ? 'qook.bank.v1/' + identity + '/' + account : '';
    }
    function refreshPrefs() {
      const key = accountKey();
      if (key === storageKey) return;
      dialog?.close();
      storageKey = key;
      settings.disabled = !key;
      prefs = key ? readPrefs(key) : defaults();
      groupSearch = null;
      clearDirectAction();
      draw();
    }
    settings.onclick = () => {
      if (!storageKey || storageKey !== accountKey()) return;
      dialog = editPreferences(storageKey, (key, next) => {
        if (key !== accountKey()) throw Error();
        localStorage.setItem(key, JSON.stringify(next));
        prefs = next;
        groupSearch = null;
        clearDirectAction();
        draw();
      });
    };
    const hidden = new Set([line]);

    function bankFilters() {
      const vars = scope.VARS;
      return [vars.RS_CONTA_SELECIONADA?.FI020_NR_CONTA, vars.ENT_DT_INI,
        vars.ENT_DT_FIM, vars.ENT_IT_SITUAC].join('|');
    }

    function currentData() {
      return dataFilters === bankFilters();
    }

    function dateCandidate(entry) {
      const index = titlesCache.get(entry.dateKey);
      if (!index || !isPending(entry) || !entry.value) return null;
      let best = null;
      for (const match of indexedMatches(index, entry.sign, entry.value, pixRate(entry.movement))) {
        if (!best || Math.abs(match.residual) < Math.abs(best.residual)) best = match;
      }
      return best && { difference: best.residual, description:
        (best.row.FI030_VC_LANC || 'Título') + ' · ' + adjustment(best.difference) + ' · Confira em Localizar.' };
    }

    function scheduleTitleLookup() {
      if (closed || lookupRunning) return;
      clearTimeout(lookupTimer);
      lookupTimer = setTimeout(lookUpVisibleDays, 170);
    }

    async function lookUpVisibleDays() {
      if (closed || lookupRunning || !currentData()) return;
      const account = String(scope.VARS.RS_CONTA_SELECIONADA?.FI020_NR_CONTA ?? '');
      if (!account || account === '0') return;
      const cache = titlesCache;
      const failures = failedDates;
      const loadedFilters = dataFilters;
      const active = () => !closed && cache === titlesCache && currentData() && loadedFilters === dataFilters;
      const viewport = list.getBoundingClientRect();
      const days = dayChecks.filter(({ node, key, entries: dayEntries }) => {
        if (!/^\d{8}$/.test(key) || cache.has(key) || failures.has(key)) return false;
        const rect = node.getBoundingClientRect();
        return rect.bottom > viewport.top && rect.top < viewport.bottom &&
          dayEntries.some(entry => isPending(entry) && candidateDifference(entry) === null);
      });
      const group = creditGroupData(currentGroup());
      if (group && !cache.has(group.date) && !failures.has(group.date)) {
        const index = days.findIndex(day => day.key === group.date);
        if (index >= 0) days.splice(index, 1);
        days.unshift({ key: group.date });
      }
      if (!days.length) return;
      lookupRunning = true;
      lookupStatus.textContent = 'Buscando títulos de valor próximo…';
      try {
        // Um dia por vez. A consulta nativa retorna os títulos sem alterar a conciliação.
        for (const { node, key } of days) {
          if (!active()) break;
          if (node) {
            const currentViewport = list.getBoundingClientRect();
            const rect = node.getBoundingClientRect();
            if (!node.isConnected || rect.bottom <= currentViewport.top || rect.top >= currentViewport.bottom) continue;
          }
          try {
            const rows = await loadTitlesForDay(main, key);
            if (!active()) break;
            cache.set(key, titlesByDay(rows, key, account));
          } catch {
            if (!active()) break;
            failures.add(key);
          }
          updateSelection();
        }
      } finally {
        lookupRunning = false;
        lookupStatus.textContent = failedDates.size ? 'Algumas datas não puderam ser verificadas. Consulte em Localizar.' : '';
        scheduleTitleLookup();
      }
    }

    function filtered(entry) {
      return matches(entry, normalize(search.value), type.value);
    }

    function changeChecked(entriesToChange, checked) {
      scope.$evalAsync(() => {
        if (!currentData()) return;
        const currentRecords = new Set(scope.DP_CONC);
        for (const entry of entriesToChange) {
          if (!isPending(entry) || !currentRecords.has(entry.record) || !filtered(entry)) continue;
          const target = typeof checked === 'function' ? checked(entry) : checked;
          if (Boolean(entry.movement.checked) !== target) scope.OnClickAgrupar(entry.movement, entry.record);
        }
        updateSelection();
      });
    }

    function groupActions(header, group) {
      const updates = prefs.groups.map(rule => ruleActions(header, group, rule));
      return ready => updates.forEach(update => update(ready));
    }

    function ruleActions(header, group, rule) {
      const pix = group.entries.filter(entry => isPending(entry) && matchesGroup(entry.title, rule));
      if (!pix.length) return () => {};
      const actions = element('span', 'qb-day-pix');
      header.append(actions);
      const all = button('', 'qb-pix-action');
      actions.append(all);
      const mixed = pix.some(e => e.sign === 'D') && pix.some(e => e.sign === 'C');
      const received = mixed && button('', 'qb-pix-action');
      if (received) actions.append(received);
      const eligible = () => pix.filter(entry => isPending(entry) && filtered(entry));
      all.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        const rows = eligible();
        changeChecked(rows, rows.some(e => !e.movement.checked));
      });
      if (received) received.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        const rows = eligible();
        changeChecked(rows, e => e.sign === 'C');
      });
      return ready => {
        const rows = pix.filter(isPending);
        actions.hidden = !rows.length;
        const selected = rows.every(e => e.movement.checked);
        all.disabled = !ready;
        all.textContent = (selected ? 'Desmarcar ' : 'Selecionar ') + rule.name + ' (' + rows.length + ')';
        all.title = all.textContent + ' de ' + group.date + ' nos filtros atuais';
        if (received) {
          const count = rows.filter(e => e.sign === 'C').length;
          received.hidden = !count || count === rows.length;
          received.disabled = !ready;
          received.textContent = 'Só recebidos (' + count + ')';
          received.title = 'Selecionar apenas entradas de ' + rule.name + ' em ' + group.date;
        }
      };
    }

    function draw() {
      const groups = new Map();
      const input = normalize(search.value);
      let visible = 0;
      for (const entry of entries) {
        if (!matches(entry, input, type.value)) continue;
        const key = entry.dateKey || entry.date;
        if (!groups.has(key)) groups.set(key, { date: entry.date, key, entries: [] });
        groups.get(key).entries.push(entry);
        visible++;
      }
      count.textContent = visible + ' de ' + entries.length + ' lançamentos';
      const fragment = document.createDocumentFragment();
      rendered = [];
      dayChecks = [];
      for (const group of groups.values()) {
        const day = element('section', 'qook-bank-day');
        const header = element('div', 'qb-day-header');
        const dayCheck = checkbox('Selecionar os lançamentos filtrados de ' + group.date);
        dayCheck.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          const eligible = group.entries.filter(entry => isPending(entry) && filtered(entry));
          changeChecked(eligible, eligible.some(entry => !entry.movement.checked));
        });
        header.append(dayCheck, element('strong', null, group.date));
        const updateActions = groupActions(header, group);
        dayChecks.push({ node: day, key: group.key, check: dayCheck, entries: group.entries, updateActions });
        header.append(
          element('small', null, group.entries.length === 1 ? '1 lançamento' : group.entries.length + ' lançamentos'));
        day.append(header);
        for (const entry of group.entries) {
          const row = element('div', 'qook-bank-movement');
          const check = checkbox('Agrupar ' + entry.title + ' ' + entry.formatted);
          check.addEventListener('click', () => changeChecked([entry], !entry.movement.checked));
          const title = button('', 'qook-bank-movement-button');
          const titleText = element('span', 'qook-bank-name', entry.title);
          title.title = entry.title;
          const badge = element('small', 'qook-bank-match-label', 'Mesmo valor');
          badge.hidden = true;
          title.append(titleText, badge);
          title.addEventListener('click', () => showDetails(entry.record));
          const amount = element('span', entry.sign === 'D' ? 'qook-bank-debit' : 'qook-bank-credit',
            (entry.sign === 'D' ? '− ' : entry.sign === 'C' ? '+ ' : '') + entry.formatted);
          row.append(check, title, amount);
          day.append(row);
          rendered.push({ entry, check, row, badge });
        }
        fragment.append(day);
      }
      if (!visible) fragment.append(element('p', 'qook-bank-count', 'Nenhum lançamento encontrado.'));
      list.replaceChildren(fragment);
      updateSelection();
      scheduleTitleLookup();
    }

    function currentGroup() {
      const group = scope.LancamentoAgrupado;
      return scope.DP_CONC.includes(group) && group.LCTOAGRUPADO?.length ? group : null;
    }

    function updateSelection() {
      const ready = currentData();
      const group = ready ? currentGroup() : null;
      const items = group?.LCTOAGRUPADO || [];
      const individual = items.length === 1 ? owners.get(items[0]) : null;
      // Um lançamento nativo com vários movimentos conciliaria todos juntos.
      const selected = individual?.FI022.length === 1 ? individual : group;
      const next = ready ? (items.length ? selected : preview) : null;
      if (next !== active) {
        active = next;
        scheduleNativeRow();
      }
      if (active) {
        const index = scope.DP_CONC.indexOf(active);
        const page = Math.floor(index / PAGE_SIZE) + 1;
        if (index >= 0 && Number(scope.VARS.PaginaAtual) !== page) scope.VARS.PaginaAtual = page;
      }
      const total = items.reduce((sum, item) =>
        sum + (item.FI022_VC_SINAL === 'D' ? -1 : 1) * Math.abs(cents(item.FI022_VL_MOVTO)), 0);
      selectionLabel.textContent = items.length > 1 ? 'Conciliação em grupo' : 'Conciliação';
      clearSelection.hidden = !items.length;
      const viewed = !items.length && preview && entries.find(e => e.record === preview);
      const grouped = Boolean(group && selected === group);
      inspect.hidden = !grouped;
      if (!grouped) {
        inspect.setAttribute('aria-expanded','false');
        inspect.textContent = 'Data e itens';
      }
      balance.hidden = ready && !items.length && !viewed;
      const dates = new Set(entries.filter(e=>e.movement.checked).map(e=>e.date));
      const period = dates.size > 1 ? dates.size+' dias' : [...dates][0];
      summaryInfo.textContent = !ready ? 'Atualizando extrato…' : items.length
        ? items.length + (items.length===1?' lançamento':' lançamentos') + (period?' · '+period:'')
        : viewed ? viewed.date+' · '+viewed.title : '';
      summaryInfo.title = summaryInfo.textContent;
      selectionText.textContent = items.length ? currency.format(total / 100)
        : viewed ? (viewed.sign==='D'?'− ':'')+viewed.formatted : '';
      selectionText.title = 'Valor líquido';
      selectionText.classList.toggle('qb-negative', items.length ? total<0 : viewed?.sign==='D');
      clearSelection.disabled = !items.length;
      for (const { entry, check, row, badge } of rendered) {
        markCheckbox(check, String(Boolean(entry.movement.checked)), !ready || !isPending(entry));
        row.classList.toggle('qook-bank-active', active === entry.record);
        row.classList.toggle('qb-selected', Boolean(entry.movement.checked));
        const attached = ready ? candidateDifference(entry) : null;
        const nearby = ready && attached === null ? dateCandidate(entry) : null;
        const difference = attached ?? nearby?.difference ?? null;
        row.classList.toggle('qook-bank-match', difference === 0);
        row.classList.toggle('qook-bank-near', difference !== null && difference !== 0);
        badge.hidden = difference === null || (items.length > 1 && entry.movement.checked);
        badge.textContent = difference ? 'Valor próximo · ' + currency.format(Math.abs(difference) / 100) : 'Mesmo valor';
        if (difference !== null && pixRate(entry.movement)) {
          badge.textContent = 'PIX após taxa' + (difference ? ' · ' + currency.format(Math.abs(difference) / 100) : '');
        }
        badge.title = nearby?.description || (difference ? adjustment(difference) : '');
      }
      for (const day of dayChecks) {
        const eligible = day.entries.filter(isPending);
        const selected = eligible.filter(entry => entry.movement.checked).length;
        const state = !selected ? 'false' : selected === eligible.length ? 'true' : 'mixed';
        day.updateActions(ready);
        markCheckbox(day.check, state, !ready || !eligible.length);
      }
      if (active) scheduleNativeRow();
      if (creditGroupData(group)) scheduleTitleLookup();
    }

    function groupedCandidates(record) {
      const group = creditGroupData(record);
      if (!group) return [];
      const index = titlesCache.get(group.date);
      if (!index) {
        combinationStatus.textContent = failedDates.has(group.date)
          ? 'Não foi possível consultar os títulos deste dia. Confira em Localizar.'
          : 'Buscando títulos de ' + group.rule.name + ' do mesmo dia…';
        combinationStatus.hidden = false;
        return [];
      }
      const groupOwners = new Set(group.movements.map(item => owners.get(item)));
      const used = new Set(submittedTitles);
      for (const other of records) {
        if (groupOwners.has(other)) continue;
        for (const title of other.FI021 || []) used.add(String(title.FI021_NR_SEQMFIN));
      }
      const account = String(scope.VARS.RS_CONTA_SELECIONADA?.FI020_NR_CONTA ?? '');
      const titles = groupedTitles(index, group, owners, used, account);
      const key = JSON.stringify([group.date, group.value, group.bps, titles.map(({ id, amount, row }) =>
        [id, amount, row.FI030_VC_LANC, row.FI030_NR_CONTA])]);
      if (groupSearch?.index !== index || groupSearch.key !== key) {
        groupSearch = { index, key, ...findCombinations(titles, group.value, group.bps) };
      }
      const { candidates, incomplete } = groupSearch;
      combinationStatus.textContent = incomplete
        ? 'Busca limitada pelo volume de títulos. Você pode conferir outras combinações em Localizar.'
        : candidates.length ? '' : 'Sem correspondência para ' + group.rule.name + ' neste dia. Use Localizar ou preencha o formulário abaixo.';
      combinationStatus.hidden = !combinationStatus.textContent;
      return candidates.map(candidate => ({
        ...candidate,
        id: candidate.items.map(item => item.id).slice().sort().join(','),
        rows: candidate.items.map(item => item.row),
        name: candidate.items.length === 1 ? candidate.items[0].row.FI030_VC_LANC : candidate.items.length + ' títulos',
        value: group.value, date: group.date
      }));
    }

    function directCandidates(record) {
      if (!currentData() || !record || String(record.FI023_IT_SITCON) !== '10' ||
          String(record.FI023_IT_TPNOVO) === '2' || record.FI022?.length !== 1 ||
          !scope.DP_CONC.includes(record)) return [];
      if (record === currentGroup()) return groupedCandidates(record);
      const movement = record.FI022[0];
      const value = Math.abs(cents(movement.FI022_VL_MOVTO));
      const sign = movement.FI022_VC_SINAL;
      const date = String(movement.FI022_DT_MOVTO ?? '');
      if (!value || !['C', 'D'].includes(sign) || !/^\d{8}$/.test(date) ||
          !positiveId(movement.FI022_NR_SEQMFIS)) return [];
      const linked = record.FI021 || [];
      const bps = pixRate(movement);
      const existingDifference = candidateDifference({ record, value, sign, movement });
      if (linked.length > 1 || (!bps && existingDifference === 0)) return [];
      const candidates = [];
      const usedIds = new Set();
      for (const other of records) {
        if (other === record) continue;
        for (const title of other.FI021 || []) usedIds.add(String(title.FI021_NR_SEQMFIN));
      }

      function add(row, amount, name) {
        const id = String(row.FI021_NR_SEQMFIN ?? '');
        if (!positiveId(id) || usedIds.has(id) || submittedTitles.has(id) ||
            candidates.some(item => item.id === id)) return;
        const { difference, residual, fee } = compareAmounts(amount, value, bps);
        if (!amount || !difference || Math.abs(residual) > TOLERANCIA_CENTAVOS) return;
        candidates.push({ id, rows: [row], amount, name: name || 'Título', difference, residual, fee, value, date });
      }

      if (linked.length) {
        const title = linked[0];
        if (title.FI021_VC_SINAL === sign) {
          add(title, Math.abs(cents(title.FI021_VL_MOVTO)), title.FI021_VC_HIST);
        }
        return candidates;
      }
      const index = titlesCache.get(date);
      for (const { row, amount } of indexedMatches(index, sign, value, bps)) {
        add(row, amount, row.FI030_VC_LANC);
      }
      return candidates.sort((a, b) => Math.abs(a.residual) - Math.abs(b.residual));
    }

    function clearDirectAction() {
      if (!directAction) return;
      directAction.container.classList.remove('qb-suggested', 'qb-manual');
      directAction.legacy.removeAttribute('data-qook-difference-hidden');
      directAction.panel.remove();
      directAction = null;
    }

    function renderDirectAction() {
      const legacy = detail?.querySelector(CONCILIATE);
      const record = active;
      const waiting = record && submitted.has(record);
      const grouped = record && record === currentGroup();
      combinationStatus.hidden = true;
      const candidates = !waiting && legacy && typeof scope.onConcilia === 'function' ? directCandidates(record) : [];
      const previous = directAction && directAction.record === record ? directAction.choose.value : '';
      if (!legacy || (!candidates.length && !waiting)) {
        clearDirectAction();
        return;
      }
      const signature = JSON.stringify([waiting, candidates.map(candidate => [
        candidate.id, candidate.name, candidate.amount, candidate.value, candidate.date
      ])]);
      if (directAction?.legacy === legacy && directAction.record === record &&
          directAction.signature === signature && directAction.panel.isConnected) return;
      clearDirectAction();
      const panel = element('section', 'qook-bank-direct-difference');
      const execute = button('Conciliar com diferença', 'md-btn');
      const manual = button('Opções manuais', 'md-btn md-btn-small qb-manual-toggle');
      const container = detail;
      const heading = element('header', 'qb-heading', 'Sugestão de conciliação');
      const status = element('span', 'qb-status');
      heading.append(status);
      const footer = element('div', 'qb-actions');
      footer.append(manual, execute);
      manual.setAttribute('aria-expanded', 'false');
      manual.hidden = Boolean(waiting);
      manual.addEventListener('click', () => {
        const open = container.classList.toggle('qb-manual');
        manual.textContent = open ? 'Voltar à sugestão' : 'Opções manuais';
        manual.setAttribute('aria-expanded', String(open));
        legacy.toggleAttribute('data-qook-difference-hidden', !open);
        execute.hidden = open;
        heading.firstChild.nodeValue = open ? 'Conciliação manual' : 'Sugestão de conciliação';
      });
      const summary = element('div', 'qook-bank-difference-summary');
      const breakdown = element('ul', 'qook-bank-combination-items');
      const choose = element('select', 'md-input');
      choose.setAttribute('aria-label', grouped ? 'Combinação de títulos para conciliar' : 'Título para conciliar com diferença');
      choose.hidden = candidates.length < 2;
      if (candidates.length > 1) {
        const placeholder = element('option', null, grouped ? 'Selecione a combinação' : 'Selecione o título');
        placeholder.value = '';
        choose.append(placeholder);
      }
      for (const candidate of candidates) {
        const [title] = candidate.rows;
        const label = candidate.difference ? adjustment(candidate.difference) : 'Mesmo valor';
        const values = grouped && candidate.rows.length > 1
          ? candidate.items.map(item => currency.format(item.amount / 100)).join(' + ') : '';
        const text = [candidate.name, grouped ? values : title.AD020_VC_PESSOA, !grouped && title.FI030_VC_NRDOC,
          currency.format(candidate.amount / 100), label].filter(Boolean).join(' · ');
        const option = element('option', null, text);
        option.value = candidate.id;
        choose.append(option);
      }
      choose.value = candidates.length === 1 ? candidates[0].id : previous;

      function update() {
        const picked = candidates.find(candidate => candidate.id === choose.value);
        execute.disabled = waiting || !picked;
        const exact = picked?.difference === 0;
        execute.textContent = exact ? 'Conciliar agrupamento' : 'Conciliar com diferença';
        execute.classList.toggle('md-btn-success', exact);
        execute.classList.toggle('qook-bank-difference-button', !exact);
        panel.classList.toggle('qb-exact', exact);
        panel.classList.toggle('qb-near', Boolean(picked && !exact));
        status.textContent = waiting ? 'Enviando…' : !picked ? 'Escolha uma opção' : picked.fee ? 'PIX com taxa' : exact ? 'Mesmo valor' : 'Valor próximo';
        summary.replaceChildren();
        breakdown.replaceChildren();
        breakdown.hidden = !picked;
        if (!picked) {
          summary.textContent = waiting ? 'Conciliação enviada à Cloudfy…' : 'Selecione uma sugestão para comparar os valores.';
          return;
        }
        for (const [label, amount] of [['Extrato', picked.value], ['Sistema', picked.amount], ['Diferença', Math.abs(picked.difference)]]) {
          const metric = element('div', 'qb-metric');
          metric.append(element('small', null, label), element('strong', null, currency.format(amount / 100)));
          summary.append(metric);
        }
        if (picked.fee) {
          const percent = (prefs.bps / 100).toFixed(2).replace('.', ',');
          summary.append(element('div', 'qb-adjustment', 'Taxa esperada de ' + percent + '% · ' +
            currency.format(picked.fee / 100) + ' · Líquido esperado ' +
            currency.format((picked.amount - picked.fee) / 100) + ' · Desvio ' +
            currency.format(picked.residual / 100)));
        }
        if (!exact) summary.append(element('div', 'qb-adjustment', adjustment(picked.difference)));
        const titles = grouped ? picked.items : [{ row: picked.rows[0], amount: picked.amount }];
        breakdown.append(element('li', 'qb-titles-label', titles.length === 1 ? 'Título no sistema' : titles.length + ' títulos no sistema'));
        for (const item of titles) {
          const line = element('li', 'qb-title');
          const name = element('div', null, item.row.FI030_VC_LANC || item.row.FI021_VC_HIST || picked.name);
          const info = [item.row.AD020_VC_PESSOA, item.row.FI030_VC_NRDOC && 'Doc. ' + item.row.FI030_VC_NRDOC].filter(Boolean);
          if (info.length) name.append(element('small', null, info.join(' · ')));
          line.append(name, element('strong', null, currency.format(item.amount / 100)));
          breakdown.append(line);
        }
      }

      choose.addEventListener('change', update);
      execute.addEventListener('click', () => {
        const selectedId = choose.value;
        scope.$evalAsync(() => {
          if (active !== record || submitted.has(record) || !currentData()) return;
          const picked = directCandidates(record).find(candidate => candidate.id === selectedId);
          const shown = candidates.find(candidate => candidate.id === selectedId);
          if (!picked || !shown || picked.amount !== shown.amount || picked.value !== shown.value ||
              picked.fee !== shown.fee || storageKey !== accountKey()) { renderDirectAction(); return; }
          submitted.add(record);
          for (const title of picked.rows) submittedTitles.add(String(title.FI021_NR_SEQMFIN));
          renderDirectAction();
          // Mesmo caminho usado pelo botão Conciliar em Localizar com a opção de diferença.
          const match = {
            ...record, FI023_IT_TPNOVO: 3,
            FI021: picked.rows.map(title => ({
              FI021_NR_SEQMFIN: title.FI021_NR_SEQMFIN, FI030_NR_CONTA: title.FI030_NR_CONTA
            }))
          };
          try {
            scope.onConcilia(match, picked.difference === 0 ? 0 : 1);
          } catch (error) {
            submitted.delete(record);
            for (const title of picked.rows) submittedTitles.delete(String(title.FI021_NR_SEQMFIN));
            renderDirectAction();
            directAction?.panel.append(element('small', null, error?.message || 'A Cloudfy não iniciou a conciliação.'));
          }
        });
      });
      panel.append(heading, choose, summary, breakdown, footer);
      container.classList.add('qb-suggested');
      update();
      legacy.setAttribute('data-qook-difference-hidden', '');
      legacy.before(panel);
      directAction = { container, legacy, panel, record, choose, signature };
    }

    function nativeRecord(row) {
      const action = row.querySelector(CONCILIATE + ', [ng-bind="LANCTO_FISICO.FI022_VC_HIST"]');
      return angular.element(row).scope()?.CONCILIACAO ||
        (action && angular.element(action).scope()?.CONCILIACAO);
    }

    function showNativeRow() {
      frame = undefined;
      if (closed) return;
      for (const pager of main.querySelectorAll(PAGINATION)) {
        const holder = pager.closest('[ng-show*="DP_CONC.length"]');
        if (holder && holder.parentElement === layout) {
          holder.classList.add('qook-bank-hidden');
          hidden.add(holder);
        }
      }
      const rows = [...layout.children].filter(node => node.matches(REPEAT));
      const match = active && rows.find(row => nativeRecord(row) === active);
      if (detail && detail !== match) detail.classList.remove('qook-bank-detail', 'qook-bank-group-detail');
      detail = match || null;
      detailHint.hidden = Boolean(detail);
      hintText.textContent = active ? 'Carregando detalhes do lançamento…' : 'Selecione um lançamento para ver os detalhes.';
      if (detail) {
        detail.classList.add('qook-bank-detail');
        detail.classList.toggle('qook-bank-group-detail', active === currentGroup());
      }
      const target = detail || detailHint;
      if (selection.parentElement !== target) target.prepend(selection);
      renderDirectAction();
    }

    function scheduleNativeRow() {
      if (frame === undefined) frame = requestAnimationFrame(showNativeRow);
    }

    function showDetails(record) {
      scope.$evalAsync(() => {
        if (!currentData() || !scope.DP_CONC.includes(record)) return;
        if (currentGroup()) return;
        preview = record;
        updateSelection();
        scheduleNativeRow();
      });
    }

    function syncData() {
      const fresh = scope.DP_CONC;
      if (data !== fresh) {
        if (counted) preview = null;
        data = fresh;
        dataFilters = bankFilters();
        titlesCache = new Map();
        failedDates = new Set();
        lookupStatus.textContent = '';
        counted = true;
        refreshPrefs();
        if (!fresh.includes(scope.LancamentoAgrupado)) scope.LancamentoAgrupado = null;
      }
      const regular = fresh.filter(record => String(record.FI023_NR_CONC) !== '-1');
      if (regular.length !== records.length || regular.some((record, index) => record !== records[index])) {
        const previousOwners = owners;
        records = regular;
        entries = extract(records);
        owners = new Map(entries.map(entry => [entry.movement, entry.record]));
        // A conciliação individual pode remover o lançamento sem remover sua marcação do agrupador.
        if (currentData()) {
          for (const movement of [...(currentGroup()?.LCTOAGRUPADO || [])]) {
            const previousOwner = previousOwners.get(movement);
            if (previousOwner && !owners.has(movement) && movement.checked) {
              scope.OnClickAgrupar(movement, previousOwner);
            }
          }
        }
        if (preview && !fresh.includes(preview)) preview = null;
        draw();
      }
      updateSelection();
      scheduleNativeRow();
      scheduleTitleLookup();
    }

    clearSelection.addEventListener('click', () => scope.$evalAsync(() => {
      const group = currentGroup();
      if (!currentData() || !group) return;
      for (const movement of [...group.LCTOAGRUPADO]) {
        const parent = owners.get(movement);
        if (parent && movement.checked) scope.OnClickAgrupar(movement, parent);
      }
      updateSelection();
    }));
    search.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(draw, 130);
    });
    type.addEventListener('change', draw);
    list.addEventListener('scroll', scheduleTitleLookup, { passive: true });

    draw();
    const stops = [
      scope.$watchCollection('DP_CONC', syncData),
      scope.$watch('VARS.RS_CONTA_SELECIONADA.FI020_NR_CONTA', refreshPrefs),
      scope.$watchCollection(() => currentGroup()?.LCTOAGRUPADO, updateSelection),
      scope.$watch(bankFilters, () => {
        if (currentData()) return;
        active = null;
        detail?.classList.remove('qook-bank-detail', 'qook-bank-group-detail');
        updateSelection();
        scheduleNativeRow();
      }),
      scope.$watch('VARS.PaginaAtual', scheduleNativeRow),
      scope.$watch(() => active?.FI023_IT_TPNOVO, scheduleNativeRow)
    ];
    syncData();

    function destroy() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      clearTimeout(lookupTimer);
      if (frame !== undefined) cancelAnimationFrame(frame);
      for (const stop of stops) stop();
      stopDestroy();
      clearDirectAction();
      dialog?.close();
      selection.remove();
      root.remove();
      detailHint.remove();
      layout.classList.remove('qook-bank-layout');
      for (const node of hidden) node.classList.remove('qook-bank-hidden');
      detail?.classList.remove('qook-bank-detail', 'qook-bank-group-detail');
    }
    const stopDestroy = scope.$on('$destroy', destroy);
    function rateFor(value, sign) {
      if (!active || sign !== 'C' || !currentData()) return 0;
      if (active === currentGroup()) {
        const group = creditGroupData(active);
        return group?.value === value ? group.bps : 0;
      }
      const item = active.FI022?.[0];
      return active.FI022?.length === 1 && Math.abs(cents(item.FI022_VL_MOVTO)) === value ? pixRate(item) : 0;
    }
    return { root, scope, destroy, rateFor, refreshPrefs };
  }

  syncQookTheme();
  const styles = element('style', null, `
    .qook-bank-layout { display:grid; grid-template-columns:minmax(0, 1.25fr) minmax(0, 1fr); gap:14px; }
    .qook-bank-layout > * { grid-column:1 / -1; }
    .qook-bank-layout > .qook-bank { grid-column:1; align-self:start; min-width:0; }
    .qook-bank-layout > .qook-bank-hidden,
    .qook-bank-layout > [ng-repeat^="CONCILIACAO in DP_CONC"]:not(.qook-bank-detail) { display:none !important; }
    .qook-bank-layout > .qook-bank-detail { grid-column:2; align-self:start; margin:0; min-width:0; }
    .qook-bank-layout > .qook-bank-detail-hint { grid-column:2; align-self:start; }
    .qook-bank-hint-text { margin:0 0 8px; padding:14px; color:#526571; }
    .qook-bank-layout > .qook-bank-detail-hint[hidden] { display:none; }
    .qook-bank-detail > div { box-sizing:border-box; width:100%; padding:0; margin:0 0 8px; }
    .qook-bank-detail > div:first-of-type { display:none; }
    .qook-bank-detail.qook-bank-group-detail > div:first-of-type { display:block; }
    .qook-bank-detail > div:nth-of-type(2) > * { margin-top:0 !important; }
    .qook-bank-detail .md-card-content { padding:10px 14px; }
    .qook-bank-detail .md-card-content > br { display:none; }
    .qook-bank-card { padding:12px; }
    .qook-bank-match-label[hidden] { display:none !important; }
    .qook-bank-filters { display:flex; gap:12px; align-items:center; margin-bottom:8px; }
    .qook-bank-filters input { flex:1; min-width:0; }
    .qook-bank-filters select { width:auto; }
    .qook-bank-selection { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center;
      box-sizing:border-box; width:100%; flex:0 0 100%; margin-bottom:8px;
      gap:6px; min-height:42px; padding:4px 8px; background:#edf3f6; border:1px solid #dce5ea; }
    .qook-bank-selection span { font-size:12px; font-weight:600; }
    .qook-bank-selection button:disabled { opacity:.45; cursor:default; }
    .qook-bank-count { padding:5px 2px; font-size:12px; color:#566874; }
    .qook-bank-lookup-status { display:block; color:#805307; font-size:12px; }
    .qook-bank-list { max-height:68vh; overflow:auto; scrollbar-gutter:stable; }
    .qook-bank-day { margin:0 0 6px; border:1px solid #dee5e8; }
    .qook-bank-day .qb-day-header { padding:6px 8px; background:#f0f4f6; }
    .qook-bank-day .qb-day-header small { float:right; color:#526571; }
    .qook-bank-day .qb-day-header .qook-bank-check { margin:0 8px; vertical-align:middle; }
    .qook-bank-check {
      position:relative; display:inline-block; flex:none; width:18px; height:18px;
      box-sizing:border-box; border:2px solid #757575; border-radius:2px;
      background:#fff; padding:0; cursor:pointer; vertical-align:middle;
    }
    .qook-bank-check:focus-visible { outline:2px solid #1976d2; outline-offset:2px; }
    .qook-bank-check:disabled { opacity:.4; cursor:default; }
    .qook-bank-check[aria-checked="true"],
    .qook-bank-check[aria-checked="mixed"] { background:#009688; border-color:#009688; }
    .qook-bank-check[aria-checked="true"]::after {
      content:''; position:absolute; width:5px; height:9px; top:0; left:4px;
      border:solid #fff; border-width:0 2px 2px 0; transform:rotate(45deg);
    }
    .qook-bank-check[aria-checked="mixed"]::after {
      content:''; position:absolute; width:8px; height:2px; top:6px; left:3px; background:#fff;
    }
    .qook-bank-movement { display:grid; grid-template-columns:20px minmax(0,1fr) auto; align-items:center;
      gap:5px; min-height:36px; padding:0 7px; border-top:1px solid #edf0f2; }
    .qook-bank-movement.qook-bank-active { background:#e9f3fa; }
    .qook-bank-movement.qook-bank-match { background:#edf7ee; }
    .qook-bank-movement.qook-bank-match.qook-bank-active { background:#e1f0e3; }
    .qook-bank-movement-button .qook-bank-match-label { color:#24653b; font-weight:600; }
    .qook-bank-movement.qook-bank-near { background:#fff6e5; }
    .qook-bank-movement.qook-bank-near.qook-bank-active { background:#ffedd0; }
    .qook-bank-movement.qook-bank-near .qook-bank-match-label { color:#805307; }
    .qook-bank-near-panel { margin:0 0 12px; padding:10px 14px; background:#fff6e5;
      border-left:3px solid #cd902d; color:#624013; }
    .qook-bank-near-panel[hidden] { display:none !important; }
    .qook-bank-near-panel ul { max-height:140px; overflow:auto; margin:6px 0; padding-left:20px; }
    [data-qook-difference-hidden] { display:none !important; }
    .qook-bank-direct-difference { display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px; }
    .qook-bank-direct-difference .qook-bank-difference-button {
      background:#ffe1b3; color:#673c13; font-weight:600;
    }
    .qook-bank-direct-difference .qook-bank-difference-button:disabled { opacity:.62; }
    .qook-bank-direct-difference select[hidden] { display:none !important; }
    .qook-bank-direct-difference .qook-bank-difference-summary { flex-basis:100%; font-size:12px; color:#805307; }
    .qook-bank-combination-items { flex-basis:100%; max-height:120px; overflow:auto; margin:0; font-size:12px; }
    .qook-bank-combination-status { grid-column:1/-1; color:#626f77; }
    .qook-bank-combination-status[hidden], .qook-bank-combination-items[hidden] { display:none !important; }
    .qook-bank-movement-button { display:flex; align-items:center; gap:8px; overflow:hidden; text-align:left;
      padding:5px 2px; border:0; background:transparent; cursor:pointer; font:inherit; color:inherit; }
    .qook-bank-movement-button:hover { color:#116baa; }
    .qook-bank-name { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .qook-bank-movement-button small { flex-shrink:0; color:#637783; }
    .qook-bank-debit,.qook-bank-credit { white-space:nowrap; font-size:12px; font-weight:600; }
    .qook-bank-debit { color:#a82e35; }.qook-bank-credit { color:#185e96; }
    .qook-bank-layout {gap:16px;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);font-variant-numeric:tabular-nums}
    .qook-bank-layout .qook-bank-card {padding:0;overflow:hidden}
    .qook-bank-layout .qb-heading,.qook-bank-layout .qook-bank-selection {
      background:#607d8b;color:white;font-size:14px;font-weight:500;margin:0;box-sizing:border-box;
      padding:10px 15px;min-height:46px;border:0;line-height:1.4}
    .qook-bank-layout .qb-heading {display:flex;align-items:center;justify-content:space-between;gap:8px}
    .qb-heading .qook-bank-count {color:white;padding:0;font-weight:400}
    .qook-bank-layout .qook-bank-filters {margin:0;padding:10px 14px 12px}
    .qook-bank-lookup-status:not(:empty){padding:0 14px 8px}
    .qook-bank-list {scrollbar-gutter:auto;overscroll-behavior:contain}
    .qook-bank-day {margin:0;border:none}
    .qook-bank-day .qb-day-header {display:flex;align-items:center;gap:10px;list-style:none;background:#edf2f5;
      padding:9px 14px;color:#354c58;border-block:1px solid #dfe7eb;position:sticky;top:0;z-index:2}
    .qook-bank-day .qb-day-header .qook-bank-check{margin:0}
    .qook-bank-day .qb-day-header small{margin-left:auto;font-size:12px}
    .qook-bank-movement {grid-template-columns:18px minmax(0,1fr) auto;gap:10px;padding:0 14px;min-height:39px;font-size:13px}
    .qook-bank-movement-button {padding:6px 0;justify-content:space-between}
    .qook-bank-movement .qook-bank-match-label {font-size:11px;background:#dbf1df;border-radius:3px;padding:2px 6px}
    .qook-bank-near .qook-bank-match-label {background:#ffe7bf}
    .qook-bank-list .qook-bank-movement.qb-selected {background:#e4f3f1;box-shadow:inset 3px 0 #009688}
    .qook-bank-list .qook-bank-movement.qook-bank-active:not(.qb-selected){box-shadow:inset 3px 0 #2586bf}
    .qook-bank-movement:hover {outline:1px solid #b0c8d2;outline-offset:-1px}
    .qook-bank-debit,.qook-bank-credit {min-width:100px;text-align:right;font-size:13px}
    .qook-bank-layout .qook-bank-selection {gap:0 8px;padding:0;background:white;color:#37474f;border:1px solid #dce4e8;margin-bottom:10px}
    .qook-bank-selection .qb-selection-label {font-size:14px;font-weight:500;padding:12px 14px}
    .qook-bank-selection button {margin-right:12px}
    .qook-bank-selection span:not(.qb-selection-label),.qook-bank-combination-status {grid-column:1/-1;overflow-wrap:anywhere;padding:9px 14px;border-top:1px solid #e6ecef;font-size:13px;background:#f6f9fa}
    .qook-bank-layout .qook-bank-combination-status {background:#fff6e5;color:#755119}
    .qook-bank-selection [hidden],.qook-bank-direct-difference [hidden]{display:none!important}
    .qook-bank-layout .qook-bank-detail {display:flex;flex-direction:column;gap:10px}
    .qook-bank-layout .qook-bank-detail > div,.qook-bank-layout .qook-bank-detail .qook-bank-selection {margin:0}
    .qook-bank-detail > div:nth-of-type(2){order:3;text-align:right}
    .qook-bank-detail.qb-suggested:not(.qb-manual)>div:nth-of-type(n+3):not(:has(.qook-bank-direct-difference)){display:none!important}
    .qook-bank-detail.qb-suggested.qb-manual>div:nth-of-type(2){order:1}
    .qook-bank-detail.qb-suggested.qb-manual>div:nth-of-type(n+3){order:2}
    .qook-bank-detail .qook-bank-direct-difference {display:block;background:white;text-align:left;margin:0;box-shadow:0 1px 3px #0002}
    .qook-bank-direct-difference .qb-heading{background:#455f6d}
    .qb-status{font-size:12px;border-radius:3px;padding:3px 8px;background:#eef3f5;color:#455f6d}
    .qb-exact .qb-status {background:#dcf4e3;color:#22643b}
    .qb-near .qb-status {background:#fff1da;color:#854900}
    .qook-bank-direct-difference select {max-width:100%;padding:8px}
    .qook-bank-detail .qook-bank-difference-summary {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));padding:14px;color:#455a64;gap:8px}
    .qook-bank-detail .qook-bank-difference-summary:not(:has(.qb-metric)){display:block}
    .qb-metric small,.qb-title small {display:block;color:#607d8b;font-size:12px}
    .qb-metric strong {font-size:clamp(14px,1.1vw,19px);line-height:1.6}
    .qb-exact .qb-metric:last-child strong{color:#23844c}
    .qb-near .qb-metric:last-of-type strong,.qb-near .qb-metric:nth-child(3) strong{color:#ae5700}
    .qb-adjustment {grid-column:1/-1;background:#fff3e0;padding:8px;color:#864b00}
    .qook-bank-detail .qook-bank-combination-items{padding:0 14px;list-style:none;max-height:185px;font-size:13px}
    .qb-titles-label{color:#546e7a;padding-bottom:6px;font-weight:600}
    .qb-title {display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;border-top:1px solid #edf0f2;overflow-wrap:anywhere}
    .qb-title strong{white-space:nowrap}
    .qb-actions {display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 14px;flex-wrap:wrap;border-top:1px solid #e1e7ea}
    .qook-bank-detail.qb-manual .qook-bank-direct-difference>:not(.qb-actions){display:none!important}
    .qook-bank-detail.qb-manual .qook-bank-direct-difference{display:inline-block;box-shadow:none;background:transparent}
    .qb-manual .qb-actions{padding:0 8px 0 0;border:0}
    .qook-bank-layout .qook-bank-detail {background:white;gap:0;margin:0!important;padding:0!important;box-shadow:0 1px 3px #0002}
    .qook-bank-layout .qook-bank-detail .md-card {box-shadow:none;margin:0}
    .qook-bank-layout .qook-bank-selection {display:block;border:0;padding:0;margin:0}
    .qook-bank-layout .qook-bank-selection .qb-selection-label {padding:0;font-size:14px;color:white}
    .qook-bank-selection :is(.qb-clear,.qb-review) {border:none;background:transparent;font:inherit;font-size:12px;padding:5px 0;margin:0;cursor:pointer}
    .qook-bank-selection .qb-clear {color:white}
    .qook-bank-selection .qb-review {color:#156c99}
    .qook-bank-selection button:hover {text-decoration:underline}
    .qook-bank-layout .qb-heading {min-height:46px;padding:9px 15px}
    .qb-balance {display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:14px 16px;border-bottom:1px solid #e1e7e9}
    .qb-info {flex:1 1 115px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-size:13px}
    .qb-total {font-size:19px;font-weight:500;color:#185e96;white-space:nowrap;margin-left:auto}
    .qb-total.qb-negative {color:#ab3543}
    .qook-bank-detail.qook-bank-group-detail:has(.qb-review[aria-expanded="false"]:not([hidden])) > div:first-of-type {display:none!important}
    .qook-bank-layout .qook-bank-detail > div:nth-of-type(2):not(:has(.qook-bank-direct-difference)) {padding:12px 16px;border-top:1px solid #e6ebef}
    .qook-bank-layout .qook-bank-list .qook-bank-movement:not(.qb-selected) {background:white;box-shadow:none}
    .qook-bank-layout .qook-bank-list .qook-bank-movement.qb-selected {background:#f1f8f8;box-shadow:inset 2px 0 #009688}
    .qook-bank-layout .qook-bank-list .qook-bank-movement:hover {background:#f4f7f9;outline:0}
    .qook-bank-layout .qook-bank-list .qook-bank-movement.qook-bank-active:not(.qb-selected) {background:#eff6fb;box-shadow:inset 2px 0 #2586bf}
    .qook-bank-layout .qook-bank-day .qb-day-header {padding:7px 14px;background:#f3f5f6;font-size:13px;flex-wrap:wrap;row-gap:4px}
    .qook-bank-day .qb-day-pix {display:flex;align-items:center;flex-wrap:wrap;gap:4px 12px;margin-left:auto}
    .qook-bank-day .qb-day-pix [hidden],.qook-bank-day .qb-day-pix[hidden] {display:none}
    .qook-bank-day .qb-pix-action {background:none;border:0;padding:2px;color:#12628b;font:500 12px/18px Roboto,Arial,sans-serif;cursor:pointer}
    .qook-bank-day .qb-pix-action:hover {text-decoration:underline}
    .qook-bank-day .qb-pix-action:disabled {opacity:.55;cursor:default}
    .qook-bank-layout .qook-bank-movement {min-height:36px;border-color:#edf0f2}
    .qook-bank-layout .qook-bank-movement-button {color:#37474f}
    .qook-bank-layout .qook-bank-movement .qook-bank-match-label {font-weight:500;font-size:11px;white-space:nowrap}
    .qook-bank-layout .qook-bank-debit,.qook-bank-layout .qook-bank-credit {font-weight:500;min-width:112px}
    .qook-bank-detail .qook-bank-direct-difference {box-shadow:none}
    .qook-bank-detail .qook-bank-direct-difference .qb-heading {background:#f3f6f7;color:#455a64}
    .qook-bank-layout .qb-heading,.qb-settings .qb-save {background:var(--qook-theme);color:var(--qook-contrast);font-size:15px;flex-wrap:wrap}
    .qook-bank-layout .qb-heading :is(.qook-bank-count,.qb-selection-label,.qb-clear) {color:inherit}
    .qook-bank-layout .qook-bank-selection .qb-heading .qb-selection-label {font-size:15px;color:inherit}
    .qook-bank-layout .qb-heading .qook-bank-count {margin-left:auto}
    .qook-bank-layout .qb-settings-button {border:1px solid currentColor;color:inherit;background:none;font:500 12px Roboto,Arial,sans-serif;cursor:pointer;padding:5px 9px;border-radius:3px}
    .qook-bank-layout .qb-settings-button:disabled {opacity:.6;cursor:default}
    .qook-bank-layout .qb-day-header strong,.qook-bank-layout .qook-bank-movement,.qook-bank-layout :is(.qook-bank-debit,.qook-bank-credit,.qb-info) {font-size:14px}
    .qook-bank-layout .qb-total {font-size:20px}
    .qook-bank-layout .qb-title {font-size:14px}
    .qook-bank-layout .qb-metric strong {font-size:clamp(15px,1.1vw + 1px,20px)}
    .qook-bank-layout .qook-bank-list .qook-bank-movement:is(.qb-selected,.qook-bank-active:not(.qb-selected)) {background:var(--qook-tint);box-shadow:inset 2px 0 var(--qook-theme)}
    .qook-bank-layout .qook-bank-day .qb-day-header {background:var(--qook-soft);color:var(--qook-ink)}
    .qook-bank-layout :is(.qb-pix-action,.qb-review,.qook-bank-credit,.qb-total:not(.qb-negative)) {color:var(--qook-accent)}
    .qook-bank-layout .qook-bank-check[aria-checked]:not([aria-checked="false"]) {background:var(--qook-accent);border-color:var(--qook-accent)}
    .qook-bank-layout .qb-dropdown {position:relative;color:var(--qook-text)}
    .qook-bank-layout .qb-dropdown select {appearance:none;border:0;border-bottom:1px solid #ccc;border-radius:0;background:none;padding:8px 26px 8px 6px;color:inherit;font:inherit;cursor:pointer}
    .qook-bank-layout .qb-dropdown:after {content:'';position:absolute;right:8px;top:46%;border:5px solid transparent;border-top-color:currentColor;pointer-events:none}
    .qook-bank-layout .qb-dropdown select:focus {border-color:var(--qook-theme)}
    .qb-settings {width:min(560px,92vw);max-height:85vh;overflow:auto;padding:0;border:0;background:white;color:var(--qook-text);box-shadow:0 8px 28px #0003}
    .qb-settings::backdrop {background:#0006}
    .qb-settings form {padding:18px}
    .qb-settings h3 {margin:-18px -18px 16px;padding:14px 18px;background:var(--qook-theme);color:var(--qook-contrast);font-size:16px}
    .qb-settings label {display:block;min-width:0;margin:14px 0 4px;font-size:13px}
    .qb-settings .qb-rule {display:grid;grid-template-columns:1fr 2fr auto;align-items:end;gap:10px;margin-bottom:10px}
    .qb-settings [role=alert] {color:#a82e35}
    .qb-settings footer {display:flex;justify-content:flex-end;gap:10px}
    @media(max-width:520px){.qb-settings .qb-rule {grid-template-columns:1fr}.qook-bank-filters{flex-wrap:wrap}}
    @media(max-width:520px){.qook-bank-movement-button{flex-wrap:wrap}.qb-balance{gap:6px}}
    @media (max-width:1000px) {
      .qook-bank-layout { grid-template-columns:minmax(0,1fr); }
      .qook-bank-layout > .qook-bank-detail, .qook-bank-layout > .qook-bank-detail-hint { grid-column:1; }
      .qook-bank-list { max-height:52vh; }
    }`);
  document.head.append(styles);

  function sync() {
    syncLocateHints();
    const found = locate();
    if (mounted?.root.isConnected && mounted.scope === found?.scope) return mounted.refreshPrefs();
    mounted?.destroy();
    mounted = found ? mount(found) : null;
  }

  sync();
  Qook.poll(screen=>screen==='H02SF0201K',sync, 500);
});
});
})();

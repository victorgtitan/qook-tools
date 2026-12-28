import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const script = fs.readFileSync('modules/financeiro/dfc-compras.js', 'utf8');
const helpers = script.slice(script.indexOf('  const summaryQuery'), script.indexOf('  const angular'));
const {
  baseMonth, suppliersFrom, titlesFrom, purchaseIndex, candidatesFor, readPurchase,
  matchPayments, divide, reconcile, groupCatalog, groupPath, purchaseStart
} = vm.runInNewContext(helpers + `
  ({baseMonth, suppliersFrom, titlesFrom, purchaseIndex, candidatesFor, readPurchase,
    matchPayments, divide, reconcile, groupCatalog, groupPath, purchaseStart});`);

const period = {ENT_IT_PERIOD: 30, ENT_IT_REGIME: 30, ENT_DT_INI: 20261201, ENT_DT_FIM: 20261231};
assert.equal(baseMonth(period), '20261200');
assert.equal(baseMonth({...period, ENT_IT_REGIME: 1}), null);
assert.equal(baseMonth({...period, ENT_IT_PERIOD: 10}), null);
assert.equal(purchaseStart(20260101), 20251201);

const fornecedores = {fi011_vc_cat: '    Fornecedores', fi011_nr_cat: '19', fi030_vc_m01: '20261200', fi030_vl_m01: '-24368.78'};
const native = suppliersFrom([fornecedores], '20261200');
assert.equal(native.total, -2436878);
assert.equal(native.slot, '01');
assert.equal(suppliersFrom([fornecedores, fornecedores], '20261200'), null);

const detail = [{fi030_vc_nrdoc: '727267', fi030_nr_filial: '1', fi030_nr_pessoa: '274', fi030_dt_movto: 20261221, fi030_vl_total: '-24368.78'},
  {fi030_vc_lanc: 'Total:', fi030_dt_movto: null, fi030_vl_total: '-24368.78'}];
const [title] = titlesFrom(detail, native.total);
assert.throws(() => titlesFrom(detail, -2436877), /divergem/);

const entry = {cp030_vc_nrdoc: '727267', cp030_nr_compra: '7346', cp030_nr_seq: '1', cp030_nr_fornec: '274'};
const candidates = purchaseIndex([entry, {...entry, cp030_nr_compra: '7347', cp030_nr_fornec: '99'},
  {...entry, cp030_nr_compra: '7348', cp030_nr_filial: '2'}], [title], '1');
assert.equal(candidatesFor(title, candidates).map(row => row.id).join(), '7346');

const groupData = [
  {cc024_nr_codgrp: '1', cc024_vc_descgrp: 'Produtos de Revenda'},
  {cc024_nr_codgrp: '3', cc024_vc_descgrp: 'Matéria-Prima'},
  {cc024_nr_codgrp: '39', cc024_vc_descgrp: '  Insumos Gerais ', cc024_nr_codsup: '3'}
];
const groups = groupCatalog(groupData);
assert.equal(groupPath('39', groups), 'Matéria-Prima › Insumos Gerais');

const purchaseData = [
  {tp_reg: '0', cp030_nr_fornec: '274', cp030_nr_bsfil: null, cp030_vl_total: '24368.78'},
  {tp_reg: '1', cp032_nr_item: '1', cp032_nr_codgrp: '1', cp032_vl_total: '3751.00'},
  {tp_reg: '1', cp032_nr_item: '2', cp032_nr_codgrp: '3', cp032_vl_total: '14308.00'},
  {tp_reg: '1', cp032_nr_item: '3', cp032_nr_codgrp: '39', cp032_vl_total: '6309.78'},
  {tp_reg: '2', cp033_nr_parcela: '1', cp033_nr_lancfin: '637', cp033_nr_seqfin: '1',
    cp033_nr_cat: '19', cp033_vc_nrdoc: '727267', cp033_vl_total: '24368.78'},
];
const purchase = readPurchase(purchaseData, '7346/1', '1');
const matches = matchPayments(title, [purchase], '19');
assert.equal(matches.length, 1);
assert.equal(matchPayments({...title, branch: '2'}, [purchase], '19').length, 0);
assert.equal(matchPayments({...title, amount: -200}, [purchase], '19').length, 0);
assert.equal(matchPayments(title, [purchase], '20').length, 0);

const other = {...title, amount: -200, document: 'manual'};
const result = reconcile([title, other], [matches, []], groups);
assert.equal(result.totals.get('1'), -375100);
assert.equal(result.totals.get('3') + result.totals.get('39'), -2061778);
assert.equal(result.other, -200);
assert.equal(result.classified, 1);
assert.equal(reconcile([title, title], [matches, matches], groups).other, title.amount * 2);
assert.equal(reconcile([title], [matchPayments(title, [purchase, {...purchase, id: 'outro'}], '19')], groups).other, title.amount);

const partial = {...purchase, total: 11000, payments: [{...purchase.payments[0], total: 5500}, {total: 5500}],
  items: [{item: '1', group: '1', amount: 6000}, {item: '2', group: '3', amount: 3000}, {item: '3', group: '999', amount: 1000}]};
const partialTitle = {...title, amount: -5500};
const split = reconcile([partialTitle], [matchPayments(partialTitle, [partial], '19')], groups);
assert.equal(split.totals.get('1'), -3000);
assert.equal(split.totals.get('3'), -1500);
assert.equal(split.other, -1000);
assert.equal(divide(2, [['1', 1], ['2', 1], ['3', 1]]).map(([, value]) => value).join(), '1,1,0');

function node(text = '') {
  return {
    text, children: [], dataset: {}, attributes: {}, parentElement: null,
    get textContent() {return this.text + this.children.map(child => child.textContent).join(' ');},
    get firstElementChild() {return this.children[0];},
    append(child) {child.parentElement = this; this.children.push(child);},
    prepend(child) {child.parentElement = this; this.children.unshift(child);},
    remove() {
      const parent = this.parentElement;
      if (parent) parent.children.splice(parent.children.indexOf(this), 1);
      this.parentElement = null;
    },
    replaceChildren() {for (const child of [...this.children]) child.remove();},
    setAttribute(key, value) {this.attributes[key] = value;}
  };
}

const categoryCell = node(), detailCard = node(), queue = [], calls = [], cleanups = [];
categoryCell.append(node('     Fornecedores'));
const paths = {
  summary: 'site/H02SF0201M/PFI0201029_EXEC', detail: 'site/H02SF0201M/PFI0201044_EXEC',
  index: 'site/H02SF0130A/QueryGetCompras', entry: 'site/H02SF0130A/QueryGetCompra',
  groups: 'site/H02SF0130B/QuerySearchGrupoProd'
};
const replies = new Map([[paths.summary, [fornecedores]], [paths.detail, detail], [paths.index, [entry]],
  [paths.entry, purchaseData], [paths.groups, groupData]]);
const post = async (endpoint, payload) => {
  assert.equal(endpoint, 'QueryApi');
  assert.ok(replies.has(payload.Query));
  calls.push([payload.Query, payload.QueryParameter]);
  return {Status: 0, ResultSet: JSON.stringify({ResultSet: replies.get(payload.Query)})};
};
const api = {Post: post};
const nativeLink = {
  getAttribute: () => 'onDetalhaLanc(75 , 01)', getClientRects: () => [{}],
  click() {
    api.Post('QueryApi', {Query: paths.detail, QueryParameter: {
      ENT_NR_CATF: '19', ENT_DT_BASE: '20261200', ENT_IT_REG: 30, ENT_IT_PERIOD: 30,
      ENT_DT_INI: 20261201, ENT_DT_FIM: 20261231, ENT_VC_FILIAIS: '3@.@2@.@1'
    }});
  }
};
const root = {querySelectorAll: () => [{cells: [categoryCell], querySelectorAll: () => [nativeLink]}]};
vm.runInNewContext(script, {
  Qook: {screen(select, mount) {
    assert.equal(select('H02SF0201M'), true);
    mount({signal: {aborted: false}, identity: () => 'account/1', css() {}, onExit: fn => cleanups.push(fn)});
  }},
  window: {angular: {element: () => ({injector: () => ({get: name => name === 'FacNodeHttp' ? api : {
    getUser: () => ({CompanyBranch: {BranchNumber: 1}})
  }})})}},
  document: {body: root, querySelector: selector => selector.includes('ng-controller') ? detailCard : root, createElement: () => node()},
  qxNode(parent, tag, value, className) {const el = node(value ?? ''); el.className = className; parent.append(el); return el;},
  MutationObserver: class {observe() {} disconnect() {}},
  requestAnimationFrame: fn => queue.push(fn), cancelAnimationFrame() {}, setTimeout: () => 1, clearTimeout() {}
});

async function render() {
  await new Promise(resolve => setImmediate(resolve));
  for (const draw of queue.splice(0)) draw();
}

await api.Post('QueryApi', {Query: paths.summary, QueryParameter: {...period, ENT_IT_REGIME: 1}});
await render();
assert.equal(categoryCell.children.length, 1);
await api.Post('QueryApi', {Query: paths.summary, QueryParameter: period});
await render();
const button = categoryCell.children.find(child => child.className === 'qook-dfc-trigger');
assert.ok(button);
button.onclick({stopPropagation() {}});
await render();
assert.match(categoryCell.textContent, /Produtos de Revenda/);
assert.match(categoryCell.textContent, /Matéria-Prima › Insumos Gerais/);
assert.match(detailCard.textContent, /Outras compras/);
assert.match(detailCard.textContent, /1 de 1 títulos/);
assert.equal(calls.find(([path]) => path === paths.entry)[1].ENT_NR_COMPRA, '7346');
assert.equal(calls.find(([path]) => path === paths.index)[1].DtIni, 20261101);
assert.equal(calls.find(([path]) => path === paths.detail)[1].ENT_VC_FILIAIS, '3@.@2@.@1');
for (const clean of cleanups) clean();
assert.equal(api.Post, post);
assert.equal(categoryCell.children.length, 1);

console.log('DFC: competência mensal, compra 727267, filial, valores ambíguos, parcelas e saldo residual OK');

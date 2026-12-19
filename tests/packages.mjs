import {packages} from '../.github/interface.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const read=path=>readFileSync(path,'utf8');
const catalog=JSON.parse(read('catalog.json'));
assert.equal(Object.keys(catalog).length,9);
const attrs=new Map(), events=[], listeners={}, timers=new Set(), errors=[];
const node={removeEventListener(){},append(){},remove(){},classList:{remove(){},add(){},contains:()=>false},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],getAttribute:k=>attrs.get(k),hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v)};
const page=vm.createContext({
  console:{...console,error:(...args)=>errors.push(args.join(' '))},AbortController,
  document:{...node,body:node,head:node,documentElement:node,createElement:()=>({...node}),getElementById:()=>null,dispatchEvent:e=>events.push(JSON.parse(e.detail))},
  location:{hash:'#/unrelated',pathname:'/site/'},localStorage:{getItem:()=>null},
  CustomEvent:class{constructor(type,data){Object.assign(this,data)}},
  setInterval(fn){timers.add(fn);return fn},clearInterval:fn=>timers.delete(fn),
  setTimeout(){},clearTimeout(){},cancelAnimationFrame(){},requestAnimationFrame(){},matchMedia:()=>node,
  MutationObserver:class{observe(){}disconnect(){}},HTMLElement:class{showPopover(){}},
  addEventListener(type,fn){(listeners[type]??=[]).push(fn)}
});
page.window=page.top=page.self=page;
for(const [group,title,version,modules,channel='beta'] of packages){
  const id='qook-'+group;
  assert.equal(catalog[id].channels[channel],version);
  const code=read(channel+'/'+id+'.user.js');
  assert.doesNotMatch(code,/bosque/i);
  page.GM_info={script:{version}};
  vm.runInContext(code,page,{filename:id});
  if(channel==='beta')assert.ok(events.some(e=>e.active&&e.id===id&&e.channel===channel&&e.version===version));
}
assert.equal(attrs.get('data-qook-cloudfy-pesquisa-cupons'),'qook-auditoria');
assert.equal(attrs.get('data-qook-qook-auditoria'),'beta');
const before=timers.size;
for(const hash of ['#/','#/unrelated']){
  page.location.hash=hash;
  for(const fn of listeners.hashchange)fn();
  if(hash==='#/')assert.ok(timers.size>before);
}
assert.deepEqual(errors,[]);
assert.equal(timers.size,before);
console.log('Catálogo, instalação conjunta, conflito de canais e saída do dashboard OK');
for(const css of ['dashboard/financeiro','dashboard/clean','interface/menu']){
  const source=read('modules/'+css+'.css');
  assert.doesNotMatch(source,/function\s+\w+\(|=>|sheet\.textContent/);
  assert.equal(source.split('{').length,source.split('}').length,css);
}
assert.match(read('modules/dashboard/paineis.js'),/function qxOrder\(/);

// A busca deve preservar os nós nativos, inclusive sob grupos aninhados.
const menu=read('modules/interface/menu.js');
assert.doesNotMatch(menu,/alphabetize|ul\.append\(li\)/);
const filter=vm.runInNewContext(menu.slice(menu.indexOf('const title='),menu.indexOf('function prepareSearch'))+'\nfilterMenu');
function item(text,children){
  const a={textContent:text};
  return {
    classList:{contains:()=>false,toggle(key,state){this.filtered=state}},
    querySelector:selector=>selector===':scope > a'?a:children&&{children}
  };
}
const sub=[item('Vendas'),item('Compras')];
const panel={children:[item('Turnos'),item('Relatórios',sub),item('Caixa')]};
const labels=term=>Array.from(filter(panel,term),a=>a.textContent);
assert.deepEqual(labels('compra RELATORIOS'),['Compras']);
assert.equal(panel.children[1].classList.filtered,false);
assert.equal(sub[0].classList.filtered,true);
assert.deepEqual(labels('relatorios'),['Vendas','Compras']);
assert.deepEqual(labels('ausente'),[]);
assert.deepEqual(labels(''),['Turnos','Vendas','Compras','Caixa']);
assert.ok([...panel.children,...sub].every(li=>!li.classList.filtered));
console.log('Pesquisa, subgrupos e ordem nativa OK');

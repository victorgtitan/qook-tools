import {packages} from '../.github/interface.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const read=path=>readFileSync(path,'utf8');
const catalog=JSON.parse(read('catalog.json'));
assert.equal(Object.keys(catalog).length,10);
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
  assert.equal(channel==="experimental"?catalog[id].experimental:catalog[id].channels[channel],version);
  const code=read(channel+'/'+id+'.user.js');
  if(channel==='experimental'){
    assert.doesNotMatch(code,/\b(?:XMLHttpRequest|GM_xmlhttpRequest)\b/);
    assert.equal([...code.matchAll(/\bfetch\(/g)].length,1);
    assert.match(code,/url\.origin!=='https:\/\/api\.cloudfy\.net\.br'/);
  }
  assert.doesNotMatch(code,/bosque/i);
  page.GM_info={script:{version}};
  vm.runInContext(code,page,{filename:id});
  if(channel==='beta')assert.ok(events.some(e=>e.active&&e.id===id&&e.channel===channel&&e.version===version));
}
assert.equal(catalog['qook-usuarios'].channels.beta,'0.1.0');
page.unsafeWindow=page;
vm.runInContext(read('beta/qook-usuarios.user.js'),page,{filename:'qook-usuarios'});
assert.ok(events.some(e=>e.active&&e.id==='qook-usuarios'&&e.channel==='beta'&&e.version==='0.1.0'));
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
const search=vm.runInNewContext(menu.slice(menu.indexOf('const fold='),menu.indexOf('function tree'))+'\nmatchesMenu');
const screens=[{search:'relatorios vendas'},{search:'relatorios compras'}];
assert.equal(search(screens,'compra RELATÓRIOS')[0],screens[1]);
assert.equal(search(screens,'relatorios').length,2);
assert.equal(search(screens,'ausente').length,0);
assert.doesNotMatch(menu,/qn-wide|pointerover|setInterval/);
console.log('Pesquisa, subgrupos e ordem nativa OK');

// Dados sintéticos. A identificação da filial independe da ordem do retorno.
const salesCode=read('modules/dashboard/projecao.js');
const financeCode=read('modules/dashboard/comparativos.js');
const calls=[],jobs=new Map(),stores=new Map(),qxMonths=new Map();
let reply;
const mockApi={async Post(endpoint,payload){
  calls.push(payload.QueryParameter);
  return reply;
}};
const checks=vm.runInNewContext([
  salesCode.slice(salesCode.indexOf('function paymentGroups'),salesCode.indexOf('const months=')),
  salesCode.slice(salesCode.indexOf('const storeKey='),salesCode.indexOf('function projectStore')),
  financeCode.slice(financeCode.indexOf('const weekNames'),financeCode.indexOf('function monthGroups')),
  read('modules/dashboard/consultas.js'),
  '({loadStore,readCharts,monthEstimate,chartRows,storeKey})'
].join('\n'),{
 jobs,stores,qxMonths,signal:{aborted:false},onHome:()=>true,identity:()=>1,
 document:{querySelector:()=>true},window:{angular:{element:()=>({injector:()=>({get:()=>mockApi})})}}
});
const testDay='10/04/2026';
const sample=[
 {tp_reg:12,dt_ultatu:'OUTRA',it_camera:'5',nr_qtvend:'0'},
 {tp_reg:12,dt_ultatu:'LOJA',it_camera:'2',nr_qtvend:'1'},
 {tp_reg:8,vl_vndmes:'120.50',vl_vndhj:'20.50',it_climes:9},
 {tp_reg:7,dt_movto:'10',vl_totvend:'20.50',nr_qtvend:2},
 {tp_reg:7,dt_movto:'08',vl_totvend:'100',nr_qtvend:7},
 {tp_reg:9,dt_movto:'9',vl_vndhj:20.50,vl_vndmes:32},
 {tp_reg:11,vl_vndmes:'34.56'},
 {tp_reg:4,vc_usr:'TAXA DE SERVICO - KG',vl_totvend:5,nr_qtvend:1},
 {tp_reg:4,vc_usr:'TORTA - KG',vl_totvend:30,nr_qtvend:1}
].map(r=>({...r,cd_erro:'0'}));
reply={Status:0,ResultSet:JSON.stringify({ResultSet:sample})};
const lookup=checks.storeKey('A','LOJA',testDay);
await checks.loadStore('A','LOJA',[testDay]);
const month=qxMonths.get(lookup);
assert.equal(month.amount,120.5);
assert.equal(month.cost,34.56);
assert.equal(month.daily[7],100);
assert.equal(month.daily[8],null);
assert.equal(month.dailyClients[9],2);
assert.equal(month.rank.prodM.length,1);
assert.equal(stores.get(lookup).data[0].v,20.5);
await checks.loadStore('A','LOJA',[testDay],true);
assert.equal(calls.length,1);
assert.throws(()=>checks.readCharts(sample,testDay,'OUTRA'));
assert.equal(checks.readCharts([...sample,sample[3]],testDay,'LOJA').month.daily,null);
assert.equal(checks.monthEstimate('LOJA',new Map(),new Date(2026,3,10),false,50,month).estimate,null);
let resolve;
reply=new Promise(done=>resolve=done);
const late=checks.loadStore('A','OUTRA',[testDay]);
assert.equal(calls.at(-1).CONSO,'5');
assert.equal(calls.at(-1).DT_MOVTO,20260410);
for(const job of jobs.values())job.stop();
resolve({Status:0,ResultSet:{ResultSet:sample}});
await late;
assert.equal(qxMonths.size,1);
assert.equal(stores.size,1);
console.log('Dashboard, datas ausentes, cache e troca de filial OK');

// Cor padrão e nove temas da engrenagem. Os pacotes compartilham um observador.
const themeSource=read('core/theme.js');
let backgroundColor='rgb(96, 125, 139)',scheduleTheme,paintTheme;
const properties=new Map(),header={};
const palette=vm.runInNewContext(themeSource+'\nsyncQookTheme();syncQookTheme();qookPalette',{
  window:{addEventListener(){}},
  document:{documentElement:{style:{setProperty:(k,v)=>properties.set(k,v)}},getElementById:()=>header,addEventListener(){}},
  MutationObserver:class{constructor(fn){scheduleTheme=fn}observe(){}disconnect(){}},
  requestAnimationFrame(fn){paintTheme=fn;return 1},
  getComputedStyle:()=>({backgroundColor})
});
const lum=c=>c.reduce((v,x,i)=>v+[.2126,.7152,.0722][i]*(x<=10?x/3294.6:((x/255+.055)/1.055)**2.4),0);
for(const hex of ['1976d2','3f51b5','673ab7','5d4037','00acc1','607d8b','424242','8e24aa','d32f2f','fbc02d']){
  const rgb=hex.match(/../g).map(x=>parseInt(x,16));
  backgroundColor='rgb('+rgb.join(',')+')';
  scheduleTheme();paintTheme();
  assert.equal(properties.get('--qook-theme'),backgroundColor);
  const colors=palette(rgb);
  assert.ok((Math.max(lum(colors.contrast),lum(rgb))+.05)/(Math.min(lum(colors.contrast),lum(rgb))+.05)>=4.5,hex);
  for(const [a,b] of [['light','selected'],['bright','panel'],['tint','selected'],['tint','accent'],['soft','text']])
    assert.ok((lum(colors[a])+.05)/(lum(colors[b])+.05)>=4.5,hex+' '+a+' / '+b);
}
for(const pkg of ['interface','dashboard','financeiro']){
  const js=read('beta/qook-'+pkg+'.user.js');
  assert.doesNotMatch(js,/#header_main\s*\{background(?:-color)?:/);
  for(const [,key] of js.matchAll(/var\((--qook-[a-z-]+)\)/g))assert.ok(properties.has(key),key);
}
console.log('Sincronização e contraste em dez paletas OK');

const bankSource=read('modules/financeiro/conciliador-bancario.js');
assert.doesNotMatch(bankSource,/node\.open|collapsed|element\('details'/);
const bankPrefs={bps:300,groups:[{name:'PIX',terms:['PIX','Recebimento QR']},{name:'Cartões',terms:['Cartão']}]};
vm.runInNewContext(bankSource.slice(0,bankSource.indexOf('  function loadTitlesForDay'))+`
  prefs=readPrefs('account');
  assert.equal(prefs.bps,300);
  assert.equal(readPrefs('other').bps,0);
  assert.throws(()=>validatePrefs({...prefs,bps:10000}));
  const movement=(history,sign='C')=>({FI022_DT_MOVTO:20261219,FI022_VC_HIST:history,
    FI022_VC_SINAL:sign,FI022_NR_SEQMFIS:1,FI022_VL_MOVTO:48.50});
  assert.equal(pixRate(movement('PIX enviado','D')),0);
  assert.equal(pixRate(movement('PIXEL')),0);
  assert.equal(pixRate(movement('Recebimento QR')),300);
  const grouped=name=>creditGroupData({LCTOAGRUPADO:[movement(name),{...movement(name),FI022_NR_SEQMFIS:2}]});
  assert.equal(grouped('cartao VISA').bps,0);
  const group=grouped('Vendas - Disponível PIX');
  assert.equal(group.value,9700);
  const title=(id,amount,name='PIX')=>({FI030_VL_LANC:amount,FI030_IT_TPMOVTO:20,FI030_DT_VENC:20261219,
    FI021_NR_SEQMFIN:id,FI030_VC_LANC:name,FI030_NR_CONTA:7});
  const rows=[title(1,100),title(2,60),title(3,40),title(4,100,'TED'),
    {...title(5,100),FI030_NR_CONTA:8},{...title(6,100),FI021_IT_SITCON:20}];
  const index=titlesByDay(rows,group.date,'7');
  for(const value of [9698,9699,9700,9701,9702]){
    const matches=[...indexedMatches(index,'C',value,group.bps)];
    const combinations=findCombinations(groupedTitles(index,group,new Map(),new Set(),'7'),value,group.bps).candidates;
    const within=Math.abs(value-9700)<=1;
    assert.equal(matches.length,within?1:0);
    assert.equal(combinations.length,within?2:0);
    for(const match of [...matches,...combinations]){
      assert.equal(match.fee,300);
      assert.equal(match.difference,10000-value);
      assert.equal(match.residual,9700-value);
    }
  }
  assert.equal(compareAmounts(1050,1018,300).fee,32);
  assert.equal([...indexedMatches(index,'C',9700,0)].length,0);
  assert.equal([...indexedMatches(index,'C',5999,0)].length,1);
  assert.equal(nearbyTitles(rows.slice(0,1),9700,'C',300).length,1);
`,{assert,localStorage:{getItem:key=>key==='account'?JSON.stringify(bankPrefs):null}});
console.log('Financeiro, parâmetros, agrupadores e tolerância após taxa OK');

// Projeções do Experimental mantêm o ritmo restrito ao próprio turno.
const forecastSource=read('modules/dashboard/experimental-forecast.js')
  .replace('return {create,annual,decode,dateKey,shift,name,exportHistory};','return {baseline,forecastDay,forecastMonth,liveSeries,hourForecast,futureDates,projectionClock,averagesByDay};');
const forecast=new Function(forecastSource+'\nreturn experimentalForecast;')();
const forecastBase=Array(24).fill(0),forecastActual=Array(24).fill(0);
forecastBase[6]=1000;forecastBase[7]=1000;forecastBase[14]=2000;
forecastActual[6]=1500;
assert.equal(forecast.forecastDay(forecastActual,forecastBase,7,1500),4750);
forecastActual[7]=900;
assert.equal(forecast.forecastDay(forecastActual,forecastBase,7,2400),4750);
const forecastDays=Object.fromEntries(['2026-12-03','2026-12-10','2026-12-17'].map(date=>[date,forecastBase]));
const forecastCoverage=new Set(Object.keys(forecastDays));
assert.equal(forecast.baseline(forecastDays,forecastCoverage,'2026-12-24','2026-12-24')[14],2000);
assert.equal(forecast.baseline(forecastDays,forecastCoverage,'2026-12-23','2026-12-24'),null);
assert.equal(forecast.forecastMonth(forecastDays,forecastCoverage,'2026-12-31',{month:50000,sales:2500},4750),52250);
assert.throws(()=>forecast.liveSeries([
  {tp_reg:12,nr_qtvend:1,it_camera:'1'},
  {tp_reg:8,vl_vndhj:15,vl_vndmes:100},
  {tp_reg:9,dt_movto:11,vl_vndhj:15}
],'2'),/Filial diferente/);

// Às 16h05 só cinco minutos da base das 16h entram no ritmo da janta.
const partialBase=Array(24).fill(0),partialActual=Array(24).fill(0);
partialBase[11]=1200;partialBase[12]=1200;partialActual[11]=400;
assert.equal(forecast.forecastDay(partialActual,partialBase,11,400,5/60),2988);
assert.equal(forecast.forecastDay(partialActual,partialBase,11,400,0),2400);

const hourlyBars=forecast.hourForecast(partialActual,partialBase,11,5/60);
assert.equal(hourlyBars.reduce((a,b)=>a+b,0)+400,2988);
assert.equal(hourlyBars[10],0);
assert.equal(hourlyBars[11],1238);
const dated=forecast.liveSeries([
  {tp_reg:12,nr_qtvend:1,it_camera:'1'},
  {tp_reg:8,vl_vndhj:15,vl_vndmes:100},
  {tp_reg:9,dt_movto:11,vl_vndhj:15,vl_vndmes:25},
  {tp_reg:7,dt_movto:1,vl_totvend:85},
  {tp_reg:7,dt_movto:2,vl_totvend:15}
],'1','2026-12-02');
assert.deepEqual(dated.daily,[8500,1500]);
assert.equal(dated.annual[6],2500);

const beforeStart=forecast.projectionClock(0,22,0);
assert.equal(beforeStart.cut,0);
assert.equal(beforeStart.fraction,0);
assert.equal(beforeStart.elapsed,0);
assert.equal(forecast.forecastDay(Array(24).fill(0),partialBase,beforeStart.cut,0,beforeStart.fraction),2400);
assert.equal(forecast.projectionClock(4,59,59).beforeStart,true);
assert.equal(forecast.projectionClock(5,0,0).beforeStart,false);
assert.equal(forecast.projectionClock(16,5,0).fraction,5/60);

const annualAverage=forecast.averagesByDay(new Map([
  ['2026-01-01',10000],['2026-02-01',20000],['2026-02-02',40000]
]));
assert.equal(annualAverage[0],150);
assert.equal(annualAverage[1],400);
assert.equal(annualAverage[2],null);

const experimentalSource=read('modules/dashboard/experimental.js');
const renderExperimentalGraph=new Function('money','escape',
  experimentalSource.slice(experimentalSource.indexOf('  function chartCeiling'),
    experimentalSource.indexOf('  function chartValues'))+
  experimentalSource.slice(experimentalSource.indexOf('  function graph('),
    experimentalSource.indexOf('  const paymentLabels'))+'\nreturn graph;'
)(value=>value==null?'—':String(value),String);
for(const mode of ['day','hour']){
  const points=Array.from({length:mode==='day'?31:24},(_,i)=>({
    label:String(i+1).padStart(2,'0'),actual:100,forecast:20,annual:80
  }));
  const html=renderExperimentalGraph(points,mode,'até 16:05','dez.');
  assert.equal([...html.matchAll(/ data-chart-point>\s*<i class="dx-realized/g)].length,points.length);
  assert.doesNotMatch(html,/points\.length|--shift|100%':'-50%/);
}

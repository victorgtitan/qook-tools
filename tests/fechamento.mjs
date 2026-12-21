import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('modules/financeiro/fechamento.js','utf8');
const {build,defaults,category,cents,transfer,inShift,decompose,signedInput,receiptNSU,mergeMovement,needsCheck,brandRows,quantity,couponDay,countForm,shiftWarnings,cardEvidence,diagnoses,movementDifference,liveTotal,advanceKey,indexShifts}=vm.runInNewContext(source.split('Qook.screen(')[0]+
  '\n({build,defaults,category,cents,transfer,inShift,decompose,signedInput,receiptNSU,mergeMovement,needsCheck,brandRows,quantity,couponDay,countForm,shiftWarnings,cardEvidence,diagnoses,movementDifference,liveTotal,advanceKey,indexShifts})',{syncQookTheme(){},Blob,TextEncoder});
assert.equal(cents('1.234,56'),123456);
assert.throws(()=>cents('7,234'));
const m={CC077_NR_CAIXA:1,CC077_DT_MOVTO:'20261219',CC077_DT_ABERT:'19:23',CC077_DT_FECHAM:'20/12 00:28'};
const c={CC072_NR_CAIXA:1,CC072_DT_MOVTO:'20261219',CC072_IT_HRFECHM:'002500',CC072_VL_TOTAL:'75.00'};
assert(inShift(m,c));
assert(!inShift(m,{...c,CC072_IT_HRFECHM:'010000'}));
assert(!inShift(m,{...c,CC072_NR_CAIXA:2}));
const part={CC074_NR_PAGTO:1,CC074_VC_FPAGAME:'DINHEIRO',CC074_VL_PAGAME:'100'};
assert.equal(decompose(c,[part])[0].back,2500);
assert.equal(decompose(c,[{...part,CC074_VL_PAGAME:'70'},{...part,CC074_NR_PAGTO:2,CC074_VC_FPAGAME:'PIX',CC074_VL_PAGAME:'10'}])[0].net,6500);
assert.throws(()=>decompose(c,[part,part]));
assert.equal(category({CC078_IT_TPPAG:'20',CC063_VC_PRDCAR:'PIX ADQUIRENTE'},defaults),'pix');
assert.equal(category({CC078_IT_TPPAG:'21',CC063_VC_PRDCAR:'99 Food'},defaults),'online');
const forms=[0,10,21].map((id,i)=>({CC077_IT_TPPAG:id,CC077_VL_CALC:i*100,CC077_VL_INF:i*100,CC077_VL_CONCI:i*100}));
const card={CC078_IT_TPPAG:21,CC078_VL_VNDTEF:150,CC078_VL_VNDPOS:50};
const s={RS_FECHAMENTO:{CC077_IT_SITUAC:3},RS_FORMASPAGTO:forms,RS_PAGAMENTOS:[card],ParseValor:x=>cents(x)/100,CalculaTotalCartoes(){},
  ConfirmarPagamentosRedes(){const n=150+this.ParseValor(card.CC078_VL_VNDPOS);this.RS_GUID=[{NR_NUM03:n}];forms[2].CC077_VL_CONCI=n;}};
const b=build(s,defaults);
assert.equal(b.gaps.length,0);
b.cards[0].value=14900;
assert.throws(()=>transfer(s,b,'teste'));
b.cards[0].value=19500;
transfer(s,b,'teste');
assert.equal(card.CC078_VL_VNDPOS,'45,00');
assert.equal(card.CC078_VL_VNDTEF,150);
assert.equal(s.RS_FECHAMENTO.CC077_VC_OBS,'teste');
s.ConfirmarPagamentosRedes=()=>{s.RS_GUID=[];};
b.cards[0].value=19000;
assert.throws(()=>transfer(s,b,'outra'));
assert.equal(card.CC078_VL_VNDPOS,'45,00');
assert.equal(s.RS_GUID[0].NR_NUM03,195);
console.log('Fechamento, virada de dia, troco, PIX, delivery, revisão e reversão OK');
// Campos fixos podem vir com CONCI zero mesmo quando já há valor no caixa.
const fixed=[69,50].map((id,i)=>({CC077_IT_TPPAG:id,CC077_VL_CALC:[2162.65,116][i],CC077_VL_INF:[2162.65,116][i],CC077_VL_CONCI:'0.00'}));
const manual={CC077_IT_TPPAG:30,CC077_VL_CALC:'357.59',CC077_VL_INF:'375.59',CC077_VL_CONCI:'0.00'};
const batch=build({...s,RS_FECHAMENTO:{},RS_FORMASPAGTO:[...forms,...fixed,manual]},defaults);
assert.equal(batch.find(69).value,216265);
assert.equal(batch.find(50).value,11600);
assert.equal(batch.find(30).value+batch.find(69).value,253824);
assert.equal(fixed[0].CC077_VL_CONCI,'0.00');
assert.equal(batch.find(69).value-batch.find(69).calc,0);
assert.equal(batch.find(30).value-batch.find(30).calc,1800);
console.log('PIX integrado, manual e venda a prazo OK');
const native=source.slice(source.indexOf('  function nativeGrid('),source.indexOf('  function report('));
let destroyed=0,removed=0,template='';
const scope={$new:()=>({$evalAsync(){},$destroy(){destroyed++}})};
const grid=vm.runInNewContext(native+';nativeGrid',{
  auditGridLayout:()=>()=>{},s:scope,document:{createElement:()=>({})},
  angular:{element:()=>({remove(){removed++;}})},
  injector:{get(key){assert.equal(key,'$compile');return el=>child=>{template=el.innerHTML;assert.equal(child.QfcLoad().length,1);};}}
});
const record={CUPOM:'001',CLIENTE:'<não compilar>'};
const instance=grid({append(){}},'Cupons',[record],[['CUPOM','Cupom'],['CLIENTE','Cliente','',true]],()=>{});
assert.match(template,/<com-data-grid /);
assert.match(template,/skn-btn-click="QfcOpen\(Data\)"/);
assert.ok(!template.includes(record.CLIENTE));
assert.equal(instance.state.Visible.CLIENTE,false);
instance.dispose();
assert.equal(destroyed,1);assert.equal(removed,1);
console.log('Contrato da grade e descarte do escopo OK');
assert.equal(signedInput({id:0},15000),-15000);
assert.equal(signedInput({id:73},200),-200);
assert.equal(signedInput({id:70},200),200);
const cup={...c,CC072_NR_CUPOM:1083,CC003_VC_CAIXA:'CX 1'};
const pay={CC074_VC_FPAGAME:'CARTÃO DE DÉBITO',CC074_VC_PRDCAR:'Mastercard',CC074_VL_PAGAME:'75.00'};
const txn={...pay,CC074_NR_CUPOM:1083,CC074_DT_MOVTO:c.CC072_DT_MOVTO,CC074_VC_CAIXA:'CX 1',CC074_VC_PRDCARI:'MASTERCARD',CC074_VL_TOTAL:75,CC074_VC_NSU:'0012'};
assert.equal(receiptNSU(cup,pay,[pay],[txn]),'0012');
assert.equal(receiptNSU(cup,pay,[pay,pay],[txn]),'');
assert.equal(receiptNSU(cup,pay,[pay],[txn,txn]),'');
assert.equal(receiptNSU(cup,pay,[pay],[{...txn,CC074_VC_CAIXA:'CX 2'}]),'');
console.log('Sinais da composição e vínculo único do NSU OK');
const sample=()=>build({RS_FECHAMENTO:{},RS_FORMASPAGTO:forms,RS_PAGAMENTOS:[{...card,CC078_VL_VNDPOS:50}]},defaults);
const consolidated=sample(),first=sample(),second=sample();
assert(!needsCheck(first,'cash',defaults));
assert(!needsCheck(first,'credit',defaults));
assert(needsCheck(batch,'pix',defaults));
first.cards[0].manual=true;
assert(needsCheck(first,'credit',defaults));
first.find(10).value+=175;
assert(needsCheck(first,'cash',defaults));
first.cards[0].value-=100;
mergeMovement(consolidated,first);
mergeMovement(consolidated,first);
assert.equal(consolidated.find(10).value,10175);
assert.equal(consolidated.cards[0].value,19900);
second.find(10).value-=50;
mergeMovement(consolidated,second);
assert.equal(consolidated.find(10).value,10125);
first.find(10).value-=175;
mergeMovement(consolidated,first);
assert.equal(consolidated.find(10).value,9950);
first.cards[0].value+=50;
first.find(10).value+=100;
consolidated.cards.push({...consolidated.cards[0]});
assert.throws(()=>mergeMovement(consolidated,first));
assert.equal(consolidated.find(10).value,9950);
console.log('Pendências, alternância, reversão e vínculo ambíguo OK');
const amex=(origin,n,day='20261219',manual=false,network=8)=>({
  id:21,base:100,group:'credit',manual,src:{CC078_NR_ADQUI:network,CC078_NR_PRDCAR:26,
    CC078_DT_VENC:day,CC078_IT_FPAGAME:origin,CC078_IT_QTPAGAME:n}
});
const lines=[amex(8,'3'),amex(11,'4'),amex(11,'1','20261220'),amex(3,'2','20261219',true),amex(11,'2','20261219',false,9)];
const grouped=brandRows(lines);
assert.equal(grouped.length,4);
assert.equal(quantity(grouped[0]),7);
assert.equal(quantity(lines),12);
assert.equal(quantity([amex(8,null)]),null);
assert.equal(brandRows([amex(8,3,''),amex(11,4,'')]).length,2);
assert.equal(quantity([{calc:100,count:2},{calc:250,count:3}]),5);
assert.equal(quantity([{calc:100},{calc:250,count:3}]),null);
console.log('Bandeiras, datas, adquirentes, manual e quantidades OK');
const dated=(name,d)=>{const a=amex(11,2,d);a.src.CC063_VC_PRDCAR=name;a.src.CC078_NR_PRDCAR=name;return a;};
assert.deepEqual(Array.from(brandRows([dated('Visa','20261220'),dated('Maestro','20261219'),dated('Elo','20261219')]),r=>r[0].src.CC063_VC_PRDCAR),['Elo','Maestro','Visa']);
assert.equal(couponDay(m,c),'20261220');
assert.equal(couponDay(m,{...c,CC072_IT_HRFECHM:'202200'}),'20261219');
assert.equal(countForm('PIX ADQUIRENTE',defaults),69);
assert.equal(countForm('PIX CHAVE - MANUAL',defaults),30);
assert.equal(countForm('Venda a prazo',defaults),50);
console.log('Ordem das bandeiras, dia do cupom e classificação PIX/prazo OK');
const morning={...m,CC077_DT_ABERT:'01:43',CC077_DT_FECHAM:'19/12 19:00'};
const night={...m,CC077_DT_ABERT:'19:12',CC077_DT_FECHAM:'20/12 02:18'};
const coupon=(n,t)=>({...c,CC072_NR_CUPOM:n,CC072_IT_HRFECHM:t,CC072_IT_SITUAC:9});
const early=coupon(1,'015458'),late=coupon(5,'015458');
const series=[late,coupon(2,'123505'),coupon(4,'51'),early,coupon(3,'234931')];
const mapped=indexShifts([morning,night],series);
assert.equal(mapped.matches.get(early)[0],morning);
assert.equal(mapped.matches.get(late)[0],night);
assert.equal(mapped.resolved.size,2);
assert.equal(indexShifts([morning,night],[late]).matches.get(late).length,2);
assert.equal(indexShifts([morning,night],[...series,coupon(6,'001501')]).resolved.size,0);
assert.equal(indexShifts([morning,night],[...series,{...late}]).resolved.size,0);
assert.equal(indexShifts([morning,night,{...night}],series).matches.get(late).length,3);
console.log('Madrugadas sobrepostas, ordem, duplicidade e ambiguidade OK');

{
  const a={...morning,CC003_VC_CAIXA:'A',CC077_NR_MOVTO:1};
  const b={...night,CC003_VC_CAIXA:'A',CC077_NR_MOVTO:2};
  const cs=['113100','191500','200000'].map((t,i)=>({...coupon(i+1,t),CC003_VC_CAIXA:'A'}));
  const index=indexShifts([a,b],cs);
  assert.match(shiftWarnings(a,cs,index,defaults)[0],/9h48/);
  assert.equal(shiftWarnings(a,cs,index,{from:'08:00',to:'18:00',duration:8,idle:''}).length,3);
  assert.equal(shiftWarnings(b,cs,index,{from:'08:00',to:'03:00',duration:9,idle:120}).length,0);
  const links=cs.map(c=>({CC074_NR_CUPOM:c.CC072_NR_CUPOM,CC074_DT_MOVTO:c.CC072_DT_MOVTO,
    CC074_VC_CAIXA:'A',CC074_NR_ADQUI:8,CC074_NR_PRDCAR:26,CC074_VL_PAGAME:75,CC074_VL_TOTAL:75,CC074_VC_NSU:'n'+c.CC072_NR_CUPOM}));
  const models=[a,b].map((m,i)=>({moves:[m],cards:[{...amex(1,2-i),base:7500*(2-i)}]}));
  const evidence=cardEvidence(models,links,cs,index);
  assert(evidence.get(cs[1]).has(a));
  assert.equal(index.matches.get(cs[1])[0],b);
  assert.equal(cardEvidence(models,links.slice(1),cs,index).size,0);
  assert.equal(cardEvidence(models,[...links,links[0]],cs,index).size,0);
  const native={...cs[1],CC072_NR_MOVTO:1};
  const mapped=indexShifts([a,b],[native]);
  assert(mapped.conflicts.has(native));
  assert.equal(mapped.matches.get(native)[0],a);
  const diagnosis=diagnoses({forms:[{info:100,calc:150,src:{}}],gaps:[{gap:-25,src:{}}]});
  assert.deepEqual(Array.from(diagnosis,r=>[r[0],r[4]]),[['system',25]]);
  const keys=[1,2,2].map(n=>advanceKey(cs[0],{CC074_NR_PAGTO:n}));
  assert.equal(new Set(keys).size,2);
}
console.log('Horários, conflito por bandeira, divergências e parcelas distintas OK');
{
  const make=()=>build({RS_FECHAMENTO:{},RS_FORMASPAGTO:[0,10,20].map((id,i)=>({CC077_IT_TPPAG:id,CC077_VL_CALC:[0,20,30][i],CC077_VL_INF:[0,19,30][i]})),RS_PAGAMENTOS:[{CC078_IT_TPPAG:20,CC078_VL_VNDTEF:20,CC078_VL_VNDPOS:12}]},defaults);
  const batch=make(),draft=make();
  assert.equal(movementDifference(batch),100);
  draft.find(10).value+=150;
  draft.cards[0].value-=50;
  assert.equal(liveTotal(batch,draft),200);
  mergeMovement(batch,draft);
  assert.equal(liveTotal(batch,draft),200);
  assert.equal(movementDifference(batch),200);
  assert.equal(movementDifference(draft),200);
  assert(!source.includes('if(b.gaps.length)throw'));
}
{
  const {calendarDays,daysByBranch,canBatch,calendarDate,dayDifference,needsNote}=vm.runInNewContext(source.split('Qook.screen(')[0]+'\n({calendarDays,daysByBranch,canBatch,calendarDate,dayDifference,needsNote})',{syncQookTheme(){}});
  const days=calendarDays('2027-01-10');
  assert.equal(days.length,30);
  assert.equal(days[0],'20261212');
  const a={CC077_DT_MOVTO:days[0],CC077_NR_FILIAL:2,CC077_IT_SITUAC:'2'};
  const groups=daysByBranch([a,{...a,CC077_NR_FILIAL:1}],2,days);
  assert.equal(groups.get(days[0]).length,1);
  assert(!canBatch([a],true));
  assert(canBatch([a,a],true));
  assert.equal(calendarDate('20261125'),'25/11 (qua)');
  assert.equal(calendarDate('20261126'),'26/11 (qui)');
  assert.equal(dayDifference([{...a,CC077_VL_DIFTOT:'51.85'},{...a,CC077_VL_DIFTOT:'-12.20'}]),3965);
  assert.equal(dayDifference([{CC077_IT_SITUAC:1}]),null);
  assert.equal(dayDifference([{CC077_IT_SITUAC:1},{...a,CC077_VL_DIF:'-0.22'}]),-22);
  for(const status of [1,3])assert(!canBatch([a,{...a,CC077_IT_SITUAC:status}],true));
  assert(!canBatch([a],false));
  assert(!canBatch([a,{...a,CC077_DT_CONCI:'19/12 13:22'}],true));
  for(const sign of [-1,1]){
    assert(!needsNote(sign*500));assert(needsNote(sign*501));
  }
  assert(!source.includes('nativePixTest'));
}
console.log('Calendário, filial ativa, lote, seleção individual e limite da justificativa OK');
{
  const {addedBrand,pixDays}=vm.runInNewContext(source.split('Qook.screen(')[0]+'\n({addedBrand,pixDays})',{syncQookTheme(){}});
  const days=pixDays({calc:5010,entries:[{day:'20261202',net:3000},{day:'20261201',net:2000}]});
  assert.deepEqual(Array.from(days,d=>[d.day,d.amount]),[['20261201',2000],['20261202',3000],['',10]]);
  const option={CC004_IT_TPPAG:21,CC004_IT_FPAGAME:5,CC066_NR_ADQUI:2,CC066_IT_SEQ:1,CC066_NR_PRDCAR:9,CC063_VC_PRDCAR:'VISA'};
  const state={RS_FECHAMENTO:{},RS_PAGAMENTOS:[],RS_FORMASPAGTO:[0,10,21].map(id=>({CC077_IT_TPPAG:id,CC077_VL_INF:0,CC077_VL_CALC:0})),ParseValor:v=>cents(v)/100,CalculaTotalCartoes(){},ConfirmarPagamentosRedes(){this.RS_GUID=[]}};
  const model=build(state,defaults);
  const p=addedBrand(option,'20261201',2,1234,model,defaults);
  model.cards.push(p);
  assert.equal(movementDifference(model),1234);
  assert.throws(()=>addedBrand(option,'20261201',2,1234,model,defaults));
  assert.throws(()=>transfer(state,model,'teste'));
  assert.equal(state.RS_PAGAMENTOS.length,0);
  state.ConfirmarPagamentosRedes=function(){this.RS_GUID=[{NR_NUM03:12.34}];this.RS_FORMASPAGTO[2].CC077_VL_CONCI='12,34'};
  const undo=transfer(state,model,'teste');
  assert.equal(state.RS_PAGAMENTOS[0].CC078_VL_VNDPOS,'12,34');
  assert.equal(state.RS_PAGAMENTOS[0].CC078_VL_VNDTEF,'0,00');
  undo();assert.equal(state.RS_PAGAMENTOS.length,0);
  transfer(state,model,"nova tentativa");assert.equal(state.RS_PAGAMENTOS.length,1);
}
console.log('PIX por data, inclusão de bandeira e reversão OK');
{
  const gap=coupon(2173,'180330');
  const prior={...morning,CC077_DT_FECHAM:'19/12 18:00'};
  const next={...night,CC077_DT_ABERT:'18:20'};
  const other={...next,CC077_DT_ABERT:'18:04',CC077_NR_CAIXA:2};
  const index=indexShifts([night,other,next,prior],[gap]);
  assert.equal(index.matches.get(gap)[0],next);
  assert(index.forwarded.has(gap));
  assert.equal(couponDay(next,gap),'20261219');
  assert.equal(indexShifts([prior,other],[gap]).matches.get(gap).length,0);
  const cancelled={...gap,CC072_IT_SITUAC:1};
  assert.equal(indexShifts([next],[cancelled]).matches.get(cancelled).length,0);
  const choose=vm.runInNewContext(source.split('Qook.screen(')[0]+'\nbrandChoices',{syncQookTheme(){}});
  const options=[[1,2,'Visa'],[1,2,'Elo'],[1,4,'Mastercard'],[2,2,'Maestro']].map(([form,network,brand])=>({CC004_IT_FPAGAME:form,CC066_NR_ADQUI:network,CC066_IT_SEQ:1,CC063_VC_PRDCAR:brand}));
  assert.equal(choose(options).forms.size,2);
  assert.equal(choose(options,'1').networks.size,2);
  assert.deepEqual([...choose(options,'1','2/1').products.values()],['Visa','Elo']);
  assert.deepEqual([...choose(options,'2','2/1').products.values()],['Maestro']);
  assert.equal(choose(options,'2','4/1').products.size,0);
}
console.log('Próxima abertura e filtros encadeados de bandeira OK');
{
  const {inputCents,indexTransactions,calendarStats}=vm.runInNewContext(source.split('Qook.screen(')[0]+'\n({inputCents,indexTransactions,calendarStats})',{syncQookTheme(){}});
  for(const [text,expected] of [['1.000',100000],['1.230',123000],['1000',100000],['1.000,00',100000],['R$ 1.234.567,89',123456789],['10.50',1050],['0,03',3]])assert.equal(inputCents(text),expected);
  assert.equal(cents('1.000'),100);
  for(const invalid of ['-1','1.00.00','7,234','1,','1.2345',''])assert.throws(()=>inputCents(invalid));
  for(const mode of ['replace','add']){
    const lot=sample(),part=sample();
    lot.find(10).value+=1000;part.find(10).value+=1000;
    assert.throws(()=>mergeMovement(lot,part,()=>null));
    assert.equal(lot.find(10).value,11000);
    mergeMovement(lot,part,(row,replace,add)=>{
      assert.equal(replace,11000);assert.equal(add,12000);return mode;
    });
    mergeMovement(lot,part);
    assert.equal(lot.find(10).value,mode==='add'?12000:11000);
  }
  const item={CC074_DT_MOVTO:20261219,CC074_NR_CUPOM:20,CC074_VC_CAIXA:'CX 01'};
  const lookup=indexTransactions([item,item,{...item,CC074_VC_CAIXA:'CX 02'}]);
  const ticket={CC072_NR_CUPOM:'20',CC003_VC_CAIXA:'cx 01'};
  assert.equal(lookup('20261219',ticket).length,2);
  assert.equal(lookup('20261220',ticket).length,0);
  const closed={CC077_IT_SITUAC:3,CC077_VL_VENDAS:100};
  const result=calendarStats(new Map([[1,[closed]],[2,[closed,{...closed,CC077_IT_SITUAC:2}]],[3,[]]]));
  assert.equal(result.sales,30000);assert.equal(result.done,1);assert.equal(result.pending,1);
}
console.log('Valores pt-BR, sobreposição de ajustes, índice de cupons e resumo do calendário OK');
{
  const layout=source.slice(source.indexOf('  function auditGridLayout('),source.indexOf('  function nativeGrid('));
  const saved=new Map(),frames=[],controls=[];
  let stopped=0,disposed=0;
  class Watch {observe(){} disconnect(){stopped++;}}
  const scroll={isConnected:true,classList:{add(){}},getClientRects:()=>[{}],getBoundingClientRect:()=>({top:490}),style:{setProperty(k,v){this[k]=v;}}};
  const grid={isConnected:true,closest:()=>null,querySelector:q=>q==='.comToolBar'?bar:q.includes('table')?{parentElement:scroll}:null};
  const bar={parentElement:grid,prepend(el){el.isConnected=true;controls.push(el);}};
  const scope={sknFields:{CBXPageSize:'10'},ReloadPagination(){},$new:()=>({
    $destroy(){disposed++;},$evalAsync:f=>f(),$watch(k,cb){scope.change=cb;}
  })};
  const mount=vm.runInNewContext(layout+';auditGridLayout',{
    window:{addEventListener(){},removeEventListener(){}},innerHeight:1200,
    requestAnimationFrame:f=>frames.push(f),cancelAnimationFrame(){},MutationObserver:Watch,ResizeObserver:Watch,
    angular:{element:()=>({isolateScope:()=>scope})},document:{createElement:()=>({})},
    getComputedStyle:()=>({overflowY:'auto'}),localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},
    injector:{get:()=>()=>s=>assert(s.qfcPageOptions.some(x=>x.Size==='100'))}
  });
  for(const [name,expected] of [['Cupons','50'],['Cupons','100'],['Itens','50'],['Pagamentos','50']]){
    const stop=mount(grid,name,{});
    frames.shift()();
    assert.equal(scope.sknFields.CBXPageSize,expected);
    assert.match(controls.at(-1).innerHTML,/Linhas por página/);
    assert.equal(scroll.style['--qfc-space'],'574px');
    scope.change('100');stop();
  }
  assert.equal(disposed,4);assert.equal(stopped,8);
}
console.log('Auditoria 1200 px, paginação nativa por grade e descarte OK');

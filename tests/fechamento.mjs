import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('modules/financeiro/fechamento.js','utf8');
const {build,defaults,category,cents,transfer,inShift,decompose,signedInput,receiptNSU,mergeMovement,needsCheck,brandRows,quantity,couponDay,countForm,shiftWarnings,cardEvidence,matchCardParts,diagnoses,movementDifference,liveTotal,advanceKey,indexShifts,paymentDifferences,differenceDestinations}=vm.runInNewContext(source.split('Qook.screen(')[0]+
  '\n({build,defaults,category,cents,transfer,inShift,decompose,signedInput,receiptNSU,mergeMovement,needsCheck,brandRows,quantity,couponDay,countForm,shiftWarnings,cardEvidence,matchCardParts,diagnoses,movementDifference,liveTotal,advanceKey,indexShifts,paymentDifferences,differenceDestinations})',{syncQookTheme(){},Blob,TextEncoder});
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
{
  const receipt={CC072_VL_TOTAL:'16.77'};
  const first={...part,CC074_VL_PAGAME:'5.20'},last={...part,CC074_NR_PAGTO:2,CC074_VL_PAGAME:'12.00'};
  const split=decompose(receipt,[last,first]);
  assert.deepEqual(Array.from(split,p=>[p.paid,p.back,p.net]),[[1200,43,1157],[520,0,520]]);
  const mixed=decompose(receipt,[first,last,{...part,CC074_NR_PAGTO:3,CC074_VC_FPAGAME:'PIX',CC074_VL_PAGAME:'13'}]);
  assert.deepEqual(Array.from(mixed,p=>p.net),[377,0,1300]);
  assert.throws(()=>decompose(receipt,[first]));
  assert.throws(()=>decompose(receipt,[first,{...last,CC074_VC_FPAGAME:'PIX',CC074_VL_PAGAME:'17'}]));
}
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

{
  const mixed={...cup,CC072_NR_CUPOM:103175,CC072_VL_TOTAL:124.74};
  const payments=[
    {...pay,CC074_VC_FPAGAME:'DEBITO - SMARTPOS',CC074_VC_PRDCAR:'VISA_ELECTRON',CC074_VL_PAGAME:50},
    {...pay,CC074_VC_FPAGAME:'CREDITO - SMARTPOS',CC074_VC_PRDCAR:'VISA',CC074_VL_PAGAME:74.74}
  ];
  const debit={...txn,CC074_NR_CUPOM:103175,CC074_VC_FPAGAME:'DEBITO',CC074_VC_PRDCARI:'Visa Electron',CC074_VL_PAGAME:50,CC074_VL_TOTAL:50};
  const credit={...debit,CC074_VC_FPAGAME:'CREDITO',CC074_VC_PRDCARI:'Visa',CC074_VL_PAGAME:74.74,CC074_VL_TOTAL:74.74,CC074_VC_NSU:'0034'};
  const otherSale={...debit,CC074_NR_CUPOM:103176,CC074_VC_NSU:'0056'};
  const nativeDebit={...debit,CC074_VC_PRDCARI:'VC ELECTRON',CC074_VL_TOTAL:124.74,CC074_VC_ADQUI:'PAGSEGURO BOULEVARD'};
  const smartDebit={...payments[0],CC074_VC_ADQUI:'PAGSEGURO'};
  assert.equal(receiptNSU(mixed,smartDebit,[smartDebit,payments[1]],[nativeDebit,credit]),'0012');
  assert.equal(receiptNSU(mixed,smartDebit,[smartDebit,payments[1]],[{...nativeDebit,CC074_VL_TOTAL:50},credit]),'');
  assert.equal(receiptNSU(mixed,smartDebit,[smartDebit,payments[1]],[nativeDebit,{...nativeDebit,CC074_VC_NSU:'0099'}]),'');
  const maestro={...nativeDebit,CC074_VC_PRDCARI:'MAESTRO'};
  const mastercard={...smartDebit,CC074_VC_PRDCAR:'MASTERCARD'};
  assert.equal(receiptNSU(mixed,mastercard,[mastercard,payments[1]],[maestro,credit]),'0012');
  const secondMaestro={...maestro,CC074_VC_NSU:'0088'};
  const equalDebits=[{form:'DEBITO - SMARTPOS',brand:'MAESTRO',net:5000},{form:'DEBITO - SMARTPOS',brand:'MAESTRO',net:5000}];
  const group=matchCardParts(equalDebits,[maestro,secondMaestro],12474,true);
  assert.equal(JSON.stringify(group.map(x=>x.groupNSUs)),'[["0012","0088"],["0012","0088"]]');
  assert.ok(group.every(x=>!x.link&&!x.ambiguous));
  assert.ok(matchCardParts(equalDebits,[maestro,maestro],12474,true).every(x=>x.ambiguous&&!x.groupNSUs.length));
  const nativeCredit={...credit,CC074_VC_FPAGAME:null,CC074_VC_PRDCARI:'MASTERCARD',CC074_VL_PAGAME:50,qookPaymentType:'CREDITO'};
  const nativeMaestro={...maestro,CC074_VC_FPAGAME:null,qookPaymentType:'DEBITO'};
  const mixedEqual=[{form:'CREDITO - SMARTPOS',brand:'MASTERCARD',net:5000},...equalDebits];
  const equalResult=matchCardParts(mixedEqual,[nativeCredit,nativeMaestro,{...nativeMaestro,CC074_VC_NSU:'0088'}],12474,true);
  assert.equal(equalResult[0].link.CC074_VC_NSU,'0034');
  assert.ok(equalResult.slice(1).every(x=>x.groupNSUs.length===2&&!x.ambiguous));
  const twoBrands=matchCardParts(mixedEqual.slice(0,2),[nativeCredit,nativeMaestro],12474,true);
  assert.deepEqual(Array.from(twoBrands,x=>x.link.CC074_VC_NSU),['0034','0012']);
  assert.equal(receiptNSU(mixed,payments[0],payments,[debit,credit,otherSale]),'0012');
  assert.equal(receiptNSU(mixed,payments[1],payments,[debit,credit,otherSale]),'0034');
  assert.equal(receiptNSU(mixed,payments[0],payments,[credit,otherSale]),'');
  assert.equal(receiptNSU(mixed,payments[0],payments,[{...debit,CC074_VC_CAIXA:'CX 2'},credit]),'');
  assert.equal(receiptNSU(mixed,payments[0],payments,[{...debit,CC074_DT_MOVTO:'20261220'},credit]),'');
  assert.equal(receiptNSU(mixed,payments[0],payments,[debit,{...debit,CC074_VC_NSU:'0078'},credit]),'');
  assert.equal(receiptNSU(mixed,payments[0],[...payments,{...payments[0]}],[debit,credit]),'');
  assert.equal(receiptNSU(mixed,payments[0],payments,[debit,{...credit,CC074_VC_NSU:'0012'}]),'');
}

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
{
  const pdv=sample(),delivery=sample(),batch=sample();
  pdv.find(10).value+=209;
  batch.find(10).value+=209;
  const routes=rows=>Array.from(rows,({index,group,value})=>[index,group,value]);
  assert.deepEqual(routes(differenceDestinations(batch,[pdv,delivery])),[[0,'cash',209]]);
  delivery.cards[0].value-=500;
  batch.cards[0].value-=500;
  assert.deepEqual(routes(differenceDestinations(batch,[pdv,delivery])),[[0,'cash',209],[1,'credit',-500]]);
  batch.cards[0].value+=100;
  assert.deepEqual(routes(differenceDestinations(batch,[pdv,delivery])),[[0,'cash',209],[1,'credit',-500],[-1,'credit',100]]);
  assert.deepEqual(routes(differenceDestinations(batch,[pdv,null])),[[0,'cash',209]]);
  assert.equal(movementDifference(batch),-191);
  const split=sample();
  split.cards[0].base=15000;
  split.cards[0].value=14900;
  split.cards.push({...split.cards[0],group:'online',base:4500,value:4500});
  assert.equal(paymentDifferences(split).get('credit'),-100);
  assert.equal(paymentDifferences(split).get('system'),-500);
  assert.equal(movementDifference(split),-600);
}
console.log('Diferenças por PDV, forma e lote sem atribuição indevida');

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
const morningMove={...morning,CC077_NR_MOVTO:1},nightMove={...night,CC077_NR_MOVTO:2};
const nativeLate={...late,CC072_NR_MOVTO:2};
const morningOnly=coupon(2,'123505'),nightOnly=coupon(3,'234931'),gap=coupon(4,'190530');
const missingNative={...morningOnly,CC072_NR_MOVTO:99};
const mapped=indexShifts([morningMove,nightMove],[early,late,morningOnly,nightOnly,gap,nativeLate,missingNative]);
for(const row of [early,late,gap,missingNative])assert.equal(mapped.matches.get(row).length,0);
assert.equal(mapped.excluded.get(early),'Horário em mais de um movimento');
assert.equal(mapped.excluded.get(gap),'Horário fora dos movimentos consultados');
assert.equal(mapped.matches.get(morningOnly)[0],morningMove);
assert.equal(mapped.matches.get(nightOnly)[0],nightMove);
assert(mapped.byTime.has(morningOnly));
assert.equal(mapped.matches.get(nativeLate)[0],nightMove);
assert(!mapped.byTime.has(nativeLate));
assert.equal(indexShifts([nightMove,{...nightMove}],[nativeLate]).matches.get(nativeLate).length,2);
assert.equal(indexShifts([morningMove,{...nightMove,CC077_DT_FECHAM:null}],[morningOnly]).matches.get(morningOnly).length,0);
console.log('Vínculo por janela única, sobreposição, lacuna e precedência do nativo OK');

{
  const day='20261219',filial='1';
  const first={...morningMove,CC077_NR_FILIAL:filial},second={...nightMove,CC077_NR_FILIAL:filial};
  const make=(number,move,time)=>({...coupon(number,time),CC072_NR_MOVTO:move,CC074_VC_FPAGAME:'PIX'});
  const rows=[make(10,1,'100000'),make(11,undefined,'110000'),make(12,undefined,'190500'),make(13,2,'200000')];
  const total={moves:[first,second],cards:[],forms:[]};
  const b={...total,moves:[first]};
  const collect=source.slice(source.indexOf('  async function collectAudit('),source.indexOf('  async function audit('));
  const execute=vm.runInNewContext(source.split('Qook.screen(')[0]+collect+';collectAudit',{
    syncQookTheme(){}, total,b,dayRows:[first,second],day,filial,branch:{BranchNumber:filial},
    cfg:defaults,view:'audit',get:async()=>rows,params:c=>({cupom:c.CC072_NR_CUPOM})
  });
  const result=await execute(()=>true,()=>{});
  assert.deepEqual(Array.from(result.payments,x=>[x.c.CC072_NR_CUPOM,x.net]),[[10,7500],[11,7500]]);
  assert.match(result.payments[1].values[2],/1 · Horário/);
  assert.equal(result.exclusions.size,1);
  assert.match(result.exclusions.get('Horário fora dos movimentos consultados')[0],/Cupom 12/);

}


{
  const day='20261231',filial='1';
  const moves=[
    [1,'PDV 01','09:21','16:01',120,'092809'],
    [2,'PDV 02','14:59','15:54',120,'151000'],
    [3,'PDV DELIVERY','09:25','15:15',28,'151026']
  ];
  const windows=moves.map(([box,name,start,end])=>({
    CC077_NR_FILIAL:filial,CC077_DT_MOVTO:day,CC077_NR_CAIXA:box,CC077_NR_MOVTO:1,
    CC003_VC_CAIXA:name,CC077_DT_ABERT:start,CC077_DT_FECHAM:'31/12 '+end
  }));
  const rows=moves.flatMap(([box,name,,,count,time],i)=>Array.from({length:count},(_,n)=>({
    ...coupon(i*1000+n,time),CC072_DT_MOVTO:day,CC072_NR_CAIXA:box,
    CC003_VC_CAIXA:name,CC074_VC_FPAGAME:'PIX',CC072_VL_TOTAL:'10.00'
  })));
  const total={moves:windows,cards:[],forms:[]};
  const collect=source.slice(source.indexOf('  async function collectAudit('),source.indexOf('  async function audit('));
  const execute=vm.runInNewContext(source.split('Qook.screen(')[0]+collect+';collectAudit',{
    syncQookTheme(){},total,b:total,dayRows:windows,day,filial,branch:{BranchNumber:filial},
    cfg:defaults,view:'audit',get:async()=>rows,params:c=>({cupom:c.CC072_NR_CUPOM})
  });
  const result=await execute(()=>true,()=>{});
  assert.equal(result.payments.length,268);
  assert.equal(result.payments.reduce((n,x)=>n+x.net,0),268000);
  assert.equal(result.exclusions.size,0);
  const fiscalCheck=vm.runInNewContext(source.split('Qook.screen(')[0]+';fiscalRows',{syncQookTheme(){}});
  const makeNote=(cupom,n,value='10.00',status='Emitida',code=20)=>({
    cc081_nr_cupom:cupom,cc081_vc_chave:String(n).padStart(44,'0'),cc081_dt_emiss:day,
    cc081_vl_total:value,cc081_vc_situac:status,cc081_it_situac:code
  });
  const notes=rows.map((c,i)=>makeNote(c.CC072_NR_CUPOM,i+1));
  assert.equal(fiscalCheck(rows,notes,windows,windows,day).filter(r=>r.status==='Vinculado').length,268);
  const uppercase=Object.fromEntries(Object.entries(notes[0]).map(([key,value])=>[key.toUpperCase(),value]));
  assert.equal(fiscalCheck([rows[0]],[uppercase],windows,windows,day)[0].status,'Vinculado');
  const sample=rows.slice(0,5), second=sample[1].CC072_NR_CUPOM, fifth=sample[4].CC072_NR_CUPOM;
  const custom=[notes[0],makeNote(second,900,'9.00'),notes[2],makeNote(sample[2].CC072_NR_CUPOM,901),
    makeNote(fifth,902,'10.00','Cancelada',99),makeNote('999999',903)];
  assert.deepEqual(Array.from(fiscalCheck(sample,custom,windows,windows,day),r=>r.status),[
    'Vinculado','Valor divergente','Mais de uma nota emitida','Sem documento localizado','Revisar situação fiscal','Nota sem cupom no recorte'
  ]);
  const repeated={...sample[0],CC072_NR_CAIXA:2,CC072_IT_HRFECHM:'151000'};
  assert.equal(fiscalCheck([sample[0],repeated],[notes[0]],windows,[windows[0]],day)[0].status,'Vínculo ambíguo');
  const overnight={...windows[0],CC077_DT_ABERT:'19:45',CC077_DT_FECHAM:'01/01/2027 02:18'};
  const afterMidnight={...rows[0],CC072_IT_HRFECHM:'013001'};
  assert.equal(indexShifts([overnight],[afterMidnight]).matches.get(afterMidnight)[0],overnight);
  assert.equal(couponDay(overnight,afterMidnight),'20270101');
}
console.log('Boulevard simulado: 268 cupons de três PDVs consultáveis sem ID nativo');

{
  const a={...morning,CC003_VC_CAIXA:'A',CC077_NR_MOVTO:1};
  const b={...night,CC003_VC_CAIXA:'A',CC077_NR_MOVTO:2};
  const cs=['113100','191500','200000'].map((t,i)=>({...coupon(i+1,t),CC003_VC_CAIXA:'A',CC072_NR_MOVTO:i?2:1}));
  const index=indexShifts([a,b],cs);
  const delivery={...a,CC077_DT_ABERT:'09:25',CC077_DT_FECHAM:'19/12 15:15'};
  assert.equal(shiftWarnings(delivery,{...defaults,idle:120}).length,0);
  assert.equal(shiftWarnings(a,{from:'08:00',to:'18:00',duration:8}).length,3);
  assert.equal(shiftWarnings(b,{from:'08:00',to:'03:00',duration:9}).length,0);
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
  const {addedBrand,pixDays,pixCoverage,ticketHints}=vm.runInNewContext(source.split('Qook.screen(')[0]+'\n({addedBrand,pixDays,pixCoverage,ticketHints})',{syncQookTheme(){}});
  const days=pixDays({calc:5010,entries:[{day:'20261202',net:3000},{day:'20261201',net:2000}]});
  assert.deepEqual(Array.from(days,d=>[d.day,d.amount]),[['20261201',2000],['20261202',3000]]);
  const m1={CC077_NR_CAIXA:4,CC077_NR_MOVTO:1},m2={CC077_NR_CAIXA:1,CC077_NR_MOVTO:2};
  const values=new Map([[m1,new Map([[30,5000],[69,20000]])],[m2,new Map([[30,6000],[69,4990]])]]);
  const manual={id:30,calc:11000,entries:[{move:m2,day:'20261219',net:6000}]};
  assert.equal(pixDays(manual).length,1);
  const ticket={move:m1,net:5000};
  const hints=tickets=>ticketHints({...manual,tickets},[m1,m2],values);
  assert.equal(hints([ticket])[0],ticket);
  assert.equal(hints([ticket,ticket]).length,0);
  assert.equal(hints([{...ticket,move:m2}]).length,0);
  assert.equal(hints([{...ticket,net:4990}]).length,0);
  assert.match(pixCoverage(manual,values),/60,00 de R. 110,00 .*Caixa 4 · Mov. 1 · R. 50,00 sem vínculo/);
  assert.match(pixCoverage({id:69,calc:24990,entries:[{move:m1,net:20000}]},values),/Caixa 1 · Mov. 2 · R. 49,90 sem vínculo/);
  assert.equal(pixCoverage({...manual,calc:6000}),"");
  assert.match(pixCoverage({...manual,calc:5920}),/0,80 a mais/);
  assert.equal(pixDays({calc:100,entries:[]}).length,0);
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
  const prior={...morning,CC077_NR_MOVTO:1,CC077_DT_FECHAM:'19/12 18:00'};
  const next={...night,CC077_NR_MOVTO:2,CC077_DT_ABERT:'18:20'};
  const other={...next,CC077_DT_ABERT:'18:04',CC077_NR_CAIXA:2};
  assert.equal(indexShifts([other,next,prior],[gap]).matches.get(gap).length,0);
  const linked={...gap,CC072_NR_MOVTO:2};
  const native=indexShifts([other,next,prior],[linked]);
  assert.equal(native.matches.get(linked)[0],next);
  assert(native.conflicts.has(linked));
  const choose=vm.runInNewContext(source.split('Qook.screen(')[0]+'\nbrandChoices',{syncQookTheme(){}});
  const options=[[1,2,'Visa'],[1,2,'Elo'],[1,4,'Mastercard'],[2,2,'Maestro']].map(([form,network,brand])=>({CC004_IT_FPAGAME:form,CC066_NR_ADQUI:network,CC066_IT_SEQ:1,CC063_VC_PRDCAR:brand}));
  assert.equal(choose(options).forms.size,2);
  assert.equal(choose(options,'1').networks.size,2);
  assert.deepEqual([...choose(options,'1','2/1').products.values()],['Visa','Elo']);
  assert.deepEqual([...choose(options,'2','2/1').products.values()],['Maestro']);
  assert.equal(choose(options,'2','4/1').products.size,0);
}
console.log('Vínculo nativo fora do horário e filtros encadeados de bandeira OK');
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
{
  const {manualOptions,brandChoices,addedBrand,batchAllowed,dayMovesForAudit}=vm.runInNewContext(
    source.split('Qook.screen(')[0]+'\n({manualOptions,brandChoices,addedBrand,batchAllowed,dayMovesForAudit})',{syncQookTheme(){}});
  const model={find:()=>true,cards:[]};
  const options=['DÉBITO','CRÉDITO - MANUAL','NÃO INTEGRADO','NAO INTEGRADO','EXTERNO','EXTERNA','PAGAMENTO ONLINE','DÉBITO TEF','DÉBITO SMARTPOS'].map((name,i)=>({
    CC004_IT_TPPAG:20,CC004_IT_FPAGAME:i+1,CC004_VC_FPAGAME:name,CC066_NR_ADQUI:5,CC066_IT_SEQ:1,CC066_NR_PRDCAR:8,CC063_VC_PRDCAR:'VISA'
  }));
  const pix={...options[0],CC066_NR_PRDCAR:9,CC063_VC_PRDCAR:'PIX ADQUIRENTE'};
  assert.equal(manualOptions(options,model).length,5);
  const allowed=manualOptions([...options,pix],model);
  assert.equal(allowed.length,6);
  assert.deepEqual([...brandChoices(allowed).forms.values()],['CRÉDITO - MANUAL','NÃO INTEGRADO','NAO INTEGRADO','EXTERNO','EXTERNA','PIX ADQUIRENTE']);
  const products=brandChoices(allowed,'pix-acquirer','5/1').products;
  assert.deepEqual([...products.values()],['PIX ADQUIRENTE']);
  const entry=addedBrand(allowed[[...products.keys()][0]],'20261221',1,1100,model,defaults);
  assert.equal(entry.group,'pix');assert.equal(entry.src.CC078_IT_TPPAG,20);assert.equal(entry.src.CC078_IT_FPAGAME,1);
  const first={...m,CC077_NR_MOVTO:1,CC077_IT_SITUAC:2,CC077_DT_ABERT:'08:00',CC077_DT_FECHAM:'19/12 13:00'};
  const second={...m,CC077_NR_MOVTO:2,CC077_IT_SITUAC:2};
  assert(batchAllowed([first,second],true));
  assert(!batchAllowed([first,second],false));
  assert(!batchAllowed([first,{...second,CC077_IT_SITUAC:3}],true));
  const day=dayMovesForAudit([second],[first,{...second}]);
  const sale={...c,CC072_IT_HRFECHM:'100000',CC072_IT_SITUAC:9,CC072_NR_MOVTO:1};
  assert.equal(day.length,2);
  assert.equal(indexShifts(day,[sale]).matches.get(sale)[0],first);
}
{
  const prepare=source.slice(source.indexOf('  function prepareAudit('),source.indexOf('  async function collectAudit('));
  const jobs=[];
  const api=vm.runInNewContext('let auditJob=null;'+prepare+';({prepareAudit,reset:()=>auditJob=null})',{
    valid:()=>true,view:'main',collectAudit:current=>new Promise((resolve,reject)=>jobs.push({current,resolve,reject}))
  });
  const loading=api.prepareAudit();
  assert.equal(api.prepareAudit(),loading);
  jobs[0].resolve('ok');assert.equal(await api.prepareAudit(),'ok');assert.equal(jobs.length,1);
  api.reset();assert(!jobs[0].current());
  const retry=api.prepareAudit();jobs[1].reject(Error('offline'));await assert.rejects(retry);
  const newJob=api.prepareAudit();jobs[2].resolve('ok');assert.equal(await newJob,'ok');
}
console.log('Caixas marcados, PIX adquirente, modalidades manuais e cache da auditoria OK');
{
  let selected=[0,1,2],day;
  const calls=[],go={},summary={};
  const dialog={querySelectorAll:()=>selected.map(value=>({value})),querySelector:q=>q==='.grow'?summary:go,showModal(){},close(){}};
  const root={querySelector:()=>dialog};
  const ctrl={VARS:{MODO_TELA:1},PermissaoConcLote:true,$watch(){},$evalAsync:f=>f(),
    CheckBoxOnClickMovimentos:rows=>calls.push(rows.map(m=>m.CC077_NR_MOVTO).join(',')),
    onConsultaFechamento:m=>calls.push('unit:'+m.CC077_NR_MOVTO)};
  const controller=vm.runInNewContext(source.split('Qook.screen(')[0]+'\nmountCalendar',{
    syncQookTheme(){},document:{createElement:()=>root},setTimeout,clearTimeout
  });
  controller({isConnected:true,before(){},classList:{add(){}}},ctrl,{get:k=>({
    FacAppParameter:{getUser:()=>({CompanyBranch:{BranchNumber:1}})},FacUtil:{GenerateUUID:()=>1},
    FacMultiParam:{Insert:(rows,cb)=>cb()},FacQuery:{Exec:({Parameters,OnSucess})=>{
      day=String(Parameters.ENT_DT_FIM);
      OnSucess([1,2,3].map(i=>({CC077_DT_MOVTO:day,CC077_NR_FILIAL:1,CC077_IT_SITUAC:2,CC077_NR_MOVTO:i,CC077_VL_DIF:0,CC077_VL_VENDAS:10})));
    }}
  })[k]});
  await new Promise(resolve=>setImmediate(resolve));
  const click=dataset=>root.onclick({target:{closest:()=>({dataset})}});
  click({day});assert.match(dialog.innerHTML,/Caixas marcados/);assert.equal(calls.length,0);
  selected=[];dialog.onchange();assert(go.disabled);click({proceed:''});assert.equal(calls.length,0);
  selected=[0,2];dialog.onchange();assert.match(summary.innerHTML,/20,00/);click({proceed:''});
  selected=[1];click({day});click({proceed:''});assert.deepEqual(calls,['1,3','unit:2']);
}
console.log('Calendário com seleção vazia, parcial e individual OK');

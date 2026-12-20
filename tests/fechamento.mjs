import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('modules/financeiro/fechamento.js','utf8');
const {build,defaults,category,cents,transfer,inShift,decompose,workbook,signedInput,receiptNSU}=vm.runInNewContext(source.split('Qook.screen(')[0]+
  '\n({build,defaults,category,cents,transfer,inShift,decompose,workbook,signedInput,receiptNSU})',{syncQookTheme(){},Blob,TextEncoder});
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
assert.ok(workbook([['Cupom','Valor'],['001',7.5]]).size>1000);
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
  s:scope,document:{createElement:()=>({})},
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

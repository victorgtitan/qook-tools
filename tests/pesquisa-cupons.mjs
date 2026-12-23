import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync('modules/auditoria/pesquisa-cupons.js','utf8');
const angular={element:html=>({html,append(){},data(_,handler){angular.add=handler.AddColumn;}})};
const document={createElement:()=>({style:{},children:[{},{},{},{}]})};
const {setup,changeDue}=vm.runInNewContext(source.split('  const mounted=')[0]+'\n({setup,changeDue})',{angular,document,setTimeout,clearTimeout});
const cols=['CC072_DT_MOVTO','CC072_NR_PEDID','AD010_VC_USR','CC074_VC_FPAGAME','CC072_IT_SITUAC'];
const grid={Columns:cols.map(sknField=>({sknField,sknVisible:true})),$on(){},setDataProvider(){}};
let watch,restore;
const scope={RS:{},ColVisible:{},$evalAsync:fn=>fn?.(),$watch:(_,fn)=>{watch=fn;}};
const calls=[];
const services={
  FacQuery:{Exec(o){calls.push(o);o.OnSucess([]);}},
  FacAppParameter:{getUser:()=>({CompanyBranch:{BranchNumber:1}})},
  $compile:node=>()=>angular.add({sknField:node.html.match(/skn-field="([^"]+)"/)[1]}),
  $timeout:fn=>{restore=fn;}
};
setup(scope,grid,{before(){}},{get:k=>services[k]});
restore();
const col=k=>grid.Columns.find(c=>c.sknField===k);
for(const k of cols.filter(k=>k!=='CC072_NR_PEDID'))assert(col(k).sknVisible&&col(k).IsSearchable());
for(const k of ['QK_FILIAL','QK_MISTO','CC072_NR_PEDID'])assert.equal(col(k).sknVisible,false);
assert.equal(col('QK_TROCO').getColumnText(),'Troco (R$)');
const row={CC072_VL_TOTAL:75,CC072_DT_MOVTO:'19/12/2026',CC072_IT_HRFECHM:'090102'};
watch([row]);
assert.equal(row.QK_HORA,'09:01:02');
assert.equal(scope.CellFactoryMovto(row),'<span>19/12/2026</span>');
const itemCell=scope.CellFactoryDTComanda;
for(const [raw,expected] of [['1130','11:30'],[905,'09:05'],['73235','07:32'],['135412','13:54'],[0,'00:00'],['0030','00:30'],['9:07','09:07'],['13:45:20','13:45']]){
  assert.equal(itemCell({CC073_DT_COMANDA:'20261219'},0,[{CC073_IT_HRFECHM:raw}]),'<span>19/12/2026 '+expected+'</span>');
}
assert.equal(itemCell({CC073_DT_COMANDA:'20/12/2026',CC073_IT_HRFECHM:'0015'},0,[{CC073_IT_HRFECHM:'2359'}]),'<span>20/12/2026 00:15</span>');
for(const raw of [null,'','2360','240000'])assert.equal(itemCell({CC073_DT_COMANDA:'2026-12-19',CC073_IT_HRFECHM:raw}),'<span>19/12/2026</span>');
const cash={CC074_NR_PAGTO:1,CC074_VC_FPAGAME:'DINHEIRO',CC074_VL_PAGAME:100};
const pix={CC074_NR_PAGTO:2,CC074_VC_FPAGAME:'PIX',CC074_VL_PAGAME:25};
assert.equal(changeDue(row,[cash]),25);
assert.equal(changeDue(row,[{...cash,CC074_VL_PAGAME:60},pix]),10);
assert.equal(changeDue(row,[{...cash,CC074_VL_PAGAME:75}]),0);
assert.throws(()=>changeDue(row,[pix]));
assert.throws(()=>changeDue(row,[{...pix,CC074_VL_PAGAME:100}]));
console.log('Colunas, filtros, hora e troco OK');

const now=new Date();
assert.equal(scope.RS.ENT_DT_INI,now.toLocaleDateString('sv-SE').replaceAll('-',''));
assert.equal(scope.RS.ENT_DT_FIM,scope.RS.ENT_DT_INI);
Object.assign(scope.RS,{ENT_DT_INI:'20261201',ENT_DT_FIM:'20270105',ENT_NR_CAIXA:4});
scope.onClickPesquisar();
await new Promise(resolve=>setImmediate(resolve));
assert.equal(calls.length,1);
assert.equal(calls[0].Query,'H02SF0108C/QueryGetCupons');
assert.deepEqual({...calls[0].Parameters},{ENT_DT_INI:'20261201',ENT_DT_FIM:'20270105',ENT_NR_CAIXA:4});
assert.equal(scope.RS.DPCupons.length,0);
console.log('Hoje e consulta única de 36 dias OK');

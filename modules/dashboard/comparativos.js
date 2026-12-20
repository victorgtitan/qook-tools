// Comparação de quatro meses em reais, com corte comum de dias completos.
const qxMonths=new Map();
const weekNames=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
const wd=d=>(d.getDay()+6)%7;
const pt=d=>d.toLocaleDateString('pt-BR');
const plus=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12);
const cents=n=>Math.round(n*100)/100;
const sumAll=a=>a.length&&a.every(Number.isFinite)?cents(a.reduce((s,n)=>s+n,0)):null;
const avgAll=a=>a.length&&a.every(Number.isFinite)?a.reduce((s,n)=>s+n,0)/a.length:null;
const fmtCash=v=>Number.isFinite(v)?qxMoney(v):'—';
function completeWindows(date,past,n){
 const closed=qxDate(date,past?0:1),end=plus(closed,-((closed.getDay()+7)%7));
 return Array.from({length:4},(_,i)=>Array.from({length:n},(_,j)=>plus(end,1-n*(i+1)+j)))
}
function monthSeries(ref,months){
 const map=new Map();
 months.forEach((m,i)=>m?.daily?.forEach((v,j)=>map.set(pt(new Date(ref.getFullYear(),ref.getMonth()-i,j+1,12)),v)));
 return map
}
function cleanDay(map,name,d){

 return map.get(pt(d))
}
function monthEstimate(name,map,ref,past,today,month){
 const last=new Date(ref.getFullYear(),ref.getMonth()+1,0,12).getDate();
 const remain=weekNames.map(()=>0),samples=weekNames.map(()=>[]);
 for(let i=1;i<=last-ref.getDate();i++)remain[wd(plus(ref,i))]++;
 for(let i=past?0:1;i<58;i++){
 const d=plus(ref,-i),k=wd(d),v=map.get(pt(d));
 if(samples[k].length<4&&Number.isFinite(v))samples[k].push(v)
 }
 const means=samples.map(a=>avgAll(a));
 const future=sumAll(remain.map((n,k)=>!n?0:means[k]==null?null:cents(n*means[k])));
 const closed=Array.from({length:ref.getDate()-(past?0:1)},(_,i)=>cleanDay(map,name,plus(ref,1+i-ref.getDate())));
 const done=Number.isFinite(month?.amount)&&Number.isFinite(month?.sales)?cents(month.amount-(past?0:month.sales)):(closed.length?sumAll(closed):0);
 return {remain,means,future,limited:samples.some((a,i)=>remain[i]&&a.length<4),estimate:sumAll([done,past?0:today,future])}
}
function monthGroups(date,daily,live){
 const ref=qxDate(date,0);
 return weekNames.map((label,i)=>{
 const list=daily.map((v,j)=>({v,d:plus(ref,j+1-ref.getDate()),complete:!live||j<daily.length-1})).filter(r=>wd(r.d)===i);
 return {label,list,total:sumAll(list.filter(r=>r.complete).map(r=>r.v)),mean:avgAll(list.filter(r=>r.complete).map(r=>r.v))}
 })
}
function qxGrid(parent,head,body,footer){
 const t=qxNode(qxNode(parent,'div',null,'qx-scroll'),'table');
 const tr=t.createTHead().insertRow();for(const h of head)qxNode(tr,'th',h);
 const tb=t.createTBody();
 for(const row of body){const line=tb.insertRow();for(const v of row)line.insertCell().textContent=v}
 if(footer){const f=t.createTFoot().insertRow();for(const v of footer)f.insertCell().textContent=v}
 return t
}
function closedIndex(ref,past){
 return past&&plus(ref,1).getDate()===1?0:1
}
function quarterRows(ref,past,ledger){
 const offset=closedIndex(ref,past),month=ref.getMonth(),start=month-month%3;
 return Array.from({length:4},(_,k)=>{
 const first=new Date(ref.getFullYear(),start-3*k,1,12);
 const ids=[0,1,2].map(j=>month-start+3*k-j).filter(i=>i>=offset);
 const names=ids.map(i=>new Date(ref.getFullYear(),month-i,1,12).toLocaleDateString('pt-BR',{month:'short'}).replace('.',''));
 const series=ledger.map(l=>ids.map(i=>l.months[i]?.amount));
 const totals=series.map(sumAll),total=sumAll(totals);
 return {name:(1+Math.floor(first.getMonth()/3))+'º tri '+first.getFullYear(),label:names.join(' · ')||'Sem mês fechado',ids,totals,total,mean:total==null?null:cents(total/ids.length)}
 })
}


function qxMonthly(root,date,ledger,past){
 const month=document.createDocumentFragment();
 const ref=qxDate(date,0),idx=ref.getMonth()%3+1;
 const panel=(parent,id)=>{
 let section=parent.querySelector('#'+id);
 if(!section){section=document.createElement('section');section.id=id;section.className='qx-metrics';const h=parent.querySelector('.md-card-toolbar');if(h)h.after(section);else parent.prepend(section)}
 section.replaceChildren();return section
 };
 const section=panel(month,'qx-month-plan');
 const now=ledger.map(l=>l.months[0]?.amount);
 const projections=ledger.map(l=>monthEstimate(l.name,l.map,ref,past,l.p.loading?null:Math.max(l.p.total,l.p.source.reduce((s,r)=>s+r.v,0)),l.months[0]));
 const amounts=projections.map(v=>v.estimate),rem=projections[0].remain;
 const top=qxNode(section,'div',null,'qx-mhead');qxNode(top,'b','Projeção de fechamento do mês');qxNode(top,'strong',fmtCash(sumAll(amounts)));
 qxNode(section,'p','Após '+date+' · '+weekNames.map((t,k)=>t.slice(0,3)+' '+rem[k]).join('   ·   '));
 const left=projections.map(o=>o.future);
 qxGrid(section,['Filial','Acumulado real','Dias após a data','Projeção do mês'],ledger.map((l,i)=>[l.name,fmtCash(now[i]),fmtCash(left[i]),fmtCash(amounts[i])]),['Total',fmtCash(sumAll(now)),fmtCash(sumAll(left)),fmtCash(sumAll(amounts))]);
 const detail=qxNode(section,'details');qxNode(detail,'summary','Médias utilizadas por dia da semana');
 qxGrid(detail,['Dia','Restantes',...ledger.map(l=>l.name),'Média somada'],weekNames.map((day,k)=>{const av=projections.map(p=>p.means[k]);return [day,rem[k],...av.map(fmtCash),fmtCash(sumAll(av))]}));
 qxNode(section,'small',(past?'Acumulado até a data':'Dias encerrados + projeção de hoje')+' + dias restantes pela média de até quatro ocorrências registradas por dia da semana.'+(amounts.some(v=>v==null)?' Aguardando histórico suficiente.':''));

 const card=[...root.querySelectorAll('.md-card-toolbar-heading-text')].find(e=>/^Vendas mensais/i.test(e.textContent.trim()))?.closest('[data-qk-card]');
 if(!card)return {section,amounts};
 const q=panel(card,'qx-quarter'),quarters=quarterRows(ref,past,ledger);
 qxNode(q,'b','Últimos quatro trimestres · meses fechados');
 qxNode(q,'small','Referência '+date+' · A média mensal usa apenas os meses listados. Valores pendentes aparecem como traço.');
 const many=ledger.length>1;
 qxGrid(q,['Trimestre','Meses fechados',...(many?ledger.map(l=>l.name):[]),'Vendas','Média mensal','Evolução da média'],quarters.map((r,i)=>[r.name,r.label,...(many?r.totals.map(fmtCash):[]),fmtCash(r.total),fmtCash(r.mean),r.mean!=null&&quarters[i+1]?.mean>0?qxDiff(r.mean,quarters[i+1].mean):"—"]));
 if(many){
 const more=qxNode(q,'details');qxNode(more,'summary','Médias mensais por filial');
 qxGrid(more,['Trimestre',...ledger.map(l=>l.name),'Total'],quarters.map(r=>[r.name,...r.totals.map(v=>fmtCash(v==null?null:v/r.ids.length)),fmtCash(r.mean)]))
 }
 const n=ref.getMonth()+1-closedIndex(ref,past);
 const values=Array.from({length:n},(_,j)=>sumAll(ledger.map(l=>l.months[ref.getMonth()-j]?.amount)));
 if(n>1&&values.some(Number.isFinite)&&typeof trend==='function')trend(q,'Meses encerrados · vendas, média móvel de 3 meses',[values,values.map((v,i)=>i<2?null:avgAll(values.slice(i-2,i+1)))],12);
 if(closedIndex(ref,past))qxNode(q,'small','Mês de referência em andamento até '+date+' · '+fmtCash(root.querySelector('#qm-forecast')?._dash?.amount??sumAll(now))+' · somente informativo.');


 return {section,amounts};
}
function qxPeriods(date,live){
 const ref=qxDate(date,0),d=ref.getDate();
 const periods=Array.from({length:10+ref.getMonth()%3},(_,i)=>{
 const end=new Date(ref.getFullYear(),ref.getMonth()+1-i,0,12);
 const last=i?end:ref;
 return {label:last.toLocaleDateString('pt-BR',{month:'short',year:'2-digit'}),date:last.toLocaleDateString('pt-BR'),size:last.getDate()}
 });
 return {periods,limit:Math.min(d-(live?1:0),...periods.map(p=>p.size))}
}
function qxReadMonth(doc,date,sales){
 const cash=t=>{const m=t.match(/R\$\s*([\d.]+,\d\d)/);return m?Number(m[1].replaceAll('.','').replace(',','.')):null};
 const titles=[...doc.querySelectorAll('#page_content .md-card-toolbar-heading-text')];
 const card=titles.find(e=>/resumo do m[eê]s de refer[eê]ncia/i.test(e.textContent))?.closest('.md-card');
 const nodes=card?[...card.querySelectorAll('div,span,li,h2,h3,h4,p,small,strong')]:[];
 const field=re=>{
 let e=nodes.find(n=>re.test(n.textContent.trim()));
 for(let i=0;e&&e!==card&&i<5;i++,e=e.parentElement){
 const t=e.textContent.trim();if(t.length<150&&cash(t)!=null&&(t.match(/R\$/g)||[]).length===1)return cash(t)
 }
 return null
 };
 const total=field(/^total de vendas\s*:?$/i)??cash(card?.textContent.match(/total de vendas\s*:?\s*R\$\s*[\d.]+,\d\d/i)?.[0]||'');
 const ticket=field(/^ticket m[eé]dio\s*:?$/i);
 const day=qxDate(date,0).getDate();
 const title=titles.find(e=>/vendas? (di[aá]rias?|por dia|dia a dia)/i.test(e.textContent)&&!/semana/i.test(e.textContent));
 const svg=title?.closest('.md-card')?.querySelector('svg:has(.c3-chart)');
 let daily=null;
 if(svg){
 const ticks=[...svg.querySelectorAll('.c3-axis-x .tick text')].map(n=>n.textContent.trim());
 const byId=new Map();
 for(const p of svg.querySelectorAll('path.c3-bar,circle.c3-circle')){
 const r=p.__data__;if(!r||!Number.isFinite(r.value)||/m[eé]dia|ano anterior|m[eê]s anterior|meta|quantidade/i.test(r.id))continue;
 if(!byId.has(r.id))byId.set(r.id,[]);byId.get(r.id).push(r)
 }
 for(const seq of byId.values()){
 seq.sort((a,b)=>a.index-b.index);
 if(seq.length===day-1&&sales===0&&date===pt(new Date())&&total!=null&&Math.abs(seq.reduce((a,r)=>a+r.value,0)-total)<.05&&seq.every((r,i)=>r.index===i)){daily=[...seq.map(r=>r.value),0];break}
 if(seq.length<day||seq.length>31||!seq.every((r,i)=>r.index===i))continue;
 const valid=ticks.length>=day&&ticks.slice(0,day).every((t,i)=>Number(t.match(/^(\d{1,2})(?:\D|$)/)?.[1])===i+1);
 const vals=seq.slice(0,day).map(r=>r.value);
 if(Math.abs(vals[day-1]-sales)>.05||(!valid&&sales===0))continue;
 if(total!=null&&Math.abs(vals.reduce((a,b)=>a+b,0)-total)>.05)continue;
 if(!valid&&total==null)continue;
 daily=vals;break
 }
 }
 const cm=titles.find(t=>/^Vendas\s*x\s*Compra/i.test(t.textContent.trim()))?.closest('.md-card');
 const cb=[...(cm?.querySelectorAll('path.c3-bar')||[])].map(e=>e.__data__).filter(Boolean);
 const purchase=cb.find(d=>/compra/i.test(d.id))?.value;
 const revenue=cb.find(d=>/venda/i.test(d.id))?.value;
 const cost=total!=null&&Math.abs(revenue-total)<.05&&Number.isFinite(purchase)?purchase:null;
 const count=card?.textContent.match(/clientes atendidos\s*:?\s*([\d.]+)/i)?.[1];
 const clients=count?Number(count.replaceAll('.','')):null;
 let dailyClients=null;
 if(svg&&clients!=null){
 const series=[...svg.querySelectorAll('circle.c3-circle,path.c3-bar')].map(e=>e.__data__).filter(d=>d&&/client/i.test(d.id)&&Number.isFinite(d.value)).sort((a,b)=>a.index-b.index);
 if(series.length===day-1&&date===pt(new Date())&&sales===0)series.push({index:day-1,value:0});
 if(series.length===day&&series.every((d,i)=>d.index===i)&&series.reduce((a,d)=>a+d.value,0)===clients)dailyClients=series.map(d=>d.value)
 }
 const yr=titles.find(h=>/^Vendas mensais/i.test(h.textContent.trim()))?.closest('.md-card');
 const annual=[...(yr?.querySelectorAll('path.c3-bar')||[])].map(e=>e.__data__).filter(d=>d&&/vend/i.test(d.id)&&Number.isFinite(d.value)).sort((a,b)=>a.index-b.index);
 const m=qxDate(date,0).getMonth();
 const yearData=annual.length>=m+1&&annual.every((r,j)=>r.index===j)&&total!=null&&Math.abs(annual[m].value-total)<.05?annual.map(r=>r.value):null;
 const amount=total??daily?.reduce((a,b)=>a+b,0);
 return Number.isFinite(amount)&&amount>=sales-.05?{amount,ticket,daily,sales,clients,cost,dailyClients,yearData,...(typeof dvExtract==="function"?dvExtract(doc,titles):{})}:null
}
function qxComparison(box,parts,scope,date,past,actual,base,total,cut,rows){
 const {periods}=qxPeriods(date,!past);
 const area=qxNode(box,'section',null,'qx-compare');
 const requestRevision=revision;
 if(!past)for(const p of parts){
 const id=storeKey(scope,p.name,date),m=qxMonths.get(id);
 if(m&&Date.now()-m.at>120000)qxMonths.delete(id)
 }
 box.querySelector('details').before(area);
 const nameKey=JSON.stringify([scope,date,parts.map(p=>p.name)]);
 if(box._nameKey!==nameKey){box._nameKey=nameKey;box._extended=false;box._view='28'}
 const title=qxNode(area,'div',null,'qf-top');
 qxNode(title,'b','Desempenho por filial');
 const actions=qxNode(title,'div',null,'qx-actions');
 const info=qxNode(area,'p'),content=qxNode(area,'div'),status=qxNode(area,'p');
 const retry=qxNode(area,'button','Tentar novamente');retry.type='button';retry.hidden=true;
 const data=(p,d)=>{
 const found=qxMonths.get(storeKey(scope,p.name,d));
 const i=periods.findIndex(m=>m.date===d);
 if(i<1||found?.amount!=null)return found;
 const dt=qxDate(d,0),year=dt.getFullYear();
 for(const m of periods.slice(0,i)){
 if(qxDate(m.date,0).getFullYear()!==year)continue;
 const value=qxMonths.get(storeKey(scope,p.name,m.date))?.yearData?.[dt.getMonth()];
 if(Number.isFinite(value))return {amount:value,annualOnly:true}
 }
 return found
 };
 const fmt=x=>Number.isFinite(x)?qxMoney(x):'—';
 const diff=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?qxDiff(a,b):'—';
 const sum=a=>a.every(Number.isFinite)?a.reduce((s,n)=>s+n,0):null;
 const average=a=>a.length&&a.every(Number.isFinite)?sum(a)/a.length:null;
 const modes=[['7','7 dias'],['14','14 dias'],['28','28 dias'],['current','Mês atual completo'],['previous','Mês anterior completo']];
 const tabs=modes.map(([mode,label])=>{
 const b=qxNode(actions,'button',label);b.type='button';b.onclick=()=>{box._view=mode;draw();b.focus?.({preventScroll:true})};return b
 });
 function table(head,records,foot,parent=content){
 const wrap=qxNode(parent,'div',null,'qx-table'),t=qxNode(wrap,'table');
 const hr=t.createTHead().insertRow();for(const h of head)qxNode(hr,'th',h);
 const body=t.createTBody();
 for(const r of [...records,foot]){
 const tr=(r===foot?t.createTFoot():body).insertRow();
 for(const val of r){const td=tr.insertCell();td.textContent=val;if(/^[-+−].*%$/.test(val))td.style.color=val.startsWith('+')?'var(--qook-accent)':'#945333'}
 }
 return body
 }
 function draw(){
 const selectedDate=document.querySelector(".qe-date input,.qm-day input")?.value;
 if(requestRevision!==revision||!area.isConnected||(selectedDate&&selectedDate!==date))return;
 content.replaceChildren();
 tabs.forEach((t,i)=>t.setAttribute('aria-pressed',String(box._view===modes[i][0])));
 const ledger=parts.map(p=>({name:p.name,months:periods.map(m=>data(p,m.date)),p}));
 for(const l of ledger)l.map=monthSeries(qxDate(date,0),l.months);
const refDate=qxDate(date,0),rawDay=sumAll(rows.map(r=>r.v)),native=qxReadMonth(document,date,rawDay);
const single=ledger.length===1?ledger[0].months[0]:null;
const read=single?.fromApi&&Math.abs(single.sales-rawDay)<.05?{...native,...single}:native;


const ctx=box._dash={date,ledger,names:ledger.map(l=>l.name).join(' + '),amount:read?.amount,read,scope,past};
 box.querySelector('#qx-month-plan')?.remove();
 const {section,amounts}=qxMonthly(document.querySelector('#page_content'),date,ledger,past);
 if(typeof executiveView==='function'){
 document.querySelector('#page_content').querySelectorAll('.qe-shift').forEach(e=>e.remove());
 executiveView(box,ledger,date,past,total,rows,cut,amounts,section,scope)
 }
 area.hidden=false;

 const live=sum(rows.map(r=>r.v));
 const sales=ledger.map(l=>l.months[0]?.sales??sum(l.p.source.map(r=>r.v)));
 const ok=Math.abs(sum(sales)-live)<.05;
 if(!ok){const original=ledger.map(l=>sum(l.p.source.map(r=>r.v)));if(Math.abs(sum(original)-live)<.05)sales.splice(0,sales.length,...original)}
 const validSales=Math.abs(sum(sales)-live)<.05;
 const dayRows=ledger.map(({name,p,months},i)=>[name,validSales?fmt(sales[i]):'—',fmt(p.actual),diff(p.actual,p.base),fmt(p.total),qxPercent(p.total,total),fmt(months[0]?.amount==null?null:validSales?months[0].amount-months[0].sales+sales[i]:months[0].amount-months[0].sales+p.actual)]);
const monthSum=read?.amount??sum(ledger.map(l=>l.months[0]?.amount));
 const body=table(['Filial',validSales?'Vendas do dia':'Fechadas até '+cut+'h','Projeção do dia',validSales?'Mês até a data':'Mês até '+cut+'h','Projeção do mês','vs. base · '+cut+'h'],dayRows.map((r,i)=>[r[0],validSales?r[1]:fmt(ledger[i].p.actual),r[4],r[6],fmtCash(amounts[i]),r[3]]),['Consolidado',fmt(validSales?live:actual),fmt(total),fmt(validSales||monthSum==null?monthSum:monthSum-live+actual),fmtCash(sumAll(amounts)),diff(actual,base)]);
const share=qxNode(content,'div',null,'dv-share');ledger.forEach((l,i)=>{const v=validSales?sales[i]:l.p.actual,base=validSales?live:actual;if(base>0&&v>0){let bar=qxNode(share,'span',l.name+' · '+qxPercent(v,base));bar.style.flex=v;bar.title=fmtCash(v)}});
const more=section.querySelector('.dv-compare');if(more)content.append(more);content.append(section);
for(const tr of body.parentElement.rows)if(tr.rowIndex)linkPlan(tr.cells[4],section)
 if(validSales&&live>0&&parts.length>1){
 const order=ledger.map((l,i)=>({name:l.name,value:sales[i]})).sort((a,b)=>b.value-a.value);
 const [leader,next]=order;
 const gap=leader.value-next.value;
 qxNode(content,'p',gap<.005?'Dia · Liderança empatada':'Dia · '+leader.name+' à frente de '+next.name+' por '+fmt(gap)+(next.value>0?' ('+diff(leader.value,next.value)+')':'')+' · '+qxPercent(leader.value,live)+' das vendas','qx-highlight');
 }else if(!validSales)qxNode(content,'small','Consultas em horários diferentes · vendas por filial até '+cut+'h. O topo usa a leitura ao vivo do ERP.');
const n=Number(box._view)||28;
const monthly=['current','previous'].includes(box._view);
const lastMonth=box._view==='previous',idx=lastMonth?1:0;
const focusMonth=new Date(refDate.getFullYear(),refDate.getMonth()-idx,1,12);
const finish=new Date(focusMonth.getFullYear(),focusMonth.getMonth()+1,0,12);
const full=lastMonth||past&&refDate.getDate()===finish.getDate();
const panel=qxNode(content,'section',null,'bp-period');
content.prepend(panel);
if(monthly){
 const count=full?finish.getDate():refDate.getDate()-(past?0:1);
 const dates=Array.from({length:count},(_,i)=>plus(focusMonth,i));
 info.textContent=pt(focusMonth)+' a '+pt(finish)+' · '+(full?'Mês encerrado · valores do ERP':'Projeção até o fim do mês · '+count+' dias fechados até a referência');
 const closedRows=ledger.map(l=>{const m=l.months[idx];return full||past?m?.amount:m?.amount!=null&&m.sales!=null?cents(m.amount-m.sales):null});
 const final=full?closedRows:amounts,all=sumAll(final),done=sumAll(closedRows);
 const make=(name,v,f,clients,cost)=>full?[name,fmt(v),fmt(v==null?null:v/count),clients==null?'—':clients.toLocaleString('pt-BR'),fmt(clients>0&&v!=null?v/clients:null),cost!=null&&v>0?qxPercent(cost,v):'—',f!=null&&all>0?qxPercent(f,all):'—']:[name,fmt(v),fmt(count&&v!=null?v/count:null),fmt(f!=null&&v!=null?f-v:null),fmt(f),f!=null&&all>0?qxPercent(f,all):'—'];
 const labels=full?['Filial','Vendas','Média diária','Clientes','Ticket médio','CMC','Participação']:['Filial','Dias fechados','Média diária','A faturar¹','Projeção do mês','Participação prevista'];
 const grid=table(labels,ledger.map((l,i)=>make(l.name,closedRows[i],final[i],l.months[idx]?.clients,l.months[idx]?.cost)),make('Consolidado',done,all,sumAll(ledger.map(l=>l.months[idx]?.clients)),sumAll(ledger.map(l=>l.months[idx]?.cost))),panel);
 if(!full){for(const r of grid.parentElement.rows)if(r.rowIndex)linkPlan(r.cells[4],section);
 qxNode(panel,'small','¹ '+(past?'Estimativa para os dias posteriores à referência.':'Inclui a projeção integral de hoje e os dias seguintes. Hoje fica fora da média.'))}
 const hist=qxNode(panel,'details');qxNode(hist,'summary','Vendas por dia · '+periods[idx].label);
 table(['Data',...ledger.map(l=>l.name),'Consolidado'],dates.map(d=>{const vs=ledger.map(l=>full?l.map.get(pt(d)):cleanDay(l.map,l.name,d));return [weekNames[wd(d)].slice(0,3)+' '+pt(d).slice(0,5),...vs.map(fmt),fmt(sumAll(vs))]}),['Total',...closedRows.map(fmt),fmt(done)],hist);
}else{
 const range=completeWindows(date,past,n);
 const covered=ledger.map(l=>range.slice(0,2).map(w=>w.map(d=>cleanDay(l.map,l.name,d)).filter(Number.isFinite)));
 const vs=covered.map(pair=>pair.map(sumAll));
 const sums=[0,1].map(i=>sumAll(vs.map(v=>v[i])));
 const label=w=>pt(w[0]).slice(0,5)+' – '+pt(w.at(-1)).slice(0,5);
 const make=(name,[v,prev],counts)=>{
   const display=(x,i)=>x!=null&&counts[i]<n?fmt(x)+(counts[i]<0?' · parcial':' · '+counts[i]+'/'+n+' dias'):fmt(x);
   const complete=counts.every(c=>c===n);
   return [name,display(v,0),display(prev,1),fmt(!complete||v==null||prev==null?null:v-prev),complete?diff(v,prev):'—',fmt(v==null||counts[0]!==n?null:v/n),counts[0]===n&&covered.every(p=>p[0].length===n)&&sums[0]>0?qxPercent(v,sums[0]):'—'];
 };
 table(['Filial',label(range[0]),label(range[1]),'Diferença','Variação','Média diária','Participação'],ledger.map((l,i)=>make(l.name,vs[i],covered[i].map(a=>a.length))),make('Consolidado',sums,[0,1].map(i=>covered.every(p=>p[i].length===n)?n:-1)),panel);
 if(covered.some(p=>p.some(a=>a.length<n)))qxNode(panel,'small','Totais parciais somam apenas datas disponíveis. A comparação exige os dois períodos completos.');

}
const todayPanel=qxNode(content,'details',null,'bp-today');
qxNode(todayPanel,'summary','Dia e projeções · '+date);todayPanel.open=!monthly;
const firstTable=body.parentElement.parentElement;
if(firstTable&&firstTable!==content){todayPanel.append(firstTable,share);const highlight=content.querySelector('.qx-highlight');if(highlight)todayPanel.append(highlight)}
if(monthly)return;
 const windows=completeWindows(date,past,n);
 const dates=windows.map(w=>pt(w[0]).slice(0,5)+' – '+pt(w.at(-1)).slice(0,5));
 info.textContent='Períodos consecutivos de '+n+' dias · Segunda a domingo · Último fechamento em '+pt(windows[0].at(-1));
const comp=qxNode(content,'details');qxNode(comp,'summary','Histórico · '+n+' dias por período e evolução diária');comp.open=!!box._hist;comp.ontoggle=()=>{if(comp.isConnected)box._hist=comp.open};
const detail=qxNode(comp,'details');qxNode(detail,'summary','Horas encerradas e variação por filial');
 table(['Filial','Vendido até '+cut+'h','Referência','Variação'],ledger.map(({name,p})=>[name,fmt(p.actual),fmt(p.base),diff(p.actual,p.base)]),['Consolidado',fmt(actual),fmt(base),diff(actual,base)],detail);
 qxNode(content,'div','Vendas em semanas completas','qx-sub');
 const values=ledger.map(l=>windows.map(w=>sumAll(w.map(d=>cleanDay(l.map,l.name,d)))));
 const totals=windows.map((_,i)=>sumAll(values.map(v=>v[i])));
 const line=(name,v)=>[name,...v.map(fmt),fmt(average(v.slice(1))),diff(v[0],v[1]),diff(v[0],average(v.slice(1)))];
 const tb=table(['Filial',...dates,'Média anterior','vs. anterior','vs. média'],ledger.map((l,i)=>line(l.name,values[i])),line('Consolidado',totals));
 const max=Math.max(1,...values.flat().filter(Number.isFinite));
 [...tb.rows].forEach((r,i)=>values[i].forEach((v,j)=>{if(Number.isFinite(v)){r.cells[j+1].className='qx-share';r.cells[j+1].style.setProperty('--share',100*v/max+'%')}}));
 const trend=qxNode(content,'details');qxNode(trend,'summary','Evolução diária do último período');
 table(['Dia',...parts.map(p=>p.name),'Total','vs. mesmo dia anterior'],windows[0].map((d,j)=>{
 const vals=ledger.map(l=>cleanDay(l.map,l.name,d)),prev=ledger.map(l=>cleanDay(l.map,l.name,windows[1][j]));
 return [weekNames[wd(d)].slice(0,3)+' '+pt(d).slice(0,5),...vals.map(fmt),fmt(sumAll(vals)),diff(sumAll(vals),sumAll(prev))]
 }),['Total',...values.map(v=>fmt(v[0])),fmt(totals[0]),diff(totals[0],totals[1])],trend);

 const closedMonths=qxNode(content,'details');qxNode(closedMonths,'summary','Fechamentos mensais do ERP · Valores reais');
 table(['Filial',...periods.slice(1,4).map(m=>m.label)],ledger.map(l=>[l.name,...l.months.slice(1,4).map(m=>fmt(m?.amount))]),['Consolidado',...[1,2,3].map(i=>fmt(sum(ledger.map(l=>l.months[i]?.amount))))],closedMonths);
 const main=0;
 const ranked=ledger.map((l,i)=>({name:l.name,n:values[i][main],prev:values[i][main+1],ticket:l.months[main]?.ticket})).sort((a,b)=>b.n-a.n);
 if(ranked.length>1&&ranked.every(l=>Number.isFinite(l.n))&&totals[main]>0){
 const first=ranked[0],second=ranked[1];
 const gap=first.n-second.n;
 qxNode(content,'p',gap<.005?'Liderança empatada em '+dates[main]:first.name+' supera '+second.name+' em '+fmt(gap)+(second.n>0?' ('+diff(first.n,second.n)+')':'')+' · '+dates[main],'qx-highlight');
 const count=n;
 const ranking=qxNode(content,'details');qxNode(ranking,'summary','Ranking, média diária e participação');
 table(['Posição · Filial','Participação','Média/dia','Δ vs. mês ant.','Distância do líder','Δ participação'],ranked.map((l,i)=>[(i+1)+' · '+l.name,qxPercent(l.n,totals[main]),fmt(l.n/count),Number.isFinite(l.prev)?fmt(l.n-l.prev):'—',fmt(first.n-l.n),totals[main+1]>0?((l.n/totals[main]-l.prev/totals[main+1])*100).toLocaleString('pt-BR',{maximumFractionDigits:2,signDisplay:'exceptZero'})+' p.p.':'—']),['Consolidado','100%',fmt(totals[main]/count),Number.isFinite(totals[main+1])?fmt(totals[main]-totals[main+1]):'—','—','—'],ranking)
 }
 const mi=closedIndex(qxDate(date,0),past);if(ledger.some(l=>l.months[mi]?.ticket>0)){
 const ticket=qxNode(content,'details');qxNode(ticket,'summary','Ticket médio · '+periods[mi].label+' · fechado');
 for(const l of ledger)qxNode(ticket,'p',l.name+' · '+fmt(l.months[mi]?.ticket))
 }
while(comp.nextSibling)comp.append(comp.nextSibling);
if(values.every(v=>v[1]>0&&v[0]!=null))comp.firstChild.textContent='Histórico · '+n+' dias  /  '+ledger.map((l,i)=>l.name+' '+diff(values[i][0],values[i][1])).join('   ·   ');
 }
 const expand=control(area,'Carregar histórico completo',()=>{box._extended=true;expand.hidden=true;if(!busy&&!parts.some(p=>p.loading))pump()});
 expand.hidden=!!box._extended;
 let last='',busy=false;
 function pump(){
 if(signal.aborted||!area.isConnected||box._nameKey!==nameKey||!document.body.classList.contains("qk-clean"))return;
 let pending=0,failed=0;
 for(const p of parts){
 const need=[];
 for(const m of periods.slice(0,box._extended?periods.length:4)){
 const key=storeKey(scope,p.name,m.date),entry=periods.indexOf(m)<7?qxMonths.get(key):data(p,m.date);
 if(!entry)need.push(m.date);
 else if(entry.failed)failed++;
 }
 pending+=need.length;
 if(need.length)loadStore(scope,p.name,need.slice(0,4),true)
 }
 busy=!!pending;
 const key=JSON.stringify([pending,failed,parts.map(p=>periods.map(m=>[data(p,m.date)?.amount,data(p,m.date)?.match?.value]))]);
if(key!==last){if(last&&(box.querySelector('dialog[open]')||document.activeElement?.closest?.('.dv-cost'))){later(pump,1800);return}last=key;draw()}
 status.textContent=pending?'Consultando histórico · '+pending+' períodos restantes':failed?'Alguns períodos não puderam ser conferidos.':'Fonte · Cloudfy. Dias sem registro não entram nas médias. Traços indicam dados insuficientes ou base zero.';
 retry.hidden=!!pending||!failed;
 if(pending)later(pump,1600)
 }
 retry.onclick=()=>{for(const p of parts)for(const m of periods){const k=storeKey(scope,p.name,m.date);if(qxMonths.get(k)?.failed)qxMonths.delete(k)}last='';pump()};
 if(parts.some(p=>p.loading)){draw();status.textContent='Carregando referências das filiais…'}else pump()
}

function qxExecutive(box,parts,scope,date,cut,total,actual,base,rows,values,adjusted,map,paired,past){
 const note=box.querySelector('.qf-note'),explain=qxNode(box,'details');
 qxNode(explain,'summary','Como a projeção foi calculada');explain.append(note);
 const provisional=parts.some(p=>p.loading);
 const kpi=box.querySelector('.qf-kpis');kpi.replaceChildren();
const sold=rows.reduce((s,r)=>s+r.v,0);
 const prior=parts.reduce((s,p)=>s+[...p.map].reduce((a,[h,v])=>a+(h<cut?v:0),0),0);
 for(const [label,value,sub] of [
 [provisional?'Projeção provisória':'Projeção de fechamento',qxMoney(total),qxMoney(Math.max(0,total-sold))+' restantes'],
 ['Horas encerradas',qxMoney(actual),paired?qxDiff(actual,prior)+' vs. semana anterior':'Até '+cut+'h'],
 ['Esperado até '+cut+'h',qxMoney(base),'Referência ponderada'],
 ['Variação',qxDiff(actual,base),qxMoney(actual-base)+' sobre a base']]){
 const node=qxNode(kpi,'div',label);qxNode(node,'strong',value);qxNode(node,'small',sub)
 }
 qxGraph(box,rows,values,adjusted,map,cut,paired);
 qxComparison(box,parts,scope,date,past,actual,base,total,cut,rows);
 if(!provisional&&choicesQ(document).options.length&&parts.every(p=>p.name!=='Unidade atual'))qxExplore(box,parts,scope,date,cut,total)
}
function executiveView(box,ledger,date,past,total,rows,cut,amounts,section,scope){
 const root=document.querySelector('#page_content'),day=root.querySelector('.qm-day');
 if(!day)return;
 const ref=qxDate(date,0),live=rows.reduce((a,r)=>a+r.v,0),forecast=sumAll(amounts);
 const settled=ledger.map(l=>l.months[closedIndex(ref,past)]);const months=ledger.map(l=>l.months[0]),sum=f=>sumAll(months.map(m=>m?f(m):null));
 const sales=box._dash?.amount??sum(m=>m.amount),clients=sum(m=>m.clients),cost=sum(m=>m.cost);
 const rate=(x,y)=>Number.isFinite(x)&&y>0?(x/y).toLocaleString('pt-BR',{style:'percent',minimumFractionDigits:2}):'—';
 const windows=completeWindows(date,past,28);
 const period=(l,k)=>sumAll(windows[k].map(d=>cleanDay(l.map,l.name,d)));
 const totals=k=>sumAll(ledger.map(l=>period(l,k)));
 const grow=(x,y)=>Number.isFinite(x)&&y>0?qxDiff(x,y):'—';
 const previous=ledger.map(l=>stores.get(storeKey(scope,l.name,pt(plus(ref,-7))))?.data);
 const last=before=>sumAll(previous.map((s,i)=>s?s.filter(r=>r.h<before).reduce((a,r)=>a+r.v,0):null));
 const closed=rows.filter(r=>r.h<cut).reduce((a,r)=>a+r.v,0);
 const header=day.nextElementSibling;
 if(!box.isConnected||!header?.matches('.qe-head'))return;
 const ticket=day.lastElementChild?.textContent.match(/R\$\s*[\d.]+,\d\d/)?.[0];
 const key='qook.goal.'+JSON.stringify([scope,ledger.map(l=>l.name).sort(),date.slice(3)]);
 let goal=0;try{goal=Number(localStorage.getItem(key))||0}catch{}
 const duration=new Date(ref.getFullYear(),ref.getMonth()+1,0).getDate();
 const counts=(l,k)=>sumAll(windows[k].map(d=>{
 const j=(ref.getFullYear()-d.getFullYear())*12+ref.getMonth()-d.getMonth();

 return l.months[j]?.dailyClients?.[d.getDate()-1]
 }));
 const ticketGrowth=list=>{
 const price=k=>{const people=sumAll(list.map(l=>counts(l,k))),rev=sumAll(list.map(l=>period(l,k)));return rev!=null&&people>0?rev/people:null};
 return grow(price(0),price(1))
 };
 const yesterday=plus(ref,-1),lastSales=sumAll(ledger.map(l=>l.map.get(pt(yesterday)))),lastClients=sumAll(ledger.map(l=>l.months[yesterday.getMonth()===ref.getMonth()?0:1]?.dailyClients?.[yesterday.getDate()-1]));
 const lastTicket=lastClients>0&&lastSales!=null?fmtCash(lastSales/lastClients):'—';
 const base=sumAll(ledger.map(l=>l.p.base));
 const previousDay=last(24);
 const week=grow(closed,last(cut)),monthChange=grow(totals(0),totals(1));
 const monthName=ref.toLocaleString('pt-BR',{month:'long'});
 const gap=(goal,actual)=>Number.isFinite(goal)&&Number.isFinite(actual)?
   goal>actual?'Faltam '+fmtCash(goal-actual):goal===actual?'Projeção atingida':fmtCash(actual-goal)+' acima da projeção':'';
 const cards=[
 [past?'Vendas de '+date:'Vendas de hoje',fmtCash(live),week==='—'?'Sem comparação semanal':week+' até '+cut+'h vs. '+pt(plus(ref,-7)).slice(0,5)],
 [past?'Simulação do dia':'Projeção de fechamento',fmtCash(total),past?'Simulação até '+cut+'h':gap(total,live)],
 ['Vendas de '+monthName,fmtCash(sales),'Acumulado até '+date.slice(0,5)],
 ['Projeção mensal',forecast==null?'Sem base suficiente':fmtCash(forecast),forecast==null?'Consulte o histórico por filial':ledger.some(l=>monthEstimate(l.name,l.map,ref,past,l.p.total,l.months[0]).limited)?'Estimativa com histórico curto':'Até '+duration+'/'+date.slice(3,5)],
 ['CMC · '+pt(new Date(ref.getFullYear(),ref.getMonth()-closedIndex(ref,past),1,12)).slice(3),rate(sumAll(settled.map(m=>m?.cost)),sumAll(settled.map(m=>m?.amount))),settled.every(m=>m?.cost!=null)?fmtCash(sumAll(settled.map(m=>m.cost)))+' em compras':'Compras não disponíveis'],
 ['Desempenho até '+cut+'h',grow(closed,base),base>0?closed===base?'Dentro do esperado':fmtCash(Math.abs(closed-base))+(closed>base?' acima':' abaixo')+' do esperado':'Sem referência horária']
 ];
 delete header.dataset.wait;
 buildSummary(header,cards);
 const [hero,projection,month,plan,cmc,performance]=header.children;
 function variation(card,text){
   const el=qxNode(card,'small',text);
   if(/^[+−-]/.test(text))el.dataset.direction=text.startsWith('+')?'up':'down';
 }
 if(total>0&&!past){
   const progress=qxNode(hero,'div',rate(live,total)+' da projeção diária','qe-progress');
   progress.style.setProperty('--done',Math.max(0,Math.min(100,100*live/total))+'%');
 }
 const stamp=qxNode(hero.querySelector('.qe-label'),'time',new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}));
 stamp.title='Horário de atualização do resumo neste navegador';
 if(previousDay>0)variation(projection,grow(total,previousDay)+' vs. '+pt(plus(ref,-7)).slice(0,5));
 if(monthChange!=='—')variation(month,monthChange+' em 28 dias vs. 28 anteriores');
 if(forecast!=null)variation(plan,gap(forecast,sales));
 variation(cmc,'Mês encerrado');
 if(base>0){
   variation(performance,'Esperado até '+cut+'h · '+fmtCash(base));
   if(closed!==base)performance.querySelector('strong').dataset.direction=closed>base?'up':'down';
 }
 const turn=qxNode(box,'div',null,'qe-shift');
 box.querySelector('.qf-key')?.after(turn);
 for(const [label,a,b] of [['Almoço',10,16],['Tarde',16,18],['Jantar',18,24],['Madrugada',0,10]]){
 const subset=rows.filter(r=>r.h>=a&&r.h<b);if(!subset.some(r=>r.v>0||r.m>=1))continue;
 const v=subset.reduce((s,r)=>s+r.v,0);
 const proj=sumAll(ledger.map(l=>l.p.source.reduce((s,r,i)=>s+(r.h>=a&&r.h<b?l.p.values[i]:0),0)));
 const e=qxNode(turn,'div',label+' · '+a+'–'+b+'h');qxNode(e,'strong',fmtCash(v));qxNode(e,'small',b<=cut?'Encerrado':'Previsto '+fmtCash(proj))
 }
 const keep=(e,id)=>{const token=key+id;e.open=!!box[token];e.ontoggle=()=>{if(e.isConnected)box[token]=e.open};return e};
 const goals=keep(qxNode(section,'details'),'goal'),summary=qxNode(goals,'summary');
 const update=()=>{summary.textContent=goal?'Meta '+fmtCash(goal)+' · '+rate(sales,goal)+' atingidos'+(sales!=null&&duration>ref.getDate()?' · '+fmtCash(Math.max(0,goal-(past?sales:sales-live+total))/(duration-ref.getDate()))+'/dia após a data, considerando o fechamento':''):'Definir meta mensal · '+ledger.map(l=>l.name).join(' + ');
 header.children[3].querySelector("small").textContent=goal&&forecast!=null?rate(forecast,goal)+' da meta · saldo projetado '+fmtCash(forecast-goal)+(cards[3][2].includes('curto')?' · histórico curto':''):cards[3][2]};
 update();const field=qxNode(goals,'input');field.setAttribute('aria-label','Meta mensal em reais');field.placeholder='Meta em reais';field.value=box._draft?.key===key?box._draft.value:goal||'';field.oninput=()=>box._draft={key,value:field.value};if(box._draft?.key===key)goals.open=true;field.inputMode='decimal';
 const save=qxNode(goals,'button','Salvar meta');save.type='button';
 const err=qxNode(goals,'small','Meta local para o mês e a seleção de filiais. Deixe vazio para remover.');
 save.onclick=()=>{let v=field.value.trim().replace(/^R\$\s*/,'');if(v.includes(',')||/^\d{1,3}(\.\d{3})+$/.test(v))v=v.replaceAll('.','').replace(',','.');
 if(v&&!/^\d+(\.\d{1,2})?$/.test(v)){err.textContent='Informe um valor em reais.';return}
 try{localStorage.setItem(key,String(+v));delete box._draft;goal=+v;update();goals.open=false}catch{err.textContent='Armazenamento indisponível.'}};
 if(ledger.length>1){
 const more=keep(qxNode(section,'details'),'compare');qxNode(more,'summary','Comparar filiais · crescimento, clientes, ticket e CMC');
more.classList.add('dv-compare')
 const settledTotal=f=>sumAll(settled.map(m=>m?f(m):null)),net=settledTotal(m=>m.amount),people=settledTotal(m=>m.clients),bought=settledTotal(m=>m.cost);
 qxNode(more,'small','Indicadores mensais · '+pt(new Date(ref.getFullYear(),ref.getMonth()-closedIndex(ref,past),1,12)).slice(3)+' · último mês fechado');
 const fields=[['Variação em 28 dias',ledger.map(l=>grow(period(l,0),period(l,1))),grow(totals(0),totals(1))],
 ['Clientes no mês',settled.map(m=>m?.clients??'—'),people??'—'],
 ['Ticket médio no mês',settled.map(m=>fmtCash(m?.ticket)),fmtCash(people>0&&net!=null?net/people:null)],
 ['Variação do ticket · 28 dias',ledger.map(l=>ticketGrowth([l])),ticketGrowth(ledger)],
 ['CMC',settled.map(m=>rate(m?.cost,m?.amount)),rate(bought,net)],
 ['Lucro bruto estimado',settled.map(m=>fmtCash(m?.cost!=null?m.amount-m.cost:null)),fmtCash(bought!=null&&net!=null?net-bought:null)]];
 qxGrid(more,['Indicador',...ledger.map(l=>l.name),'Total'],fields.map(([name,vs,t])=>[name,...vs,t]));
 for(const [i,tr] of [...more.querySelectorAll('tbody tr')].entries()){
 const vals=fields[i][1].map(v=>Number(String(v).replace(/[^0-9,−-]/g,'').replace('−','-').replace(',','.')));
 if(fields[i][1].some(v=>!/[0-9]/.test(v)))continue;
 const best=(i===4?Math.min:Math.max)(...vals);
 vals.forEach((v,j)=>{if(v===best&&vals.some(x=>x!==v))tr.cells[j+1].classList.add('qe-best')})
 }
 qxNode(more,'small','Destaque para o menor CMC e os maiores valores nas outras linhas. Crescimento em semanas completas.')
const grid=more.querySelector('table');const strip=qxNode(more,'div',null,'dv-tabs');grid.parentElement.before(strip);
const bars=qxNode(more,'section');grid.parentElement.before(bars);
const renderBars=i=>{bars.replaceChildren();const vs=fields[i][1],nums=vs.map(v=>typeof v==='number'?v:brNum(v));if(vs.some(v=>!/[0-9]/.test(v)))return;const peak=Math.max(1,...nums.map(Math.abs));ledger.forEach((l,j)=>{const el=qxNode(bars,'div',l.name+'  '+vs[j],'dv-diff');const bar=qxNode(el,'i');bar.style.width=55*Math.abs(nums[j])/peak+'%';if(nums[j]<0)bar.style.background='#ab743a'})};
for(const [label,ids] of [['Todos',[]],['Crescimento',[0,3]],['Clientes',[1]],['Ticket',[2,3]],['CMC',[4,5]]])control(strip,label,()=>{renderBars(ids[0]??0);for(const [i,r] of [...grid.tBodies[0].rows].entries())r.hidden=ids.length&&!ids.includes(i);for(const b of strip.children)b.classList.toggle('on',b.textContent===label)});
 }
 if(forecast!=null&&sales!=null&&ledger.every(l=>l.months[0]?.daily?.every(Number.isFinite))){
 const actual=[],projected=[],hist=[];let a=0,h=0,f=0;
 const estimates=ledger.map(l=>monthEstimate(l.name,l.map,ref,past,l.p.total,l.months[0]));
 for(let i=1;i<=duration;i++){
 const d=plus(ref,i-ref.getDate()),v=sumAll(ledger.map(l=>l.months[0].daily?.[i-1]));
 if(i<=ref.getDate()){a+=v;actual.push(a)}
 const mean=sumAll(estimates.map(e=>e.means[wd(d)]));
 if(mean!=null)h+=mean;else h=NaN;
 hist.push(h);
 if(i===ref.getDate())f=forecast-sumAll(estimates.map(e=>e.future));
 if(i>ref.getDate())f+=mean;
 projected.push(i<ref.getDate()?null:f)
 }
 trend(section,'Vendas acumuladas · realizado, projeção, média histórica por dia da semana',[actual,projected,hist],duration);
 }
const modal=qxNode(section,'dialog',null,'dv-modal');modal.setAttribute('aria-label','Projeção do mês');control(modal,'Fechar ×',()=>modal.close());for(const child of [...section.children])if(child!==modal&&!child.classList.contains('dv-compare'))modal.append(child);

linkPlan(plan,section);
 projection.tabIndex=0;projection.setAttribute('role','button');
 projection.onclick=()=>box.scrollIntoView({block:'center',behavior:'smooth'});
 projection.onkeydown=e=>{if(e.target===projection&&['Enter',' '].includes(e.key)){e.preventDefault();projection.click()}};
 for(const el of [projection,plan])el.querySelector('.qe-info').onclick=e=>e.stopPropagation();
}
function trend(parent,title,sets,n){
 const chart=qxNode(parent,'div',null,'qe-trend'),legend=qxNode(chart,'div');
 const colors=['var(--qook-selected)','var(--qook-chart)','#a47739'];
 const max=Math.max(1,...sets.flat().filter(Number.isFinite));
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 900 132');svg.setAttribute('preserveAspectRatio','none');chart.append(svg);
 const labels=title.split(' · ');qxNode(legend,'b',labels[0]);
 sets.forEach((set,k)=>{
 const label=qxNode(legend,'span','● '+labels[1].split(', ')[k]);label.style.color=colors[k];
 const path=document.createElementNS(svg.namespaceURI,'path');let points='';
 set.forEach((v,i)=>{if(Number.isFinite(v))points+=(i&&Number.isFinite(set[i-1])?'L':'M')+(5+890*i/(n-1))+','+(126-v*119/max)+' '});
 path.setAttribute('d',points);path.style.setProperty('stroke',colors[k],'important');path.style.setProperty('fill','none','important');path.setAttribute('fill','none');path.setAttribute('stroke-width','2.5');path.setAttribute('vector-effect','non-scaling-stroke');if(k)path.setAttribute('stroke-dasharray',k===1?'8 4':'3 4');svg.append(path)
 });
 const out=qxNode(chart,'small',n===12?'Jan — Dez':'01 — '+n);
 svg.onmousemove=e=>{const i=Math.max(0,Math.min(n-1,Math.round((e.clientX-svg.getBoundingClientRect().left)/svg.getBoundingClientRect().width*(n-1))));
 out.textContent=(n===12?'Mês ':'Dia ')+(i+1)+' · '+sets.map((s,k)=>labels[1].split(', ')[k]+' '+fmtCash(s[i])).join(' · ')};
}
function enhance(root,row,box){
 let pin=root.querySelector('.qe-pin');
 if(!pin){
 pin=qxNode(root,'div',null,'qe-pin');
 for(const [label,selector] of [['Filiais','[data-qk-trigger]'],['Data','.qe-date input,.qm-day input']]){
 const b=qxNode(pin,'button',label);b.type='button';b.onclick=()=>{const e=root.querySelector(selector);if(e){e.scrollIntoView({block:'center',behavior:'instant'});e.focus();e.click()}}
 }
 const scroll=()=>{if(!pin.isConnected){window.removeEventListener('scroll',scroll,true);return}pin.hidden=(row._date?.isConnected?row._date:row).getBoundingClientRect().bottom>60};
 listen(window,'scroll',scroll,true);scroll()
 }
const input=(row._date||row).querySelector('input');if(input){const label=(input.value===pt(new Date())?'':'Histórico · ')+input.value;if(pin.lastChild.textContent!==label)pin.lastChild.textContent=label}
const trigger=root.querySelector('[data-qk-trigger]');if(trigger)branchLook(trigger,box,pin);
 for(const h of root.querySelectorAll('.md-card-toolbar-heading-text')){
 const card=h.closest('[data-qk-card]');if(!card)continue;
 const t=h.textContent.trim();
 if(/^Vendas\s*x\s*Compra/i.test(t))card.classList.toggle('qe-cmc',!!card.querySelector('.qm-cmc'));
 if(/^Venda/i.test(t)&&!card.classList.contains('qe-cmc'))card.classList.add('qe-compact');
 if(/^Vendas por hora/i.test(t)){
 const actions=box?.querySelector('.qx-actions');
 if(actions&&box.querySelector('.qf-plot')){
 if(!actions.querySelector('.qe-toggle')){
 const b=qxNode(actions,'button','Média anual','qe-toggle');b.type='button';
 b.onclick=()=>{box._annual=!box._annual;card.classList.toggle('qe-hide',!box._annual);b.textContent=box._annual?'Ocultar média anual':'Média anual';if(box._annual)card.scrollIntoView({block:'center'})}
 }
 card.classList.toggle('qe-hide',!box._annual)
 }else card.classList.remove('qe-hide')
 }
 if(/top\s*10\s+atendente/i.test(t)){
 const table=card.querySelector('table');if(!table)continue;
 const raw=/dia/i.test(t)?row.querySelector('[data-qk-card="sales"]')?.textContent:root.querySelector('.qm-cmc span:nth-child(3) b')?.textContent;
 const parse=x=>Number(x?.match(/[\d.]+,\d\d/)?.[0].replaceAll('.','').replace(',','.'));
 const base=parse(raw);
 for(const r of table.tBodies[0]?.rows||[]){
 if(r.cells.length!==2)continue;
 const v=parse(r.cells[1].textContent),name=r.cells[0];
 if(!Number.isFinite(v)||!base)continue;
 let small=name.querySelector('.qe-share')||qxNode(name,'small',null,'qe-share');
 const share=qxPercent(v,base)+' das vendas';if(small.textContent!==share)small.textContent=share
 }
 if(!card.querySelector('.qe-person'))qxNode(card,'div','Atendimentos e ticket por vendedor indisponíveis neste ranking.','qe-person')
 }
 }
}

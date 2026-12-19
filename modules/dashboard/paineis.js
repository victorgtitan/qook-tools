function qxLayout(){
 const root=document.querySelector('#page_content'),sale=root?.querySelector('[data-qk-card="sales"]'),row=sale?.closest('.uk-grid'),box=root?.querySelector('#qm-forecast');
 if(!row)return;
 qxOrder(root,row,box);enhance(root,row,box);
dvLayout(root,box);
 const mail=[...root.querySelectorAll('[data-qk-welcome] ul')].find(u=>u.textContent.includes('@')&&!u.querySelector('button,input,[data-qk-trigger]')&&u.textContent.length<130);
 if(mail&&!mail.hasAttribute('data-qx-mail'))mail.setAttribute('data-qx-mail','');
 for(const table of root.querySelectorAll('table[data-qk-rank]')){
 const head=table.tHead?.rows[0];if(!head||!table.tBodies.length)continue;
 for(const [i,th] of [...head.cells].entries()){
 if(th.querySelector('a,button')||th.hasAttribute('aria-sort')||!th.textContent.trim())continue;
 th.tabIndex=0;th.style.cursor='pointer';th.title='Ordenar por '+th.textContent.trim();th.setAttribute('aria-sort','none');
 const sort=()=>{
 const desc=th.getAttribute('aria-sort')==='ascending'||(i>0&&th.getAttribute('aria-sort')==='none');
 const body=table.tBodies[0],rows=[...body.rows];
 if(rows.some(r=>r.cells.length!==head.cells.length||/^(total|subtotal)\b/i.test(r.cells[0].textContent.trim())))return;
 const key=r=>r.cells[i].textContent.trim();
 const num=v=>Number(v.replace(/[^\d,-]/g,'').replace(',','.'));
 rows.sort((a,b)=>(desc?-1:1)*(i&&/\d/.test(key(a))&&/\d/.test(key(b))?num(key(a))-num(key(b)):key(a).localeCompare(key(b),'pt-BR')));
 for(const r of rows)body.append(r);
 for(const cell of head.cells)cell.setAttribute('aria-sort',cell===th?(desc?'descending':'ascending'):'none')
 };
 th.addEventListener('click',sort);th.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();sort()}})
 }
 }
}


function refine(){
 if(!document.body.classList.contains('qk-clean'))return;cmc();palette();qForecast();
 const btn=document.querySelector('[data-qk-trigger]');
 const count=document.querySelectorAll('[data-qk-option="yes"]:has(.qk-only)').length;
 if(btn){if(count)btn.dataset.count=count;else delete btn.dataset.count}
 const sale=document.querySelector('[data-qk-card="sales"]');
 const row=sale?.closest('.uk-grid');
 if(row?.children.length===5&&row.children[1].contains(sale)&&row.children[0].querySelector('input'))row.classList.add('qm-day');qxLayout();
 for(const h of document.querySelectorAll('#page_content h1,#page_content h2,#page_content h3,#page_content h4,#page_content h5,#page_content h6,#page_content .md-card-toolbar-heading-text')){
 const name=h.textContent.trim();
 if(!/top\s*10\s+atendente/i.test(name))continue;
 let card=h.parentElement;
 while(card&&!card.querySelector('table')&&!card.matches('#page_content,body'))card=card.parentElement;
 if(!card||card.querySelectorAll('table').length!==1)continue;
 const table=card.querySelector('table');
 if(!/atendente/i.test(table.rows[0]?.cells[0]?.textContent||'')||table.rows[0].cells.length!==2)continue;
 const rows=[...table.rows].slice(1).filter(r=>r.cells.length===2);
 const vals=rows.map(r=>Number(r.cells[1].textContent.replace(/[^\d,-]/g,'').replace(',','.')));
 const max=Math.max(0,...vals.filter(Number.isFinite));
 table.dataset.qkRank='';
 rows.forEach((r,i)=>r.style.setProperty('--qk-width',(max&&vals[i]>0?100*vals[i]/max:0)+'%'));
 h.dataset.qkTitle='Atendentes · '+(/dia/i.test(h.textContent)?'Dia':'Mês')+' ('+rows.length+')';
 }
 for(const hole of document.querySelectorAll('svg .qk-hole')){
 const svg=hole.closest('svg'),card=svg.closest('[data-qk-card]'),head=card?.querySelector('.md-card-toolbar-heading-text');
 if(!head||! /^(grupos de produtos|formas de pagamento)/i.test(head.textContent.trim()))continue;
 const groups=/^grupos/i.test(head.textContent.trim());
 head.classList.toggle("qm-pay",!groups);const host=svg.parentElement;
 const data=[...svg.querySelectorAll('.c3-chart-arc path')].map(p=>p.__data__);
 const prev=host.querySelector('.qm-bars');
 if(!data.length||data.some(d=>d?.data?.id==null||!Number.isFinite(d.value)||d.value<0)){
 host.classList.remove('qm-barview');prev?.remove();head.querySelector('.qm-switch')?.remove();continue}
 const source=data.filter(d=>d.value>0&&!(groups&&/^taxas?\s+operacion(?:al|ais)$/i.test(String(d.data.id).trim()))).sort((a,b)=>b.value-a.value);
  const entries=groups?source.filter(d=>!/^outros?$/i.test(String(d.data.id).trim())):paymentGroups(source);
 const key=JSON.stringify(source.map(d=>[d.data.id,d.value]));
 if(prev?.dataset.key===key)continue;
 prev?.remove();
 const sum=source.reduce((a,d)=>a+d.value,0);
 const money=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const pct=v=>(v/sum).toLocaleString('pt-BR',{style:'percent',minimumFractionDigits:1});
 const box=document.createElement('section');box.className='qm-bars';box.dataset.key=key;
 host.classList.add('qm-barview');host.append(box);
 let toggle=head.querySelector('.qm-switch');
 if(!toggle){
 toggle=document.createElement('select');toggle.className='qm-switch';toggle.setAttribute('aria-label','Visualização de '+head.textContent.trim());
 for(const label of (groups?['Barras','Pareto','Rosca']:['Acumulado','Barras','Pareto','Rosca']))toggle.add(new Option(label,label));
 toggle.value=groups?"Pareto":"Acumulado";toggle.onclick=e=>e.stopPropagation();head.append(toggle);
 }
 const colors=['#24292b','var(--qook-chart)','#e59a32','#6654a3','var(--qook-accent)','#909993','#498b68','#68777e','#918239','#597951','#4f9bad','#986650','var(--qook-text)','#8e789d','#71665b','#85714e','#48544f','#b26751','#617858','#6c587d'];
 function render(){
 const mode=toggle.value;
 box.replaceChildren();box.dataset.mode=mode;
 if(!sum){box.textContent='Sem valores para exibir';return}
 const info=document.createElement('header');
 info.textContent=(groups?'Sem taxas operacionais':'Total dos pagamentos')+' · '+money(sum);
  box.append(info);
 const hidden=groups&&entries.length!==source.length;
 if(hidden){
 const note=document.createElement('small');
 note.textContent='O total inclui Outros ('+pct(source.filter(d=>!entries.includes(d)).reduce((s,d)=>s+d.value,0))+').';
 box.append(note);
 }
 if(!groups&&mode==='Acumulado'){
 const stack=qxNode(box,'section',null,'qp-stack'),track=qxNode(stack,'section',null,'qp-track'),legend=qxNode(stack,'section',null,'qp-list');
 const tones={'Crédito':'var(--qook-selected)','Débito':'var(--qook-chart)','Pix':'#7563a8','Dinheiro':'#ad7131','Outros':'#83999b'};
 for(const [i,item] of entries.entries()){
 const name=String(item.data.id),color=tones[name]||colors[i%colors.length];
 const seg=qxNode(track,'button'),btn=qxNode(legend,'button');
 const desc=name+' · '+money(item.value)+' · '+pct(item.value);
 seg.style.flex=item.value/sum+' 1 0%';seg.style.setProperty('background',color,'important');
 const mark=qxNode(btn,'i');mark.style.setProperty('background',color,'important');
 qxNode(btn,'span',name);qxNode(btn,'strong',money(item.value));qxNode(btn,'b',pct(item.value));
 for(const el of [btn,seg]){el.type='button';el.title=desc;el.setAttribute('aria-label','Detalhar '+desc);
 el.onclick=()=>details(item,el);
 el.onfocus=el.onmouseenter=()=>{seg.classList.add('qp-focus');btn.classList.add('qp-focus')};
 el.onblur=el.onmouseleave=()=>{seg.classList.remove('qp-focus');btn.classList.remove('qp-focus')}}
 }
 return
 }


 let acc=0,stops=[];
 if(mode==='Pareto'){
 const cap=document.createElement('small');cap.textContent='Grupo  ·  Participação  ·  Acumulado';box.append(cap);
 }
 for(const [i,item] of entries.entries()){
 const name=String(item.data.id),value=item.value;
 const line=document.createElement('div'),label=document.createElement('span'),bar=document.createElement('i'),v=document.createElement('b');
 label.textContent=name;qxNode(label,'em',money(value));
 const color=colors[i%colors.length];
 stops.push(color+' '+100*acc/sum+'% '+100*(acc+value)/sum+'%');acc+=value;
 line.style.setProperty('--swatch',color);if(mode==='Pareto'&&acc-value<sum*.5)line.style.background='var(--qook-soft)';
 bar.style.setProperty('--bar',100*value/entries[0].value+'%');
 v.textContent=pct(value);
 line.title=name+' · '+money(value)+' · '+pct(value)+(groups&&/^outros$/i.test(name)?' · Agrupado pelo Cloudfy':'');
  line.append(label,bar,v);
 if(!groups){
 line.tabIndex=0;line.setAttribute('role','button');line.setAttribute('aria-label','Detalhar '+name+' · '+money(value));
 line.onclick=()=>details(item,line);
 line.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();line.click()}};
 }
 if(mode==='Pareto'){
 const cumul=document.createElement('strong');cumul.textContent=pct(acc);line.append(cumul);
 line.style.setProperty('--acc',100*acc/sum+'%');
 if(acc>=sum*.8&&acc-value<sum*.8)line.className='qm-limit';
 }
 box.append(line);
 }
 if(mode==='Rosca'){
 if(hidden)stops.push('var(--qook-edge) '+100*acc/sum+'% 100%');const ring=document.createElement('aside');ring.style.background='conic-gradient('+stops.join(',')+')';
 const total=document.createElement('span');total.textContent=money(sum);ring.append(total);info.after(ring);
 }
 box.scrollTop=0;
 }
 toggle.onchange=render;render();
 }
}

every(refine,1100);

function qxOrder(root,row,box){
 if(!row.classList.contains('qm-day'))return;
 const find=re=>[...root.querySelectorAll('.md-card-toolbar-heading-text')].find(h=>re.test(h.textContent.trim()))?.closest('[data-qk-card]');
 const month=root.querySelector('[data-qk-month]');
 let run=root.querySelector('#qx-month-run');
 if(!run){run=document.createElement('section');run.id='qx-month-run'}
 const source=root.querySelector('[data-qk-commands]');
 let orders=root.querySelector('#qx-orders');
 if(!orders){orders=document.createElement('section');orders.id='qx-orders'}
 const metrics=source?[...source.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(e=>!e.closest('.md-card-toolbar')&&e.textContent.trim()):[];
 const values=metrics.map(e=>e.textContent.trim());
 const ready=values.length===4;
 if(source)source.classList.toggle('qx-order-source',ready);
 orders.hidden=!ready;
 if(ready&&orders._sig!==JSON.stringify(values)){
 orders._sig=JSON.stringify(values);orders.replaceChildren();
 qxNode(orders,'b','Comandas em aberto');
 const grid=qxNode(orders,'div');
 const labels=['Comandas abertas','Valor total em aberto','Qtde. de itens em aberto','Última atualização'];
const openCount=Number(values[0].replaceAll('.','')),openCash=brNum(values[1]);
values.forEach((v,i)=>{if(i===2){qxNode(qxNode(grid,'div','Ticket em aberto'),'strong',fmtCash(openCount>0?openCash/openCount:null));if(Number.isFinite(Number(v)))v=Number(v).toLocaleString('pt-BR')}const cell=qxNode(grid,'div',labels[i]);qxNode(cell,'strong',v)})
 }
 let last=row,changed=false;
 for(const el of [root.querySelector('.qe-head'),orders,box,find(/^Vendas por hora/i),find(/^Vendas\s*x\s*Compra/i),run,month]){
 if(!el||el.contains(row)||row.contains(el)||el===last||el.contains(last)||el.closest('.uk-modal,.md-card-fullscreen'))continue;
 if(last.nextElementSibling!==el){
 const old=el.parentElement;
 last.after(el);changed=true;
 if(old&&old!==row.parentElement&&old!==root&&!old.children.length&&!old.textContent.trim())old.classList.add('qx-vacant')
 }
 if(!el.classList.contains('qx-ordered'))el.classList.add('qx-ordered');
 last=el
 }
 if(changed)requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
 const date=[...row.querySelectorAll('input')].find(e=>/^\d\d\/\d\d\/\d{4}$/.test(e.value))?.value;
 const sold=Number(row.querySelector('[data-qk-card="sales"]')?.textContent.match(/R\$\s*([\d.]+,\d\d)/)?.[1].replaceAll('.','').replace(',','.'));
 if(!date||!Number.isFinite(sold)){run.hidden=true;return}
const ctx=box?._dash?.date===date?box._dash:null, key=[date,sold,revision,ctx?.read?.daily?.length,ctx?.names,ctx?.read?.clients,month?.querySelectorAll("h1,h2,h3,h4,h5,h6").length].join('|');
 const annualCard=find(/^Vendas mensais/i);
 if(annualCard&&!annualCard.querySelector('#qx-quarter')&&typeof qxReadMonth==='function'){
 const checked=qxReadMonth(document,date,sold);
 if(checked?.yearData){
 const ref=qxDate(date,0),q=qxNode(annualCard,'section',null,'qx-metrics');q.id='qx-quarter';
 annualCard.querySelector('.md-card-toolbar')?.after(q);
 const ledger=[{months:qxPeriods(date,date===pt(new Date())).periods.map((m,i)=>({amount:i===0?checked.amount:checked.yearData[ref.getMonth()-i]}))}];
 qxNode(q,'b','Últimos quatro trimestres · meses fechados');
 qxGrid(q,['Trimestre','Meses fechados','Vendas','Média mensal'],quarterRows(ref,date!==pt(new Date()),ledger).map(r=>[r.name,r.label,fmtCash(r.total),fmtCash(r.mean)]));
 }
 }
 if(run._key===key&&!run.hidden)return;
 const data=ctx?.read||qxReadMonth(document,date,sold);
 run.hidden=!data?.daily?.length||data.daily.includes(null);if(run.hidden)return;
 run._key=key;run.replaceChildren();
 const head=qxNode(run,'div',null,'qx-mhead');
 qxNode(head,'b','Vendas acumuladas do mês');qxNode(head,'strong',qxMoney(data.amount));
const live=date===pt(new Date());

const groups=monthGroups(date,data.daily,live);
 const days=data.daily.slice(0,live?-1:undefined);
 head.lastChild.textContent=fmtCash(sumAll(days));head.firstChild.textContent='Vendas acumuladas do mês · dias fechados';

 if(live)qxNode(run,'small','Hoje em andamento · '+fmtCash(sold)+' · Acumulado parcial '+fmtCash(data.amount)+' · Fora dos totais fechados e das médias.');
 if(month){
 const tags=[...month.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(el=>!el.closest('.md-card-toolbar')&&!el.closest('.qm-bars'));
 const amounts=tags.filter(el=>/^\s*R\$/i.test(el.textContent));
 const nums=tags.filter(el=>/^\s*[\d.]+\s*$/.test(el.textContent));
 const adjust=(el,v)=>{if(!el)return;if(live){el.dataset.qpAvg=v;el.style.setProperty('font-size','0px','important');el.setAttribute('aria-label',v+' · dias fechados')}else if(el.hasAttribute('data-qp-avg')){el.style.removeProperty("font-size");delete el.dataset.qpAvg;el.removeAttribute('aria-label')}};

const people=data.dailyClients?.slice(0,days.length)||[];
adjust(amounts[1],fmtCash(avgAll(days)));adjust(amounts[2],sumAll(people)>0?fmtCash(sumAll(days)/sumAll(people)):'—');
for(const el of amounts.slice(3)){
 const label=el.previousElementSibling,zero=brNum(el.textContent)===0;
 if(label&&/^(Vendas a prazo|Recebimentos)\s*:?$/i.test(label.textContent.trim())){label.classList.toggle('dv-zero',zero);el.classList.toggle('dv-zero',zero)}
 else if(el.parentElement.querySelectorAll('h1,h2,h3,h4,h5,h6').length===1&&/recebimentos|vendas a prazo/i.test(el.parentElement.textContent))el.parentElement.classList.toggle('dv-zero',zero)
}
if(amounts[2])amounts[2].title='Ticket em dias fechados';
adjust(nums[1],people.length?Math.round(avgAll(people)).toLocaleString('pt-BR'):'—')
 }
 qxNode(run,'p','Média diária · '+fmtCash(avgAll(days))+'  ·  '+days.length+' dias completos');
 const grid=qxNode(run,'div',null,'qx-weekdays'),peak=Math.max(1,...groups.map(g=>g.mean||0));
 for(const g of groups){
 const column=qxNode(grid,'div');column.style.background='color-mix(in srgb,var(--qook-bright) '+Math.round(50*(g.mean||0)/peak)+'%,var(--qook-canvas))';
 qxNode(column,'b',g.label);
 const line=qxNode(column,'div',null,'qx-wbar');qxNode(line,'i').style.width=100*(g.mean||0)/peak+'%';
qxNode(column,'strong',fmtCash(g.mean));qxNode(column,'small','Total '+fmtCash(g.total));if(g.mean===peak)column.style.boxShadow='inset 0 3px var(--qook-accent)'
 for(const {d,v,complete} of g.list){const e=qxNode(column,'div',null,complete?'qx-day':'qx-day qp-live');const holiday={'01/01':'Ano Novo','21/04':'Tiradentes','01/05':'Dia do Trabalho','07/09':'Independência','12/10':'Aparecida','02/11':'Finados','15/11':'República','20/11':'Consciência Negra','25/12':'Natal'}[pt(d).slice(0,5)];if(holiday){e.title=holiday;e.style.borderBottom='2px dotted #9e763f'}if(!complete)qxNode(e,'small','Em andamento');qxNode(e,'span',String(d.getDate()).padStart(2,'0')+(complete?'':'*'));qxNode(e,'span',v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}))}
 }
 if(live)qxNode(run,'small','* Dia em andamento, fora das médias. Valores em reais.');
}

function branchLook(trigger,box,pin){
 const selection=choicesQ(document);if(!trigger._bpApplied||committed)trigger._bpApplied=committed||selection.names;const current=box?._dash?.ledger?.map(l=>l.name)||committed||(trigger._bpApplied?.length?trigger._bpApplied:selection.names);
 const friendly=s=>s.toLocaleLowerCase('pt-BR').replace(/(^|[ -])([a-zÀ-ÿ])/gi,(_,space,c)=>space+c.toUpperCase());
 const names=current.map(friendly),all=names.join(' + '),label=names.length>1?names.length+' filiais selecionadas':all||'Selecionar filiais';
 const desc=names.length>1?'Consolidado de '+names.length+' filiais · '+names.join(', '):'Filial · '+label;
 if(trigger.dataset.dvLabel!==label)trigger.dataset.dvLabel=label;
 if(trigger.title!==desc){trigger.title=desc;trigger.setAttribute('aria-label',desc+' · Alterar seleção')}
 if(pin.firstChild.textContent!==label)pin.firstChild.textContent=label;
 pin.firstChild.title=desc;
 const column=trigger.closest('[data-qk-welcome] .uk-grid>div');if(column&&column.querySelector('button[data-qk-trigger]')&&!column.querySelector('a[href*="claud"]')){column.style.setProperty('width','min(245px,100%)','important');column.style.setProperty('min-width','min(245px,100%)','important')}
 trigger.style.setProperty('max-width','100%','important');trigger.style.setProperty('width','max-content','important');
 const list=document.querySelector('[data-qk-branch-list]');if(!list)return;
 const k=selection.names.length,n=selection.options.length;
 const title='Selecionar filiais   ·   '+k+' de '+n;
 if(list.dataset.bpTitle!==title)list.dataset.bpTitle=title;
 if(selection.apply){const a=selection.apply;a.setAttribute('aria-label',k===1?'Aplicar 1 filial':'Aplicar '+k+' filiais');a.style.setProperty('background','var(--qook-theme)','important');a.style.setProperty('color','var(--qook-contrast,#fff)','important');a.style.setProperty('border-radius','10px','important')}
 list.style.setProperty('overflow-x','hidden','important');list.style.setProperty('padding-inline','10px','important');list.style.setProperty('box-sizing','border-box','important');
 const popup=list.closest('[data-qk-branch-box]');popup?.style.setProperty('overflow-x','hidden','important');
 for(const a of selection.options){const li=a.closest('li');if(li)li.classList.toggle('bp-active',selection.names.includes(cleanName(a)))}
}


const brNum=v=>Number(String(v).replace(/[^\d,.-]/g,'').replace(/\./g,'').replace(',','.'));

function linkPlan(el,section){
 el.tabIndex=0;el.setAttribute('role','button');el.title='Abrir projeção, médias e meta';el.classList.add('dv-open');
 el.onclick=()=>section.querySelector('dialog')?.showModal();
 el.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();el.click()}}
}
function dvExtract(doc,titles){
 const rank={},pay={};
 for(const h of titles){
 const t=h.textContent.trim(),card=h.closest('.md-card');if(!card)continue;
 if(/^formas de pagamento/i.test(t)){
 const list=[...card.querySelectorAll('.c3-chart-arc path')].map(p=>p.__data__).filter(d=>d?.data?.id&&Number.isFinite(d.value));
 if(list.length){for(const d of paymentGroups(list))pay[d.data.id]=d.value;pay.total=sumAll(list.map(d=>d.value))}
 }
 if(!/top\s*10/i.test(t))continue;
 const person=/atendente/i.test(t),key=(person?'seller':'prod')+(/dia/i.test(t)?'D':'M');
 rank[key]=[...card.querySelectorAll('tbody tr')].map(r=>{
 const c=[...r.cells].map(x=>x.textContent.trim()),n=c[0]?.replace(/\d+(,\d+)?%\s*das vendas.*$/i,'').trim();
 return {n,v:brNum(c.at(-1)),qty:person?null:brNum(c[1])}
 }).filter(r=>r.n&&r.v>0&&!/^(?:total|taxas? (?:de )?(servi[cç]o|entrega|operacion))/i.test(r.n))
 }
 return {rank,pay}
}
function dvRanks(root,dash,host){
 const cards=[...root.querySelectorAll('.md-card-toolbar-heading-text')].filter(h=>/top\s*10/i.test(h.textContent)).map(h=>h.closest('[data-qk-card]')).filter(Boolean);
 const rank=dash.read?.rank;if(!rank||!rank.prodM?.length||!rank.sellerM?.length||!rank.prodD?.length||!rank.sellerD?.length)return;
 const nav=qxNode(host,'div',null,'dv-tabs'),group=qxNode(host,'section',null,'dv-duo');
 const prior=dash.ledger.map(l=>l.months[1]),before=prior.length===1?prior[0]?.rank:null;
 const show=(type,b)=>{
 group.replaceChildren();for(const btn of nav.children)btn.classList.toggle('on',btn===b);
 const pool=type==='P'?before:rank;
 const sum=type==='P'?prior[0].amount:type==='D'?dash.read.sales:dash.read.amount;
 for(const k of ['prod','seller']){
 const product=k==='prod',panel=qxNode(group,'div'),items=pool[k+(type==='D'?'D':'M')]||[],auto=items.filter(r=>!product&&/^PDV$/i.test(r.n)),rows=items.filter(r=>!auto.includes(r)).sort((a,b)=>b.v-a.v).slice(0,10);
 qxNode(panel,'b',(product?'Produtos mais vendidos':'Atendentes')+' · '+rows.length);
 const table=qxGrid(panel,[product?'Produto':'Atendente',...(product?['Qtd.','Preço médio']:[]),'Venda','%'],rows.map(r=>[r.n.replace(/ - UND$/i,''),...(product?[r.qty.toLocaleString('pt-BR'),fmtCash(r.qty>0?r.v/r.qty:null)]:[]),fmtCash(r.v),sum>0?qxPercent(r.v,sum):'—']));
 for(const [i,tr] of [...table.tBodies[0].rows].entries())tr.cells[0].style.background='linear-gradient(to right,var(--qook-tint) '+(100*rows[i].v/rows[0].v)+'%,transparent 0) left bottom/100% 3px no-repeat';
 for(const [j,th] of [...table.tHead.rows[0].cells].entries()){th.tabIndex=0;th.title='Ordenar';th.style.cursor='pointer';th.onclick=()=>{const sign=th._desc?-1:1;th._desc=!th._desc;const body=table.tBodies[0];for(const tr of [...body.rows].sort((a,b)=>sign*(j?brNum(b.cells[j].textContent)-brNum(a.cells[j].textContent):a.cells[j].textContent.localeCompare(b.cells[j].textContent))))body.append(tr)};th.onkeydown=e=>{if(e.key==='Enter')th.click()}}
 if(auto.length)qxNode(panel,'small','PDV separado · '+fmtCash(sumAll(auto.map(r=>r.v))));
 }
 };
 for(const [type,label] of [['D','Dia'],['M','Mês'],['P','Mês anterior']]){
 if(type==='P'&&!(before?.prodM?.length&&before?.sellerM?.length))continue;
 const btn=control(nav,label,()=>{root._rank=type;show(type,btn)});if(type===(root._rank||'D'))show(type,btn)
 }
 if(!group.children.length)nav.firstChild.click();
if(prior.length>1&&prior.every(m=>m?.rank?.prodM?.length&&m?.rank?.sellerM?.length)){
const history=qxNode(host,'details');qxNode(history,'summary','Mês anterior · rankings por filial');for(const [i,m] of prior.entries()){
qxNode(history,'b',dash.ledger[i].name);
const pair=qxNode(history,'section',null,'dv-duo');
for(const k of ['prodM','sellerM'])qxGrid(qxNode(pair,'div'),[k==='prodM'?'Produto':'Atendente','Venda','%'],m.rank[k].filter(r=>!/^PDV$/i.test(r.n)).map(r=>[r.n,fmtCash(r.v),qxPercent(r.v,m.amount)]))
}
}
 qxNode(host,'small','Participação nas vendas do ERP · recorte disponível após retirar taxas e separar PDV.');cards.forEach(c=>c.classList.add('dv-replaced'))
}
function dvWeeks(root,dash,parent){
 const ref=qxDate(dash.date,0),nav=qxNode(parent,'div',null,'dv-tabs');qxNode(nav,'b','Média por dia da semana');
 const chart=qxNode(parent,'div'),weekly=[...root.querySelectorAll('.md-card-toolbar-heading-text')].find(h=>/^Venda média semanal/i.test(h.textContent.trim()))?.closest('[data-qk-card]');
 const annual=Array(7).fill(null);
 for(const bar of weekly?.querySelectorAll('path.c3-bar,circle.c3-circle')||[]){const r=bar.__data__;if(r&&!/client|qtd|quant/i.test(r.id)&&r.index<7)annual[(r.index+6)%7]=r.value}
 const paint=(n,b)=>{
 chart.replaceChildren();for(const btn of nav.querySelectorAll('button'))btn.classList.toggle('on',btn===b);
 const ds=n?completeWindows(dash.date,dash.past,n*7)[0]:[];
 const vals=n?weekNames.map((_,k)=>avgAll(ds.filter(d=>wd(d)===k).map(d=>sumAll(dash.ledger.map(l=>cleanDay(l.map,l.name,d)))))):annual;
 const peak=Math.max(1,...vals.filter(Number.isFinite));if(vals.some(x=>x==null)){qxNode(chart,'small','Histórico incompleto para este período.');return}
 vals.forEach((v,i)=>{const row=qxNode(chart,'div',null,'dv-bar');qxNode(row,'span',weekNames[i]);qxNode(row,'i').style.width=100*v/peak+'%';qxNode(row,'b',fmtCash(v))});
 qxNode(chart,'small',n?pt(ds[0])+' a '+pt(ds.at(-1))+' · semanas completas':'Média anual original do ERP · informativa');
 if(weekly)weekly.classList.add('dv-replaced')
 };
 for(const n of [4,12,0]){if(!n&&annual.includes(null))continue;const b=control(nav,n?n+' semanas':'Ano · ERP',()=>{root._wk=n;paint(n,b)});if(n===(root._wk??4))paint(n,b)}
 if(!chart.children.length)nav.querySelector('button').click()
}

function dvLayout(root,box){
 const ctx=box?._dash,month=root.querySelector('[data-qk-month]'),old=root.querySelector('#dv-extra');
 if(!ctx||!month||!ctx.read?.daily||ctx.read.daily.includes(null)){root.querySelector('.dv-cost')?.remove();old?.remove();root.querySelectorAll('.dv-replaced').forEach(e=>e.classList.remove('dv-replaced'));return}
 if(old?._ctx===ctx)return;
 old?.remove();root.querySelectorAll('.dv-replaced').forEach(e=>e.classList.remove('dv-replaced'));
 const host=qxNode(root,'section',null,'dv-card');host.id='dv-extra';host._ctx=ctx;month.after(host);
 dvRanks(root,ctx,host);
 const duo=qxNode(host,'section',null,'dv-duo'),d=qxNode(duo,'div'),w=qxNode(duo,'div'),data=ctx.read;
 const vals=data.daily,clients=data.dailyClients;
 const source=[...root.querySelectorAll('.md-card-toolbar-heading-text')].find(h=>/^Vendas diárias/i.test(h.textContent.trim()))?.closest('[data-qk-card]');
 qxNode(d,'b','Vendas diárias · ERP');qxNode(d,'small',' Vendas  /  '+(clients?'Clientes em verde  /  ':'')+'Média móvel de 7 dias em tracejado');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 540 210');d.append(svg);
 const el=(tag,props)=>{const x=document.createElementNS(svg.namespaceURI,tag);for(const k in props)x.setAttribute(k,props[k]);svg.append(x);return x};
 const scale=175/Math.max(1,...vals),step=530/vals.length,tip=qxNode(d,'small','Passe o mouse para consultar o dia.'),line=[],cs=[];
 vals.forEach((v,i)=>{
 const dt=plus(qxDate(ctx.date,0),i+1-vals.length),x=5+(i+.5)*step,live=!ctx.past&&i===vals.length-1;
 const col=el('rect',{x:x-step*.36,y:185-v*scale,width:step*.72,height:v*scale,rx:3,fill:live?'var(--qook-muted)':wd(dt)>4?'var(--qook-chart)':'var(--qook-selected)'});
 if(i>=6&&!live)line.push(x+','+(185-avgAll(vals.slice(i-6,i+1))*scale));
 if(clients)cs.push(x+','+(185-175*clients[i]/Math.max(1,...clients)));
 if(vals.length<=18||i%2===0)el('text',{x,y:204,'text-anchor':'middle','font-size':12}).textContent=i+1;
 const pad=el('rect',{x:x-step/2,y:0,width:step,height:185,fill:'transparent',tabindex:0});
 const label=pt(dt)+(live?' · parcial':'')+' · '+fmtCash(v)+(clients?' · '+clients[i]+' clientes · ticket '+fmtCash(clients[i]?v/clients[i]:null):'');
 pad.setAttribute('aria-label',label);pad.onmouseenter=pad.onfocus=()=>tip.textContent=label
 });
 for(const pts of [line,cs])if(pts.length)el('polyline',{points:pts.join(' '),stroke:pts===line?'#b98c4c':'var(--qook-chart)','stroke-width':3,'stroke-dasharray':pts===line?'5 4':'none',fill:'none','pointer-events':'none'});
 if(clients)source?.classList.add('dv-replaced');
 dvWeeks(root,ctx,w);
 const door=root.querySelector('[data-qm-door]');if(door){const fold=qxNode(host,'details');qxNode(fold,'summary','Portaria · registros de clientes');fold.open=!!root._door;fold.ontoggle=()=>{if(fold.isConnected)root._door=fold.open};for(const e of door.querySelectorAll('h1,h2,h3,h4,h5,h6'))if(/pessoas/i.test(e.textContent))qxNode(fold,'p',(fold.children.length===1?'Dia · ':'Mês · ')+e.textContent);if(fold.children.length>1){control(fold,'Ver quadro original',()=>{door.classList.remove('dv-replaced');door.scrollIntoView({block:'center'})});door.classList.add('dv-replaced')}else fold.remove()}
 const cmc=root.querySelector('.qm-cmc');if(cmc){
 cmc.parentElement.querySelector('.dv-cost')?.remove();
 const cost=qxNode(cmc.parentElement,'details',null,'dv-cost');cmc.after(cost);
 const idx=closedIndex(qxDate(ctx.date,0),ctx.past),series=Array.from({length:6},(_,i)=>{const m=idx+i,s=sumAll(ctx.ledger.map(l=>l.months[m]?.amount)),c=sumAll(ctx.ledger.map(l=>l.months[m]?.cost));return {m:qxPeriods(ctx.date,!ctx.past).periods[m].label,v:s>0&&c!=null?100*c/s:null}});
 const avg=avgAll(series.slice(0,3).map(o=>o.v)),pct=v=>v==null?'—':v.toFixed(2).replace('.',',')+'%';
 const label=qxNode(cost,'summary'),input=qxNode(cost,'input'),key='qook.cmc.'+ctx.scope+ctx.names;
 input.type='number';input.min=0;input.max=100;input.step='0.01';input.placeholder='Meta CMC (%)';input.value=localStorage.getItem(key)||'';
 const update=()=>{label.textContent='CMC fechado · '+series[0].m+'  '+pct(series[0].v)+'   /   Média de 3 meses '+pct(avg)+(input.value&&series[0].v!=null?'   /   Meta '+pct(+input.value)+' · desvio '+(series[0].v-input.value).toFixed(2).replace('.',',')+' p.p.':'   /   Histórico e meta')};update();
 control(cost,'Salvar meta local',()=>{if(input.reportValidity()){localStorage.setItem(key,input.value);update()}});
 for(const o of series){const r=qxNode(cost,'div',null,'dv-bar');qxNode(r,'span',o.m);qxNode(r,'i').style.width=Math.min(100,o.v||0)+'%';qxNode(r,'b',pct(o.v))}
 }
}

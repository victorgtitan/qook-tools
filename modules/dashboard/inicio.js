const onHome=()=>location.pathname==='/site/' && /^#\/?(?:\?.*)?$/.test(location.hash);
Qook.screen(onHome,({signal,listen,onExit,every,later,css,identity})=>{

// A linha nativa continua fornecendo a data e as métricas durante a consulta.
function summarySlot(sale){
 const row=sale?.closest('.uk-grid');
 if(row?.children.length!==5||!row.children[1].contains(sale)||!row.children[0].querySelector('input')&&!row._date?.isConnected)return;
 row.classList.add('qm-day');
 let slot=row.nextElementSibling;
 if(!slot?.matches('.qe-head')){
   slot=document.querySelector('#page_content .qe-head')||document.createElement('section');
   slot.className='qe-head qx-ordered';
   row.after(slot);
 }
 if(slot._row!==row){
   slot._row=row;
   pendingSummary(slot,'Conferindo vendas…');
 }
 dockDate(row);syncDaily(slot);
 return slot;
}
function pendingSummary(slot,message){
 if(!slot)return;
 const value=slot._row.children[1]?.textContent.match(/R\$\s*[\d.]+,\d{2}/)?.[0]||'—';
 const key=JSON.stringify([value,message]);
 if(slot.dataset.wait===key)return;
 slot.dataset.wait=key;
 buildSummary(slot,['Vendas do dia','Projeção do dia','Vendas do mês','Projeção mensal','CMC','Desempenho'].map((label,i)=>[label,i?'—':value,i?'':'Valor exibido pela Cloudfy']));
 qxNode(slot,'aside',message,'dv-brief').setAttribute('role','status');
}

function dockDate(row){
 const welcome=document.querySelector('#page_content [data-qk-welcome]>.md-card-content');
 const card=row.children[0].querySelector('input')?.closest('[data-qk-card]')||row._date;
 if(!welcome||!card||(!row._date&&!row.children[0].contains(card))||card===welcome||card.contains(row)||card.contains(welcome))return;
 if(card!==row._date){
   row._date=card;
   row._dateHome=card.parentElement;
 }
 const branch=welcome.querySelector('[data-qk-trigger]')?.closest('.uk-grid > div');
 const target=branch?.parentElement||welcome;
 if(card.parentElement!==target){
   welcome.querySelector('.qe-date')?.remove();
   card.classList.add('qe-date');
   target.insertBefore(card,branch||target.firstChild);
 }
 row.classList.add('qe-docked');
}
onExit(()=>{
 for(const row of document.querySelectorAll('.qe-docked')){
   row._date?.classList.remove('qe-date');
   if(row._dateHome&&row._date)row._dateHome.append(row._date);
   row.classList.remove('qe-docked');
 }
});
function syncDaily(slot){
 const row=slot._row;
 const values=[3,4,2].map(i=>{
   const text=row.children[i]?.textContent||'';
   return (i===3?text.match(/[\d.]+/):text.match(/R\$\s*[\d.]+,\d{2}/))?.[0]||'—';
 });
 slot.querySelectorAll('.qe-facts b').forEach((el,i)=>{
   if(el.textContent!==values[i])el.textContent=values[i];
 });
}
function buildSummary(slot,cards){
 const tips=[
 'Vendas registradas na data selecionada. A comparação semanal considera apenas as horas encerradas nos dois dias.',
 'Estimativa de fechamento com base nas vendas por hora e no histórico. A comparação usa o dia inteiro da semana anterior.',
 'Vendas acumuladas desde o início do mês. A variação compara dois períodos consecutivos de 28 dias fechados.',
 'Estimativa de vendas até o fim do mês, com base no realizado e no histórico dos dias restantes.',
 'Compras divididas pelas vendas do mês encerrado indicado, em percentual.',
 'Variação entre vendas realizadas e esperadas nas horas encerradas. A hora em andamento fica de fora.'
 ];
 const content=document.createDocumentFragment();
 cards.forEach(([label,value,sub],i)=>{
   const card=qxNode(content,'div',null,'qe-stat');
   const title=qxNode(card,'div',label,'qe-label');
   const help=qxNode(title,'span','ⓘ','qe-info');
   help.tabIndex=0;help.setAttribute('aria-label',tips[i]);
   qxNode(help,'span',tips[i]).setAttribute('role','tooltip');
   qxNode(card,'strong',value);
   qxNode(card,'small',sub);
   if(i===0){
     const facts=qxNode(card,'div',null,'qe-facts');
     for(const name of ['Clientes atendidos','Ticket médio','Recebimentos'])qxNode(qxNode(facts,'div',name),'b','—');
   }
 });
 slot.replaceChildren(content);
 syncDaily(slot);
}

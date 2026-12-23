// A tela inicial continua dona dos filtros, permissões e consultas.
Qook.screen(()=>location.pathname==='/site/' && /^(?:#\/?(?:\?.*)?)?$/.test(location.hash),
({onExit,css,every})=>{
  syncQookTheme();
  css(experimentalStyle);
  const currency=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  const valid=n=>n!=null && n!=='' && Number.isFinite(Number(n));
  const money=n=>valid(n)?currency.format(n):'—';
  const escape=v=>String(v??'—').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const tabs=['Visão geral','Vendas','Desempenho','Compras e CMC','Projeções'];
  const empty='<p>Sem dados para a seleção atual.</p>';
  const card=(name,body,width=6)=>`<section style="--span:${width}"><h3>${name}</h3>${body}</section>`;
  const future=(name,desc,width)=>card(name,`<span class="dx-status">Em desenvolvimento</span><p>${desc}</p>`,width);
  const metric=(name,value,note,main=false)=>`<article class="${main?'dx-main':''}">${name}<strong>${escape(value)}</strong><small>${escape(note)}</small></article>`;
  const series=data=>Object.values(data||{}).filter(s=>s?.Tipo==='bar');
  function graph(s){
    const points=(s?.DataY||[]).map((v,i)=>({v,label:s.DataX?.[i]})).filter(p=>valid(p.v));
    if(!points.length)return empty;
    const high=points.reduce((a,b)=>+a.v>=+b.v?a:b);
    const scale=Math.max(1,...points.map(p=>Math.abs(p.v)));
    return `<p>Pico de vendas · <b>${escape(high.label)} · ${money(high.v)}</b></p>
      <div class="dx-bars">${points.map(({v,label},i)=>{
        const tip=escape(label)+' · '+money(v);
        return `<div tabindex="0" aria-label="${tip}" data-tip="${tip}" style="--height:${100*Math.abs(v)/scale}%;--shift:${i<points.length/3?'0%':i>=points.length*2/3?'-100%':'-50%'}">
          <i class="${v<0?'negative':v===high.v?'peak':''}"></i><small>${i%Math.ceil(points.length/7)?'':escape(String(label).replace(/^(\d{2}\/\d{2})\/\d{4}$/, '$1'))}</small></div>`;
      }).join('')}</div>`;
  }
  function breakdown(data){
    const rows=Object.entries(data||{}).map(([name,s])=>[name,(s.DataY||[]).filter(valid).reduce((sum,v)=>sum+Number(v),0)]).sort((a,b)=>b[1]-a[1]);
    const max=Math.max(1,...rows.map(r=>Math.abs(r[1])));
    return rows.length?'<div class="dx-list">'+rows.map(([name,v])=>`<div><span>${escape(name)}</span><b>${money(v)}</b><i style="width:${Math.abs(v)*100/max}%"></i></div>`).join('')+'</div>':empty;
  }
  function ranking(rows,product){
    if(!rows?.length)return empty;
    return '<table><thead><tr><th>'+(product?'Produto</th><th>Qtd.':'Vendedor')+'</th><th>Vendas</th></tr></thead><tbody>'+
      rows.map(r=>`<tr><td>${escape(r.VC_USR)}</td>${product?'<td>'+escape(r.NR_QTDE)+'</td>':''}<td>${money(r.VL_TOT)}</td></tr>`).join('')+'</tbody></table>';
  }
  let tab=0,month=false,original=false,top,dispose;
  function view(s){
    const hours=()=>card('Vendas por hora',graph(series(s.ChartVendaHora).find(v=>v.Color==='orange')),8);
    const daily=()=>card('Vendas por dia',graph(series(s.ChartVendaDiaria)[0]),8);
    const sales=metric('Vendas do dia',s.VL_VNDHJ,'Data de referência',true)+
      metric('Vendas do mês',s.VL_VNDMES,'Média diária · '+(s.VL_VNDMED??'—'))+
      metric('Atendimentos do dia',s.IT_CLIHJ,'No mês · '+(s.IT_CLIMES??'—'))+
      metric('Ticket médio do dia',s.VL_TMEDHJ,'No mês · '+(s.VL_TMEDMES??'—'));
    switch(tab){
      case 0:return sales+hours()+card('Formas de pagamento',breakdown(s.ChartFormaPagamento),4)+
        metric('Recebimentos do dia',s.VL_RECHJ,'No mês · '+(s.VL_RECMES??'—'))+
        metric('Vendas a prazo',s.VL_PRZMES,'Mês de referência')+
        metric('Comandas em aberto',s.IT_CMDABERTAS,'Valor · '+(s.VL_CMDABERTAS??'—'))+
        metric('Itens em aberto',s.IT_ITENS,'Comandas abertas no dia · '+(s.IT_CMDAABERTDIA??'—'));
      case 1:return daily()+card('Grupos de produtos',breakdown(s.ChartGrupoProduto),4)+hours()+
        future('Comparativo de 28 dias','Evolução das vendas frente ao período anterior.',4)+
        future('Mapa de calor','Vendas por horário e dia da semana nas últimas 10 semanas.',12);
      case 2:return '<div class="dx-period"><b>Rankings de vendas</b>'+['Dia','Mês'].map((t,i)=>`<button data-period="${i}" aria-pressed="${+month===i}">${t}</button>`).join('')+'</div>'+
        card('Produtos',ranking(month?s.TotalProd:s.TotalProdDia,true))+card('Vendedores',ranking(month?s.TotalVendedor:s.TotalVendedorDia,false));
      case 3:{
        const data=series(s.ChartCompras);
        const sold=data.find(r=>r.Color==='#7cb342')?.DataY?.[0];
        const bought=data.find(r=>r.Color==='#ffa000')?.DataY?.[0];
        const ratio=valid(bought)&&valid(sold)&&sold>0?(bought/sold).toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:2}):'—';
        return card('Compras em relação às vendas · mês',`<div class="dx-ratio"><strong>${ratio}</strong>Compras ÷ vendas</div><p>O percentual compara os totais do mês. O cálculo de margem exige dados de estoque e custos.</p>`)+
          card('Valores do mês',`<p>Vendas <b>${money(sold)}</b></p><p>Compras <b>${money(bought)}</b></p>`)+
          future('Histórico de CMC','Acompanhe a relação entre compras e vendas ao longo de 13 meses.',12);
      }
      case 4:return future('Projeção do dia','Estimativa de vendas até o fechamento.')+
        future('Projeção do mês','Estimativa de faturamento mensal.')+future('Metas','Progresso e valor restante para atingir a meta.')+
        future('Precisão das projeções','Comparação entre os valores previstos e realizados.');
    }
  }
  function attach(row,s){
    const host=row.parentElement;
    const panel=document.createElement('div');
    panel.className='qdx';
    row.after(panel);
    let frame;
    function render(){
      frame=0;
      const ready=s.DashPermissao&&!s.LoadingChart&&s.VL_VNDHJ!=null;
      host.classList.remove('qdx-active');
      panel.hidden=true;
      if(!ready)return;
      try{
        const body=original?'':view(s);
        panel.innerHTML=`<header><div><small>Qook Dashboard · Experimental</small><h2>${escape([s.CompanyName,s.BranchName].filter(Boolean).join(' · ')||'Resumo da operação')}</h2></div>
          <button data-toggle>${original?'Voltar ao Experimental':'Visão Cloudfy'}</button></header>`+
          (original?'':`<nav>${tabs.map((t,i)=>`<button data-tab="${i}" aria-pressed="${tab===i}">${t}</button>`).join('')}</nav><div class="dx-grid">${body}</div>`);
        panel.hidden=false;
        host.classList.toggle('qdx-active',!original);
      }catch(error){console.error('[Qook Dashboard]',error);}
    }
    panel.onclick=e=>{
      const button=e.target.closest('button');
      if(!button)return;
      if(button.hasAttribute('data-toggle'))original=!original;
      else if(button.hasAttribute('data-period'))month=!!Number(button.dataset.period);
      else tab=Number(button.dataset.tab);
      const key=Object.keys(button.dataset)[0];
      const value=button.dataset[key];
      schedule();
      requestAnimationFrame(()=>panel.querySelector('[data-'+key+'="'+value+'"]')?.focus({preventScroll:true}));
    };
    function schedule(){if(!frame)frame=requestAnimationFrame(render);}
    const unwatch=s.$watchGroup(('LoadingChart DashPermissao RS.DataRef BranchName CompanyName VL_VNDHJ VL_RECHJ IT_CLIHJ VL_TMEDHJ VL_VNDMES VL_VNDMED IT_CLIMES VL_TMEDMES VL_PRZMES VL_RECMES IT_CMDABERTAS VL_CMDABERTAS IT_ITENS IT_CMDAABERTDIA ChartVendaHora ChartVendaDiaria ChartFormaPagamento ChartGrupoProduto ChartCompras TotalProd TotalProdDia TotalVendedor TotalVendedorDia').split(' '),schedule);
    schedule();
    return ()=>{unwatch();cancelAnimationFrame(frame);panel.remove();host.classList.remove('qdx-active');};
  }
  function discover(){
    if(top?.isConnected)return;
    dispose?.(); dispose=top=null;
    const row=document.querySelector('#page_content_inner .home-cards-topo');
    if(!row)return;
    let s=window.angular?.element(row)?.scope?.();
    while(s&&!Object.hasOwn(s,'DashPermissao'))s=s.$parent;
    if(!s?.$watchGroup)return;
    dispose=attach(row,s);top=row;
  }
  onExit(()=>dispose?.());
  every(discover,900);
  discover();
});

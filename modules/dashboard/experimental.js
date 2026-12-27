// A tela inicial continua dona dos filtros, permissões e consultas.
Qook.screen(()=>location.pathname==='/site/' && /^(?:#\/?(?:\?.*)?)?$/.test(location.hash),
({onExit,css,every,signal})=>{
  syncQookTheme();
  css(experimentalStyle);
  const currency=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  const valid=n=>n!=null && n!=='' && Number.isFinite(Number(n));
  const money=n=>valid(n)?currency.format(n):'—';
  const escape=v=>String(v??'—').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const tabs=['Visão geral','Vendas','Compras e CMC','Comparativo de filiais'];
  const empty='<p>Sem dados para a seleção atual.</p>';
  const card=(name,body,width=6)=>`<section style="--span:${width}"><h3>${name}</h3>${body}</section>`;
  const future=(name,desc,width)=>card(name,`<span class="dx-status">Em desenvolvimento</span><p>${desc}</p>`,width);
  const projectionDifference=new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'});
  const metricPair=(title,value,secondaryTitle,secondaryValue,controls='')=>`<span class="dx-metric-pair">
    <span class="dx-metric-head">${escape(title)}</span>
    <span class="dx-metric-head">${escape(secondaryTitle)}${controls}</span>
    <strong>${escape(value)}</strong><strong>${escape(secondaryValue)}</strong>
  </span>`;
  const actualMetric=(title,value,period,main=false,changeLabel='Variação')=>`<article${main?' class="dx-main"':''} data-projection-progress="${period}">
    ${metricPair(title,value,changeLabel,'—')}
    <div class="dx-projection-progress" hidden><progress max="100" aria-label="Avanço da projeção"></progress><small></small></div>
  </article>`;
  function paintActualMetric(card,actual,projected){
    const content=card.querySelector('.dx-projection-progress');
    const change=card.querySelector('.dx-metric-pair>strong:last-child');
    const available=Number.isFinite(actual)&&projected>0;
    content.hidden=!available;
    if(!available){change.textContent='—';return;}
    const ratio=actual/projected;
    const reached=percent.format(ratio);
    const bar=content.querySelector('progress');
    bar.value=Math.min(100,Math.max(0,ratio*100));
    bar.setAttribute('aria-valuetext',reached+' da projeção');
    content.querySelector('small').textContent=reached;
    change.textContent=projectionDifference.format(ratio-1);
  }
  const metric=(name,value,note,main=false)=>`<article${main?' class="dx-main"':''}><div class="dx-metric-head">${name}</div><strong>${escape(value)}</strong>${note?`<small>${escape(note)}</small>`:''}</article>`;
  const series=data=>Object.values(data||{}).filter(s=>s?.Tipo==='bar');
  function chartCeiling(maximum){
    const step=10**(Math.floor(Math.log10(maximum))-1);
    return Math.ceil(maximum/step)*step;
  }
  function chartValues(series){
    const values=new Map();
    (series?.DataY||[]).forEach((value,index)=>{
      const label=String(series.DataX?.[index]??'').trim();
      const match=label.match(/^(\d{1,2})(?:[:/]\d{2}(?::\d{2}|\/\d{4})?|h)?$/i);
      const iso=label.match(/^\d{4}-\d{2}-(\d{2})$/);
      if((match||iso)&&valid(value))values.set(Number((match||iso)[1]),Number(value));
    });
    return values;
  }
  function annualSeries(data){
    return Object.entries(data||{}).find(([key,item])=>
      item?.DataY&&/media|mean|annual|anual/i.test(
        [key,item.Label,item.Name,item.Title,item.Legend,item.Descricao].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'')))?.[1];
  }
  function dashboardDate(s){
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Belem'}).format(new Date());
    const reference=String(s.RS?.DataRef??'').trim()
      .replace(/^(\d{2})\/(\d{2})\/(\d{4})$/,'$3-$2-$1')
      .replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3')
      .replace(/^(\d{4}-\d{2}-\d{2})T.*$/,'$1');
    return /^\d{4}-\d{2}-\d{2}$/.test(reference)?reference:today;
  }
  function chartPoints(s,mode,result,yearly){
    const reference=dashboardDate(s), dateDay=Number(reference.slice(-2));
    const now=new Date(),today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Belem'}).format(now);
    const currentHour=reference===today
      ?Number(new Intl.DateTimeFormat('en-GB',{timeZone:'America/Belem',hour:'2-digit',hourCycle:'h23'}).format(now)):null;
    const nativeHours=series(s.ChartVendaHora);
    const avgHour=annualSeries(s.ChartVendaHora)||
      (nativeHours.length===2?nativeHours.find(v=>v.Color!=='orange'):null);
    const nativeAnnual=chartValues(avgHour), hourly=result?.hourly;
    const hourlyMean=Array.from({length:24},(_,i)=>
      hourly?.annual?.[i]==null?nativeAnnual.get((i+5)%24)??null:hourly.annual[i]/100);
    if(mode==='hour'){
      const native=chartValues(nativeHours.find(v=>v.Color==='orange'));
      return Array.from({length:24},(_,i)=>{
        const hour=(i+5)%24;
        return {label:String(hour).padStart(2,'0')+'h',highlight:hour===currentHour,
          actual:hourly?.actual?hourly.actual[i]/100:native.get(hour)??null,
          forecast:hourly?.forecast?.[i]==null?null:hourly.forecast[i]/100,
          annual:hourlyMean[i]};
      });
    }
    const native=chartValues(series(s.ChartVendaDiaria)[0]);
    const monthly=result?.daily, date=new Date(reference+'T12:00:00Z');
    const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
    return Array.from({length:last},(_,i)=>{
      const day=i+1, forecast=day===dateDay?monthly?.today:monthly?.forecast?.[day-dateDay-1];
      return {label:String(day).padStart(2,'0'),highlight:day===dateDay,
        actual:day<=dateDay?(monthly?.actual?monthly.actual[i]/100:native.get(day)??null):null,
        forecast:forecast==null?null:forecast/100,
        annual:yearly?.[i]??null};
    });
  }
  let dailyGrouping='month';
  function weekdayTotals(points,reference){
    const first=new Date(reference.slice(0,7)+'-01T12:00:00Z').getUTCDay();
    const totals=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(label=>({label,actual:null}));
    points.forEach((point,index)=>{
      const group=totals[(first+6+index)%7];
      if(point.actual!=null)group.actual=(group.actual??0)+point.actual;
      if(point.highlight)group.highlight=true;
    });
    return totals;
  }
  function chartMonth(s,format){
    return new Intl.DateTimeFormat('pt-BR',{month:format,timeZone:'UTC'})
      .format(new Date(dashboardDate(s)+'T12:00:00Z'));
  }
  function salesLabels(reference){
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Belem'}).format(new Date());
    const isToday=!reference||reference===today;
    return {
      day:isToday?'Vendas de hoje até então':'Vendas da data de referência',
      month:isToday?'Vendas do mês até então':'Vendas do mês até a data de referência'
    };
  }
  function chartPoint(label,entries,bars='',detail='',highlight=false){
    const description=[label,detail,...entries.map(([name,value])=>name+' '+money(value))].filter(Boolean).join(' · ');
    return `<div tabindex="0" aria-label="${escape(description)}" data-chart-point>${bars}
      <small${highlight?' class="dx-chart-current"':''}>${escape(label)}</small>
      <div class="dx-chart-tooltip" popover="manual" aria-hidden="true">
        <b>${escape(label)}${detail?` <small>${escape(detail)}</small>`:''}</b>
        <dl>${entries.map(([name,value])=>`<dt>${escape(name)}</dt><dd>${money(value)}</dd>`).join('')}</dl>
      </div></div>`;
  }
  function chartFrame(slots,maximum,plot,variant='',formatTick=money){
    const scale=chartCeiling(maximum);
    const ticks=Array.from({length:5},(_,i)=>`<span style="--level:${i*25}%">${formatTick(scale*i/4)}</span>`).join('');
    return `<div class="dx-chart-window"><div class="dx-chart ${variant}" style="--slots:${slots}"><div class="dx-axis" aria-hidden="true">${ticks}</div><div class="dx-bars">${plot(scale)}</div></div></div>`;
  }
  function graph(points,mode,period,month){
    const hasForecast=points.some(p=>p.forecast!=null);
    const hasAnnual=points.some(p=>p.annual!=null);
    const high=points.reduce((a,b)=>b.actual>0&&(!a||b.actual>a.actual)?b:a,null);
    const maximum=Math.max(1,...points.map(p=>Math.max(Math.abs(p.actual??0)+(p.forecast??0),p.annual??0)));
    const averageLabel='Média do ano';
    return '<div class="dx-chart-meta">'+
      (high?(mode==='hour'?`<p>Pico de vendas · <b>${high.label} · ${money(high.actual)}</b></p>`:''):'<p>Sem vendas registradas para a seleção.</p>')+
      '<div class="dx-chart-legend"><span>Realizado</span>'+
      (hasForecast?`<span class="dx-key-forecast"${period?' title="'+escape(period)+'"':''}>Previsto</span>`:'')+
      (hasAnnual?'<span class="dx-key-annual">'+averageLabel+'</span>':'')+
      '</div></div>'+
      chartFrame(points.length,maximum,scale=>{
    const path=points.map((p,i)=>p.annual==null?'':`${i&&points[i-1].annual!=null?'L':'M'}${i+.5},${100-p.annual*100/scale}`).join(' ');
      return `${points.map(({actual,forecast,annual,label,highlight})=>{
        const actualHeight=100*Math.abs(actual??0)/scale, forecastHeight=100*(forecast??0)/scale;
        const bars=`<i class="dx-realized${actual<0?' negative':mode==='hour'&&high?.label===label?' peak':''}" style="height:${actualHeight}%"></i>
          ${forecastHeight>0?`<i class="dx-forecast-bar" style="bottom:${actualHeight}%;height:${forecastHeight}%"></i>`:''}`;
        return chartPoint(label,mode==='weekday'?[['Total realizado',actual]]:[['Realizado',actual],['Previsto',forecast],[averageLabel,annual]],bars,mode==='day'?month:'',highlight);
      }).join('')}${hasAnnual?`<svg class="dx-annual-line" viewBox="0 0 ${points.length} 100" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" vector-effect="non-scaling-stroke"/></svg>`:''}
      `;
    });
  }
  const paymentLabels=['Dinheiro','Cartão de débito','Cartão de crédito','Pix','Voucher','Pagamento online'];
  function paymentIndex(label){
    const name=label.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
    if(/\b(ONLINE|IFOOD|99\s?FOOD|BRENDI|GOOMER)\b/.test(name))return 5;
    if(/\bPIX\b/.test(name))return 3;
    if(/\b(VOUCHER|VALE)\b/.test(name))return 4;
    if(/\bDINHEIRO\b/.test(name))return 0;
    if(/\bDEBITO\b/.test(name))return 1;
    if(/\bCREDITO\b/.test(name)&&!/CREDITO (DE CLIENTE|LOJA)/.test(name))return 2;
    return -1;
  }
  function payments(data){
    const groups=paymentLabels.map(label=>({label,total:0,parts:[]}));
    groups.push({label:'Outras formas registradas',total:0,parts:[]});
    for(const [name,values] of Object.entries(data||{})){
      const subgroups=new Map();
      let total=0;
      for(const [index,value] of (values.DataY||[]).entries()){
        if(!valid(value))continue;
        total+=Number(value);
        const label=String(values.DataX?.[index]??name).trim()||name;
        subgroups.set(label,(subgroups.get(label)||0)+Number(value));
      }
      if(!subgroups.size)continue;
      const index=paymentIndex(name);
      const group=groups[index<0?groups.length-1:index];
      group.total+=total;
      group.parts.push({name,total,subgroups});
    }
    return {groups};
  }
  const percent=new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1});
  function barRow(label,value,total,max,{index,quantity,position}={}){
    const share=Number.isFinite(value)&&total>0?percent.format(value/total):'—';
    const width=Number.isFinite(value)?Math.abs(value)*100/max:0;
    const units=quantity?'<small>'+escape(quantity)+'</small>':'';
    const content='<span class="dx-bar-label">'+position+'. '+escape(label)+' '+units+'</span>'+
      '<span class="dx-bar-total"><small aria-label="Participação: '+share+'">'+share+'</small><b>'+money(value)+'</b></span>'+
      '<i aria-hidden="true" style="width:'+width+'%"></i>';
    return index===undefined?'<div>'+content+'</div>':'<button type="button" data-payment="'+index+'">'+content+'</button>';
  }
  function paymentSummary({groups}){
    const rows=groups.map((group,index)=>({...group,index})).filter(row=>row.total!==0).sort((a,b)=>b.total-a.total);
    if(!rows.length)return empty;
    const total=rows.reduce((sum,row)=>sum+row.total,0);
    const max=Math.max(1,...rows.map(row=>Math.abs(row.total)));
    return '<div class="dx-bar-list">'+rows.map((row,index)=>barRow(row.label,row.total,total,max,{index:row.index,position:index+1})).join('')+'</div>';
  }
  function paymentDetail(group){
    return `<div class="dx-detail">
      <button type="button" data-payment-back>‹ Voltar à visão geral</button>
      <section><h3>${group.label}</h3><strong>${group.parts.length?money(group.total):'—'}</strong>
      ${group.parts.length?group.parts.map(({name,total,subgroups})=>
        `<details open><summary><span>${escape(name)}</span><b>${money(total)}</b></summary>
        ${[...subgroups].filter(([label])=>label!==name||subgroups.size>1).map(([label,value])=>
          `<div><span>${escape(label)}</span><b>${money(value)}</b></div>`).join('')}</details>`).join(''):empty}
      </section></div>`;
  }
  function salesNumber(value){
    if(typeof value==='number')return value;
    const clean=String(value??'').replace(/[^\d,.-]/g,'');
    return Number(clean.includes(',')?clean.replace(/\./g,'').replace(',','.'):clean);
  }
  function ranking(rows,product,total){
    if(!rows?.length)return empty;
    const ranked=rows.map(row=>({row,value:valid(row.VL_TOT)?salesNumber(row.VL_TOT):NaN}))
      .sort((a,b)=>(Number.isFinite(b.value)?b.value:-Infinity)-(Number.isFinite(a.value)?a.value:-Infinity));
    const max=Math.max(1,...ranked.map(item=>item.value).filter(Number.isFinite).map(Math.abs));
    return '<div class="dx-bar-list">'+ranked.map(({row,value},index)=>{
      const name=String(row.VC_USR??'—');
      const unit=product?name.match(/\s*[-–—]\s*(UND|KG)\s*$/i):null;
      const label=unit?name.slice(0,unit.index):name;
      const quantity=product&&valid(row.NR_QTDE)
        ?String(row.NR_QTDE)+(unit?(unit[1].toUpperCase()==='UND'?' und.':' kg'):''):'';
      return barRow(label,value,total,max,{quantity,position:index+1});
    }).join('')+'</div>';
  }
  const rankingLabels=['Produtos','Grupo de produtos','Vendedores'];
  function rankingCard(s){
    const groups=Object.entries(s.ChartGrupoProduto||{}).flatMap(([name,series])=>{
      const values=(series?.DataY||[]).filter(valid);
      return values.length?[{VC_USR:name,VL_TOT:values.reduce((sum,value)=>sum+Number(value),0)}]:[];
    });
    const total=salesNumber(month?s.VL_VNDMES:s.VL_VNDHJ);
    const switches=(labels,key,selected)=>labels.map((label,i)=>
      '<button type="button" data-'+key+'="'+i+'" aria-pressed="'+(i===selected)+'"'+
      (key==='period'&&i===0&&rankSlide===1?' disabled':'')+'>'+label+'</button>').join('');
    return card('Ranking de vendas',
      '<div class="dx-rank-controls"><div role="group" aria-label="Ranking">'+switches(rankingLabels,'rank',rankSlide)+
      '</div><div role="group" aria-label="Período">'+switches(['Dia','Mês'],'period',Number(month))+
      '</div></div><div class="dx-rank-track" tabindex="0" aria-label="Rankings com rolagem horizontal">'+
      [
        ranking(month?s.TotalProd:s.TotalProdDia,true,total),
        ranking(groups,false,salesNumber(s.VL_VNDMES)),
        ranking(month?s.TotalVendedor:s.TotalVendedorDia,false,total)
      ].map((body,index)=>'<div class="dx-rank-slide" tabindex="0" role="region" aria-label="'+rankingLabels[index]+'">'+body+'</div>').join('')+
      '</div>',4);
  }
  let rankSlide=0;
  let tab=0,month=false,clientsMonth=false,original=false,payment=null,top,dispose;
  function clientsCard(s){
    const controls=`<span class="dx-clients-period" role="group" aria-label="Período de clientes atendidos">
      ${['Dia','Mês'].map((label,i)=>`<button type="button" data-clients-period="${i}" aria-pressed="${i===Number(clientsMonth)}">${label}</button>`).join('')}
    </span>`;
    return `<article class="dx-clients">${metricPair(
      'Clientes atendidos',clientsMonth?s.IT_CLIMES:s.IT_CLIHJ,
      'Ticket médio',clientsMonth?s.VL_TMEDMES:s.VL_TMEDHJ,controls
    )}</article>`;
  }
  function purchaseRatio(chart){
    const data=series(chart);
    const sold=data.find(r=>r.Color==='#7cb342')?.DataY?.[0];
    const bought=data.find(r=>r.Color==='#ffa000')?.DataY?.[0];
    const ratio=valid(bought)&&valid(sold)&&sold>0?(bought/sold).toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:2}):'—';
    return {sold,bought,ratio};
  }
  function valueSwap(primary,secondary,description,tag='span'){
    return `<${tag} class="dx-channel-swap">
      <span class="dx-channel-percent" aria-hidden="true">${primary}</span>
      <span class="dx-channel-amount" aria-hidden="true">${secondary}</span>
      <span class="dx-channel-label">${escape(description)}</span>
    </${tag}>`;
  }
  function channelCard({groups}){
    const delivery=groups.find(group=>group.label==='Pagamento online').total;
    const total=groups.reduce((sum,group)=>sum+group.total,0);
    const presencial=total-delivery;
    const available=total>0&&delivery>=0&&presencial>=0;
    const share=available?delivery/total:0;
    const table='<svg class="dx-channel-icon" xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="6.5" rx="10" ry="3.5" fill="currentColor"/><path d="M12 9v8m0 0c-3.8 0-6 2-6 4m6-4c3.8 0 6 2 6 4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>', bike='<svg class="dx-channel-icon" xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="17.5" r="3.4"/><circle cx="19" cy="17.5" r="3.4"/><path d="m19 17.5-4.5-11h3M5 17.5h7l3-6H8l-3 6M6 10h4"/></g><path fill="currentColor" d="M10 10h5l1 3-4 3H8z"/></svg>';
    const swap=(label,ratio,total,icon)=>{
      const ratioText=available?percent.format(ratio):'—';
      const amountText=available?money(total):'—';
      return `<div class="dx-channel-value"><span class="dx-channel-name">${icon}${label}</span>${valueSwap(ratioText,amountText,label+' '+ratioText+' · '+amountText,'strong')}</div>`
    };
    return `<article class="dx-channels"${available?' tabindex="0"':''}><div class="dx-metric-head">Presencial vs Delivery</div>
      <div class="dx-client-metrics">${swap('Presencial',1-share,presencial,table)}${swap('Delivery',share,delivery,bike)}</div>
      ${available?`<div class="dx-channel-bar" aria-hidden="true"><i style="width:${share*100}%"></i></div>`:''}
    </article>`;
  }
  function animatedPeriod(value,previous){
    return '<span class="dx-chart-month'+(previous&&previous!==value?' dx-period-changing':'')+'">'+
      (previous&&previous!==value?'<span aria-hidden="true">'+escape(previous)+'</span>':'')+
      '<span>'+escape(value)+'</span></span>';
  }
  function createPurchases(signal){
    const {decode,shift,name,exportDailySales,exportDailyPurchases}=experimentalForecast;
    const pct=value=>value==null?'–':percent.format(value);
    const sum=values=>[...values].reduce((total,value)=>total+value,0);
    const ratio=(bought,sold)=>sold>0?bought/sold:null;
    const delta=(value,prior)=>prior>0?new Intl.NumberFormat('pt-BR',{style:'percent',signDisplay:'exceptZero',maximumFractionDigits:1}).format(value/prior-1):'–';
    const pp=(value,prior)=>value==null||prior==null?'–':
      new Intl.NumberFormat('pt-BR',{signDisplay:'exceptZero',maximumFractionDigits:1}).format((value-prior)*100)+' p.p.';
    let key='',cacheKey='',ready=null,pending=null,mode='accumulated',sort='label',descending=false;
    const node=document.createElement('div');
    const formatDate=iso=>iso.split('-').reverse().join('/');
    function ranges(reference){
      const from=reference.slice(0,7)+'-01', priorEnd=shift(from,-1);
      return {from,to:reference,priorFrom:priorEnd.slice(0,7)+'-01',
        priorTo:priorEnd.slice(0,8)+String(Math.min(+reference.slice(-2),+priorEnd.slice(-2))).padStart(2,'0')};
    }
    function draw(){
      const {rows,range}=ready;
      const totals={};
      for(const field of ['bought','sold','priorBought','priorSold'])totals[field]=sum(rows.map(row=>row[field]));
      const cmc=ratio(totals.bought,totals.sold), prior=ratio(totals.priorBought,totals.priorSold);
      let accBought=0,accSold=0;
      const days=[];
      for(let day=range.from;day<=range.to;day=shift(day,1)){
        const bought=sum(rows.map(row=>row.purchases.get(day)??0)),sold=sum(rows.map(row=>row.sales.get(day)??0));
        accBought+=bought;accSold+=sold;
        days.push({day,bought,sold,value:mode==='daily'?ratio(bought,sold):ratio(accBought,accSold)});
      }
      const graph=chartFrame(days.length,Math.max(1,...days.map(day=>Math.abs(day.value??0)*100)),scale=>days.map(({day,value})=>
        '<div tabindex="0" aria-label="'+formatDate(day)+' • CMC '+pct(value)+'" title="'+formatDate(day)+' • CMC '+pct(value)+'">'+
        (value==null?'':'<i class="dx-realized'+(value<0?' negative':'')+'" style="height:'+Math.abs(value)*10000/scale+'%"></i>')+
        '<small>'+day.slice(-2)+'</small></div>').join(''),'dx-purchases-chart',value=>pct(value/100));
      const amounts=chartFrame(days.length,Math.max(1,...days.map(day=>day.bought/100)),scale=>days.map(({day,bought,sold})=>
        chartPoint(day.slice(-2),[['Compras',bought/100],['Vendas',sold/100]],
          '<i class="dx-realized'+(bought<0?' negative':'')+'" style="height:'+Math.min(100,Math.abs(bought)/scale)+'%"></i>',formatDate(day))).join(''));
      const suppliers=new Map();
      for(const row of rows)for(const [label,value] of row.suppliers)suppliers.set(label,(suppliers.get(label)??0)+value);
      const largest=[...suppliers].sort((a,b)=>b[1]-a[1]).slice(0,8);
      const maximum=Math.max(1,...largest.map(([,value])=>value));
      const supplierList=largest.length?'<div class="dx-bar-list">'+largest.map(([label,value])=>
        '<div><span>'+escape(label)+'</span><span class="dx-bar-total"><b>'+money(value/100)+'</b><small>'+
        pct(totals.bought>0?value/totals.bought:null)+'</small></span><i aria-hidden="true" style="width:'+
        Math.max(0,value/maximum*100)+'%"></i></div>').join('')+'</div>':'<p>Sem fornecedores no período.</p>';
      const columns=[['label','Filial'],['bought','Compras'],['sold','Vendas'],['cmc','CMC'],['change','Variação']];
      const display=[...rows].sort((a,b)=>{
        const x=a[sort],y=b[sort];
        if(x==null||y==null)return Number(x==null)-Number(y==null);
        return (descending?-1:1)*(typeof x==='string'?x.localeCompare(y,'pt-BR'):x-y);
      });
      const line=(label,bought,sold,rate,old)=>'<tr><td>'+escape(label)+'</td><td>'+money(bought/100)+
        '</td><td>'+money(sold/100)+'</td><td>'+pct(rate)+'</td><td>'+pp(rate,old)+'</td></tr>';
      const table='<div class="dx-compare-scroll"><table><thead><tr>'+columns.map(([field,label])=>
        '<th scope="col"'+(field===sort?' aria-sort="'+(descending?'descending':'ascending')+'"':'')+
        '><button type="button" data-cmc-sort="'+field+'">'+label+'</button></th>').join('')+
        '</tr></thead><tbody>'+display.map(row=>line(row.label,row.bought,row.sold,row.cmc,row.priorCmc)).join('')+
        '</tbody><tfoot>'+line('Total',totals.bought,totals.sold,cmc,prior)+'</tfoot></table></div>';
      const metric=(label,value,change,main=false)=>'<article style="--span:4"'+(main?' class="dx-main"':'')+
        '><div class="dx-metric-head">'+label+'</div><strong>'+value+'</strong><small>'+change+' vs. período anterior</small></article>';
      node.innerHTML='<p class="dx-period">'+formatDate(range.from)+' a '+formatDate(range.to)+
        ' · Comparação '+formatDate(range.priorFrom)+' a '+formatDate(range.priorTo)+'</p><div class="dx-grid">'+
        metric('CMC',pct(cmc),pp(cmc,prior),true)+metric('Compras',money(totals.bought/100),delta(totals.bought,totals.priorBought))+
        metric('Vendas',money(totals.sold/100),delta(totals.sold,totals.priorSold))+
        card('Evolução do CMC','<div class="dx-day-switch" role="group" aria-label="Evolução do CMC">'+
          ['accumulated','daily'].map((value,index)=>'<button type="button" data-cmc-mode="'+value+'" aria-pressed="'+(mode===value)+'">'+
          ['Acumulado','Diário'][index]+'</button>').join('')+'</div>'+graph,12)+
        card('CMC por filial',table,12)+card('Compras por dia',amounts,8)+
        card('Principais fornecedores','<p>'+suppliers.size.toLocaleString('pt-BR')+' fornecedores · '+
          sum(rows.map(row=>row.documents)).toLocaleString('pt-BR')+' lançamentos de compra</p>'+supplierList,4)+'</div>'+
        '<p>CMC = compras ÷ vendas. Compras pelo total do relatório sintético da Cloudfy. Esse relatório não identifica transferências e devoluções separadamente.</p>';
    }
    node.addEventListener('click',event=>{
      const button=event.target.closest('button');
      const {cmcMode,cmcSort}=button?.dataset??{};
      if(cmcMode)mode=cmcMode;
      else if(cmcSort){descending=sort===cmcSort?!descending:cmcSort!=='label';sort=cmcSort;}
      else return;
      draw();
      node.querySelector(cmcMode?'[data-cmc-mode="'+cmcMode+'"]':'[data-cmc-sort="'+cmcSort+'"]')?.focus();
    });
    async function show(reference,labels){
      const injector=window.angular?.element(document.body).injector();
      const user=injector?.get('FacAppParameter').getUser();
      const company=user?.CompanyBranch;
      const next=JSON.stringify([user?.UserNr,company?.CompanyNumber,company?.BranchNumber,reference,labels]);
      if(next===cacheKey&&ready){key=next;pending=null;draw();return;}
      if(next===key&&pending)return;
      key=next;
      node.innerHTML='<p role="status">Consultando compras e vendas na Cloudfy…</p>';
      const request={};pending=request;
      const live=()=>!signal.aborted&&pending===request;
      try{
        if(company?.CompanyNumber==null||user.UserNr==null)throw Error('Sessão indisponível.');
        const api=injector.get('FacNodeHttp'),socket=injector.get('FacNodeWs');
        const all=decode(await api.Post('QueryApi',{Query:'site/Corp/QueryGetFilial',
          QueryParameter:{Transacao:'H02SF0130B'}},false,undefined,20000));
        const chosen=labels.length?labels.map(label=>all.filter(row=>name(row.ad002_vc_filial??'')===name(label))):
          [all.filter(row=>String(row.ad002_nr_filial)===String(company.BranchNumber))];
        if(chosen.some(matches=>matches.length!==1))throw Error('Seleção de filiais indisponível para compras.');
        const range=ranges(reference),rows=[];
        for(const [branch] of chosen){
          if(!live())return;
          const code=String(branch.ad002_nr_filial);
          if(!/^\d+$/.test(code))throw Error('Código de filial inválido.');
          const read=(from,to)=>Promise.all([exportDailyPurchases(socket,code,from,to,signal),exportDailySales(socket,code,from,to,signal)]);
          const [{days:purchases,suppliers,documents},sales]=await read(range.from,range.to);
          if(!live())return;
          const [{days:previousPurchases},previousSales]=await read(range.priorFrom,range.priorTo);
          const bought=sum(purchases.values()),sold=sum(sales.values()),priorBought=sum(previousPurchases.values()),priorSold=sum(previousSales.values());
          const cmc=ratio(bought,sold),priorCmc=ratio(priorBought,priorSold);
          rows.push({label:branch.ad002_vc_filial,purchases,sales,suppliers,documents,bought,sold,priorBought,priorSold,cmc,priorCmc,
            change:cmc==null||priorCmc==null?null:cmc-priorCmc});
        }
        if(live()){ready={rows,range};cacheKey=next;draw();}
      }catch(error){
        if(live())node.textContent='Não foi possível consultar Compras e CMC. '+(error?.message||'Tente abrir a aba novamente.');
      }finally{if(live())pending=null;}
    }
    return {node,show};
  }

  function view(s,period,previous){
    const hours=(width=8)=>card('Vendas por hora '+animatedPeriod(period.year,previous?.year),'<div data-sales-chart="hour"></div>',width);
    const daily=()=>card('Vendas por dia '+animatedPeriod(period.month,previous?.month),'<div class="dx-day-switch" role="group" aria-label="Agrupar vendas por"><button type="button" data-day-group="month">Dia do mês</button><button type="button" data-day-group="weekday">Dia da semana</button></div><div data-sales-chart="day"></div>',8);
    const {day:dayLabel,month:monthLabel}=salesLabels(dashboardDate(s));
    const paymentGroups=payments(s.ChartFormaPagamento);
    const cmc=purchaseRatio(s.ChartCompras);
    const sales=actualMetric(dayLabel,s.VL_VNDHJ,'day',true)+
      `<article data-forecast="day">${metricPair('Projeção de vendas do dia','—','Até','—')}</article>`+
      clientsCard(s)+
      `<article class="dx-cmc"><button type="button" data-cmc>
        ${metricPair('Compras do mês',money(cmc.bought),'CMC',cmc.ratio)}
        ${cmc.ratio==='—'?'':`<progress max="100" value="${Math.max(0,Math.min(100,cmc.bought/cmc.sold*100))}"
          aria-label="Compras sobre vendas" aria-valuetext="${cmc.ratio} das vendas de ${money(cmc.sold)}"
          title="Compras ${money(cmc.bought)} · Vendas ${money(cmc.sold)}"></progress>`}
      </button></article>`+
      actualMetric(monthLabel,s.VL_VNDMES,'month')+
      `<article data-forecast="month">${metricPair('Projeção de vendas do mês','—','Até','—')}</article>`+
      `<article>${metricPair('Comandas em aberto',s.IT_CMDABERTAS,'Valor em aberto',s.VL_CMDABERTAS)}</article>`+channelCard(paymentGroups);
    switch(tab){
      case 0:return sales+daily()+card('Formas de pagamento',paymentSummary(paymentGroups),4)+hours()+rankingCard(s);
      case 1:return hours(12)+
        future('Comparativo de 28 dias','Evolução das vendas frente ao período anterior.',4)+
        future('Mapa de calor','Vendas por horário e dia da semana nas últimas 10 semanas.',12);
      case 2:return '<div data-purchases style="grid-column:1/-1"></div>';
    }
  }
  const branchLabel=link=>link.textContent.replace(/[\ue000-\uf8ff]/g,'').trim();
  function branchChecked(link){
    const input=link.control||link.closest('li')?.querySelector('input[type=checkbox]')||link.querySelector('input[type=checkbox]');
    if(input)return input.checked;
    const aria=link.querySelector('[aria-checked]')||link.closest('[aria-checked]');
    if(aria)return aria.getAttribute('aria-checked')==='true';
    const mark=link.querySelector('.icheckbox_md,.uk-checkbox,.icheckbox');
    if(mark)return mark.classList.contains('checked');
    const icon=link.querySelector('i,.material-icons');
    if(icon&&/[\ue5ca\ue834]|^check$/.test(icon.textContent.trim())){
      const style=getComputedStyle(icon);
      return style.visibility!=='hidden'&&style.opacity!=='0'&&style.display!=='none';
    }
    return false;
  }
  function mountBranches(native,slot,onSelection,draft,onApply){
    const buttons=new Map();
    let popup;
    const makeButton=(name,action)=>{
      if(!buttons.has(name)){
        const button=document.createElement('button');
        button.type='button';
        buttons.set(name,button);
      }
      const button=buttons.get(name);
      button.onclick=action;
      return button;
    };
    const toggle=link=>(link.querySelector('.iCheck-helper,ins,input[type=checkbox],label,.icheckbox_md')||link).click();
    function render(){
      const page=native.closest('#page_content')||document;
      const all=[...page.querySelectorAll('a,label')].find(item=>/^todas\s+as\s+filiais$/i.test(branchLabel(item)));
      const findApply=container=>Array.from(container?.querySelectorAll('a,button,input[type=button],input[type=submit]')||[])
        .find(item=>/^aplicar$/i.test(item.value||branchLabel(item)));
      const dropdown=all?.closest('.uk-dropdown,.dropdown-menu')||all?.closest('.uk-dropdown-scrollable');
      const list=all?.closest('ul');
      const menu=[dropdown,list,list?.parentElement,native].find(container=>container?.contains(all)&&findApply(container));
      if(!menu)return;
      const apply=findApply(menu);
      const choices=[...(list||menu).querySelectorAll('li > a,label')].filter(item=>item!==all&&item!==apply&&
        !item.contains(all)&&!item.contains(apply)&&!item.matches('a label')&&branchLabel(item)&&
        !!(item.control||item.querySelector('input,.iCheck-helper,.icheckbox_md,[aria-checked],i,.material-icons')||item.closest('li')?.querySelector('input[type=checkbox]')||/[\ue5ca\ue834\ue835]/.test(item.textContent)));
      if(!apply||!choices.length)return;
      if(menu!==popup){
        popup?.classList.remove('dx-native-picker');
        popup=menu;
        popup.classList.add('dx-native-picker');
        if(!native.contains(popup))observer.observe(popup,{subtree:true,childList:true,attributes:true,characterData:true});
      }
      const select=selected=>{
        if(slot.closest('[aria-busy=true]'))return;
        for(const link of selected)if(!branchChecked(link))toggle(link);
        for(const link of choices)if(!selected.includes(link)&&branchChecked(link))toggle(link);
        apply.click();
        render();
      };
      const current=choices.filter(branchChecked).map(branchLabel);
      onSelection(current);
      let desired;
      if(draft){
        draft.names??=new Set(choices.map(branchLabel));
        const branches=choices.map((link,index)=>{
          const name=branchLabel(link);
          const button=makeButton(index,event=>{
            if(event.ctrlKey||event.metaKey){
              if(draft.names.has(name))draft.names.delete(name);
              else draft.names.add(name);
            }else draft.names=new Set([name]);
            render();
          });
          button.textContent=name;
          button.setAttribute('aria-pressed',String(draft.names.has(name)));
          return button;
        });
        const allSelected=choices.every(link=>draft.names.has(branchLabel(link)));
        const every=makeButton('all',()=>{
          draft.names=new Set(allSelected?[]:choices.map(branchLabel));
          render();
        });
        every.className='dx-all-branches';
        every.textContent='Todas';
        every.setAttribute('aria-pressed',String(allSelected));
        const applyButton=makeButton('apply',()=>onApply([...draft.names]));
        applyButton.className='dx-compare-apply';
        applyButton.textContent='Aplicar';
        applyButton.disabled=!draft.names.size;
        desired=[...branches,every,applyButton];
      }else{
        const allSelected=choices.every(branchChecked);
        const branches=choices.map((link,index)=>{
          const button=makeButton(index,()=>select([link]));
          button.textContent=branchLabel(link);
          button.setAttribute('aria-pressed',String(!allSelected&&branchChecked(link)));
          return button;
        });
        const every=makeButton('all',()=>select(choices));
        every.className='dx-all-branches';
        every.textContent='Todas';
        every.setAttribute('aria-pressed',String(allSelected));
        desired=[...branches,every];
      }
      for(const child of [...slot.children])if(!desired.includes(child))child.remove();
      desired.forEach((child,index)=>{
        if(slot.children[index]!==child)slot.insertBefore(child,slot.children[index]||null);
      });
    }
    const observer=new MutationObserver(render);
    observer.observe(native,{subtree:true,childList:true,attributes:true,characterData:true});
    native.hidden=true;
    const refresh=setInterval(render,600);
    render();
    return ()=>{
      observer.disconnect();
      clearInterval(refresh);
      popup?.classList.remove('dx-native-picker');
      native.hidden=false;
    };
  }
  function attach(row,s){
    const host=row.parentElement;
    const panel=document.createElement('div');
    panel.className='qdx';
    panel.hidden=true;
    row.after(panel);
    const page=host.parentElement;
    const date=row.firstElementChild;
    const welcome=[...page.children].find(child=>child.querySelector('[ng-bind="User.UserEmail"]'));
    const controls=[
      [date,'date'],
      [welcome?.querySelector('.home-dash-seletor-filiais'),'branches'],
      [welcome?.querySelector('.home-cloudia-btn-width'),'ai']
    ].filter(([control])=>control).map(([control,slot])=>{
      const marker=document.createComment('qook-'+slot);
      control.before(marker);
      return {control,slot,marker};
    });
    let releaseBranches;
    const restore=()=>{
      releaseBranches?.();
      releaseBranches=null;
      controls.forEach(({control,marker})=>{
        control.classList.remove('dx-native-ai');
        marker.after(control);
      });
    };
    let frame,focusSelector,forecastValue=null,forecastStatus='Calculando…';
    let projectionRevision=0,projectionSnapshot='',wasLoading=false;
    let branchLabels=controls.some(control=>control.slot==='branches')?null:[];
    let yearly=null,yearlyKey='';
    const drawCharts=()=>{
      const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Belem'}).format(new Date());
      for(const chart of panel.querySelectorAll('[data-sales-chart]')){
        const mode=chart.dataset.salesChart;
        const projection=dashboardDate(s)===today?forecastValue:null;
        const points=chartPoints(s,mode,projection,yearly);
        const weekly=mode==='day'&&dailyGrouping==='weekday';
        chart.innerHTML=graph(weekly?weekdayTotals(points,dashboardDate(s)):points,weekly?'weekday':mode,projection?.period,chartMonth(s,'short'));
        if(mode==='day')for(const button of chart.previousElementSibling.querySelectorAll('[data-day-group]')){
          button.setAttribute('aria-pressed',String(button.dataset.dayGroup===dailyGrouping));
        }
      }
    };
    const paintForecast=(result=forecastValue,status=forecastStatus)=>{
      forecastValue=result;
      forecastStatus=status;
      drawCharts();
      for(const card of panel.querySelectorAll('[data-forecast]')){
        const value=result?.[card.dataset.forecast];
        card.querySelector('strong').textContent=value==null?'—':money(value/100);
        const cutoff=card.querySelector('strong:last-child');
        cutoff.textContent=value==null?'—':card.dataset.forecast==='month'
          ?dashboardDate(s).slice(-2):result.cutoff?.replace(':','h')??'—';
        card.title=value==null?status:result.period||'';
      }
      for(const card of panel.querySelectorAll('[data-projection-progress]')){
        if(card.closest('.dx-compare'))continue;
        const period=card.dataset.projectionProgress;
        const projected=result?.[period];
        const raw=period==='day'?s.VL_VNDHJ:s.VL_VNDMES;
        const actual=raw==null||String(raw).trim()===''?NaN:salesNumber(raw)*100;
        paintActualMetric(card,actual,projected);
      }
    };
    const forecast=experimentalForecast.create(signal,paintForecast);
    const refreshForecast=()=>{
      if(original||tab!==0||payment!==null||panel.hidden||!row.isConnected||
        !s.DashPermissao||s.LoadingChart||branchLabels===null)return;
      if(branchLabels.length===0&&controls.some(control=>control.slot==='branches')){
        paintForecast(null,'Selecione uma filial');
        return;
      }
      const reference=dashboardDate(s);
      const key=JSON.stringify([reference.slice(0,4),branchLabels,new Date().toISOString().slice(0,10)]);
      if(key!==yearlyKey){
        yearlyKey=key;
        yearly=null;
        drawCharts();
        experimentalForecast.annual(reference,branchLabels).then(result=>{
          if(signal.aborted||yearlyKey!==key||!panel.isConnected)return;
          yearly=result;
          drawCharts();
        }).catch(error=>{
          if(!signal.aborted&&yearlyKey===key)console.warn('[Qook Média anual]',error.message);
        });
      }
      forecast.refresh(s.RS?.DataRef,branchLabels,projectionRevision,projectionSnapshot);
    };
    const loading=document.createElement('div');
    loading.className='dx-loading';
    loading.setAttribute('role','status');
    loading.textContent='Atualizando dados…';
    const comparison=branchComparison.create(signal,{chartFrame,chartPoint,card,metricPair,actualMetric,paintActualMetric,salesLabels,valueSwap});
    const purchases=createPurchases(signal);
    const refreshPurchases=()=>{
      const slot=panel.querySelector('[data-purchases]');
      if(!slot||s.LoadingChart||branchLabels===null)return;
      if(!branchLabels.length&&controls.some(control=>control.slot==='branches')){
        slot.textContent='Selecione uma filial.';
        return;
      }
      if(purchases.node.parentNode!==slot)slot.append(purchases.node);
      void purchases.show(dashboardDate(s),branchLabels);
    };
    const compareDraft={names:null,applied:[]};
    const refreshComparison=()=>{
      if(tab===3&&!original&&!panel.hidden&&!s.LoadingChart&&branchLabels!==null){
        comparison.show(dashboardDate(s),compareDraft.applied);
      }
    };
    let previousPeriod,previousTab=null;
    function render(){
      frame=0;
      if(tab!==3){compareDraft.names=null;compareDraft.applied=[];}
      if(!original&&s.DashPermissao&&(s.LoadingChart||s.VL_VNDHJ==null)){
        if(!panel.hidden&&host.classList.contains('qdx-active')){
          panel.setAttribute('aria-busy','true');
          if(!loading.isConnected)panel.append(loading);
        }
        return;
      }
      panel.removeAttribute('aria-busy');
      loading.remove();
      restore();
      welcome?.classList.remove('dx-hide');
      host.classList.remove('qdx-active');
      panel.hidden=true;
      if(!s.DashPermissao)return;
      try{
        const period={month:chartMonth(s,'long'),year:dashboardDate(s).slice(0,4)};
        const direction=previousTab===null||previousTab===tab?'':tab>previousTab?' next':' prev';
        const body=original?'':payment===null
          ?`<div class="dx-tab-content${direction}">${tab===3?'<div data-branch-comparison></div>':`<div class="dx-grid">${view(s,period,previousPeriod)}</div>`}</div>`
          :paymentDetail(payments(s.ChartFormaPagamento).groups[payment]);
        if(!original&&payment===null){previousTab=tab;previousPeriod=period;}
        panel.innerHTML=`<header><div><button type="button" class="dx-dashboard-audit-link" data-dashboard-audit title="Abrir auditor">QOOK DASHBOARD</button><h2>${escape([s.CompanyName,s.BranchName].filter(Boolean).join(' · ')||'Resumo da operação')}</h2></div>
          <div class="dx-controls">${original?'':'<div data-slot="date"></div><div data-slot="ai"></div>'}
          <button data-toggle>${original?'Voltar ao Experimental':'Visão Cloudfy'}</button></div></header>`+
          (original?'':`<div class="dx-branches" role="group" aria-label="Filiais"></div><div data-slot="branches"></div><nav>${tabs.map((t,i)=>`<button data-tab="${i}" aria-pressed="${tab===i&&payment===null}">${t}</button>`).join('')}</nav>${body}`);
        if(!original){
          for(const {control,slot} of controls){
            const target=panel.querySelector('[data-slot="'+slot+'"]');
            target.append(control);
            if(slot==='branches')releaseBranches=mountBranches(control,panel.querySelector('.dx-branches'),labels=>{
              if(JSON.stringify(branchLabels)===JSON.stringify(labels))return;
              branchLabels=labels;
              forecast.invalidate();
              refreshForecast();
              refreshComparison();
              refreshPurchases();
            },tab===3?compareDraft:null,labels=>{
              compareDraft.applied=labels;
              refreshComparison();
            });
            if(slot==='ai'){
              const action=control.matches('button,a[ng-click],.md-btn')?control:control.querySelector('button,a[ng-click],.md-btn');
              if(action){
                const button=document.createElement('button');
                button.type='button';
                button.className='dx-ai';
                button.textContent='Pergunte para a Claud.IA';
                button.addEventListener('click',()=>action.click());
                target.append(button);
                control.classList.add('dx-native-ai');
              }
            }
          }
          welcome?.classList.add('dx-hide');
          host.classList.add('qdx-active');
        }
        panel.hidden=false;
        refreshPurchases();
        const comparisonSlot=panel.querySelector('[data-branch-comparison]');
        if(comparisonSlot){
          comparisonSlot.append(comparison.node);
          refreshComparison();
        }
        const nav=panel.querySelector('nav'), activeTab=nav?.querySelector('[aria-pressed="true"]');
        if(activeTab&&nav.scrollWidth>nav.clientWidth){
          const x=activeTab.getBoundingClientRect().left-nav.getBoundingClientRect().left+nav.scrollLeft;
          nav.scrollTo({left:Math.max(0,x-(nav.clientWidth-activeTab.offsetWidth)/2),
            behavior:direction&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'});
        }
        paintForecast();
        refreshForecast();
        const track=panel.querySelector('.dx-rank-track');
        if(track){
          track.scrollLeft=rankSlide*track.clientWidth;
          track.addEventListener('scrollend',()=>{
            if(!track.clientWidth)return;
            setRank(Math.round(track.scrollLeft/track.clientWidth));
          });
        }
        if(focusSelector)panel.querySelector(focusSelector)?.focus({preventScroll:true});
        focusSelector=null;
      }catch(error){restore();welcome?.classList.remove('dx-hide');host.classList.remove('qdx-active');console.error('[Qook Dashboard]',error);}
    }
    function setRank(index){
      rankSlide=index;
      const day=panel.querySelector('[data-period="0"]');
      if(day)day.disabled=index===1;
      if(index===1&&!month){
        month=true;
        focusSelector='[data-rank="1"]';
        schedule();
      }
      panel.querySelectorAll('[data-rank]').forEach(button=>
        button.setAttribute('aria-pressed',String(Number(button.dataset.rank)===index)));
    }
    let activeTip;
    function hideChartTip(){
      if(activeTip?.matches(':popover-open'))activeTip.hidePopover();
      activeTip=null;
    }
    function showChartTip(point){
      const tip=point.querySelector('.dx-chart-tooltip');
      if(!tip?.showPopover||tip===activeTip)return;
      hideChartTip();
      tip.showPopover();
      activeTip=tip;
      const slot=point.getBoundingClientRect(), box=tip.getBoundingClientRect();
      tip.style.left=Math.max(8,Math.min(innerWidth-box.width-8,slot.left+(slot.width-box.width)/2))+'px';
      tip.style.top=Math.max(8,slot.top-box.height-12)+'px';
    }
    panel.addEventListener('pointerover',event=>{
      const point=event.target.closest('[data-chart-point]');
      if(point&&event.pointerType!=='touch')showChartTip(point);
    });
    panel.addEventListener('pointerout',event=>{
      const point=event.target.closest('[data-chart-point]');
      if(point&&!point.contains(event.relatedTarget))hideChartTip();
    });
    panel.addEventListener('focusin',event=>{
      if(event.target.matches('[data-chart-point]:focus-visible'))showChartTip(event.target);
    });
    panel.addEventListener('focusout',hideChartTip);
    window.addEventListener('scroll',hideChartTip,true);
    window.addEventListener('resize',hideChartTip);
    panel.addEventListener('mousedown',event=>{
      if(event.target.closest('.dx-bars'))event.preventDefault();
    });
    panel.onclick=e=>{
      const button=e.target.closest('button');
      if(button?.hasAttribute('data-dashboard-audit')){comparison.openAudit();return;}
      if(!button||button.closest('[data-slot]')||panel.hasAttribute('aria-busy')&&!button.hasAttribute('data-toggle'))return;
      const {dataset}=button;
      if(dataset.dayGroup){dailyGrouping=dataset.dayGroup;drawCharts();return;}
      if('toggle' in dataset){original=!original;if(original)forecast.invalidate();syncNativeLoading();focusSelector='[data-toggle]';}
      else if('rank' in dataset){
        const track=panel.querySelector('.dx-rank-track');
        const index=Number(dataset.rank);
        if(index===1&&!month){
          setRank(index);
          return;
        }
        setRank(index);
        track.scrollTo({left:index*track.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
        return;
      }
      else if('clientsPeriod' in dataset){
        clientsMonth=dataset.clientsPeriod==='1';
        focusSelector=`[data-clients-period="${dataset.clientsPeriod}"]`;
      }
      else if('cmc' in dataset){tab=tabs.indexOf('Compras e CMC');focusSelector=`[data-tab="${tab}"]`;}
      else if('period' in dataset){month=!!Number(dataset.period);focusSelector=`[data-period="${dataset.period}"]`;}
      else if('payment' in dataset){payment=Number(dataset.payment);focusSelector='[data-payment-back]';}
      else if('paymentBack' in dataset){focusSelector=`[data-payment="${payment}"]`;payment=null;}
      else if('tab' in dataset){tab=Number(dataset.tab);payment=null;focusSelector=`[data-tab="${tab}"]`;}
      else return;
      schedule();
    };
    function schedule(){if(!frame)frame=requestAnimationFrame(render);}
    const unwatch=s.$watchGroup(('LoadingChart DashPermissao RS.DataRef BranchName CompanyName VL_VNDHJ IT_CLIHJ VL_TMEDHJ VL_VNDMES VL_VNDMED IT_CLIMES VL_TMEDMES IT_CMDABERTAS VL_CMDABERTAS ChartVendaHora ChartVendaDiaria ChartFormaPagamento ChartGrupoProduto ChartCompras TotalProd TotalProdDia TotalVendedor TotalVendedorDia').split(' '),()=>{
      if(s.LoadingChart)wasLoading=true;
      else{
        const hourly=series(s.ChartVendaHora).find(item=>item.Color==='orange');
        const snapshot=JSON.stringify([s.RS?.DataRef,s.BranchName,s.CompanyName,s.VL_VNDHJ,s.VL_VNDMES,hourly?.DataX,hourly?.DataY]);
        if(wasLoading||snapshot!==projectionSnapshot)projectionRevision++;
        wasLoading=false;
        projectionSnapshot=snapshot;
      }
      schedule();
    });
    schedule();
    return ()=>{comparison.closeAudit();hideChartTip();window.removeEventListener('scroll',hideChartTip,true);window.removeEventListener('resize',hideChartTip);
      unwatch();forecast.invalidate();cancelAnimationFrame(frame);restore();controls.forEach(({marker})=>marker.remove());panel.remove();welcome?.classList.remove('dx-hide');host.classList.remove('qdx-active');};
  }
  let nativeRoot,nativeObserver;
  function syncNativeLoading(){
    if(!nativeRoot)return;
    nativeRoot.classList.toggle('dx-experimental-view',!original);
    if(original)return;
    const isLoading=text=>/^carregando dashboards\s*(?:\.{3}|…)?$/i.test(text.trim());
    const walker=document.createTreeWalker(nativeRoot,NodeFilter.SHOW_TEXT);
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      if(!isLoading(node.nodeValue))continue;
      let box=node.parentElement;
      if(box.closest('.qdx,script,style'))continue;
      while(box.parentElement!==nativeRoot&&!box.parentElement.querySelector('.qdx,.home-cards-topo')&&
        isLoading(box.parentElement.textContent))box=box.parentElement;
      box.classList.add('dx-native-loading');
    }
  }
  function releaseNativeLoading(){
    nativeObserver?.disconnect();
    nativeRoot?.classList.remove('dx-experimental-view');
    nativeRoot?.querySelectorAll('.dx-native-loading').forEach(box=>box.classList.remove('dx-native-loading'));
    nativeRoot=null;
  }
  function discover(){
    const root=document.querySelector('#page_content_inner');
    if(root!==nativeRoot){
      releaseNativeLoading();
      if(root){
        nativeRoot=root;
        nativeObserver=new MutationObserver(records=>{
          if(records.some(record=>!record.target.parentElement?.closest('.qdx')&&!record.target.closest?.('.qdx')))syncNativeLoading();
        });
        nativeObserver.observe(root,{subtree:true,childList:true,characterData:true});
        syncNativeLoading();
      }
    }
    if(top?.isConnected)return;
    dispose?.(); dispose=top=null;
    const row=document.querySelector('#page_content_inner .home-cards-topo');
    if(!row)return;
    let s=window.angular?.element(row)?.scope?.();
    while(s&&!Object.hasOwn(s,'DashPermissao'))s=s.$parent;
    if(!s?.$watchGroup)return;
    dispose=attach(row,s);top=row;
  }
  onExit(()=>{dispose?.();releaseNativeLoading();});
  every(discover,900);
  discover();
});

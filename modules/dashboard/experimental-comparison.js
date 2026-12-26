const branchComparison=(()=>{
  const {decode,shift,name,exportHistory,exportDailySales}=experimentalForecast;
  const brl=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  const pct=new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1});
  const signed=new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'});
  const short=new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1});
  const weekdays=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
  const palette=['#216fbb','#7953b4','#007f78','#ad5a16','#507922','#aa447c','#436781','#785632'];
  const money=value=>value==null?'—':brl.format(value/100);
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const add=values=>values.reduce((total,value)=>total+value,0);
  const variation=(current,prior)=>current!=null&&prior>0?(current-prior)/prior:null;
  const dateLabel=date=>date.split('-').reverse().join('/');
  const dateRange=(de,ate)=>dateLabel(de)+' a '+dateLabel(ate);
  const average=values=>values.length?add(values)/values.length:null;
  const hourLabel=index=>String((index+5)%24).padStart(2,'0')+'h';

  function period(reference){
    const de=reference.slice(0,7)+'-01', priorEnd=shift(de,-1);
    const ate=reference;
    const day=String(Math.min(Number(reference.slice(-2)),Number(priorEnd.slice(-2)))).padStart(2,'0');
    return {de,ate,priorFrom:priorEnd.slice(0,7)+'-01',priorTo:priorEnd.slice(0,8)+day};
  }

  function hourlyAverage(days){
    const buckets=Array.from({length:24},()=>[]);
    for(const values of Object.values(days)){
      const first=values.findIndex(value=>value!==0);
      const last=values.findLastIndex(value=>value!==0);
      for(let i=first;i>=0&&i<=last;i++)buckets[i].push(values[i]);
    }
    return buckets.map(average);
  }

  function summarize(branches,days,range){
    return branches.map((branch,index)=>{
      const byDate=days.get(branch.code)??new Map();
      const current=[...byDate].filter(([date])=>date>=range.de&&date<=range.ate);
      const prior=[...byDate].filter(([date])=>date>=range.priorFrom&&date<=range.priorTo);
      const byWeekday=Array.from({length:7},()=>[]);
      for(const [date,value] of current){
        const weekday=(new Date(date+'T12:00:00Z').getUTCDay()+6)%7;
        byWeekday[weekday].push(value);
      }
      const sales=current.length?add(current.map(([,v])=>v)):null;
      const previous=prior.length?add(prior.map(([,v])=>v)):null;
      return {...branch,color:palette[index%palette.length],sales,previous,change:variation(sales,previous),weekly:byWeekday.map(average)};
    }).sort((a,b)=>(b.sales??-Infinity)-(a.sales??-Infinity));
  }

  const empty='<p class="dx-compare-empty">Sem dados para o período selecionado.</p>';
  const legend=rows=>'<div class="dx-compare-legend">'+rows.map(row=>
    '<span style="--branch:'+row.color+'">'+escape(row.label)+'</span>').join('')+'</div>';
  function salesBars(rows){
    const known=rows.filter(row=>row.sales!=null||row.previous!=null);
    if(!known.length)return empty;
    const max=Math.max(1,...known.flatMap(row=>[row.sales??0,row.previous??0]));
    const bar=(value,style)=>value==null?'—':'<i class="'+style+'" style="width:'+Math.max(0,value/max*100)+'%"></i>';
    return '<div class="dx-compare-key"><span>Atual</span><span>Anterior</span></div>'+
      known.map(row=>'<div class="dx-compare-sales"><b>'+escape(row.label)+'</b><div><span>'+bar(row.sales,'current')+'</span><span>'+bar(row.previous,'prior')+'</span></div>'+
        '<div><b>'+money(row.sales)+'</b><small>'+money(row.previous)+'</small></div></div>').join('');
  }
  function shareChart(rows,total){
    const nonnegative=rows.filter(row=>row.sales>0);
    if(total<=0||!nonnegative.length||rows.some(row=>row.sales<0))return empty;
    let edge=0;
    const segments=nonnegative.map(row=>{
      const start=edge;edge+=row.sales/total*100;
      return row.color+' '+start+'% '+edge+'%';
    }).join(',');
    return '<div class="dx-compare-share"><div role="img" aria-label="Participação no faturamento" class="dx-compare-donut" style="background:conic-gradient('+segments+')"><b>'+
      escape(short.format(total/100))+'</b></div><ol>'+nonnegative.map(row=>
        '<li style="--branch:'+row.color+'"><span>'+escape(row.label)+'</span><b>'+pct.format(row.sales/total)+'</b></li>').join('')+'</ol></div>';
  }
  function changeChart(rows){
    const sorted=rows.filter(row=>row.change!=null).sort((a,b)=>b.change-a.change);
    if(!sorted.length)return empty;
    const max=Math.max(.01,...sorted.map(row=>Math.abs(row.change)));
    return sorted.map(row=>'<div class="dx-compare-change"><b>'+escape(row.label)+'</b><i style="--size:'+
      Math.abs(row.change)/max*100+'%;--bar:'+(row.change<0?'#ae4848':'#248366')+'"></i><span>'+signed.format(row.change)+'</span></div>').join('');
  }
  function ranking(rows,total){
    const valid=rows.filter(row=>row.sales!=null);
    if(!valid.length)return empty;
    return '<div class="dx-compare-scroll"><table><thead><tr><th scope="col">Filial</th><th scope="col">Vendas</th><th scope="col">Anterior</th><th scope="col">Variação</th><th scope="col">Participação</th></tr></thead><tbody>'+
      valid.map((row,index)=>'<tr><th scope="row">'+(index+1)+'. '+escape(row.label)+'</th><td>'+money(row.sales)+'</td><td>'+
        money(row.previous)+'</td><td>'+(row.change==null?'—':signed.format(row.change))+'</td><td>'+
        (total>0?pct.format(row.sales/total):'—')+'</td></tr>').join('')+'</tbody></table></div>';
  }
  const reais=cents=>cents==null?null:cents/100;

  function weeklyChart(rows,{chartFrame,chartPoint}){
    const maximum=Math.max(0,...rows.flatMap(row=>row.weekly.map(value=>Math.abs(reais(value)??0))));
    if(!maximum)return empty;
    return legend(rows)+chartFrame(7,maximum,scale=>weekdays.map((day,index)=>{
      const values=rows.map(row=>[row.label,reais(row.weekly[index]),row.color]);
      const bars='<div class="dx-compare-group">'+values.map(([,value,color])=>
        '<i style="height:'+Math.max(0,(value??0)/scale*100)+'%;background:'+color+'"></i>').join('')+'</div>';
      return chartPoint(day,values.map(([label,value])=>[label,value]),bars);
    }).join(''),'dx-comparison-week');
  }

  function hourChart(rows,hours,{chartFrame,chartPoint}){
    const curves=rows.map(row=>({...row,values:hourlyAverage(hours[row.code]??{}).map(reais)}))
      .filter(row=>row.values.some(value=>value!==null));
    const maximum=Math.max(0,...curves.flatMap(row=>row.values.map(value=>Math.abs(value??0))));
    if(!maximum)return empty;
    return legend(curves)+chartFrame(24,maximum,scale=>{
      const y=value=>100-Math.max(0,value/scale)*100;
      const lines=curves.map(row=>{
        const path=row.values.map((value,i)=>value==null?'':(i&&row.values[i-1]!=null?'L':'M')+(i+.5)+','+y(value)).join(' ');
        return '<path style="stroke:'+row.color+'!important;fill:none" vector-effect="non-scaling-stroke" stroke-width="2" d="'+path+'"/>';
      }).join('');
      const points=Array.from({length:24},(_,i)=>chartPoint(hourLabel(i),curves.map(row=>[row.label,row.values[i]]))).join('');
      return points+'<svg class="dx-annual-line" viewBox="0 0 24 100" preserveAspectRatio="none" aria-hidden="true">'+lines+'</svg>';
    },'dx-comparison-hour');
  }

  function create(signal,ui){
    const {card,metric,metricPair,salesLabels}=ui;
    const node=document.createElement('div');
    node.className='dx-compare';
    const reports=new Map(), hoursCache=new Map();
    const dialog=document.createElement('dialog');
    dialog.className='dx-dashboard-audit';
    dialog.setAttribute('aria-label','Auditor Qook Dashboard');
    let companyKey='',revision=0,initialized=false,requested='',latest,reload,audit=null;
    const events=[];

    function renderAudit(){
      const detail=audit?'<p><b>Data de referência:</b> '+dateLabel(audit.reference)+
        ' · <b>Atual:</b> '+dateRange(audit.range.de,audit.range.ate)+
        ' · <b>Anterior:</b> '+dateRange(audit.range.priorFrom,audit.range.priorTo)+'</p>'+
        '<p>Fonte: Resumo de Vendas por Dia (XLSX).</p>'+
        '<div class="dx-audit-table"><table><thead><tr><th>Filial</th><th>Atual</th><th>Anterior</th></tr></thead><tbody>'+
        audit.rows.map(row=>'<tr><th scope="row">'+escape(row.label)+' <small>#'+escape(row.code)+'</small></th>'+
          row.stats.map(cell=>'<td><b>'+money(cell.sales)+'</b><small>'+escape(cell.status)+'</small></td>').join('')+
        '</tr>').join('')+'</tbody></table></div><p>'+
        audit.current+' de '+audit.rows.length+' filiais têm dados nos dois períodos.</p>':
        '<p>Abra o Comparativo de filiais e aguarde uma consulta para ver o detalhamento.</p>';
      dialog.innerHTML='<header><h2>Auditor · Qook Dashboard</h2><form method="dialog"><button type="submit">Fechar</button></form></header>'+
        detail+'<h3>Log de consultas</h3><ul>'+events.map(entry=>'<li>'+escape(entry)+'</li>').join('')+'</ul>';
    }

    function log(message){
      events.unshift(new Date().toLocaleTimeString('pt-BR')+' · '+message);
      if(events.length>30)events.pop();
      if(dialog.open)renderAudit();
    }
    function openAudit(){
      if(!dialog.isConnected)document.body.append(dialog);
      renderAudit();
      if(!dialog.open)dialog.showModal();
    }
    function closeAudit(){dialog.remove();}
    function show(reference,labels){
      latest={reference,labels};
      const injector=window.angular?.element(document.body).injector();
      const user=injector?.get('FacAppParameter').getUser();
      const company=user?.CompanyBranch?.CompanyNumber;
      if(company==null||user.UserNr==null){node.textContent='Empresa indisponível.';return;}
      const key=user.UserNr+'/'+company;
      if(initialized&&key===companyKey){void reload?.();return;}
      if(companyKey&&companyKey!==key){audit=null;events.length=0;}
      companyKey=key;initialized=true;revision++;requested='';reload=null;reports.clear();hoursCache.clear();
      node.textContent='Consultando filiais…';

      const api=injector.get('FacNodeHttp'), socket=injector.get('FacNodeWs');
      const query=(Query,QueryParameter)=>api.Post('QueryApi',{Query,QueryParameter},false,undefined,60000).then(decode);
      query('site/Corp/QueryGetFilial',{Transacao:'H02SF0104D'}).then(rows=>{
        if(signal.aborted||companyKey!==key)return;
        const branches=rows.map(row=>({code:String(row.ad002_nr_filial??'').trim(),label:String(row.ad002_vc_filial??'').trim()}))
          .filter(branch=>/^\d+$/.test(branch.code)&&branch.label);
        if(!branches.length){node.textContent='Nenhuma filial disponível para o relatório.';return;}
        node.innerHTML='<p role="status" class="dx-compare-status"></p><div class="dx-compare-results"></div>';
        const status=node.querySelector('.dx-compare-status'), results=node.querySelector('.dx-compare-results');
        async function load(){
          const {reference,labels}=latest;
          const range=period(reference),{de,ate}=range;
          const selected=new Set(labels.map(name));
          const chosen=selected.size?branches.filter(branch=>selected.has(name(branch.label)))
            :branches.filter(branch=>branch.code===String(user.CompanyBranch.BranchNumber));
          const signature=JSON.stringify([de,ate,reference,chosen.map(b=>b.code),[...selected]]);
          if(signature===requested)return;
          requested=signature;
          const id=++revision, active=()=>id===revision&&!signal.aborted&&companyKey===key;
          audit=null;
          if(!de||de>ate||!chosen.length||selected.size&&chosen.length!==selected.size){
            status.textContent=de>ate?'Data de referência indisponível.':
              'Selecione as filiais para o comparativo.';
            results.replaceChildren();
            log(status.textContent);
            return;
          }
          const hoursKey=de+'|'+ate+'|'+chosen.map(b=>b.code).join(',');
          log('Comparativo · '+dateRange(de,ate)+' · '+chosen.length+' filiais');
          status.textContent='Consultando resumo de vendas…';
          results.replaceChildren();

          try{
            const windows=[[de,ate],[range.priorFrom,range.priorTo]];
            const audited=chosen.map(branch=>({...branch,stats:[]}));
            const days=new Map(chosen.map(branch=>[branch.code,new Map()]));
            const jobs=audited.flatMap(branch=>windows.map(([from,to],index)=>({branch,from,to,index})));
            let next=0, failures=0;
            async function worker(){
              while(active()&&next<jobs.length){
                const {branch,from,to,index}=jobs[next++];
                const key=branch.code+'|'+from+'|'+to;
                const label='Resumo diário XLSX · '+branch.label+' · '+dateRange(from,to);
                let request=reports.get(key);
                const cached=Boolean(request);
                if(!request){
                  request=exportDailySales(socket,branch.code,from,to,signal);
                  reports.set(key,request);
                  request.catch(()=>{if(reports.get(key)===request)reports.delete(key);});
                }
                try{
                  const exported=await request;
                  if(!active())return;
                  for(const [date,value] of exported)days.get(branch.code).set(date,value);
                  const sales=exported.size?add([...exported.values()]):null;
                  const status=exported.size?exported.size+' dias · '+(cached?'cache':'XLSX recebido'):'Sem dados';
                  branch.stats[index]={sales,status};
                  log(label+' · '+status);
                }catch(error){
                  if(!active())return;
                  failures++;
                  branch.stats[index]={sales:null,status:'Falha na consulta'};
                  log(label+' · falha · '+(error?.message??'erro desconhecido'));
                }
              }
            }
            await Promise.all(Array.from({length:Math.min(3,jobs.length)},worker));
            if(!active())return;
            const rows=summarize(chosen,days,range);
            const total=add(rows.map(row=>row.sales??0)), hasCurrent=rows.some(row=>row.sales!=null);
            const comparable=rows.filter(row=>row.sales!=null&&row.previous!=null);
            const delta=variation(add(comparable.map(row=>row.sales)),add(comparable.map(row=>row.previous)));
            audit={reference,range,rows:audited,current:comparable.length};
            log('Comparáveis · '+audit.current+'/'+chosen.length);
            status.textContent=failures?failures+' consultas de vendas falharam. Os totais disponíveis são parciais.':'';
            if(failures)requested='';
            results.innerHTML='<div class="dx-grid dx-compare-metrics">'+
              metric(salesLabels(reference).month,money(hasCurrent?total:null),dateRange(de,ate),true)+
              metric('Variação comparável',delta==null?'—':signed.format(delta),comparable.length+' de '+chosen.length+' filiais com dados nos dois períodos')+
              '<article data-coupons aria-busy="true">'+metricPair('Cupons válidos','—','Ticket médio','—')+'</article></div>'+
              '<div class="dx-grid dx-compare-grid">'+
              card('Vendas por filial',salesBars(rows),6)+
              card('Participação no faturamento',shareChart(rows,total),3)+
              card('Variação por filial',changeChart(rows),3)+
              card('Ranking de filiais',ranking(rows,total),12)+
              card('Vendas por dia da semana',weeklyChart(rows,ui),6)+
              card('Vendas por hora','<div data-compare-hours><p>Carregando histórico por hora…</p></div>',6)+'</div>';

            let hourly=hoursCache.get(hoursKey);
            if(!hourly){
              hourly={data:Object.fromEntries(chosen.map(branch=>[branch.code,{}])),partial:false,coupons:{count:0,sales:0}};
              for(let from=de;from<=ate;){
                if(!active())return;
                const to=shift(from,30)<ate?shift(from,30):ate;
                try{
                  const exported=await exportHistory(socket,chosen,from,to,signal,true);
                  if(!active())return;
                  log('XLSX · '+dateRange(from,to)+(exported?' · recebido':' · sem dados'));
                  if(exported)for(const {code} of chosen){
                    Object.assign(hourly.data[code],exported.history[code]);
                    hourly.coupons.count+=exported.coupons[code].count;
                    hourly.coupons.sales+=exported.coupons[code].sales;
                  }
                }catch(error){
                  if(!active())return;
                  hourly.partial=true;
                  log('XLSX · '+dateRange(from,to)+' · falha');
                  console.warn('[Qook Comparativo]',error?.message??error);
                }
                from=shift(to,1);
              }
              if(!hourly.partial)hoursCache.set(hoursKey,hourly);
            }
            if(active()){
              const {count,sales}=hourly.coupons;
              const card=results.querySelector('[data-coupons]');
              card.removeAttribute('aria-busy');
              card.innerHTML=metricPair('Cupons válidos',hourly.partial?'—':new Intl.NumberFormat('pt-BR').format(count),
                'Ticket médio',money(!hourly.partial&&count?sales/count:null))+
                (hourly.partial?'<small>Consulta de cupons incompleta.</small>':'');
              results.querySelector('[data-compare-hours]').innerHTML=hourChart(rows,hourly.data,ui)+
                '<small>'+ (hourly.partial?'Histórico parcial. ':'')+
                'A média usa o intervalo entre a primeira e a última venda registrada de cada dia.</small>';
            }
          }catch(error){
            if(active()){
              status.textContent='Não foi possível consultar o resumo de vendas deste período.';
              log('Resumo de Vendas · falha na consulta');
              console.warn('[Qook Comparativo]',error?.message??error);
            }
          }
        }
        reload=load;
        void load();
      }).catch(error=>{
        if(!signal.aborted&&companyKey===key){
          node.textContent='Não foi possível carregar as filiais. Reabra a aba para tentar novamente.';
          initialized=false;
          console.warn('[Qook Comparativo]',error?.message??error);
        }
      });
    }
    return {node,show,openAudit,closeAudit};
  }
  return {create};
})();

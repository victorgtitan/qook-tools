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
  const actualMetric=(title,value,period,main=false)=>`<article${main?' class="dx-main"':''} data-projection-progress="${period}">
    ${metricPair(title,value,'Variação','—')}
    <div class="dx-projection-progress" hidden><progress max="100" aria-label="Avanço da projeção"></progress><small></small></div>
  </article>`;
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
      case 2:{
        const {sold,bought,ratio}=purchaseRatio(s.ChartCompras);
        return card('Compras em relação às vendas · mês',`<div class="dx-ratio"><strong>${ratio}</strong>Compras ÷ vendas</div><p>O percentual compara os totais do mês. O cálculo de margem exige dados de estoque e custos.</p>`)+
          card('Valores do mês',`<p>Vendas <b>${money(sold)}</b></p><p>Compras <b>${money(bought)}</b></p>`)+
          future('Histórico de CMC','Acompanhe a relação entre compras e vendas ao longo de 13 meses.',12);
      }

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
  function mountBranches(native,slot,onSelection,draft){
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
        draft.names??=new Set(current);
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
        const applyButton=makeButton('apply',()=>select(choices.filter(link=>draft.names.has(branchLabel(link)))));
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
        chart.innerHTML=graph(chartPoints(s,mode,projection,yearly),mode,projection?.period,chartMonth(s,'short'));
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
        const period=card.dataset.projectionProgress;
        const projected=result?.[period];
        const raw=period==='day'?s.VL_VNDHJ:s.VL_VNDMES;
        const actual=raw==null||String(raw).trim()===''?NaN:salesNumber(raw)*100;
        const content=card.querySelector('.dx-projection-progress');
        const change=card.querySelector('.dx-metric-pair>strong:last-child');
        const available=Number.isFinite(actual)&&projected>0;
        content.hidden=!available;
        if(!available){change.textContent='—';continue;}
        const ratio=actual/projected;
        const reached=percent.format(ratio);
        const bar=content.querySelector('progress');
        bar.value=Math.min(100,Math.max(0,ratio*100));
        bar.setAttribute('aria-valuetext',reached+' da projeção');
        content.querySelector('small').textContent=reached;
        change.textContent=projectionDifference.format(ratio-1);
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
    const comparison=branchComparison.create(signal,{chartFrame,chartPoint,card,metric,metricPair,salesLabels});
    const compareDraft={names:null};
    const refreshComparison=()=>{
      if(tab===3&&!original&&!panel.hidden&&!s.LoadingChart&&branchLabels!==null){
        comparison.show(dashboardDate(s),branchLabels);
      }
    };
    let previousPeriod,previousTab=null;
    function render(){
      frame=0;
      if(tab!==3)compareDraft.names=null;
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
            },tab===3?compareDraft:null);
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

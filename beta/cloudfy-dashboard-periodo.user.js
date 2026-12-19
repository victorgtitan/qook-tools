// ==UserScript==
// @name         Cloudfy — Dashboard por período [Beta]
// @namespace    qook.cloudfy.beta
// @version      0.1.0
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-dashboard-periodo.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-dashboard-periodo.user.js
// ==/UserScript==

// Qook Tools · somente um canal executa em cada página.
((runTool) => {
  'use strict';
  const meta = GM_info.script;
  const id = 'cloudfy-dashboard-periodo';
  const channel = meta.namespace.endsWith('.beta') ? 'beta' : 'scripts';
  const root = document.documentElement;
  const marker = 'data-qook-' + id;
  const report = () => document.dispatchEvent(new CustomEvent('qook:version', {
    detail: JSON.stringify({ id, channel, version: meta.version, active: root.getAttribute(marker) === channel })
  }));
  document.addEventListener('qook:inventory', report);
  report();
  const preferred = localStorage.getItem('qook.channel.' + id);
  function start() {
    if (root.hasAttribute(marker)) return;
    root.setAttribute(marker, channel);
    report();
    runTool();
  }
  if (preferred && preferred !== channel) setTimeout(start, 750);
  else start();

})(() => {
  'use strict';

  const day = 86400000;
  const iso = time => new Date(time).toISOString().slice(0,10);
  const key = time => Number(iso(time).replaceAll('-',''));
  const br = time => iso(time).split('-').reverse().join('/');
  const money = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  const count = new Intl.NumberFormat('pt-BR');

  function calendar(value) {
    const s = String(value).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
    const time = Date.parse(s+'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(time) || iso(time)!==s)
      throw Error('Confira as datas do período.');
    return time;
  }

  function read(service,date,conso) {
    return new Promise((resolve,reject)=>{
      const fail = () => {
        clearTimeout(timer);
        reject(Error('Não foi possível consultar '+br(date)+'. Tente novamente.'));
      };
      const timer = setTimeout(fail,45000);
      try {
        service.Exec({Query:'Home/QueryGetChartsInfo',Parameters:{DT_MOVTO:key(date),CONSO:conso},
          ShowWaitWindow:false,Timeout:40000,OnError:fail,OnSucess(rows) {
            clearTimeout(timer);
            if (!Array.isArray(rows)) return fail();
            try {
              resolve(rows.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k.toUpperCase(),v]))));
            } catch { fail(); }
          }});
      } catch { fail(); }
    });
  }

  // Cada resposta contém acumulados desde o primeiro dia do mês consultado.
  async function aggregate(start,end,query,active,progress) {
    if (start>end) throw Error('A data inicial deve ser anterior ou igual à data de referência.');
    const dates = [];
    if (new Date(start).getUTCDate()!==1) dates.push([start-day,-1]);
    for (let t=start;t<=end;) {
      const d = new Date(t);
      const last = Math.min(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0),end);
      dates.push([last,1]);
      t=last+day;
    }
    const totals = {VL_VNDMES:0,IT_CLIMES:0,VL_PRZMES:0,VL_RECMES:0};
    const groups = new Map(), payments = new Map();
    let i=0;
    for (const [date,sign] of dates) {
      if (!active()) return;
      progress(++i,dates.length);
      const rows = await query(date);
      if (!active()) return;
      const summaries = rows.filter(r=>Number(r.TP_REG)===8);
      const invalid = () => { throw Error('Dados incompletos em '+br(date)+'. Confira a consulta.'); };
      if (summaries.length!==1 || rows.some(r=>Number(r.CD_ERRO||0)!==0)) invalid();
      function amount(value,scale) {
        if (value==null || String(value).trim()==='' || !Number.isFinite(Number(value))) invalid();
        return sign*Math.round(Number(value)*scale);
      }
      for (const k of Object.keys(totals)) totals[k]+=amount(summaries[0][k], k==='IT_CLIMES'?1:100);
      for (const row of rows) {
        const map = Number(row.TP_REG)===5 ? payments : Number(row.TP_REG)===6 ? groups : null;
        if (!map) continue;
        const name = row.VC_USR || 'Sem identificação';
        map.set(name,(map.get(name)||0)+amount(row.VL_TOTVEND,100));
      }
    }
    const days=(end-start)/day+1;
    return {...totals,days,groups,payments};
  }

  function render(panel,start,end,result) {
    const {VL_VNDMES:sales,IT_CLIMES:clients,VL_PRZMES:credit,VL_RECMES:received,days}=result;
    const currency = cents => money.format(cents/100);
    panel.innerHTML = '<div class="uk-flex uk-flex-middle uk-flex-space-between uk-flex-wrap"><strong></strong><button type="button" class="md-btn md-btn-flat md-btn-small">Limpar período</button></div>'+
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:12px 0"></div>'+
      '<details><summary style="cursor:pointer">Grupos de produtos e formas de pagamento</summary><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:20px"></div></details>';
    panel.querySelector('strong').textContent='Resumo do período · '+br(start)+' a '+br(end);
    for (const [title,value] of [
      ['Vendas',currency(sales)],['Média diária',currency(sales/days)],
      ['Atendimentos',count.format(clients)],['Atendimentos por dia',count.format(Math.round(clients/days))],
      ['Ticket médio',clients?currency(sales/clients):'—'],['Vendas a prazo',currency(credit)],['Recebimentos a prazo',currency(received)]
    ]) {
      const cell=document.createElement('div');
      cell.innerHTML='<span class="uk-text-muted uk-text-small"></span><h3 class="uk-margin-remove"></h3>';
      cell.firstChild.textContent=title;
      cell.lastChild.textContent=value;
      panel.children[1].append(cell);
    }
    for (const [label,map] of [['Grupo de produtos',result.groups],['Forma de pagamento',result.payments]]) {
      const table=document.createElement('table');
      table.className='uk-table uk-table-striped uk-table-condensed';
      table.style.margin='10px 0 auto';
      table.innerHTML='<thead><tr><th>'+label+'</th><th class="uk-text-right">Valor</th></tr></thead><tbody></tbody>';
      for (const [name,cents] of [...map].sort((a,b)=>b[1]-a[1])) {
        if (!cents) continue;
        const row=table.tBodies[0].insertRow();
        row.insertCell().textContent=name;
        const value=row.insertCell();
        value.className='uk-text-right uk-text-nowrap';
        value.textContent=currency(cents);
      }
      if (!table.tBodies[0].rows.length) table.tBodies[0].insertRow().insertCell().textContent='Sem dados';
      panel.querySelector('details div').append(table);
    }
  }

  function mount(top,card,scope,service) {
    const field=document.createElement('div');
    field.innerHTML='<label class="uk-text-muted uk-text-small">Data inicial (opcional)<input type="date" class="md-input" style="width:100%;box-sizing:border-box" title="O período termina na data de referência"></label>';
    const input=field.querySelector('input');
    card.prepend(field);
    const area=document.createElement('div');
    area.className='md-card uk-margin-top uk-margin-bottom';
    area.hidden=true;
    area.innerHTML='<div class="md-card-content" aria-live="polite"></div>';
    top.after(area);
    const panel=area.firstChild;
    let revision=0,timer,conso;
    function refresh() {
      clearTimeout(timer);
      const token=++revision;
      const active=()=>card.isConnected && revision===token && area.isConnected && !scope.$$destroyed;
      panel.textContent='';
      area.hidden=true;
      if (scope.LoadingChart || !scope.RS.DataRef) return;
      input.max=String(scope.RS.DataRef).replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3');
      if (!input.value) return;
      area.hidden=false;
      timer=setTimeout(async()=>{
        if (!active()) return;
        try {
          const start=calendar(input.value), end=calendar(scope.RS.DataRef);
          const result=await aggregate(start,end,date=>read(service,date,conso),active,
            (i,n)=>{panel.textContent='Consultando período… '+i+' de '+n;});
          if (!active()) return;
          render(panel,start,end,result);
          panel.querySelector('button').onclick=()=>{input.value='';refresh();};
        } catch (error) {
          if (!active()) return;
          panel.textContent=error.message+' ';
          const retry=document.createElement('button');
          retry.type='button';
          retry.className='md-btn md-btn-flat md-btn-small';
          retry.textContent='Atualizar';
          retry.onclick=refresh;
          panel.append(retry);
        }
      },450);
    }
    input.oninput=refresh;
    // A Cloudfy substitui FiliaisAcesso ao concluir a aplicação do filtro.
    const stop=scope.$watchGroup(['RS.DataRef','LoadingChart','FiliaisAcesso'],()=>{
      if (!scope.LoadingChart) {
        conso=(scope.FiliaisAcesso||[]).filter(f=>f.Checked).map(f=>f.IT_CAMERA).join('@')||null;
      }
      refresh();
    });
    return ()=>{
      revision++;
      clearTimeout(timer);
      stop();
      field.remove();
      area.remove();
    };
  }

  let current,dispose;
  function scan() {
    if (current?.isConnected) return;
    if (dispose) { dispose(); dispose=null; current=null; }
    const top=document.querySelector('.home-cards-topo');
    if (!top || !window.angular) return;
    const card=top.querySelector('.md-card-content');
    const anchor=top.querySelector('[ng-bind="VL_VNDHJ"]') || card;
    if (!card || !anchor) return;
    const el=window.angular.element(anchor);
    let scope=el.scope();
    while (scope && !(scope.DashPermissao && scope.RS && scope.montarPromptCloudIA)) scope=scope.$parent;
    if (!scope || scope.$$destroyed) return;
    const service=el.injector()?.get('FacQuery');
    if (!service?.Exec) return;
    dispose=mount(top,card,scope.AutoRef || scope,service);
    current=card;
  }
  setInterval(scan,700);
  scan();
});

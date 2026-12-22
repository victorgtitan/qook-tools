  'use strict';
  const day=86400000;
  const fields='DT_INI DT_FIM HR_INI HR_FIM VL_ITEM VL_TOTAL IT_QTDITEM IT_FPAGAME IT_TIPO NR_BAND IT_TPCUP NR_PROD NR_CLIENTE NR_CAIXA NR_CUPOM NR_PEDIDO NR_COMANDA VC_DESPRO NR_USR'.split(' ').map(k=>'ENT_'+k);
  const format=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  function clock(value) {
    if (!/^\d{1,6}$/.test(String(value))) return '';
    const s=String(value).padStart(6,'0');
    return /^(?:[01]\d|2[0-3])[0-5]\d[0-5]\d$/.test(s) ? s.match(/../g).join(':') : '';
  }
  const key=t=>new Date(t).toISOString().slice(0,10).replaceAll('-','');
  function date(value) {
    const s=String(value);
    const t=Date.parse(s.replace(/^(\d{4})(\d\d)(\d\d)$/,'$1-$2-$3')+'T00:00:00Z');
    if (!Number.isFinite(t)||key(t)!==s) throw Error('Confira as datas informadas.');
    return t;
  }
  function blocks(params) {
    const start=date(params.ENT_DT_INI),end=date(params.ENT_DT_FIM);
    if (start>end) throw Error('Data inicial posterior à data final.');
    const list=[];
    for(let t=start;t<=end;t+=7*day)
      list.push({...params,ENT_DT_INI:key(t),ENT_DT_FIM:key(Math.min(t+6*day,end))});
    return list;
  }
  function cents(v) {
    if (!/^-?\d+(?:[.,]\d{1,2}0*)?$/.test(String(v))) throw Error('Valor inválido');
    return Math.round(Number(String(v).replace(',','.'))*100);
  }
  function changeDue(row,parts) {
    if (!parts.length || parts.some(p=>!p.CC074_NR_PAGTO) ||
        new Set(parts.map(p=>String(p.CC074_NR_PAGTO))).size!==parts.length) throw Error('Pagamentos incompletos');
    const paid=parts.reduce((sum,p)=>sum+cents(p.CC074_VL_PAGAME),0);
    const change=paid-cents(row.CC072_VL_TOTAL);
    const cash=parts.filter(p=>String(p.CC074_VC_FPAGAME).trim().toUpperCase()==='DINHEIRO');
    if(change<0||change>0&&(cash.length!==1||change>cents(cash[0].CC074_VL_PAGAME)))
      throw Error('Conferir composição');
    return change/100;
  }
  function query(service,name,params) {
    return new Promise((resolve,reject)=>{
      const fail=()=>{clearTimeout(timer);reject(Error('Falha na consulta.'));};
      const timer=setTimeout(fail,45000);
      try {
        service.Exec({Query:'H02SF0108C/'+name,Parameters:params,ShowWaitWindow:false,Timeout:40000,OnError:fail,
          OnSucess(rows) {
            clearTimeout(timer);
            if (!Array.isArray(rows)||rows.some(r=>!r || Number(r.CD_ERRO||0)<0)) return fail();
            resolve(rows);
          }});
      } catch {fail();}
    });
  }
  function column(grid,compile,k,title) {
    if (grid.Columns.some(c=>c.sknField===k)) return;
    const holder=angular.element('<div></div>');
    holder.data('$comDataGridController',{AddColumn(c) {
      c.getColumnText=()=>title;
      c.sknVisible=k!=='QK_FILIAL'&&k!=='QK_MISTO';
      c.sknReportTotalizar=false;
      c.GetLabelField=row=>{
        const v=typeof row==='object'?row?.[k]:row;
        if(k!=='QK_TROCO') return v??'';
        return typeof v==='number'?format.format(v):v??'—';
      };
      c.sknCellFactoryReport=({Data})=>Data?.[k]===0?Object(0):Data?.[k];
      for(const cols of new Set([grid.Columns,grid.ColumnsReport])) {
        if (!Array.isArray(cols)) continue;
        const at=cols.findIndex(col=>k==='QK_HORA'?col.sknField==='CC072_DT_MOVTO':k==='QK_FILIAL'?col.sknField==='CC003_VC_CAIXA':!col.sknField&&col.sknBtnIcon);
        cols.splice(at<0?cols.length:at+(k==='QK_HORA'?1:0),0,c);
      }
    }});
    const node=angular.element('<com-column skn-field="'+k+'" skn-text="'+title+'" skn-sortable="true"></com-column>');
    holder.append(node);
    compile(node)(grid);
  }
  function setup(scope,grid,bar,injector) {
    const service=injector.get('FacQuery'),app=injector.get('FacAppParameter');
    const branch=()=>app.getUser()?.CompanyBranch;
    const context=()=>[branch()?.CompanyNumber,branch()?.BranchNumber,app.getUser()?.UserNr].join('/');
    const initial=context();
    const original=scope.onClickPesquisar;
    const line=document.createElement('div');
    line.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin:8px 0';
    line.innerHTML='<button type="button" class="md-btn md-btn-primary md-btn-small">Conferir pagamentos</button><select aria-label="Abrangência da conferência" class="md-input" style="width:auto"><option>Página atual</option><option>Todos os filtrados</option></select><button type="button" class="md-btn md-btn-small" hidden>Cancelar</button><span role="status" class="uk-text-muted uk-text-small"></span>';
    const [check,select,cancel,note]=line.children;
    bar.before(line);
    let run=0,busy='',source;
    function state(mode='',message='') {
      busy=mode;
      check.disabled=select.disabled=!!mode;
      cancel.hidden=!mode;
      note.textContent=message;
    }
    function valid(id) {
      if (run!==id||scope.$$destroyed||grid.$$destroyed) return false;
      if (initial!==context()) {run++;state('','Filial alterada. Reabra a pesquisa.');return false;}
      return true;
    }
    cancel.onclick=()=>{run++;state('','Operação cancelada. Nenhum resultado parcial foi aplicado.');};
    const cols=[['QK_HORA','Hora do fechamento'],['QK_FILIAL','Filial'],['QK_MISTO','Pagamento misto'],['QK_TROCO','Troco (R$)']];
    for (const [k,label] of cols) column(grid,injector.get('$compile'),k,label);
    scope.ColVisible.CC072_NR_PEDID=false;
    // A grade usa track by $index e ng-disabled de avaliação única.
    // Recria os filtros afetados após reposicionar as colunas.
    const refresh=[];
    for(const c of grid.Columns) {
      if(c.sknField==='CC072_NR_PEDID')c.sknVisible=false;
      if(!['CC072_DT_MOVTO','AD010_VC_USR','CC074_VC_FPAGAME','CC072_IT_SITUAC'].includes(c.sknField))continue;
      c.sknSearchable=true;
      c.IsSearchable=()=>c.sknSearchable!==false;
      if(c.sknVisible!==false){refresh.push(c);c.sknVisible=false;}
    }
    scope.$evalAsync(()=>injector.get('$timeout')(()=>{
      if(!grid.$$destroyed)for(const c of refresh)c.sknVisible=true;
    },0));
    for(const k of ['CC072_NR_COMANDA','CC072_IT_QTDCLI','CC073_NR_COMANDA','CC073_DT_COMANDA','CC073_VC_PROMO'])
      scope.ColVisible[k]=true;
    const oldItem=scope.CellFactoryDTComanda,oldMovement=scope.CellFactoryMovto;
    scope.CellFactoryDTComanda=(row,index,provider)=>{
      const item=provider?.[index];
      // O produto pode vir em HHMM ou HHMMSS, sem o zero inicial.
      const raw=String(row.CC073_IT_HRFECHM??item?.CC073_IT_HRFECHM??'').trim();
      const digits=raw.replace(/^(\d{1,2}):(\d\d)(?::(\d\d))?$/,'$1$2$3');
      const time=clock(/^\d{1,4}$/.test(digits)?digits+'00':digits).slice(0,5);
      const day=String(row.CC073_DT_COMANDA??item?.CC073_DT_COMANDA??'').trim().split(/[ T]/)[0]
        .replace(/^(\d{4})-?(\d\d)-?(\d\d)$/,'$3/$2/$1').replace(/[^0-9/.-]/g,'');
      return '<span>'+[day,time].filter(Boolean).join(' ')+'</span>';
    };
    scope.CellFactoryMovto=row=>'<span>'+String(row.CC072_DT_MOVTO??'').split(/[ T]/)[0].replace(/[^0-9/.-]/g,'')+'</span>';
    function enrich(rows) {
      for(const row of rows) {
        row.QK_HORA=clock(row.CC072_IT_HRFECHM);
        row.QK_FILIAL=branch()?.BranchDescription||String(branch()?.BranchNumber??'');
        const forms=String(row.CC074_VC_FPAGAME||'').split(',').map(x=>x.trim()).filter(Boolean);
        row.QK_MISTO=forms.length?(new Set(forms).size>1?'Sim':'Não'):'—';
        row.QK_TROCO=null;
      }
    }
    const unwatch=scope.$watch('RS.DPCupons',rows=>{
      if(!Array.isArray(rows)||rows===source||!valid(run))return;
      source=rows;
      run++;
      state();
      enrich(rows);
      grid.setDataProvider(rows);
    });
    scope.onClickPesquisar=function(...args) {
      if(!valid(run)||busy==='search')return;
      if(busy==='payment'){run++;state();}
      const f=scope.RS;
      const params=Object.fromEntries(fields.filter(k=>f[k]!=null).map(k=>[k,f[k]]));
      let batches=[];
      try {if(f.ENT_DT_INI&&f.ENT_DT_FIM)batches=blocks(params);}
      catch(err){state('',err.message);return;}
      if(batches.length<=1) {run++;state();return original.apply(this,args);}
      const id=++run;
      state('search','Consultando…');
      (async()=>{
        const all=new Map();
        for(const [i,p] of batches.entries()) {
          if(!valid(id))return;
          note.textContent='Consultando período '+(i+1)+' de '+batches.length;
          const rows=await query(service,'QueryGetCupons',p);
          if(!valid(id))return;
          for(const row of rows) {
            const {CC072_DT_MOVTO:d,CC072_NR_CAIXA:c,CC072_NR_CUPOM:n}=row;
            if(c==null||n==null||!/^\d{8}$/.test(d)||+d<+p.ENT_DT_INI||+d>+p.ENT_DT_FIM) throw Error('Resposta fora do período.');
            const k=[d,c,n].join('/');
            if(all.has(k)&&JSON.stringify(all.get(k))!==JSON.stringify(row))throw Error('Cupons conflitantes.');
            all.set(k,row);
          }
        }
        scope.$evalAsync(()=>{
          if(!valid(id))return;
          source=[...all.values()];
          enrich(source);
          scope.RS.DPCupons=source;
          state('',source.length+' cupons · '+batches.length+' períodos consultados.');
        });
      })().catch(err=>{if(valid(id))state('',err.message+' Pesquisa interrompida. Lista anterior preservada.');});
    };
    check.onclick=async()=>{
      if(!valid(run)||busy)return;
      const page=grid.sknDataProviderFiltered;
      const id=++run;
      let targets;
      try {
        targets=select.selectedIndex===1 ? await grid.GetDataReport()
          : (Array.isArray(page)?page.map(r=>source?.[r.sknIndex]).filter(Boolean):[]);
      } catch { if(valid(id))state('','Não foi possível ler a seleção.');return; }
      if(!valid(id))return;
      if(!targets?.length) return state('','Nenhum cupom disponível para conferência.');
      const updates=new Map();
      let missing=0;
      state('payment');
      for(const [i,row] of targets.entries()) {
        if(!valid(id))return;
        note.textContent='Conferindo pagamentos · '+(i+1)+' de '+targets.length;
        const {CC072_NR_CAIXA:ENT_NR_CAIXA,CC072_NR_CUPOM:ENT_NR_CUPOM}=row;
        if(String(row.CC072_IT_SITUAC)!=='9'||ENT_NR_CAIXA==null||ENT_NR_CUPOM==null) {
          updates.set(row,'Não aplicável');continue;
        }
        try {
          const parts=await query(service,'QueryGetPagamentos',{ENT_NR_CAIXA,ENT_NR_CUPOM});
          updates.set(row,changeDue(row,parts));
        } catch {missing++;updates.set(row,'Sem confirmação');}
        if(i%50===49)await new Promise(resolve=>setTimeout(resolve,30));
      }
      scope.$evalAsync(()=>{
        if(!valid(id))return;
        for(const [row,v] of updates)row.QK_TROCO=v;
        grid.setDataProvider(source);
        state('',targets.length+' processados · '+missing+' sem confirmação. Troco = pagamentos − total do cupom.');
      });
    };
    grid.$on('$destroy',()=>{run++;unwatch?.();line.remove();scope.onClickPesquisar=original;scope.CellFactoryDTComanda=oldItem;scope.CellFactoryMovto=oldMovement;});
    scope.$evalAsync();
  }

  const mounted=new WeakSet();
  function scan() {
    if(!window.angular||!location.hash.includes('H02SF0108C'))return;
    for(const bar of document.querySelectorAll('.comToolBar')) {
      for(let node=bar.parentElement;node;node=node.parentElement) {
        const el=angular.element(node),grid=el.isolateScope?.();
        if(!grid?.Columns?.some(c=>c.sknField==='CC072_NR_CUPOM')||!grid.setDataProvider) continue;
        if(mounted.has(grid)||grid.$$destroyed)break;
        let scope=grid.$parent;
        while(scope&&!Object.hasOwn(scope,'onClickPesquisar'))scope=scope.$parent;
        if(scope?.ColVisible && scope.onConsultaCupom) {
          setup(scope,grid,bar,el.injector());
          mounted.add(grid);
        }
        break;
      }
    }
  }
  Qook.poll(screen=>screen==='H02SF0108C',scan,500);
  scan();

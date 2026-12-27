const experimentalForecast=(()=>{
  const dateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Belem',year:'numeric',month:'2-digit',day:'2-digit'});
  const clockFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Belem',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  const dateKey=(value)=>String(value??'').trim()
    .replace(/^(\d{2})\/(\d{2})\/(\d{4})$/,'$3-$2-$1')
    .replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3')
    .replace(/^(\d{4}-\d{2}-\d{2})T.*$/,'$1');
  const shift=(date,days)=>new Date(Date.parse(date+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
  const hourIndex=hour=>(hour+19)%24;
  function projectionClock(hour,minute,second){
    const beforeStart=hour<5;
    const cut=beforeStart?0:hourIndex(hour);
    return {cut,beforeStart,fraction:beforeStart?0:(minute*60+second)/3600,
      elapsed:beforeStart?0:cut*60+minute,
      label:[hour,minute].map(value=>String(value).padStart(2,'0')).join(':')};
  }
  const sum=(values,start=0,end=24)=>values.slice(start,end).reduce((a,b)=>a+b,0);
  const name=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
  const numeric=value=>value==null||String(value).trim()===''?NaN:Number(value);
  const median=values=>{
    const sorted=[...values].sort((a,b)=>a-b), center=Math.floor(sorted.length/2);
    return sorted.length%2?sorted[center]:(sorted[center-1]+sorted[center])/2;
  };

  function baseline(days,covered,date,asOf){
    const samples=[];
    let eligible=0;
    for(let week=1;week<=8;week++){
      const candidate=shift(date,-week*7);
      if(candidate>=asOf||!covered.has(candidate))continue;
      eligible++;
      if(days[candidate]&&samples.length<6)samples.push(days[candidate]);
    }
    if(samples.length>=3)return Array.from({length:24},(_,hour)=>median(samples.map(sample=>sample[hour])));
    // Um dia da semana sem movimento só é esperado como fechado com cobertura recorrente.
    if(!samples.length&&eligible>=4&&Object.keys(days).length>=3)return Array(24).fill(0);
    return null;
  }

  function hourForecast(actual,base,cut,fraction=0){
    const remaining=Array(24).fill(0);
    for(const [start,end] of [[0,11],[11,24]]){
      if(cut>=end)continue;
      const done=Math.max(start,cut);
      const expected=sum(base,start,end);
      if(expected<=0)continue;
      const partial=cut>=start&&fraction>0;
      const expectedDone=sum(base,start,done)+(partial?base[cut]*fraction:0);
      const observed=sum(actual,start,done)+(partial?actual[cut]:0);
      const pace=expectedDone>0?observed/expectedDone:1;
      const weight=Math.max(0,Math.min(1,expectedDone/expected));
      const factor=Math.max(0,1+weight*(pace-1));
      for(let i=done;i<end;i++){
        const estimate=base[i]*factor;
        remaining[i]=partial&&i===cut?estimate*(1-fraction):Math.max(0,estimate-actual[i]);
      }
    }
    let cumulative=0,rounded=0;
    return remaining.map(value=>{
      cumulative+=value;
      const next=Math.round(cumulative), difference=next-rounded;
      rounded=next;
      return difference;
    });
  }
  function forecastDay(actual,base,cut,sales,fraction=0,remaining=hourForecast(actual,base,cut,fraction)){
    return sales+sum(remaining);
  }

  function futureDates(days,covered,today){
    const nextMonth=shift(today.slice(0,7)+'-01',32).slice(0,7)+'-01';
    const amounts=[];
    for(let date=shift(today,1);date<nextMonth;date=shift(date,1)){
      const expected=baseline(days,covered,date,today);
      amounts.push(expected?Math.round(sum(expected)):null);
    }
    return amounts;
  }
  function forecastMonth(days,covered,today,live,day,amounts=futureDates(days,covered,today)){
    if(day==null||amounts.some(value=>value===null))return null;
    return live.month-live.sales+day+amounts.reduce((amount,value)=>amount+value,0);
  }

  function decode(response){
    if(Number(response?.Status)!==0)throw Error('Consulta recusada');
    const packed=typeof response.ResultSet==='string'?JSON.parse(response.ResultSet):response.ResultSet;
    const rows=packed?.ResultSet??packed;
    if(!Array.isArray(rows))throw Error('Resposta inválida');
    return rows.map(row=>Object.fromEntries(Object.entries(row).map(([key,value])=>[key.toLowerCase(),value])));
  }

  function liveSeries(rows,code,date){
    const selected=rows.filter(row=>Number(row.tp_reg)===12&&Number(row.nr_qtvend)===1);
    if(selected.length!==1||String(selected[0].it_camera)!==code)throw Error('Filial diferente');
    if(rows.some(row=>row.cd_erro!=null&&Number(row.cd_erro)!==0))throw Error('Consulta de vendas inválida');
    const summaries=rows.filter(row=>Number(row.tp_reg)===8);
    const sales=Math.round(numeric(summaries[0]?.vl_vndhj)*100);
    const month=Math.round(numeric(summaries[0]?.vl_vndmes)*100);
    if(summaries.length!==1||!Number.isFinite(sales)||!Number.isFinite(month))throw Error('Resumo indisponível');
    const actual=Array(24).fill(0), annual=Array(24).fill(null), seen=new Set();
    for(const row of rows.filter(row=>Number(row.tp_reg)===9)){
      const hour=numeric(row.dt_movto), value=numeric(row.vl_vndhj);
      if(!Number.isInteger(hour)||hour<0||hour>=24||!Number.isFinite(value)||seen.has(hour))throw Error('Série horária inválida');
      seen.add(hour);
      const index=hourIndex(hour),mean=numeric(row.vl_vndmes);
      actual[index]=Math.round(value*100);
      annual[index]=Number.isFinite(mean)?Math.round(mean*100):null;
    }
    if(Math.abs(sum(actual)-sales)>=5)throw Error('Série horária incompleta');
    const delta=sales-sum(actual);
    if(delta){
      const last=actual.findLastIndex(value=>value!==0);
      actual[last<0?0:last]+=delta;
    }
    let daily=null;
    if(date){
      const count=Number(date.slice(-2)), values=Array(count).fill(null);
      let complete=true;
      for(const row of rows.filter(row=>Number(row.tp_reg)===7)){
        const day=numeric(row.dt_movto), value=numeric(row.vl_totvend);
        if(!Number.isInteger(day)||day<1||day>count||!Number.isFinite(value)||values[day-1]!==null){
          complete=false;
          break;
        }
        values[day-1]=Math.round(value*100);
      }
      if(complete&&Math.abs(sum(values)-month)<5&&Math.abs((values.at(-1)??0)-sales)<5){
        values[count-1]=sales;
        const rounding=month-sum(values);
        if(rounding&&count>1){
          const prior=values.slice(0,-1).findLastIndex(value=>value!==null);
          values[prior<0?0:prior]=(values[prior<0?0:prior]??0)+rounding;
        }
        if(sum(values)===month)daily=values;
      }
    }
    return {actual,annual,daily,sales,month};
  }

  // Lê o diretório ZIP e os XMLs necessários, sem executar fórmulas.
  async function readSalesSheet(buffer){
    const bytes=new Uint8Array(buffer), view=new DataView(buffer);
    const u16=offset=>view.getUint16(offset,true), u32=offset=>view.getUint32(offset,true);
    let end=bytes.length-22;
    const limit=Math.max(0,bytes.length-65557);
    while(end>=limit&&u32(end)!==0x06054b50)end--;
    if(end<limit)throw Error('XLSX inválido');
    const decoder=new TextDecoder(), entries=new Map();
    for(let count=0,pos=u32(end+16);count<u16(end+10);count++){
      if(u32(pos)!==0x02014b50)throw Error('Diretório XLSX inválido');
      entries.set(decoder.decode(bytes.subarray(pos+46,pos+46+u16(pos+28))),pos);
      pos+=46+u16(pos+28)+u16(pos+30)+u16(pos+32);
    }
    async function xml(path){
      const pos=entries.get(path);
      if(pos==null)return null;
      const local=u32(pos+42), offset=local+30+u16(local+26)+u16(local+28);
      const size=u32(pos+24), method=u16(pos+10);
      if(size>64000000||![0,8].includes(method))throw Error('XLSX incompatível');
      let content=bytes.subarray(offset,offset+u32(pos+20));
      if(method===8){
        const reader=new Blob([content]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        content=new Uint8Array(size);
        let written=0;
        try{
          for(;;){
            const {done,value}=await reader.read();
            if(done)break;
            content.set(value,written);
            written+=value.length;
          }
        }finally{await reader.cancel();}
        if(written!==size)throw Error('XLSX incompleto');
      }
      const document=new DOMParser().parseFromString(decoder.decode(content),'application/xml');
      if(document.querySelector('parsererror'))throw Error('XML inválido');
      return document;
    }
    const [book,relationships,strings]=await Promise.all([
      xml('xl/workbook.xml'),xml('xl/_rels/workbook.xml.rels'),xml('xl/sharedStrings.xml')
    ]);
    const id=book?.querySelector('sheet')?.getAttribute('r:id');
    const path=[...relationships?.querySelectorAll('Relationship')||[]]
      .find(entry=>entry.getAttribute('Id')===id)?.getAttribute('Target');
    if(!path)throw Error('Aba de vendas indisponível');
    const sheet=await xml(path.startsWith('/')?path.slice(1):'xl/'+path);
    if(!sheet)throw Error('Aba de vendas indisponível');
    const text=node=>[...node.querySelectorAll('t')].map(part=>part.textContent).join('');
    const shared=[...strings?.querySelectorAll('si')||[]].map(text);
    const base1904=/^(1|true)$/.test(book.querySelector('workbookPr')?.getAttribute('date1904')||'');
    return {sheet,text,shared,base1904};
  }

  async function readHistory(buffer,branches,startDate,endDate,includeCoupons){
    const {sheet,text,shared,base1904}=await readSalesSheet(buffer);
    const fields=['filial','caixa','data','cupom','hora','total cupom'];
    const lookup=new Map(branches.map(branch=>[name(branch.label),branch.code]));
    const history=Object.fromEntries(branches.map(branch=>[branch.code,{}])), seen=new Set();
    const coupons=Object.fromEntries(branches.map(b=>[b.code,{count:0,sales:0}]));
    let columns;
    for(const row of sheet.querySelectorAll('sheetData row')){
      const cells=new Map();
      for(const cell of row.querySelectorAll('c')){
        const column=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
        if(!column||columns&&!Object.values(columns).includes(column))continue;
        const type=cell.getAttribute('t'), value=cell.querySelector('v')?.textContent??'';
        cells.set(column,String(type==='s'?shared[Number(value)]??'':type==='inlineStr'?text(cell):value).trim());
      }
      if(!columns){
        const titles=new Map([...cells].map(([column,value])=>[name(value),column]));
        if(fields.every(field=>titles.has(field)))columns=Object.fromEntries(fields.map(field=>[field,titles.get(field)]));
        continue;
      }
      const get=field=>cells.get(columns[field])??'';
      const label=get('filial'), coupon=get('cupom');
      if(!label||!/^\d+$/.test(coupon))continue;
      const code=lookup.get(name(label));
      if(!code)throw Error('Filial inesperada no XLSX');
      const rawDate=get('data');
      const date=/^\d{5}(?:\.\d+)?$/.test(rawDate)
        ?new Date(Date.UTC(base1904?1904:1899,base1904?0:11,base1904?1:30)+Math.floor(Number(rawDate))*86400000).toISOString().slice(0,10)
        :dateKey(rawDate);
      const rawHour=get('hora'), parts=rawHour.match(/^(\d{1,2}):[0-5]\d(?::[0-5]\d)?$/);
      const serial=numeric(rawHour);
      const hour=parts?Number(parts[1]):serial>=0&&serial<1?Math.min(23,Math.floor(Math.round(serial*86400)/3600)):NaN;
      const rawValue=get('total cupom').replace(/[R$\s]/g,'');
      const value=numeric(rawValue.includes(',')?rawValue.replace(/\./g,'').replace(',','.'):rawValue);
      const key=JSON.stringify([code,get('caixa'),date,coupon]);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<startDate||date>endDate||
        !Number.isInteger(hour)||hour<0||hour>23||!Number.isFinite(value)||seen.has(key))throw Error('Cupom incompleto ou duplicado');
      seen.add(key);
      if(includeCoupons){coupons[code].count++;coupons[code].sales+=Math.round(value*100);}
      (history[code][date]??=Array(24).fill(0))[hourIndex(hour)]+=Math.round(value*100);
    }
    if(!columns)throw Error('Colunas de vendas indisponíveis');
    return includeCoupons?{history,coupons}:history;
  }

  async function exportHistory(socket,branches,de,ate,signal,includeCoupons=false){
    let reply;
    try{
      reply=await socket.OpenApi('ReportApiWs',{
        CaminhoReport:'H02SF0104D/RelCupomVenda',ReportName:'H02SF0104D_REPORT_NAME',
        ReportSaveName:'Qook_historico_projecao',TypeExport:2,
        Parameters:{
          QueryParameters:{
            ENT_VC_FILIAL:branches.map(branch=>branch.code).join('@.@'),
            ENT_DT_INI:Number(de.replaceAll('-','')),ENT_DT_FIM:ate.replaceAll('-',''),
            ENT_IT_NFCE:'0',ENT_IT_TPREL:'1',ENT_IT_TPCUP:'1',ENT_VC_GRUPOS:''
          },
          Parameters:{RelSubTitulo:'Histórico para projeção'},OrderBy:[],TypeExport:2
        }
      },null,null,null,false);
    }catch(error){
      if(name(error?.message??error).includes('nao ha dados para popular este arquivo excel'))return null;
      throw error;
    }
    const buffer=await fetchSalesExport(reply,signal);
    return buffer?readHistory(buffer,branches,de,ate,includeCoupons):null;
  }

  async function fetchSalesExport(reply,signal){
    if(signal.aborted)return null;
    const result=typeof reply==='string'?JSON.parse(reply):reply;
    if(!result?.Finalizar||!result.Retorno)throw Error('Exportação indisponível');
    const url=new URL(result.Retorno);
    if(url.origin!=='https://api.cloudfy.net.br'||!/\.xlsx$/i.test(url.pathname))throw Error('URL de exportação inválida');
    const response=await fetch(url,{cache:'no-store',signal});
    if(!response.ok)throw Error('Falha ao ler o histórico');
    return response.arrayBuffer();
  }

  async function exportDailySales(socket,code,de,ate,signal){
    let reply;
    try{
      reply=await socket.OpenApi('ReportApiWs',{
        CaminhoReport:'H02SF0104C/RelPosVendasValores',ReportName:'H02SF0104C_REPORT_NAME',
        ReportSaveName:'Qook_resumo_vendas_'+code+'_'+de+'_'+ate,TypeExport:2,
        Parameters:{
          QueryParameters:{
            ENT_VC_FILIAL:code,ENT_IT_PERIOD:'02',ENT_IT_EXIB:'01',ENT_VC_CAIXA:'',
            ENT_DT_INI:de.replaceAll('-',''),ENT_DT_FIM:Number(ate.replaceAll('-',''))
          },
          Parameters:{RelSubTitulo:'Resumo diário de vendas',DescricaoTitulo:'Total de vendas',
            TituloColuna01:'Dia',TituloColuna02:'Total de vendas'},
          OrderBy:[],TypeExport:2
        }
      },null,null,null,false);
    }catch(error){
      if(name(error?.message??error).includes('nao ha dados para popular este arquivo excel'))return new Map();
      throw error;
    }
    const buffer=await fetchSalesExport(reply,signal);
    if(!buffer)return new Map();
    const {sheet,text,shared,base1904}=await readSalesSheet(buffer);
    const days=new Map();
    let dateColumn,valueColumn;
    for(const row of sheet.querySelectorAll('sheetData row')){
      const cells=new Map([...row.querySelectorAll('c')].map(cell=>{
        const column=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
        const type=cell.getAttribute('t'), value=cell.querySelector('v')?.textContent??'';
        return [column,String(type==='s'?shared[Number(value)]??'':type==='inlineStr'?text(cell):value).trim()];
      }));
      if(!dateColumn||!valueColumn){
        for(const [column,value] of cells){
          if(name(value)==='dia')dateColumn=column;
          if(name(value)==='total de vendas')valueColumn=column;
        }
        continue;
      }
      const rawDate=cells.get(dateColumn)??'';
      if(!rawDate||/^total\b/i.test(rawDate))continue;
      const date=/^\d{5}(?:\.\d+)?$/.test(rawDate)
        ?new Date(Date.UTC(base1904?1904:1899,base1904?0:11,base1904?1:30)+Math.floor(Number(rawDate))*86400000).toISOString().slice(0,10)
        :dateKey(rawDate);
      const rawValue=(cells.get(valueColumn)??'').replace(/[R$\s]/g,'');
      const amount=numeric(/^-?\d{1,3}(?:,\d{3})+\.\d+$/.test(rawValue)?rawValue.replaceAll(',',''):
        rawValue.includes(',')?rawValue.replaceAll('.','').replace(',','.'):rawValue);
      if(date<de||date>ate||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(amount)||days.has(date))
        throw Error('Linha diária inválida ou duplicada no Resumo de Vendas');
      days.set(date,Math.round(amount*100));
    }
    if(!dateColumn||!valueColumn)throw Error('Colunas do Resumo de Vendas indisponíveis');
    return days;
  }

  async function exportDailyPurchases(socket,code,de,ate,signal){
    let reply;
    try{
      reply=await socket.OpenApi('ReportApiWs',{
        CaminhoReport:'H02SF0130B/RelSintetico',ReportName:'H02SF0130B_REPORT_NAME',
        ReportSaveName:'Qook_compras_'+code+'_'+de+'_'+ate,TypeExport:2,
        Parameters:{QueryParameters:{ENT_VC_FILIAL:code,ENT_IT_CONSOL:'0',
          ENT_IT_TPREL:'01',ENT_IT_TPDATA:'1',ENT_IT_BONIF:'00',ENT_IT_INTG:'01',
          ENT_DT_INI:Number(de.replaceAll('-','')),ENT_DT_FIM:Number(ate.replaceAll('-',''))},
          Parameters:{RelSubTitulo:'Compras por data da compra'},OrderBy:[],TypeExport:2}
      },null,null,null,false);
    }catch(error){
      if(name(error?.message??error).includes('nao ha dados para popular este arquivo excel'))return {days:new Map(),suppliers:new Map(),documents:0};
      throw error;
    }
    const buffer=await fetchSalesExport(reply,signal);
    if(!buffer)throw Error('Exportação de compras indisponível.');
    const {sheet,text,shared,base1904}=await readSalesSheet(buffer);
    const days=new Map(),suppliers=new Map();
    let dateColumn,valueColumn,supplierColumn,documents=0;
    for(const row of sheet.querySelectorAll('sheetData row')){
      const cells=new Map([...row.querySelectorAll('c')].map(cell=>{
        const column=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
        const type=cell.getAttribute('t'), value=cell.querySelector('v')?.textContent??'';
        return [column,String(type==='s'?shared[Number(value)]??'':type==='inlineStr'?text(cell):value).trim()];
      }));
      if(!dateColumn||!valueColumn){
        for(const [column,value] of cells){
          if(name(value)==='data')dateColumn=column;
          if(name(value)==='total da compra')valueColumn=column;
          if(name(value)==='fornecedor')supplierColumn=column;
        }
        continue;
      }
      const raw=cells.get(dateColumn)??'';
      if(!raw||/^total\b/i.test(raw))continue;
      const date=/^\d{5}(?:\.\d+)?$/.test(raw)
        ?new Date(Date.UTC(base1904?1904:1899,base1904?0:11,base1904?1:30)+Math.floor(Number(raw))*86400000).toISOString().slice(0,10)
        :dateKey(raw);
      const value=(cells.get(valueColumn)??'').replace(/[R$\s]/g,'');
      const amount=value?numeric(value.includes(',')?value.replaceAll('.','').replace(',','.'):value):NaN;
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<de||date>ate||!Number.isFinite(amount))
        throw Error('Linha inválida no relatório sintético de compras.');
      const cents=Math.round(amount*100),supplier=cells.get(supplierColumn)||'Fornecedor não informado';
      days.set(date,(days.get(date)??0)+cents);
      suppliers.set(supplier,(suppliers.get(supplier)??0)+cents);
      documents++;
    }
    if(!dateColumn||!valueColumn)throw Error('Colunas do relatório de compras indisponíveis.');
    return {days,suppliers,documents};
  }

  const memory=new Map();
  const annualRequests=new Map();
  async function annual(reference,labels){
    const injector=window.angular?.element(document.body).injector();
    const user=injector?.get('FacAppParameter').getUser();
    const company=user?.CompanyBranch?.CompanyNumber;
    if(company==null||user.UserNr==null)return null;
    const now=new Date(), today=dateFormat.format(now), year=reference.slice(0,4);
    const lastClosed=shift(today,Number(clockFormat.format(now).slice(0,2))<5?-2:-1);
    const start=year+'-01-01', end=year+'-12-31'<lastClosed?year+'-12-31':lastClosed;
    if(!/^\d{4}$/.test(year)||end<start)return null;
    const key='qook.annual-sales.v1:'+user.UserNr+'/'+company+'/'+year;
    if(annualRequests.get(key)?.end!==end){
      const request=(async()=>{
        try{
          const cached=JSON.parse(localStorage.getItem(key));
          if(cached?.end===end&&Array.isArray(cached.rows))return cached.rows;
        }catch{}
        const api=injector.get('FacNodeHttp');
        const reply=await api.Post('QueryApi',{Query:'site/H02SF0104E/RelFechamento',QueryParameter:{
          ENT_DT_INI:Number(start.replaceAll('-','')),ENT_DT_FIM:end.replaceAll('-','')
        }},false,undefined,60000);
        const dates=new Map(), movements=new Set();
        for(const row of decode(reply)){
          const date=dateKey(row.cc077_dt_movto), code=String(row.cc077_nr_filial??'');
          const label=name(row.ad002_vc_filial), sales=numeric(row.cc077_vl_vendas);
          if(date<start||date>end||Number(row.cc077_it_situac)!==2||
            !code||!label||!Number.isFinite(sales))continue;
          const movement=JSON.stringify([code,date,row.cc077_nr_caixa,row.cc077_nr_movto]);
          if(movements.has(movement))continue;
          movements.add(movement);
          const id=JSON.stringify([code,label,date]);
          dates.set(id,(dates.get(id)??0)+Math.round(sales*100));
        }
        const rows=[...dates].map(([id,value])=>[...JSON.parse(id),value]);
        try{localStorage.setItem(key,JSON.stringify({end,rows}));}catch{}
        return rows;
      })();
      annualRequests.set(key,{end,request});
      request.catch(()=>{if(annualRequests.get(key)?.request===request)annualRequests.delete(key);});
    }
    const rows=await annualRequests.get(key).request;
    const selected=new Set(labels.map(name)), current=String(user.CompanyBranch.BranchNumber??'');
    const selectedDates=new Map(), found=new Set();
    for(const [code,label,date,value] of rows){
      if(selected.size?!selected.has(label):code!==current)continue;
      found.add(label);
      selectedDates.set(date,(selectedDates.get(date)??0)+value);
    }
    if(selected.size&&found.size!==selected.size)return null;
    return averagesByDay(selectedDates);
  }

  function averagesByDay(dates){
    const totals=Array(31).fill(0), counts=Array(31).fill(0);
    for(const [date,cents] of dates){
      const slot=Number(date.slice(-2))-1;
      totals[slot]+=cents;
      counts[slot]++;
    }
    return totals.map((value,index)=>counts[index]?value/counts[index]/100:null);
  }

  function create(signal,paint){
    let pending=false,requested='',token=0,queued=null,companyBranches;
    const liveCache=new Map();
    function invalidate(){requested='';queued=null;token++;}
    async function run(today,labels,snapshot,notify){
      const injector=window.angular?.element(document.body).injector();
      const user=injector?.get('FacAppParameter').getUser();
      const company=user?.CompanyBranch?.CompanyNumber, current=user?.CompanyBranch?.BranchNumber;
      if(company==null||user.UserNr==null||current==null)throw Error('Sessão indisponível');
      const api=injector.get('FacNodeHttp');
      const query=(path,parameters)=>api.Post('QueryApi',{Query:path,QueryParameter:parameters},false,undefined,20000).then(decode);
      const companyKey=user.UserNr+'/'+company+'/'+today;
      if(companyBranches?.key!==companyKey){
        const list=(await query('site/Corp/QueryGetFilial',{Transacao:'H02SF0104D'}))
          .map(row=>({code:String(row.ad002_nr_filial??''),label:String(row.ad002_vc_filial??'').trim()}))
          .filter(branch=>/^\d+$/.test(branch.code)&&branch.label);
        companyBranches={key:companyKey,list};
        liveCache.clear();
      }
      const branches=companyBranches.list;
      if(signal.aborted||!notify())return;
      if(!branches.length||new Set(branches.map(b=>name(b.label))).size!==branches.length||
        new Set(branches.map(b=>b.code)).size!==branches.length)throw Error('Filiais indisponíveis');
      const wanted=labels.length
        ?labels.map(label=>branches.find(branch=>name(branch.label)===name(label)))
        :[branches.find(branch=>branch.code===String(current))];
      if(wanted.some(branch=>!branch))throw Error('Seleção de filiais indisponível');

      const first=shift(today,-56), last=shift(today,-1);
      const codes=branches.map(branch=>branch.code).sort().join(',');
      const storageKey='qook.forecast.v1:'+user.UserNr+'/'+company+'/'+codes;
      const buildHistory=async()=>{
        let saved=memory.get(storageKey);
        try{
          const stored=JSON.parse(localStorage.getItem(storageKey));
          if(stored?.through&&(!saved?.through||stored.through>=saved.through))saved=stored;
        }catch{}
        if(!saved?.days||!Array.isArray(saved.covered))saved={days:{},covered:[],through:''};
        if(saved.through===last)return saved;
        const covered=new Set(saved.covered.filter(date=>date>=first&&date<=last));
        for(const branch of branches){
          const entries=Object.entries(saved.days[branch.code]??{}).filter(([date])=>date>=first&&date<=last);
          saved.days[branch.code]=Object.fromEntries(entries);
        }
        const next=saved.through&&saved.through>=first?shift(saved.through,1):first;
        for(let de=next;de<=last;){
          if(signal.aborted||!notify())return null;
          const ate=shift(de,30)<last?shift(de,30):last;
          const rows=await exportHistory(injector.get('FacNodeWs'),branches,de,ate,signal);
          if(signal.aborted||!notify())return null;
          if(rows){
            for(const branch of branches)Object.assign(saved.days[branch.code],rows[branch.code]);
            for(let date=de;date<=ate;date=shift(date,1))covered.add(date);
          }
          saved.through=ate;
          saved.covered=[...covered];
          memory.set(storageKey,saved);
          try{localStorage.setItem(storageKey,JSON.stringify(saved));}catch{}
          de=shift(ate,1);
        }
        return saved;
      };
      const history=navigator.locks
        ?await navigator.locks.request(storageKey,buildHistory):await buildHistory();
      if(!history||!notify()||signal.aborted)return;
      const covered=new Set(history.covered), times=[];
      let day=0,month=0;
      const charts=[];
      let dayComplete=true,monthComplete=true;
      for(const branch of wanted){
        if(!notify()||signal.aborted)return;
        const days=history.days[branch.code]??{}, base=baseline(days,covered,today,today);
        const when=new Date();
        if(dateFormat.format(when)!==today)return null;
        const [hour,minute,second]=clockFormat.format(when).split(':').map(Number);
        const clock=projectionClock(hour,minute,second);
        const cacheKey=JSON.stringify([companyKey,branch.code,snapshot,hour,minute]);
        let sample=liveCache.get(cacheKey);
        if(!sample){
          const rows=await query('site/Home/QueryGetChartsInfo',{DT_MOVTO:Number(today.replaceAll('-','')),CONSO:branch.code});
          sample={live:liveSeries(rows,branch.code,today),clock};
          if(liveCache.size>=32)liveCache.delete(liveCache.keys().next().value);
          liveCache.set(cacheKey,sample);
        }
        const {live,clock:sampleClock}=sample;
        const {cut,fraction}=sampleClock;
        times.push(sampleClock);
        const hourly=base?hourForecast(live.actual,base,cut,fraction):null;
        const prediction=hourly?forecastDay(live.actual,base,cut,live.sales,fraction,hourly):null;
        const future=futureDates(days,covered,today);
        const monthly=forecastMonth(days,covered,today,live,prediction,future);
        charts.push({live,hourly,future});
        if(prediction==null)dayComplete=false;
        else day+=prediction;
        if(monthly==null)monthComplete=false;
        else month+=monthly;
      }
      const firstTime=times[0],lastTime=times.at(-1);
      const elapsedLabel=time=>Math.floor(time.elapsed/60)+'h'+String(time.elapsed%60).padStart(2,'0');
      const period=lastTime?.beforeStart?'Dia operacional começa às 05h':firstTime?.label===lastTime?.label
        ?firstTime&&elapsedLabel(firstTime)+' decorridas · até '+firstTime.label
        :elapsedLabel(firstTime)+'–'+elapsedLabel(lastTime)+' decorridas';
      const combine=values=>{
        if(values.some(value=>!value))return null;
        return values[0].map((_,i)=>{
          const cells=values.map(value=>value[i]);
          return cells.some(value=>value==null)?null:cells.reduce((a,b)=>a+b,0);
        });
      };
      const daily=combine(charts.map(chart=>chart.live.daily?.map(value=>value??0)));
      return {day:dayComplete?day:null,month:monthComplete?month:null,period,cutoff:lastTime?.label,
        hourly:{actual:combine(charts.map(chart=>chart.live.actual)),
          forecast:combine(charts.map(chart=>chart.hourly)),annual:combine(charts.map(chart=>chart.live.annual))},
        daily:{actual:daily,forecast:combine(charts.map(chart=>chart.future)),
          today:dayComplete?day-charts.reduce((total,chart)=>total+chart.live.sales,0):null}
      };
    }

    function refresh(reference,labels,revision,snapshot){
      const today=dateFormat.format(new Date());
      if(dateKey(reference)&&dateKey(reference)!==today){
        invalidate();
        paint(null,'Disponível para hoje');
        return;
      }
      const key=JSON.stringify([today,labels,revision]);
      if(key===requested)return;
      requested=key;
      const id=++token;
      const valid=()=>!signal.aborted&&id===token;
      const execute=async()=>{
        if(!valid())return;
        pending=true;
        try{
          const result=await run(today,labels,snapshot,valid);
          if(valid()&&result)paint(result,'Histórico insuficiente');
        }catch(error){
          if(valid()){
            paint(null,'Dados indisponíveis');
            console.warn('[Qook Projeções]',error.message);
          }
        }finally{
          pending=false;
          const next=queued;
          queued=null;
          if(next)void next();
        }
      };
      paint(null,'Calculando…');
      if(pending)queued=execute;
      else void execute();
    }
    return {refresh,invalidate};
  }
  return {create,annual,decode,dateKey,shift,name,exportHistory,exportDailySales,exportDailyPurchases};
})();

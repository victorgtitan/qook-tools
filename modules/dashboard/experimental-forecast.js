// Histórico por movimento, sem persistir o XLSX nem dados de clientes.
const experimentalForecast=(()=>{
  const dateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Belem',year:'numeric',month:'2-digit',day:'2-digit'});
  const clockFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Belem',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  const dateKey=(value)=>String(value??'').trim()
    .replace(/^(\d{2})\/(\d{2})\/(\d{4})$/,'$3-$2-$1')
    .replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3')
    .replace(/^(\d{4}-\d{2}-\d{2})T.*$/,'$1');
  const shift=(date,days)=>new Date(Date.parse(date+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
  const hourIndex=hour=>(hour+19)%24;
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

  function forecastDay(actual,base,cut,sales,fraction=0){
    let remaining=0;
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
        remaining+=partial&&i===cut?estimate*(1-fraction):Math.max(0,estimate-actual[i]);
      }
    }
    return sales+Math.round(remaining);
  }

  function forecastMonth(days,covered,today,live,day){
    if(day==null)return null;
    const nextMonth=shift(today.slice(0,7)+'-01',32).slice(0,7)+'-01';
    let amount=live.month-live.sales+day;
    for(let date=shift(today,1);date<nextMonth;date=shift(date,1)){
      const expected=baseline(days,covered,date,today);
      if(!expected)return null;
      amount+=Math.round(sum(expected));
    }
    return amount;
  }

  function decode(response){
    if(Number(response?.Status)!==0)throw Error('Consulta recusada');
    const packed=typeof response.ResultSet==='string'?JSON.parse(response.ResultSet):response.ResultSet;
    const rows=packed?.ResultSet??packed;
    if(!Array.isArray(rows))throw Error('Resposta inválida');
    return rows.map(row=>Object.fromEntries(Object.entries(row).map(([key,value])=>[key.toLowerCase(),value])));
  }

  function liveSeries(rows,code){
    const selected=rows.filter(row=>Number(row.tp_reg)===12&&Number(row.nr_qtvend)===1);
    if(selected.length!==1||String(selected[0].it_camera)!==code)throw Error('Filial diferente');
    if(rows.some(row=>row.cd_erro!=null&&Number(row.cd_erro)!==0))throw Error('Consulta de vendas inválida');
    const summaries=rows.filter(row=>Number(row.tp_reg)===8);
    const sales=Math.round(numeric(summaries[0]?.vl_vndhj)*100);
    const month=Math.round(numeric(summaries[0]?.vl_vndmes)*100);
    if(summaries.length!==1||!Number.isFinite(sales)||!Number.isFinite(month))throw Error('Resumo indisponível');
    const actual=Array(24).fill(0), seen=new Set();
    for(const row of rows.filter(row=>Number(row.tp_reg)===9)){
      const hour=numeric(row.dt_movto), value=numeric(row.vl_vndhj);
      if(!Number.isInteger(hour)||hour<0||hour>=24||!Number.isFinite(value)||seen.has(hour))throw Error('Série horária inválida');
      seen.add(hour);
      actual[hourIndex(hour)]=Math.round(value*100);
    }
    if(Math.abs(sum(actual)-sales)>=5)throw Error('Série horária incompleta');
    return {actual,sales,month};
  }

  // Lê o diretório ZIP e os XMLs necessários, sem executar fórmulas.
  async function readHistory(buffer,branches,startDate,endDate){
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
    const fields=['filial','caixa','data','cupom','hora','total cupom'];
    const lookup=new Map(branches.map(branch=>[name(branch.label),branch.code]));
    const history=Object.fromEntries(branches.map(branch=>[branch.code,{}])), seen=new Set();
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
      (history[code][date]??=Array(24).fill(0))[hourIndex(hour)]+=Math.round(value*100);
    }
    if(!columns)throw Error('Colunas de vendas indisponíveis');
    return history;
  }

  async function exportHistory(socket,branches,de,ate,signal){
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
    if(signal.aborted)return null;
    const result=typeof reply==='string'?JSON.parse(reply):reply;
    if(!result?.Finalizar||!result.Retorno)throw Error('Exportação indisponível');
    const url=new URL(result.Retorno);
    if(url.origin!=='https://api.cloudfy.net.br'||!/\.xlsx$/i.test(url.pathname))throw Error('URL de exportação inválida');
    const response=await fetch(url,{cache:'no-store',signal});
    if(!response.ok)throw Error('Falha ao ler o histórico');
    return readHistory(await response.arrayBuffer(),branches,de,ate);
  }

  const memory=new Map();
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
      let dayComplete=true,monthComplete=true;
      for(const branch of wanted){
        if(!notify()||signal.aborted)return;
        const days=history.days[branch.code]??{}, base=baseline(days,covered,today,today);
        if(!base){dayComplete=false;monthComplete=false;continue;}
        const when=new Date();
        if(dateFormat.format(when)!==today)return null;
        const [hour,minute,second]=clockFormat.format(when).split(':').map(Number);
        const cut=hourIndex(hour);
        const cacheKey=JSON.stringify([companyKey,branch.code,snapshot,hour,minute]);
        let sample=liveCache.get(cacheKey);
        if(!sample){
          const rows=await query('site/Home/QueryGetChartsInfo',{DT_MOVTO:Number(today.replaceAll('-','')),CONSO:branch.code});
          sample={live:liveSeries(rows,branch.code),fraction:(minute*60+second)/3600};
          if(liveCache.size>=32)liveCache.delete(liveCache.keys().next().value);
          liveCache.set(cacheKey,sample);
        }
        const {live,fraction}=sample;
        times.push({elapsed:cut*60+minute,label:[hour,minute].map(value=>String(value).padStart(2,'0')).join(':')});
        const prediction=forecastDay(live.actual,base,cut,live.sales,fraction);
        const monthly=forecastMonth(days,covered,today,live,prediction);
        day+=prediction;
        if(monthly==null)monthComplete=false;
        else month+=monthly;
      }
      const firstTime=times[0],lastTime=times.at(-1);
      const elapsedLabel=time=>Math.floor(time.elapsed/60)+'h'+String(time.elapsed%60).padStart(2,'0');
      const period=firstTime?.label===lastTime?.label
        ?firstTime&&elapsedLabel(firstTime)+' decorridas · até '+firstTime.label
        :elapsedLabel(firstTime)+'–'+elapsedLabel(lastTime)+' decorridas';
      return {day:dayComplete?day:null,month:monthComplete?month:null,period};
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
  return {create};
})();

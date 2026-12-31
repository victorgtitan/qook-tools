// Conciliador de fechamento 0.2.6. Somente o controlador nativo efetiva.
syncQookTheme();
const norm=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toUpperCase().trim();
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=n=>(n/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
function cents(v){
  let s=String(v??'').replace(/^R\$\s*/,'').trim();
  if(s.includes(',')){
    if(!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,2}$/.test(s))throw Error('Confira o valor em reais.');
    s=s.replaceAll('.','').replace(',','.');
  }
  if(!/^-?\d+(?:\.\d{1,2}0*)?$/.test(s)||Math.abs(Number(s))>1e11)throw Error('Valor inválido ou incompleto.');
  return Math.round(Number(s)*100);
}
// Entrada humana pt-BR. Os campos numéricos da API conservam a semântica de cents.
function inputCents(value){
  const text=String(value??'').trim().replace(/^R\$\s*/,'');
  if(/^\d{1,3}(?:\.\d{3})+$/.test(text))return cents(text.replaceAll('.',''));
  if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$|^\d+\.\d{1,2}$/.test(text))
    throw Error('Confira o valor. Exemplo válido: 1.234,56.');
  return cents(text);
}
function indexTransactions(rows){
  const map=new Map();
  const key=(day,box,id)=>JSON.stringify([String(day),norm(box),String(id)]);
  for(const r of rows){
    const k=key(r.CC074_DT_MOVTO,r.CC074_VC_CAIXA,r.CC074_NR_CUPOM);
    if(!map.has(k))map.set(k,[]);
    map.get(k).push(r);
  }
  return (day,c)=>day&&norm(c.CC003_VC_CAIXA)&&String(c.CC072_NR_CUPOM??'').trim()?map.get(key(day,c.CC003_VC_CAIXA,c.CC072_NR_CUPOM))||[]:[];
}
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const clock=v=>String(v).padStart(6,'0').replace(/^(\d\d)(\d\d)(\d\d)$/,'$1:$2:$3');
const date=v=>String(v).replace(/^(\d{4})(\d\d)(\d\d)$/,'$3/$2/$1');
function nextDay(day){
  const d=new Date(Date.UTC(+day.slice(0,4),+day.slice(4,6)-1,+day.slice(6)+1));
  return isNaN(+d)?'':d.toISOString().slice(0,10).replaceAll('-','');
}
function couponMinute(c){
  const time=String(c.CC072_IT_HRFECHM??'').trim();
  if(!/^\d{1,6}$/.test(time))return '';
  const hh=clock(time);
  return /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(hh)?hh.slice(0,5):'';
}
function shiftWindow(m){
  const day=String(m.CC077_DT_MOVTO??'');
  const start=m.CC077_DT_ABERT;
  const end=String(m.CC077_DT_FECHAM).match(/^(\d\d\/\d\d)(?:\/(\d{4}))?\s+((?:[01]\d|2[0-3]):[0-5]\d)\b/);
  if(!/^\d{8}$/.test(day)||!end||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(start))return null;
  const next=nextDay(day);
  const closesOn=d=>end[1]===date(d).slice(0,5)&&(!end[2]||end[2]===d.slice(0,4));
  if(closesOn(day)&&end[3]>=start)return {start,end:end[3],day,endDay:day};
  if(closesOn(next)&&end[3]<start)return {start,end:end[3],day,endDay:next};
  return null;
}
function inShift(m,c,window=shiftWindow(m)){
  if(!window||String(m.CC077_NR_CAIXA)!==String(c.CC072_NR_CAIXA)||window.day!==String(c.CC072_DT_MOVTO))return false;
  const hh=couponMinute(c);
  return !!hh&&(window.day===window.endDay?hh>=window.start&&hh<=window.end:hh>=window.start||hh<=window.end);
}
function decompose(c,parts){
  const total=cents(c.CC072_VL_TOTAL);
  if(!parts.length||parts.some(p=>!p.CC074_NR_PAGTO)||new Set(parts.map(p=>String(p.CC074_NR_PAGTO))).size!==parts.length)throw Error('Pagamentos incompletos');
  const result=parts.map(p=>{
    const paid=cents(p.CC074_VL_PAGAME);
    if(paid<0)throw Error('Conferir composição');
    return {form:p.CC074_VC_FPAGAME,brand:p.CC074_VC_PRDCAR,network:p.CC074_VC_ADQUI,nsu:p.CC074_VC_NSU,number:p.CC074_NR_PAGTO,paid,back:0,net:paid};
  });
  // O troco pertence ao cupom. Abater primeiro da última parcela em dinheiro.
  let change=sum(result,p=>p.paid)-total;
  const cash=result.map((p,i)=>({p,seq:Number(parts[i].CC074_NR_PAGTO)}))
    .filter(x=>norm(x.p.form)==='DINHEIRO').sort((a,b)=>b.seq-a.seq);
  for(const {p} of cash){
    if(change<=0)break;
    p.back=Math.min(change,p.paid);
    p.net-=p.back;
    change-=p.back;
  }
  if(change!==0)throw Error('Conferir composição');
  return result;
}
const names={cash:'Dinheiro',credit:'Crédito',debit:'Débito',voucher:'Voucher',pix:'PIX',online:'Pagamentos online',other:'Outros',term:'Vendas a prazo'};
const defaults={from:'',to:'',duration:'',keep:false,cheque:true,online:'IFOOD,99 FOOD,99FOOD,BRENDI,GOOMER',pix:'PIX ADQUIRENTE',manual:'MANUAL,TRANSAÇÃO EXTERNA'};
const matches=(text,terms)=>terms.split(',').map(norm).some(t=>t&&norm(text).includes(t));
const manualName=value=>/\b(?:MANUAL|NAO[\s-]+INTEGRADO|EXTERN[OA])\b/.test(norm(value));
const pixAcquirer=value=>/\bPIX[\s-]+ADQUIRENTE\b/.test(norm(value));
const pixOption=o=>+o.CC004_IT_TPPAG===20&&pixAcquirer(o.CC063_VC_PRDCAR);
function manualOptions(all,model){
  const result=new Map();
  for(const o of all){
    const id=+o.CC004_IT_TPPAG,pix=pixOption(o);
    if(![20,21,40].includes(id)||!model.find(id)||!o.CC066_NR_PRDCAR||!o.CC066_NR_ADQUI||!o.CC004_IT_FPAGAME)continue;
    if(!pix&&!manualName(o.CC004_VC_FPAGAME))continue;
    const key=[pix?'pix':o.CC004_IT_FPAGAME,o.CC066_NR_ADQUI,o.CC066_IT_SEQ,o.CC066_NR_PRDCAR].join('/');
    if(!result.has(key)||manualName(o.CC004_VC_FPAGAME))result.set(key,o);
  }
  return [...result.values()];
}
function category(p,cfg){
  const t=+p.CC078_IT_TPPAG,b=p.CC063_VC_PRDCAR;
  if(t===20&&(pixAcquirer(b)||matches(b,cfg.pix)))return 'pix';
  if(t===21&&(matches(b,cfg.online)||/PGTO ONLINE|PAGAMENTO ONLINE/.test(norm(p.CC004_VC_FPAGAME))))return 'online';
  return ({20:'debit',21:'credit',40:/VOUCHER/.test(norm(p.CC004_VC_FPAGAME))?'voucher':'other'})[t];
}
function query(service,Query,Parameters){
  return new Promise((resolve,reject)=>{
    const fail=()=>{clearTimeout(timer);reject(Error('Falha ao consultar '+Query.split('/').pop()));};
    const timer=setTimeout(fail,45000);
    try{service.Exec({Query,Parameters,ShowWaitWindow:false,Timeout:40000,OnError:fail,OnSucess(rows){
      clearTimeout(timer);
      if(!Array.isArray(rows)||rows.some(r=>+r.CD_ERRO<0))return fail();
      resolve(rows);
    }});}catch{fail();}
  });
}
const paymentLabel=v=>norm(v).replace(/[^A-Z0-9]+/g,' ').trim();
const paymentType=v=>paymentLabel(v).match(/\b(CREDITO|DEBITO|VOUCHER|PIX|ONLINE)\b/)?.[1]||'';
function cardBrand(value,type){
  const label=paymentLabel(value).replace(/^(VC|VISA) ELECTRON$/,'VISA ELECTRON');
  return type==='DEBITO'&&/^(MASTER CARD|MASTERCARD|MAESTRO)$/.test(label)?'MAESTRO':label;
}
function matchCardParts(parts,transactions,couponTotal,mixed){
  const candidates=parts.map(p=>{
    const type=paymentType(p.form),brand=cardBrand(p.brand,type),network=paymentLabel(p.network);
    if(!type||mixed&&!brand||manualName(p.form))return [];
    const hits=transactions.filter(t=>{
      const nsu=String(t.CC074_VC_NSU??'').trim();
      const typeTEF=t.qookPaymentType||paymentType(t.CC074_VC_FPAGAME);
      const paid=cents(t.CC074_VL_PAGAME);
      return nsu&&p.net===paid&&(!typeTEF||typeTEF===type)&&
        (!brand||brand===cardBrand(t.CC074_VC_PRDCARI,type))&&
        (!p.nsu||String(p.nsu).trim()===nsu)&&
        (mixed||cents(t.CC074_VL_TOTAL)===couponTotal);
    });
    const sameNetwork=t=>{
      const label=paymentLabel(t.CC074_VC_ADQUI);
      return !network||!label||network===label;
    };
    const direct=hits.filter(sameNetwork);
    if(direct.length||!mixed)return direct;
    // The same acquirer can have different labels in the payment and card reports.
    return hits.filter(t=>cents(t.CC074_VL_TOTAL)===couponTotal);
  });
  const nsu=t=>String(t.CC074_VC_NSU).trim();
  const uses=new Map();
  for(const hits of candidates)for(const t of hits){
    const id=nsu(t);
    uses.set(id,(uses.get(id)||0)+1);
  }
  const signatures=candidates.map(hits=>JSON.stringify(hits.map(nsu).sort()));
  const groupSizes=new Map();
  for(const signature of signatures)groupSizes.set(signature,(groupSizes.get(signature)||0)+1);
  return candidates.map((hits,i)=>{
    const grouped=hits.length>1&&new Set(hits.map(nsu)).size===hits.length&&
      groupSizes.get(signatures[i])===hits.length&&hits.every(t=>uses.get(nsu(t))===hits.length);
    return {
      link:hits.length===1&&uses.get(nsu(hits[0]))===1?hits[0]:null,
      groupNSUs:grouped?hits.map(nsu).sort():[],
      ambiguous:!grouped&&(hits.length>1||hits.length===1&&uses.get(nsu(hits[0]))>1)
    };
  });
}
function receiptNSU(c,p,pays,transactions){
  if(!c.CC003_VC_CAIXA||c.CC072_NR_CUPOM==null||!c.CC072_DT_MOVTO)return '';
  const parts=pays.map(a=>({form:a.CC074_VC_FPAGAME,brand:a.CC074_VC_PRDCAR,network:a.CC074_VC_ADQUI,
    nsu:a.CC074_VC_NSU,net:cents(a.CC074_VL_PAGAME)}));
  return matchCardParts(parts,indexTransactions(transactions)(c.CC072_DT_MOVTO,c),cents(c.CC072_VL_TOTAL),parts.length>1)
    [pays.indexOf(p)]?.link?.CC074_VC_NSU||'';
}
function signedInput(p,n){
  return p.base==null&&[0,73].includes(p.id)?-Math.abs(n):n;
}
function build(s,cfg){
  const moves=s.RS_MOVIMENTOS?.length?s.RS_MOVIMENTOS:[s.RS_FECHAMENTO];
  const again=+s.RS_FECHAMENTO.CC077_IT_SITUAC===3;
  const forms=s.RS_FORMASPAGTO.map(src=>{
    const id=+src.CC077_IT_TPPAG,calc=cents(src.CC077_VL_CALC),info=cents(src.CC077_VL_INF);
    const prev=src.CC077_VL_CONCI==null?null:cents(src.CC077_VL_CONCI);
    const value=[50,69].includes(id)?calc:again&&prev!=null?prev:([10,30].includes(id)?info:prev??calc);
    return {id,src,calc,info,prev,value,group:({10:'cash',30:cfg.cheque?'pix':'other',50:'term',69:'pix'})[id]};
  });
  const cards=s.RS_PAGAMENTOS.map(src=>{
    const id=+src.CC078_IT_TPPAG,tef=cents(src.CC078_VL_VNDTEF),pos=cents(src.CC078_VL_VNDPOS);
    const group=category(src,cfg);
    if(!group||!forms.some(f=>f.id===id))throw Error('Modalidade desconhecida');
    return {src,id,group,tef,pos,base:tef+pos,value:tef+pos,manual:group==='pix'||manualName(src.CC004_VC_FPAGAME)||matches(src.CC004_VC_FPAGAME,cfg.manual)};
  });
  const find=id=>forms.find(f=>f.id===id);
  if(!cards.length&&forms.some(f=>[20,21,40].includes(f.id)&&f.calc))throw Error('Aguardando cartões');
  if(!find(10)||!find(0)||new Set(forms.map(f=>f.id)).size!==forms.length)throw Error('Composição especial');
  const gaps=forms.filter(f=>[20,21,40].includes(f.id)).map(f=>({...f,gap:f.calc-sum(cards.filter(p=>p.id===f.id),p=>p.base)})).filter(f=>f.gap);
  for(const p of [...forms,...cards])p.initial=p.value;
  return {cards,forms,moves,again,find,gaps,checked:new Set()};
}
// Transfere apenas para a revisão nativa. TEF e identificadores ficam intactos.
function pixDays(f){
  const buckets=new Map();
  for(const e of f.entries||[]){
    if(!buckets.has(e.day))buckets.set(e.day,{day:e.day,n:0,amount:0});
    const row=buckets.get(e.day);
    row.n++;row.amount+=e.net;
  }
  return [...buckets.values()].sort((a,b)=>a.day.localeCompare(b.day));
}
// A cobertura dos cupons não altera o fechamento nem cria pagamentos.
function pixCoverage(f,byMove){
  const entries=f.entries||[],amount=sum(entries,e=>e.net),gap=f.calc-amount;
  if(!gap)return '';
  const note=n=>'R$ '+fmt(Math.abs(n))+(n>0?' sem vínculo com cupom':' a mais nos cupons');
  const details=[];
  if(byMove&&sum([...byMove.values()],v=>v.get(f.id)??0)===f.calc){
    for(const [m,values] of byMove){
      const diff=(values.get(f.id)??0)-sum(entries,e=>e.move===m?e.net:0);
      if(diff)details.push((m.CC003_VC_CAIXA||'Caixa '+m.CC077_NR_CAIXA)+' · Mov. '+m.CC077_NR_MOVTO+' · '+note(diff));
    }
  }
  return 'Cupons vinculados: R$ '+fmt(amount)+' de R$ '+fmt(f.calc)+' · '+(details.join(' / ')||note(gap));
}
function ticketHints(f,moves,byMove){
  if(f.id!==30||f.coverageError||!f.tickets?.length||f.calc<=sum(f.entries,e=>e.net))return [];
  const result=[];
  for(const move of moves){
    const expected=moves.length===1?f.calc:byMove?.get(move)?.get(30);
    const gap=expected-sum(f.entries,e=>e.move===move?e.net:0);
    const candidates=f.tickets.filter(t=>t.move===move&&t.net===gap);
    if(gap>0&&candidates.length===1)result.push(candidates[0]);
  }
  return result;
}
function brandChoices(options,form='',network=''){
  const key=o=>[o.CC066_NR_ADQUI,o.CC066_IT_SEQ].join('/');
  const forms=new Map(),networks=new Map(),products=new Map();
  options.forEach((o,i)=>{
    const pix=pixOption(o),id=pix?'pix-acquirer':String(o.CC004_IT_FPAGAME);
    forms.set(id,pix?'PIX ADQUIRENTE':o.CC004_VC_FPAGAME);
    if(id!==form)return;
    networks.set(key(o),o.CC062_VC_ADQUI);
    if(key(o)===network)products.set(String(i),o.CC063_VC_PRDCAR);
  });
  return {forms,networks,products};
}
function addedBrand(option,day,q,value,model,cfg){
  if(!option||!Number.isInteger(q)||q<1||value<=0||!/^\d{8}$/.test(day))throw Error('Confira a bandeira, a data, a quantidade e o valor.');
  const id=+option.CC004_IT_TPPAG;
  const src={Novo:true,Editar:true,CC078_IT_TPPAG:option.CC004_IT_TPPAG,CC078_IT_FPAGAME:option.CC004_IT_FPAGAME,
    CC004_VC_FPAGAME:option.CC004_VC_FPAGAME,CC078_NR_ADQUI:option.CC066_NR_ADQUI,CC078_IT_SEQAD:option.CC066_IT_SEQ,
    CC062_VC_ADQUI:option.CC062_VC_ADQUI,CC078_NR_PRDCAR:option.CC066_NR_PRDCAR,CC063_VC_PRDCAR:option.CC063_VC_PRDCAR,
    CC078_DT_VENC:day,CC078_IT_QTPAGAME:String(q),CC078_VL_VNDTEF:'0,00',CC078_VL_VNDPOS:fmt(value)};
  const group=category(src,cfg);
  if(!model.find(id)||!group||!src.CC078_IT_FPAGAME||!src.CC078_NR_ADQUI||!src.CC078_NR_PRDCAR)throw Error('Combinação indisponível na filial.');
  const row={id,src,group,base:0,tef:0,pos:0,value,initial:0,manual:true,added:true};
  if(model.cards.some(p=>paymentKey(p)===paymentKey(row)&&String(p.src.CC078_IT_SEQAD??'')===String(src.CC078_IT_SEQAD??'')))throw Error('Essa combinação já existe nessa data. Edite o valor da linha existente.');
  return row;
}
function transfer(s,b,note){
  const {cards,forms}=b;
  if(cards.some(p=>p.value<p.tef))throw Error('O total não pode ser inferior ao TEF registrado.');
  const snapshot=[s.RS_GUID,s.TotalDebito,s.TotalCredito,s.TotalOutros,s.RS_FECHAMENTO.CC077_VC_OBS];
  const added=cards.filter(p=>p.added);
  if(added.some(p=>p.value<=0))throw Error('Informe um valor positivo ou remova a bandeira adicionada.');
  const size=s.RS_PAGAMENTOS?.length;
  const old=cards.map(p=>p.src.CC078_VL_VNDPOS),prior=forms.map(f=>f.src.CC077_VL_CONCI);
  const restore=()=>{
    if(added.length)s.RS_PAGAMENTOS.splice(size);
    cards.forEach((p,i)=>p.src.CC078_VL_VNDPOS=old[i]);
    forms.forEach((f,i)=>f.src.CC077_VL_CONCI=prior[i]);
    [s.RS_GUID,s.TotalDebito,s.TotalCredito,s.TotalOutros,s.RS_FECHAMENTO.CC077_VC_OBS]=snapshot;
  };
  try{
    for(const p of added)s.RS_PAGAMENTOS.push(p.src);
    cards.forEach(p=>{if(p.value!==p.base)p.src.CC078_VL_VNDPOS=fmt(p.value-p.tef);});
    if(cards.length){
      s.CalculaTotalCartoes();
      s.ConfirmarPagamentosRedes();
      if(s.RS_GUID===snapshot[0]||s.RS_GUID?.length!==cards.length||cards.some((p,i)=>cents(s.RS_GUID[i].NR_NUM03)!==p.value))throw Error('Confira as bandeiras na tela original.');
    }
    for(const f of forms){
      const part=cards.filter(p=>p.id===f.id);
      if(part.length){
        if(cents(f.src.CC077_VL_CONCI)!==sum(part,p=>p.value))throw Error('Total de cartões incompatível.');
      }else if([10,30].includes(f.id)||[0,70,73].includes(f.id)&&f.value!==f.prev){
        f.src.CC077_VL_CONCI=fmt(f.value);
        if(cents(s.ParseValor(f.src.CC077_VL_CONCI))!==f.value)throw Error('Formato monetário incompatível.');
      }else f.src.CC077_VL_CONCI=prior[forms.indexOf(f)];
    }
    s.RS_FECHAMENTO.CC077_VC_OBS=note;
    return restore;
  }catch(e){
    restore();
    throw e;
  }
}
function needsCheck(b,g,cfg){
  if(g==='term')return false;
  const forms=b.forms.filter(f=>f.group===g||g==='cash'&&[0,70,73].includes(f.id));
  if(forms.some(f=>f.calc!==f.info||f.calc!==f.value||f.id===30&&cfg.cheque&&!!f.calc))return true;
  const cards=b.cards.filter(p=>p.group===g);
  return cards.some(p=>p.base!==p.value||g!=='online'&&p.manual&&!!p.base||
    b.forms.some(f=>f.id===p.id&&(f.calc!==f.info||b.gaps.some(x=>x.id===f.id))));
}
function saleDate(src){
  const d=String(src.CC078_DT_VENC??'');
  return /^\d{8}$/.test(d)&&d!=='00000000'?d:'';
}
// Apenas a apresentação é agregada. Cada linha nativa continua editável na origem.
function brandRows(rows){
  const groups=new Map();
  for(const p of rows){
    const a=p.src,d=saleDate(a);
    const k=!p.added&&p.base!=null&&d&&a.CC078_NR_ADQUI!=null&&a.CC078_NR_PRDCAR!=null?
      JSON.stringify([p.group,p.id,a.CC078_NR_ADQUI,a.CC078_NR_PRDCAR,d,p.manual]):p;
    if(!groups.has(k))groups.set(k,[]);
    groups.get(k).push(p);
  }
  const compare=(a,b)=>String(a??'').localeCompare(String(b??''),'pt-BR',{sensitivity:'base',numeric:true});
  return [...groups.values()].sort(([a],[b])=>
    compare(saleDate(a.src),saleDate(b.src))||
    compare(a.src.CC063_VC_PRDCAR,b.src.CC063_VC_PRDCAR)||
    compare(a.src.CC062_VC_ADQUI,b.src.CC062_VC_ADQUI));

}
function couponDay(m,c){
  // A data de movimento permanece a da abertura mesmo após a meia-noite.
  const day=String(c.CC072_DT_MOVTO);
  if(String(m.CC077_NR_CAIXA)!==String(c.CC072_NR_CAIXA)||String(m.CC077_DT_MOVTO)!==day)return '';
  const window=shiftWindow(m);
  return inShift(m,c,window)&&couponMinute(c)<window.start?window.endDay:day;
}
function indexShifts(moves,coupons){
  const matches=new Map(),byTime=new Set(),conflicts=new Set(),excluded=new Map();
  const windows=new Map(moves.map(m=>[m,shiftWindow(m)]));
  for(const c of coupons){
    const candidates=moves.filter(m=>String(m.CC077_NR_CAIXA)===String(c.CC072_NR_CAIXA)&&
      String(m.CC077_DT_MOVTO)===String(c.CC072_DT_MOVTO));
    const native=Number(c.CC072_NR_MOVTO);
    if(native>0){
      const exact=candidates.filter(m=>Number(m.CC077_NR_MOVTO)===native);
      matches.set(c,exact);
      if(exact.length===1&&!inShift(exact[0],c,windows.get(exact[0])))conflicts.add(c);
      if(exact.length!==1)excluded.set(c,exact.length?'Identificador nativo duplicado':'Movimento nativo indisponível');
      continue;
    }
    // Caixa, data e horário precisam identificar um único movimento no dia.
    const timed=candidates.filter(m=>inShift(m,c,windows.get(m)));
    if(timed.length===1&&candidates.every(m=>windows.get(m))){
      matches.set(c,timed);
      byTime.add(c);
    }else{
      matches.set(c,[]);
      excluded.set(c,timed.length>1?'Horário em mais de um movimento':
        !couponMinute(c)||candidates.some(m=>!windows.get(m))?'Horário indisponível para confirmar o vínculo':'Horário fora dos movimentos consultados');
    }
  }
  return {matches,byTime,conflicts,excluded};
}
// Horários de referência são locais à filial e nunca alteram o caixa nativo.
function shiftWarnings(m,cfg){
  const minutes=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)?Number(t.slice(0,2))*60+Number(t.slice(3)):null;
  const start=minutes(m.CC077_DT_ABERT),end=minutes(String(m.CC077_DT_FECHAM).slice(-5));
  if(start==null||end==null)return [];
  const overnight=!String(m.CC077_DT_FECHAM).startsWith(date(m.CC077_DT_MOVTO).slice(0,5));
  const duration=end-start+(overnight?1440:0),alerts=[];
  const from=minutes(cfg.from),to=minutes(cfg.to);
  if(from!=null&&start<from)alerts.push('Abertura antecipada às '+m.CC077_DT_ABERT);
  if(to!=null&&end+(overnight?1440:0)>to+(to<(from??(overnight?start:0))?1440:0))alerts.push('Encerramento após o limite da filial');
  if(+cfg.duration>0&&duration>cfg.duration*60)alerts.push('Duração acima de '+cfg.duration+' h');
  return alerts;
}
// O vencimento da adquirente não é a data da venda. Usar o dia civil do cupom.
// A divisão cronológica é uma hipótese de auditoria, nunca uma alteração financeira.
function cardEvidence(models,transactions,coupons,shifts){
  const result=new Map(),buckets=new Map(),byCoupon=new Map();
  const key=(box,day,network,brand,sale)=>JSON.stringify([norm(box),String(day),String(network),String(brand),sale]);
  const receipt=(name,day,id)=>JSON.stringify([norm(name),String(day),String(id)]);
  for(const c of coupons){
    if(+c.CC072_IT_SITUAC!==9)continue;
    const k=receipt(c.CC003_VC_CAIXA,c.CC072_DT_MOVTO,c.CC072_NR_CUPOM);
    byCoupon.set(k,byCoupon.has(k)?null:c);
  }
  for(const model of models){
    const m=model.moves[0];
    for(const p of model.cards){
      const a=p.src;
      if(!m.CC003_VC_CAIXA||!saleDate(a)||!a.CC078_NR_ADQUI||!a.CC078_NR_PRDCAR)continue;
      const k=key(m.CC003_VC_CAIXA,m.CC077_DT_MOVTO,a.CC078_NR_ADQUI,a.CC078_NR_PRDCAR,saleDate(a));
      if(!buckets.has(k))buckets.set(k,{groups:new Map(),links:[]});
      const {groups}=buckets.get(k);
      if(!groups.has(m))groups.set(m,[]);
      groups.get(m).push(p);
    }
  }
  for(const a of transactions){
    const c=byCoupon.get(receipt(a.CC074_VC_CAIXA,a.CC074_DT_MOVTO,a.CC074_NR_CUPOM));
    if(!c||cents(c.CC072_VL_TOTAL)!==cents(a.CC074_VL_TOTAL))continue;
    const days=new Set(shifts.matches.get(c).map(m=>couponDay(m,c)));
    if(days.size!==1||days.has(''))continue;
    buckets.get(key(a.CC074_VC_CAIXA,a.CC074_DT_MOVTO,a.CC074_NR_ADQUI,a.CC074_NR_PRDCAR,[...days][0]))?.links.push({a,c});
  }
  for(const {groups,links} of buckets.values()){
    if(!links.length||new Set(links.map(x=>x.a.CC074_VC_NSU)).size!==links.length||links.some(x=>!x.a.CC074_VC_NSU))continue;
    const ordered=[...groups.keys()].sort((a,b)=>a.CC077_NR_MOVTO-b.CC077_NR_MOVTO);
    if(ordered.some(m=>!(+m.CC077_NR_MOVTO>0))||new Set(ordered.map(m=>+m.CC077_NR_MOVTO)).size!==ordered.length)continue;
    const time=x=>clock(x.c.CC072_IT_HRFECHM);
    links.sort((a,b)=>time(a).localeCompare(time(b))||a.c.CC072_NR_CUPOM-b.c.CC072_NR_CUPOM);
    const plan=[];
    let offset=0;
    for(const m of ordered){
      const cards=groups.get(m),count=quantity(cards);
      if(!count||offset+count>links.length||offset&&time(links[offset-1])===time(links[offset]))break;
      const slice=links.slice(offset,offset+count);
      if(slice.some(x=>String(x.c.CC072_NR_CAIXA)!==String(m.CC077_NR_CAIXA))||
         sum(cards,p=>p.base)!==sum(slice,x=>cents(x.a.CC074_VL_PAGAME)))break;
      plan.push({m,slice});offset+=count;
    }
    if(plan.length!==ordered.length||offset!==links.length)continue;
    for(const {m,slice} of plan)for(const {c} of slice){
      if(!result.has(c))result.set(c,new Set());
      result.get(c).add(m);
    }
  }
  return result;
}
function fiscalRows(coupons,documents,moves,selected,day){
  const shifts=indexShifts(moves,coupons);
  const byCupom=new Map(), byDocument=new Map(), seen=new Set();
  for(const c of coupons){
    if(+c.CC072_IT_SITUAC!==9)continue;
    const key=JSON.stringify([c.CC072_DT_MOVTO,c.CC072_NR_CAIXA,c.CC072_NR_CUPOM].map(String));
    if(seen.has(key))continue;
    seen.add(key);
    const id=String(c.CC072_NR_CUPOM??'');
    if(!byCupom.has(id))byCupom.set(id,[]);
    byCupom.get(id).push(c);
  }
  const issued=n=>String(n.cc081_it_situac)==='20'&&norm(n.cc081_vc_situac)==='EMITIDA'&&/^\d{44}$/.test(String(n.cc081_vc_chave));
  const docKey=n=>JSON.stringify([n.cc081_vc_chave,n.cc081_vc_nnfe,n.cc081_dt_emiss,n.cc081_nr_cupom,n.cc081_it_situac,n.cc081_vl_total].map(String));
  for(const document of documents){
    const n=Object.fromEntries(Object.entries(document).map(([key,value])=>[key.toLowerCase(),value]));
    if(n.cc081_dt_emiss==null||n.cc081_it_situac==null)throw Error('A consulta não retornou os campos fiscais esperados.');
    byDocument.set(docKey(n),n);
  }
  const notes=[...byDocument.values()], consumed=new Set(), rows=[];
  const notesByCupom=new Map();
  for(const n of notes){
    const id=String(n.cc081_nr_cupom??'');
    if(!notesByCupom.has(id))notesByCupom.set(id,[]);
    notesByCupom.get(id).push(n);
  }
  const all=moves.every(m=>selected.includes(m));
  const selectedBoxes=new Set(selected.map(m=>String(m.CC077_NR_CAIXA)));
  for(const [id,sales] of byCupom)for(const c of sales){
    const shift=shifts.matches.get(c),move=shift.length===1?shift[0]:null;
    const emissionDay=move?couponDay(move,c):day;
    const docs=(notesByCupom.get(id)||[]).filter(n=>[day,emissionDay].includes(String(n.cc081_dt_emiss)));
    for(const n of docs)consumed.add(n);
    if(move?!selected.includes(move):!selectedBoxes.has(String(c.CC072_NR_CAIXA)))continue;
    const active=docs.filter(issued);
    const sale=cents(c.CC072_VL_TOTAL);
    const ambiguous=!move||sales.length>1;
    const fiscal=ambiguous?null:sum(active,n=>cents(n.cc081_vl_total));
    const status=ambiguous?'Vínculo ambíguo':active.length>1?'Mais de uma nota emitida':
      !docs.length?'Sem documento localizado':!active.length?'Revisar situação fiscal':
      fiscal!==sale?'Valor divergente':docs.some(n=>!issued(n))?'Emitida com histórico fiscal':'Vinculado';
    rows.push({id,box:c.CC003_VC_CAIXA,sale,fiscal,status,docs});
  }
  if(all)for(const n of notes){
    if(consumed.has(n)||String(n.cc081_dt_emiss)!==day)continue;
    rows.push({id:n.cc081_nr_cupom||'',box:'',sale:null,fiscal:issued(n)?cents(n.cc081_vl_total):0,status:'Nota sem cupom no recorte',docs:[n]});
  }
  return rows;
}
function advanceKey(c,p){
  return JSON.stringify([c.CC072_DT_MOVTO,c.CC072_NR_CAIXA,c.CC072_NR_CUPOM,p.CC074_NR_PAGTO].map(String));
}
function paymentDifferences(model){
  const differences=new Map();
  const add=(group,value)=>differences.set(group,(differences.get(group)||0)+value);
  for(const f of model.forms){
    const cards=model.cards.filter(p=>p.id===f.id);
    if(!cards.length){
      const group=f.group||([0,70,73].includes(f.id)?'cash':'system');
      if(group!=='system')add(group,f.value-f.calc);
      continue;
    }
    const groups=new Set(cards.map(p=>p.group));
    for(const p of cards)add(p.group,p.value-p.base);
    // Quando a modalidade nativa reúne mais de um grupo, o saldo entre
    // sistema e bandeiras não pode ser atribuído a um deles.
    add(groups.size===1?[...groups][0]:'system',sum(cards,p=>p.base)-f.calc);
  }
  return differences;
}
function movementDifference(model){
  return sum([...paymentDifferences(model).values()],value=>value);
}
function differenceDestinations(batch,models){
  const routes=[];
  const remaining=paymentDifferences(batch);
  models.forEach((model,index)=>{
    if(!model)return;
    for(const [group,value] of paymentDifferences(model)){
      if(value)routes.push({index,group,value});
      remaining.set(group,(remaining.get(group)||0)-value);
    }
  });
  if(models.every(Boolean)){
    for(const [group,value] of remaining)if(value)routes.push({index:-1,group,value});
  }
  return routes;
}
function liveTotal(total,current){
  if(total===current)return movementDifference(total);
  return movementDifference(total)+sum([...current.forms,...current.cards],p=>p.value-(p.applied??p.initial));
}
function diagnoses(b){
  const out=[];
  for(const f of b.gaps)out.push(['system','Inconsistência sistêmica',f.src.CC077_VC_TPPAG,'Bandeiras − sistema',-f.gap]);
  return out;
}
function countForm(form,cfg){
  const f=norm(form);
  if(/PRAZO/.test(f))return 50;
  if(/CHEQUE/.test(f))return 30;
  if(/PIX/.test(f))return manualName(f)||matches(f,cfg.manual)?30:69;
  return null;
}
function quantity(rows){
  let n=0;
  for(const p of rows){
    const q=p.base!=null?p.src.CC078_IT_QTPAGAME:p.count;
    if(!/^\d+$/.test(String(q))){
      if(p.base==null&&!p.calc&&!p.info&&!p.value)continue;
      return null;
    }
    n+=Number(q);
  }
  return n;
}
function paymentKey(p){
  if(p.base==null)return 'f'+p.id;
  return [p.id,...['IT_FPAGAME','NR_ADQUI','NR_PRDCAR','DT_VENC'].map(k=>p.src['CC078_'+k])].join('/');
}
// Aplica apenas a variação desde a última troca de movimento, em centavos.
function directAdjustment(p){
  return p.added?0:p.value-p.initial-(p.allocated||0);
}
function movementPlan(total,part){
  if(total===part)return new Map();
  const plan=new Map();
  for(const p of [...part.forms,...part.cards]){
    const delta=p.value-(p.applied??p.initial);
    if(!delta)continue;
    const matches=[...total.forms,...total.cards].filter(a=>paymentKey(a)===paymentKey(p));
    if(matches.length!==1)throw Error('Sem correspondência única no lote. Revise o valor alterado.');
    const dest=matches[0];
    plan.set(dest,(plan.get(dest)??dest.value)+delta);
  }
  return plan;
}
function mergeMovement(total,part,resolve){
  const plan=movementPlan(total,part);
  if(total===part)return;
  const allocation=new Map();
  for(const [p,n] of plan){
    const delta=n-p.value,prior=directAdjustment(p);
    allocation.set(p,(p.allocated||0)+delta);
    if(prior&&delta){
      if(!resolve)throw Error('Revise o ajuste em Todos antes de somar.');
      const decision=resolve(p,n-prior,n);
      if(decision==='replace')plan.set(p,n-prior);
      else if(decision!=='add')throw Error('Alterações mantidas no movimento.');
    }
  }
  for(const [p,n] of plan){
    if(p.base==null&&[0,73].includes(p.id)?n>0:n<(p.tef||0))throw Error('O ajuste conflita com o total do lote. Revise o valor.');
  }
  for(const [p,n] of plan){
    p.value=n;p.allocated=allocation.get(p);
    total.checked.delete(p.group||'cash');
  }
  for(const p of [...part.forms,...part.cards])p.applied=p.value;
}
const style=String.raw`
.qfc-off{display:none!important}
.qfc{--a:var(--qook-accent,#175883);--line:#dfe5ea;--soft:var(--qook-soft,#f2f6f9);--brand:var(--qook-theme,#1976d2);--fg:var(--qook-contrast,white);color:#263740;background:#f4f6f8;padding:12px;font:14px/1.4 Roboto,Arial,sans-serif;font-variant-numeric:tabular-nums;text-align:left}
.qfc .bar,.qfc .row{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.qfc .row{justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)}
.qfc .grow{flex:1}
.qfc .box{background:#fff;border-radius:2px;min-width:0;margin-top:14px;padding:0 16px 12px;box-shadow:0 1px 4px #162c4230}
.qfc .columns{display:grid;grid-template-columns:minmax(290px,1fr) minmax(0,2.1fr);gap:14px;align-items:start}
.qfc .columns>div{min-width:0}
@media(max-width:1150px){.qfc .columns{grid-template-columns:100%}}
.qfc h3,.qfc h4{font:500 16px/1.4 Roboto,Arial,sans-serif;margin:0;color:var(--a)}
.qfc .box>h3:first-child,.qfc .section{margin:0 -16px 6px;padding:11px 16px;background:var(--brand);color:var(--fg);font-size:16px;font-weight:500;min-height:24px;display:flex;align-items:center;justify-content:space-between}
.qfc .action{border:0;border-radius:2px;color:var(--a);background:white;cursor:pointer;font:500 12px/32px Roboto,Arial,sans-serif;padding:0 12px;text-transform:uppercase;box-shadow:0 1px 3px #182c4140}
.qfc .action:hover{background:var(--soft)}
.qfc .action.main,.qfc .action[data-act^="check/"]{background:var(--brand);color:var(--fg)}
.qfc .action.active{color:#176746;background:#e8f6ef}
.qfc .action[data-act^="extract/"],.qfc .action[data-act^="audit/"]:not([data-act="audit/all"]){background:transparent;box-shadow:none;padding:0 5px;line-height:24px;color:var(--a)}
.qfc .section .action{color:inherit}
.qfc .top{background:white;border-bottom:1px solid var(--line);padding:6px 12px}
.qfc .top .active,.qfc .top [data-act="audit/all"]{box-shadow:none;border-bottom:2px solid var(--brand);background:white;color:var(--a);line-height:34px;padding:0 12px}
.qfc .top [data-act="audit/all"]:not(.active){border-color:transparent;color:#52616a}
.qfc .bad{color:#b4312b}.qfc .ok{color:#09714d}.qfc small,.qfc #qstatus{font-size:12px;color:#65737e}
.qfc .signals{display:grid;gap:5px;margin-top:10px}
.qfc .signals:empty{display:none}
.qfc .signal{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;border-left:3px solid currentColor;padding:7px 12px;font-size:13px;background:#fff5df;color:#895000}
.qfc #movement-notes .signal{margin-top:6px}
.qfc .signal.system{color:#633a99;background:#f2edfc}
.qfc .signal b{font-weight:500}
.qfc .signal strong{margin-left:auto}
.qfc .warn{color:#934b00;background:#fff4d9;padding:3px 6px;border-radius:3px;font-size:12px}
.qfc input[data-money],.qfc input[id],.qfc textarea{box-sizing:border-box;max-width:100%;font:inherit;color:inherit;background:white;border:1px solid #cfd8df;border-radius:2px;padding:6px 8px}
.qfc input[data-money]{width:100%;text-align:right;background:var(--soft);border-bottom-color:var(--brand)}
.qfc input[data-money]:focus{background:white;outline:2px solid var(--brand)}
.qfc input[data-money]:invalid{border-color:#b32d27}
.qfc .ledger .row{display:grid;grid-template-columns:1fr 118px;min-height:23px}
.qfc .ledger .row>span:last-child{text-align:right;padding-right:9px}
.qfc .ledger .row>span:has(input){padding:0}
.qfc .ledger .row:has(input),.qfc .ledger .subtotal{font-weight:500;background:var(--soft)}
.qfc .ledger .row:has(input){padding-left:6px}

.qfc .actions{display:flex;justify-content:flex-end;align-items:center;gap:10px;padding-top:10px}
.qfc .measures{display:grid;grid-template-columns:1.25fr repeat(3,1fr);margin-top:14px;background:#fff;box-shadow:0 1px 4px #162c4230;align-items:center}
.qfc .metric{padding:5px 18px;border-right:1px solid var(--line);font-size:13px;color:#52616a}
.qfc .metric:last-child{border:0}
.qfc .metric strong{display:block;white-space:nowrap;font-size:19px;font-weight:500;color:#243842;margin-top:4px}
.qfc .metric:first-child{background:var(--brand);color:var(--fg);padding:14px 18px;margin-right:12px}
.qfc .metric:first-child strong{font-size:22px;color:inherit}
@media(max-width:1000px){.qfc .measures{grid-template-columns:repeat(2,1fr)}}
@media(max-width:550px){.qfc .measures{grid-template-columns:1fr}}
.qfc .ledger .row>.cashbox:last-child{padding:0}
.qfc .ledger .cashbox input,.qfc .ledger .cashbox>span{display:block;box-sizing:border-box;width:100%;text-align:right;border:1px solid #d8e0e6;padding:6px 8px;border-radius:3px;font:inherit;background:#f6f8fa}
.qfc .ledger .cashbox input[readonly]{color:#465864}
.qfc .ledger .cashbox input[data-money]{border-bottom:2px solid var(--brand);background:#fff}
.qfc .ledger .row:has(input){font-weight:400;background:transparent;padding:5px 0}
.qfc .ledger .row.subtotal{font-weight:500;background:var(--soft)}
.qfc .ledger .sign{display:inline-block;width:22px;color:var(--a);font-weight:500;text-align:center}
.qfc .breakdown{padding:6px 16px 8px 46px;border-bottom:1px solid var(--line);font-size:13px}
.qfc .breakdown summary{cursor:pointer;color:var(--a);padding:5px 0;font-weight:500}
.qfc .breakdown .row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:18px}
.qfc .breakdown .row>span:last-child{min-width:108px;text-align:right}
.qfc .breakdown small{display:block;margin:3px 0}
.qfc .qty,.qfc .sale-date{display:inline-block;margin-left:5px;padding:1px 6px;border-radius:10px;font:400 12px/17px Roboto,Arial,sans-serif;white-space:nowrap;color:#56636c;background:#e9edf0}
.qfc .sale-date{color:var(--a);background:var(--soft);font-weight:500}
.qfc .payline.origin{background:#f8fafb;font-size:12px}
.qfc .payline.origin>:first-child{padding-left:62px!important}
.qfc .split{color:var(--a);font:inherit;border:0;background:transparent;cursor:pointer;padding:4px 0;border-bottom:1px dotted currentColor}
.qfc .manual{display:inline-block;margin-left:6px;border-radius:10px;color:#874300;background:#fff2d6;padding:1px 7px;font:500 12px/17px Roboto,Arial,sans-serif;white-space:nowrap}
.qfc .paygroup button.action:first-child{width:100%;justify-self:start;text-align:left!important;justify-content:flex-start!important;display:block;margin:0;padding-left:8px}
.qfc .payitem>:first-child{position:relative;padding-left:46px!important}
.qfc .payitem>:first-child:before{content:'';position:absolute;left:22px;top:0;width:12px;height:50%;border:solid #c2cfd9;border-width:0 0 1px 1px}
.uk-modal-dialog[data-qfc-wide]:has(.qfc:not(.qfc-calendar)>.top){
  box-sizing:border-box!important;width:var(--qfc-width)!important;max-width:calc(100vw - 24px)!important
}
/* A auditoria aproveita o espaço restante sem redimensionar a conferência. */
.uk-modal-dialog[data-qfc-wide]:has(.qfc .audit-panel){
  width:max(var(--qfc-width),min(91vw,1820px))!important
}
.qfc .fiscal-card{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0;padding:10px 14px;border:1px solid var(--line);border-radius:8px;background:#fff}
.qfc .fiscal-card strong,.qfc .fiscal-card small{display:block}
.qfc .fiscal-panel .measures{margin:12px 0}
.qfc .fiscal-panel .fiscal-tools{display:flex;align-items:center;gap:12px;margin:10px 0;flex-wrap:wrap}
.qfc .fiscal-detail{margin:8px 0;overflow-wrap:anywhere}
.qfc:has(.audit-panel){padding:8px}
.qfc .audit-panel{margin-top:8px;padding:0 16px 12px;min-width:0}
.qfc .audit-panel>h3:first-child{margin:0 -16px;padding:14px 16px;font-size:19px;line-height:1.25;border-bottom:1px solid var(--line)}
.qfc .audit-panel #qstatus{padding:9px 0 0;line-height:1.55}
.qfc .audit-panel #qstatus:empty{display:none}
.qfc .audit-panel #qstatus details{padding:4px 0}
.qfc .audit-panel #qstatus summary,.qfc .audit-panel .qintro summary{cursor:pointer}
.qfc .audit-panel .excluded-list{max-height:210px;overflow:auto;padding:4px 10px}
.qfc .audit-panel .qintro{margin:8px 0;font-size:13px}
.qfc .audit-panel .qintro:empty{display:none}
.qfc .audit-panel #qtable>.row{display:grid;grid-template-columns:minmax(0,1fr);padding:12px 0;gap:12px}
.qfc .audit-panel #qsum{grid-row:1;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.qfc .audit-panel #qsum>span{min-width:0;border:1px solid var(--line);border-radius:9px;padding:9px 12px}
.qfc .audit-panel #qsum>span:nth-child(3){background:rgba(38,114,168,.07);border-color:rgba(38,114,168,.23)}
.qfc .audit-panel #qsum strong{font-size:17px;font-weight:600;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.qfc .audit-panel #qtable>.row .qfilters{width:min(100%,520px);min-width:0}
.qfc .audit-panel #qresults{border-top:1px solid var(--line)}
@media(max-width:760px){
  .qfc .audit-panel #qsum{grid-template-columns:repeat(2,minmax(0,1fr))}
}
.qfc .qfc-native .md-card{margin:0!important;box-shadow:none!important}
.qfc .qfc-native .md-card-content{padding:5px 4px!important}
.qfc .qfc-native .comToolBar{margin-block:0!important;padding-block:2px!important;min-height:40px}
.qfc .qfc-native .qfc-pages{float:left;width:155px;max-width:44%;margin:0 12px 0 0}
.qfc .qfc-native .qfc-pages .md-input-wrapper{padding-top:12px;margin:0}
.qfc .qfc-native .qfc-search{margin-block:4px!important;padding-block:0!important}
.qfc .qfc-native .qfc-search>*{margin-block:0!important}
.qfc .qfc-native .qfc-scroll{height:auto!important;max-height:var(--qfc-space,clamp(240px,calc(100vh - 490px),850px))!important;overflow:auto!important}
.qfc .qfc-native .qfc-scroll table{width:100%}
.qfc .qfc-native .qfc-scroll :is(th,td){padding:5px 6px!important;vertical-align:middle;line-height:1.35}
.qfc .qfc-native .qfc-scroll tr{height:36px!important}
.qfc .qfc-native .qfc-scroll thead input:not([type="checkbox"]){height:28px;min-width:0;box-sizing:border-box}
.qfc .qfc-native .qfc-scroll thead{position:sticky;top:0;background:white;z-index:3}
@media(max-width:700px){.qfc .qfc-native .qfc-pages{float:none;max-width:100%;margin-bottom:6px}}
.qfc .qfilters{position:relative;flex:1 1 440px;min-width:0}
.qfc .qchips{display:flex;gap:4px;align-items:center;flex-wrap:wrap;border:1px solid #d9dfe3;padding:5px;background:white;cursor:text}
.qfc .qchips:focus-within{border-color:var(--brand)}
.qfc .qtokens{display:contents}
.qfc .qchips input{flex:1 1 140px;min-width:90px;border:none;outline:none;box-shadow:none;font:inherit;padding:4px;background:white}
.qfc .qtokens button{border:0;border-radius:18px;background:#f0f1f2;font:inherit;color:var(--brand);padding:3px 9px;cursor:pointer}
.qfc .qtokens b{color:#72777b;font-size:17px;margin-left:5px}
.qfc .qoptions{position:absolute;left:0;right:0;top:100%;z-index:100;max-height:240px;overflow:auto;background:white;border:1px solid #ddd;box-shadow:0 4px 10px #0003}
.qfc .qoptions button{display:flex;justify-content:space-between;gap:8px;width:100%;text-align:left;padding:10px;background:white;color:#222;border:0;cursor:pointer;font:inherit}
.qfc .qoptions button:is(.current,:hover,:focus){background:#eaeaea}
.qfc .qoptions small{color:#64717b}
.qfc .qintro{margin:10px 0 6px;font-size:14px}
.qfc #qdetail .facts{display:flex;gap:12px 26px;flex-wrap:wrap;background:var(--soft);padding:12px}
.qfc #qdetail .facts small{display:block}
.qfc #qtable [hidden]{display:none!important}
.qfc .gridwrap{overflow-x:auto}
.qfc .paygrid{min-width:660px;--cols:minmax(178px,1fr) 15% 15% 18% 15% 38px}
.qfc .payline{display:grid;grid-template-columns:var(--cols);align-items:center;text-align:right;border-bottom:1px solid var(--line);min-height:44px}
.qfc .payline>*{min-width:0;padding:6px 10px;overflow-wrap:anywhere}
.qfc .payline>*:first-child{text-align:left}
.qfc .payline>.amount{padding-right:19px}
.qfc .payline>.edit{padding:4px 10px}
.qfc .payline>.action{justify-self:center}
.qfc .payhead{font-size:12px;min-height:34px;color:#536473;font-weight:500}
.qfc .paygroup{background:var(--soft);font-weight:500;color:var(--a);min-height:46px}
.qfc .movement,.qfc .arrow,.qfc .auditlink{border:0;background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer}
.qfc .groupname{display:flex;align-items:center;padding:0}
.qfc .arrow{padding:12px 10px;font-size:18px}
.qfc .auditlink{padding:8px 0;overflow-wrap:anywhere}
.qfc .auditlink:hover{text-decoration:underline;color:var(--a)}
.qfc .paygroup .state{display:block;font-size:11px;color:#955400}
.qfc .movement{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:10px 8px;border-bottom:1px solid var(--line)}
.qfc .movement:hover,.qfc .arrow:hover{background:var(--soft)}
.qfc .movement[aria-pressed=true]{background:var(--soft);box-shadow:inset 3px 0 var(--brand);font-weight:500;color:var(--a)}
.qfc .movement[aria-pressed=true]:before{content:'✓'}
.qfc .movement>span:first-child{flex:1}
.qfc [data-group] .actions:empty,.qfc .ledger .actions:empty{display:none}
.qfc[aria-busy=true] .movement{opacity:.6}
.qfc .payitem>:first-child{padding-left:28px;font-size:13px}
.qfc .payitem small{display:block}
.qfc .payitem .subtle{color:#85919b}
.qfc .paygrid .actions{padding:8px 6px;border-bottom:1px solid var(--line)}
.qfc .box>summary{padding:12px 0 0;font-weight:500;color:var(--a);cursor:pointer}
.qfc .qchanges{background:white;margin-top:10px;padding:10px 14px;color:var(--a)}
.qfc .qchanges summary{cursor:pointer;font-weight:500}
.qfc .tools{flex-wrap:wrap}
.qfc .tools .action{padding:0 8px;font-size:11px}
.qfc .qfc-choice{border:0;border-radius:10px;padding:22px;width:min(420px,85vw);color:inherit}
.qfc .qfc-choice::backdrop{background:#112b4266}
.qfc .qfc-choice button{display:flex;justify-content:space-between;width:100%;padding:12px;background:white;color:var(--a);border:1px solid var(--line);border-radius:5px;margin-top:8px;cursor:pointer;font:inherit}
.qfc .qfc-choice button:hover{background:var(--soft)}
.qfc #qsum{display:grid;grid-template-columns:repeat(4,minmax(95px,1fr));flex:1 1 510px;gap:10px}
.qfc #qsum small{display:block;color:#536473}
.qfc #qsum strong{font-weight:500}
@media(max-width:650px){.qfc #qsum{grid-template-columns:repeat(2,1fr)}}
.qfc .save-status{position:sticky;bottom:0;z-index:4;padding:12px;background:#fff}
.qfc #qfc-body[inert] .foot{visibility:hidden}
.qfc .foot .grow{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
.qfc .foot{position:sticky;bottom:0;z-index:2;padding-top:10px}
.qfc textarea{width:100%;margin:6px 0}
.qfc .qfc-native{overflow-x:auto;padding:4px 2px;background:white}
.qfc #qdetail:not(:empty){padding:12px 0;border-bottom:2px solid var(--brand)}
.qfc #qdetail h4{margin-top:14px}
`;

function needsNote(n){return Math.abs(n)>500;}
function calendarDays(end){
  const d=new Date(end+'T12:00:00Z');
  if(!Number.isFinite(+d))return [];
  d.setUTCDate(d.getUTCDate()-29);
  return Array.from({length:30},()=>{
    const key=d.toISOString().slice(0,10).replaceAll('-','');
    d.setUTCDate(d.getUTCDate()+1);
    return key;
  });
}
function daysByBranch(rows,branch,days){
  const groups=new Map(days.map(d=>[d,[]]));
  for(const m of rows)if(String(m.CC077_NR_FILIAL)===String(branch))groups.get(String(m.CC077_DT_MOVTO))?.push(m);
  return groups;
}
function canBatch(rows,permission){
  return !!permission&&rows.length>1&&rows.every(m=>+m.CC077_IT_SITUAC===2&&!String(m.CC077_DT_CONCI||'').trim()&&
    m.CC077_DT_MOVTO===rows[0].CC077_DT_MOVTO&&m.CC077_NR_FILIAL===rows[0].CC077_NR_FILIAL);
}
function calendarDate(day){
  const d=new Date(Date.UTC(+day.slice(0,4),+day.slice(4,6)-1,+day.slice(6)));
  return date(day).slice(0,5)+' ('+['dom','seg','ter','qua','qui','sex','sáb'][d.getUTCDay()]+')';
}
function dayDifference(rows){
  const closed=rows.filter(m=>+m.CC077_IT_SITUAC!==1);
  if(!closed.length)return null;
  let total=0;
  for(const m of closed){
    if(m.CC077_VL_DIFTOT!=null&&m.CC077_VL_DIFTOT!=='')total+=cents(m.CC077_VL_DIFTOT);
    else if(m.CC077_VL_DIF!=null&&m.CC077_VL_DIF!==''&&(+m.CC077_IT_SITUAC===2||m.CC077_VL_DIFCONC!=null))
      total+=cents(m.CC077_VL_DIF)+cents(m.CC077_VL_DIFCONC||0);
    else return null;
  }
  return total;
}
function dayDelta(rows){
  const n=dayDifference(rows);
  return '<span class="cal-diff '+(n<0?'loss':n>0?'gain':'')+'">'+(n==null?'—':(n<0?'−':n>0?'+':'')+'R$ '+fmt(Math.abs(n)))+'</span>';
}
const calendarStyle=`
.qfc #add-brand{width:min(620px,94vw);border:0;border-radius:12px;padding:20px;color:inherit}
.qfc #add-brand::backdrop{background:#102c4966}
.qfc #add-brand label{display:block;flex:1;min-width:120px;margin:12px 0}
.qfc #add-brand input,.qfc #add-brand select{display:block;width:100%;box-sizing:border-box;padding:8px;border:1px solid #becfdc;border-radius:5px;margin-top:6px;font:inherit;background:#fff}
.qfc #add-brand .cf-choice{position:relative;color:var(--a);font-size:13px}
.qfc #add-brand .cf-choice select{appearance:none;border:0;border-radius:0;border-bottom:1px solid #bcc8d1;background:transparent;color:#243842;padding:8px 24px 8px 2px;font-size:14px;cursor:pointer}
.qfc #add-brand .cf-choice select:focus{outline:none;border-bottom:2px solid var(--brand)}
.qfc #add-brand .cf-choice select:disabled{opacity:.48;cursor:default}
.qfc #add-brand .cf-choice:after{content:'';position:absolute;bottom:12px;right:9px;width:6px;height:6px;transform:rotate(45deg);border:solid currentColor;border-width:0 1px 1px 0;pointer-events:none}
.qfc-calendar .cal-summary{background:white;margin:0 0 12px;padding:10px 14px;gap:18px;border-radius:8px}
.qfc-calendar .cal-summary b{margin-left:6px;font-weight:500;color:var(--a)}
.qfc-calendar .cal-summary select{margin-left:auto;border:1px solid var(--line);padding:6px;color:inherit;background:white}
.qfc-calendar .day.dim{opacity:.3}
.qfc-calendar .cal-top{min-height:0!important;height:auto!important}
.qfc-calendar .cal-title .branch-title{font-size:21px;line-height:1.3;font-weight:500;color:#152f4c}
.qfc-calendar .cal-title .period{color:var(--brand);font-size:19px;line-height:1.4;font-weight:500}
.qfc-calendar .day.current{border:2px solid var(--brand);background:#f2f8ff;padding:10px}
.qfc-calendar .today-mark{font-size:10px;letter-spacing:.04em;background:var(--brand);color:white;padding:2px 5px;border-radius:4px;margin-left:4px}
.qfc-calendar[hidden]{display:none!important}
.qfc.qfc-calendar{max-width:1480px;margin:12px auto;padding:16px;background:#f4f7fb;border:1px solid #dbe4eb;border-radius:14px;box-shadow:0 3px 12px #162c4210;container-type:inline-size}
.qfc-calendar .cal-top,.qfc-calendar .cal-line{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
.qfc-calendar .cal-top{margin-bottom:14px}
.qfc-calendar .cal-title{font-size:19px;font-weight:500;color:#172e46}
.qfc-calendar .cal-title small{display:block;font-size:12px;margin-top:3px}
.qfc-calendar .bar{gap:5px}
.qfc-calendar .bar button,.qfc-calendar .bar input{border:1px solid #d5dfe9;color:#29455e;background:white;font:inherit;border-radius:7px;cursor:pointer;height:34px;padding:0 10px;box-sizing:border-box}
.qfc-calendar .bar button:hover{background:#e5f0fc}
.qfc-calendar .days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}
.qfc-calendar .day{font:inherit;display:flex;flex-direction:column;gap:6px;text-align:left;padding:11px;color:#1d3349;border:1px solid #dbe4ed;border-radius:10px;background:white;min-width:0;box-shadow:0 2px 4px #25394c08}
.qfc-calendar .day:disabled{background:#edf2f6;color:#758596;box-shadow:none}
.qfc-calendar .day:enabled{cursor:pointer}
.qfc-calendar .day:enabled:hover,.qfc-calendar .day:focus-visible{background:#fafdff;border-color:var(--brand);box-shadow:0 2px 9px #156abe24}
.qfc-calendar .cal-line{width:100%;font-size:12px;color:#586e83}
.qfc-calendar .day b{font-size:14px;font-weight:500;color:inherit}
.qfc-calendar .day .cal-line:first-child{color:inherit}
.qfc-calendar .day .cal-line:last-child{padding-top:6px;border-top:1px solid #eaf0f5;margin-top:auto}
.qfc-calendar .pill{display:inline-block;font-size:11px;line-height:19px;font-weight:500;padding:0 7px;border-radius:10px;color:#975000;background:#fff2d9}
.qfc-calendar .done{color:#126854;background:#def5ec}
.qfc-calendar .open{color:#1a5793;background:#e2efff}
.qfc-calendar .part{color:#6b42a3;background:#f0e9fc}
.qfc-calendar .cal-diff{font-weight:500;font-size:14px;color:#43576b}
.qfc-calendar .loss{color:#b4312b}.qfc-calendar .gain{color:#08745a}
.qfc-calendar dialog{width:min(660px,92vw);max-height:80vh;padding:18px;box-sizing:border-box;border:0;border-radius:14px;color:#20374e;box-shadow:0 18px 65px #13253840;background:white}
.qfc-calendar dialog::backdrop{background:#102c4966}
.qfc-calendar .pick{width:100%;padding:14px 6px;text-align:left;background:white;border:0;border-top:1px solid #dfe6ee;font:inherit;color:inherit;cursor:pointer;display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:14px}
.qfc-calendar .pick:hover{background:#f3f8fc}
.qfc-calendar label.pick{box-sizing:border-box;grid-template-columns:20px 1fr auto auto}
.qfc-calendar .pick:has(input:checked){background:var(--soft)}
.qfc-calendar .pick input{width:17px;height:17px;accent-color:var(--brand)}
.qfc-calendar .pick-actions{border-top:1px solid var(--line);padding-top:12px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.qfc-calendar .pick-actions button:disabled{opacity:.5;cursor:default}
.qfc-calendar .pick small{display:block;margin-top:4px}
@container(max-width:1140px){.qfc-calendar .day{padding:8px}.qfc-calendar .days{gap:5px}.qfc-calendar .cal-diff{font-size:13px}}
@container(max-width:940px){.qfc-calendar .days{grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr))}.qfc-calendar .day:first-child{grid-column:auto!important}}
`;
function batchAllowed(list,permission){
  return !!permission&&list.every(m=>[1,2].includes(+m.CC077_IT_SITUAC)&&!String(m.CC077_DT_CONCI||'').trim())&&
    list.some(m=>+m.CC077_IT_SITUAC===2);
}
function dayMovesForAudit(selected,dayRows){
  const id=m=>[m.CC077_NR_FILIAL,m.CC077_DT_MOVTO,m.CC077_NR_CAIXA,m.CC077_NR_MOVTO].join('/');
  const keep=new Set(selected.map(id));
  return selected.concat(dayRows.filter(m=>!keep.has(id(m))&&selected.some(a=>
    String(a.CC077_NR_CAIXA)===String(m.CC077_NR_CAIXA)&&String(a.CC077_NR_FILIAL)===String(m.CC077_NR_FILIAL)&&String(a.CC077_DT_MOVTO)===String(m.CC077_DT_MOVTO))));
}
function calendarStats(groups){
  const days=[...groups.values()].filter(list=>list.length);
  const rows=days.flat();
  const done=days.filter(list=>list.every(m=>+m.CC077_IT_SITUAC===3)).length;
  return {done,pending:days.length-done,sales:sum(rows,m=>cents(m.CC077_VL_VENDAS||0)),rows};
}
let fiscalCalendarRequest=null;
function mountCalendar(pane,s,injector){
  const app=injector.get('FacAppParameter'),branch=()=>String(app.getUser().CompanyBranch.BranchNumber);
  const original=s.onAtualizaDataGrid,root=document.createElement('div');
  const today=()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
  let mode='all',end=today(),groups=new Map(),selected='',serial=0,loaded='',alive=true,fiscalPick=false;
  const valid=()=>alive&&!s.$$destroyed&&pane.isConnected;
  root.className='qfc qfc-calendar';
  pane.before(root);pane.classList.add('qfc-off');
  const badge=list=>{
    const done=list.filter(m=>+m.CC077_IT_SITUAC===3).length,open=list.some(m=>+m.CC077_IT_SITUAC===1);
    const [cls,label]=done===list.length?['done','Conciliado']:done?['part','Parcial']:open?['open','Em aberto']:['','Fechado'];
    return '<span class="pill '+cls+'">'+label+'</span>';
  };
  function draw(message=''){
    const days=calendarDays(end),first=days[0],last=days[29],start=new Date(end+'T12:00:00Z');
    start.setUTCDate(start.getUTCDate()-29);
    const stats=calendarStats(groups);
    const modes={all:'Todos',pending:'Pendentes',partial:'Parciais',diff:'Com diferença',done:'Conciliados'};
    const sample=stats.rows[0],now=today().replaceAll('-','');
    const company=app.getUser().CompanyBranch;
    const branchLabel=sample?.AD002_VC_FILIAL||company.BranchName||'Filial '+loaded;
    const companyLabel=company.CompanyName||app.getUser().CompanyName||'';
    root.innerHTML='<div class="cal-top"><div class="cal-title"><small>Fechamento de caixa</small><div class="branch-title">'+esc(companyLabel&&!norm(branchLabel).includes(norm(companyLabel))?companyLabel+' · '+branchLabel:branchLabel)+'</div><div class="period">'+date(first)+' a '+date(last)+'</div></div>'+
      '<div class="bar"><button type="button" data-step="-30" aria-label="30 dias anteriores">‹</button><input type="date" aria-label="Data final" value="'+end+'"><button type="button" data-step="30" aria-label="Próximos 30 dias">›</button><button type="button" data-step="0">Últimos 30 dias</button><button type="button" data-refresh>Atualizar</button></div></div>'+
      (message?'<div role="status">'+esc(message)+'</div>':
      '<div class="bar cal-summary"><span>Vendas <b>R$ '+fmt(stats.sales)+'</b></span><span>Dias conciliados <b>'+stats.done+'</b></span><span>Dias pendentes <b>'+stats.pending+'</b></span><span>Diferença dos fechados '+dayDelta(stats.rows)+'</span>'+
      '<select aria-label="Filtrar dias">'+Object.entries(modes).map(([key,label])=>'<option value="'+key+'" '+(key===mode?'selected':'')+'>'+label+'</option>').join('')+'</select></div>'+
      '<div class="fiscal-card"><div><strong>Validação fiscal</strong><small>Fechamento de '+date(last)+'</small></div>'+
      '<button class="action" type="button" data-day="'+last+'" data-fiscal '+(!groups.get(last)?.length?'disabled':'')+'>Abrir fiscal da data final</button></div>'+
      '<div class="days">'+days.map((d,i)=>{
        const list=groups.get(d)||[],n=list.length,partial=list.some(m=>+m.CC077_IT_SITUAC===1)&&list.some(m=>+m.CC077_IT_SITUAC!==1);
        const done=list.filter(m=>+m.CC077_IT_SITUAC===3).length;
        const visible=mode==='all'||n&&({pending:done<n,done:done===n,partial:done>0&&done<n,diff:!!dayDifference(list)})[mode];
        const hint=!n?'Sem movimento':n===1?'Abrir movimento':'Revisar caixas marcados';
        return '<button type="button" class="day '+(!visible?'dim ':'')+(d===now?'current':'')+'" '+(d===now?'aria-current="date" ':'')+(!i?'style="grid-column:'+(start.getUTCDay()+1)+'"':'')+' data-day="'+d+'" title="'+hint+'" '+(!n||!visible?'disabled':'')+'>'+
          '<span class="cal-line"><b>'+calendarDate(d)+(d===now?'<span class="today-mark">HOJE</span>':'')+'</b>'+(n?badge(list):'')+'</span>'+
          (n?'<span class="cal-line"><span>'+n+' mov.</span><span title="Total de vendas">R$ '+fmt(sum(list,m=>cents(m.CC077_VL_VENDAS||0)))+'</span></span>'+
          '<span class="cal-line"><span>'+(partial?'Dif. fechados':'Dif. total')+'</span>'+dayDelta(list)+'</span>':'<small>Sem movimento</small>')+'</button>';
      }).join('')+'</div><dialog aria-labelledby="qfc-pick"></dialog>');
  }
  function choose(day,list){
    selected=day;
    const dialog=root.querySelector('dialog');
    const multi=batchAllowed(list,s.PermissaoConcLote);
    dialog.innerHTML='<div class="cal-top"><div class="cal-title" id="qfc-pick">Caixas marcados · '+calendarDate(day)+
      '<small>'+(multi?'Desmarque os movimentos que deseja deixar de fora.':'Selecione um movimento para abrir individualmente.')+'</small></div><button type="button" class="action" data-close>Fechar</button></div>'+
      list.map((m,i)=>'<label class="pick"><input name="qfc-move" type="'+(multi?'checkbox':'radio')+'" value="'+i+'" '+
        (multi?(+m.CC077_IT_SITUAC===2?'checked':'disabled'):'')+'><span>'+esc(m.CC003_VC_CAIXA)+' · Mov. '+esc(m.CC077_NR_MOVTO)+'<small>'+esc(m.CC077_VC_OPFECH)+' · '+esc(m.CC077_DT_ABERT)+' – '+esc(m.CC077_DT_FECHAM||'em aberto')+'</small></span>'+badge([m])+dayDelta([m])+'</label>').join('')+
      '<div class="pick-actions"><span class="grow" aria-live="polite"></span><button class="action main" type="button" data-proceed></button></div>';
    const marked=()=>Array.from(dialog.querySelectorAll('input:checked:not(:disabled)'),input=>list[+input.value]);
    dialog.onchange=()=>{
      const rows=marked(),go=dialog.querySelector('[data-proceed]');
      go.disabled=!rows.length;
      go.textContent=rows.length>1?'Conciliar em lote':'Abrir movimento';
      dialog.querySelector('.grow').innerHTML=rows.length?rows.length+' mov. · R$ '+fmt(sum(rows,m=>cents(m.CC077_VL_VENDAS||0)))+' · Diferença '+dayDelta(rows):'Nenhum movimento selecionado';
    };
    dialog.onchange();
    dialog.showModal();
  }
  async function load(){
    const seq=++serial,days=calendarDays(end);
    loaded=branch();selected='';groups=new Map();draw('Consultando a filial ativa…');
    try{
      if(!/^\d+$/.test(loaded))throw Error('Filial indisponível.');
      const guid=injector.get('FacUtil').GenerateUUID();
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('Tempo esgotado ao filtrar a filial.')),30000);
        injector.get('FacMultiParam').Insert([{IT_INT01:loaded}],()=>{clearTimeout(timer);resolve();},guid,10,'CC');
      });
      if(!valid()||seq!==serial||loaded!==branch())return;
      const data=await query(injector.get('FacQuery'),'H02SF0108B/PCC0108003_EXEC',{ENT_DT_INI:+days[0],ENT_DT_FIM:+days[29],ENT_VC_GUID:guid});
      if(!valid()||seq!==serial||loaded!==branch())return;
      groups=daysByBranch(data,loaded,days);
      draw();
    }catch(e){if(valid()&&seq===serial)draw(e.message+' Use Atualizar para tentar novamente.');}
  }
  root.onchange=e=>{if(e.target.tagName==='SELECT'){mode=e.target.value;draw();return;}if(e.target.type==='date'&&calendarDays(e.target.value).length){end=e.target.value;load();}};
  root.onclick=e=>{
    const x=e.target.closest('button')?.dataset;
    if(!x||!valid()||+s.VARS.MODO_TELA!==1)return;
    if(x.step!=null){
      const d=new Date(end+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+Number(x.step));
      end=+x.step?d.toISOString().slice(0,10):today();return load();
    }
    if('refresh' in x||loaded!==branch())return load();
    if('close' in x)return root.querySelector('dialog').close();
    const day=x.day||selected,list=groups.get(day);
    if(!list?.length)return;
    if(x.day)fiscalPick='fiscal' in x;
    if(x.day&&list.length>1)return choose(day,list);
    const dialog=root.querySelector('dialog');
    const rows=x.day?list:Array.from(dialog.querySelectorAll('input:checked:not(:disabled)'),el=>list[+el.value]);
    if(!rows.length||rows.some(m=>!m))return;
    if(!x.day)dialog.close();
    s.$evalAsync(()=>{
      if(!valid()||loaded!==branch()||groups.get(day)!==list||+s.VARS.MODO_TELA!==1)return;
      fiscalCalendarRequest=fiscalPick?{day,filial:loaded}:null;
      if(rows.length>1){
        if(batchAllowed(list,s.PermissaoConcLote)&&canBatch(rows,s.PermissaoConcLote))s.CheckBoxOnClickMovimentos(rows.map(m=>({...m})));
      }else s.onConsultaFechamento({...rows[0]});
    });
  };
  s.onAtualizaDataGrid=load;
  const unwatch=s.$watch('VARS.MODO_TELA',mode=>{root.hidden=+mode!==1;});
  load();
  return {valid,rowsFor:(day,filial)=>loaded===filial?groups.get(day)||[]:[],tick(){if(loaded!==branch())load();},stop(){alive=false;unwatch();root.remove();pane.classList.remove('qfc-off');if(s.onAtualizaDataGrid===load)s.onAtualizaDataGrid=original;}};
}
function widenDialog(dialog,win){
  if(!dialog)return ()=>{};
  const reset=()=>{
    dialog.removeAttribute('data-qfc-wide');
    dialog.style.removeProperty('--qfc-width');
  };
  const measure=()=>{
    reset();
    // Mede a caixa nativa a cada redimensionamento, sem acumular os 6%.
    const base=dialog.offsetWidth;
    if(!base||base>=win.innerWidth-24)return;
    dialog.style.setProperty('--qfc-width',Math.min(base*1.06,win.innerWidth-24)+'px');
    dialog.setAttribute('data-qfc-wide','');
  };
  measure();
  win.addEventListener('resize',measure);
  return ()=>{win.removeEventListener('resize',measure);reset();};
}
function start(pane,s,injector,dayRows=[]){
  const head=s.RS_FECHAMENTO,forms=s.RS_FORMASPAGTO,cards=s.RS_PAGAMENTOS;
  const identity=Qook.identity(),branch=injector.get('FacAppParameter').getUser().CompanyBranch;
  const filial=String(head.CC077_NR_FILIAL),day=String(head.CC077_DT_MOVTO);
  if(branch.CompanyNumber==null||!filial||!/^\d{8}$/.test(day))throw Error('Filial indisponível');
  const key='qook.fechamento.1/'+branch.CompanyNumber+'/'+filial;
  let cfg={...defaults};
  try{Object.assign(cfg,JSON.parse(localStorage.getItem(key)));}catch{}
  let b=build(s,cfg),total=b,active=-1;
  const drafts=new Map(),advances=new Map();
  function signals(model){
    const financial=diagnoses(model).map(([cls,label,form,reason,n])=>'<div class="signal '+cls+'"><b>'+label+'</b>'+esc(form)+' · '+reason+'<strong>'+(n>0?'+':'−')+' R$ '+fmt(Math.abs(n))+'</strong></div>');
    return financial.join('');
  }
  function movementNotes(model){
    return (model.auditConflicts?.length?'<details class="signal system"><summary>Vínculos para revisar na auditoria · '+model.auditConflicts.length+'</summary>'+model.auditConflicts.map(t=>'<div>'+esc(t)+'</div>').join('')+'</details>':'')+(model.warnings||[]).map(w=>'<div class="signal">'+esc(w)+'</div>').join('');
  }
  const movementName=m=>esc(m.CC003_VC_CAIXA)+' · Mov. '+esc(m.CC077_NR_MOVTO);
  function movementFilter(){
    const option=(i,label,diff)=>'<button type="button" class="movement" data-act="move/'+i+'" aria-pressed="'+(active===i)+'"><span>'+label+'</span>'+(diff==null?'<span title="Abra o movimento para consultar">—</span>':delta(diff))+'</button>';
    const diff=(m,i)=>total.moves.length===1?movementDifference(total):drafts.has(i)?movementDifference(drafts.get(i)):total.baseline?.get(m);
    return '<div class="box"><h3>Filtro de movimentos</h3><small>Diferença do movimento</small>'+
      total.moves.map((m,i)=>option(i,movementName(m)+'<br><small>'+esc(m.CC077_VC_OPFECH)+' · '+esc(m.CC077_DT_ABERT)+' – '+esc(m.CC077_DT_FECHAM)+'</small>',diff(m,i))).join('')+
      option(-1,'Todos',liveTotal(total,b))+'<div id="movement-notes">'+movementNotes(b)+'</div></div>';
  }
  function refreshDifferences(){
    if(view!=='main'||!valid())return;
    const metric=$('.metric:last-child strong'),filter=$('#movement-filter');
    if(metric)metric.innerHTML='R$ '+delta(movementDifference(b));
    if(filter){
      for(const el of filter.querySelectorAll('.movement')){
        const i=Number(el.dataset.act.split('/')[1]);
        const n=i===-1?liveTotal(total,b):total.moves.length===1?movementDifference(total):drafts.has(i)?movementDifference(drafts.get(i)):total.baseline?.get(total.moves[i]);
        if(n!=null)el.lastElementChild.outerHTML=delta(n);
      }
    }
  }
  async function loadDifferences(batch){
    if(batch.moves.length<2||batch.baseline)return;
    batch.baseline=new Map();
    const byMove=new Map();
    for(const m of batch.moves){
      if(!valid()||total!==batch)return;
      try{
        const movement=await readMovement(m);
        batch.baseline.set(m,movementDifference(movement));
        byMove.set(m,new Map(movement.forms.map(f=>[f.id,f.calc])));
      }
      catch{continue;}
      if(total===batch)refreshDifferences();
    }
    if(byMove.size===batch.moves.length&&valid()&&total===batch){
      batch.pixByMove=byMove;
      if(b===batch&&view==='main')for(const f of batch.forms.filter(f=>f.group==='pix'&&f.entries)){
        const box=$('[data-breakdown="f'+f.id+'"]');
        if(box)box.innerHTML=breakdown(f);
      }
    }
  }
  async function readMovement(m){
    if(String(m.CC077_NR_FILIAL)!==filial||String(m.CC077_DT_MOVTO)!==day)throw Error('Movimento de outra filial ou data.');
    const params={ENT_NR_FILIAL:filial,ENT_NR_CAIXA:m.CC077_NR_CAIXA,ENT_DT_MOVTO:day,ENT_NR_MOVTO:m.CC077_NR_MOVTO};
    const [values,payments]=await Promise.all(['PCC0108005_EXEC','QueryGetPagamentosFechamento'].map(q=>get('H02SF0108B/'+q,params)));
    if(!values.length||values.some(v=>['NR_FILIAL','NR_CAIXA','DT_MOVTO','NR_MOVTO'].some(k=>String(v['CC077_'+k])!==String(m['CC077_'+k]))))throw Error('Movimento incompatível com a seleção.');
    return build({RS_FECHAMENTO:m,RS_FORMASPAGTO:values,RS_PAGAMENTOS:payments},cfg);
  }
  function chooseAdjustment(p,replace,add){
    const label=p.src.CC063_VC_PRDCAR||p.src.CC077_VC_TPPAG||names[p.group]||'Caixa';
    const dialog=document.createElement('dialog');
    dialog.className='qfc-choice';
    dialog.innerHTML='<form method="dialog"><h3>'+esc(label)+' · ajuste em Todos</h3>'+
      '<p>Esta linha já foi alterada no lote. Escolha o valor final ou volte ao movimento.</p>'+
      '<button value="replace">Substituir ajuste <strong>R$ '+fmt(Math.abs(replace))+'</strong></button>'+
      '<button value="add">Somar ajustes <strong>R$ '+fmt(Math.abs(add))+'</strong></button>'+
      '<button value="cancel" autofocus>Voltar ao movimento</button></form>';
    root.append(dialog);
    return new Promise(resolve=>{
      dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue);};
      dialog.showModal();
    });
  }
  async function selectMovement(i){
    if(i===active)return true;
    const m=total.moves[i];
    root.inert=true;
    root.setAttribute('aria-busy','true');
    try{
      let next=i===-1||total.moves.length===1?total:drafts.get(i);
      if(!next){
        next=await readMovement(m);
        if(!valid())return;
        drafts.set(i,next);
      }
      const decisions=new Map();
      for(const [dest,n] of movementPlan(total,b)){
        const prior=directAdjustment(dest);
        if(!prior||n===dest.value)continue;
        const choice=await chooseAdjustment(dest,n-prior,n);
        if(!valid()||!['replace','add'].includes(choice))return;
        decisions.set(dest,choice);
      }
      mergeMovement(total,b,p=>decisions.get(p));
      auditJob=null;
      for(const k of cache.keys())if(/^H02SF01(?:08C|11A)\//.test(k))cache.delete(k);
      b=next;active=i;expanded.clear();draw();loadExtract(b);
      return true;
    }finally{root.inert=false;root.removeAttribute('aria-busy');}
  }
  const root=document.createElement('div');
  root.className='qfc';
  const valid=()=>!s.$$destroyed&&s.RS_FECHAMENTO===head&&s.RS_FORMASPAGTO===forms&&s.RS_PAGAMENTOS===cards&&Qook.identity()===identity&&pane.isConnected&&+s.VARS.MODO_TELA===2;
  const $=q=>root.querySelector(q);
  const expanded=new Set(),cache=new Map();
  let auditJob=null,restorePending=null,scheduling=false,lastPending='';
  function unlock(){
    restorePending?.();restorePending=null;scheduling=false;
    root.inert=false;
    $('#qfc-body').inert=false;
    $('.top').inert=false;
    $('.save-status')?.remove();
    draw();
  }
  const fiscalResults=new WeakMap();
  let note=head.CC077_VC_OBS||'',view='main',generation=0,dirty=false;
  const fee=()=>cfg.keep?Math.abs(b.find(0).calc):0;
  const btn=(id,label,cls='')=>'<button type="button" data-act="'+id+'" class="action '+cls+'">'+label+'</button>';
  const lens=(id,action='audit')=>btn(action+'/'+id,'<span aria-label="Auditar" class="material-icons" style="font-size:16px;vertical-align:middle">search</span>');
  const delta=n=>'<span class="'+(n<0?'bad':n?'ok':'')+'">'+(n>0?'+':'')+fmt(n)+'</span>';
  const row=(k,v)=>'<div class="row"><span>'+k+'</span><span>'+v+'</span></div>';
  const metric=(k,v)=>'<div class="metric">'+k+'<strong>R$ '+v+'</strong></div>';
  const field=(k,n,label="Valor conferido")=>'<input data-money="'+k+'" aria-label="'+esc(label)+'" inputmode="decimal" value="'+fmt(n)+'">';
  const groupRows=g=>[...b.forms.filter(f=>f.group===g&&(f.calc||f.info||f.value||g==='cash')),...b.cards.filter(p=>p.group===g)];
  const groups=()=>Object.keys(names).filter(g=>groupRows(g).length);
  const required=g=>!b.checked.has(g)&&(needsCheck(b,g,cfg)||
    b===total&&[...drafts.values()].some(d=>!d.checked.has(g)&&needsCheck(d,g,cfg)));
  const pending=()=>groups().filter(required);
  const diff=p=>p.value-(p.base??p.calc);
  const cashDiff=()=>sum(b.forms.filter(f=>[0,10,70,73].includes(f.id)),diff);
  const divergent=()=>needsNote(liveTotal(total,b));
  const footer=()=>{
    const queue=pending(),d=movementDifference(b);
    return (d?btn('investigate','Diferença do movimento · R$ '+delta(d)):'<strong>Diferença do movimento · R$ 0,00</strong>')+
      (queue.length?' '+btn('next','Próxima pendência · '+queue.length):'');
  };
  async function focusDifference(index,group){
    if(index!==active&&!await selectMovement(index))return;
    view='main';
    if(names[group]&&group!=='cash')expanded.add(group);
    draw();
    const target=$(group==='cash'?'.ledger':group==='system'?'#signals':'[data-group="'+group+'"]');
    target?.scrollIntoView({block:'center'});
    const heading=target?.querySelector('.auditlink')||target;
    heading?.setAttribute('tabindex',heading.tagName==='BUTTON'?'0':'-1');
    heading?.focus({preventScroll:true});
  }
  async function openDifferences(){
    const model=b;
    let routes,unavailable=[];
    if(model!==total||total.moves.length===1){
      routes=[...paymentDifferences(model)].filter(([,value])=>value).map(([group,value])=>({index:active,group,value}));
    }else{
      root.inert=true;
      try{
        const reads=await Promise.allSettled(total.moves.map((m,i)=>drafts.get(i)||readMovement(m)));
        if(!valid()||model!==b)return;
        const movements=reads.map(r=>r.status==='fulfilled'?r.value:null);
        routes=differenceDestinations(total,movements);
        unavailable=total.moves.filter((_,i)=>!movements[i]);
      }finally{root.inert=false;}
    }
    if(routes.length===1&&!unavailable.length)return focusDifference(routes[0].index,routes[0].group);
    if(!routes.length&&!unavailable.length)return;
    const dialog=document.createElement('dialog');
    dialog.className='qfc-choice';
    const name=index=>index<0?(total.moves.length===1?movementName(total.moves[0]):'Todos · diferença no lote'):movementName(total.moves[index]);
    dialog.innerHTML='<form method="dialog"><h3>Diferenças por PDV e forma de pagamento</h3>'+
      routes.map(({index,group,value},i)=>'<button value="'+i+'">'+name(index)+' · '+(names[group]||'Composição de bandeiras')+' <strong>R$ '+delta(value)+'</strong></button>').join('')+
      (unavailable.length?'<p>Movimentos indisponíveis para detalhar: '+unavailable.map(movementName).join(', ')+'</p>':'')+
      '<button value="cancel">Fechar</button></form>';
    dialog.onclose=()=>{
      const route=dialog.returnValue!==''&&routes[dialog.returnValue];
      dialog.remove();
      if(route&&valid())focusDifference(route.index,route.group).catch(report);
    };
    root.append(dialog);dialog.showModal();
  }
  function confirm(g){
    return required(g)?btn('check/'+g,'Confirmar '+names[g].toLowerCase()):'';
  }
  function cashLine(label,sign,content,id='',lookup=''){
    return '<div class="row '+id+'"><span>'+(sign?'<b class="sign">'+sign+'</b>':'')+label+lookup+'</span><span class="cashbox">'+content+'</span></div>';
  }
  const readMoney=(n,label)=>'<input readonly aria-label="'+esc(label)+'" value="'+fmt(n)+'">';
  function composition(){
    const {detail,extractError}=b;
    if(!detail)return '<small role="status">'+(extractError?'Composição indisponível. Consulte o extrato na tela original.':'Carregando composição…')+'</small>';
    return [['Vendas em dinheiro','+','CC078_VL_VENDAS'],['Recebimentos a prazo','+','CC078_VL_PAGAME'],['Pagamentos','−','VALUE_VL_FRNC']].map(([label,sign,k])=>cashLine(label,sign,readMoney(cents(detail[k]),label),'',k==='CC078_VL_VENDAS'?lens('cash'):k==='VALUE_VL_FRNC'?lens(71,'extract'):'')).join('');
  }
  function ledger(){
    const cash=b.find(10);
    const editable=(id,label,sign)=>b.find(id)?cashLine(label,sign,field('f'+id,Math.abs(b.find(id).value),label),'',[70,73].includes(id)?lens(id,'extract'):''):'';
    return editable(0,'Abertura','+')+'<div class="composition">'+composition()+'</div>'+
      editable(73,'Suprimentos','+')+editable(70,'Retiradas','−')+
      cashLine('Saldo calculado','=',readMoney(cash.calc,'Saldo calculado'),'subtotal')+
      (cfg.keep?cashLine('Fundo mantido','−',readMoney(fee(),'Fundo'))+cashLine('Entrega esperada','=',readMoney(cash.calc-fee(),'Entrega esperada')):'')+
      cashLine('Informado pelo operador','',readMoney(cash.info,'Informado'))+
      (b.again?cashLine('Conciliação anterior','',readMoney(cash.prev,'Anterior')):'')+
      editable(10,'Conferência','')+
      cashLine('Diferença em dinheiro','',delta(cashDiff()),'financial')+
      (cfg.keep?cashLine('Diferença operacional','',delta(cashDiff()+fee()),'operational'):'');
  }
  async function addBrand(){
    const model=b,token=generation;
    if(model!==total||active!==-1)throw Error('Selecione Todos para incluir uma bandeira no lote.');
    if(String(branch.BranchNumber)!==filial)throw Error('Ative a filial do fechamento.');
    const all=await get('H02SF0108B/QueryGetRedeAdquirente',{ENT_NR_FILIAL:filial});
    if(!valid()||token!==generation||b!==model||$('#add-brand'))return;
    const options=manualOptions(all,model);
    if(!options.length)throw Error('Nenhuma bandeira manual ou PIX Adquirente disponível nesta filial.');
    const dialog=document.createElement('dialog');
    dialog.id='add-brand';
    const iso=day.replace(/^(....)(..)(..)$/,'$1-$2-$3');
    dialog.innerHTML='<form><h3>Adicionar bandeira manual</h3>'+
      ['Forma de pagamento','Rede adquirente','Bandeira'].map(name=>'<label class="cf-choice">'+name+'<select class="soflow" required></select></label>').join('')+
      '<div class="bar"><label>Data da venda<input type="date" required value="'+iso+'"></label><label>Quantidade<input type="number" min="1" step="1" value="1" required></label><label>Valor total (R$)<input type="text" inputmode="decimal" required placeholder="0,00"></label></div><small>O valor entra no conferido como POS. Confira a forma selecionada antes de adicionar.</small><p role="alert" class="bad"></p><div class="actions"><button type="button" class="action">Cancelar</button><button type="submit" class="action main">Adicionar</button></div></form>';
    root.append(dialog);
    const [form,network,product]=dialog.querySelectorAll('select');
    const fill=(select,items,hint)=>{
      select.disabled=!items.size;
      select.innerHTML='<option value="">'+hint+'</option>'+[...items].sort((a,b)=>String(a[1]).localeCompare(String(b[1]),'pt-BR')).map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('');
      select.value='';
    };
    fill(form,brandChoices(options).forms,'Selecione a forma');
    network.onchange=()=>fill(product,brandChoices(options,form.value,network.value).products,'Selecione a bandeira');
    form.onchange=()=>{
      fill(network,brandChoices(options,form.value).networks,'Selecione a rede');
      network.onchange();
    };
    form.onchange();
    dialog.querySelector('button').onclick=()=>dialog.close();
    dialog.onclose=()=>dialog.remove();
    dialog.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      try{
        if(!valid()||token!==generation||model!==b)return;
        const [d,q,v]=dialog.querySelectorAll('input');
        if(!brandChoices(options,form.value,network.value).products.has(product.value))throw Error('Selecione a forma, a rede e a bandeira.');
        const p=addedBrand(options[product.value],d.value.replaceAll('-',''),Number(q.value),inputCents(v.value),b,cfg);
        b.cards.push(p);b.checked.delete(p.group);dirty=true;expanded.add(p.group);
        dialog.close();draw();
      }catch(err){dialog.querySelector('[role=alert]').textContent=err.message;}
    };
    dialog.showModal();
  }
  function pixDetails(f){
    const days=pixDays(f),note=pixCoverage(f,b.pixByMove);
    const rows=days.length>1||days.length===1&&days[0].day!==day?days.map(x=>'<div class="row"><button type="button" class="auditlink" data-act="audit/f'+f.id+'-'+x.day+'">'+date(x.day).slice(0,5)+' <span class="qty">'+x.n+'</span></button><span>Cupons vinculados</span><span>R$ '+fmt(x.amount)+'</span></div>').join(''):'';
    const hints=ticketHints(f,b.moves,b.pixByMove).map(t=>
      '<small>Possível origem em Cheque · <button type="button" class="auditlink" data-act="audit/ticket-'+f.tickets.indexOf(t)+'">Cupom '+esc(t.number)+' · '+esc(t.form)+' · R$ '+fmt(t.net)+'</button></small>').join('');
    return rows+(f.coverageError?'<small>'+esc(f.coverageError)+'</small>':'')+(note?'<small class="warn">'+esc(note)+'</small>':'')+hints;
  }
  function countBadge(rows,key){
    const n=quantity(rows);
    const partial=n==null?sum(rows,p=>p.entries?.length??quantity([p])??0):0;
    const label=n??(partial?partial+' · parcial':'');
    return '<span data-qty="'+key+'"'+(partial?' title="Quantidade parcial identificada nos cupons"':'')+'>'+(label!==''?'<span class="qty">'+label+'</span>':'')+'</span>';
  }
  const groupLabel=g=>names[g]+countBadge(groupRows(g),g);
  function breakdown(f){
    const entries=f.entries||[],out=[];
    if(f.id===50){
      const sorted=[...entries].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{sensitivity:'base'}));
      out.push('<details'+(expanded.has('clients')?' open':'')+'><summary>Clientes e valores</summary>');
      for(const x of sorted)out.push('<div class="row"><span>'+esc(x.name||'Cliente não informado')+'</span><small>Cupom '+esc(x.number)+' · '+esc(x.time)+'</small><span>R$ '+fmt(x.net)+'</span></div>');
      if(entries.length)out.push('<div class="row"><strong>Total identificado</strong><span></span><span>R$ '+fmt(sum(entries,x=>x.net))+'</span></div>');
    }else if(f.group==='pix'&&f.entries){
      const detail=pixDetails(f);
      return detail?'<div class="breakdown">'+detail+'</div>':'';
    }
    if(f.reason)out.push('<small>'+esc(f.reason)+'</small>');
    else if(!f.entries&&f.calc)out.push('<small>Consultando cupons…</small>');
    if(f.id===50)out.push('</details>');
    return out.length?'<div class="breakdown">'+out.join('')+'</div>':'';
  }
  function pendingLabel(g){
    if(!required(g))return '';
    const manual=groupRows(g).some(p=>p.added||(p.manual||p.id===30&&cfg.cheque)&&(p.base||p.calc||p.info));
    return '<small class="state">'+(manual?'Manual · pendente de conferência':'Pendente de revisão')+'</small>';
  }
  function panel(g){
    const rows=groupRows(g),open=expanded.has(g);
    const total=sum(rows,p=>p.value),base=sum(rows,p=>p.base??p.calc);
    const types=[...new Set(rows.map(p=>p.id))];
    // Só há valor informado para a modalidade nativa inteira.
    const whole=types.every(id=>b.cards.filter(p=>p.id===id).every(p=>p.group===g));
    const calc=whole?sum(types,id=>b.find(id).calc):base;
    const info=whole?fmt(sum(types,id=>b.find(id).info)):'—';
    const status=pendingLabel(g);
    let html='<div data-group="'+g+'"><div class="payline paygroup" data-calc="'+calc+'"><div class="groupname"><button type="button" class="arrow" aria-label="Expandir ou recolher '+names[g]+'" data-act="toggle/'+g+'" aria-expanded="'+open+'">'+(open?'▾':'▸')+'</button><button type="button" class="auditlink" data-act="audit/'+g+'">'+groupLabel(g)+status+'</button></div><span>'+fmt(calc)+'</span><span>'+info+'</span><span class="amount">'+fmt(total)+'</span><span class="difference">'+delta(total-calc)+'</span>'+lens(g)+'</div>';
    if(open){
      for(const parts of brandRows(rows)){
        const p=parts[0],card=p.base!=null,i=b.cards.indexOf(p),src=p.src;
        const manual=p.manual||p.id===30&&cfg.cheque;
        const title=card?src.CC063_VC_PRDCAR:p.id===69?'PIX integrado':manual?'PIX':p.id===50?'Vendas a prazo':src.CC077_VC_TPPAG;
        const d=saleDate(src),key=card?'p'+i:'f'+p.id;
        const badge=d&&d!==day?'<span class="sale-date">'+date(d).slice(0,5)+'</span>':'';
        const label=esc(title)+countBadge(parts,key)+(manual?'<span class="manual">manual</span>':'')+badge+(card?'<small>'+esc(src.CC062_VC_ADQUI)+'</small>':'');
        const split=parts.length>1,show=expanded.has(key);
        const fixed=[50,69].includes(p.id),calculated=sum(parts,x=>x.base??x.calc),value=sum(parts,x=>x.value);
        const edit=split?'<button class="split" type="button" title="Editar por origem" aria-expanded="'+show+'" data-act="toggle/'+key+'">'+(show?'▾ ':'▸ ')+'<span>'+fmt(value)+'</span></button>':fixed?fmt(value):field(key,value,'Conferência · '+title+(card?' · '+src.CC062_VC_ADQUI:''));
        html+='<div class="payline payitem" data-summary="'+key+'"><button type="button" class="auditlink" data-act="audit/'+key+'">'+label+'</button><span>'+fmt(calculated)+'</span><span>'+(card?'<span class="subtle">—</span>':fmt(p.info))+'</span><span class="'+(fixed||split?'amount':'edit')+'">'+edit+'</span><span class="difference">'+delta(value-calculated)+'</span>'+(p.added?'<button type="button" class="auditlink bad" title="Remover bandeira adicionada" aria-label="Remover bandeira adicionada" data-act="remove/'+i+'">✕</button>':lens(key))+'</div>';
        if(!card&&[30,50,69].includes(p.id))html+='<div data-breakdown="'+key+'">'+breakdown(p)+'</div>';
        if(split&&show)for(const x of parts){
          const origin=x.src.CC004_VC_FPAGAME;
          html+='<div class="payline payitem origin" data-origin="'+key+'"><span>'+esc(origin)+countBadge([x],'part'+b.cards.indexOf(x))+'</span><span>'+fmt(x.base)+'</span><span>—</span><span class="edit">'+field('p'+b.cards.indexOf(x),x.value,origin)+'</span><span class="difference">'+delta(diff(x))+'</span><span></span></div>';
        }
      }
      html+='<div class="actions">'+confirm(g)+'</div>';
    }
    return html+'</div>';
  }
  function changes(){
    const rows=[...b.forms,...b.cards].filter(p=>!p.added&&p.value!==p.initial);
    if(!rows.length)return '';
    return '<details class="qchanges"><summary>Valores alterados · '+rows.length+'</summary>'+rows.map(p=>{
      const k=p.base==null?'f'+p.id:'p'+b.cards.indexOf(p);
      const label=p.src.CC063_VC_PRDCAR?[names[p.group],p.src.CC063_VC_PRDCAR,p.src.CC062_VC_ADQUI,p.src.CC004_VC_FPAGAME,date(saleDate(p.src))].filter(Boolean).join(' · '):
        ({0:'Abertura',10:'Dinheiro',30:cfg.cheque?'PIX manual':'Cheque',70:'Retiradas',73:'Suprimentos'})[p.id]||p.src.CC077_VC_TPPAG;
      const baseline=b===total?p.initial+(p.allocated||0):p.initial;
      return '<div class="row"><span class="grow">'+esc(label)+'</span><span>R$ '+fmt(Math.abs(p.initial))+' → R$ '+fmt(Math.abs(p.value))+'</span>'+
        (baseline!==p.value?btn('undo/'+k,p.allocated&&b===total?'Desfazer ajuste do lote':'Desfazer'):'<small>Ajustado por movimento</small>')+'</div>';
    }).join('')+'</details>';
  }
  function payments(title,keys){
    const visible=keys.filter(g=>groups().includes(g));
    const add=keys.includes('credit')?'<div class="actions tools">'+btn('expand','Expandir tudo')+btn('collapse','Recolher tudo')+btn('exceptions','Abrir pendências')+
      (active===-1?btn('addbrand','+ Adicionar bandeira manual'):'')+'</div>':'';
    if(!visible.length&&!add)return '';
    return '<div class="box"><h3>'+title+'</h3><div class="gridwrap"><div class="paygrid"><div class="payline payhead"><span>Modalidade / bandeira</span><span>Sistema</span><span>Informado</span><span class="amount">Conferido</span><span>Diferença</span><span></span></div>'+visible.map(panel).join('')+'</div></div>'+add+'</div>';
  }
  let release=()=>{};
  function cleanup(){generation++;release();release=()=>{};}
  function draw(){
    cleanup();
    root.innerHTML='<div class="bar top"><h3 class="grow">'+(b.again?'Reconciliação':'Conferência de caixa')+' · '+date(day)+' · '+(active<0?b.moves.length+' mov.':movementName(b.moves[0]))+'</h3>'+btn('main','Conciliação',view==='main'?'active':'')+btn('audit/all','Auditoria',view==='audit'?'active':'')+btn('fiscal','Fiscal',view==='fiscal'?'active':'')+btn('prefs','Parâmetros')+btn('original','Tela original')+'</div><div id="qfc-body"></div>';
    const body=$('#qfc-body');
    if(view==='prefs'){
      body.innerHTML='<div class="box"><h3>Parâmetros da filial '+esc(filial)+'</h3>'+
        '<h4>Alertas de horário</h4><small>Deixe em branco para desativar. O limite de encerramento pode ser no dia seguinte.</small>'+
        [['from','Primeira abertura permitida','time'],['to','Limite de encerramento','time'],['duration','Duração máxima por movimento (horas)','number']].map(([k,t,type])=>row(t,'<input type="'+type+'" id="'+k+'" '+(type==='number'?'min="1" step="1"':'')+' value="'+esc(cfg[k])+'">')).join('')+
        row('Descontar a abertura da entrega esperada e informada (apenas exibição)','<input type="checkbox" id="keep" '+(cfg.keep?'checked':'')+'>')+
        row('Tratar cheque como PIX manual','<input type="checkbox" id="cheque" '+(cfg.cheque?'checked':'')+'>')+
        [['online','Bandeiras online no crédito'],['pix','Bandeiras PIX manual no débito'],['manual','Identificar formas manuais']].map(([k,t])=>row(t,'<input style="width:340px" id="'+k+'" value="'+esc(cfg[k])+'">')).join('')+
        '<p>Separe termos por vírgulas. Salvar reinicia a conferência. Preferências locais por empresa e filial.</p>'+btn('store','Salvar parâmetros','main')+'</div>';
      return;
    }
    if(view==='audit'||view==='fiscal')return;
    const sale=sum(b.moves,m=>cents(m.CC077_VL_VENDAS)),term=b.find(50)?.calc||0;
    body.innerHTML='<div class="measures">'+metric('Total de vendas',fmt(sale))+metric('Vendas à vista',fmt(sale-term))+metric('Vendas a prazo',fmt(term))+metric('Diferença do movimento',delta(movementDifference(b)))+'</div>'+
      fiscalCard()+
      '<div class="signals" id="signals" aria-live="polite">'+signals(b)+'</div>'+
      '<div class="columns"><div><div class="box ledger"><div class="section"><button type="button" class="auditlink" data-act="audit/cash">Dinheiro</button>'+lens('cash')+'</div>'+ledger()+
      '<div class="actions">'+confirm('cash')+'</div></div>'+
      '<div id="movement-filter">'+movementFilter()+'</div></div>'+
      '<div>'+payments('Cartões e PIX',['credit','debit','voucher','pix','other'])+payments('Outros recebimentos',['online','term'])+
      '</div></div>'+
      '<div class="edits">'+changes()+'</div><div class="box foot">'+
      '<textarea rows="1" placeholder="'+(divergent()?'Justificativa obrigatória':'Observações')+'">'+esc(note)+'</textarea><div class="bar">'+btn('back','Voltar')+'<span class="grow">'+footer()+'</span>'+(active<0?btn('save','Conciliar','main'):btn('move/-1','Voltar a todos','main'))+'</div></div>';
  }


  async function get(q,p){
    if(!valid())throw Error('Fechamento alterado.');
    const k=q+JSON.stringify(p);
    if(!cache.has(k)){
      const request=query(injector.get('FacQuery'),q,p).catch(e=>{if(cache.get(k)===request)cache.delete(k);throw e;});
      cache.set(k,request);
    }
    return cache.get(k);
  }
  function loadExtract(model){
    if(model===total)loadDifferences(total);
    if(!model.counted)loadCounts(model);
    // A grade Angular só é criada quando o usuário entra na auditoria.
    if(model===b)prepareAudit().catch(()=>{});
    if(model.detail||model.loading)return;
    model.loading=true;
    extract(model).catch(()=>{model.extractError=true;}).finally(()=>{
      model.loading=false;
      if(valid()&&b===model&&view==='main'&&$('.composition'))$('.composition').innerHTML=composition();
    });
  }
  async function extract(model){
    const rows=model.moves.map(m=>({IT_INT01:m.CC077_NR_FILIAL,IT_INT02:m.CC077_NR_CAIXA,IT_INT03:m.CC077_NR_MOVTO,DT_DATA01:m.CC077_DT_MOVTO}));
    const id=await new Promise((ok,fail)=>{
      const timer=setTimeout(()=>fail(Error('Tempo esgotado')),30000);
      try{injector.get('FacMultiParam').Insert(rows,id=>{clearTimeout(timer);ok(id);},undefined,100,'CC');}
      catch(e){clearTimeout(timer);fail(e);}
    });
    const [d]=await get('H02SF0108B/PCC0108022_EXEC',{ENT_VC_CHAVE:id});
    if(!d||cents(d.VALUE_VL_TOTAL)!==model.find(10).calc)throw Error('Extrato incompatível com o saldo.');
    for(const k of ['CC078_VL_VENDAS','CC078_VL_PAGAME','VALUE_VL_FRNC'])cents(d[k]);
    model.detail=d;

  }
  const params=c=>({ENT_NR_CAIXA:c.CC072_NR_CAIXA,ENT_NR_CUPOM:c.CC072_NR_CUPOM});
  // As quantidades de cartão vêm do fechamento. PIX e prazo usam os cupons.
  async function loadCounts(model){
    const wanted=model.forms.filter(f=>[30,50,69].includes(f.id)&&f.calc);
    if(model.counting)return;
    model.counting=true;
    const tickets=[],counts=new Map(wanted.map(f=>[f.id,[]]));
    const settings=cfg,batch=total;
    let error='';
    model.warnings=model.moves.flatMap(m=>shiftWarnings(m,settings).map(w=>m.CC003_VC_CAIXA+' · Mov. '+m.CC077_NR_MOVTO+' · '+w));
    if(model===b&&$('#movement-notes'))$('#movement-notes').innerHTML=movementNotes(model);
    try{
      if(String(branch.BranchNumber)!==filial)throw Error('Ative a filial do fechamento para consultar os cupons.');
      const coupons=await get('H02SF0108C/QueryGetCupons',{ENT_DT_INI:day,ENT_DT_FIM:day,ENT_IT_TIPO:'0',ENT_IT_TPCUP:'3'});
      const seen=new Set(),shifts=indexShifts(dayMovesForAudit(batch.moves,dayRows),coupons);
      for(const c of coupons){
        if(!valid()||batch!==total||model!==b)return;
        if(+c.CC072_IT_SITUAC!==9)continue;
        const form=c.CC074_VC_FPAGAME||'',key=JSON.stringify(params(c));
        if(!wanted.length||!/CHEQUE|PIX|PRAZO|TICKET EM PAPEL/.test(norm(form))||seen.has(key))continue;
        const shift=shifts.matches.get(c);
        if(shift.length!==1||!model.moves.includes(shift[0]))continue;
        seen.add(key);
        try{
          const parts=form.includes(',')?decompose(c,await get('H02SF0108C/QueryGetPagamentos',params(c))):[{form,net:cents(c.CC072_VL_TOTAL)}];
          for(const p of parts){
            if(/^TICKET EM PAPEL\b/.test(norm(p.form))){
              tickets.push({move:shift[0],net:p.net,form:p.form,number:c.CC072_NR_CUPOM});
              continue;
            }
            const id=countForm(p.form,settings);
            counts.get(id)?.push({move:shift[0],net:p.net,name:String(c.AD020_VC_PESSOA||'').trim(),number:c.CC072_NR_CUPOM,
              time:clock(c.CC072_IT_HRFECHM),day:couponDay(shift[0],c)});
          }
        }catch{error='Há cupons sem composição disponível.';}
      }
    }catch(e){
      error=e.message;
    }finally{model.counting=false;}
    if(!valid()||batch!==total)return;
    for(const f of wanted){
      const entries=counts.get(f.id);
      f.entries=entries;
      if(f.id===30)f.tickets=tickets;
      f.coverageError=error;
      const amount=sum(entries,x=>x.net);
      if(amount===f.calc&&entries.length)f.count=entries.length;
      else f.reason=(entries.length?entries.length+' pagamento(s) identificado(s) · R$ '+fmt(amount)+' de R$ '+fmt(f.calc)+'. ':'')+(error||'Quantidade não confirmada pelos cupons do movimento.');
      if(view==='main'&&model===b){
        const key='f'+f.id;
        const item=$('[data-qty="'+key+'"]'),group=$('[data-qty="'+f.group+'"]'),box=$('[data-breakdown="'+key+'"]');
        if(item)item.outerHTML=countBadge([f],key);
        if(group)group.outerHTML=countBadge(groupRows(f.group),f.group);
        if(box){
          if(box.querySelector('details[open]'))expanded.add('clients');
          box.innerHTML=breakdown(f);
        }
      }
    }
    model.counted=true;
  }
  async function cardData(current){
    const base={ENT_NR_FILIAL:filial,ENT_DT_INI:+day,ENT_DT_FIM:+day,ENT_IT_TPDATA:'1',ENT_IT_CONC:'9',ENT_IT_TPCONS:'1'};
    const data=await get('H02SF0111A/PCC0111001_EXEC',base),result=[],queried=new Set();
    for(const a of data){
      if(!current())return [];
      if(+a.IT_TPREG!==1||String(a.CC078_DT_MOVTO)!==day||String(a.CC078_NR_FILIAL)!==filial)continue;
      const params={...base,ENT_DT_MOVTO:day,ENT_DT_VENC:a.CC078_DT_VENC,ENT_NR_ADQUI:a.CC078_NR_ADQUI,ENT_NR_PRDCAR:a.CC078_NR_PRDCAR,ENT_IT_TPPRD:a.CC078_IT_TPPRD,ENT_NR_CAIXA:null,ENT_NR_MOVTO:null,ENT_NR_OPABER:null};
      const key=JSON.stringify(Object.values(params).map(value=>value==null?null:String(value)));
      if(queried.has(key))continue;
      queried.add(key);
      const list=await get('H02SF0111A/PCC0111003_EXEC',params);
      const qookPaymentType=({CCRE:'CREDITO',CDEB:'DEBITO','V.R.':'VOUCHER'})[norm(a.CC078_VC_TPPRD)];
      for(const transaction of list)result.push({...transaction,qookPaymentType});
    }
    return result;
  }
  function sameBrand(a,p){
    return String(a.CC078_NR_ADQUI)===String(p.CC078_NR_ADQUI)&&String(a.CC078_NR_PRDCAR)===String(p.CC078_NR_PRDCAR);
  }
  function prepareAudit(){
    if(auditJob)return auditJob.promise;
    const job={};
    auditJob=job;
    const current=()=>auditJob===job&&valid();
    const progress=message=>{
      const status=current()&&view==='audit'&&$('#qstatus');
      if(status)status.textContent=message;
    };
    job.promise=collectAudit(current,progress).catch(error=>{
      if(!current())return;
      progress('Consulta interrompida. Clique em Auditoria para tentar novamente.');
      auditJob=null;
      throw error;
    });
    return job.promise;
  }
  const loadCoupons=()=>get('H02SF0108C/QueryGetCupons',{ENT_DT_INI:day,ENT_DT_FIM:day,ENT_IT_TIPO:'0',ENT_IT_TPCUP:'3'});
  function fiscalCard(){
    const result=fiscalResults.get(b);
    const text=result?result.linked+' de '+result.sales+' cupons vinculados · '+result.review+' para revisão':'Confira emissões e valores dos cupons deste fechamento.';
    return '<div class="fiscal-card"><div><strong>Validação fiscal</strong><small>'+esc(text)+'</small></div>'+btn('fiscal',result?'Abrir validação':'Consultar fiscal')+'</div>';
  }
  async function showFiscal(){
    view='fiscal';
    draw();
    const model=b,token=generation,body=$('#qfc-body');
    const current=()=>valid()&&token===generation&&String(branch.BranchNumber)===filial;
    body.innerHTML='<div class="box fiscal-panel"><h3>Validação fiscal</h3><p role="status">Consultando emissões e cupons.</p></div>';
    try{
      if(!current())throw Error('Selecione a filial deste fechamento.');
      const moves=dayMovesForAudit(total.moves,dayRows);
      const moveKey=m=>[m.CC077_NR_CAIXA,m.CC077_NR_MOVTO].map(String).join('/');
      const included=new Set(moves.map(moveKey));
      for(const m of dayRows){
        if(String(m.CC077_NR_FILIAL)!==filial||String(m.CC077_DT_MOVTO)!==day||included.has(moveKey(m)))continue;
        moves.push(m);
        included.add(moveKey(m));
      }
      const end=moves.some(m=>shiftWindow(m)?.endDay===nextDay(day))?nextDay(day):day;
      const types=[['2','10'],['2','20'],['3','10'],['3','20']];
      const [coupons,...batches]=await Promise.all([loadCoupons(),...types.map(([IT_TPINTCOM,ENT_TP_EMISS])=>
        get('H02SF0109A/QueryGetNFe',{DtIni:day,DtFim:+end,IT_TPINTCOM,ENT_TP_EMISS}))]);
      if(!current())return;
      const rows=fiscalRows(coupons,batches.flat(),moves,model.moves,day);
      const sales=rows.filter(r=>r.sale!==null).length;
      const linked=rows.filter(r=>r.status==='Vinculado').length;
      const review=rows.length-linked;
      const sale=sum(rows,r=>r.sale??0),fiscal=sum(rows,r=>r.fiscal??0);
      const excluded=rows.some(r=>r.status==='Vínculo ambíguo');
      fiscalResults.set(model,{sales,linked,review});
      body.innerHTML='<div class="box fiscal-panel"><h3>Validação fiscal</h3><div class="measures">'+
        '<div class="metric">Cupons vinculados<strong>'+linked+' de '+sales+'</strong></div>'+
        '<div class="metric">Para revisão<strong>'+review+'</strong></div>'+
        metric('Vendas dos cupons',fmt(sale))+metric('Notas emitidas no recorte',fmt(fiscal))+
        metric(excluded?'Diferença parcial · fiscal − vendas':'Diferença · fiscal − vendas',delta(fiscal-sale))+'</div>'+
        '<div class="fiscal-tools"><label>Exibir <select aria-label="Exibir na validação fiscal"><option value="review">Para revisão</option><option value="all">Todos os cupons e documentos</option></select></label>'+
        '<span role="status"></span></div><div class="fiscal-detail" hidden></div><div class="fiscal-grid"></div></div>';
      const detail=body.querySelector('.fiscal-detail'),grid=body.querySelector('.fiscal-grid');
      const cols=[['CUPOM','Cupom'],['CAIXA','Caixa'],['VENDA','Venda','valor'],['FISCAL','Fiscal','valor'],['DIFERENCA','Diferença','valor'],['STATUS','Situação'],['NOTAS','Nº da nota']];
      let table;
      const render=()=>{
        table?.dispose();
        grid.replaceChildren();
        detail.hidden=true;
        const allRows=body.querySelector('select').value==='all';
        const entries=rows.map((r,index)=>({r,index})).filter(({r})=>allRows||r.status!=='Vinculado');
        body.querySelector('[role=status]').textContent=entries.length?entries.length+' registro(s)':sales?'Nenhuma ocorrência para revisão.':'Nenhum cupom ou documento encontrado no recorte.';
        if(!entries.length)return;
        table=nativeGrid(grid,'Fiscal',entries.map(({r,index})=>({
          INDEX:index,CUPOM:r.id,CAIXA:r.box,VENDA:r.sale==null?'':r.sale/100,FISCAL:r.fiscal==null?'':r.fiscal/100,
          DIFERENCA:r.sale==null||r.fiscal==null?'':(r.fiscal-r.sale)/100,STATUS:r.status,NOTAS:r.docs.map(n=>n.cc081_vc_nnfe).filter(Boolean).join(', ')
        })),cols,data=>{
          const r=rows[data?.INDEX??table.state.Rows[data?.sknIndex]?.INDEX];
          if(!r)return;
          detail.hidden=false;
          detail.innerHTML='<h4>Cupom '+esc(r.id||'sem número')+'</h4>'+
            (r.docs.length?r.docs.map(n=>'<p><strong>'+esc(n.cc081_vc_nnfe||'Documento')+'</strong> · '+esc(n.cc081_vc_situac||'Situação indisponível')+
              ' · R$ '+fmt(cents(n.cc081_vl_total))+'<br>Chave: '+esc(n.cc081_vc_chave||'indisponível')+
              (n.cc081_vc_ret?'<br>'+esc(n.cc081_vc_ret):'')+'</p>').join(''):'<p>Nenhum documento retornado para este cupom.</p>');
        });
      };
      release=()=>table?.dispose();
      body.querySelector('select').onchange=render;
      render();
    }catch(e){
      if(valid()&&token===generation)body.querySelector('[role=status]').textContent='Consulta fiscal indisponível. '+e.message;
    }
  }
  async function collectAudit(current,progress){
    if(!current()||String(branch.BranchNumber)!==filial)throw Error('Ative a filial do fechamento antes de consultar os cupons.');
    const coupons=await get('H02SF0108C/QueryGetCupons',{ENT_DT_INI:day,ENT_DT_FIM:day,ENT_IT_TIPO:'0',ENT_IT_TPCUP:'3'});
    const payments=[],seen=new Set();
    const exclusions=new Map();
    let done=0;
    const exclude=(c,reason)=>{
      if(!exclusions.has(reason))exclusions.set(reason,[]);
      exclusions.get(reason).push('Cupom '+c.CC072_NR_CUPOM+' · '+c.CC003_VC_CAIXA+' · '+clock(c.CC072_IT_HRFECHM));
    };
    if(!current())return;
    const shifts=indexShifts(dayMovesForAudit(total.moves,dayRows),coupons);
    const eligible=coupons.filter(c=>b.moves.some(m=>String(m.CC077_NR_CAIXA)===String(c.CC072_NR_CAIXA)));
    let transactions=[],missingNSU=false;
    const checkCards=total.moves.length>1&&total.cards.length>0;
    let evidence=new Map(),incomplete=false;
    if(total.cards.length){
      progress('Cruzando cartões com os cupons…');
      try{transactions=await cardData(current);}
      catch{missingNSU=true;}
    }
    if(!current())return;
    if(checkCards&&!missingNSU&&transactions.length){
      progress('Conferindo a composição das bandeiras por movimento…');
      try{
        const models=[];
        for(const m of total.moves){
          if(!current())return;
          models.push(await readMovement(m));
        }
        if(!current())return;
        evidence=cardEvidence(models,transactions,coupons,shifts);
      }catch{incomplete=true;}
    }
    const conflicts=[],lookup=indexTransactions(transactions);
    for(const c of eligible){
      if(!current())return;
      const shift=shifts.matches.get(c),k=JSON.stringify(params(c));
      if(shift.length===1&&!b.moves.includes(shift[0]))continue;
      const suggested=evidence.get(c);
      const conflict=shifts.conflicts.has(c)||!shifts.byTime.has(c)&&shift.length===1&&suggested&&(suggested.size!==1||shift.length!==1||!suggested.has(shift[0]));
      if(conflict&&+c.CC072_IT_SITUAC===9){
        const labels=a=>[...a].map(m=>'mov. '+m.CC077_NR_MOVTO).join(', ')||'indefinido';
        conflicts.push('Cupom '+c.CC072_NR_CUPOM+' · R$ '+fmt(cents(c.CC072_VL_TOTAL))+' · '+clock(c.CC072_IT_HRFECHM)+' · '+(shifts.conflicts.has(c)?'Horário incompatível com o movimento nativo':'Horário')+' · '+labels(shift)+(suggested?' · Bandeiras sugerem '+labels(suggested):''));
      }

      if(shift.length!==1||seen.has(k)||+c.CC072_IT_SITUAC!==9){exclude(c,+c.CC072_IT_SITUAC!==9?'Situação diferente de venda finalizada':seen.has(k)?'Registro repetido':shifts.excluded.get(c));continue;}
      seen.add(k);
      const form=c.CC074_VC_FPAGAME||'',mixed=form.includes(','),couponTotal=cents(c.CC072_VL_TOTAL);
      const links=lookup(day,c);
      let parts=[{form,net:couponTotal,paid:null,back:null}];
      const card=/CREDITO|DEBITO|VOUCHER|ONLINE/.test(norm(form));
      if(mixed||/DINHEIRO/.test(norm(form))||card&&!links.length&&!missingNSU){
        progress('Detalhando pagamentos · '+(++done));
        try{parts=decompose(c,await get('H02SF0108C/QueryGetPagamentos',params(c)));}
        catch{if(mixed||!card){exclude(c,'Composição indisponível');continue;}}
      }
      if(!current())return;
      const linksByPart=matchCardParts(parts,links,couponTotal,mixed);
      for(const [i,p] of parts.entries()){
        const {link,ambiguous,groupNSUs}=linksByPart[i];
        const f=norm(p.form),brand=p.brand||link?.CC074_VC_PRDCARI||'';
        const cat=f==='DINHEIRO'?'cash':/PRAZO/.test(f)?'term':/PIX/.test(f)||cfg.cheque&&/CHEQUE/.test(f)||pixAcquirer(brand)||matches(brand,cfg.pix)?'pix':/ONLINE/.test(f)||matches(brand,cfg.online)?'online':/VOUCHER/.test(f)?'voucher':/DEBITO/.test(f)?'debit':/CREDITO/.test(f)?'credit':'other';
        const manual=manualName(f)||pixAcquirer(brand)||matches(f,cfg.manual)||cfg.cheque&&/CHEQUE/.test(f)||matches(brand,cfg.pix);
        const uncovered=mixed&&!manual&&!missingNSU&&transactions.length>0&&!link&&!groupNSUs.length&&['debit','credit','voucher'].includes(cat);
        payments.push({c,p,link,brand,cat,f,mixed,manual,conflict,uncovered,ambiguous,net:p.net,closingDay:couponDay(shift[0],c),
          values:[clock(c.CC072_IT_HRFECHM),c.CC003_VC_CAIXA,(conflict?'Revisar · ':'')+shift[0].CC077_NR_MOVTO+(shifts.byTime.has(c)?' · Horário':''),c.CC072_NR_CUPOM,c.AD010_VC_USR,p.form,brand,link?.CC074_VC_NSU||'',couponTotal/100,p.paid==null?'':p.paid/100,p.back==null?'':p.back/100,p.net/100,c.AD020_VC_PESSOA,c.CC072_NR_MESA||c.CC072_NR_COMANDA,c.CC072_NR_PEDID,date(couponDay(shift[0],c)||day),groupNSUs.length?'Vínculo em conjunto: '+groupNSUs.join(', '):uncovered?(ambiguous?'Mais de uma transação compatível':'Sem vínculo no relatório'):'']});
      }
    }
    if(!current())return;
    if(!missingNSU&&!incomplete){
      b.auditConflicts=conflicts;
      if(view==='main'&&$('#movement-notes'))$('#movement-notes').innerHTML=movementNotes(b);
    }
    return {payments,shifts,conflicts,transactions,missingNSU,incomplete,checkCards,evidence,exclusions};
  }
  async function audit(target,keep=[]){
    const ticket=/^ticket-([0-9]+)$/.exec(target);
    const hint=ticket&&b.find(30)?.tickets?.[+ticket[1]];
    const pixDate=/^f(?:30|69)-([0-9]{8})$/.exec(target)?.[1];
    if(pixDate)target=target.split('-')[0];
    view='audit';draw();
    const token=generation,body=$('#qfc-body');
    const chosen=/^p\d+$/.test(target)?b.cards[+target.slice(1)]:null;
    const g=chosen?.group||({f30:cfg.cheque?'pix':'other',f69:'pix',f50:'term'})[target]||target;
    const splitDate=chosen&&total.cards.some(x=>sameBrand(x.src,chosen.src)&&x.group===g&&saleDate(x.src)!==saleDate(chosen.src));
    const title=hint?'Cupom '+hint.number+' · '+hint.form:chosen?names[g]+' · '+chosen.src.CC063_VC_PRDCAR+(chosen.manual?' · manual':'')+(saleDate(chosen.src)?' · '+date(saleDate(chosen.src)).slice(0,5):'')+' · '+chosen.src.CC062_VC_ADQUI:(target==='f30'&&cfg.cheque?'PIX manual'+(pixDate?' · '+date(pixDate):''):target==='f69'?'PIX integrado'+(pixDate?' · '+date(pixDate):''):names[g])||'Todos os pagamentos';
    body.innerHTML='<div class="box audit-panel"><h3>Auditoria de pagamentos</h3><div id="qstatus">Consultando cupons…</div><div id="qtable"></div></div>';
    if(String(branch.BranchNumber)!==filial)throw Error('Ative a filial do fechamento antes de consultar os cupons.');
    const auditData=await prepareAudit();
    if(!auditData||token!==generation||!valid())return;
    const {payments,shifts,conflicts,transactions,missingNSU,incomplete,checkCards,evidence,exclusions}=auditData;
    const list=payments.filter(({c,cat,p,link,manual,brand,f,closingDay})=>{
      if(hint)return c.CC072_NR_CUPOM===hint.number&&String(c.CC072_NR_CAIXA)===String(hint.move.CC077_NR_CAIXA)&&p.form===hint.form&&p.net===hint.net;
      if(g!=='all'&&cat!==g||pixDate&&closingDay!==pixDate)return false;
      if(chosen){
        if(chosen.manual!==manual||splitDate&&closingDay!==saleDate(chosen.src))return false;
        if(link)return String(link.CC074_NR_PRDCAR)===String(chosen.src.CC078_NR_PRDCAR)&&String(link.CC074_NR_ADQUI)===String(chosen.src.CC078_NR_ADQUI);
        return (!p.network||norm(p.network)===norm(chosen.src.CC062_VC_ADQUI))&&p.brand&&norm(p.brand)===norm(chosen.src.CC063_VC_PRDCAR)&&new Set(b.cards.filter(a=>a.group===g&&norm(a.src.CC063_VC_PRDCAR)===norm(p.brand)).map(a=>a.src.CC078_NR_ADQUI)).size===1;
      }
      if(target==='f30')return cfg.cheque?manual&&!pixAcquirer(brand)&&!matches(brand,cfg.pix):/CHEQUE/.test(f);
      return target!=='f69'||!manual;
    }).map(x=>{
      if(x.p.number==null||!advances.has(advanceKey(x.c,{CC074_NR_PAGTO:x.p.number})))return x;
      const values=x.values.slice();
      values[16]='Adiantamento conferido';
      return {...x,values,uncovered:false,advance:true};
    });
    const coverage=checkCards&&b.cards.length&&!missingNSU&&!incomplete&&evidence.size?'Cruzamento por composição · '+evidence.size+' cupom(ns) com combinação compatível no lote. ':'';
    const byTime=new Set(list.filter(x=>shifts.byTime.has(x.c)).map(x=>x.c)).size;
    const excludedCount=sum([...exclusions.values()],rows=>rows.length);
    const headers=['Hora','Caixa','Mov.','Cupom','Operador','Forma','Bandeira','NSU','Venda','Recebido','Troco','Pagamento','Cliente','Mesa','Pedido','Data','Vínculo TEF'];
    const alert=chosen&&sum(list,r=>r.net)!==sum(b.cards.filter(a=>sameBrand(a.src,chosen.src)&&saleDate(a.src)===saleDate(chosen.src)&&a.group===g&&a.manual===chosen.manual),a=>a.base);
    const diagnostics=(missingNSU?'NSU indisponível. ':'')+coverage+(incomplete?'Cruzamento por movimento incompleto. ':'')+(byTime?byTime+' cupom(ns) vinculados por caixa, data e horário.':'')+
      (conflicts.length?'<details open><summary class="signal system">Conflitos no caixa · '+conflicts.length+' · Vínculo nativo mantido para revisão</summary>'+conflicts.map(t=>'<div>'+esc(t)+'</div>').join('')+'</details>':'')+(alert?' A soma difere da bandeira. Confira a cobertura da consulta.':'')+
      (excludedCount?'<details><summary class="warn">'+excludedCount+' registro(s) fora da soma da auditoria</summary><div class="excluded-list">'+
        [...exclusions].map(([reason,rows])=>'<details><summary>'+esc(reason)+' · '+rows.length+'</summary>'+rows.map(t=>'<div>'+esc(t)+'</div>').join('')+'</details>').join('')+
        '</div></details>':'');
    $('#qstatus').innerHTML=diagnostics?'<details><summary>Detalhes do cruzamento</summary>'+diagnostics+'</details>':'';
    if(alert||missingNSU||incomplete||conflicts.length)$('#qstatus').firstElementChild.open=true;
    const table=$('#qtable');
    const advanceSummary=()=>{
      const selected=[...advances.values()].filter(x=>b.moves.includes(x.move));
      if(!selected.length)return '';
      const totals=new Map();
      for(const x of selected)totals.set(x.form,(totals.get(x.form)||0)+x.value);
      return '<details><summary>Adiantamentos marcados no movimento ou lote · '+selected.length+' · R$ '+fmt(sum(selected,x=>x.value))+'</summary>'+
        '<p>Marque as parcelas na lupa após conferir o relatório de adiantamentos. Elas já fazem parte do cupom. Marcações válidas apenas nesta sessão, independentemente do filtro por bandeira.</p>'+
        [...totals].map(([form,v])=>row(esc(form),'R$ '+fmt(v))).join('')+
        selected.map(x=>row('Cupom '+esc(x.number)+' · '+esc(x.form)+' · '+esc(x.brand),'R$ '+fmt(x.value))).join('')+'</details>';
    };
    table.innerHTML='<div class="row"><div class="qfilters"><div class="qchips"><span class="qtokens"></span><input type="text" autocomplete="off" placeholder="Filtrar pagamentos" aria-label="Filtrar pagamentos"></div><div class="qoptions" hidden></div></div><span class="grow" id="qsum"></span></div><div id="qdetail"></div><div id="qresults"></div>';
    const selected=new Set(),options=[
      ['Origem','Manuais',x=>x.manual],['Venda','Mistos',x=>x.mixed],
      ['NSU','Com NSU',x=>x.values[7]],['NSU','Sem NSU disponível',x=>!x.values[7]],
      ['Vínculo','Sem vínculo no relatório',x=>x.uncovered],
      ['Vínculo','Adiantamentos conferidos',x=>x.advance]
    ];
    for(const [key,group] of [['cat','Modalidade'],['brand','Bandeira']]){
      const label=v=>key==='cat'?names[v]:v;
      const choices=[...new Set(list.map(x=>x[key]).filter(Boolean))];
      for(const v of choices.sort((a,b)=>label(a).localeCompare(label(b),'pt-BR')))
        options.push([group,label(v),x=>x[key]===v]);
    }
    options.forEach(([group,label],i)=>{if(keep.some(([g,l])=>group===g&&label===l))selected.add(i);});
    const field=table.querySelector('.qfilters'),input=field.querySelector('input'),menu=field.querySelector('.qoptions');
    const advanceBox=document.createElement('div');
    advanceBox.className='qintro';
    advanceBox.innerHTML=advanceSummary();
    table.before(advanceBox);
    const keys=['HORA','CAIXA','MOV','CUPOM','OPERADOR','FORMA','BANDEIRA','NSU','VENDA','RECEBIDO','TROCO','PAGAMENTO','CLIENTE','COMANDA','PEDIDO','DATA','VINCULO_TEF'];
    const cols=[15,0,3,4,13,14,5,6,7,16,11,10,9,8,1,2,12].map(i=>[keys[i],headers[i],i>=8&&i<=11?'valor':'',[14,1,2,12].includes(i)]);
    const rows=list.map((x,i)=>({...Object.fromEntries(keys.map((k,j)=>[k,x.values[j]??''])),QINDEX:i}));
    let main,details=[],sequence=0;
    const clearDetails=()=>{
      sequence++;
      details.forEach(d=>d.dispose());details=[];
      $('#qdetail').replaceChildren();
      advanceBox.hidden=false;
      advanceBox.innerHTML=advanceSummary();
      table.querySelector('.row').hidden=false;
      $('#qresults').hidden=false;
      $('#qstatus').hidden=false;

    };
    const show=async data=>{
      const x=list[data?.QINDEX??main?.state.Rows[data?.sknIndex]?.QINDEX];
      if(!x||token!==generation)return;
      clearDetails();
      const seq=sequence,c=x.c,d=$('#qdetail');
      advanceBox.hidden=true;
      table.querySelector('.row').hidden=true;
      $('#qresults').hidden=true;
      $('#qstatus').hidden=true;

      d.textContent='Abrindo cupom…';
      try{
        const [items,pays]=await Promise.all(['QueryGetItens','QueryGetPagamentos'].map(q=>get('H02SF0108C/'+q,params(c))));
        if(!valid()||token!==generation||seq!==sequence)return;
        const fact=(k,v)=>'<span><small>'+k+'</small>'+esc(v||'—')+'</span>';
        d.innerHTML='<div class="row"><h3 class="grow">Cupom '+esc(c.CC072_NR_CUPOM)+' · R$ '+fmt(cents(c.CC072_VL_TOTAL))+'</h3>'+btn('close-detail','Voltar aos pagamentos')+'</div>'+
          '<div class="facts">'+fact('Fechamento',date(x.closingDay||day)+' · '+clock(c.CC072_IT_HRFECHM))+fact('Caixa',c.CC003_VC_CAIXA)+fact('Operador',c.AD010_VC_USR)+fact('Mesa / comanda',c.CC072_NR_MESA||c.CC072_NR_COMANDA)+fact('Cliente',c.AD020_VC_PESSOA)+fact('Pedido',c.CC072_NR_PEDID)+'</div>'+
          '<div class="row"><div class="bar">'+btn('pay-tab','Pagamentos ('+pays.length+')','active')+btn('item-tab','Itens ('+items.length+')')+'</div><small role="status"></small></div><div class="pay-view"></div><div class="item-view" hidden></div>';
        const [close,payTab,itemTab]=d.querySelectorAll('button');
        const targets=[d.querySelector('.pay-view'),d.querySelector('.item-view')],message=d.querySelector('[role=status]');
        let advanceChanged=false;
        close.onclick=()=>{
          if(!advanceChanged)return clearDetails();
          audit(target,[...selected].map(i=>options[i].slice(0,2))).catch(report);
        };
        payTab.onclick=itemTab.onclick=e=>{
          const products=e.currentTarget===itemTab;
          payTab.classList.toggle('active',!products);itemTab.classList.toggle('active',products);
          targets[0].hidden=products;targets[1].hidden=!products;message.hidden=products;
          if(products&&!details[1])mountItems();
        };
        function mountItems(){
          details[1]=nativeGrid(targets[1],'Itens',items.map(i=>{
          const h=String(i.CC073_IT_HRFECHM??'');
          return {...i,HORA_ITEM:h.length>4?clock(h):h?h.padStart(4,'0').replace(/^(..)(..)$/,'$1:$2'):''};
        }),[
          ['CC073_NR_ITEM','Item'],['CC073_VC_CODREF','Cód. ref.'],['CC073_VC_PROD','Produto'],['CC073_VL_PROD','Preço','valor'],['CC073_NR_QTD','Qtde.','qtd'],['CC073_VL_SUBTOT','Subtotal','valor'],['CC073_VL_ACDESC','Desc/acr','valor'],['CC073_VL_TOTAL','Total','valor'],['CC073_NR_COMANDA','Mesa/comanda'],['CC073_DT_COMANDA','Data','data'],['HORA_ITEM','Hora'],['CC073_VC_PROMO','Promoção'],['AD010_VC_USR','Atendente']
          ]);
        }
        const check=document.createElement('details');
        const options=pays.filter(p=>/CREDITO|DEBITO|VOUCHER/.test(norm(p.CC074_VC_FPAGAME))&&+p.CC074_NR_PAGTO>0);
        if(options.length&&new Set(options.map(p=>advanceKey(c,p))).size===options.length){
          check.innerHTML='<summary>Conferir adiantamentos deste cupom</summary><small>Marque somente as parcelas confirmadas no relatório. O total da venda permanece igual.</small>';
          for(const p of options){
            const key=advanceKey(c,p),label=document.createElement('label');
            label.className='row';
            label.innerHTML='<span>'+esc(p.CC074_VC_FPAGAME)+' · '+esc(p.CC074_VC_PRDCAR)+' · R$ '+fmt(cents(p.CC074_VL_PAGAME))+'</span><input type="checkbox">';
            const field=label.querySelector('input');
            field.checked=advances.has(key);
            field.onchange=()=>{
              advanceChanged=true;
              if(field.checked)advances.set(key,{move:shifts.matches.get(c)[0],number:c.CC072_NR_CUPOM,form:p.CC074_VC_FPAGAME,brand:p.CC074_VC_PRDCAR,value:cents(p.CC074_VL_PAGAME)});
              else advances.delete(key);
            };
            check.append(label);
          }
          targets[0].before(check);
          payTab.addEventListener('click',()=>check.hidden=false);
          itemTab.addEventListener('click',()=>check.hidden=true);
        }
        d.scrollIntoView({block:'nearest'});
        const cardRows=transactions;
        const dataRows=pays.map(p=>({...p,NSU:receiptNSU(c,p,pays,cardRows)}));
        message.textContent=missingNSU?'Consulta de NSU incompleta.':'NSU exibido somente com vínculo único.';
        details[0]=nativeGrid(targets[0],'Pagamentos',dataRows,[
          ['CC074_VC_FPAGAME','Forma de pagamento'],['CC074_VC_PRDCAR','Bandeira'],['CC074_VC_ADQUI','Adquirente'],['NSU','NSU'],['CC074_NR_PARC','Parcelas'],['CC074_VL_PAGAME','Valor (R$)','valor']
        ]);
      }catch(e){if(seq===sequence&&token===generation){clearDetails();report(e);}}
    };
    release=()=>{sequence++;main?.dispose();details.forEach(d=>d.dispose());};
    const filter=()=>{
      clearDetails();main?.dispose();
      const groups=new Map();
      for(const i of selected){
        const [key,,match]=options[i];
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(match);
      }
      const predicates=[...groups.values()];
      const filtered=rows.filter(r=>predicates.every(group=>group.some(match=>match(list[r.QINDEX]))));
      main=nativeGrid($('#qresults'),'Cupons',filtered,cols,show,items=>{
        const marked=items.filter(r=>r.sknCheckBoxActive);
        const count=new Set(items.map(r=>JSON.stringify(params(list[r.QINDEX].c)))).size;
        const stat=(label,value)=>'<span><small>'+label+'</small><strong>'+value+'</strong></span>';
        $('#qsum').innerHTML=stat('Cupons',count)+stat('Pagamentos',items.length)+
          stat('Total filtrado','R$ '+fmt(sum(items,r=>list[r.QINDEX].net)))+
          stat('Selecionados · '+marked.length,'R$ '+fmt(sum(marked,r=>list[r.QINDEX].net)));
      });
    };
    let cursor=0,visible=[];
    const chips=()=>{
      field.querySelector('.qtokens').innerHTML=(target==='all'?'':'<button type="button" data-clear-scope="true">'+esc(title)+' <b>×</b></button>')+
        [...selected].map(i=>'<button type="button" data-remove="'+i+'">'+esc(options[i][1])+' <b>×</b></button>').join('');
    };
    const suggest=()=>{
      visible=options.map((_,i)=>i).filter(i=>!selected.has(i)&&norm(options[i][1]).includes(norm(input.value)));
      menu.innerHTML=visible.map((i,j)=>'<button type="button" data-option="'+i+'" class="'+(j===cursor?'current':'')+'">'+esc(options[i][1])+'<small>'+options[i][0]+'</small></button>').join('')||'<small>Nenhum filtro disponível</small>';
      menu.hidden=false;
      menu.querySelector('.current')?.scrollIntoView({block:'nearest'});
    };
    const toggle=i=>{
      if(i===undefined)return;
      selected.has(i)?selected.delete(i):selected.add(i);
      input.value='';cursor=0;chips();filter();input.focus();suggest();
    };
    input.oninput=input.onfocus=()=>{cursor=0;suggest();};
    input.onkeydown=e=>{
      if(e.key==='Escape'&&!menu.hidden){e.stopPropagation();menu.hidden=true;return;}
      if(e.key==='Backspace'&&!input.value)return toggle([...selected].pop());
      if(!['Enter','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      if(menu.hidden)return suggest();
      if(e.key==='Enter')return toggle(visible[cursor]);
      cursor=Math.max(0,Math.min(visible.length-1,cursor+(e.key==='ArrowUp'?-1:1)));suggest();
    };
    field.onfocusout=e=>{if(!field.contains(e.relatedTarget))menu.hidden=true;};
    field.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault();};
    field.onclick=e=>{
      const button=e.target.closest('button');
      if(!button){input.focus();suggest();}
      else if(button.dataset.clearScope) audit('all',[...selected].map(i=>options[i])).catch(report);
      else if(!button.dataset.act)toggle(Number(button.dataset.option??button.dataset.remove));
    };
    chips();
    filter();
  }

  // Angular recebe somente o template estático. Os dados ficam no provedor da grade.
  function auditGridLayout(grid,name,state){
    const sizes=['10','25','50','75','100','200','500','1000','10000'];
    const pref='qook.fechamento.pageSize.'+name;
    let slot,scope,scroll,frame,disposed=false;
    function installPager(bar,g){
      if(!g?.sknFields||typeof g.ReloadPagination!=='function'||g.$$destroyed)return;
      if(scope&&!scope.$$destroyed)scope.$destroy();
      scope=g.$new();
      slot=document.createElement('div');
      slot.className='qfc-pages qook-linhas-por-pagina';
      slot.innerHTML='<com-combo-box skn-field="sknFields.CBXPageSize" skn-label-field="Linhas por página" skn-code-field="Size" skn-desc-field="Label" skn-data-provider="qfcPageOptions" skn-translate="false" skn-size="10"></com-combo-box>';
      bar.prepend(slot);
      scope.qfcPageOptions=sizes.map(Size=>({Size,Label:Number(Size).toLocaleString('pt-BR')}));
      const local=scope,element=slot;
      local.$evalAsync(()=>{
        if(disposed||local.$$destroyed||!element.isConnected)return;
        let size='50';
        try{const saved=localStorage.getItem(pref);if(sizes.includes(saved))size=saved;}catch{}
        g.sknFields.CBXPageSize=size;
        injector.get('$compile')(element)(local);
        local.$watch('sknFields.CBXPageSize',value=>{
          if(sizes.includes(String(value)))try{localStorage.setItem(pref,String(value));}catch{}
        });
      });
    }
    function fit(){
      frame=0;
      if(disposed||!grid.isConnected)return;
      const bar=grid.querySelector('.comToolBar');
      if(bar&&!slot?.isConnected){
        let g=state.Grid;
        for(let node=bar;node&&node!==grid;node=node.parentElement){
          const candidate=angular.element(node).isolateScope?.();
          if(candidate?.sknFields&&candidate.ReloadPagination){g=candidate;break;}
        }
        installPager(bar,g);
      }
      const row=grid.querySelector('[ng-model="sknFilterField.$"]')?.closest('.uk-grid');
      if(row&&grid.contains(row))row.classList.add('qfc-search');
      if(!scroll?.isConnected){
        const table=grid.querySelector('table:has(thead)')||grid.querySelector('table');
        for(let node=table?.parentElement;node&&node!==grid;node=node.parentElement){
          if(/auto|scroll/.test(getComputedStyle(node).overflowY)){
            scroll=node;scroll.classList.add('qfc-scroll');break;
          }
        }
      }
      if(scroll?.getClientRects().length){
        const top=scroll.getBoundingClientRect().top;
        const space=Math.max(220,Math.min(innerHeight-170,innerHeight-top-136));
        scroll.style.setProperty('--qfc-space',Math.round(space)+'px');
      }
    }
    function schedule(){if(!frame&&!disposed)frame=requestAnimationFrame(fit);}
    const observer=new MutationObserver(schedule);
    observer.observe(grid,{childList:true,subtree:true});
    const resize=new ResizeObserver(schedule);
    resize.observe(grid);
    const filters=grid.closest('#qtable')?.querySelector('.qfilters');
    if(filters)resize.observe(filters);
    window.addEventListener('resize',schedule);
    schedule();
    return ()=>{
      disposed=true;observer.disconnect();resize.disconnect();cancelAnimationFrame(frame);
      window.removeEventListener('resize',schedule);
      if(scope&&!scope.$$destroyed)scope.$destroy();
    };
  }
  function nativeGrid(host,name,rows,cols,open,totals){
    const child=s.$new(true),state=child.Qfc={Rows:rows.map(r=>({...r,sknCheckBoxActive:false})),Visible:{}};
    child.QfcScope=child;
    child.QfcLoad=()=>state.Rows;
    child.QfcOpen=open;
    const grid=document.createElement('div');
    grid.className='qfc-native';
    grid.innerHTML='<com-data-grid skn-id="Qfc.Grid" skn-data-provider="Qfc.Rows" skn-compiler-scope="QfcScope" skn-auto-inicialize="true" skn-on-before-search="QfcLoad()" skn-hide-title-pane="true" skn-hide-minimized-bar="true" skn-btn-check-box-hide="true" skn-check-box-header="'+!!open+'" skn-data-grid-name="QookFechamento'+name+'" skn-table-name="'+name+'">'+
      cols.map(([field,title,mask,hide])=>{
        state.Visible[field]=!hide;
        return '<com-column skn-field="'+field+'" skn-text="'+title+'" skn-sortable="true" skn-searchable="true" skn-visible="Qfc.Visible.'+field+'" '+(mask?'skn-mask="'+mask+'" skn-align="right"':'')+'></com-column>';
      }).join('')+(open?'<com-column skn-sortable="false" skn-align="center" skn-searchable="false" skn-btn-icon="&#xE8B6;" skn-btn-color="red" skn-btn-click="QfcOpen(Data)" skn-text=""></com-column>':'')+'</com-data-grid>';
    host.append(grid);
    let detach;
    function dispose(){
      detach?.();
      if(!child.$$destroyed)child.$destroy();
      angular.element(grid).remove();
    }
    try{
      injector.get('$compile')(grid)(child);
      detach=auditGridLayout(grid,name,state);
      if(totals){
        let run=0;
        const refresh=async()=>{
          const g=state.Grid,id=++run;
          if(!g?.GetDataReport)return;
          try{
            const current=await g.GetDataReport();
            if(id===run&&!child.$$destroyed&&Array.isArray(current))totals(current);
          }catch{if(!child.$$destroyed)totals(state.Rows);}
        };
        child.$watch(()=>state.Grid?.sknFilterField,refresh,true);
        child.$watchCollection(()=>state.Grid?.sknDataProviderFiltered,refresh);
        child.$watchCollection(()=>state.Rows.map(r=>!!r.sknCheckBoxActive),refresh);
      }
      child.$evalAsync();
    }catch(e){dispose();throw e;}
    return {state,dispose};
  }
  function report(e){if(valid())window.alert('Qook Financeiro · '+e.message);}
  function original(){
    auditJob=null;cleanup();
    pane.classList.remove('qfc-off');
    root.innerHTML='<div class="bar"><span class="grow">Cloudfy · revise os valores antes de conciliar.</span>'+btn('resume','Abrir Qook')+'</div>';
  }
  root.addEventListener('focusin',e=>{
    if(e.target.dataset.money)e.target.select();
  });
  root.addEventListener('focusout',e=>{
    const el=e.target;
    if(!el.dataset.money||!el.validity.valid)return;
    try{el.value=fmt(inputCents(el.value));}catch{el.setCustomValidity('Confira o valor.');}
  });
  function capture(){
    const clients=$('[data-breakdown="f50"] details');
    if(clients)expanded[clients.open?'add':'delete']('clients');
    for(const el of root.querySelectorAll('input[data-money]')){
      const k=el.dataset.money,p=k[0]==='p'?b.cards[+k.slice(1)]:b.find(+k.slice(1));
      if(el.value===fmt(Math.abs(p.value)))continue;
      let n;
      try{n=inputCents(el.value);}catch(e){el.focus();throw e;}
      if(n<0||n<(p.tef||0)){el.focus();throw Error('Confira o valor. Mínimo de R$ '+fmt(p.tef||0));}
      n=signedInput(p,n);
      if(n!==p.value){dirty=true;b.checked.delete(p.group||'cash');p.value=n;}
    }

    if($('textarea'))note=$('textarea').value;
  }
  root.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target.dataset.money){
      e.preventDefault();
      const inputs=[...root.querySelectorAll('[data-money]')].filter(n=>n.offsetWidth);
      if(!e.target.reportValidity())return;
      const next=inputs[inputs.indexOf(e.target)+(e.shiftKey?-1:1)];
      (next||(e.shiftKey?inputs[0]:$('textarea'))).focus();
    }
  });
  root.addEventListener('input',e=>{
    if(e.target.closest('.qfc-native'))return;
    if(e.target.dataset.money||e.target.tagName==='TEXTAREA')dirty=true;
    if(e.target.dataset.money){
      const id=e.target.closest('[data-group]')?.dataset.group||'cash';
      b.checked.delete(id);

      const k=e.target.dataset.money,p=k[0]==='p'?b.cards[+k.slice(1)]:b.find(+k.slice(1));
      try{
        const n=inputCents(e.target.value);
        if(n<(p.tef||0))throw Error();

        p.value=signedInput(p,n);
        refreshDifferences();
        const cell=e.target.closest('.payitem');
        if(cell){
          cell.querySelector('.difference').innerHTML=delta(diff(p));
          if(cell.dataset.origin){
            const summary=$('[data-summary="'+cell.dataset.origin+'"]');
            const parts=brandRows(groupRows(id)).find(list=>list.includes(p));
            summary.querySelector('.split span').textContent=fmt(sum(parts,x=>x.value));
            summary.querySelector('.difference').innerHTML=delta(sum(parts,diff));
          }
          const group=cell.closest('[data-group]').querySelector('.paygroup');
          const total=sum(groupRows(id),a=>a.value);
          group.querySelector('.amount').textContent=fmt(total);
          group.querySelector('.difference').innerHTML=delta(total-Number(group.dataset.calc));
          const link=group.querySelector('.auditlink');
          link.innerHTML=groupLabel(id)+pendingLabel(id);
          cell.closest('[data-group]').querySelector('.actions').innerHTML=confirm(id);
        }else{
          $('.ledger .actions').innerHTML=confirm('cash');
          $('.financial .cashbox').innerHTML=delta(cashDiff());
          if(cfg.keep)$('.operational .cashbox').innerHTML=delta(cashDiff()+fee());
        }
        e.target.setCustomValidity('');
        $('.foot .grow').innerHTML=footer();
        $('.edits').innerHTML=changes();
        $('textarea').placeholder=divergent()?'Justificativa obrigatória':'Observações';
      }catch{e.target.setCustomValidity('Confira o valor.');}
    }
  });
  root.addEventListener('click',async e=>{
    if(e.target.closest('.qfc-native'))return;
    const action=e.target.closest('button')?.dataset.act;
    if(!valid()||!action||['close-detail','nsu','pay-tab','item-tab'].includes(action))return;
    const [id,arg]=action.split('/');
    try{
      if(scheduling){
        if(id==='resume-save'&&restorePending&&window.confirm('A confirmação foi cancelada ou recusada pela Cloudfy? Volte à conferência apenas se não houver envio em andamento.')){
          unlock();
        }
        return;
      }
      if(id==='extract'){
        if(typeof s.exibirDetalhes!=='function')throw Error('Extrato nativo indisponível.');
        const model=b;
        s.$evalAsync(()=>{
          if(!valid()||model!==b)return;
          const previous=s.RS_MOVIMENTOS;
          try{
            if(previous?.length)s.RS_MOVIMENTOS=model.moves;
            s.exibirDetalhes({...model.moves[0],...model.find(+arg)?.src,CC077_IT_TPPAG:+arg});
          }catch(err){report(err);}
          finally{if(previous?.length)s.RS_MOVIMENTOS=previous;}
        });
        return;
      }
      if(id==='original'||id==='back'){
        if(dirty&&!window.confirm('Descartar alterações locais da conferência?'))return;
        if(id==='original')original();else s.$evalAsync(()=>s.onClickVoltar());
        return;
      }
      if(id==='resume'){
        expanded.clear();
        total=b=build(s,cfg);active=-1;drafts.clear();advances.clear();auditJob=null;loadExtract(b);note=head.CC077_VC_OBS||'';dirty=false;pane.classList.add('qfc-off');view='main';
      }else capture();

      if(id==='undo'){
        const p=arg[0]==='p'?b.cards[+arg.slice(1)]:b.find(+arg.slice(1));
        if(!p||p.added)return;
        const baseline=p.initial+(b===total?p.allocated||0:0);
        if(p.base!=null&&baseline<p.tef)throw Error('Confira os ajustes individuais antes de desfazer.');
        p.value=baseline;b.checked.delete(p.group||'cash');dirty=true;
      }
      if(['expand','collapse','exceptions'].includes(id)){
        expanded.clear();
        const ids=id==='expand'?groups():id==='exceptions'?pending():[];
        for(const g of ids)expanded.add(g);
        if(id==='expand')expanded.add('clients');
      }
      if(id==='next'){
        const queue=pending();
        if(!queue.length)return;
        const g=queue[(queue.indexOf(lastPending)+1)%queue.length];
        lastPending=g;expanded.add(g);draw();
        const section=$(g==='cash'?'.ledger':'[data-group="'+g+'"]');
        section?.scrollIntoView({block:'center'});
        section?.querySelector('[data-act="check/'+g+'"]')?.focus({preventScroll:true});
        return;
      }
      if(id==='addbrand')return await addBrand();
      if(id==='remove'){
        const p=b.cards[+arg];
        if(!p?.added)return;
        b.cards.splice(+arg,1);b.checked.delete(p.group);dirty=true;
      }
      if(id==='move')return await selectMovement(Number(arg));
      if(id==='investigate')return await openDifferences();
      if(id==='audit')return await audit(arg);
      if(id==='fiscal')return await showFiscal();
      if(id==='store'){
        if(dirty&&!window.confirm('Reiniciar a conferência com os novos parâmetros?'))return;
        const next={keep:$('#keep').checked,cheque:$('#cheque').checked};
        for(const k of ['from','to','duration']){
          const input=$('#'+k);
          if(!input.reportValidity())return;
          next[k]=input.value;
        }
        for(const k of ['online','manual','pix'])next[k]=$('#'+k).value;
        localStorage.setItem(key,JSON.stringify(next));cfg=next;total=b=build(s,cfg);active=-1;drafts.clear();advances.clear();auditJob=null;loadExtract(b);dirty=false;view='main';
      }
      if(id==='main'||id==='prefs')view=id;
      if(id==='toggle')expanded[expanded.has(arg)?'delete':'add'](arg);
      if(id==='check'){
        b.checked.add(arg);
        if(b===total)for(const d of drafts.values())d.checked.add(arg);
      }
      if(id==='save'){
        if(active!==-1||b!==total)return;
        if(b.moves.some(m=>String(m.CC077_NR_FILIAL)!==filial||String(m.CC077_DT_MOVTO)!==day))throw Error('Confira as filiais e datas na tela original.');
        if(pending().length)throw Error('Confirme '+pending().map(g=>names[g]).join(', '));
        if(divergent()&&!note.trim())throw Error('Justifique a diferença total acima de R$ 5,00.');
        if(typeof s.onClickSalvar!=='function')throw Error('Salvamento nativo indisponível.');
        if(String(injector.get('FacAppParameter').getUser().CompanyBranch.BranchNumber)!==filial)
          throw Error('Ative a filial deste fechamento antes de conciliar.');
        scheduling=true;
        const status=document.createElement('div');
        status.className='bar box save-status';
        status.innerHTML='<span role="status" class="grow">Aguardando a confirmação ou o retorno da Cloudfy…</span>'+btn('resume-save','Cancelei ou houve falha');
        root.append(status);$('#qfc-body').inert=true;$('.top').inert=true;
        try{
          s.$evalAsync(()=>{
            if(!valid())return;
            try{
              restorePending=transfer(s,b,note);
              s.onClickSalvar();
            }catch(err){unlock();report(err);}
          });
        }catch(err){unlock();throw err;}
        return;
      }
      draw();
    }catch(err){report(err);}
  });
  const resetWidth=widenDialog(pane.closest?.('.uk-modal-dialog'),window);
  draw();pane.before(root);pane.classList.add('qfc-off');
  loadExtract(b);
  const fiscalRequest=fiscalCalendarRequest;
  fiscalCalendarRequest=null;
  if(fiscalRequest?.day===day&&fiscalRequest.filial===filial)showFiscal();
  return {valid,stop(){auditJob=null;resetWidth();cleanup();root.remove();pane.classList.remove('qfc-off');}};
}
Qook.screen(route=>route==='H02SF0108B',({every,onExit,css})=>{
  css(style+calendarStyle);
  const calendars=new Map();
  const live=new Map(),failed=new WeakSet();
  function scan(){
    for(const [pane,item] of live)if(!item.valid()){item.stop();live.delete(pane);}
    if(!window.angular)return;
    for(const [pane,item] of calendars){
      if(item.valid())item.tick();else{item.stop();calendars.delete(pane);}
    }
    for(const pane of document.querySelectorAll('[ng-show="VARS.MODO_TELA == 1"]')){
      if(calendars.has(pane))continue;
      const el=angular.element(pane);
      let controller=el.scope?.();
      while(controller&&!Object.hasOwn(controller,'CheckBoxOnClickMovimentos'))controller=controller.$parent;
      if(controller?.onConsultaFechamento&&controller?.onAtualizaDataGrid)
        calendars.set(pane,mountCalendar(pane,controller,el.injector()));
    }
    for(const pane of document.querySelectorAll('[ng-show="VARS.MODO_TELA == 2"]')){
      if(live.has(pane)||!pane.getClientRects().length)continue;
      const el=angular.element(pane.querySelector('[ng-repeat*="RS_FORMASPAGTO"]')||pane);
      let s=el.isolateScope?.()||el.scope?.();
      while(s&&!Object.hasOwn(s,'onClickSalvar'))s=s.$parent;
      if(!s?.ConfirmarPagamentosRedes||+s.VARS?.MODO_TELA!==2||!s.RS_FECHAMENTO?.CC077_NR_FILIAL||
        +s.RS_FECHAMENTO.CC077_IT_SITUAC===1||!s.RS_FORMASPAGTO?.length||!Array.isArray(s.RS_PAGAMENTOS)||
        !Array.isArray(s.RS_GUID)||(!s.RS_PAGAMENTOS.length&&s.RS_FORMASPAGTO.some(f=>[20,21,40].includes(+f.CC077_IT_TPPAG)&&Number(s.ParseValor(f.CC077_VL_CALC))))||s.RS_GUID.length!==s.RS_PAGAMENTOS.length||failed.has(s.RS_FORMASPAGTO))continue;
      try{
        const head=s.RS_FECHAMENTO;
        const rows=[...calendars.values()].map(c=>c.rowsFor(String(head.CC077_DT_MOVTO),String(head.CC077_NR_FILIAL))).find(r=>r.length);
        live.set(pane,start(pane,s,el.injector(),rows));
      }
      catch(e){failed.add(s.RS_FORMASPAGTO);console.warn('[Qook Financeiro] Tela original mantida',e.message);}
    }
  }
  scan();
  every(scan,200);
  onExit(()=>{for(const item of calendars.values())item.stop();calendars.clear();for(const item of live.values())item.stop();live.clear();});
});


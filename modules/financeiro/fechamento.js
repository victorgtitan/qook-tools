// Conciliador de fechamento 0.1.0. Somente o controlador nativo efetiva.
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
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const clock=v=>String(v).padStart(6,'0').replace(/^(\d\d)(\d\d)(\d\d)$/,'$1:$2:$3');
const date=v=>String(v).replace(/^(\d{4})(\d\d)(\d\d)$/,'$3/$2/$1');
function inShift(m,c){
  if(String(m.CC077_NR_CAIXA)!==String(c.CC072_NR_CAIXA)||String(m.CC077_DT_MOVTO)!==String(c.CC072_DT_MOVTO))return false;
  const end=String(m.CC077_DT_FECHAM).match(/^(\d\d\/\d\d)(?:\/\d{4})?\s+(\d\d:\d\d)/);
  const hh=clock(c.CC072_IT_HRFECHM).slice(0,5),start=m.CC077_DT_ABERT;
  if(!end||!/^\d\d:\d\d$/.test(start)||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hh))return false;
  return end[1]===date(m.CC077_DT_MOVTO).slice(0,5)?hh>=start&&hh<=end[2]:hh>=start||hh<=end[2];
}
function decompose(c,parts){
  const total=cents(c.CC072_VL_TOTAL);
  if(!parts.length||parts.some(p=>!p.CC074_NR_PAGTO)||new Set(parts.map(p=>String(p.CC074_NR_PAGTO))).size!==parts.length)throw Error('Pagamentos incompletos');
  const cash=parts.filter(p=>norm(p.CC074_VC_FPAGAME)==='DINHEIRO');
  const change=sum(parts,p=>cents(p.CC074_VL_PAGAME))-total;
  if(change<0||change>0&&(cash.length!==1||change>cents(cash[0].CC074_VL_PAGAME)))throw Error('Conferir composição');
  return parts.map(p=>{
    const paid=cents(p.CC074_VL_PAGAME),back=p===cash[0]?change:0;
    return {form:p.CC074_VC_FPAGAME,brand:p.CC074_VC_PRDCAR,network:p.CC074_VC_ADQUI,paid,back,net:paid-back};
  });
}
const names={cash:'Dinheiro',credit:'Crédito',debit:'Débito',voucher:'Voucher',pix:'PIX',online:'Pagamentos online',other:'Outros',term:'Vendas a prazo'};
const defaults={keep:false,cheque:true,online:'IFOOD,99 FOOD,99FOOD,BRENDI,GOOMER',pix:'PIX ADQUIRENTE',manual:'MANUAL,TRANSAÇÃO EXTERNA'};
const matches=(text,terms)=>terms.split(',').map(norm).some(t=>t&&norm(text).includes(t));
function category(p,cfg){
  const t=+p.CC078_IT_TPPAG,b=p.CC063_VC_PRDCAR;
  if(t===20&&matches(b,cfg.pix))return 'pix';
  if(t===21&&(matches(b,cfg.online)||/PGTO ONLINE|PAGAMENTO ONLINE/.test(norm(p.CC004_VC_FPAGAME))))return 'online';
  return ({20:'debit',21:'credit',40:/VOUCHER/.test(norm(p.CC004_VC_FPAGAME))?'voucher':'other'})[t];
}
function workbook(data){

    const utf = new TextEncoder();
    const xml = v => String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const ns = 'http://schemas.openxmlformats.org/';
    const sheet = ns+'spreadsheetml/2006/main';
    const rel = ns+'officeDocument/2006/relationships';
    const link = (kind,target) => `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${kind}" Target="${target}"/></Relationships>`;
    const widths=data[0].map(()=>21);
    const lines=data.map((row,i)=>'<row r="'+(i+1)+'">'+row.map(v=>typeof v==='number'?'<c><v>'+v+'</v></c>':'<c t="inlineStr"><is><t>'+xml(v??'')+'</t></is></c>').join('')+'</row>');
    const files = {
      '[Content_Types].xml': `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
      '_rels/.rels': link('officeDocument','xl/workbook.xml'),
      'xl/workbook.xml': `<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="Auditoria" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': link('worksheet','worksheets/sheet1.xml'),
      'xl/worksheets/sheet1.xml': `<worksheet xmlns="${sheet}"><sheetPr><outlinePr summaryBelow="0"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18" outlineLevelRow="1"/><cols>${widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')}</cols><sheetData>${lines.join('')}</sheetData></worksheet>`
    };
    // ZIP sem compressão. As referências ficam como texto, inclusive zeros à esquerda.
    const short = n => [n&255,n>>>8&255], long = n => [...short(n),...short(n>>>16)];
    const bytes = (...items) => Uint8Array.from(items.flat());
    const local = [], central = [];
    let offset = 0, size = 0;
    for (const [path,content] of Object.entries(files)) {
      const name = [...utf.encode(path)], data = utf.encode(content);
      let crc = -1;
      for (const b of data) {
        crc ^= b;
        for (let i=0;i<8;i++) crc = (crc>>>1) ^ ((crc&1) ? 0xedb88320 : 0);
      }
      const fields = [short(20),short(0),short(0),short(0),short(33),long(~crc),long(data.length),long(data.length),short(name.length),short(0)];
      const head = bytes(long(0x04034b50),fields.flat(),name);
      const entry = bytes(long(0x02014b50),short(20),fields.flat(),short(0),short(0),short(0),long(0),long(offset),name);
      local.push(head,data); central.push(entry);
      offset += head.length+data.length; size += entry.length;
    }
    return new Blob([...local,...central,bytes(long(0x06054b50),long(0),short(central.length),short(central.length),long(size),long(offset),short(0))],
      {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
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
function build(s,cfg){
  const moves=s.RS_MOVIMENTOS?.length?s.RS_MOVIMENTOS:[s.RS_FECHAMENTO];
  const again=+s.RS_FECHAMENTO.CC077_IT_SITUAC===3;
  const forms=s.RS_FORMASPAGTO.map(src=>{
    const id=+src.CC077_IT_TPPAG,calc=cents(src.CC077_VL_CALC),info=cents(src.CC077_VL_INF);
    const prev=src.CC077_VL_CONCI==null?null:cents(src.CC077_VL_CONCI);
    const value=again&&prev!=null?prev:([10,30].includes(id)?info:prev??calc);
    return {id,src,calc,info,prev,value,group:({10:'cash',30:cfg.cheque?'pix':'other',50:'term',69:'pix'})[id]};
  });
  const cards=s.RS_PAGAMENTOS.map(src=>{
    const id=+src.CC078_IT_TPPAG,tef=cents(src.CC078_VL_VNDTEF),pos=cents(src.CC078_VL_VNDPOS);
    const group=category(src,cfg);
    if(!group||!forms.some(f=>f.id===id))throw Error('Modalidade desconhecida');
    return {src,id,group,tef,pos,base:tef+pos,value:tef+pos,manual:group==='pix'||matches(src.CC004_VC_FPAGAME,cfg.manual)};
  });
  const find=id=>forms.find(f=>f.id===id);
  if(!cards.length&&forms.some(f=>[20,21,40].includes(f.id)&&f.calc))throw Error('Aguardando cartões');
  if(!find(10)||!find(0)||new Set(forms.map(f=>f.id)).size!==forms.length)throw Error('Composição especial');
  const gaps=forms.filter(f=>[20,21,40].includes(f.id)).map(f=>({...f,gap:f.calc-sum(cards.filter(p=>p.id===f.id),p=>p.base)})).filter(f=>f.gap);
  return {cards,forms,moves,again,find,gaps};
}
// Transfere apenas para a revisão nativa. TEF e identificadores ficam intactos.
function transfer(s,b,note){
  const {cards,forms}=b;
  if(cards.some(p=>p.value<p.tef))throw Error('O total não pode ser inferior ao TEF registrado.');
  const snapshot=[s.RS_GUID,s.TotalDebito,s.TotalCredito,s.TotalOutros,s.RS_FECHAMENTO.CC077_VC_OBS];
  const old=cards.map(p=>p.src.CC078_VL_VNDPOS),prior=forms.map(f=>f.src.CC077_VL_CONCI);
  try{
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
      }else if([10,30].includes(f.id)){
        f.src.CC077_VL_CONCI=fmt(f.value);
        if(cents(s.ParseValor(f.src.CC077_VL_CONCI))!==f.value)throw Error('Formato monetário incompatível.');
      }else f.src.CC077_VL_CONCI=prior[forms.indexOf(f)];
    }
    s.RS_FECHAMENTO.CC077_VC_OBS=note;
  }catch(e){
    cards.forEach((p,i)=>p.src.CC078_VL_VNDPOS=old[i]);
    forms.forEach((f,i)=>f.src.CC077_VL_CONCI=prior[i]);
    [s.RS_GUID,s.TotalDebito,s.TotalCredito,s.TotalOutros,s.RS_FECHAMENTO.CC077_VC_OBS]=snapshot;
    throw e;
  }
}
const style=String.raw`
.qfc-off{display:none!important}.qfc{--a:var(--qook-accent,#195b8b);--line:var(--qook-edge,#dde4e8);background:var(--qook-canvas,#f4f6f8);padding:12px;color:#233744;font:14px/1.45 Roboto,Arial,sans-serif;font-variant-numeric:tabular-nums;text-align:left}
.qfc *{box-sizing:border-box}.qfc .bar,.qfc .row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.qfc .row{justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line)}
.qfc .box{background:white;border:1px solid var(--line);border-radius:7px;padding:12px 16px;margin-top:10px;min-width:0;box-shadow:0 2px 5px #172b4010}
.qfc .columns{display:grid;grid-template-columns:minmax(290px,1fr) minmax(0,2fr);gap:12px;align-items:start}
@media(max-width:1100px){.qfc .columns{grid-template-columns:100%}}
.qfc .grow{flex:1}.qfc h3,.qfc summary{font-size:17px;font-weight:500;color:var(--a);margin:0 0 6px}
.qfc button,.qfc input,.qfc select,.qfc textarea{font:inherit;background:white;border:1px solid #c9d4db;color:#233744;border-radius:5px;padding:6px 9px;max-width:100%}
.qfc button{cursor:pointer;color:var(--a);font-weight:500}.qfc button:hover,.qfc button.active,.qfc .tint{background:var(--qook-tint,#edf4fb)}
.qfc button.main{background:var(--qook-theme);color:var(--qook-contrast);border-color:transparent}
.qfc button:disabled{opacity:.55;cursor:default}.qfc .bad{color:#b32d27}.qfc .ok{color:#11734d}.qfc small{font-size:12px;color:#586c79}.qfc .warn{color:#904800;background:#fff5db;padding:3px 6px;border-radius:4px}
.qfc input[data-money]{width:116px;text-align:right}.qfc input:invalid{border-color:#b32d27}.qfc .scroll{overflow:auto;max-height:55vh}
.qfc table{width:100%;font:inherit;border-collapse:collapse}.qfc td,.qfc th{padding:7px;text-align:right;white-space:nowrap;border-bottom:1px solid var(--line)}
.qfc th{position:sticky;top:0;background:var(--qook-soft,#eef4fa);font-weight:500;z-index:1}.qfc td:first-child,.qfc th:first-child{text-align:left}
.qfc summary{cursor:pointer;padding:7px 0}.qfc summary span{float:right;font-size:14px}.qfc textarea{width:100%;margin:6px 0}.qfc .metric{flex:1;min-width:145px;border-left:3px solid var(--qook-theme);padding-left:12px}.qfc .metric strong{display:block;font-weight:500;font-size:19px}
.qfc [hidden]{display:none!important}.qfc .foot{position:sticky;bottom:0;z-index:2}
`;

function start(pane,s,injector){
  const head=s.RS_FECHAMENTO,forms=s.RS_FORMASPAGTO,cards=s.RS_PAGAMENTOS;
  const identity=Qook.identity(),branch=injector.get('FacAppParameter').getUser().CompanyBranch;
  const filial=String(head.CC077_NR_FILIAL),day=String(head.CC077_DT_MOVTO);
  if(branch.CompanyNumber==null||!filial||!/^\d{8}$/.test(day))throw Error('Filial indisponível');
  const key='qook.fechamento.1/'+branch.CompanyNumber+'/'+filial;
  let cfg={...defaults};
  try{Object.assign(cfg,JSON.parse(localStorage.getItem(key)));}catch{}
  let b=build(s,cfg);
  const root=document.createElement('div');
  root.className='qfc';
  const valid=()=>!s.$$destroyed&&s.RS_FECHAMENTO===head&&s.RS_FORMASPAGTO===forms&&s.RS_PAGAMENTOS===cards&&Qook.identity()===identity&&pane.isConnected&&+s.VARS.MODO_TELA===2;
  const $=q=>root.querySelector(q);
  const confirmed=new Set(),expanded=new Set(['credit','pix']),cache=new Map();
  let note=head.CC077_VC_OBS||'',view='main',generation=0,detail,dirty=false;
  const fee=()=>cfg.keep?Math.abs(b.find(0).calc):0;
  const btn=(id,label,cls='')=>'<button type="button" data-act="'+id+'" class="'+cls+'">'+label+'</button>';
  const lens=id=>btn('audit/'+id,'<span aria-label="Auditar" class="material-icons" style="font-size:16px;vertical-align:middle">search</span>');
  const delta=n=>'<span class="'+(n<0?'bad':n?'ok':'')+'">'+(n>0?'+':'')+fmt(n)+'</span>';
  const row=(k,v)=>'<div class="row"><span>'+k+'</span><span>'+v+'</span></div>';
  const metric=(k,v)=>'<div class="metric">'+k+'<strong>'+v+'</strong></div>';
  const field=(k,n)=>'<input data-money="'+k+'" aria-label="Valor conferido" inputmode="decimal" value="'+fmt(n)+'">';
  const groupRows=g=>[...b.forms.filter(f=>f.group===g&&(f.calc||f.info||f.value||g==='cash'||f.id===30)),...b.cards.filter(p=>p.group===g)];
  const groups=()=>Object.keys(names).filter(g=>groupRows(g).length);
  const required=g=>g!=='online'&&g!=='term'&&groupRows(g).some(p=>p.id!==69&&(p.value||p.calc||p.info||p.base));
  const pending=()=>groups().filter(g=>required(g)&&!confirmed.has(g));
  const diff=p=>p.value-(p.base??p.calc);
  const divergent=()=>diff(b.find(10))+fee()!==0||b.gaps.length||b.moves.some(m=>cents(m.CC077_VL_DIF||0))||b.forms.some(f=>f.calc!==f.info||(f.group&&diff(f)))||b.cards.some(diff);
  function confirm(g){
    return required(g)?btn('check/'+g,confirmed.has(g)?'✓ Conferido':'Confirmar '+names[g].toLowerCase(),confirmed.has(g)?'active':''):'';
  }
  function panel(g){
    const rows=groupRows(g);
    const total=sum(rows,p=>p.value),change=sum(rows,diff);
    let html='<details data-group="'+g+'" '+(expanded.has(g)?'open':'')+'><summary><span>'+ (required(g)?(confirmed.has(g)?'✓ ':'<small class="warn">Pendente</small> '):'')+'R$ '+fmt(total)+'</span>'+names[g]+'</summary>';
    html+='<div class="scroll"><table><thead><tr><th>Origem / bandeira</th><th>Sistema</th><th>Informado¹</th><th>Conferido</th><th>Diferença</th><th></th></tr></thead><tbody>';
    for(const p of rows){
      const card=p.base!=null,i=b.cards.indexOf(p),src=p.src;
      const label=card?esc(src.CC063_VC_PRDCAR)+'<br><small>'+esc(src.CC062_VC_ADQUI)+' · '+esc(src.CC004_VC_FPAGAME)+'</small>':p.id===69?'Integrado':p.id===30&&cfg.cheque?'Manual · Cheque':esc(src.CC077_VC_TPPAG);
      html+='<tr><td>'+label+(p.manual?' <small class="warn">Manual</small>':'')+'</td><td>'+fmt(p.base??p.calc)+'</td><td>'+(card?'—':fmt(p.info))+'</td><td>'+([50,69].includes(p.id)?fmt(p.value):field(card?'p'+i:'f'+p.id,p.value))+'</td><td>'+delta(diff(p))+'</td><td>'+lens(card?'p'+i:'f'+p.id)+'</td></tr>';
    }
    return html+'</tbody></table></div><div class="row">'+lens(g)+'<span class="grow">Variação '+delta(change)+'</span>'+confirm(g)+'</div></details>';
  }
  function draw(){
    generation++;
    root.innerHTML='<div class="bar"><h3 class="grow">'+(b.again?'Reconciliação':'Conferência de caixa')+' · '+date(day)+' · '+b.moves.length+' mov.</h3>'+btn('main','Conciliação',view==='main'?'active':'')+btn('audit/all','Auditoria',view==='audit'?'active':'')+btn('prefs','Parâmetros')+btn('original','Tela original')+'</div><div id="qfc-body"></div>';
    const body=$('#qfc-body');
    if(view==='prefs'){
      body.innerHTML='<div class="box"><h3>Parâmetros da filial '+esc(filial)+'</h3>'+
        row('Descontar a abertura da entrega esperada e informada (apenas exibição)','<input type="checkbox" id="keep" '+(cfg.keep?'checked':'')+'>')+
        row('Tratar cheque como PIX manual','<input type="checkbox" id="cheque" '+(cfg.cheque?'checked':'')+'>')+
        [['online','Bandeiras online no crédito'],['pix','Bandeiras PIX manual no débito'],['manual','Identificar formas manuais']].map(([k,t])=>row(t,'<input style="width:340px" id="'+k+'" value="'+esc(cfg[k])+'">')).join('')+
        '<p>Separe termos por vírgulas. Salvar reinicia a conferência. Preferências locais por empresa e filial.</p>'+btn('store','Salvar parâmetros','main')+'</div>';
      return;
    }
    if(view==='audit')return;
    const cash=b.find(10),open=Math.abs(b.find(0).calc);
    const line=(id,label)=>b.find(id)?row(label,fmt(Math.abs(b.find(id).calc))):'';
    const sale=sum(b.moves,m=>cents(m.CC077_VL_VENDAS)),term=b.find(50)?.calc||0;
    body.innerHTML='<div class="box bar">'+metric('Vendas à vista',fmt(sale-term))+metric('A prazo',fmt(term))+metric('Total de vendas',fmt(sale))+metric('Composição financeira',fmt(sum(b.forms,f=>f.calc)))+metric('Dif. do operador',delta(sum(b.forms,f=>f.info-f.calc)))+'</div>'+
      '<div class="columns"><div><div class="box"><div class="row"><h3>Dinheiro</h3>'+lens('cash')+'</div>'+row('Abertura',fmt(open))+
      (detail?row('Vendas em dinheiro',fmt(cents(detail.CC078_VL_VENDAS)))+row('Recebimentos a prazo',fmt(cents(detail.CC078_VL_PAGAME)))+row('Pagamentos',fmt(cents(detail.VALUE_VL_FRNC))):btn('extract','Ver composição do dinheiro'))+
      line(73,'Suprimentos')+line(70,'Retiradas')+row('Saldo calculado',fmt(cash.calc))+
      (cfg.keep?row('Fundo mantido por movimento',fmt(fee()))+row('Entrega esperada',fmt(cash.calc-fee())):'')+
      row('Informado pelo operador',fmt(cash.info))+(b.again?row('Conciliação anterior',fmt(cash.prev)):'')+
      row('Conferido · valor Cloudfy',field('f10',cash.value))+row('Diferença financeira',delta(diff(cash)))+
      (cfg.keep?row('Diferença operacional',delta(diff(cash)+fee())):'')+'<div class="row">'+confirm('cash')+'</div></div>'+
      '<div class="box"><h3>Movimentos · diferença original</h3>'+b.moves.map(m=>row(esc(m.CC003_VC_CAIXA)+' · '+esc(m.CC077_NR_MOVTO)+'<br><small>'+esc(m.CC077_VC_OPFECH)+' · '+esc(m.CC077_DT_ABERT)+' – '+esc(m.CC077_DT_FECHAM)+'</small>',delta(cents(m.CC077_VL_DIF||0)))).join('')+'</div></div>'+
      '<div><div class="box"><h3>Cartões e PIX</h3>'+groups().filter(g=>!['cash','online','term'].includes(g)).map(panel).join('')+'<small>¹ A Cloudfy informa o fechamento por modalidade. A edição por bandeira preserva o TEF e ajusta o POS.</small></div>'+
      ['online','term'].filter(g=>groups().includes(g)).map(g=>'<div class="box">'+panel(g)+'</div>').join('')+'</div></div>'+
      '<details class="box"><summary>Composição original por modalidade</summary>'+b.forms.map(f=>row(esc(f.src.CC077_VC_TPPAG),'Calculado '+fmt(f.calc)+' · Informado '+fmt(f.info)+(b.again&&f.prev!=null?' · Anterior '+fmt(f.prev):''))).join('')+'</details>'+
      '<div class="box foot">'+b.gaps.map(f=>'<div class="warn">Sem identificação · '+esc(f.src.CC077_VC_TPPAG)+' '+fmt(f.gap)+' · revise na tela original.</div>').join('')+
      '<textarea rows="1" placeholder="'+(divergent()?'Justificativa obrigatória':'Observações')+'">'+esc(note)+'</textarea><div class="bar">'+btn('back','Voltar')+'<span class="grow">'+(pending().length?'Confirmar '+pending().map(g=>names[g]).join(', '):'Conferência concluída')+'</span>'+btn('review','Revisar na Cloudfy','main')+'</div></div>';
  }


  async function get(q,p){
    if(!valid())throw Error('Fechamento alterado.');
    const k=q+JSON.stringify(p);
    if(!cache.has(k))cache.set(k,query(injector.get('FacQuery'),q,p).catch(e=>{cache.delete(k);throw e;}));
    return cache.get(k);
  }
  async function extract(){
    const rows=b.moves.map(m=>({IT_INT01:m.CC077_NR_FILIAL,IT_INT02:m.CC077_NR_CAIXA,IT_INT03:m.CC077_NR_MOVTO,DT_DATA01:m.CC077_DT_MOVTO}));
    const id=await new Promise((ok,fail)=>injector.get('FacMultiParam').Insert(rows,ok,undefined,100,'CC'));
    const [d]=await get('H02SF0108B/PCC0108022_EXEC',{ENT_VC_CHAVE:id});
    if(!d||cents(d.VALUE_VL_TOTAL)!==b.find(10).calc)throw Error('Extrato incompatível com o saldo.');
    for(const k of ['CC078_VL_VENDAS','CC078_VL_PAGAME','VALUE_VL_FRNC'])cents(d[k]);
    detail=d;
    if(valid()&&view==='main')draw();
  }
  const params=c=>({ENT_NR_CAIXA:c.CC072_NR_CAIXA,ENT_NR_CUPOM:c.CC072_NR_CUPOM});
  async function cardData(token,only){
    const base={ENT_NR_FILIAL:filial,ENT_DT_INI:+day,ENT_DT_FIM:+day,ENT_IT_TPDATA:'1',ENT_IT_CONC:'9',ENT_IT_TPCONS:'1'};
    const data=await get('H02SF0111A/PCC0111001_EXEC',base),result=[];
    for(const a of data){
      if(generation!==token)return [];
      if(+a.IT_TPREG!==1||String(a.CC078_DT_MOVTO)!==day||String(a.CC078_NR_FILIAL)!==filial)continue;
      if(only&&!sameBrand(a,only))continue;
      const list=await get('H02SF0111A/PCC0111003_EXEC',{...base,ENT_DT_MOVTO:day,ENT_DT_VENC:a.CC078_DT_VENC,ENT_NR_ADQUI:a.CC078_NR_ADQUI,ENT_NR_PRDCAR:a.CC078_NR_PRDCAR,ENT_IT_TPPRD:a.CC078_IT_TPPRD,ENT_NR_CAIXA:null,ENT_NR_MOVTO:null,ENT_NR_OPABER:null});
      result.push(...list);
    }
    return result;
  }
  function sameBrand(a,p){
    return String(a.CC078_NR_ADQUI)===String(p.CC078_NR_ADQUI)&&String(a.CC078_NR_PRDCAR)===String(p.CC078_NR_PRDCAR);
  }
  async function audit(target,withNSU=false){
    view='audit';draw();
    const token=generation,body=$('#qfc-body');
    const chosen=/^p\d+$/.test(target)?b.cards[+target.slice(1)]:null;
    const g=chosen?.group||({f30:cfg.cheque?'pix':'other',f69:'pix',f50:'term'})[target]||target;
    body.innerHTML='<div class="box"><h3>'+esc(chosen?.src.CC063_VC_PRDCAR||names[g]||'Todos os pagamentos')+' · Auditoria</h3><div id="qstatus">Consultando cupons…</div><div id="qtable"></div></div>';
    if(String(branch.BranchNumber)!==filial)throw Error('Ative a filial do fechamento antes de consultar os cupons.');
    const coupons=await get('H02SF0108C/QueryGetCupons',{ENT_DT_INI:day,ENT_DT_FIM:day,ENT_IT_TIPO:'0',ENT_IT_TPCUP:'3'});
    const list=[],seen=new Set();
    let ambiguous=0,failures=0,done=0;
    if(token!==generation||!valid())return;
    const eligible=coupons.filter(c=>b.moves.some(m=>String(m.CC077_NR_CAIXA)===String(c.CC072_NR_CAIXA)));
    let transactions=[],missingNSU=false;
    if(withNSU||chosen){
      try{transactions=await cardData(token,chosen?.src);}
      catch{missingNSU=true;}
    }
    for(const c of eligible){
      if(token!==generation||!valid())return;
      const shift=b.moves.filter(m=>inShift(m,c)),k=JSON.stringify(params(c));
      if(shift.length!==1||seen.has(k)||+c.CC072_IT_SITUAC!==9){ambiguous++;continue;}
      seen.add(k);
      const form=c.CC074_VC_FPAGAME||'',mixed=form.includes(','),total=cents(c.CC072_VL_TOTAL);
      const links=transactions.filter(a=>String(a.CC074_NR_CUPOM)===String(c.CC072_NR_CUPOM)&&norm(a.CC074_VC_CAIXA)===norm(c.CC003_VC_CAIXA)&&String(a.CC074_DT_MOVTO)===day);
      let parts=[{form,net:total,paid:null,back:null}];
      if(mixed||/DINHEIRO/.test(norm(form))||chosen&&!links.length&&(/ONLINE/.test(norm(form))||matches(form,cfg.manual))){
        $('#qstatus').textContent='Detalhando pagamentos · '+(++done);
        try{parts=decompose(c,await get('H02SF0108C/QueryGetPagamentos',params(c)));}
        catch{failures++;continue;}
      }
      for(const p of parts){
        const hits=links.filter(a=>cents(a.CC074_VL_PAGAME)===p.net&&(!p.brand||norm(a.CC074_VC_PRDCARI)===norm(p.brand)));
        const link=hits.length===1&&parts.filter(x=>x.net===p.net&&x.brand===p.brand).length===1?hits[0]:null;
        const f=norm(p.form),brand=p.brand||link?.CC074_VC_PRDCARI||'';
        const cat=f==='DINHEIRO'?'cash':/PRAZO/.test(f)?'term':/PIX/.test(f)||cfg.cheque&&/CHEQUE/.test(f)||matches(brand,cfg.pix)?'pix':/ONLINE/.test(f)||matches(brand,cfg.online)?'online':/VOUCHER/.test(f)?'voucher':/DEBITO/.test(f)?'debit':/CREDITO/.test(f)?'credit':'other';
        if(chosen){
          const matched=link&&String(link.CC074_NR_PRDCAR)===String(chosen.src.CC078_NR_PRDCAR)&&String(link.CC074_NR_ADQUI)===String(chosen.src.CC078_NR_ADQUI);
          const fallback=!link&&p.brand&&norm(p.brand)===norm(chosen.src.CC063_VC_PRDCAR)&&cat===g&&new Set(b.cards.filter(a=>a.group===g&&norm(a.src.CC063_VC_PRDCAR)===norm(p.brand)).map(a=>a.src.CC078_NR_ADQUI)).size===1;
          if(!matched&&!fallback)continue;
        }else if(g!=='all'&&cat!==g)continue;
        if(target==='f30'&&!/CHEQUE/.test(f)||target==='f69'&&!/PIX/.test(f))continue;
        list.push({c,mixed,manual:matches(f,cfg.manual)||/CHEQUE/.test(f)&&cfg.cheque,net:p.net,
          values:[clock(c.CC072_IT_HRFECHM),c.CC003_VC_CAIXA,shift[0].CC077_NR_MOVTO,c.CC072_NR_CUPOM,c.AD010_VC_USR,p.form,brand,link?.CC074_VC_NSU||'',total/100,p.paid==null?'':p.paid/100,p.back==null?'':p.back/100,p.net/100,c.AD020_VC_PESSOA,c.CC072_NR_COMANDA,c.CC072_NR_PEDID]});
      }
    }
    if(token!==generation||!valid())return;
    const headers=['Hora','Caixa','Mov.','Cupom','Operador','Forma','Bandeira','NSU','Venda','Recebido','Troco','Pagamento','Cliente','Comanda','Pedido'];
    if(chosen&&sum(list,r=>r.net)!==sum(b.cards.filter(a=>sameBrand(a.src,chosen.src)),a=>a.base)){
      $('#qstatus').textContent+=' Atenção, a soma difere da bandeira. Confira a cobertura da consulta.';
      $('#qstatus').className='warn';
    }
    const selected=new Set();
    let shown=[],sort=0,dir=1;
    $('#qstatus').textContent=(missingNSU?'NSU indisponível. ':'')+'Vínculo estimado pelo horário • '+ambiguous+' fora do intervalo, duplicados ou ambíguos • '+failures+' composições indisponíveis.'+(chosen?' Recorte por adquirente e bandeira.':'')+' Valores vazios não foram confirmados.';
    $('#qtable').innerHTML='<div class="row"><input class="grow" placeholder="Cupom, operador, NSU ou valor"><select><option>Todos</option><option>Manuais</option><option>Mistos</option><option>Com NSU</option><option>Sem NSU disponível</option></select>'+btn('nsu','Consultar NSU')+btn('excel','XLSX')+'</div><div id="qsum"></div><div class="scroll"><table><thead><tr><th></th>'+headers.map((h,i)=>'<th><button type="button" data-sort="'+i+'">'+h+'</button></th>').join('')+'</tr></thead><tbody></tbody></table></div><div id="qdetail"></div>';
    function totals(){
      const picked=shown.filter(x=>selected.has(x));
      $('#qsum').textContent=shown.length+' pagamentos · R$ '+fmt(sum(shown,x=>x.net))+'   |   '+picked.length+' selecionados · R$ '+fmt(sum(picked,x=>x.net));
    }
    function filter(){
      const word=norm($('#qtable input').value),idx=$('#qtable select').selectedIndex;
      shown=list.filter(x=>[true,x.manual,x.mixed,x.values[7],!x.values[7]][idx]&&norm(x.values.join(' ')+' '+fmt(x.net)).includes(word));
      shown.sort((a,b)=>dir*(sort>=8&&sort<=11?Number(a.values[sort])-Number(b.values[sort]):String(a.values[sort]).localeCompare(String(b.values[sort]),'pt-BR',{numeric:true})));
      $('tbody').innerHTML=shown.map((x,i)=>'<tr><td><input type="checkbox" data-i="'+i+'" '+(selected.has(x)?'checked':'')+'>'+btn('detail','Ver')+'</td>'+x.values.map((v,j)=>'<td class="'+(j===5&&x.manual?'warn':'')+'">'+(typeof v==='number'&&j>=8&&j<=11?fmt(Math.round(v*100)):esc(v))+'</td>').join('')+'</tr>').join('');
      totals();
    }
    $('#qtable input').oninput=filter;
    $('#qtable select').onchange=filter;
    $('#qtable').onclick=async e=>{
      const t=e.target,id=t.dataset.act;
      if(t.dataset.sort!=null){dir=sort===+t.dataset.sort?-dir:1;sort=+t.dataset.sort;filter();}
      if(t.dataset.i!=null){selected[t.checked?'add':'delete'](shown[t.dataset.i]);totals();}
      if(id==='excel'){
        const a=document.createElement('a');
        a.download='Auditoria-'+day+'.xlsx';a.href=URL.createObjectURL(workbook([headers,...shown.map(x=>x.values)]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      }
      if(id==='nsu')audit(target,true).catch(report);
      if(id==='detail'){
        const c=shown[t.previousElementSibling.dataset.i].c,d=$('#qdetail');
        d.textContent='Abrindo cupom…';
        try{
          const [items,pays]=await Promise.all(['QueryGetItens','QueryGetPagamentos'].map(q=>get('H02SF0108C/'+q,params(c))));
          d.innerHTML='<h3>Cupom '+esc(c.CC072_NR_CUPOM)+'</h3>'+items.map(i=>row(esc(i.CC073_NR_QTD)+' × '+esc(i.CC073_VC_PROD),fmt(cents(i.CC073_VL_TOTAL)))).join('')+pays.map(p=>row(esc(p.CC074_VC_FPAGAME)+' '+esc(p.CC074_VC_PRDCAR),fmt(cents(p.CC074_VL_PAGAME)))).join('');
          d.scrollIntoView({block:'nearest'});
        }catch(e){report(e);}
      }
    };
    filter();
  }


  function report(e){if(valid())window.alert('Qook Financeiro · '+e.message);}
  function original(){
    generation++;
    pane.classList.remove('qfc-off');
    root.innerHTML='<div class="bar"><span class="grow">Cloudfy · revise os valores antes de conciliar.</span>'+btn('resume','Abrir Qook')+'</div>';
  }
  function capture(){
    for(const el of root.querySelectorAll('input[data-money]')){
      const k=el.dataset.money,p=k[0]==='p'?b.cards[+k.slice(1)]:b.find(+k.slice(1));
      if(el.value===fmt(p.value))continue;
      let n;
      try{n=cents(el.value);}catch(e){el.focus();throw e;}
      if(n<0||n<(p.tef||0)){el.focus();throw Error('Confira o valor. Mínimo de R$ '+fmt(p.tef||0));}
      if(n!==p.value){dirty=true;confirmed.delete(p.group);p.value=n;}
    }
    for(const d of root.querySelectorAll('details[data-group]'))expanded[d.open?'add':'delete'](d.dataset.group);
    if($('textarea'))note=$('textarea').value;
  }
  root.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target.dataset.money){
      e.preventDefault();
      const inputs=[...root.querySelectorAll('[data-money]')].filter(n=>n.offsetWidth);
      (inputs[inputs.indexOf(e.target)+1]||$('textarea')).focus();
    }
  });
  root.addEventListener('input',e=>{
    if(e.target.dataset.money||e.target.tagName==='TEXTAREA')dirty=true;
    if(e.target.dataset.money){
      const id=e.target.closest('details')?.dataset.group||'cash';
      confirmed.delete(id);
      const c=$('[data-act="check/'+id+'"]');
      if(c)c.textContent='Confirmar '+names[id].toLowerCase();
      const k=e.target.dataset.money,p=k[0]==='p'?b.cards[+k.slice(1)]:b.find(+k.slice(1));
      try{
        const n=cents(e.target.value);
        if(n<(p.tef||0))throw Error();

        p.value=n;
        const cell=e.target.closest('td');
        if(cell){
          cell.nextElementSibling.innerHTML=delta(diff(p));
          const box=cell.closest('details');
          box.querySelector('summary span').innerHTML=(required(id)?'<small class="warn">Pendente</small> ':'')+'R$ '+fmt(sum(groupRows(id),a=>a.value));
          box.querySelector('.grow').innerHTML='Variação '+delta(sum(groupRows(id),diff));
        }else{
          const line=e.target.closest('.row').nextElementSibling;
          line.lastElementChild.innerHTML=delta(diff(p));
          if(cfg.keep)line.nextElementSibling.lastElementChild.innerHTML=delta(diff(p)+fee());
        }
        e.target.setCustomValidity('');
        $('.foot .grow').textContent=pending().length?'Confirmar '+pending().map(g=>names[g]).join(', '):'Conferência concluída';
        $('textarea').placeholder=divergent()?'Justificativa obrigatória':'Observações';
      }catch{e.target.setCustomValidity('Confira o valor.');}
    }
  });
  root.addEventListener('click',async e=>{
    const action=e.target.closest('button')?.dataset.act;
    if(!valid()||!action||['detail','nsu','excel'].includes(action))return;
    const [id,arg]=action.split('/');
    try{
      if(id==='original'||id==='back'){
        if(dirty&&!window.confirm('Descartar alterações locais da conferência?'))return;
        if(id==='original')original();else s.$evalAsync(()=>s.onClickVoltar());
        return;
      }
      if(id==='resume'){
        b=build(s,cfg);confirmed.clear();note=head.CC077_VC_OBS||'';dirty=false;pane.classList.add('qfc-off');view='main';
      }else capture();
      if(id==='extract')return await extract();
      if(id==='audit')return await audit(arg);
      if(id==='store'){
        if(dirty&&!window.confirm('Reiniciar a conferência com os novos parâmetros?'))return;
        const next={keep:$('#keep').checked,cheque:$('#cheque').checked};
        for(const k of ['online','manual','pix'])next[k]=$('#'+k).value;
        localStorage.setItem(key,JSON.stringify(next));cfg=next;b=build(s,cfg);confirmed.clear();dirty=false;view='main';
      }
      if(id==='main'||id==='prefs')view=id;
      if(id==='check')confirmed[confirmed.has(arg)?'delete':'add'](arg);
      if(id==='review'){
        if(b.moves.some(m=>String(m.CC077_NR_FILIAL)!==filial||String(m.CC077_DT_MOVTO)!==day))throw Error('Confira as filiais e datas na tela original.');
        if(b.gaps.length)throw Error('Há valores sem identificação. Use a tela original.');
        if(pending().length)throw Error('Confirme '+pending().map(g=>names[g]).join(', '));
        if(divergent()&&!note.trim())throw Error('Justifique as divergências antes de prosseguir.');
        transfer(s,b,note);
        dirty=false;original();s.$evalAsync();return;
      }
      draw();
    }catch(err){report(err);}
  });
  draw();pane.before(root);pane.classList.add('qfc-off');
  return {valid,stop(){generation++;root.remove();pane.classList.remove('qfc-off');}};
}
Qook.screen(route=>route==='H02SF0108B',({every,onExit,css})=>{
  css(style);
  const live=new Map(),failed=new WeakSet();
  function scan(){
    for(const [pane,item] of live)if(!item.valid()){item.stop();live.delete(pane);}
    if(!window.angular)return;
    for(const pane of document.querySelectorAll('[ng-show="VARS.MODO_TELA == 2"]')){
      if(live.has(pane)||!pane.getClientRects().length)continue;
      const el=angular.element(pane.querySelector('[ng-repeat*="RS_FORMASPAGTO"]')||pane);
      let s=el.isolateScope?.()||el.scope?.();
      while(s&&!Object.hasOwn(s,'onClickSalvar'))s=s.$parent;
      if(!s?.ConfirmarPagamentosRedes||+s.VARS?.MODO_TELA!==2||!s.RS_FECHAMENTO?.CC077_NR_FILIAL||
        +s.RS_FECHAMENTO.CC077_IT_SITUAC===1||!s.RS_FORMASPAGTO?.length||!Array.isArray(s.RS_PAGAMENTOS)||
        !Array.isArray(s.RS_GUID)||(!s.RS_PAGAMENTOS.length&&s.RS_FORMASPAGTO.some(f=>[20,21,40].includes(+f.CC077_IT_TPPAG)&&Number(s.ParseValor(f.CC077_VL_CALC))))||s.RS_GUID.length!==s.RS_PAGAMENTOS.length||failed.has(s.RS_FORMASPAGTO))continue;
      try{live.set(pane,start(pane,s,el.injector()));}
      catch(e){failed.add(s.RS_FORMASPAGTO);console.warn('[Qook Financeiro] Tela original mantida',e.message);}
    }
  }
  every(scan,450);
  onExit(()=>{for(const item of live.values())item.stop();live.clear();});
});


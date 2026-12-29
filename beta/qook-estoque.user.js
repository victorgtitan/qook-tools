// ==UserScript==
// @name         Qook Estoque [Beta]
// @namespace    qook.cloudfy.beta
// @version      1.1.1
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @noframes
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-estoque.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-estoque.user.js
// ==/UserScript==

// Gerado a partir de core/ e modules/. Edite os arquivos de origem.
(()=>{
'use strict';
if(window.top!==window.self)return;
// Um registro por aba, inclusive com vários pacotes instalados.
function runtime() {
  const symbol=Symbol.for('qook.core.v1');
  if(window[symbol]) return window[symbol];
  const tasks=new Set();
  const route=()=>location.hash.split(/[?&]/)[0].replace(/^#\/?/,'').split('/')[0].toUpperCase();
  function identity(){
    try {
      const ng=window.angular;
      const app=ng?.element(document.body).injector()?.get('FacAppParameter');
      const user=app?.getUser(), b=user?.CompanyBranch;
      if(b?.CompanyNumber!=null && b.BranchNumber!=null)
        return [user.UserNr,b.CompanyNumber,b.BranchNumber].join('/');
    } catch {}
    return document.querySelector('#header_main [title="Empresa"]')?.textContent.trim()||'';
  }
  function refresh(){
    for(const update of tasks) {
      try {update();} catch(error){console.error('[Qook Core]',error);}
    }
  }
  function poll(test,fn,interval) {
    let timer;
    function update(){
      if(test(route())) {
        if(timer==null) timer=setInterval(fn,interval);
      } else if(timer!=null) {
        clearInterval(timer);
        timer=null;
        fn(); // última passagem para desmontar os componentes da tela anterior
      }
    }
    tasks.add(update);
    update();
  }
  function screen(test,mount){
    let current,stop;
    function update(){
      const next=test(route())?identity():null;
      if(next===current) return;
      stop?.();
      current=next;
      if(next===null) return;
      const controller=new AbortController(), signal=controller.signal;
      const onExit=fn=>signal.addEventListener('abort',fn,{once:true});
      stop=()=>controller.abort();
      const listen=(target,event,fn,capture=false)=>target.addEventListener(event,fn,{capture,signal});
      const every=(fn,ms)=>{const timer=setInterval(fn,ms);onExit(()=>clearInterval(timer));};
      const later=(fn,ms)=>setTimeout(()=>{if(!signal.aborted)fn();},ms);
      const css=text=>{
        const node=document.createElement('style');
        node.textContent=text;
        document.head.append(node);
        onExit(()=>node.remove());
      };
      try {mount({signal,listen,onExit,every,later,css,identity});}
      catch(error){stop();console.error('[Qook Core]',error);}
    }
    tasks.add(update);
    update();
    // A troca de filial pode ocorrer sem alterar o endereço.
    poll(test,update,1200);
  }
  window.addEventListener('hashchange',refresh);
  window.addEventListener('pageshow',refresh);
  return window[symbol]=Object.freeze({poll,screen,identity});
}
const Qook=runtime();
function install(id,channel,load) {
  const root=document.documentElement;
  const marker='data-qook-'+id;
  const report=()=>document.dispatchEvent(new CustomEvent('qook:version',{
    detail:JSON.stringify({id,channel,version:GM_info.script.version,active:root.getAttribute(marker)===channel})
  }));
  document.addEventListener('qook:inventory',report);
  report();
  const preferred=localStorage.getItem('qook.channel.'+id);
  if(preferred && preferred!==channel) setTimeout(start,750);
  else start();
  function start(){
    if(root.hasAttribute(marker)) return;
    root.setAttribute(marker,channel);
    report();
    load(mount);
  }
  function mount(legacy,run){
    const key='data-qook-'+legacy;
    if(root.hasAttribute(key))return;
    root.setAttribute(key,id);
    try {run();} catch(error){console.error('[Qook]',legacy,error);}
  }
}

install('qook-estoque','beta',mount=>{
mount('cloudfy-inventario',()=>{
  'use strict';
  const Q='CC040_NR_SDOAPUR';
  const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  const qty=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:4});
  const norm=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
  const round=v=>Math.round(v*10000)/10000;
  // A máscara do ERP usa vírgula e a API retorna decimais com ponto.
  function number(v){
    if(v==null||String(v).trim()==='')return null;
    const n=Number(String(v).includes(',')?String(v).replaceAll('.','').replace(',','.'):v);
    return Number.isFinite(n)?n:null;
  }
  function calculate(input){
    const text=input.trim();
    if(!text)return null;
    const invalid=()=>{throw Error('Confira a conta. Use até 4 casas decimais, sem separador de milhar.')};
    if(text.length>100)invalid();
    const tokens=text.match(/\d+(?:[.,]\d{1,4})?|[-+*/()]/g)||[];
    if(tokens.join('')!==text.replace(/\s/g,''))invalid();
    let i=0;
    function factor(){
      if(tokens[i]==='('){i++;const value=sum();if(tokens[i++]!==')')invalid();return value}
      const value=number(tokens[i++]);if(value===null)invalid();return value;
    }
    function term(){
      let v=factor();
      while(['*','/'].includes(tokens[i])){const op=tokens[i++],n=factor();if(op==='/'&&!n)invalid();v=op==='*'?v*n:v/n}
      return v;
    }
    function sum(){
      let v=term();
      while(['+','-'].includes(tokens[i])){const op=tokens[i++];v+=op==='+'?term():-term()}
      return v;
    }
    const v=sum();
    if(i!==tokens.length||!Number.isFinite(v)||v<0||v>99999999.9999)invalid();
    return round(v);
  }
  function info(row,checked){
    const count=number(row[Q]),stock=number(row.CC040_NR_SDOATU),cost=number(row.CC040_VL_CUSTO);
    const pending=count===null||count<0,review=count===0&&!checked.has(row);
    const diff=pending||review||stock===null?null:round(count-stock);
    return {row,count,stock,pending,review,diff,changed:diff!==null&&diff!==0,
      impact:diff===null||cost===null?null:diff*cost,unknown:stock===null||!cost};
  }
  function stats(list){
    const res={total:list.length,pending:0,review:0,changed:0,zeroed:0,loss:0,gain:0,unknown:0};
    for(const p of list){
      if(p.pending)res.pending++;
      if(p.review)res.review++;
      if(p.changed)res.changed++;
      if(p.count===0&&p.stock>0)res.zeroed++;
      if(p.unknown)res.unknown++;
      if(p.impact<0)res.loss+=p.impact;
      if(p.impact>0)res.gain+=p.impact;
    }
    res.done=res.total-res.pending-res.review;
    return res;
  }
  const style=document.createElement('style');
  style.textContent=`
    .qi-hide{display:none!important}
    .qi-compact .md-card-content{padding:10px 14px}
    .qi-compact .uk-grid+.uk-grid{margin-top:8px}
    .qi-tools{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:8px 0}
    .qi-tools .md-btn{margin:0}
    .qi-tools input{flex:1;min-width:165px}
    .qi{color:#34454c;font:14px/1.4 Roboto,Arial,sans-serif;font-variant-numeric:tabular-nums;min-width:0}
    .qi [hidden]{display:none!important}
    .qi select,.qi input{font:inherit;border:0;border-bottom:1px solid #cad5da;border-radius:0;padding:7px 4px;background:transparent;color:inherit;box-sizing:border-box;max-width:100%;box-shadow:none}
    .qi select{max-width:min(270px,100%)}
    .qi .qi-link,.qi-stats button{background:none;color:#526970;font:inherit;cursor:pointer;padding:4px;border:0}
    .qi .qi-link,.qi-foot{font-size:13px;color:#436878}
    .qi .qi-link:hover,.qi summary:hover{text-decoration:underline}
    .qi-stats{display:flex;align-items:center;flex-wrap:wrap;gap:0 18px;border-bottom:1px solid #e3e9eb;font-size:13px}
    .qi-stats button{padding:9px 1px;border-bottom:2px solid transparent}
    .qi-stats b{margin-left:6px;font-weight:500}
    .qi-stats button:hover,.qi-stats [aria-pressed=true]{border-color:#00796b;color:#00695c}
    .qi-stats div{margin-left:auto;color:#536973;padding:6px 0}
    .qi-meter{display:flex;align-items:center;gap:8px;margin-left:auto;color:#536973;font-size:12px}
    .qi progress{width:84px;height:4px;border:0;background:#e6edef;accent-color:#00897b}
    .qi progress::-webkit-progress-bar{background:#e6edef}
    .qi progress::-webkit-progress-value{background:#00897b}
    .qi summary{cursor:pointer;color:#526970}
    .qi details{font-size:13px;color:#526970;margin:6px 0}
    .qi-grid{overflow:auto;max-height:65vh}
    .qi table{width:100%;border-collapse:separate;border-spacing:0;font-size:13px}
    .qi thead{position:sticky;top:0;background:#f3f6f7;color:#455d67;z-index:1}
    .qi td,.qi th{padding:4px 8px;text-align:left;border-bottom:1px solid #e9edef}
    .qi th{font-weight:500;cursor:pointer;white-space:nowrap;padding-block:9px}
    .qi td:nth-child(n+5),.qi th:nth-child(n+5){text-align:right;white-space:nowrap}
    .qi td:is(:first-child,:nth-child(3),:nth-child(4),:nth-child(5)){color:#60737c;font-size:12px}
    .qi td:nth-child(2){font-weight:500}
    .qi tbody tr:hover,.qi tr:focus-within{background:#f3f9fa}
    .qi td input{width:104px;text-align:right;padding:5px 6px;font-weight:500;background:#f6f9fa;border-color:#b5c9cf}
    .qi input:focus{outline:0;border-color:#00796b;box-shadow:0 1px #00796b;background:white}
    .qi input[aria-invalid=true]{background:#ffebee;border-color:#c62828}
    .qi .qi-link:disabled{opacity:.5;cursor:default;text-decoration:none}
    .qi td input.qi-review{background:#fff4db;color:#905600}
    .qi .qi-minus{color:#af3232}.qi .qi-plus{color:#157656}
    .qi small{color:#607580}.qi [role=alert]{color:#a02b23}
    .qi-tools .qi-spacer{margin-left:auto}
    .qi-fold{margin:5px 8px 6px 0!important}
  `;
  document.head.append(style);
  function el(tag,parent,text,cls){
    const n=document.createElement(tag);if(text!=null)n.textContent=text;
    if(cls)n.className=cls;parent?.append(n);return n;
  }
  function button(parent,text,fn,cls='md-btn md-btn-small'){
    const b=el('button',parent,text,cls);b.type='button';b.onclick=fn;return b;
  }
  function mount(s,grid,main,util){
    const checked=new WeakSet(),clean=[],all=()=>s.DP.DPGridProd;
    const original=s.onMovEstoque;
    const wrap=el('section',null,null,'qi');
    grid.before(wrap);
    let active=true,filter='total',page=0,sort=-1,asc=true,visible=[],snapshot=[],lastKey='',invalid=null;
    const editable=()=>String(s.RS.CC053_IT_SITUAC)==='10'&&['I','U'].includes(s.Components.CRUD.Mode);
    function fold(node,label,collapsed){
      if(!node||node.contains(grid)||node.contains(wrap))return;
      const b=button(null,'',()=>{collapsed=!collapsed;paint()},'md-btn md-btn-small qi-fold');
      node.before(b);
      function paint(){
        b.textContent=(collapsed?'▸ ':'▾ ')+label;
        b.setAttribute('aria-expanded',String(!collapsed));
        node.classList.toggle('qi-hide',collapsed);
      }
      paint();clean.push(()=>{node.classList.remove('qi-hide');b.remove()});
    }
    const header=main.querySelector('[skn-header-text="H02SF0102N_DADOS_INVENTARIO"]');
    let autoFold;
    if(header){
      header.classList.add('qi-compact');clean.push(()=>header.classList.remove('qi-compact'));
      const upload=header.querySelector('[skn-id="Components.Upload"]')?.closest('[ng-show*="CC053_IT_SITUAC"]');
      fold(upload,'Arquivo de coletor',!s.RS.VC_CODBAR);
      const obs=header.querySelector('[skn-field="RS.CC053_VC_OBS"]');
      fold(obs?.closest('.uk-grid')||obs,'Observações',!s.RS.CC053_VC_OBS);
      fold(header,'Dados do inventário',false);
      autoFold=header.previousElementSibling;
    }
    const group=main.querySelector('[skn-id="Components.MultiBoxGrp"]');
    if(group)fold(group,'Grupos de produtos',true);
    const banner=main.querySelector('[skn-header-text="H02SF0102N_FILTRO_PRODUTOS"]');
    if(banner){banner.classList.add('qi-hide');clean.push(()=>banner.classList.remove('qi-hide'))}
    const bar=el('div',wrap,null,'qi-tools');
    const identity=el('strong',bar);
    const meter=el('div',bar,null,'qi-meter');
    const progress=el('progress',meter);progress.setAttribute('aria-label','Progresso da contagem');
    const percent=el('span',meter);
    const toggle=button(bar,'Tabela original',()=>{
      if(invalid)return invalid.focus();
      active=!active;mode();draw();
    },'qi-link');
    const area=el('div',wrap);
    const indicators=el('div',area,null,'qi-stats'),cards={};
    for(const [k,label] of Object.entries({total:'Todos',done:'Contados',pending:'Pendentes',review:'Zeros a revisar',changed:'Divergentes'})){
      const b=button(indicators,label,()=>{filter=k;page=0;draw()},'');
      cards[k]=el('b',b);
    }
    const financial=el('div',indicators,'Impacto estimado');financial.style.cursor='default';
    const impact=el('b',financial);
    const reviewNote=el('small',area);
    const tools=el('div',area,null,'qi-tools');
    const search=el('input',tools);search.type='search';search.placeholder='Pesquisar produto, referência ou grupo';search.setAttribute('aria-label',search.placeholder);
    const groups=el('select',tools);groups.setAttribute('aria-label','Grupo');
    const size=el('select',null);size.setAttribute('aria-label','Linhas por página');
    for(const n of [50,75,100,200,500,1000,10000])el('option',size,n+' linhas').value=n;
    search.oninput=groups.onchange=size.onchange=()=>{page=0;draw()};
    const clear=button(tools,'Limpar filtros',()=>{filter='total';groups.value=search.value='';page=0;draw()},'qi-link');

    const alert=el('div',area);alert.setAttribute('role','alert');
    const scroll=el('div',area,null,'qi-grid'),table=el('table',scroll),head=table.createTHead().insertRow(),body=table.createTBody();
    const columns=['Referência','Produto','Grupo','Un.','Sistema','Contagem','Diferença','Impacto (R$)'];
    const cells=columns.map((title,i)=>{
      const th=el('th',head,title);th.onclick=()=>{asc=sort!==i||!asc;sort=i;page=0;draw()};return th;
    });
    const foot=el('div',area,null,'qi-tools qi-foot');
    foot.append(size);
    const help=el('details',area);
    const summary=el('summary',help);
    const hint=el('div',help);
    const prev=button(foot,'Anterior',()=>{page--;draw()}),counter=el('span',foot),next=button(foot,'Próxima',()=>{page++;draw()});
    prev.className='qi-link qi-spacer';next.className='qi-link';
    function mode(){
      meter.hidden=!active;grid.classList.toggle('qi-hide',active);area.hidden=!active;
      toggle.textContent=active?'Tabela original':'Contagem compacta';
    }
    function refreshStats(list){
      const t=stats(list);
      for(const [k,b] of Object.entries(cards)){
        b.textContent=t[k];b.parentElement.setAttribute('aria-pressed',String(filter===k));
      }
      cards.review.parentElement.hidden=!t.review&&filter!=='review';
      reviewNote.hidden=!t.review;
      reviewNote.textContent='Confirme os zeros destacados com Enter ou corrija a quantidade.';
      clear.hidden=filter==='total'&&!search.value&&!groups.value;
      financial.hidden=!t.done;
      impact.textContent=money.format(t.gain+t.loss);
      progress.max=t.total||1;progress.value=t.done;
      percent.textContent=(t.total?Math.floor(t.done/t.total*100):0)+'%';
      summary.textContent=t.pending?'Campos vazios podem voltar como zero após salvar.':'Ajuda da contagem';
      hint.textContent='Enter e ↑ ↓ navegam entre itens. Para somar embalagens e unidades, digite 3*12+5. '+t.unknown+' sem custo ou saldo de referência.';
    }
    const values=p=>[p.row.CC040_VC_CODREF,p.row.CC040_VC_PROD,p.row.CC040_VC_DESCGRP,p.row.CC040_VC_CODUND,p.stock,p.count,p.diff,p.impact];
    function draw(){
      if(invalid){invalid.focus();return}
      const list=all().map(r=>info(r,checked));refreshStats(list);
      const words=norm(search.value).split(/\s+/);
      visible=list.filter(p=>{
        if(filter==='done'?p.pending||p.review:filter!=='total'&&!p[filter])return false;
        if(groups.value&&groups.value!==p.row.CC040_VC_DESCGRP)return false;
        const hay=norm(values(p).slice(0,4).join(' '));
        return words.every(w=>hay.includes(w));
      });
      if(sort>=0)visible.sort((a,b)=>{
        const x=values(a)[sort],y=values(b)[sort];
        return (asc?1:-1)*(sort>=4?(x??-Infinity)-(y??-Infinity):String(x??'').localeCompare(String(y??''),'pt-BR',{numeric:true}));
      });
      cells.forEach((th,i)=>th.textContent=columns[i]+(sort===i?(asc?' ↑':' ↓'):''));
      const n=+size.value,pages=Math.max(1,Math.ceil(visible.length/n));
      page=Math.min(Math.max(0,page),pages-1);
      prev.disabled=!page;next.disabled=page+1>=pages;
      counter.textContent=visible.length+' itens · Página '+(page+1)+' de '+pages;
      body.replaceChildren();scroll.scrollTop=0;
      if(!visible.length)el('td',body.insertRow(),list.length?'Nenhum item neste filtro.':'Carregue os produtos para iniciar a contagem.').colSpan=8;
      visible.slice(page*n,(page+1)*n).forEach((p,i)=>{
        const tr=body.insertRow(),v=values(p);
        for(const text of v.slice(0,4))el('td',tr,text||'—');
        el('td',tr,p.stock===null?'—':qty.format(p.stock));
        const field=el('input',tr.insertCell()),delta=tr.insertCell(),value=tr.insertCell();
        field.setAttribute('aria-label','Contagem de '+v[1]);field.autocomplete='off';
        function paint(){
          field.value=p.count===null?'':String(p.count).replace('.',',');
          field.classList.toggle('qi-review',p.review);
          field.title=p.review?'Confirme o zero com Enter':'Quantidade ou cálculo';
          delta.textContent=p.diff===null?(p.pending||p.review?'':'—'):qty.format(p.diff);
          value.textContent=p.impact===null?(p.pending||p.review?'':'—'):money.format(p.impact);
          delta.className=value.className=p.diff<0?'qi-minus':p.diff>0?'qi-plus':'';
        }
        paint();
        let dirty=false;
        field.onfocus=()=>field.select();
        field.oninput=()=>{dirty=true};
        function commit(force){
          if(!dirty&&!(force&&p.review))return true;
          if(!editable()||!all().includes(p.row))return false;
          try{
            const n=calculate(field.value);
            const formatted=n===null?null:n.toFixed(4).replace('.',',');
            if(n!==null&&Number(util.ParseValor(formatted))!==n)throw Error('A Cloudfy não reconheceu a quantidade.');
            p.row[Q]=formatted;
            if(n===null)checked.delete(p.row);else checked.add(p.row);
            p=info(p.row,checked);
            p.row.CC040_NR_QTDIV=p.diff??0;
            p.row.CC040_VL_CUSTOTOT=p.impact??0;
            dirty=false;invalid=null;field.removeAttribute('aria-invalid');alert.textContent='';
            paint();refreshStats(all().map(r=>info(r,checked)));s.$evalAsync();
            return true;
          }catch(err){
            invalid=field;field.setAttribute('aria-invalid','true');alert.textContent=err.message+' Esc desfaz.';
            return false;
          }
        }
        field.onblur=()=>{if(!commit(false)&&invalid===field)setTimeout(()=>{if(invalid===field)field.focus()},0)};
        field.onkeydown=e=>{
          if(e.key==='Escape'){
            e.stopPropagation();dirty=false;invalid=null;alert.textContent='';field.removeAttribute('aria-invalid');paint();return;
          }
          if(!['ArrowUp','ArrowDown','Enter'].includes(e.key))return;
          e.preventDefault();e.stopPropagation();
          if(!commit(e.key==='Enter'))return;
          const index=page*n+i+(e.key==='ArrowUp'||e.shiftKey?-1:1);
          if(index<0||index>=visible.length){field.blur();if(filter!=='total')draw();return}
          if(filter!=='total'||Math.floor(index/n)!==page){
            const nextRow=visible[index].row;
            page=Math.floor(index/n);draw();
            const dest=visible.findIndex(item=>item.row===nextRow);
            if(dest<0)return;
            if(Math.floor(dest/n)!==page){page=Math.floor(dest/n);draw()}
            body.rows[dest%n]?.querySelector('input')?.focus();return;
          }
          body.rows[index%n]?.querySelector('input')?.focus();
        };
      });
    }
    function review(){
      if(!editable()||!s.RS.HabilitaMovEstoque||s.Components.CRUD.Mode!=='U')return;
      if(invalid){invalid.focus();return}
      const t=stats(all().map(r=>info(r,checked)));
      if(!t.total||t.pending||t.review){
        window.alert('Antes de movimentar, confira todo o inventário.\n'+t.pending+' pendentes · '+t.review+' zeros a revisar.');
        active=true;mode();filter=t.pending?'pending':'review';search.value=groups.value='';page=0;draw();wrap.scrollIntoView({block:'start'});return;
      }
      const message=['Conferência de todos os produtos',identity.textContent,
        t.total+' contados · '+t.changed+' divergentes',
        t.zeroed+' produtos com saldo positivo serão zerados.',
        'Faltas estimadas: '+money.format(t.loss),'Sobras estimadas: '+money.format(t.gain),
        'Impacto líquido estimado: '+money.format(t.loss+t.gain),
        t.unknown?t.unknown+' itens sem custo ou saldo de referência. Confira os valores.':'',
        'Continuar para a confirmação da Cloudfy?'].filter(Boolean).join('\n');
      if(window.confirm(message))original.call(s);
    }
    function protect(e){
      if(!active)return;
      if(e.type==='click'&&wrap.contains(e.target))return;
      if(wrap.contains(document.activeElement)&&document.activeElement.tagName==='INPUT'&&document.activeElement.closest('tbody'))document.activeElement.blur();
      if(invalid){
        e.preventDefault();e.stopImmediatePropagation();invalid.focus();
      }
    }
    function saveKey(e){
      if(active && (e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='s')protect(e);
    }
    document.addEventListener('keydown',saveKey,true);
    main.addEventListener('click',protect,true);
    s.onMovEstoque=review;
    let previousValues=[];
    function sync(force=false){
      const items=all(),rs=s.RS;
      const key=[rs.CC053_DT_MOVTO,rs.CC054_NR_CC,rs.CC053_NR_LTMOV,rs.CC053_NR_SEQLT].join('/');
      const date=String(rs.CC053_DT_MOVTO||'').replace(/^(\d{4})(\d{2})(\d{2})$/,'$3/$2/$1');
      const summary=[rs.CC053_VC_LTMOV||'Inventário',date,rs.AD030_VC_CC||'Centro '+rs.CC054_NR_CC].filter(Boolean).join(' · ');
      if(identity.textContent!==summary)identity.textContent=summary;
      const different=force||key!==lastKey||items.length!==snapshot.length||items.some((r,i)=>r!==snapshot[i]);
      if(!different&&(active||items.every((r,i)=>r[Q]===previousValues[i])))return;
      if(items.length&&!snapshot.length&&autoFold&&s.RS.CC053_VC_LTMOV&&!s.RS.VC_CODBAR&&autoFold.getAttribute('aria-expanded')==='true')autoFold.click();
      if(key!==lastKey){filter='total';page=0;search.value='';lastKey=key}
      invalid=null;alert.textContent='';
      previousValues=items.map(r=>r[Q]);snapshot=items.slice();
      const old=groups.value;
      groups.replaceChildren();el('option',groups,'Todos os grupos').value='';
      const names=[...new Set(items.map(r=>r.CC040_VC_DESCGRP).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
      for(const n of names)el('option',groups,n).value=n;
      if(names.includes(old))groups.value=old;
      draw();
    }
    mode();sync(true);
    return {grid,s,sync,dispose(){
      if(s.onMovEstoque===review)s.onMovEstoque=original;
      document.removeEventListener('keydown',saveKey,true);
      main.removeEventListener('click',protect,true);
      grid.classList.remove('qi-hide');wrap.remove();clean.reverse().forEach(fn=>fn());
    }};
  }
  let instance;
  function scan(){
    const grid=window.angular && /^#\/H02SF0102N(?:[/?&]|$)/i.test(location.hash)
      && document.querySelector('[skn-data-provider="DP.DPGridProd"],[skn-id="Components.DataGrid"][skn-on-before-search="onBeforeSearchGridProd"]');
    let s=grid&&angular.element(grid).scope?.();
    while(s&&!Object.hasOwn(s,'onMovEstoque'))s=s.$parent;
    const valid=s&&!s.$$destroyed&&Array.isArray(s.DP?.DPGridProd)&&s.RS?.CC054_NR_CC&&
      String(s.RS.CC053_IT_SITUAC)==='10'&&['U','I'].includes(s.Components?.CRUD?.Mode);
    if(instance&&(!valid||instance.grid!==grid||instance.s!==s)){instance.dispose();instance=null}
    if(!valid)return;
    if(instance){instance.sync();return}
    const main=grid.closest('main');
    if(main&&grid.getClientRects().length){
      const util=angular.element(grid).injector().get('FacUtil');
      if(typeof util.ParseValor==='function')instance=mount(s,grid,main,util);
    }
  }
  Qook.poll(screen=>screen==='H02SF0102N',scan,400);scan();
});
mount('cloudfy-entrada-mercadorias',()=>{
  'use strict';
  const route = /^#\/H02SF0130A(?:[/?&]|$)/i;
  const format = new Intl.NumberFormat('pt-BR', {
    useGrouping: false, minimumFractionDigits: 4, maximumFractionDigits: 4
  });

  function attach(output, scope, util) {
    const section = output.closest('section');
    const line = output.closest('[ng-show*="ProdutoImportar.Conversao"]');
    if (!section || !line) return;
    const field = document.createElement('span');
    field.className = 'qook-received';
    field.innerHTML = `<input type="text" inputmode="decimal" autocomplete="off"
      aria-label="Quantidade recebida em estoque" placeholder="Informar">
      <span></span><small role="alert"></small>`;
    const [input, unit, error] = field.children;
    output.after(field);
    output.hidden = true;
    line.classList.add('qook-conversion');
    let dirty = false;

    function reset() {
      dirty = false;
      error.textContent = '';
      input.removeAttribute('aria-invalid');
      const item = scope.DP.ProdutoImportar;
      unit.textContent = item?.UnidadeMedida || '';
      input.disabled = !unit.textContent || !(util.ParseValor(item?.CP032_NR_QTD) > 0);
      const value = item?.Conversao ? util.ParseValor(scope.CalcQtd().split(' ')[0]) : NaN;
      input.value = value > 0 ? format.format(value) : '';
    }

    function fail(message) {
      error.textContent = message;
      input.setAttribute('aria-invalid', 'true');
      return false;
    }

    function commit() {
      if (!dirty) return true;
      const item = scope.DP.ProdutoImportar;
      const raw = input.value.trim();
      const target = Number(raw.replace(',', '.'));
      if (!/^\d+(?:[,.]\d{1,4})?$/.test(raw) || !(target > 0) || !Number.isSafeInteger(Math.round(target * 1e4)))
        return fail('Informe uma quantidade positiva com até 4 casas decimais. Esc para cancelar.');
      const purchase = util.ParseValor(item.CP032_NR_QTD);
      const factor = Math.round(target / purchase * 1e6);
      if (!Number.isSafeInteger(factor) || factor <= 0)
        return fail('Confira a quantidade da compra e a conversão. Esc para cancelar.');

      // A etapa seguinte recebe o fator, não a quantidade digitada.
      const previous = item.Conversao;
      let accepted = false;
      item.Conversao = (factor / 1e6).toFixed(6).replace('.', ',');
      try {
        const result = scope.CalcQtd().split(' ')[0];
        accepted = util.ParseValor(result) === target;
      } finally {
        if (!accepted) item.Conversao = previous;
      }
      if (!accepted) return fail('A conversão com 6 casas não reproduz essa quantidade. Ajuste ou pressione Esc.');
      scope.$apply();
      reset();
      return true;
    }

    input.onfocus = () => input.select();
    input.oninput = () => { dirty = true; error.textContent = ''; };
    input.onblur = commit;
    input.onkeydown = event => {
      if (!['Enter', 'Escape'].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape') reset();
      if (commit()) input.blur();
    };
    function guard(event) {
      if (dirty && event.target.closest('button, a, [role="button"], com-tool-button-bar, [skn-on-click*="PopUpNenhumProduto"]') && !commit()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        input.focus();
      }
    }
    section.addEventListener('click', guard, true);
    const unwatch = scope.$watchGroup([
      'DP.WizardStep', 'DP.ProdutoImportar', 'DP.ProdutoImportar.CC044_NR_PROD',
      'DP.ProdutoImportar.UnidadeMedida', 'DP.ProdutoImportar.CP032_NR_QTD',
      'DP.ProdutoImportar.Conversao'
    ], reset);
    return () => {
      unwatch();
      section.removeEventListener('click', guard, true);
      line.classList.remove('qook-conversion');
      output.hidden = false;
      field.remove();
    };
  }

  const style = document.createElement('style');
  style.textContent = `
    .qook-conversion.ng-hide:not(.ng-hide-animate).ng-hide { display:block!important }
    .qook-received { display:flex; align-items:baseline; gap:5px; flex-wrap:wrap; color:#ef8c00 }
    .qook-received input { width:9ch; max-width:100%; padding:0; border:0; background:transparent;
      border-bottom:1px solid #aaa; color:inherit; font:inherit; outline:none }
    .qook-received input:focus { border-color:#1976d2; box-shadow:0 1px #1976d2 }
    .qook-received small { flex-basis:100%; font:normal 13px/1.4 sans-serif; color:#b71c1c }
    .qook-received small:empty { display:none }`;
  document.head.append(style);
  let active, detach;
  function sync() {
    if (active?.isConnected && route.test(location.hash)) return;
    detach?.();
    active = detach = null;
    if (!route.test(location.hash) || !window.angular) return;
    const output = document.querySelector('span[ng-bind="CalcQtd()"]');
    if (!output) return;
    const element = angular.element(output);
    const scope = element.scope?.();
    const injector = element.injector?.();
    if (!scope?.DP || !scope.CalcQtd || !injector?.has('FacUtil')) return;
    detach = attach(output, scope, injector.get('FacUtil'));
    if (detach) active = output;
  }
  Qook.poll(screen=>screen==='H02SF0130A',sync, 500);
  sync();
});
mount('cloudfy-cobranca-entrada',()=>{
  'use strict';
  const categorySelector = '[skn-id="Components.FI011_NR_CAT"]';
  const fields = [
    {model: 'FI020_NR_CONTA', code: 'FI020_NR_CONTA', description: 'FI020_VC_CONTA',
      query: 'QueryGetContaBancaria', label: 'Conta bancária', required: true},
    {model: 'CC006_NR_CC', code: 'AD030_NR_CC', description: 'AD030_VC_CC',
      query: 'QueryGetCentroCustoAdm', label: 'Centro de custo administrativo'}
  ];

  function column(row, name) {
    return row[name] ?? row[name.toLowerCase()];
  }

  function options(query, name) {
    return new Promise((resolve, reject) => query.Exec({
      Query: 'H02SF0130A/' + name,
      OnSucess: rows => resolve(Array.isArray(rows) ? rows : []),
      OnError: reject
    }));
  }

  function showChoices(native, field, rows, scope, current) {
    const choices = rows.map(row => ({
      code: column(row, field.code),
      label: column(row, field.description)
    })).filter(choice => choice.code != null && choice.label);
    if (!choices.length) return;

    const panel = document.createElement('div');
    panel.className = 'qook-charge-choices';
    const label = document.createElement('div');
    label.textContent = field.label + (field.required ? ' *' : '');
    label.className = 'qook-charge-label';
    const rail = document.createElement('div');
    rail.className = 'qook-charge-rail';
    rail.setAttribute('role', 'group');
    rail.setAttribute('aria-label', field.label);
    panel.append(label, rail);

    function button(text, action) {
      const element = document.createElement('button');
      element.type = 'button';
      element.textContent = text;
      element.addEventListener('click', () => scope.$evalAsync(() => {
        if (current()) action();
      }));
      rail.append(element);
      return element;
    }

    const buttons = choices.map(choice => button(choice.label, () => {
      scope.DP[field.model] = choice.code;
    }));
    const clear = button('Limpar seleção', () => scope.Components[field.model].Clear());
    const unwatch = scope.$watch('DP.' + field.model, value => {
      const selected = choices.findIndex(choice => String(choice.code) === String(value));
      buttons.forEach((item, index) => item.setAttribute('aria-pressed', String(index === selected)));
      clear.hidden = selected < 0;
      // Uma conta herdada do fornecedor pode estar fora da consulta.
      native.classList.toggle('qook-charge-replaced', value == null || value === '' || selected >= 0);
    });

    native.append(panel);
    return () => {
      unwatch();
      native.classList.remove('qook-charge-replaced');
      panel.remove();
    };
  }

  Qook.screen(screen => screen === 'H02SF0130A', ({css, every, onExit, signal, identity}) => {
    css(`
      .qook-charge-choices { display:none }
      .qook-charge-replaced { min-width:0 }
      .qook-charge-replaced > :not(.qook-charge-choices) { display:none!important }
      .qook-charge-replaced > .qook-charge-choices { display:block; min-width:0 }
      .qook-charge-label { margin-bottom:5px; font-size:13px }
      .qook-charge-rail { display:flex; flex-wrap:nowrap; gap:8px; overflow-x:auto;
        max-width:100%; padding:3px 3px 7px }
      .qook-charge-rail button { flex:none; white-space:nowrap; border:1px solid #8b9aaa60;
        border-radius:8px; padding:10px 14px; font:inherit; font-weight:700;
        color:var(--qook-charge-text,#536172); background:var(--qook-charge-surface,#fff); cursor:pointer }
      body.dark_theme .qook-charge-rail { --qook-charge-text:#e9eef4; --qook-charge-surface:#253246 }
      .qook-charge-rail button[aria-pressed="true"] { color:white; background:#155b9e; border-color:#155b9e }
      .qook-charge-rail button:focus-visible { outline:2px solid #1976d2; outline-offset:1px }
      .qook-charge-rail button[hidden] { display:none }
    `);

    const branch = identity();
    const defaulted = new WeakSet();
    let active;
    function detach() {
      const previous = active;
      active = undefined;
      previous?.cleanup.forEach(remove => remove());
    }

    function sync() {
      if (signal.aborted || branch !== identity()) return;
      const category = document.querySelector(categorySelector);
      const element = category && window.angular?.element(category);
      let scope = element?.isolateScope?.()?.$parent;
      while (scope && !scope.DP) scope = scope.$parent;
      const purchase = scope?.Compra;
      if (active && active.category === category && active.purchase === purchase) return;
      detach();
      if (!purchase || !scope.DP || !scope.Components?.FI011_NR_CAT) return;

      const validator = category.closest('[ng-if="!Compra.CobrancaImportada"]');
      const query = element.injector()?.get('FacQuery');
      if (!validator || !query) return;
      const controls = fields.map(field => ({
        field, native: validator.querySelector('[skn-id="Components.' + field.model + '"]')
      }));
      if (controls.some(({field, native}) => !native || !scope.Components[field.model]?.Clear)) return;

      const state = {category, purchase, cleanup: []};
      active = state;
      const current = () => !signal.aborted && active === state && category.isConnected &&
        scope.Compra === purchase && branch === identity();

      if (!defaulted.has(purchase)) {
        if (scope.DP.FI011_NR_CAT) defaulted.add(purchase);
        else {
          options(query, 'QueryGetCatFinanceira').then(rows => {
            const supplier = rows.find(row => String(column(row, 'FI011_NR_CAT')) === '19');
            if (!current() || !supplier) return;
            scope.$evalAsync(() => {
              if (!current()) return;
              defaulted.add(purchase);
              if (!scope.DP.FI011_NR_CAT) scope.DP.FI011_NR_CAT = column(supplier, 'FI011_NR_CAT');
            });
          }).catch(() => {});
        }
      }

      for (const {field, native} of controls) {
        options(query, field.query).then(rows => {
          if (!current() || !native.isConnected) return;
          scope.$evalAsync(() => {
            if (!current() || !native.isConnected) return;
            const remove = showChoices(native, field, rows, scope, current);
            if (remove) state.cleanup.push(remove);
          });
        }).catch(() => {});
      }
    }

    onExit(detach);
    every(sync, 400);
    sync();
  });
});
});
})();

// ==UserScript==
// @name         Cloudfy — Inventário inteligente [Beta]
// @namespace    qook.cloudfy.beta
// @version      0.1.0
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-inventario.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-inventario.user.js
// ==/UserScript==

// Qook Tools · somente um canal executa em cada página.
((runTool) => {
  'use strict';
  const meta = GM_info.script;
  const id = 'cloudfy-inventario';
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
    .qi-tools select,.qi-tools input,.qi input{font:inherit;border:1px solid #d2dcdf;border-radius:3px;padding:7px;background:white;color:#263b45;box-sizing:border-box}
    .qi{color:#384b54;font:14px/1.4 Roboto,Arial,sans-serif;font-variant-numeric:tabular-nums;min-width:0}
    .qi [hidden]{display:none!important}
    .qi-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px}
    .qi-stats>*{background:#fff;border:1px solid #dce5e8;border-radius:4px;padding:8px 12px;text-align:left;color:#546e7a;font:inherit;cursor:pointer}
    .qi-stats b{display:block;font-size:19px;font-weight:500}
    .qi-stats [aria-pressed=true]{border-color:#1976d2;background:#eef7ff;color:#155e9b}
    .qi progress{display:block;width:100%;height:6px;accent-color:#00897b;margin:10px 0}
    .qi-grid{overflow:auto;max-height:65vh;border:1px solid #dce5e8}
    .qi table{width:100%;border-collapse:separate;border-spacing:0;font-size:13px}
    .qi thead{position:sticky;top:0;background:#607d8b;color:white;z-index:1}
    .qi td,.qi th{padding:5px 9px;text-align:left;border-bottom:1px solid #e9edef}
    .qi th{font-weight:500;cursor:pointer;white-space:nowrap;padding-block:9px}
    .qi td:nth-child(n+5),.qi th:nth-child(n+5){text-align:right;white-space:nowrap}
    .qi tbody tr:hover,.qi tr:focus-within{background:#f0f7fb}
    .qi td input{width:132px;text-align:right;padding:5px 8px}
    .qi input:focus{outline:2px solid #238acc}
    .qi input[aria-invalid=true]{background:#ffebee;border-color:#c62828}
    .qi .qi-review{background:#fff4db;color:#905600}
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
    const toggle=button(bar,'Tabela original',()=>{
      if(invalid)return invalid.focus();
      active=!active;mode();draw();
    },'md-btn md-btn-small qi-spacer');
    const area=el('div',wrap);
    const indicators=el('div',area,null,'qi-stats'),cards={};
    for(const [k,label] of Object.entries({total:'Produtos',done:'Contados',pending:'Pendentes',review:'Zeros a revisar',changed:'Divergentes'})){
      const b=button(indicators,label,()=>{filter=k;page=0;draw()},'');
      cards[k]=el('b',b);
    }
    const financial=el('div',indicators,'Impacto estimado');financial.style.cursor='default';
    const impact=el('b',financial);
    const progress=el('progress',area);progress.setAttribute('aria-label','Progresso da contagem');
    const hint=el('small',area);
    const tools=el('div',area,null,'qi-tools');
    const search=el('input',tools);search.type='search';search.placeholder='Pesquisar produto, referência ou grupo';search.setAttribute('aria-label',search.placeholder);
    const groups=el('select',tools);groups.setAttribute('aria-label','Grupo');
    const size=el('select',tools);size.setAttribute('aria-label','Linhas por página');
    for(const n of [50,75,100,200,500,1000,10000])el('option',size,n+' linhas').value=n;
    search.oninput=groups.onchange=size.onchange=()=>{page=0;draw()};
    button(tools,'Limpar filtros',()=>{filter='total';groups.value=search.value='';page=0;draw()});

    const alert=el('div',area);alert.setAttribute('role','alert');
    const scroll=el('div',area,null,'qi-grid'),table=el('table',scroll),head=table.createTHead().insertRow(),body=table.createTBody();
    const columns=['Referência','Produto','Grupo','Un.','Sistema','Contagem','Diferença','Impacto (R$)'];
    const cells=columns.map((title,i)=>{
      const th=el('th',head,title);th.onclick=()=>{asc=sort!==i||!asc;sort=i;page=0;draw()};return th;
    });
    const foot=el('div',area,null,'qi-tools');
    const prev=button(foot,'Anterior',()=>{page--;draw()}),counter=el('span',foot),next=button(foot,'Próxima',()=>{page++;draw()});
    el('small',foot,'Enter / ↑ ↓ para navegar · Exemplo de conta: 3*12+5','qi-spacer');
    function mode(){
      grid.classList.toggle('qi-hide',active);area.hidden=!active;
      toggle.textContent=active?'Tabela original':'Contagem compacta';
    }
    function refreshStats(list){
      const t=stats(list);
      for(const [k,b] of Object.entries(cards)){
        b.textContent=t[k];b.parentElement.setAttribute('aria-pressed',String(filter===k));
      }
      impact.textContent=money.format(t.gain+t.loss);
      progress.max=t.total||1;progress.value=t.done;
      hint.textContent=(t.total?Math.floor(t.done/t.total*100):0)+'% conferido · '+t.unknown+' sem custo ou saldo de referência'+
        (t.review?' · Zeros reabertos podem vir de campos vazios. Confirme cada zero com Enter ou corrija a quantidade.':'')+
        (t.pending?' · Campos vazios podem voltar como zero após salvar.':'');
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
        field.setAttribute('aria-label','Contagem de '+v[1]);field.autocomplete='off';field.placeholder='Pendente';
        function paint(){
          field.value=p.count===null?'':String(p.count).replace('.',',');
          field.classList.toggle('qi-review',p.review);
          field.title=p.review?'Confirme o zero com Enter':'Quantidade ou cálculo';
          delta.textContent=p.diff===null?'—':qty.format(p.diff);
          value.textContent=p.impact===null?'—':money.format(p.impact);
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
  setInterval(scan,400);scan();
});

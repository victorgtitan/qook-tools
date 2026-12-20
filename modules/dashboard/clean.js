const home=()=>location.pathname==='/site/' && /^#\/?(?:\?.*)?$/.test(location.hash);
const all=(q,r=document)=>Array.from(r.querySelectorAll(q));
const cardSelector='.md-card,.uk-card,.uk-panel-box';
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
const fee=s=>/^taxa (?:de )?(?:servicos?|entregas?)(?:\s*[-–—/]\s*(?:und?|unid\.?|unidade|kg|g|lt|l)|\s*\((?:und?|unidade|kg|g|lt|l)\))?$/.test(norm(s));
function products(h,card,target){
 const table=target||card.querySelector('table');
 if(!table)return;
 table.dataset.qkRank='';
 const rows=Array.from(table.rows).filter(r=>r.cells.length>=3&&r.cells[0].tagName==='TD');
 const values=[];
 for(const r of rows){
   const skip=fee(r.cells[0].textContent);
   r.toggleAttribute('data-qk-fee',skip);
   if(!skip)values.push([r,Number(r.cells[r.cells.length-1].textContent.replace(/[^\d,-]/g,'').replace(',','.'))]);
 }
 const max=Math.max(0,...values.map(([,n])=>n||0));
 for(const [r,n] of values)r.style.setProperty('--qk-width',max&&n>0?(100*n/max).toFixed(2)+'%':'0%');
 const period=/mes/.test(norm(h.textContent))?'Mês':'Dia';
 if(rows.length)h.dataset.qkTitle='Produtos mais vendidos  ·  '+period+'  ('+values.length+')';
 else delete h.dataset.qkTitle;
}
// Centro vazado sobre o conjunto de setores. Mantém os eventos do gráfico original.
function donut(card){
 const svg=all('svg',card).find(s=>s.clientWidth>190&&s.clientHeight>160);
 if(!svg)return;
 const paths=all('path',svg).filter(p=>/[aA]/.test(p.getAttribute('d')||'')&&p.getBoundingClientRect().width>1&&getComputedStyle(p).fill!=='none');
 if(paths.length<2||!svg.getScreenCTM())return;
 const boxes=paths.map(p=>p.getBoundingClientRect());
 const x=Math.min(...boxes.map(b=>b.left)),y=Math.min(...boxes.map(b=>b.top));
 const w=Math.max(...boxes.map(b=>b.right))-x,h=Math.max(...boxes.map(b=>b.bottom))-y;
 if(w<130||Math.abs(w-h)>5)return;
 const matrix=svg.getScreenCTM().inverse();
 const pt=new DOMPoint(x+w/2,y+h/2).matrixTransform(matrix);
 let hole=svg.querySelector('.qk-hole');
 if(!hole){
   hole=document.createElementNS('http://www.w3.org/2000/svg','circle');
   hole.setAttribute('class','qk-hole');hole.setAttribute('aria-hidden','true');
   hole.style.cssText='fill:white;stroke:none;pointer-events:none';svg.append(hole);
 }
 hole.setAttribute('cx',pt.x);hole.setAttribute('cy',pt.y);hole.setAttribute('r',w*.245*matrix.a);
}
function branches(top){
 if(!top)return;
 const trigger=all('button',top).find(e=>norm(e.textContent).startsWith('filiais'));
 if(trigger)trigger.dataset.qkTrigger='';
 const every=all('a',top).find(e=>norm(e.textContent).endsWith('todas as filiais'));
 const list=every?.closest('ul');
 if(!list)return;
 const apply=all('a',list).find(e=>norm(e.textContent)==='aplicar');
 if(!apply)return;
 const box=list.closest('.uk-dropdown,.uk-dropdown-scrollable,.dropdown-menu')||list;
 box.dataset.qkBranchBox='';
 list.dataset.qkBranchList='';
 apply.dataset.qkApply='';
 const choices=all('li > a',list).filter(a=>a!==apply&&a!==every&&a.textContent.trim());
 const checked=a=>{
   const input=a.querySelector('input[type=checkbox]');
   if(input)return input.checked;
   const aria=a.querySelector('[aria-checked]')||a.closest('[aria-checked]');
   if(aria)return aria.getAttribute('aria-checked')==='true';
   const mark=a.querySelector('.icheckbox_md,.uk-checkbox,.icheckbox');
   if(mark)return mark.classList.contains('checked');
   const icon=a.querySelector('i,.material-icons');
   if(icon&&/[\ue5ca\ue834]|^check$/.test(icon.textContent.trim()))return getComputedStyle(icon).visibility!=='hidden'&&getComputedStyle(icon).opacity!=='0'&&getComputedStyle(icon).display!=='none';
   if(/[\ue5ca\ue834]/.test(a.textContent))return true;
   if(/[\ue835]/.test(a.textContent))return false;
   return null;
 };
 function paint(){
   for(const a of [...choices,every])a.parentElement.dataset.qkOption=checked(a)===true?'yes':'no';
 }
 paint();
 if(!list.dataset.qkWatch){
   list.dataset.qkWatch='1';
   list.addEventListener('click',()=>setTimeout(()=>branches(top),80));
 }
 for(const a of choices){
   const row=a.parentElement;
   if(row.querySelector('.qk-only')||choices.length<2||choices.some(x=>checked(x)===null))continue;
   const btn=document.createElement('button');
   btn.type='button';btn.className='qk-only';btn.textContent='Só esta';
   btn.title='Selecionar somente '+a.textContent.replace(/[\ue000-\uf8ff]/g,'').trim();
   btn.onclick=async e=>{
     e.preventDefault();e.stopPropagation();
     const target=choices.indexOf(a);btn.textContent='…';
     const fresh=()=>all('li > a',list).filter(x=>x.textContent.trim()&&norm(x.textContent)!=='aplicar'&&!norm(x.textContent).endsWith('todas as filiais'));
     if(target<0||list.dataset.qkBusy)return;
     list.dataset.qkBusy='1';
     try{
       for(const idx of [target,...choices.map((_,i)=>i).filter(i=>i!==target)]){
         const items=fresh();
         if(!list.isConnected||items.length!==choices.length)break;
         if(idx!==target&&checked(items[target])!==true)break;
         if(checked(items[idx])===(idx!==target)){
           (items[idx].querySelector('.iCheck-helper,ins,input[type=checkbox],label,.icheckbox_md')||items[idx]).click();
           for(let t=0;t<24;t++){
             await new Promise(resolve=>setTimeout(resolve,80));
             const current=fresh()[idx];
             if(current&&checked(current)===(idx===target))break;
           }
         }
       }
     }finally{delete list.dataset.qkBusy;btn.textContent='Só esta';}
     branches(top);
   };
   row.append(btn);
 }
}

function polish(cards,welcome){
  for(const table of all('table',document)){
  if(table.closest('.uk-modal,[role=dialog],#sidebar_main'))continue;
  const head=Array.from(table.rows[0]?.cells||[],cell=>norm(cell.textContent));
  if(head.length!==3||!head[0].includes('produto')||!head[1].includes('vendida')||!head[2].includes('vendido'))continue;
  let parent=table.parentElement;
  while(parent&&parent!==document.body&&parent.querySelectorAll('table').length===1){
    const title=all('h1,h2,h3,h4,h5,h6,.md-card-toolbar-heading-text',parent).find(e=>norm(e.textContent).includes('produtos mais vendidos'));
    if(title){products(title,parent,table);break}
    parent=parent.parentElement;
  }
 }
 const top=welcome?.closest(cardSelector);
 branches(top);
 if(top){
   for(const dot of all('.dot,.uk-dotnav')){
     const wrap=dot.parentElement;
     if(wrap&&wrap.children.length<=10&&!wrap.textContent.trim()&&!wrap.querySelector('input,button,table,svg,img')&&(wrap.compareDocumentPosition(top)&Node.DOCUMENT_POSITION_FOLLOWING))wrap.dataset.qkDots='';
   }
 }
 if(top)top.dataset.qkWelcome='';
 for(const card of cards){
   const metric=!card.querySelector(cardSelector+',table,input,button,.md-card-toolbar')&&card.textContent.length<300&&/vendas de hoje|recebimentos do dia|clientes atendidos|ticket medio|comandas abertas|valor total em aberto|qtde. itens em aberto|total de vendas|vendas a prazo/.test(norm(card.textContent));
   card.toggleAttribute('data-qk-metric',metric);
   for(const h of all('h1,h2,h3,h4,h5,h6',card)){
     if(h.closest(cardSelector)!==card)continue;
     const name=norm(h.textContent);
     
     if(/^(grupos de produtos|formas de pagamentos)$/.test(name))donut(card);
     if(name.startsWith('resumo de comandas em aberto'))card.dataset.qkCommands='';if(name.startsWith('resumo de comandas em aberto'))h.dataset.qkTitle='Comandas em aberto';
     if(name==='resumo do mes de referencia')card.dataset.qkMonth='';if(name==='resumo do mes de referencia')h.dataset.qkTitle='Visão mensal';
   }
 }
}

function render(){
 const body=document.body;
 if(!home()){body.classList.remove('qk-clean');return}
 const root=document.querySelector('#page_content')||body;
 const cards=all(cardSelector,root).filter(e=>!e.closest('.uk-modal,[role=dialog],#sidebar_main,#sidebar_secondary,#header_main'));
 const welcome=all('h1,h2,h3,h4,h5,h6',root).find(e=>/^bem-vindo/i.test(e.textContent.trim()));
 const sales=cards.find(e=>/Vendas de hoje/i.test(e.textContent)&&e.textContent.length<250);
 if(!welcome&&!sales){body.classList.remove('qk-clean');return}
 body.classList.add('qk-clean');
 for(const card of cards)card.dataset.qkCard=card===sales?'sales':'panel';
 summarySlot(sales);
 polish(cards,welcome);
 // Apenas o carrossel acima da saudação, nunca os gráficos ou o cabeçalho.
 if(!welcome)return;
 const before=e=>e&&!e.contains(welcome)&&!!(e.compareDocumentPosition(welcome)&Node.DOCUMENT_POSITION_FOLLOWING);
 const safe=e=>e&&e!==root&&e!==body&&before(e)&&
   !e.closest('#sidebar_main,#header_main,#sidebar_secondary,[role=dialog],.uk-modal')&&
   !e.querySelector('input,select,table,canvas,form,nav,#header_main,#sidebar_main,[role=alert]');
 const arrows=all('a,button,span',root).filter(e=>before(e)&&/^[❮❯]$/.test(e.textContent.trim()));
 let banner=arrows[0]?.parentElement;
 while(safe(banner)&&!(banner.querySelector('img')&&arrows.length>=2&&arrows.every(e=>banner.contains(e))))banner=banner.parentElement;
 if(!safe(banner)||!banner.querySelector('img'))banner=all('.slideshow-container,.carousel,.uk-slideshow,[class*="banner" i],[id*="banner" i]',root).find(e=>safe(e)&&e.querySelector('img'));
 if(!safe(banner))return;
 const dots=banner.nextElementSibling;
 if(safe(dots)&&!dots.textContent.trim()&&dots.querySelector('.dot,.uk-dotnav'))dots.dataset.qkBanner='';
 while(safe(banner.parentElement)&&banner.parentElement.children.length===1)banner=banner.parentElement;
 banner.dataset.qkBanner='';
}
listen(window,'resize',schedule);
let timer;
function schedule(){
 if(timer)return;
 timer=setTimeout(()=>{timer=0;render()},160);
}
const observer=new MutationObserver(()=>{
 if(!home()&&!document.body.classList.contains('qk-clean'))return;
 // Monte a linha antes da pintura inicial. Mantenha a atualização pesada agrupada.
 if(home()&&!document.querySelector('#page_content .qm-day + .qe-head')){
   const root=document.querySelector('#page_content');
   const sale=root&&all(cardSelector,root).find(e=>e.textContent.length<250&&/Vendas de hoje/i.test(e.textContent)&&!e.closest('.uk-modal,[role=dialog]'));
   if(summarySlot(sale))document.body.classList.add('qk-clean');
 }
 schedule();
});
observer.observe(document.body,{childList:true,subtree:true,characterData:true});
listen(window,'pageshow',render);
onExit(()=>{observer.disconnect();clearTimeout(timer);document.body.classList.remove('qk-clean')});
render();

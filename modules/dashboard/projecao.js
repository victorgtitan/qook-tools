function details(item,origin){
 const dlg=document.createElement('dialog');dlg.className='qm-pay-detail';
 const add=(parent,tag,t)=>{const el=document.createElement(tag);el.textContent=t;parent.append(el);return el};
 const closeBtn=add(dlg,'button','×');closeBtn.setAttribute('aria-label','Fechar');closeBtn.onclick=()=>dlg.close();
 dlg.setAttribute('aria-label','Pagamentos em '+item.data.id);
 const money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 add(dlg,'header',item.data.id+' · Mês de referência');
 add(dlg,'p',money(item.value));
 add(dlg,'small',item.parts.length?'Participação de cada modalidade no grupo':'Nenhum pagamento neste grupo.');
const context=document.querySelector('#qm-forecast')?._dash;
if(context){const prev=context.ledger.map(l=>l.months[1]?.pay),v=sumAll(prev.map(m=>m?.[item.data.id])),s=sumAll(prev.map(m=>m?.total)),cur=context.read?.pay?.total;
if(v!=null&&s>0&&cur>0)add(dlg,'small','Mês anterior · '+qxPercent(v,s)+'   /   Variação '+((item.value/cur-v/s)*100).toLocaleString('pt-BR',{maximumFractionDigits:2,signDisplay:'exceptZero'})+' p.p.')}
 for(const part of item.parts){
 const r=add(dlg,'section','');
 add(r,'span',String(part.data.id));add(r,'b',money(part.value));add(r,'strong',(part.value/item.value).toLocaleString('pt-BR',{style:'percent',minimumFractionDigits:1}));
 }
 dlg.addEventListener('close',()=>{dlg.remove();if(origin.isConnected)origin.focus({preventScroll:true})});
 dlg.onclick=e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}};
 onExit(()=>dlg.remove()); document.body.append(dlg);dlg.showModal();
}
function cmc(){
 for(const h of document.querySelectorAll('#page_content .md-card-toolbar-heading-text')){
 if(!/^Vendas\s*x\s*Compras? no m[eê]s/i.test(h.textContent.trim()))continue;
 h.dataset.qkTitle='CMC - '+h.textContent.trim().replace(/Compra no/i,'Compras no');
 const card=h.closest('[data-qk-card]');if(!card)continue;
 const chart=card.querySelector('svg .c3-chart-bars')?.closest('svg');
 let box=card.querySelector('.qm-cmc');
 if(!chart){box?.remove();continue}
 const bars=[...chart.querySelectorAll('path.c3-bar')].map(p=>p.__data__);
 const labels=[...chart.querySelectorAll('.c3-legend-item text')].map(t=>t.textContent);
 const value=re=>{const found=bars.filter(d=>d&&re.test(d.id));if(found.length===1)return found[0].value;
 return bars.length===3&&labels.length===3?bars[labels.findIndex(t=>re.test(t))]?.value:null};
 const sales=value(/venda/i),cost=value(/compra/i),profit=value(/diferen|lucro/i);
 if(![sales,cost,profit].every(Number.isFinite)||Math.abs(sales-cost-profit)>.05){box?.remove();continue}
 const key=[sales,cost,profit].join('/');
 if(box?.dataset.key===key)continue;
 if(!box){box=document.createElement('section');box.className='qm-cmc';chart.parentElement.before(box)}
 box.replaceChildren();box.dataset.key=key;
 for(const [label,amount] of [['COMPRAS',cost],['LUCRO BRUTO EST.',profit],['VENDAS',sales]])qxNode(qxNode(box,'span',label),'b',qxMoney(amount));
 for(const [name,n] of [['CMC %',cost],['LUCRO BRUTO EST. %',profit]]){
 const el=document.createElement('span'),v=document.createElement('b');
 el.title=n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+' ÷ '+sales.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 v.textContent=sales?(n/sales).toLocaleString('pt-BR',{style:'percent',minimumFractionDigits:2}):'—';
 el.append(name,v);box.append(el);
 }
 if(sales>0&&cost>=0&&profit>=0){const rail=qxNode(box,"div");rail.style.cssText="height:8px;flex-basis:100%;border-radius:8px;background:linear-gradient(to right,#b38b55 "+cost/sales*100+"%,#176653 "+cost/sales*100+"%)";rail.title="Compras e diferença sobre as vendas";}
 qxNode(box,"small","Lucro bruto estimado = vendas − compras, sem ajuste de estoque. CMC = compras ÷ vendas.");
 for(const label of chart.querySelectorAll(".c3-legend-item text,.c3-axis-x text"))if(/^lucro$/i.test(label.textContent.trim()))label.textContent="Diferença";
 }
}
function paymentGroups(source){const parts=new Map();
 const map=new Map(['Crédito','Débito','Pix','Dinheiro','Outros'].map(k=>[k,0]));
 for(const d of source){
 const name=String(d.data.id).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ');
 const type=/\bPIX\b/.test(name)?'Pix':/\bDINHEIRO\b/.test(name)?'Dinheiro':/\b(?:VOUCHER|VALE|CREDITO LOJA|CREDITO DE CLIENTE)\b/.test(name)?'Outros':/\bCREDITO\b/.test(name)?'Crédito':/\bDEBITO\b/.test(name)?'Débito':'Outros';
 map.set(type,map.get(type)+d.value);if(!parts.has(type))parts.set(type,[]);parts.get(type).push(d);
 }
 return [...map].map(([id,value])=>({data:{id},value,parts:parts.get(id)||[]})).sort((a,b)=>b.value-a.value);
}

const months='janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');


let offset=0,busy=false;
function calendar(){
 const picker=document.querySelector('.uk-datepicker');
 if(!picker?.offsetWidth||!document.body.classList.contains('qk-clean')){offset=0;return}
 if(busy)return;
 const input=document.querySelector('.qm-day input')||[...document.querySelectorAll('#page_content input')].find(el=>/^\d\d\/\d\d\/\d{4}$/.test(el.value));
 if(!input)return;
 const now=new Date(),format=date=>date.toLocaleDateString('pt-BR');
 const current=new Date(now.getFullYear(),now.getMonth()+offset,1,12);
 const pair=[new Date(current.getFullYear(),current.getMonth()-1,1,12),current];
 const key=format(current)+input.value;
 const prev=picker.querySelector('.qm-six');
 if(prev?.dataset.key===key)return;
 prev?.remove();
 function nativeMonth(){
 const h=picker.querySelector('.uk-datepicker-heading'),sel=h?.querySelectorAll('select');
 if(sel?.length>=2)return Number(sel[1].value)*12+sel[0].selectedIndex;
 const text=h?.textContent.toLowerCase()||'';
 return Number(text.match(/\d{4}/)?.[0])*12+months.findIndex(t=>text.includes(t));
 }
 function choose(date){
 const target=date.getFullYear()*12+date.getMonth();
 busy=true;
 function step(){
 const diff=target-nativeMonth();
 if(!Number.isFinite(diff)||Math.abs(diff)>120){busy=false;return}
 if(diff){
 const arrow=picker.querySelector(diff<0?'.uk-datepicker-previous':'.uk-datepicker-next');
 const before=nativeMonth();arrow?.click();
 if(nativeMonth()===before){busy=false;return}
 requestAnimationFrame(step);return;
 }
 const day=[...picker.querySelectorAll('table td a:not(.uk-datepicker-table-muted)')].find(el=>Number(el.textContent)===date.getDate());
 busy=false;offset=0;day?.click();
 }
 step();
 }
 const pane=document.createElement('div');pane.className='qm-six';pane.dataset.key=key;
 const node=(tag,t,parent)=>{const n=document.createElement(tag);n.textContent=t;parent.append(n);return n};
 const button=(parent,t,label,fn)=>{const n=node('button',t,parent);n.type='button';n.setAttribute('aria-label',label);n.onclick=e=>{e.preventDefault();e.stopPropagation();fn()};return n};
 const wrap=node('div','',pane);wrap.className='qm-months';
 const weekdays=['DOM','SEG','TER','QUA','QUI','SEX','SÁB'];
 const start=[0,1,6,2,5,3,4].find(w=>pair.every(m=>(m.getDay()-w+7)%7+new Date(m.getFullYear(),m.getMonth()+1,0).getDate()<=35));
 for(const m of pair){
 const col=node('article','',wrap);
 node('header',months[m.getMonth()]+' '+m.getFullYear(),col);
 const grid=node('section','',col);
 for(let j=0;j<7;j++)node('small',weekdays[(start+j)%7],grid);
 const gap=(m.getDay()-start+7)%7;
 for(let i=0;i<35;i++){
 const date=new Date(m.getFullYear(),m.getMonth(),1+i-gap,12);
 const day=button(grid,date.getDate(),format(date),()=>choose(date));
 day.title=format(date);
 if(date.getMonth()!==m.getMonth()){day.className='qm-old';day.tabIndex=-1}
 else{day.setAttribute('aria-pressed',String(format(date)===input.value));if(format(date)===format(now))day.setAttribute('aria-current','date')}
 }
 }
 const foot=node('footer','',pane);
 button(foot,'‹ Anterior','Mês anterior',()=>{offset--;calendar()});
 button(foot,'Hoje','Selecionar hoje',()=>choose(now));
 button(foot,'Próximo ›','Mês seguinte',()=>{offset++;calendar()});
 picker.classList.add('qm-weeks');picker.append(pane);
 if(picker.getBoundingClientRect().right>innerWidth-8)picker.style.left=Math.max(6,innerWidth-picker.offsetWidth-18)+'px';
}
listen(document,'click',()=>requestAnimationFrame(calendar),true);
listen(document,'focusin',()=>requestAnimationFrame(calendar),true);
every(calendar,250);
function palette(){
 for(const icon of document.querySelectorAll('#page_content canvas,#page_content .peity,#page_content .md-card-content img,#page_content svg:not(.c3 svg)')){
 if(icon.clientWidth>100||icon.clientHeight>85||!icon.closest('[data-qk-card]')||! /clientes registrados/i.test(icon.closest('[data-qk-card]').textContent))continue;
 icon.style.setProperty('filter','brightness(0) saturate(100%) invert(38%) sepia(34%) saturate(920%) hue-rotate(118deg) brightness(94%)','important');
 }
 for(const h of document.querySelectorAll('#page_content .md-card-toolbar-heading-text')){
 const card=h.closest('[data-qk-card]');
 if(!card)continue;
 if(/portaria/i.test(h.textContent)){
 card.setAttribute('data-qm-door','');
 for(const icon of card.querySelectorAll('canvas,img,svg,.peity,.uk-float-right,.md-card-icon')){
 if(icon.clientWidth>110||icon.clientHeight>100||icon.closest('.md-card-toolbar'))continue;
 icon.style.setProperty('filter','brightness(0) saturate(100%) invert(38%) sepia(34%) saturate(920%) hue-rotate(118deg) brightness(94%)','important');
 }
 continue;
}
 if(!/vendas?\s|compra no/i.test(h.textContent))continue;
 const svg=card.querySelector('svg:has(.c3-chart-bars,.c3-chart-lines)');
 if(!svg||svg.querySelector('.qk-hole'))continue;
 const labels=[...svg.querySelectorAll('.c3-legend-item text')].map(t=>t.textContent);
 const color=id=>{const i=labels.indexOf(id),name=String(id);
 if(/compra/i.test(name))return '#b38b55';
 if(/lucro|diferen/i.test(name))return '#24292b';
 if(/cliente|quantidade/i.test(name))return '#191e21';
 if(/vendas? no dia/i.test(name))return '#243431';
 return ['#328e78','#353b3c','#9a7961','#618c84'][Math.max(i,0)%4]};
 const paint=(el,col,fill,stroke)=>{
 if(!el)return;
 if(fill)el.style.setProperty('fill',col,'important');
 if(stroke)el.style.setProperty('stroke',col,'important');
 };
 for(const p of svg.querySelectorAll('path.c3-bar,path.c3-line,.c3-circle,path.c3-area')){
 const d=p.__data__,id=d?.id??d?.[0]?.id??p.closest('.c3-target')?.__data__?.id;
 paint(p,color(id),!p.classList.contains('c3-line'),!p.classList.contains('c3-area'));
 }
 for(const g of svg.querySelectorAll('.c3-legend-item')){
 const tile=g.querySelector('.c3-legend-item-tile')||g.querySelector('line,rect:not(.c3-legend-item-event)');paint(tile,color(g.querySelector('text')?.textContent),true,true);
 }
 }
}
function qWeight(cut){return cut<14?.75:cut<16?0:cut<20?.5:cut<22?.75:.25}
function qProjection(rows,cut){
 const sum=(list,k)=>list.reduce((a,r)=>a+r[k],0);
 const closed=rows.filter(r=>r.h<cut),actual=sum(closed,'v'),base=sum(closed,'m');
 const factor=base>0?actual/base:null;
 const values=rows.map(r=>r.h<cut?r.v:Math.max(r.m*(cut<14?1:(factor??1)),r.h===cut?r.v:0));
 return {actual,base,factor,values,total:values.reduce((a,b)=>a+b,0)};
}
const stores=new Map(),jobs=new Map();
const cleanName=a=>(a?.textContent||'').replace(/[\ue000-\uf8ff]/g,'').trim().replace(/\s+/g,' ').toUpperCase();
function choicesQ(doc){
 const all=[...doc.querySelectorAll('#page_content a')].find(a=>/TODAS AS FILIAIS$/.test(cleanName(a)));
 const links=[...(all?.closest('ul')?.querySelectorAll('li > a')||[])];
 const apply=[...(all?.closest("ul")?.querySelectorAll("a")||[])].find(a=>cleanName(a)==='APLICAR');
 const options=links.filter(a=>a!==all&&a!==apply&&cleanName(a));
 const checked=a=>{
 const input=a.querySelector('input[type=checkbox]');if(input)return input.checked;
 const aria=a.querySelector('[aria-checked]')||a.closest('[aria-checked]');if(aria)return aria.getAttribute('aria-checked')==='true';
 const mark=a.querySelector('.icheckbox_md,.uk-checkbox,.icheckbox');if(mark)return mark.classList.contains('checked');
 const icon=a.querySelector('i,.material-icons');
 if(icon&&/[\ue5ca\ue834]|^check$/.test(icon.textContent.trim())){const css=doc.defaultView.getComputedStyle(icon);return css.visibility!=='hidden'&&css.display!=='none'&&css.opacity!=='0'}
 return /[\ue5ca\ue834]/.test(a.textContent)
 };
 return {options,apply,names:options.filter(checked).map(cleanName).sort()};
}
let committed=null,revision=0;
listen(document,'click',e=>{
 if(e.target.closest?.('[data-qk-apply]')){
 committed=choicesQ(document).names;revision++;
 for(const j of [...jobs.values()])j.stop();
 }
},true);
const storeKey=(scope,name,date)=>JSON.stringify([scope,name,date]);
function loadStore(scope,name,dates,monthly=false){
 if(signal.aborted||!onHome())return;
 const cache=monthly?qxMonths:stores;
 const id=JSON.stringify([scope,name]);
 if(jobs.has(id)||jobs.size>=1||!dates.length)return;
 const frame=document.createElement('iframe');
 frame.style.cssText='position:fixed;left:0;top:0;opacity:0.001;z-index:1;width:1350px;height:1000px;border:0;pointer-events:none';
 frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');frame.src=location.href;
 let ticks=0,hold=0,dirty=false,last='',same=0,requested='',initial='',opened=false;
 const stop=()=>{clearInterval(timer);frame.remove();jobs.delete(id)};
 const timer=setInterval(()=>{
 if(!document.querySelector('#qm-forecast'))return stop();
 if(++ticks>165){cache.set(storeKey(scope,name,dates[0]),{failed:true,at:Date.now()});return stop()}
 try{
 const doc=frame.contentDocument;
 const input=[...doc.querySelectorAll('#page_content input')].find(e=>/^\d\d\/\d\d\/\d{4}$/.test(e.value));
 const title=[...doc.querySelectorAll('#page_content .md-card-toolbar-heading-text')].find(t=>/Vendas por hora/i.test(t.textContent));
 const chart=title?.closest('.md-card')?.querySelector('svg:has(.c3-chart-bars)');
 if(!input||!chart||ticks<hold)return;
 if(!opened){const btn=[...doc.querySelectorAll('#page_content button')].find(b=>/filiais/i.test(b.textContent));if(btn){btn.click();opened=true;return}}
 const {options,apply,names}=choicesQ(doc);
 const wanted=options.find(a=>cleanName(a)===name);
 if(!wanted||!apply)return;
 if(names.length!==1||names[0]!==name){
 if(requested)return;
 const toggle=!names.includes(name)?wanted:options.find(a=>cleanName(a)!==name&&names.includes(cleanName(a)));
 if(toggle){(toggle.querySelector('.iCheck-helper,ins,input[type=checkbox],label,.icheckbox_md')||toggle.querySelector("span,div,i")||toggle).click();dirty=true;hold=ticks+2}
 return;
 }
 if(dirty){dirty=false;apply.click();hold=ticks+7;return}
 const bars=[...chart.querySelectorAll('path.c3-bar')].map(p=>p.__data__).filter(Boolean);
 const hours=[...new Set([...chart.querySelectorAll('.c3-axis-x .tick text')].map(t=>parseInt(t.textContent,10)))];
 const v=bars.filter(d=>/vendas? no dia/i.test(d.id)),m=bars.filter(d=>/vendas? no ano/i.test(d.id));
 if(!v.length||v.length!==hours.length||m.length!==v.length)return;
 const data=hours.map((h,i)=>({h,v:v[i].value,m:m[i].value}));
 if(data.some(r=>![r.h,r.v,r.m].every(Number.isFinite)))return;
 const target=dates[0],month=qxReadMonth(doc,input.value,data.reduce((s,r)=>s+r.v,0));
 const sig=JSON.stringify(data);
 if(input.value!==target){
 if(requested===target)return;
 initial=sig;requested=target;input.value=target;
 input.dispatchEvent(new frame.contentWindow.Event('change',{bubbles:true}));
 input.dispatchEvent(new frame.contentWindow.Event('blur'));hold=ticks+4;return;
 }
 if(sig===initial||monthly&&!month?.daily)return;
 const stable=JSON.stringify([sig,month?.amount]);if(last!==stable){last=stable;same=0;return}
 if(++same<(monthly?5:3))return;
 if(month?.daily)qxMonths.set(storeKey(scope,name,target),{...month,at:Date.now()});
 if(!monthly||!stores.get(storeKey(scope,name,target))?.data)stores.set(storeKey(scope,name,target),{data,at:Date.now()});
 dates.shift();if(!dates.length)return stop();
 same=0;last='';requested='';ticks=0;
 }catch{}
 },400);
 jobs.set(id,{stop});document.body.append(frame);
}
function projectStore(rows,history,cut,past){
 const map=new Map((history||[]).map(r=>[r.h,r.v]));
 const paired=rows.some(r=>map.get(r.h)>0),w=paired?qWeight(cut):0;
 const adjusted=rows.map(r=>({...r,m:map.has(r.h)?r.m*(1-w)+map.get(r.h)*w:r.m}));
 const p=qProjection(past?adjusted.map(r=>r.h>=cut?{...r,v:0}:r):adjusted,cut);
 // Round each branch's cumulative path before combining branches.
 let running=0,prior=0;
 const values=p.values.map(v=>{
 running+=v;
 const cents=Math.round(running*100),delta=cents-prior;
 prior=cents;return delta/100
 });
 return {...p,values,adjusted,paired,map,total:prior/100};
}
function qRunning(card,svg,rows,day,today,hour){
 let bar=card.querySelector('.qhr-totals');
 const id=JSON.stringify([day,today,hour,rows]);
 if(bar?._id===id&&bar._svg===svg)return;
 bar?.remove();
 const now=new Date(),live=day===today,minute=now.getMinutes();
 const fmt=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
 const money=n=>fmt.format(n/100),pad=n=>String(n).padStart(2,'0');
 const time=live?pad(hour)+':'+pad(minute):'23:59';
 let v=0,m=0;
 const totals=rows.map(r=>{
 const future=live&&r.h>hour,partial=live&&r.h===hour;
 const sale=Math.round(r.v*100),mean=Math.round(r.m*100*(partial?minute/60:1));
 v+=sale;m+=mean;
 return {h:r.h,future,partial,sale:future?'—':money(sale),mean:money(mean),v:future?'—':money(v),m:money(m+(future?Math.round((rows.find(x=>x.h===hour)?.m||0)*100*(1-minute/60)):0))};
 });
 const last=totals.filter(t=>!t.future).pop();
 bar=document.createElement('div');bar.className='qhr-totals';bar._id=id;bar._svg=svg;
 bar.innerHTML='<b>Até '+time+'</b><div>Vendas acumuladas<strong>'+(last?.v||money(0))+'</strong></div><div>Média anual acumulada<strong>'+(last?.m||money(0))+'</strong></div><small>'+(live?'Leitura do gráfico · média proporcional aos minutos':'Fechamento do dia')+'</small>';
 const toolbar=card.querySelector('.md-card-toolbar');
 if(toolbar)toolbar.after(bar);else card.prepend(bar);
 const tip=document.createElement('div');tip.className='qhr-tip';tip.hidden=true;tip.setAttribute('role','tooltip');bar.append(tip);
 if(!svg._qhrBound){
 svg._qhrBound=true;
 svg.addEventListener('pointermove',e=>svg._qhrHover?.(e),{passive:true});
 svg.addEventListener('pointerleave',()=>svg._qhrHide?.());
 }
 svg._qhrHide=()=>{tip.hidden=true};
 svg._qhrHover=e=>{
 const rects=[...svg.querySelectorAll('.c3-event-rects rect.c3-event-rect')];
 const index=rects.findIndex(el=>{const r=el.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<r.right&&e.clientY>=r.top&&e.clientY<=r.bottom});
 const i=rects.length===rows.length?index:rows.findIndex(r=>r.h===parseInt(card.querySelector('.c3-tooltip th')?.textContent,10));
 const t=totals[i];if(!t){tip.hidden=true;return}
 if(tip.dataset.idx!==String(i)){
 tip.dataset.idx=i;
 const clients=[...svg.querySelectorAll('.c3-circle')].map(p=>p.__data__).find(d=>d?.index===i&&/cliente/i.test(d.id));
 tip.innerHTML='<header>'+pad(t.h)+':00 – '+(t.partial?time:pad(t.h)+':59')+(t.partial?' · Parcial':t.future?' · Horário futuro':'')+'</header><div><span></span><span>Na hora</span><span>Acumulado</span><span>Vendas</span><b>'+t.sale+'</b><b>'+t.v+'</b><span>Média anual</span><b>'+t.mean+'</b><b>'+t.m+'</b></div>'+(Number.isFinite(clients?.value)?'<footer>Média de clientes na hora · '+clients.value.toLocaleString('pt-BR',{maximumFractionDigits:2})+'</footer>':'');
 }
 tip.hidden=false;
 const w=tip.offsetWidth,h=tip.offsetHeight;
 tip.style.left=Math.max(6,e.clientX+w+24>innerWidth?e.clientX-w-14:e.clientX+14)+'px';
 tip.style.top=Math.max(6,Math.min(innerHeight-h-10,e.clientY-h/2))+'px';
 };
}

function qForecast(){
 const root=document.querySelector('#page_content');
 const h=[...document.querySelectorAll('#page_content .md-card-toolbar-heading-text')].find(t=>/Vendas por hora/i.test(t.textContent.trim()));
 const card=h?.closest('[data-qk-card]'),svg=card?.querySelector('svg:has(.c3-chart-bars)');
 let box=root?.querySelector('#qm-forecast');
 const date=[...document.querySelectorAll('#page_content input')].find(el=>/^\d{2}\/\d{2}\/\d{4}$/.test(el.value))?.value?.match(/^(\d\d)\/(\d\d)\/(\d{4})$/);
 if(!svg||!date){root?.querySelector('.qe-head')?.remove();box?.remove();root?.querySelector('.qhr-totals')?.remove();return}
 const day=+date[3]*10000+ +date[2]*100+ +date[1],now=new Date(),today=now.getFullYear()*10000+(now.getMonth()+1)*100+now.getDate();
 const bars=[...svg.querySelectorAll('path.c3-bar')].map(p=>p.__data__).filter(Boolean);
 const slots=[...new Set([...svg.querySelectorAll('.c3-axis-x .tick text')].map(t=>parseInt(t.textContent,10)))];
 const avg=bars.filter(d=>/vendas? no ano/i.test(d.id)),sales=bars.filter(d=>/vendas? no dia/i.test(d.id));
 const rows=avg.map((d,i)=>({h:slots[i],m:d.value,v:sales[i]?.value??0}));
 if(!rows.length||rows.length!==slots.length||sales.length!==rows.length||rows.some((r,i)=>!Number.isFinite(r.m)||!Number.isFinite(r.v)||!(r.h>=0&&r.h<24)||i&&r.h<=rows[i-1].h)||day>today){box?.remove();card.querySelector('.qhr-totals')?.remove();return}
 qRunning(card,svg,rows,day,today,now.getHours());
 if(!box){box=document.createElement('section');box.id='qm-forecast';card.after(box)}
 const past=day<today;
 const cut=past?(box.dataset.day===String(day)?Number(box.querySelector('select')?.value):rows[Math.floor(rows.length*.6)].h):now.getHours();
 const target=new Date(+date[3],+date[2]-1,+date[1]-7,12).toLocaleDateString('pt-BR');
 const branch=document.querySelector('[data-qk-welcome] ul:nth-of-type(2)')?.textContent.replace(/\s/g,'')||[...document.querySelectorAll('[data-qk-welcome] ul')][1]?.textContent.replace(/\s/g,'')||'';
 const scope=identity()+'|'+branch+'|'+(document.querySelector('#header_main [title="Empresa"]')?.textContent||'');
 const list=choicesQ(document);
 const names=committed?.length?committed:list.names.length?list.names:['Unidade atual'];
 const weight=qWeight(cut),money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const snapshot=JSON.stringify([scope,revision,names,date[0],rows]);
 const pending=msg=>{if(box.dataset.key!==msg){box.dataset.key=msg;box.removeAttribute('data-day');box.textContent=msg}};
 if(box._snapshot!==snapshot){root.querySelectorAll('#qx-month-plan,#qx-quarter,.qe-head').forEach(e=>e.remove());box._dash=null;box._snapshot=snapshot;box._since=Date.now();pending('Conferindo vendas por filial…');return}
 if(Date.now()-box._since<1300)return;
 const sumRows=rows.reduce((n,r)=>n+r.v,0);
 const shown=root.querySelector('[data-qk-card="sales"]')?.textContent.match(/R\$\s*([\d.]+,\d{2})/);
 const confirmed=Number(shown?.[1].replace(/\./g,'').replace(',','.'));
 if(Number.isFinite(confirmed)&&Math.abs(confirmed-sumRows)>.05)return pending('Aguardando a atualização das vendas por hora.');
 const parts=[];
 for(const name of names){
 const own=storeKey(scope,name,date[0]),wk=storeKey(scope,name,target);

 if(names.length===1){
 stores.set(own,{data:rows,at:Date.now()});
 if(!qxMonths.has(own)||qxMonths.get(own)?.sales!==sumRows){
 const m=qxReadMonth(document,date[0],sumRows);if(m?.daily)qxMonths.set(own,{...m,at:Date.now()})
 }
 }
 const need=[];
 for(const d of [date[0],...(weight?[target]:[])]){
 const k=storeKey(scope,name,d),entry=stores.get(k);
 if(entry?.failed&&Date.now()-entry.at>120000)stores.delete(k);
 if(!stores.has(k))need.push(d);
 }
 if(need.length&&list.options.length)loadStore(scope,name,need);
 const item=stores.get(own),hist=stores.get(wk);
 if(!item?.data){if(item?.failed)return pending('Sem dados individuais de '+name+'. Abra essa filial em “Só esta” e depois selecione as lojas novamente.');continue}
 const p=projectStore(item.data,hist?.data,cut,past);
 parts.push({...p,name,source:item.data,loading:!!weight&&!hist});
 }
 if(parts.length!==names.length)return pending('Consultando vendas por filial · '+parts.length+' de '+names.length);
if(!past&&names.length>1&&Math.abs(parts.reduce((t,p)=>t+p.source.reduce((s,r)=>s+r.v,0),0)-sumRows)>.05&&box._lag!==snapshot){box._lag=snapshot;for(const name of names){const k=storeKey(scope,name,date[0]);if(Date.now()-(stores.get(k)?.at||0)>90000){stores.delete(k);qxMonths.delete(k)}}if(names.some(n=>!stores.has(storeKey(scope,n,date[0]))))return pending('Sincronizando horários das filiais…')}
 const sum=fn=>parts.reduce((s,p)=>s+fn(p),0);
 const at=(p,h)=>p.adjusted.findIndex(r=>r.h===h);
 const mismatch=rows.some(r=>(past||r.h<cut)&&Math.abs(r.v-sum(p=>p.source.find(x=>x.h===r.h)?.v||0))>.05);
 if(mismatch){
 if(box._retry!==snapshot){box._retry=snapshot;for(const name of names)stores.delete(storeKey(scope,name,date[0]));return pending('Atualizando vendas individuais…')}
 return pending('Os valores das lojas ainda não conferem com o painel. Atualize as vendas por hora para recalcular.');
 }
 const adjusted=rows.map(r=>({...r,m:sum(p=>p.adjusted[at(p,r.h)]?.m||0)}));
 const values=rows.map(r=>sum(p=>p.values[at(p,r.h)]||0));
 const total= Math.round(sum(p=>Math.round(p.total*100)))/100,actual=sum(p=>p.actual),base=sum(p=>p.base),factor=base>0?actual/base:null;
 const paired=parts.every(p=>p.paired),map=new Map(rows.map(r=>[r.h,sum(p=>p.map.get(r.h)||0)]));
 const note='Modelo dinâmico · '+parts.map(p=>p.name+' '+money(p.total)+' ('+(p.loading?'consultando histórico, provisório':p.paired&&weight?(1-weight)*100+'% anual + '+weight*100+'% de '+target:'100% anual')+')').join(' + ')+(parts.length>1?' · Projeções calculadas separadamente e somadas.':'');
 const key=JSON.stringify([day,cut,rows,past,note,values,adjusted,parts.map(p=>[p.actual,p.base,[...p.map]])]);if(box.dataset.key===key)return;
 box.dataset.key=key;box.dataset.day=day;
 const hour=n=>String(n).padStart(2,'0')+'h';
 const peak=Math.max(...values,...adjusted.map(r=>r.m),1);
 const step=10**Math.floor(Math.log10(peak/4)),max=4*Math.ceil(peak/4/step)*step;
 const pct=n=>Math.max(0,n/max*100)+'%';
 const change=factor===null?'Sem base':(factor-1).toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'});
 const final=rows.reduce((a,r)=>a+r.v,0);
 const info=past?'Simulação de '+date[0]+' · Fechamento real '+money(final):'Atualizado com as horas encerradas até '+hour(cut);
 box.innerHTML='<div class="qf-top"><div><b>Projeção de faturamento por hora</b><div>'+info+'</div></div>'+
 (past?'<label>Simular às <select>'+rows.map(r=>'<option value="'+r.h+'" '+(cut===r.h?'selected':'')+'>'+hour(r.h)+'</option>').join('')+'</select></label>':'')+'</div>'+
 '<div class="qf-kpis">'+[['Estimativa do dia',money(total)],['Horas encerradas',money(actual)],['Base nas mesmas horas',money(base)],['Variação sobre a base',change]].map(([l,v])=>'<div>'+l+'<strong>'+v+'</strong></div>').join('')+'</div>'+
 '<div class="qf-scroll"><div class="qf-plot" style="min-width:'+rows.length*42+'px">'+
 [0,1,2,3,4].map(i=>'<div class="qf-rule" style="bottom:'+i*25+'%"><span>'+Math.round(max*i/4).toLocaleString('pt-BR')+'</span></div>').join('')+
 rows.map((r,i)=>'<div class="qf-slot" tabindex="0" data-i="'+i+'" aria-label="'+hour(r.h)+' '+money(values[i])+'"><i style="height:'+pct(values[i])+';background:'+(r.h<cut?'#24292b':'#328e78')+'"></i><em style="bottom:'+pct(adjusted[i].m)+'"></em><span>'+hour(r.h)+'</span></div>').join('')+'</div></div>'+
 '<div class="qf-key"><span>Realizado</span><span>Estimativa</span><span>Base horária</span><output></output></div>'+
 '<div class="qf-note">'+note.replaceAll('&','&amp;').replaceAll('<','&lt;')+' · '+(cut<14?'Até 13h59, soma as vendas encerradas à previsão das horas restantes sem extrapolar a manhã.':factor===null?'Sem base encerrada para ajustar o ritmo.':'As horas restantes seguem a proporção entre vendas e base das horas encerradas.')+'</div>';
 qxExecutive(box,parts,scope,date[0],cut,total,actual,base,rows,values,adjusted,map,paired,past);
 const select=box.querySelector('select');if(select)select.onchange=()=>{qForecast();box.querySelector('select')?.focus()};
}

const qxMoney=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const qxPercent=(a,b)=>b>0?(a/b).toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:1,minimumFractionDigits:1}):'—';
const qxDiff=(a,b)=>b>0?(a/b-1).toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'}):'—';

function qxSeries(rows,values,adjusted,map,acc){
 let v=0,b=0,w=0;
 return rows.map((r,i)=>{
 v+=values[i];b+=adjusted[i].m;w+=map.get(r.h)||0;
 return {h:r.h,v:acc?v:values[i],b:acc?b:adjusted[i].m,w:acc?w:map.get(r.h)||0,running:v}
 })
}
function qxGraph(box,rows,values,adjusted,map,cut,paired){
 const plot=box.querySelector('.qf-plot'),key=box.querySelector('.qf-key'),out=key.querySelector('output');
 const actions=qxNode(box.querySelector('.qf-top'),'div',null,'qx-actions');
 const buttons=['Por hora','Acumulado'].map(t=>qxNode(actions,'button',t));
 buttons.forEach((b,i)=>{b.type='button';b.onclick=()=>{box._acc=!!i;draw()}});
 if(paired)out.before(Object.assign(document.createElement('span'),{textContent:'Semana anterior'}));
 function draw(){
 box.querySelector('.qx-hour-tip')?.remove();const acc=!!box._acc,series=qxSeries(rows,values,adjusted,map,acc).filter((v,i)=>rows[i].v>0||v.w>1||adjusted[i].m>=1||rows[i].h>=10&&rows[i].h<24),n=series.length;
if(!n)return;
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(!!i===acc)));
 const peak=Math.max(1,...series.flatMap(r=>[r.v,r.b,paired?r.w:0]));
 const step=10**Math.floor(Math.log10(peak/4)),max=4*Math.ceil(peak/4/step)*step;
 plot.querySelectorAll('.qf-rule span').forEach((e,i)=>e.textContent=Math.round(max*i/4).toLocaleString('pt-BR'));
 plot.querySelector('.qx-line')?.remove();
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('class','qx-line');svg.setAttribute('viewBox','0 0 1000 240');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');plot.append(svg);
 function line(points,color,dash,width){
 const p=document.createElementNS(svg.namespaceURI,'polyline');
 p.setAttribute('points',points.join(' '));p.setAttribute('fill','none');p.setAttribute('stroke',color);p.setAttribute('stroke-width',width);p.setAttribute('vector-effect','non-scaling-stroke');if(dash)p.setAttribute('stroke-dasharray',dash);svg.append(p)
 }
 const pts=k=>series.map((r,i)=>1000*(i+.5)/n+','+(240-240*r[k]/max));
 const end=series.filter(r=>r.h<cut).length;
 if(end&&end<n)line([1000*end/n+',0',1000*end/n+',240'],'#839b93','3 5',1);
 if(paired)line(pts('w'),'#788b86','5 5',2);
 line(pts('b'),'#a47739','3 5',2);
 if(acc){line(pts('v').slice(0,end),'#243431','',3.5);line(pts('v').slice(Math.max(0,end-1)),'#328e78','8 4',3.5)}
 plot.querySelectorAll('.qf-slot').forEach((el,i)=>{
const r=series.find(x=>x.h===rows[i].h);el.style.display=r?'':'none';if(!r)return;const bar=el.querySelector('i');
 bar.style.display=acc?'none':'';bar.style.height=100*r.v/max+'%';
 const description=r.h+'h · '+(r.h<cut?'Realizado ':'Estimativa ')+qxMoney(r.v)+' · Base '+qxMoney(r.b)+(paired?' · Semana anterior '+qxMoney(r.w):'')+(!acc?' · Acumulado '+qxMoney(r.running):'');
 el.setAttribute('aria-label',description);
 const showTip=()=>{
 const tip=box.querySelector('.qx-hour-tip')||qxNode(box,'div',null,'qx-hour-tip');
 tip.setAttribute('role','tooltip');tip.replaceChildren();tip.hidden=false;
 const parts=description.split(' · ');qxNode(tip,'strong',parts.shift());
 parts.forEach(t=>qxNode(tip,'div',t));
 const rect=el.getBoundingClientRect(),ref=box.getBoundingClientRect();
 tip.style.left=Math.max(4,Math.min(ref.width-tip.offsetWidth-5,rect.left+rect.width/2-ref.left-tip.offsetWidth/2))+'px';
 tip.style.top=(rect.top-ref.top+(rect.top>tip.offsetHeight+65?-tip.offsetHeight-5:10))+'px'
 };
 const hide=()=>{const t=box.querySelector('.qx-hour-tip');if(t)t.hidden=true};
 el.onmouseenter=el.onfocus=el.onclick=showTip;el.onmouseleave=el.onblur=hide;
 el.onkeydown=e=>{if(e.key==='Escape')hide()};
 });
 }
 draw()
}
function qxDate(date,offset){
 const [d,m,y]=date.split('/').map(Number);
 return new Date(y,m-1,d-offset,12)
}
function qxHistory(parts,scope,date,cut){
 const days=[];
 for(let k=1;k<=35;k++){
 const dt=qxDate(date,k),label=dt.toLocaleDateString('pt-BR');
 const series=parts.map(p=>stores.get(storeKey(scope,p.name,label))?.data);
 if(series.every(Boolean))days.push({k,day:dt.getDay(),series})
 }
 const errors=[],sim=[];
 for(const d of days.filter(d=>d.k<=28)){
 const prev=days.find(p=>p.k===d.k+7);
 if(!prev||!d.series.every(s=>s.some(r=>r.h>=cut&&r.v>0)&&s.some(r=>r.h<cut&&r.v>0)))continue;
 const real=d.series.reduce((a,s)=>a+s.reduce((v,r)=>v+r.v,0),0);
 const est=d.series.reduce((a,s,i)=>a+projectStore(s,prev.series[i],cut,true).total,0);
 if(est>0&&real>0){errors.push(real/est);sim.push([pt(qxDate(date,d.k)),est,real])}
 }
 return {days:days.filter(d=>d.k<=28),sim,errors:errors.sort((a,b)=>a-b)}
}
function qxExplore(box,parts,scope,date,cut,total){
 const area=qxNode(box,'details'),summary=qxNode(area,'summary','Precisão histórica e movimento por hora · Faixa de projeção');
 const info=qxNode(area,'p','Consulta sob demanda das quatro semanas anteriores. Os dados ficam apenas nesta página.');
 const btn=qxNode(area,'button','Consultar histórico');btn.type='button';
 const body=qxNode(area,'div',null,'qx-table');
 const ref=JSON.stringify([scope,parts.map(p=>p.name),date,cut]);
 if(box._history!==ref){box._history=ref;box._ready=false}
 function render(){
 const {days,errors,sim}=qxHistory(parts,scope,date,cut);
 body.replaceChildren();
 info.textContent=days.length+' dias disponíveis nas últimas quatro semanas · Média das vendas por hora. Células vazias indicam ausência de dados.';
 if(!days.length)return;
const rates=[14,16,18,20,22].map(h=>{const sample=qxHistory(parts,scope,date,h).errors;return [h+'h',sample.length,sample.length?qxPercent(sample.reduce((s,v)=>s+Math.abs(1-1/v),0),sample.length):'—']});qxNode(body,'b','Precisão simulada · últimas quatro semanas');qxGrid(body,['Corte','Dias válidos','Erro absoluto médio (%)'],rates);
 const hours=[...new Set(days.flatMap(d=>d.series.flatMap(s=>s.map(r=>r.h))))].sort((a,b)=>a-b);
 const grid=[1,2,3,4,5,6,0].map(i=>hours.map(h=>{
 const samples=days.filter(d=>d.day===i).map(d=>d.series.map(s=>s.find(r=>r.h===h)?.v)).filter(s=>s.every(Number.isFinite));
 return samples.length?samples.reduce((a,s)=>a+s.reduce((x,y)=>x+y,0),0)/samples.length:null
 }));
 const highest=Math.max(1,...grid.flat().filter(Number.isFinite));
 const tip=qxNode(body,'p','Passe o mouse ou toque para consultar o valor.');
 const table=qxNode(body,'table',null,'qx-map'),head=table.createTHead().insertRow();
 for(const t of ['Dia',...hours.map(h=>h+'h')])qxNode(head,'th',t);
 const tbody=table.createTBody();
 grid.forEach((row,i)=>{
 const tr=tbody.insertRow(),label=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'][i];qxNode(tr,'th',label);
 row.forEach((v,j)=>{
 const cell=tr.insertCell();if(v===null)return;
 cell.style.setProperty('background','color-mix(in srgb,#176653 '+Math.round(100*v/highest)+'%,#edf4f1)','important');
 cell.tabIndex=0;cell.title=label+' · '+hours[j]+'h · '+qxMoney(v);cell.setAttribute('aria-label',cell.title);
 cell.onfocus=cell.onmouseenter=cell.onclick=()=>tip.textContent=cell.title
 })
 });
 if(sim.length){
 const detail=qxNode(body,'details');
 qxNode(detail,'summary','Precisão às '+cut+'h · erro percentual absoluto médio '+qxPercent(errors.reduce((a,r)=>a+Math.abs(1-1/r),0),errors.length)+' · '+sim.length+' de 28 dias');
 qxGrid(detail,['Data','Simulado','Real','Desvio'],sim.map(([d,e,r])=>[d,fmtCash(e),fmtCash(r),qxDiff(e,r)]));
 qxNode(detail,'small','Simulações com horas encerradas e movimento antes e depois do corte. Sem previsões arquivadas.')
 }else qxNode(body,'p','Sem dias comparáveis neste horário.');
 const eligible=errors.length>=14&&parts.every(p=>!p.loading&&(!qWeight(cut)||p.paired))&&total>0;
 qxNode(body,'p',eligible?'Faixa indicativa às '+cut+'h · '+qxMoney(total*errors[Math.floor(.1*(errors.length-1))])+' a '+qxMoney(total*errors[Math.ceil(.9*(errors.length-1))])+' · Percentis 10 e 90 da razão entre realizado e projetado em '+errors.length+' simulações retrospectivas com as médias disponíveis. Não é garantia de fechamento.':'Faixa indisponível · '+errors.length+' simulações comparáveis. São necessários ao menos 14 dias válidos e uma projeção completa.');
 }
 let timer;
 function next(){
 clearTimeout(timer);
 if(!area.isConnected||!area.open||!box._ready||!document.body.classList.contains('qk-clean'))return;
 let pending=0;
 for(const p of parts){
 const need=[];
 for(let k=1;k<=35;k++){
 const d=qxDate(date,k).toLocaleDateString('pt-BR');

 if(!stores.has(storeKey(scope,p.name,d)))need.push(d)
 }
 pending+=need.length;
 if(need.length)loadStore(scope,p.name,need.slice(0,3))
 }
 if(pending){info.textContent='Consultando histórico · '+pending+' consultas restantes. Feche a seção para pausar.';timer=later(next,1600)}
 else{render();btn.hidden=false;btn.textContent='Revisar consultas indisponíveis'}
 }
 btn.onclick=()=>{
 for(const p of parts)for(let k=1;k<=35;k++){
 const id=storeKey(scope,p.name,qxDate(date,k).toLocaleDateString('pt-BR'));
 if(stores.get(id)?.failed)stores.delete(id)
 }
 box._ready=true;btn.hidden=true;next()
 };
 area.ontoggle=()=>{box._expanded=area.open;if(box._ready)next()};
 if(box._expanded)area.open=true
}

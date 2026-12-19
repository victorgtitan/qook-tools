// Formato de Home/QueryGetChartsInfo. As datas sem linha não são vendas zero.
function chartRows(response){
 if(Number(response?.Status)!==0)throw Error('Consulta recusada');
 const raw=typeof response.ResultSet==='string'?JSON.parse(response.ResultSet):response.ResultSet;
 if(!Array.isArray(raw?.ResultSet))throw Error('Resposta inválida');
 return raw.ResultSet.map(row=>{
   const r=Object.fromEntries(Object.entries(row).map(([k,v])=>[k.toLowerCase(),v]));
   if(Number(r.cd_erro)!==0)throw Error('Falha na consulta');
   return r;
 });
}
const branchName=s=>String(s||'').trim().replace(/\s+/g,' ').toUpperCase();
const chartNumber=x=>x==null||String(x).trim()===''||!Number.isFinite(Number(x))?null:Number(x);
function chartBranch(rows,name){
 const list=rows.filter(r=>Number(r.tp_reg)===12&&branchName(r.dt_ultatu)===name);
 return list.length===1&&/^\d+$/.test(list[0].it_camera)?String(list[0].it_camera):null;
}
function readCharts(rows,date,name){
 const group=n=>rows.filter(r=>Number(r.tp_reg)===n);
 const selected=group(12).filter(r=>Number(r.nr_qtvend)===1);
 if(name!=='Unidade atual'&&(selected.length!==1||branchName(selected[0].dt_ultatu)!==name))throw Error('Filial diferente');
 const summary=group(8)[0];
 if(!summary||group(8).length!==1)throw Error('Resumo indisponível');
 const num=chartNumber,amount=num(summary.vl_vndmes),sales=num(summary.vl_vndhj),clients=num(summary.it_climes);
 if(amount==null||sales==null)throw Error('Totais indisponíveis');
 const hours=group(9).map(r=>({h:num(r.dt_movto),v:num(r.vl_vndhj),m:num(r.vl_vndmes)})).sort((a,b)=>a.h-b.h);
 const hourly=hours.length&&hours.every((r,i)=>Number.isInteger(r.h)&&r.h>=0&&r.h<24&&(!i||r.h!==hours[i-1].h)&&r.v!=null&&r.m!=null)&&Math.abs(hours.reduce((s,r)=>s+r.v,0)-sales)<.05;
 const end=Number(date.slice(0,2)),daily=Array(end).fill(null),counts=Array(end).fill(null);
 let valid=true;
 for(const r of group(7)){
   const day=num(r.dt_movto),value=num(r.vl_totvend);
   if(!Number.isInteger(day)||day<1||day>end||daily[day-1]!=null||value==null){valid=false;break}
   daily[day-1]=value;counts[day-1]=num(r.nr_qtvend);
 }
 const known=daily.filter(Number.isFinite);
 valid=valid&&known.length>0&&Math.abs(known.reduce((a,b)=>a+b,0)-amount)<.05&&Math.abs((daily.at(-1)??0)-sales)<.05;
 const hasCounts=valid&&clients!=null&&counts.filter(Number.isFinite).length===known.length&&counts.reduce((s,v)=>s+(v??0),0)===clients;
 const yearData=Array(12).fill(null);
 for(const r of group(2))if(Number(r.dt_movto)>=1&&Number(r.dt_movto)<=12)yearData[Number(r.dt_movto)-1]=num(r.vl_totvend);
 const pay={},payments=group(5).filter(r=>r.vc_usr&&num(r.vl_totvend)!=null)
   .map(r=>({data:{id:r.vc_usr},value:num(r.vl_totvend)}));
 if(payments.length){
   for(const d of paymentGroups(payments))pay[d.data.id]=d.value;
   pay.total=payments.reduce((s,d)=>s+d.value,0);
 }
 const rank={};
 for(const [key,id] of Object.entries({prodM:4,prodD:14,sellerM:3,sellerD:13})){
   rank[key]=group(id).map(r=>({n:String(r.vc_usr||'').trim(),v:num(r.vl_totvend),qty:num(r.nr_qtvend)}))
    .filter(r=>r.n&&r.v>0&&(!key.startsWith('prod')||r.qty!=null&&!/^taxas? (?:de )?(servi[cç]o|entrega|operacion)/i.test(r.n)));
 }
 return {data:hourly?hours:null,month:{amount,sales,clients,ticket:num(summary.vl_tmedmes),cost:num(group(11)[0]?.vl_vndmes),
   daily:valid?daily:null,dailyClients:hasCounts?counts:null,rank,pay,yearData,fromApi:true}};
}
const branchLists=new Map();
async function loadStore(scope,name,dates,monthly=false){
 if(signal.aborted||!onHome()||jobs.size||!dates.length)return;
 const account=identity(),id=storeKey(scope,name,dates[0]);
 let cancelled=false;
 const job={stop(){cancelled=true;jobs.delete(id)}};
 jobs.set(id,job);
 const current=()=>!cancelled&&!signal.aborted&&onHome()&&account===identity()&&document.querySelector('#qm-forecast');
 try{
   for(const date of dates){
     if(!current())break;
     const key=storeKey(scope,name,date),cache=monthly?qxMonths:stores;
     if(cache.has(key))continue;
     try{
       const api=window.angular.element(document.querySelector('main')||document.body).injector().get('FacNodeHttp');
       const query=async CONSO=>chartRows(await api.Post('QueryApi',{Query:'site/Home/QueryGetChartsInfo',
         QueryParameter:{DT_MOVTO:Number(date.split('/').reverse().join('')),CONSO}},false,undefined,20000));
       let rows,code=null;
       if(name!=='Unidade atual'){
         if(!branchLists.has(scope)){
           rows=await query(null);
           if(!current())break;
           branchLists.set(scope,rows.filter(r=>Number(r.tp_reg)===12));
         }
         code=chartBranch(branchLists.get(scope),name);
         if(!code)throw Error('Filial ambígua');
         const selected=rows?.filter(r=>Number(r.tp_reg)===12&&Number(r.nr_qtvend)===1);
         if(selected?.length!==1||String(selected[0].it_camera)!==code)rows=null;
       }
       rows??=await query(code);
       if(!current())break;
       const {data,month}=readCharts(rows,date,name),at=Date.now();
       if(data)stores.set(key,{data,at});
       else if(!stores.has(key))stores.set(key,{failed:true,at});
       qxMonths.set(key,{...month,at});
     }catch{
       if(current()){
         cache.set(key,{failed:true,at:Date.now()});
         if(!monthly&&!qxMonths.has(key))qxMonths.set(key,{failed:true,at:Date.now()});
       }
       break;
     }
     if(dates.length>1)await new Promise(resolve=>setTimeout(resolve,150));
   }
 }finally{if(jobs.get(id)===job)jobs.delete(id)}
}

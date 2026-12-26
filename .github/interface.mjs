import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const read=file=>readFileSync(file,'utf8').trimEnd();
export const packages=[
  ['interface','Interface','2.1.8',['menu','linhas-por-pagina','grupos-abertos']],
  ['interface','Interface','0.1.3',['menu','linhas-por-pagina','grupos-abertos','temas'],'experimental'],
  ['dashboard','Dashboard','0.2.4',['painel']],
  ['dashboard','Dashboard','0.1.42',['experimental'],'experimental'],
  ['produtos','Produtos','1.0.0',['copia-produto','precos-multiloja','insumos-produtos']],
  ['clientes','Clientes','1.0.0',['clientes-lote']],
  ['estoque','Estoque','1.0.0',['inventario','entrada-mercadorias']],
  ['financeiro','Financeiro','1.3.3',['conciliador-bancario','fechamento']],
  ['fiscal','Fiscal','1.0.0',['nfce-pendentes']],
  ['auditoria','Auditoria','1.0.3',['auditoria-praca','pesquisa-cupons']],
  ['auditoria','Auditoria','1.0.0',['auditoria-praca-estavel'],'scripts']
];
function content(group,name){
  const get=file=>read('modules/'+group+'/'+file);
  const style=file=>JSON.stringify(get(file));
  if(group==='dashboard' && name==='experimental'){
    const font=read('modules/interface/menu.css').split('.qn{display:none}')[0];
    return 'const experimentalStyle='+JSON.stringify(font+'\n'+get('experimental.css'))+';\n'+get('experimental-forecast.js')+'\n'+get('experimental-comparison.js')+'\n'+get('experimental.js');
  }
  if(group==='dashboard')return [
    'syncQookTheme();',get('inicio.js'),
    'css('+style('clean.css')+');',
    'css('+style('financeiro.css')+');',
    '(()=>{',get('clean.js'), '})();',
    get('consultas.js'),get('projecao.js'),get('comparativos.js'),get('paineis.js'),get('fim.js')
  ].join('\n');
  if(group==='interface' && name==='temas')return [
    "const themeSheet=document.createElement('style');",
    'themeSheet.textContent='+style('temas.css')+';',
    'document.head.append(themeSheet);',get('temas.js')
  ].join('\n');
  if(name==='menu')return [
    'syncQookTheme();',
    "const sheet=document.createElement('style');",
    'sheet.textContent='+style('menu.css')+';',
    'document.head.append(sheet);',get('menu.js')
  ].join('\n');
  return get(name+'.js');
}
export function buildInterface(){
  for(const [group,title,version,modules,channel='beta'] of packages){
    const id='qook-'+group, beta=channel==='beta';
    mkdirSync(channel,{recursive:true});
    const file=channel+'/'+id+'.user.js';
    const url='https://raw.githubusercontent.com/victorgtitan/qook-tools/main/'+file;
    const parts=modules.map(name=>{
      const legacy='cloudfy-'+(name==='menu'?'menu-lateral':name.replace(/-estavel$/,''));
      return "mount('"+legacy+"',()=>{\n"+content(group,name)+"\n});";
    });
    const code=`// ==UserScript==
// @name         Qook ${title}${beta?' [Beta]':channel==='experimental'?' [Experimental]':''}
// @namespace    qook.cloudfy${channel==='scripts'?'':'.'+channel}
// @version      ${version}
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @noframes
// @run-at       document-idle
// @updateURL    ${url}
// @downloadURL  ${url}
// ==/UserScript==

// Gerado a partir de core/ e modules/. Edite os arquivos de origem.
(()=>{
'use strict';
if(window.top!==window.self)return;
${read('core/runtime.js')}
${read('core/loader.js')}
${['dashboard','interface','financeiro'].includes(group)?read('core/dom.js')+'\n'+read('core/theme.js'):''}
install('${id}','${channel}',mount=>{
${parts.join('\n')}
});
})();
`;
    writeFileSync(file,code);
    execFileSync('node',['--check',file]);
  }
}

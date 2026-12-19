import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

// Os scripts avulsos são mantidos como fontes e para instalações antigas.
// Cada canal tem versão própria. Atualize-a quando mudar suas fontes.
export const releases = {
  scripts: { version: '1.0.0', modules: ['linhas-por-pagina'] },
  beta: { version: '1.1.0', modules: ['linhas-por-pagina','menu-lateral','grupos-abertos','dashboard-periodo'] }
};
export const retired = new Set(Object.values(releases).flatMap(r=>r.modules.map(m=>'cloudfy-'+m)));

export function buildInterface() {
  for (const [channel,{version,modules}] of Object.entries(releases)) {
    const file = channel+'/qook-interface.user.js';
    const beta = channel==='beta';
    const url = 'https://raw.githubusercontent.com/victorgtitan/qook-tools/main/'+file;
    const parts = modules.map(name=>{
      const id = 'cloudfy-'+name;
      const source = readFileSync(channel+'/'+id+'.user.js','utf8').replaceAll('\r\n','\n').trim();
      const start = '\n})(() => {\n';
      const body = source.split(start);
      if(body.length!==2 || !source.endsWith('\n});') || !body[0].includes("const id = '"+id+"'") ||
         !body[0].includes('@grant        none')) throw Error('Revise o módulo '+id);
      return "  mount('"+id+"', () => {\n"+body[1].slice(0,-4).split('\n').map(line=>line?'  '+line:'').join('\n')+"\n  });";
    });
    const code = `// ==UserScript==
// @name         Qook Interface${beta?' [Beta]':''}
// @namespace    qook.cloudfy${beta?'.beta':''}
// @version      ${version}
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @run-at       document-idle
// @updateURL    ${url}
// @downloadURL  ${url}
// ==/UserScript==

// Gerado por .github/interface.mjs. Edite os módulos de origem.
(() => {
  'use strict';
  const id = 'qook-interface';
  const channel = '${channel}';
  const root = document.documentElement;
  const marker = 'data-qook-' + id;
  const report = () => document.dispatchEvent(new CustomEvent('qook:version', {
    detail: JSON.stringify({id,channel,version:GM_info.script.version,active:root.getAttribute(marker)===channel})
  }));
  document.addEventListener('qook:inventory',report);
  report();
  const preferred = localStorage.getItem('qook.channel.'+id);
  if (preferred && preferred!==channel) setTimeout(start,750);
  else start();

  function start() {
    if (root.hasAttribute(marker)) return;
    root.setAttribute(marker,channel);
    report();
    load();
  }

  // Compartilha os marcadores dos avulsos. Só a primeira cópia de cada função roda.
  function mount(legacyId,run) {
    const key = 'data-qook-'+legacyId;
    if (root.hasAttribute(key)) return;
    root.setAttribute(key,id);
    try { run(); }
    catch (error) {
      console.error('[Qook Interface]',legacyId,error);
    }
  }

  function load() {
${parts.map(part=>part.replace(/^(.+)/gm,'  $1')).join('\n\n')}
  }
})();
`;
    writeFileSync(file,code);
    execFileSync('node',['--check',file]);
  }
}

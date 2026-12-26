import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

import { buildInterface } from './interface.mjs';
buildInterface();
const catalog = {};
// O checkout do Actions é raso. Consulte o histórico para datar cada arquivo.
const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim();
if (process.env.GITHUB_ACTIONS && git('rev-parse','--is-shallow-repository') === 'true') {
  git('fetch','--no-tags','--unshallow','origin','main');
}
const previous = JSON.parse(readFileSync('catalog.json','utf8'));

for (const channel of ['scripts', 'beta', 'experimental', 'manager']) {
  for (const file of readdirSync(channel).sort()) {
    if (!file.endsWith('.user.js')) continue;
    const id = file.slice(0, -8);
    if (!id.startsWith("qook-")) continue;
    const path = channel + '/' + file;
    const url = 'https://raw.githubusercontent.com/victorgtitan/qook-tools/main/' + path;
    execFileSync('node', ['--check', path]);
    const header = readFileSync(path, 'utf8').split('// ==/UserScript==')[0];
    const field = key => header.split('\n').find(line => line.startsWith('// @' + key + ' '))?.slice(key.length + 4).trim();
    const version = field('version');
    if (!/^[a-z0-9-]+$/.test(id) || !/^\d+\.\d+\.\d+$/.test(version) ||
        !field('name') || field('updateURL') !== url || field('downloadURL') !== url) {
      throw new Error('Confira o cabeçalho de ' + path);
    }
    catalog[id] ??= { name: field('name').replace(/^Cloudfy [—-] /, '').replace(/ \[Beta\]$/, ''), channels: {} };
    // Os gerenciadores antigos rejeitam canais desconhecidos.
    if(channel==='experimental'){
      catalog[id].experimental=version;
      if(id==='qook-interface')catalog[id].channels.experimental=version;
    }
    else catalog[id].channels[channel]=version;
    const entry = catalog[id];
    entry.updated ??= {};
    const changed = git('status','--porcelain','--',path);
    const published = changed ? (channel==='experimental'?previous[id]?.experimental:previous[id]?.channels[channel]) === version && previous[id]?.updated?.[channel]
      : git('log','-1','--format=%cI','--',path);
    if (published || changed) entry.updated[channel] = new Date(published || Date.now()).toISOString();

  }
}
writeFileSync('catalog.json', JSON.stringify(catalog, null, 2) + '\n');

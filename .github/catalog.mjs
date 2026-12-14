import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const catalog = {};
for (const channel of ['scripts', 'beta', 'manager']) {
  for (const file of readdirSync(channel).sort()) {
    if (!file.endsWith('.user.js')) continue;
    const id = file.slice(0, -8);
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
    catalog[id].channels[channel] = version;
  }
}
writeFileSync('catalog.json', JSON.stringify(catalog, null, 2) + '\n');

// ==UserScript==
// @name         Qook Tools Manager
// @namespace    qook.cloudfy
// @version      1.0.0
// @match        https://app.cloudfy.net.br/site/*
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @grant        GM_info
// @connect      raw.githubusercontent.com
// @noframes
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/manager/qook-tools.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/manager/qook-tools.user.js
// ==/UserScript==

(() => {
  'use strict';
  const base = 'https://raw.githubusercontent.com/victorgtitan/qook-tools/main/';
  const cacheKey = 'qook.catalog.v1';
  const minute = 60000;
  const labels = { scripts: 'Produção', beta: 'Beta', manager: 'Produção' };
  const descriptions = {
    'cloudfy-auditoria-praca': 'Compara produtos e organiza grupos, cores e referências na praça.',
    'cloudfy-clientes-lote': 'Edita o tipo de cliente e as condições de venda a prazo.',
    'cloudfy-conciliador-bancario': 'Agrupa PIX e sugere títulos para conciliação.',
    'cloudfy-linhas-por-pagina': 'Ajusta a quantidade de registros por página nas grades.',
    'qook-tools': 'Gerencia canais e verifica novas versões.'
  };
  const installed = new Map();
  const choices = new Map();
  const validId = id => /^[a-z0-9-]+$/.test(id);
  const validVersion = value => /^\d+\.\d+\.\d+$/.test(value);
  function validate(catalog) {
    return catalog?.['qook-tools']?.channels?.manager &&
      Object.entries(catalog).every(([id, item]) => validId(id) && typeof item.name === 'string' &&
        Object.keys(item.channels).length && Object.entries(item.channels).every(([channel, version]) =>
          Object.hasOwn(labels, channel) && validVersion(version)));
  }
  function newer(version, current) {
    const parts = current.split('.').map(Number);
    for (const [i, value] of version.split('.').map(Number).entries()) {
      if (value !== parts[i]) return value > parts[i];
    }
    return false;
  }
  function readCache() {
    try {
      const saved = JSON.parse(localStorage.getItem(cacheKey));
      if (saved && validate(saved.catalog)) return saved;
    } catch { /* O próximo acesso recompõe o catálogo. */ }
    return { catalog: {}, time: 0 };
  }
  let cache = readCache();
  let busy = false;
  let failed = false;
  let logged = false;
  let timer;
  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.id = 'qook-launch';
  launcher.style.cssText = 'position:relative;background:#607d8b;color:white;border:0;cursor:pointer;height:44px;width:48px;vertical-align:middle;border-radius:3px';
  launcher.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM16 13h2v3h3v2h-3v3h-2v-3h-3v-2h3z"/></svg><b style="position:absolute;right:0;top:0;padding:2px 5px;border-radius:10px;color:white;font:600 12px Arial"></b>';
  const badge = launcher.querySelector('b');
  const host = document.createElement('div');
  document.body.append(host);
  const ui = host.attachShadow({ mode: 'open' });
  ui.innerHTML = `
    <style>
      dialog{padding:0;width:min(940px,95vw);border:0;color:#30383c;font:14px/1.5 Roboto,Arial,sans-serif;box-shadow:0 8px 35px #0004}
      dialog::backdrop{background:#15242988}
      header,footer{display:flex;align-items:center;gap:12px;justify-content:space-between;padding:14px 20px}
      header{background:#607d8b;color:white;font-size:18px}
      main{overflow:auto;max-height:60vh;padding:6px 18px}
      table{border-collapse:collapse;width:100%;text-align:left;white-space:nowrap}
      th,td{padding:12px 9px;border-bottom:1px solid #dee4e6}
      th{color:#66757c;font-weight:500}
      button,select,a{font:inherit;cursor:pointer}
      select{padding:7px;border:0;border-bottom:1px solid #a6b5bc;background:white}
      button,a.action{border:0;border-radius:2px;background:#607d8b;color:white;padding:9px 12px;box-shadow:0 1px 3px #0003;text-transform:uppercase;font-weight:500;font-size:12px;text-decoration:none;display:inline-block}
      header button{box-shadow:none;font-size:22px;padding:0 6px}
      button:disabled{opacity:.6}
      summary{cursor:pointer;font-weight:500}
      details div{white-space:normal;max-width:290px;color:#50636b;margin:8px 0}
      a{color:#1675b6}
      small{display:block;color:#607d8b}
      footer{flex-wrap:wrap;background:#f5f8f9}
      p{margin:10px 8px;color:#586b74}
      .ok{color:#207859}.warn{color:#985000}a.update{background:#bf5800}
    </style>
    <dialog aria-label="Qook Tools">
      <header><strong>Qook Tools</strong><button aria-label="Fechar">×</button></header>
      <main>
        <table><thead><tr><th>Ferramenta</th><th>Em uso</th><th>Canal desejado</th><th>Disponível</th><th>Ação</th></tr></thead><tbody></tbody></table>
        <p>Após confirmar a instalação no Tampermonkey, recarregue a Cloudfy. Versões antigas ou desativadas podem aparecer como não detectadas.</p>
        <p id="notice" role="status"></p>
      </main>
      <footer><span></span><button>Verificar atualizações</button></footer>
    </dialog>`;
  const dialog = ui.querySelector('dialog');
  const notice = ui.querySelector('#notice');
  const check = ui.querySelector('footer button');
  const body = ui.querySelector('tbody');
  const node = (parent, tag, text, cls = '') => {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = cls;
    parent.append(el);
    return el;
  };
  function link(parent, text, url, cls) {
    const anchor = node(parent, 'a', text, cls);
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    return anchor;
  }
  function selectChannel(id, channel) {
    localStorage.setItem('qook.channel.' + id, channel);
    notice.textContent = 'Canal escolhido: ' + labels[channel] + '. Recarregue a Cloudfy com F5 quando terminar.';
  }
  function render() {
    const expanded = new Set([...body.querySelectorAll('details[open]')].map(d => d.id));
    body.replaceChildren();
    let updates = 0;
    for (const [id, tool] of Object.entries(cache.catalog)) {
      const versions = installed.get(id) || {};
      const channels = Object.keys(tool.channels);
      const active = Object.keys(versions).filter(key => versions[key].active);
      const current = active[0];
      const version = versions[current]?.version;
      if (current && tool.channels[current] && newer(tool.channels[current], version)) updates++;
      const wanted = [choices.get(id), current, localStorage.getItem('qook.channel.' + id), ...channels]
        .find(key => channels.includes(key));
      const row = node(body, 'tr', '');
      const details = node(node(row, 'td', ''), 'details', '');
      details.id = id;
      details.open = expanded.has(id);
      node(details, 'summary', tool.name);
      if (descriptions[id]) node(details, 'div', descriptions[id]);
      for (const channel of channels) {
        const path = channel + '/' + id + '.user.js';
        const line = node(details, 'div', labels[channel] + ' ' + tool.channels[channel] +
          (versions[channel] ? ' · detectada ' + versions[channel].version : '') + ' · ');
        link(line, 'Histórico', 'https://github.com/victorgtitan/qook-tools/commits/main/' + path);
        if (versions[channel]) link(line, ' Reinstalar', base + path);
      }
      const state = node(row, 'td', current ? labels[current] + ' ' + version : 'Não detectada');
      if (active.length > 1) node(state, 'small', 'Conflito de canais', 'warn');
      const select = node(node(row, 'td', ''), 'select', '');
      select.setAttribute('aria-label', 'Canal de ' + tool.name);
      for (const key of channels) node(select, 'option', labels[key]).value = key;
      select.value = wanted;
      select.disabled = channels.length === 1;
      select.onchange = () => { choices.set(id, select.value); render(); };
      const available = tool.channels[wanted];
      node(row, 'td', available);
      const action = node(row, 'td', '');
      const detected = versions[wanted];
      if (!detected || newer(available, detected.version)) {
        const url = base + wanted + '/' + id + '.user.js';
        const install = link(action, detected ? 'Atualizar agora' : 'Instalar', url, detected ? 'action update' : 'action');
        install.onclick = () => {
          if (wanted !== 'manager') selectChannel(id, wanted);
          notice.textContent = 'Confirme no Tampermonkey e pressione F5 na Cloudfy para conferir a versão ativa.';
        };
      } else if (wanted !== current) {
        const change = node(action, 'button', 'Trocar canal');
        change.onclick = () => selectChannel(id, wanted);
      } else {
        node(action, 'span', 'Atualizado', 'ok');
      }
    }
    badge.hidden = !updates && !failed;
    badge.textContent = updates ? String(updates) : '!';
    badge.style.background = updates ? '#de303b' : '#d76b0c';
    launcher.title = 'Qook Tools' + (updates ? ' · Atualizações: ' + updates : '') + (failed ? ' · Falha na consulta' : '');
    launcher.setAttribute('aria-label', launcher.title);
    check.disabled = busy;
    ui.querySelector('footer span').textContent = busy ? 'Verificando…' :
      (failed ? 'Falha na consulta. ' : '') + (cache.time ? 'Última verificação em ' +
      new Date(cache.time).toLocaleString('pt-BR') : 'Catálogo ainda não carregado');
  }

  document.addEventListener('qook:version', event => {
    let info;
    try { info = JSON.parse(event.detail); } catch { return; }
    if (!info || !validId(info.id) || !['scripts', 'beta'].includes(info.channel) ||
        !validVersion(info.version) || info.id === 'qook-tools') return;
    const entries = installed.get(info.id) || {};
    entries[info.channel] = info;
    installed.set(info.id, entries);
    render();
  });
  installed.set('qook-tools', { manager: { version: GM_info.script.version, active: true } });
  document.dispatchEvent(new Event('qook:inventory'));

  function requestCatalog() {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        url: base + 'catalog.json?t=' + Date.now(),
        method: 'GET', anonymous: true, timeout: 15000,
        onload(response) {
          try {
            if (response.status !== 200) throw new Error('HTTP ' + response.status);
            const catalog = JSON.parse(response.responseText);
            if (!validate(catalog)) throw new Error('Catálogo inválido');
            resolve(catalog);
          } catch (error) { reject(error); }
        },
        ontimeout: reject, onerror: reject, onabort: reject
      });
    });
  }
  function schedule() {
    clearTimeout(timer);
    if (!logged) return;
    const wait = failed ? 15 * minute : Math.max(1000, cache.time + 120 * minute - Date.now());
    timer = setTimeout(() => verify(failed ? 15 : 120), wait);
  }
  async function verify(interval) {
    if (busy) return;
    busy = true;
    render();
    try {
      await navigator.locks.request(cacheKey, async () => {
        cache = readCache();
        const age = Date.now() - cache.time;
        if (interval && age >= 0 && age < interval * minute) return;
        const catalog = await requestCatalog();
        cache = { catalog, time: Date.now() };
        localStorage.setItem(cacheKey, JSON.stringify(cache));
      });
      failed = false;
    } catch {
      failed = true;
    } finally {
      busy = false;
      schedule();
      render();
    }
  }
  window.addEventListener('storage', event => {
    if (event.key !== cacheKey) return;
    cache = readCache();
    failed = false;
    schedule();
    render();
  });
  function open() {
    render();
    if (!dialog.open) dialog.showModal();
    if (!cache.time && !busy) void verify(15);
  }
  ui.querySelector('header button').onclick = () => dialog.close();
  check.onclick = () => verify(0);
  launcher.onclick = open;
  GM_registerMenuCommand('Abrir Qook Tools', open);
  const slot = document.createElement('li');
  slot.style.cssText = 'list-style:none;display:inline-flex;align-items:center;vertical-align:middle';
  slot.append(launcher);
  function mount() {
    const header = document.querySelector('#header_main, header.uk-navbar, header, [role="banner"], .uk-navbar');
    const wiki = [...(header || document).querySelectorAll('a,button,li,span')]
      .find(el => el.textContent.trim() === 'Wiki' && el.getClientRects().length);
    const tools = wiki?.closest('ul') || header?.querySelector('.uk-navbar-flip ul, ul.uk-navbar-nav');
    const visible = Boolean(tools?.getClientRects().length || header?.getClientRects().length && document.querySelector('#sidebar_main, main'));
    if (visible && tools) {
      const anchor = [...tools.children].find(el => el !== slot && el.getClientRects().length);
      if (slot.parentElement !== tools) tools.insertBefore(slot, anchor || null);
      slot.style.position = '';
    } else if (visible && !tools) {
      if (slot.parentElement !== document.body) document.body.append(slot);
      slot.style.cssText = 'position:fixed;right:20px;bottom:92px;list-style:none;z-index:10000';
    } else {
      slot.remove();
    }
    if (visible === logged) return;
    logged = visible;
    if (logged) void verify(15);
    else {
      clearTimeout(timer);
      dialog.close();
    }
  }
  render();
  mount();
  window.setInterval(mount, 2000);
})();

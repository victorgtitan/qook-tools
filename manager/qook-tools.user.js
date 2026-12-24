// ==UserScript==
// @name         Qook Tools Manager
// @namespace    qook.cloudfy
// @version      2.1.1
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
  const cacheKey = 'qook.catalog.v4';
  const minute = 60000;
  const labels = { scripts: 'Produção', beta: 'Beta', experimental: 'Experimental', manager: 'Produção' };
  const legacy = {
    'qook-interface':['menu-lateral','linhas-por-pagina','grupos-abertos'],
    'qook-auditoria':['auditoria-praca','pesquisa-cupons'],
    'qook-produtos':['copia-produto','precos-multiloja','insumos-produtos'],
    'qook-clientes':['clientes-lote'],
    'qook-estoque':['inventario','entrada-mercadorias'],
    'qook-financeiro':['conciliador-bancario'],
    'qook-fiscal':['nfce-pendentes']
  };
  const tools = {
    'qook-interface':['Navegação e indicadores','Paginação. A Beta inclui o novo menu, favoritos, recentes e grupos expandidos.'],
    'qook-dashboard':['Navegação e indicadores','Beta com painel Clean e Experimental com os dados da tela inicial.'],
    'qook-produtos':['Cadastros','Cópia rápida, preços multiloja e relatório de insumos por produto.'],
    'qook-clientes':['Cadastros','Edição em lote, venda a prazo e importação de clientes por Excel.'],
    'qook-estoque':['Operação','Inventário e conversão de quantidades na entrada de mercadorias.'],
    'qook-auditoria':['Operação','Auditor de Praça. Na Beta, Pesquisa de Cupons e conferência de pagamentos.'],
    'qook-financeiro':['Financeiro e fiscal','Conciliador bancário com agrupamento, pesquisa e seleção de PIX.'],
    'qook-fiscal':['Financeiro e fiscal','Correção de NFC-e e consulta de XML para cupons pendentes.'],
    'qook-tools':['Gerenciamento','Instalações, canais e atualizações dos pacotes Qook.']
  };
  function updated(tool, channel) {
    const dates = tool.updated || {};
    const stamp = channel ? dates[channel] : Object.values(dates).sort().at(-1);
    if (!stamp || !Number.isFinite(Date.parse(stamp))) return '—';
    return new Date(stamp).toLocaleDateString('pt-BR',{timeZone:'America/Belem'});
  }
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
  const logo = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 366 299" fill="#fff" aria-hidden="true"><path fill="#fff" stroke="none" style="fill:#fff!important;stroke:none!important;opacity:1!important;fill-opacity:1!important" fill-rule="evenodd" d="M151 0h58C308 0 366 19 366 80v106c0 23-8 39-23 52l23 61c-74-20-125-34-193-33H151C51 266 0 247 0 186V80C0 19 55 0 151 0ZM123 47c-22 0-39 17-39 39v94c0 22 17 39 39 39h120c22 0 39-17 39-39V86c0-22-17-39-39-39Z"/></svg>';
  launcher.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;position:relative;background:transparent;color:#fff!important;border:0;cursor:pointer;height:44px;width:48px;padding:0;vertical-align:middle;border-radius:3px';
  launcher.innerHTML = logo + '<b style="position:absolute;right:0;top:0;padding:2px 5px;border-radius:10px;color:white;font:600 12px Arial"></b>';
  launcher.querySelector('svg').style.cssText = 'width:26px;height:23px;fill:#fff!important;opacity:1!important;filter:none!important;pointer-events:none';
  launcher.onmouseenter = () => { launcher.style.background = '#ffffff20'; };
  launcher.onmouseleave = () => { launcher.style.background = 'transparent'; };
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
      *{box-sizing:border-box}
      [hidden]{display:none!important}
      dialog{width:min(1140px,96vw);max-width:96vw;max-height:92vh;border-radius:3px}

      header{padding:0 20px;height:56px;justify-content:flex-start;gap:12px}
      header svg{width:28px;height:24px}
      header strong{font-size:17px;font-weight:500}
      header button{margin-left:auto}
      main{padding:8px 20px 14px}
      th,td{padding:15px 12px;font-size:14px;line-height:1.5}
      th{font-size:13px;color:#64757d}
      th:last-child,td:last-child{text-align:right}
      tr:hover td{background:#f6f9fa}
      select{font-size:14px;min-width:112px;color:#30383c}
      select:disabled{opacity:1;cursor:default}
      summary{color:#1673ad}
      details div{margin:12px 0;line-height:1.6}
      footer{padding:14px 22px;border-top:1px solid #e0e6e8;background:white;color:#65747a;font-size:13px}
      button:hover,a.action:hover{filter:brightness(1.08)}
      #notice:empty{display:none}
      .category th{background:#eef3f5;color:#405967;text-align:left;padding:8px 12px;font-weight:600}
      thead th{position:sticky;top:0;z-index:1;background:white}
      td:first-child{width:39%;min-width:235px;white-space:normal}
      td{padding-block:12px}
      .subtitle{font-size:12px;line-height:1.4;margin:3px 0 0 15px}
      .support{display:flex;flex-direction:column;line-height:1.5;text-decoration:none;color:#166c56;font-weight:600}
      .support:hover{text-decoration:underline}
      .support small{font-size:12px;font-weight:400}
      footer span{margin-left:auto}
      @media(max-width:720px){header,footer{padding:10px 14px}main{padding:0 4px}footer span{margin-left:0}footer{gap:8px}}
    </style>
    <dialog aria-label="Qook Tools">
      <header>${logo}<strong>Qook Tools</strong><button aria-label="Fechar">×</button></header>
      <main>
        <table><thead><tr><th>Ferramenta</th><th>Em uso</th><th>Canal desejado</th><th>Disponível</th><th>Última atualização</th><th>Ação</th></tr></thead><tbody></tbody></table>
        <p>Após instalar ou trocar de canal, pressione F5. Versões antigas ou desativadas podem aparecer como não detectadas.</p>
        <p id="notice" role="status"></p>
      </main>
      <footer><a class="support" href="https://wa.me/5591984435392" target="_blank" rel="noopener noreferrer"><small>Suporte, sugestões e dúvidas</small>WhatsApp · (91) 98443-5392</a><span></span><button>Verificar atualizações</button></footer>
    </dialog>`;
  const dialog = ui.querySelector('dialog');
  dialog.addEventListener('close', () => {
    notice.textContent = '';
    choices.clear();
  });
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
  function installerLink(parent, text, path, version, cls) {
    const url = base + path + '?v=' + encodeURIComponent(version);
    const anchor = link(parent, text, url, cls);
    anchor.addEventListener('click', () => {
      anchor.href = url + '&t=' + Date.now();
    });
    return anchor;
  }
  function selectChannel(id, channel) {
    localStorage.setItem('qook.channel.' + id, channel);
    notice.textContent = 'Canal escolhido: ' + labels[channel] + '. Recarregue a página com F5 quando terminar.';
  }
  function render() {
    const expanded = new Set([...body.querySelectorAll('details[open]')].map(d => d.id));
    body.replaceChildren();
    let updates = 0, previous;
    const entries = Object.entries(cache.catalog).sort(([a],[b]) => {
      const order = id => Object.keys(tools).indexOf(id) < 0 ? 999 : Object.keys(tools).indexOf(id);
      return order(a)-order(b);
    });
    for (const [id, entry] of entries) {
      const tool=id==='qook-dashboard' && validVersion(entry.experimental)
        ? {...entry,channels:{...entry.channels,experimental:entry.experimental}} : entry;
      const [category, subtitle] = tools[id] || ['Outras ferramentas', tool.description || 'Confira as versões disponíveis.'];
      if (previous !== category) {
        const title = node(node(body,'tr','','category'),'th',category);
        title.colSpan = 6;
        previous = category;
      }
      const versions = installed.get(id) || {};
      const channels = Object.keys(tool.channels);
      const active = Object.keys(versions).filter(key => versions[key].active);
      const current = active[0];
      const version = versions[current]?.version;
      for (const channel of channels) {
        const detected = versions[channel];
        if (!detected || !newer(tool.channels[channel], detected.version)) continue;
        if (detected.active) updates++;
      }
      const wanted = [choices.get(id), current]
        .find(key => channels.includes(key)) || '';
      const row = node(body, 'tr', '');
      const details = node(node(row, 'td', ''), 'details', '');
      details.id = id;
      details.open = expanded.has(id);
      node(details, 'summary', tool.name);
      node(details.parentElement, 'small', subtitle, 'subtitle');
      const old=(legacy[id]||[]).filter(key=>installed.has('cloudfy-'+key));
      if(old.length) node(details.parentElement,'small','Desative os avulsos no Tampermonkey e recarregue a página. Detectados — '+old.join(', '),'warn');
      if(id==='qook-auditoria' && installed.get('qook-interface')?.beta && newer('2.0.0',installed.get('qook-interface').beta.version))
        node(details.parentElement,'small','Atualize o Interface antes de instalar a Pesquisa de Cupons pelo Auditoria.','warn');
      for (const channel of channels) {
        const path = channel + '/' + id + '.user.js';
        const line = node(details, 'div', labels[channel] + ' ' + tool.channels[channel] + ' · ' + updated(tool, channel) +
          (versions[channel] ? ' · detectada ' + versions[channel].version : '') + ' · ');
        link(line, 'Histórico', 'https://github.com/victorgtitan/qook-tools/commits/main/' + path);
        if (versions[channel]) installerLink(line, ' Reinstalar', path, tool.channels[channel]);
      }
      const state = node(row, 'td', current ? labels[current] + ' ' + version : 'Não detectada');
      if (active.length > 1) node(state, 'small', 'Conflito de canais', 'warn');
      const select = node(node(row, 'td', ''), 'select', '');
      select.setAttribute('aria-label', 'Canal de ' + tool.name);
      if (!channels.includes(current)) node(select, 'option', 'Selecione o canal').value = '';
      for (const key of channels) node(select, 'option', labels[key]).value = key;
      select.value = wanted;
      select.disabled = channels.length === 1 && current === wanted;
      select.onchange = () => { choices.set(id, select.value); render(); };
      const available = tool.channels[wanted];
      node(row, 'td', available || '—');
      const date = node(row, 'td', updated(tool, wanted));
      date.title = wanted ? 'Publicação em ' + labels[wanted] : 'Publicação mais recente entre os canais';
      const action = node(row, 'td', '');
      if (!wanted) {
        node(action, 'button', 'Instalar').disabled = true;
        continue;
      }
      const detected = versions[wanted];
      if (!detected || newer(available, detected.version)) {
        const path = wanted + '/' + id + '.user.js';
        const install = installerLink(action, detected ? 'Atualizar agora' : 'Instalar', path, available, detected ? 'action update' : 'action');
        install.onclick = () => {
          if (wanted !== 'manager') selectChannel(id, wanted);
          notice.textContent = 'Confirme no Tampermonkey e pressione F5 para conferir a versão ativa.';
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
    if (!info || !validId(info.id) || !['scripts', 'beta', 'experimental'].includes(info.channel) ||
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
    if (!dialog.open) {
      dialog.showModal();
    }
    if (!cache.time && !busy) void verify(15);
  }
  ui.querySelector('header button').onclick = () => dialog.close();
  check.onclick = () => verify(0);
  launcher.onclick = open;
  GM_registerMenuCommand('Abrir Qook Tools', open);
  const slot = document.createElement('li');
  const slotStyle = 'list-style:none;display:inline-flex;align-items:center;vertical-align:middle;margin:0 6px;padding:0;height:48px';
  slot.style.cssText = slotStyle;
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
      if (slot.style.position === 'fixed') slot.style.cssText = slotStyle;
    } else if (visible && !tools) {
      if (slot.parentElement !== document.body) document.body.append(slot);
      slot.style.cssText = 'position:fixed;right:20px;bottom:92px;list-style:none;z-index:10000;background:#607d8b;border-radius:4px';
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

// ==UserScript==
// @name         Cloudfy — Alterar preços multiloja em lote [Beta]
// @namespace    qook.cloudfy.beta
// @version      0.2.0
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-precos-multiloja.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-precos-multiloja.user.js
// ==/UserScript==

// Qook Tools · somente um canal executa em cada página.
((runTool) => {
  'use strict';
  const meta = GM_info.script;
  const id = 'cloudfy-precos-multiloja';
  const channel = meta.namespace.endsWith('.beta') ? 'beta' : 'scripts';
  const root = document.documentElement;
  const marker = 'data-qook-' + id;
  const report = () =>
    document.dispatchEvent(
      new CustomEvent('qook:version', {
        detail: JSON.stringify({
          id,
          channel,
          version: meta.version,
          active: root.getAttribute(marker) === channel,
        }),
      }),
    );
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
  const fields = `CC040_NR_PROD CC040_VC_PROD CC040_NR_CODGRP CC040_VC_CODUND CC040_IT_PROD
    CC040_IT_COMP CC040_VC_LOCEST CC040_IT_FRAC CC040_NR_GRADE CC040_IT_PRCGRADE
    CC040_IT_PCFILIAL CC040_VL_CUSTO CC040_VL_VVISTA CC040_VL_VPRAZO CC040_NR_UPROD
    CC040_VC_NCM CC040_NR_QTDEREC CC040_IT_PEREC CC040_NR_QTDDVAL CC040_NR_CONFTRB
    CC040_IT_ORIGEM CC040_IT_CFOP CC040_IT_CFOPSP CC040_NR_MVA CC040_VC_CEST
    CC040_IT_TPVENDA CC040_IT_IMPEMB CC040_IT_IMPVAL CC040_NR_CODTARA CC040_VC_OBS
    CC040_IT_CTRLEST CC040_NR_CCVEN CC040_NR_CCCOM CC040_IT_SITUAC CC040_VL_MARKUP
    CC040_VC_CODUNDR CC040_NR_TXCONVR CC040_IT_CCPRD CC040_VC_GTIN CC040_VC_GTINTRIB
    CC040_NR_ANEXPRD CC040_VC_LAYPRICE CC040_IT_CODIMG CC040_IT_BAINSVEN ENT_IT_FINTNUT
    ENT_NR_TACOPRD ENT_NR_TXTACO ENT_NR_QTDCAS ENT_IT_PTDECI ENT_VC_UNPCAS
    ENT_IT_QTDPOR ENT_IT_SERV ENT_VC_CODTER ENT_NR_CONVTERC ENT_IT_CONEST
    ENT_NR_METAKDS`.split(/\s+/);

  const title = 'Alterar preços multiloja em lote',
    B = 'H02SF0102B',
    P = 'H02SF0103P',
    O = 'H02SF0106O';
  const assert = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const esc = (x) =>
    String(x ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const norm = (x) =>
    String(x ?? '')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase();
  const match = (text, q) =>
    norm(q)
      .trim()
      .split(/\s+/)
      .every((s) => norm(text).includes(s));
  function cents(value) {
    const m = /^(\d{1,8})(?:[.,](\d{1,2}))?$/.exec(String(value).trim());
    assert(m, 'Informe um valor de 0 a 99.999.999,99 com até duas casas.');
    return Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0'));
  }
  const decimal = (v) => (v / 100).toFixed(2),
    money = (v) => decimal(v).replace('.', ',');
  const id = (x) => String(x.cc040_nr_prod);
  const common = (x) => String(x.cc040_it_pcfilial) === '1';
  const price = (x, p) => [
    cents(x[p + '_vl_vvista']),
    cents(x[p + '_vl_vprazo']),
    p === 'cc040' ? null : String(x.cc042_it_vendapdv),
  ];
  function calc(v, op, n) {
    let a = n;
    if (op === 'plus' || op === 'minus') a = v + (op === 'plus' ? n : -n);
    if (op === 'up' || op === 'down') {
      const factor = 10000 + (op === 'up' ? n : -n);
      a = Number((BigInt(v) * BigInt(factor) + 5000n) / 10000n);
    }
    assert(a > 0 && a <= 9999999999, 'A beta aceita novos preços de R$ 0,01 até R$ 99.999.999,99.');
    return a;
  }
  const style = document.createElement('style');
  style.textContent = `
  main.qm-active>:not(#qm){display:none!important}
  main.qm-active{min-width:0}
  #qm{box-sizing:border-box;width:100%;max-width:100%;padding:16px;padding-left:calc(16px + var(--qm-left,0px));padding-right:calc(16px + var(--qm-right,0px));min-width:0;color:#424242;container-type:inline-size}
  #qm .md-card,#qm .scroll{min-width:0;max-width:100%;box-sizing:border-box}
  #qm .scroll{overscroll-behavior:contain}
  #qm .sort[title]{overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-height:18px;max-height:36px;padding:0;margin-bottom:7px}
  #qm #hint{margin:10px 0 5px;line-height:1.5;font-size:12px}
  #qm #dest summary{padding:7px 12px;border:1px solid #d4dce0;border-radius:2px}
  #qm #dest summary:after{content:" ▾";color:#607d8b}
  #qm .bar:first-of-type+.bar{padding-right:22px}
  #qm .bar>*{min-width:0;max-width:100%}
  #qm [data-act="apply"]{margin-left:auto}
  @container(max-width:850px){#qm .grow{flex-basis:100%}#qm .shops{position:static;width:auto}#qm #dest{max-width:100%}#qm .bar{gap:8px}}
  @container(max-width:620px){#qm table tr>:nth-child(2){position:static;min-width:150px;width:150px}#qm table tr>th:nth-child(2){position:sticky;left:auto;z-index:3}#qm table tr>:first-child{width:90px;min-width:90px;max-width:90px}}
  #qm .md-card{margin:0 0 14px;padding:15px}
  #qm .bar{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
  #qm .head{background:#607d8b;color:white;padding:13px 16px;font-weight:500;margin:-15px -15px 14px}
  #qm .grow{flex:1;min-width:150px} #qm .right{margin-left:auto}
  #qm .scroll{overflow:auto;max-height:56vh;margin:12px 0;border:1px solid #ddd}
  #qm table{min-width:100%;width:max-content;border-collapse:separate;border-spacing:0;margin:0}
  #qm th,#qm td{width:166px;max-width:166px;padding:8px;background:white;border-bottom:1px solid #ddd;vertical-align:middle;box-sizing:border-box;white-space:normal;overflow-wrap:anywhere}
  #qm th{position:sticky;top:0;z-index:3;background:#f3f6f7;vertical-align:bottom;color:#455a64}
  #qm tr>:nth-child(1),#qm tr>:nth-child(2){position:sticky;left:0;width:110px;min-width:110px;max-width:110px;z-index:2}
  #qm tr>:nth-child(2){left:110px;width:218px;min-width:218px;max-width:218px;box-shadow:2px 0 3px #0001}
  #qm tr>th:nth-child(-n+2){z-index:4}
  #qm .sort{background:none;border:0;text-align:left;color:inherit;font:inherit;cursor:pointer;width:100%;padding:0 0 7px}
  #qm input:not([type=checkbox]),#qm select{background:#fff;color:#37474f;font:inherit;padding:6px;border:0;border-bottom:1px solid #bbb;box-sizing:border-box;max-width:100%;min-height:32px}
  #qm th input{width:100%;border:1px solid #ddd!important}
  #qm input[type=checkbox]{appearance:auto!important;position:static!important;opacity:1!important;width:18px;height:18px;accent-color:#009688;vertical-align:middle;margin:0 5px 0 0}
  #qm .cash{width:105px;text-align:right}
  #qm .off,#qm .off input{background:#f3f4f5!important;color:#87949a}
  #qm .diff{background:#fff1cc}#qm .diff input{border-color:#ef9800}
  #qm small{display:block;color:#607d8b}#qm .err{color:#b71c1c}
  #qm details{position:relative}#qm summary{cursor:pointer}
  #qm .shops{position:absolute;top:100%;background:white;padding:15px;width:270px;max-height:300px;overflow:auto;box-shadow:0 3px 14px #0003;z-index:9}
  #qm .shops label{display:block;margin:8px}
  #qm .foot{padding-top:10px}#qm .notice{white-space:pre-line;max-height:140px;overflow:auto}
  #qm .notice:not(:empty){background:#e3f2fd;padding:10px;margin-bottom:12px}
  #qm .notice.err{background:#ffebee}
  #qm button:disabled{opacity:.55;cursor:default}
  #qm .changed{border-left:4px solid #ffa000}
  #qm .qm-switch{display:inline-flex;align-items:center;cursor:pointer}
  #qm .qm-switch input:checked{accent-color:#2196f3}
  #qm .qm-switch input{cursor:pointer}
  #qm .md-btn{margin:0}
  #qm [hidden]{display:none!important}
  #qm .qm-switch input[data-field][type=checkbox]{appearance:none!important;position:relative!important;width:32px;height:14px;border-radius:12px;border:0;background:#ccc;margin:0 8px 0 0}
  #qm .qm-switch input[data-field]:before{content:"";display:block;position:absolute;top:-3px;left:0;width:20px;height:20px;border-radius:50%;background:#fafafa;box-shadow:0 1px 4px #0005}
  #qm .qm-switch input[data-field]:checked{background:#90caf9}
  #qm .qm-switch input[data-field]:checked:before{left:12px;background:#1e88e5}
  #qm .qm-switch input[data-field]:indeterminate:before{left:6px;background:#ff9800}
  #qm .qm-switch input[data-field]:disabled{opacity:.38;cursor:default}
  #qm .cash{width:96px}
  `;
  document.head.append(style);
  let active,
    waiting = 0;
  const onRoute = () => location.hash.split(/[?&]/)[0] === '#/' + B;
  const routeLink = () =>
    [...document.querySelectorAll('a, [ng-click], [data-ng-click]')].find(
      (a) =>
        !a.closest('main,#qm-menu') &&
        (a.getAttribute('href')?.endsWith('#/' + B) ||
          /^manuten[cç][aã]o de produtos$/i.test(a.textContent.trim()) ||
          a.getAttribute('ng-click')?.includes(B) ||
          a.getAttribute('data-ng-click')?.includes(B)),
    );
  function tick() {
    if (active && (!onRoute() || !active.el.isConnected || !active.valid())) active.close();
    active?.layout.schedule();
    const anchor = routeLink();
    if (anchor && !document.getElementById('qm-menu')) {
      const li = document.createElement('li'),
        a = document.createElement('a');
      li.id = 'qm-menu';
      a.href = '#/' + B;
      a.className = anchor.className;
      a.textContent = title;
      li.append(a);
      (anchor.closest('li') || anchor).after(li);
      a.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (active) return;
        if (
          onRoute() &&
          !confirm(
            'Abrir o editor sobre a manutenção de produtos? Finalize qualquer edição antes de continuar.',
          )
        )
          return;
        waiting = Date.now() + 15000;
        if (!onRoute()) anchor.click();
        setTimeout(tick, 150);
      };
    }
    const main = document.querySelector('main');
    const fallback = document.getElementById('qm-open');
    if (fallback && (!onRoute() || active)) fallback.remove();
    if (!active && onRoute() && main && !fallback && !anchor) {
      const start = document.createElement('button');
      start.id = 'qm-open';
      start.type = 'button';
      start.className = 'md-btn md-btn-primary';
      start.textContent = title;
      start.onclick = () => {
        waiting = Date.now() + 15000;
        tick();
      };
      main.prepend(start);
    }
    if (!waiting || active) return;
    if (Date.now() > waiting) {
      waiting = 0;
      alert('Abra Manutenção de produtos e tente novamente.');
      return;
    }
    if (!main || !onRoute() || !window.angular) return;
    const inj = angular.element(main).injector();
    if (!inj || inj.get('FacAppParameter').getCurrentTransaction() !== B) return;
    waiting = 0;
    try {
      open(main, inj);
    } catch (e) {
      active?.close();
      alert(e.message);
    }
  }
  setInterval(tick, 700);
  tick();
  window.addEventListener('beforeunload', (e) => {
    if (active?.dirty()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  // A barra lateral pode deslocar o conteúdo ou ficar sobre ele.
  // Desconta só a interseção real, inclusive durante a transição.
  function followSidebar(el, main) {
    let frame = 0,
      until = 0,
      stopped = false,
      observed;
    const observer = new ResizeObserver(schedule);
    function measure() {
      frame = 0;
      if (stopped || !el.isConnected) return;
      const rect = el.getBoundingClientRect();
      let edge = 0;
      const menu = document.getElementById('qm-menu');
      const panel =
        menu?.closest('aside,nav,#sidebar_main,.sidebar_main,[role="navigation"]') || menu?.parentElement;
      if (observed !== panel) {
        if (observed) observer.unobserve(observed);
        observed = panel;
        if (panel) observer.observe(panel);
      }
      const candidates = new Set(
        document.querySelectorAll('#sidebar_main,aside.sidebar_main,body>aside,body>nav'),
      );
      for (let node = menu?.parentElement; node && node !== document.body; node = node.parentElement)
        candidates.add(node);
      for (const node of candidates) {
        if (main.contains(node) || node.contains(main)) continue;
        const b = node.getBoundingClientRect();
        if (
          b.width < 35 ||
          b.width > innerWidth * 0.8 ||
          b.left > 100 ||
          b.bottom < 0 ||
          b.top > innerHeight ||
          b.right <= 0
        )
          continue;
        const css = getComputedStyle(node);
        if (css.visibility === 'hidden' || css.opacity === '0') continue;
        if (
          node === panel ||
          node.id === 'sidebar_main' ||
          ['fixed', 'sticky', 'absolute'].includes(css.position) ||
          node.matches('aside,nav')
        )
          edge = Math.max(edge, b.right);
      }
      const set = (name, n) => {
        const v = Math.max(0, Math.ceil(n)) + 'px';
        if (el.style.getPropertyValue(name) !== v) el.style.setProperty(name, v);
      };
      set('--qm-left', edge - rect.left);
      set('--qm-right', rect.right - document.documentElement.clientWidth);
      if (performance.now() < until) frame = requestAnimationFrame(measure);
    }
    function schedule() {
      if (!stopped && !frame) frame = requestAnimationFrame(measure);
    }
    function animate(e) {
      if (e?.target instanceof Node && el.contains(e.target)) return;
      until = performance.now() + 600;
      schedule();
    }
    const changes = new MutationObserver(() => animate());
    for (const node of [document.documentElement, document.body, main])
      changes.observe(node, { attributes: true, attributeFilter: ['class', 'style'] });
    const events = ['transitionrun', 'transitionend', 'click', 'animationstart'];
    events.forEach((name) => document.addEventListener(name, animate, true));
    window.addEventListener('resize', schedule);
    observer.observe(main);
    observer.observe(el);
    measure();
    return {
      schedule,
      stop() {
        stopped = true;
        cancelAnimationFrame(frame);
        observer.disconnect();
        changes.disconnect();
        events.forEach((name) => document.removeEventListener(name, animate, true));
        window.removeEventListener('resize', schedule);
      },
    };
  }
  function open(main, inj) {
    const app = inj.get('FacAppParameter'),
      cc = inj.get('FacCCParameter'),
      http = inj.get('FacNodeHttp');
    const company = cc.getCCParameter(),
      user = app.getUser();
    assert(
      company?.AD001_NR_EMPRESA != null && company.CC001_IT_PREDIFFI == 1,
      'Confira o parâmetro de preços por filial na empresa ativa.',
    );
    const key = () =>
      JSON.stringify([
        cc.getCCParameter()?.AD001_NR_EMPRESA,
        cc.getCCParameter()?.AD002_NR_FILIAL,
        document.querySelector('[title="Empresa"]')?.textContent.trim(),
      ]);
    const initial = key(),
      el = document.createElement('section');
    el.id = 'qm';
    main.append(el);
    main.classList.add('qm-active');
    const layout = followSidebar(el, main);
    const $ = (s) => el.querySelector(s),
      all = (s) => [...el.querySelectorAll(s)];
    let shops = [],
      catalog = [],
      rows = [],
      picked = new Set(),
      editing = false,
      busy = false,
      locked = false;
    let filters = {},
      sort = 1,
      dir = 1,
      page = 0,
      size = 50,
      shown = [],
      targets = new Set();
    const changed = (r) => r.base && !same(r.base, r.now);
    const dirty = () => rows.filter(changed);
    const valid = () =>
      el.isConnected &&
      onRoute() &&
      key() === initial &&
      app.getUser() === user &&
      app.getCurrentTransaction() === B;
    active = {
      el,
      valid,
      dirty: () => dirty().length || busy,
      layout,
      close() {
        layout.stop();
        el.remove();
        main.classList.remove('qm-active');
        active = null;
      },
    };
    const check = () => assert(valid(), 'A sessão ou a filial mudou. Reabra o editor.');
    function notice(t = '', err = false) {
      const n = $('.notice');
      if (n) {
        n.textContent = t;
        n.classList.toggle('err', err);
      }
    }
    async function run(fn) {
      if (busy) return;
      busy = true;
      try {
        check();
        el.inert = true;
        await fn();
      } catch (e) {
        notice(e.message || 'Falha de comunicação. Confira a sessão.', true);
      } finally {
        busy = false;
        el.inert = false;
      }
    }
    async function post(endpoint, p) {
      check();
      const result = await http.Post(endpoint, p, false, undefined, 45000);
      check();
      assert(String(result?.Status) === '0', 'Falha em ' + (p.Query || endpoint));
      return typeof result.ResultSet === 'string' ? JSON.parse(result.ResultSet) : result.ResultSet;
    }
    async function query(path, params) {
      const a = await post('QueryApi', {
        Query: 'site/' + path,
        ...(params ? { QueryParameter: params } : {}),
      });
      assert(Array.isArray(a?.ResultSet), 'Resposta inesperada em ' + path);
      return a.ResultSet.map((r) =>
        Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase(), v])),
      );
    }
    const products = () => query(B + '/QueryGetProduto', { ENT_IT_SITUAC: 1 });
    const branches = async () =>
      (await query(P + '/QueryGetFiliais'))
        .map((x) => ({
          id: String(x.ad002_nr_filial),
          name: x.ad002_vc_filial,
        }))
        .sort((a, b) => Number(a.id) - Number(b.id));
    const individual = async (r) => {
      const data = await query(B + '/QuerySearchCodBarras', { NR_PROD: r.id });
      assert(data.length === shops.length, 'Quantidade de filiais ou códigos de barras divergente.');
      return shops.map((s) => {
        const x = data.find((d) => String(d.cc042_nr_filial) === s.id);
        assert(
          x &&
            x.ad002_it_situac == 1 &&
            x.cc045_vc_bar === r.raw.cc045_vc_bar &&
            x.cc045_vc_codref === r.raw.cc045_vc_codref &&
            !x.cc045_vc_carc &&
            !x.cc046_nr_cdcat &&
            !x.cc046_nr_cdsubcat,
          'Filial inativa, variação ou código divergente.',
        );
        return price(x, 'cc042');
      });
    };
    const snapshot = async (r) => {
      const values = await individual(r);
      if (common(r.raw)) {
        const c = price(r.raw, 'cc040');
        assert(
          values.every((v) => v[0] === c[0] && v[1] === c[1] && v[2] === 'null'),
          'Preço comum divergente.',
        );
        return [c];
      }
      assert(
        values.every((v) => ['0', '1'].includes(v[2])),
        'Venda PDV indefinida.',
      );
      return values;
    };
    function records(data) {
      const count = new Map();
      data.forEach((x) => count.set(id(x), (count.get(id(x)) || 0) + 1));
      return data
        .filter((x) => x.cc040_it_situac == 1 && ['20', '30'].includes(String(x.cc040_it_prod)))
        .map((raw) => {
          const code = id(raw);
          const blocked =
            count.get(code) !== 1 ||
            !/^\d+$/.test(code) ||
            raw.cc040_nr_grade != null ||
            raw.cc040_it_prcgrade == 2 ||
            !['1', '2'].includes(String(raw.cc040_it_pcfilial));
          return {
            id: code,
            raw,
            ref: raw.cc045_vc_codref || code,
            name: raw.cc040_vc_prod,
            group: String(raw.cc040_vc_arvgrp || raw.cc024_vc_descgrp || '')
              .split('|')
              .filter(Boolean)
              .join(' › '),
            blocked,
          };
        });
    }
    async function load() {
      el.innerHTML =
        '<div class="md-card"><div class="notice">Consultando filiais e produtos…</div><button class="md-btn" data-act="exit">Voltar</button></div>';
      [shops, catalog] = await Promise.all([branches(), products().then(records)]);
      assert(
        shops.length > 1 &&
          shops.every((s) => /^\d+$/.test(s.id) && s.name) &&
          new Set(shops.map((s) => s.id)).size === shops.length,
        'Filiais inválidas.',
      );
      picked.clear();
      rows = [];
      editing = false;
      reset();
    }
    async function edit() {
      assert(picked.size, 'Selecione produtos.');
      const list = catalog.filter((r) => picked.has(r.id));
      const issues = [],
        ready = [];
      let n = 0;
      for (const r of list) {
        notice('Preparando produtos · ' + ++n + ' de ' + list.length);
        try {
          r.base = common(r.raw) ? [price(r.raw, 'cc040')] : await snapshot(r);
        } catch (e) {
          check();
          issues.push(r.ref + ' — ' + e.message);
          continue;
        }
        ready.push(r);
        r.now = structuredClone(r.base);
        r.source = null;
      }
      assert(ready.length, issues.join('\n') || 'Sem produtos disponíveis.');
      rows = ready;
      editing = true;
      reset();
      if (issues.length) {
        const detail = document.createElement('details'),
          label = document.createElement('summary'),
          report = document.createElement('div');
        detail.className = 'err';
        label.textContent = issues.length + ' fora da edição · Ver motivos';
        report.style.whiteSpace = 'pre-line';
        report.style.maxHeight = '140px';
        report.style.overflow = 'auto';
        report.textContent = issues.join('\n');
        detail.append(label, report);
        $('.notice').before(detail);
      }
    }

    const btn = (a, t, primary = false) =>
      '<button type="button" class="md-btn ' +
      (primary ? 'md-btn-primary' : '') +
      '" data-act="' +
      a +
      '">' +
      t +
      '</button>';
    const options = (items) =>
      items.map(([k, t]) => '<option value="' + k + '">' + esc(t) + '</option>').join('');
    const ops = [
      ['set', 'Fixar preço (R$)'],
      ['plus', 'Acrescentar R$'],
      ['minus', 'Subtrair R$'],
      ['up', 'Acrescentar %'],
      ['down', 'Subtrair %'],
      ['on', 'Ativar Venda PDV'],
      ['off', 'Desativar Venda PDV'],
      ['common', 'Ativar preço comum'],
      ['split', 'Desativar preço comum'],
    ];
    const box = (attr, label, on, disabled = false) =>
      '<label class="qm-switch"><input type="checkbox" ' +
      attr +
      (on ? ' checked' : '') +
      (disabled ? ' disabled' : '') +
      '>' +
      esc(label) +
      '</label>';
    function reset() {
      filters = {};
      sort = 1;
      dir = 1;
      page = 0;
      targets = new Set(shops.map((_, i) => i));
      const cols = editing
        ? ['Código', 'Produto', 'Preço comum', 'Todas as filiais', ...shops.map((s) => s.name)]
        : ['Código', 'Produto', 'Grupo', 'Barras', 'Preço comum', 'Preço à vista'];
      el.innerHTML =
        '<div class="md-card"><div class="head bar">' +
        title +
        ' · Beta <span class="right">' +
        shops.length +
        ' filiais</span></div>' +
        '<div class="bar">' +
        btn('exit', 'Voltar') +
        '<input class="grow" id="search" placeholder="Pesquisar por código, produto ou grupo">' +
        '<select id="size" aria-label="Linhas por página">' +
        options([25, 50, 75, 100, 200].map((v) => [v, v + ' linhas'])) +
        '</select>' +
        (editing
          ? btn('undo', 'Descartar') + btn('save', 'Salvar alterações', true)
          : btn('edit', 'Editar selecionados', true)) +
        '</div></div>' +
        '<div class="md-card"><div class="head">' +
        (editing ? 'Operações em lote' : 'Selecione os produtos de venda ativos') +
        '</div>' +
        (editing
          ? '<div class="bar"><select id="op">' +
            options(ops) +
            '</select><input id="value" placeholder="Valor" inputmode="decimal" style="width:105px">' +
            '<select id="source" hidden><option value="">Filial de origem</option>' +
            options(shops.map((s, i) => [i, s.name])) +
            '</select>' +
            '<details id="dest"><summary></summary><div class="shops">' +
            box('id="allShops"', 'Todas as filiais', true) +
            shops.map((s, i) => box('data-shop="' + i + '"', s.name, true)).join('') +
            '</div></details>' +
            btn('apply', 'Aplicar aos filtrados', true) +
            '</div><small id="hint"></small>'
          : '<small>Produtos com grade, códigos internos duplicados ou modo desconhecido ficam bloqueados.</small>') +
        '<div class="bar foot"><strong id="count"></strong><span class="right" id="changes"></span></div>' +
        '<div class="notice" role="status"></div><div class="scroll"><table class="uk-table"><thead><tr>' +
        cols
          .map(
            (c, i) =>
              '<th>' +
              (i === 0 && !editing ? box('id="pickAll" aria-label="Selecionar filtrados"', '', false) : '') +
              '<button class="sort" title="' +
              esc(c) +
              '" data-sort="' +
              i +
              '">' +
              esc(c) +
              ' <span></span></button><input aria-label="Filtrar ' +
              esc(c) +
              '" data-filter="' +
              i +
              '" placeholder="Filtrar"></th>',
          )
          .join('') +
        '</tr></thead><tbody></tbody></table></div><div class="bar">' +
        btn('prev', 'Anterior') +
        '<span id="page"></span>' +
        btn('next', 'Próxima') +
        '<small class="right">' +
        (editing
          ? 'Amarelo indica edição local. Salvar inclui também alterações ocultas pelo filtro.'
          : 'A seleção inclui as outras páginas.') +
        '</small></div></div>';
      $('#size').value = size;
      if (editing) toolbar();
      draw();
    }
    function toolbar() {
      const op = $('#op').value,
        mode = ['common', 'split'].includes(op);
      $('#source').hidden = op !== 'common';
      $('#dest').hidden = mode;
      $('#value').hidden = mode || ['on', 'off'].includes(op);
      $('#dest summary').textContent =
        targets.size === shops.length ? 'Todas as filiais' : targets.size + ' filiais';
      $('#allShops').checked = targets.size === shops.length;
      $('#allShops').indeterminate = targets.size > 0 && targets.size < shops.length;
      $('#hint').textContent = mode
        ? 'O modo vale para o produto inteiro. A origem fornece os dois preços.'
        : 'O reajuste usa o preço à vista e iguala o preço a prazo. Preço comum exige todas as filiais. Venda PDV somente no modo individual.';
    }
    const isCommon = (r) => (editing ? r.now.length === 1 : common(r.raw));
    function value(r, i) {
      if (i === 0) return r.ref;
      if (i === 1) return r.name;
      if (!editing)
        return [r.group, r.raw.cc045_vc_bar, common(r.raw) ? 'Sim' : 'Não', Number(r.raw.cc040_vl_vvista)][
          i - 2
        ];
      if (i === 2) return isCommon(r) ? 'Sim' : 'Não';
      const c = i === 3 ? (isCommon(r) ? r.now[0] : null) : !isCommon(r) && r.now[i - 4];
      return c ? c[0] : null;
    }
    function text(r, i) {
      if (i === 0) return r.ref + ' ' + r.id;
      const v = value(r, i);
      if (editing && i >= 3 && v != null) {
        const c = r.now[i === 3 ? 0 : i - 4];
        return (
          money(v) +
          ' ' +
          money(c[1]) +
          ' ' +
          (c[2] === '1' ? 'sim ativo' : c[2] === '0' ? 'não desligado' : '')
        );
      }
      return !editing && i === 5 ? String(v.toFixed(2)).replace('.', ',') : v;
    }
    function cell(r, i) {
      const c = isCommon(r),
        rep = i === -1 && !c;
      if (c && i >= 0) return '<td class="off">—</td>';
      const k = i === -1 ? 0 : i,
        v = r.now[k],
        diff = !rep && !same(v, r.base[k]);
      const attr = 'data-index="' + i + '"';
      const toggle = box('data-field="pdv" ' + attr + ' aria-label="Venda PDV"', '', !rep && v[2] === '1', c);
      return (
        '<td class="' +
        (diff ? 'diff' : '') +
        '">' +
        toggle +
        '<input inputmode="decimal" class="cash" aria-label="Preço" data-field="price" ' +
        attr +
        ' value="' +
        (rep ? '' : money(v[0])) +
        '" placeholder="Replicar">' +
        '<small>' +
        (rep ? 'Replicar em todas' : c ? 'Preço comum' : 'Venda PDV') +
        (!rep && v[0] !== v[1] ? ' · Prazo R$ ' + money(v[1]) : '') +
        '</small></td>'
      );
    }
    function row(r) {
      return (
        '<tr data-id="' +
        r.id +
        '"><td class="' +
        (changed(r) ? 'changed' : '') +
        '">' +
        (!editing ? box('data-pick', '', picked.has(r.id), r.blocked) : '') +
        esc(r.ref) +
        (editing && changed(r)
          ? '<br><button type="button" data-act="revert" title="Desfazer neste produto" style="color:#1565c0;background:none;border:0;cursor:pointer">Desfazer</button>'
          : '') +
        '</td><td>' +
        esc(r.name) +
        '<small>' +
        esc(editing ? r.group : r.blocked ? 'Indisponível' : '') +
        '</small></td>' +
        (editing
          ? '<td class="' +
            (common(r.raw) !== isCommon(r) ? 'diff' : '') +
            '">' +
            box('data-field="mode"', isCommon(r) ? 'Sim' : 'Não', isCommon(r)) +
            (r.source != null ? '<small>' + esc(shops[r.source].name) + '</small>' : '') +
            '</td>' +
            cell(r, -1) +
            shops.map((_, i) => cell(r, i)).join('')
          : [2, 3, 4, 5].map((i) => '<td>' + esc(text(r, i)) + '</td>').join('')) +
        '</tr>'
      );
    }
    function affected(list) {
      const set = new Set();
      list.forEach((r) =>
        shops.forEach((_, i) => {
          if (isCommon(r) || common(r.raw) || !same(r.base[i], r.now[i])) set.add(i);
        }),
      );
      return set.size;
    }
    function summary() {
      const list = dirty();
      $('#count').textContent = shown.length + ' de ' + (editing ? rows : catalog).length + ' produtos';
      $('#changes').textContent = editing
        ? list.length + ' produtos alterados · ' + affected(list) + ' filiais afetadas'
        : picked.size + ' selecionados';
      if (editing) $('[data-act=save]').disabled = !list.length || locked;
      else {
        const available = shown.filter((r) => !r.blocked),
          n = available.filter((r) => picked.has(r.id)).length;
        $('#pickAll').checked = n > 0 && n === available.length;
        $('#pickAll').indeterminate = n > 0 && n < available.length;
      }
    }
    const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
    function draw() {
      const q = $('#search').value;
      const terms = Object.entries(filters).filter(([, v]) => v.trim());
      shown = (editing ? rows : catalog).filter(
        (r) =>
          match([r.id, r.ref, r.name, r.group, r.raw.cc045_vc_bar].join(' '), q) &&
          terms.every(([k, v]) => match(text(r, +k), v)),
      );
      shown.sort((a, b) => {
        const x = value(a, sort),
          y = value(b, sort);
        return (
          dir * (typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(x ?? '', y ?? ''))
        );
      });
      const pages = Math.max(1, Math.ceil(shown.length / size));
      page = Math.max(0, Math.min(page, pages - 1));
      $('#page').textContent = page + 1 + ' de ' + pages;
      $('[data-act=prev]').disabled = !page;
      $('[data-act=next]').disabled = page + 1 >= pages;
      all('[data-sort]').forEach(
        (b, i) => (b.querySelector('span').textContent = i === sort ? (dir === 1 ? '↑' : '↓') : ''),
      );
      $('tbody').innerHTML =
        shown
          .slice(page * size, (page + 1) * size)
          .map(row)
          .join('') || '<tr><td colspan="4">Nenhum registro encontrado.</td></tr>';
      const byId = new Map(rows.map((r) => [r.id, r]));
      all('tbody [data-index="-1"][type=checkbox]').forEach((b) => {
        const r = byId.get(b.closest('tr').dataset.id);
        if (!isCommon(r)) {
          b.checked = r.now.every((v) => v[2] === '1');
          b.indeterminate = !b.checked && r.now.some((v) => v[2] === '1');
        }
      });
      summary();
    }
    function apply(list, op, n, indices, source) {
      assert(!locked, 'Recarregue a seleção após a falha.');
      assert(list.length, 'Sem produtos disponíveis.');
      const patches = [];
      for (const r of list) {
        const c = isCommon(r);
        let now = structuredClone(r.now),
          origin = r.source;
        if (op === 'common') {
          if (c) continue;
          assert(Number.isInteger(source) && shops[source], 'Escolha uma filial de origem.');
          now = [[...now[source].slice(0, 2), null]];
          origin = source;
        } else if (op === 'split') {
          if (!c) continue;
          now = shops.map(() => [...now[0].slice(0, 2), '1']);
          origin = null;
        } else {
          const pdv = op === 'on' || op === 'off';
          if (c && (pdv || indices.length !== shops.length)) continue;
          for (const k of c ? [0] : indices) {
            if (pdv) now[k][2] = op === 'on' ? '1' : '0';
            else now[k][0] = now[k][1] = calc(now[k][0], op, n);
          }
        }
        if (!same(now, r.now)) patches.push({ r, now, origin });
      }
      patches.forEach(({ r, now, origin }) => {
        r.now = now;
        r.source = origin;
      });
      draw();
      const skipped = list.length - patches.length;
      notice(
        !patches.length
          ? 'Nenhuma mudança. Confira o valor, o modo de preço e as filiais selecionadas.'
          : skipped
            ? patches.length +
              ' de ' +
              list.length +
              ' produtos modificados. Os demais já tinham esse valor ou não se aplicam ao destino.'
            : '',
      );
    }

    // A troca simples de modo usa a rotina nativa em lote.
    function plan(r) {
      const c = r.now.length === 1;
      if (common(r.raw) !== c) {
        if (!c && r.now.every((v) => same(v, [...r.base[0].slice(0, 2), '1']))) return 'split';
        if (c && r.source != null && same(r.now[0], [...r.base[r.source].slice(0, 2), null]))
          return 'origin' + r.source;
      }
      if (c && common(r.raw) && r.now[0][0] > 0 && r.now[0][0] === r.now[0][1]) return 'prices';
      return 'full';
    }
    async function success(path, params) {
      const result = await query(path, params);
      assert(
        result.length === 1 && String(result[0].cd_erro) === '0',
        result[0]?.ds_erro || 'Sem confirmação de ' + path,
      );
      return result[0];
    }
    async function batch(kind, list) {
      if (kind === 'prices') {
        const payload = list
          .map((r) => [r.id, decimal(r.now[0][0]), decimal(r.now[0][1])].join('@'))
          .join('|');
        return success(O + '/SalvarProdutos', { ENT_VC_PROD: payload });
      }
      const params = {};
      for (const name of 'ALTUND ALTGRP ALTFRAC ALTPROD ALTCCCOM ALTCCVEN ALTCEST MARKUP ALTCTRB ALTNCM ALTCFOP ALTORG ALTSIT ALTSERV ALTBAINSVEN ALTCCPRD ALTCOMPLX ALTBLC ALTPRC ALTEMB ALTVAL'.split(
        ' ',
      ))
        params['ENT_IT_' + name] = '0';
      return success(P + '/PCC0103003_EXEC', {
        ...params,
        ENT_NR_QTDDVAL: null,
        ENT_NR_PROD: list.map((r) => r.id).join('@.@'),
        ENT_IT_ALTPCFIL: 1,
        ENT_IT_PCFILIAL: kind === 'split' ? '2' : '1',
        ENT_NR_FILORI: kind === 'split' ? null : shops[list[0].source].id,
      });
    }
    // O perfil completo só replica o formato simples identificado nos testes.
    async function prepare(r, extra) {
      const x = r.raw;
      assert(
        extra &&
          extra.cc040_it_complx == null &&
          x.cc040_it_comp == 1 &&
          x.cc040_it_prod == 20 &&
          x.cc040_it_ccprd == null &&
          x.cc040_nr_infnut == null &&
          x.cc040_vc_infnut == null &&
          x.cc040_nr_rendsec == null &&
          x.cc040_nr_uprod == null &&
          x.cc045_vc_bar &&
          x.cc045_vc_codref &&
          cents(x.cc040_vl_custo) === 0,
        'Cadastro fora do perfil simples validado (venda, custo zero, sem receita ou composição especial).',
      );
      const islands = await query(B + '/QueryGetIlhasImpressaoVinculadas', {
        ENT_NR_PROD: r.id,
        ENT_NR_CODGRP: x.cc040_nr_codgrp,
      });
      assert(!islands.length, 'Vínculo de impressão exige edição nativa nesta beta.');
      const param = { Action: 'U', CC040_IT_COMPLX: 1, CC040_NR_RENDSEC: null, ENT_VC_ILHAS: null };
      for (const key of fields) {
        const field = key.replace(/^ENT_/, 'CC040_').toLowerCase();
        assert(Object.hasOwn(x, field), 'Campo ausente no cadastro ' + field);
        param[key] = x[field];
      }
      param.CC040_VL_CUSTO = 0;
      param.CC040_IT_PCFILIAL = isCommon(r) ? '1' : '2';
      if (isCommon(r)) {
        param.CC040_VL_VVISTA = decimal(r.now[0][0]);
        param.CC040_VL_VPRAZO = decimal(r.now[0][1]);
      }
      return param;
    }
    async function full(r, param) {
      const GUID = crypto.randomUUID().replaceAll('-', '');
      const Parameter = r.now.map(([a, b, pdv], i) => ({
        NR_NUM01: r.id,
        VC_ALFA01: r.raw.cc045_vc_bar,
        VC_ALFA02: r.raw.cc045_vc_codref,
        NR_NUM02: isCommon(r) ? '0.00' : 0,
        NR_NUM03: decimal(a),
        NR_NUM04: decimal(b),
        IT_INT03: isCommon(r) ? 0 : shops[i].id,
        IT_INT04: pdv ?? '1',
      }));
      const result = await post('MultiParamInsertLegacy', { GUID, TypeReg: 1, Schema: 'CC', Parameter });
      assert(
        Number(result?.Inserted) === Parameter.length,
        'Quantidade de registros temporários divergente.',
      );
      const ret = await success(B + '/PCC02001_EXEC', { ...param, CC040_VC_GUID: GUID });
      assert(String(ret.nr_prod) === r.id, 'Identificador de retorno divergente.');
      await post('LogApi', {
        Log: { VC_TRANSACTION: B, IT_OCORR: 30, VC_OCORR: 'Atualizou registro.' },
        Transaction: B,
      });
      await post('SyncTableApi', { CurrentProfile: B });
    }
    function confirmSave(msg) {
      if (!window.UIkit?.modal?.confirm || UIkit.modal.confirm.length < 3)
        return Promise.resolve(confirm(msg));
      return new Promise((resolve) =>
        UIkit.modal.confirm(
          esc(msg).replace(/\n/g, '<br>'),
          () => resolve(true),
          () => resolve(false),
          { labels: { Ok: 'Salvar alterações', Cancel: 'Cancelar' }, bgclose: false, keyboard: false },
        ),
      );
    }
    async function save() {
      const list = dirty();
      if (!list.length || locked) return;
      const n = list.filter((r) => common(r.raw) !== isCommon(r)).length;
      const heavy = list.filter((r) => plan(r) === 'full');
      const visible = new Set(shown);
      const hidden = list.filter((r) => !visible.has(r)).length;
      const msg =
        'Salvar ' +
        list.length +
        ' produtos em ' +
        affected(list) +
        ' filiais? ' +
        hidden +
        ' fora do filtro atual.\n' +
        n +
        ' trocas de modo. O preço comum substitui os valores individuais.\n' +
        heavy.length +
        ' cadastros exigem gravação completa. Não há reversão automática.\n' +
        list
          .slice(0, 8)
          .map((r) => r.ref + ' · ' + r.name)
          .join('\n') +
        (list.length > 8 ? '\n…' : '');
      if (!(await confirmSave(msg))) return;
      check();
      notice('Conferindo cadastro e filiais antes da gravação…');
      const [fresh, branchesNow, extras] = await Promise.all([
        products(),
        branches(),
        heavy.length ? query(P + '/QueryGetProdutos') : [],
      ]);
      assert(same(shops, branchesNow), 'Filiais alteradas. Reabra o editor.');
      const groups = new Map(),
        prepared = new Map(),
        errors = [];
      const freshById = new Map(),
        extraById = new Map();
      for (const x of fresh) freshById.set(id(x), freshById.has(id(x)) ? null : x);
      for (const x of extras) extraById.set(id(x), extraById.has(id(x)) ? null : x);
      for (const [i, r] of list.entries()) {
        notice('Conferindo ' + (i + 1) + ' de ' + list.length + ' · ' + r.ref);
        try {
          // Em preço comum puro, os dois valores já vêm no cadastro recém-consultado.
          const latest = freshById.get(r.id);
          assert(
            latest &&
              same(latest, r.raw) &&
              (plan(r) === 'prices'
                ? same([price(latest, 'cc040')], r.base)
                : same(await snapshot(r), r.base)),
            'Cadastro alterado desde a seleção. Recarregue.',
          );
          const k = plan(r);
          if (k === 'full') prepared.set(r, await prepare(r, extraById.get(r.id)));
          if (!groups.has(k)) groups.set(k, []);
          groups.get(k).push(r);
        } catch (e) {
          errors.push(r.ref + ' — ' + e.message);
        }
      }
      assert(
        !errors.length,
        'Nada enviado. Use Desfazer nos itens indicados ou recarregue a seleção.\n' + errors.join('\n'),
      );
      let sent = [],
        done = 0;
      try {
        for (const [k, group] of groups) {
          const limit = k === 'full' ? 1 : k === 'prices' ? 50 : 2;
          for (let i = 0; i < group.length; i += limit) {
            sent = group.slice(i, i + limit);
            notice('Salvando ' + (done + 1) + ' de ' + list.length + ' · ' + sent[0].ref);
            if (k === 'full') await full(sent[0], prepared.get(sent[0]));
            else await batch(k, sent);
            done += sent.length;
          }
        }
      } catch (e) {
        errors.push('Envio interrompido em ' + sent.map((r) => r.ref).join(', ') + ' — ' + e.message);
      }
      locked = true;
      try {
        notice('Relendo valores gravados…');
        const after = new Map((await products()).map((x) => [id(x), x]));
        let verified = 0;
        for (const r of list) {
          try {
            notice('Conferindo retorno · ' + r.ref + ' · ' + (verified + 1) + ' de ' + list.length);
            const raw = after.get(r.id);
            assert(
              raw && common(raw) === isCommon(r) && same(await snapshot({ ...r, raw }), r.now),
              'Modo, preço ou Venda PDV sem confirmação.',
            );
            r.raw = raw;
            r.base = structuredClone(r.now);
            r.source = null;
            verified++;
          } catch (e) {
            errors.push(r.ref + ' — ' + e.message);
          }
        }
        locked = !!errors.length;
        draw();
        notice(
          verified +
            ' de ' +
            list.length +
            ' produtos conferidos.' +
            (locked
              ? '\nConfira antes de repetir. Clique em Recarregar para voltar à seleção.\n' +
                errors.join('\n')
              : ''),
          locked,
        );
      } finally {
        if (locked) {
          $('[data-act=undo]').textContent = 'Recarregar';
          $('[data-act=save]').disabled = true;
        }
      }
    }
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('.cash')) {
        e.preventDefault();
        e.target.blur();
      }
    });
    el.oninput = (e) => {
      const t = e.target;
      if (t.id === 'search' || t.hasAttribute('data-filter')) {
        if (t.dataset.filter != null) filters[t.dataset.filter] = t.value;
        page = 0;
        draw();
        $('.scroll').scrollTop = 0;
      }
    };
    el.onchange = (e) => {
      const t = e.target,
        d = t.dataset;
      try {
        if (t.id === 'size') {
          size = +t.value;
          page = 0;
          draw();
        }
        if (t.id === 'op') toolbar();
        if (t.id === 'pickAll') {
          for (const r of shown) if (!r.blocked) picked[t.checked ? 'add' : 'delete'](r.id);
          draw();
        }
        if (t.id === 'allShops' || d.shop != null) {
          if (t.id === 'allShops') all('[data-shop]').forEach((b) => (b.checked = t.checked));
          targets = new Set(all('[data-shop]:checked').map((b) => +b.dataset.shop));
          toolbar();
        }
        const code = t.closest('tr')?.dataset.id;
        if (d.pick != null) {
          picked[t.checked ? 'add' : 'delete'](code);
          summary();
        }
        if (!d.field) return;
        const r = rows.find((x) => x.id === code),
          i = +d.index;
        if (d.field === 'mode') {
          let source;
          if (t.checked) {
            if (!$('#source').hidden && $('#source').value !== '') source = +$('#source').value;
            else {
              const answer = prompt(
                'Código da filial de origem\n' + shops.map((s) => s.id + ' — ' + s.name).join('\n'),
              );
              if (answer == null) {
                draw();
                return;
              }
              source = shops.findIndex((s) => s.id === answer.trim());
            }
          }
          apply([r], t.checked ? 'common' : 'split', 0, [], source);
        } else {
          const indices = i < 0 ? shops.map((_, j) => j) : [i];
          apply(
            [r],
            d.field === 'price' ? 'set' : t.checked ? 'on' : 'off',
            d.field === 'price' ? cents(t.value) : 0,
            indices,
          );
        }
      } catch (error) {
        draw();
        notice(error.message, true);
      }
    };
    el.onclick = (e) => {
      const button = e.target.closest('button');
      if (!button || busy) return;
      const { act, sort: s } = button.dataset;
      if (s != null) {
        dir = sort === +s ? -dir : 1;
        sort = +s;
        page = 0;
        draw();
        return;
      }
      run(async () => {
        if (act === 'exit' || act === 'undo') {
          if (dirty().length && !confirm('Descartar as edições locais pendentes?')) return;
          if (locked || (act === 'exit' && editing)) {
            locked = false;
            await load();
            return;
          }
          if (act === 'exit') {
            active.close();
            return;
          }
          rows.forEach((r) => {
            r.now = structuredClone(r.base);
            r.source = null;
          });
          draw();
          notice();
        }
        if (act === 'revert' && !locked) {
          const r = rows.find((row) => row.id === button.closest('tr').dataset.id);
          r.now = structuredClone(r.base);
          r.source = null;
          draw();
          notice();
        }
        if (act === 'edit') await edit();
        if (act === 'save') await save();
        if (act === 'prev' || act === 'next') {
          page += act === 'prev' ? -1 : 1;
          draw();
          $('.scroll').scrollTop = 0;
        }
        if (act === 'apply') {
          const op = $('#op').value;
          assert($('#dest').hidden || targets.size, 'Selecione pelo menos uma filial.');
          $('#dest').open = false;
          apply(
            shown,
            op,
            $('#value').hidden ? 0 : cents($('#value').value),
            [...targets],
            $('#source').value === '' ? null : +$('#source').value,
          );
        }
      });
    };
    run(load);
  }
});

// ==UserScript==
// @name         Cloudfy - Insumos vs. Produtos [Beta]
// @namespace    qook.cloudfy.beta
// @version      0.1.4
// @match        https://app.cloudfy.net.br/site/*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-insumos-produtos.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-insumos-produtos.user.js
// ==/UserScript==

// Qook Tools · somente um canal executa em cada página.
((runTool) => {
  'use strict';
  const meta = GM_info.script;
  const id = 'cloudfy-insumos-produtos';
  const channel = meta.namespace.endsWith('.beta') ? 'beta' : 'scripts';
  const root = document.documentElement;
  const marker = 'data-qook-' + id;
  const report = () => document.dispatchEvent(new CustomEvent('qook:version', {
    detail: JSON.stringify({ id, channel, version: meta.version, active: root.getAttribute(marker) === channel })
  }));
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
  const route = () => /^#\/H02SF0104S(?:[/?&]|$)/i.test(location.hash);
  const columns = [
    ['QIP_NR_QTD', 'Qtd. na receita', 4],
    ['QIP_NR_REND', 'Rendimento', 4],
    ['QIP_NR_CONSUMO', 'Qtd. por unidade', 4],
    ['QIP_VL_UNIT', 'Custo unitário (R$)', 2],
    ['QIP_VL_TOTAL', 'Custo na receita (R$)', 2]
  ];
  const clean = v => String(v ?? '').trim().toUpperCase();
  const number = v => clean(v) && Number.isFinite(Number(v)) ? Number(v) : null;
  const round = n => Number(n.toFixed(10));

  // O relatório traz códigos de exibição. A ficha exige o ID interno do produto.
  function indexByCode(records, id, ref) {
    const index = new Map();
    for (const row of records) {
      for (const key of new Set([clean(row[id]), clean(row[ref])])) {
        if (!key) continue;
        if (!index.has(key)) index.set(key, []);
        index.get(key).push(row);
      }
    }
    return (key, name, field) => (index.get(clean(key)) || []).filter(r => clean(r[field]) === clean(name));
  }

  // Arredonda só após somar as parcelas, inclusive nos empates como 12,655.
  function decimal(value, places) {
    const scale = 10 ** places;
    return Math.sign(value) * Math.round(round(Math.abs(value) * scale)) / scale;
  }

  function values(product, parts, lastCosts) {
    const units = new Set(parts.map(p => clean(p.CC041_VC_CODUND)));
    const yieldQty = number(product.CC040_NR_QTDEREC);
    const result = {QIP_NR_REND: yieldQty, QIP_VC_UND: null, QIP_NR_QTD: null,
      QIP_NR_CONSUMO: null, QIP_VL_UNIT: null, QIP_VL_TOTAL: null};
    if (!parts.length || units.size !== 1 || units.has('') ||
        new Set(parts.map(p => p.CC041_NR_PRODCOMP)).size !== 1) return result;
    result.QIP_VC_UND = [...units][0];
    const quantities = parts.map(p => number(p.CC041_NR_QTPRODCOMP));
    if (quantities.includes(null)) return result;
    const total = round(quantities.reduce((a,b) => a+b,0));
    result.QIP_NR_QTD = total;
    if (yieldQty > 0) result.QIP_NR_CONSUMO = decimal(total / yieldQty,4);
    // CC041_VL_CUSTOM e CC040_VL_CUSTO são custos médios e não entram no cálculo.
    const costs = parts.map(p => lastCosts.get(clean(p.CC041_NR_PRODCOMP)) ?? number(p.CC041_VL_CUSTO));
    if (!costs.includes(null)) {
      if (new Set(costs).size === 1) result.QIP_VL_UNIT = costs[0];
      result.QIP_VL_TOTAL = decimal(costs.reduce((sum,c,i) => sum + c * quantities[i],0),2);
    }
    return result;
  }

  const batchSize = 50, intervalMs = 30;
  const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
  // Uma fila por página, inclusive quando Visualizar é acionado novamente.
  let queue = Promise.resolve();
  let nextRequest = 0, count = 0;
  function query(service, name, params, alive) {
    const task = queue.then(async () => {
      const pause = nextRequest - Date.now();
      if (pause > 0) await wait(pause);
      if (!alive()) return [];
      if (name === "QueryGetProduto") count = 0;
      const pauseAfter = name === "QuerySearchProdComposto" && ++count % batchSize === 0;
      try {
        const result = await request(service,name,params);
        nextRequest = pauseAfter ? Date.now() + intervalMs : 0;
        return result;
      } catch (error) {
        nextRequest = Date.now() + 1000;
        throw error;
      }
    });
    queue = task.catch(() => {});
    return task;
  }

  function request(service, name, params) {
    return new Promise((resolve,reject) => {
      const timer = setTimeout(() => reject(Error('Tempo esgotado')), 45000);
      const fail = () => { clearTimeout(timer); reject(Error('Consulta indisponível')); };
      try {
        service.Exec({Query:'H02SF0102B/' + name, Parameters:params, ShowWaitWindow:false, Timeout:40000, OnError:fail,
          OnSucess(rows) {
            clearTimeout(timer);
            if (!Array.isArray(rows)) return fail();
            resolve(rows.map(row => Object.fromEntries(Object.entries(row).map(([k,v]) => [k.toUpperCase(),v]))));
          }});
      } catch { fail(); }
    });
  }

  async function enrich(rows, service, alive, progress) {
    const catalog = await query(service,'QueryGetProduto',{ENT_IT_SITUAC:1},alive);
    if (!alive()) return;
    const lastCosts = new Map(catalog.map(p => [clean(p.CC040_NR_PROD),number(p.CC040_VL_CULTCOM)]));
    const find = indexByCode(catalog,'CC040_NR_PROD','CC045_VC_CODREF');
    const tasks = new Map(), updates = new Map();
    for (const row of rows) {
      const matches = find(row.CC040_VC_CODPRO,row.CC040_VC_PRO,'CC040_VC_PROD');
      const id = matches[0]?.CC040_NR_PROD;
      if (!id || matches.some(p => p.CC040_NR_PROD !== id)) continue;
      if (!tasks.has(id)) tasks.set(id,{product:matches[0], targets:[]});
      tasks.get(id).targets.push(row);
    }
    let done = 0;
    if (tasks.size) progress(0,tasks.size);
    for (const [id,{product,targets}] of tasks) {
      if (!alive()) return;
      try {
        const recipe = await query(service,'QuerySearchProdComposto',{NR_PROD:id},alive);
        if (!alive()) return;
        const direct = recipe.filter(p => String(p.TP_REG)==='1' && !Number(p.CC041_NR_SEQPAI)
          && clean(p.CC041_NR_PROD)===clean(id));
        const lookup = indexByCode(direct,'CC041_NR_PRODCOMP','CC045_VC_CODREF');
        for (const row of targets) {
          const parts = lookup(row.CC040_VC_CODINS,row.CC040_VC_INS,'CC041_VC_PRODCOMP');
          updates.set(row,values(product,parts,lastCosts));
        }
      } catch { /* Mantém a linha disponível, sem inventar custos ou quantidades. */ }
      if (alive()) progress(++done,tasks.size);
    }
    return updates;
  }

  function workbook(rows,visible) {
    const utf = new TextEncoder();
    const xml = v => String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const ns = 'http://schemas.openxmlformats.org/';
    const sheet = ns+'spreadsheetml/2006/main';
    const rel = ns+'officeDocument/2006/relationships';
    const link = (kind,target) => `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${kind}" Target="${target}"/></Relationships>`;
    const groups = new Map();
    for (const row of rows) {
      const key = JSON.stringify([row.CC040_VC_CODPRO,row.CC040_VC_PRO]);
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(row);
    }
    const units = [...new Set(rows.map(r=>r.QIP_VC_UND).filter(Boolean))];
    const numFormats = ['0.0000','"R$" #,##0.00',...units.map(u =>
      '0.0000###### "' + String(u).replace(/["\\]/g,'') + '"')];
    const formats = numFormats.map((f,i)=>'<numFmt numFmtId="'+(164+i)+'" formatCode="'+xml(f).replaceAll('"','&quot;')+'"/>').join('');
    const xf = (font,fill,align,extra='',num=0) =>
      `<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="0" xfId="0" applyAlignment="1" applyFont="1" applyFill="1" applyNumberFormat="1"><alignment horizontal="${align}" vertical="center" ${extra}/></xf>`;
    const styles = [xf(0,0,'general'),xf(1,2,'left'),xf(2,3,'left','wrapText="1"'),xf(0,0,'left','indent="2" wrapText="1"'),
      ...numFormats.map((_,i)=>xf(0,0,'right','',164+i))];
    const totalStyle = styles.push(xf(2,3,'right','',165))-1;
    const styleSheet = `<styleSheet xmlns="${sheet}"><numFmts count="${numFormats.length}">${formats}</numFmts>
      <fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FF284957"/><sz val="11"/><name val="Calibri"/></font></fonts>
      <fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF526F7C"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE0EEF3"/></patternFill></fill></fills>
      <borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
      <cellXfs count="${styles.length}">${styles.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const extra = [
      ['CC040_VC_BXVEND','Baixa na venda',18,0],
      ['QIP_NR_REND','Rendimento',18,4],
      ['QIP_NR_CONSUMO','Qtd. por unidade',22,4],
      ['QIP_VL_UNIT','Custo unitário (R$)',23,5],
      ['QIP_VL_TOTAL','Custo na receita (R$)',25,5]
    ].filter(([key])=>visible.has(key));
    const headings = ['Código','Produto / Insumo','Qtd. na receita',...extra.map(c=>c[1])];
    const widths = [17,56,24,...extra.map(c=>c[2])];
    const unitCol = extra.findIndex(([key])=>key==='QIP_VL_UNIT');
    const lines = [];
    function add(data,style,child=false,group=null) {
      const n = lines.length+1;
      const height = Math.max(child?21:26,16*Math.ceil(String(data[1]).length/44));
      const cells = data.map((v,j)=>{
        const attrs = 'r="'+String.fromCharCode(65+j)+n+'" s="'+style[j]+'"';
        if (group && extra[j-3]?.[0]==='QIP_VL_TOTAL') {
          const col = String.fromCharCode(65+j);
          const range = col+(n+1)+':'+col+(n+group.length);
          const complete = group.every(row=>Number.isFinite(row.QIP_VL_TOTAL));
          const sum = complete ? decimal(group.reduce((acc,row)=>acc+row.QIP_VL_TOTAL,0),2) : '';
          const formula = 'IF(COUNT('+range+')='+group.length+',SUM('+range+'),"")';
          return '<c '+attrs+' t="'+(complete?'n':'str')+'"><f>'+formula+'</f><v>'+sum+'</v></c>';
        }
        if (v==null) return '<c '+attrs+'/>';
        if (child && extra[j-3]?.[0]==='QIP_VL_TOTAL' && Number.isFinite(data[2]) &&
            unitCol>=0 && Number.isFinite(data[3+unitCol])) {
          const ref = String.fromCharCode(68+unitCol)+n;
          return '<c '+attrs+' t="n"><f>IF(COUNT(C'+n+','+ref+')=2,ROUND(C'+n+'*'+ref+',2),"")</f><v>'+v+'</v></c>';
        }
        if (Number.isFinite(v)) return '<c '+attrs+' t="n"><v>'+v+'</v></c>';
        return '<c '+attrs+' t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
      });
      lines.push(`<row r="${n}" ht="${height}" customHeight="1" outlineLevel="${child?1:0}">${cells.join('')}</row>`);
    }
    add(headings,headings.map(()=>1));
    for (const group of groups.values()) {
      const p = group[0];
      add([p.CC040_VC_CODPRO,p.CC040_VC_PRO,null,...extra.map(([k])=>k==='QIP_NR_REND'?p[k]:null)],headings.map((_,j)=>extra[j-3]?.[0]==='QIP_VL_TOTAL'?totalStyle:2),false,group);
      for (const r of group) {
        const unit = units.indexOf(r.QIP_VC_UND);
        add([r.CC040_VC_CODINS,r.CC040_VC_INS,r.QIP_NR_QTD,...extra.map(([k])=>k==='QIP_NR_REND'?null:r[k])],
          [0,3,unit<0?4:6+unit,...extra.map(c=>c[3])],true);
      }
    }
    const files = {
      '[Content_Types].xml': `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      '_rels/.rels': link('officeDocument','xl/workbook.xml'),
      'xl/workbook.xml': `<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="Insumos vs Produtos" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': link('worksheet','worksheets/sheet1.xml').replace('</Relationships>',`<Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`),
      'xl/styles.xml':styleSheet,
      'xl/worksheets/sheet1.xml': `<worksheet xmlns="${sheet}"><sheetPr><outlinePr summaryBelow="0"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18" outlineLevelRow="1"/><cols>${widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')}</cols><sheetData>${lines.join('')}</sheetData></worksheet>`
    };
    // ZIP sem compressão. As referências ficam como texto, inclusive zeros à esquerda.
    const short = n => [n&255,n>>>8&255], long = n => [...short(n),...short(n>>>16)];
    const bytes = (...items) => Uint8Array.from(items.flat());
    const local = [], central = [];
    let offset = 0, size = 0;
    for (const [path,content] of Object.entries(files)) {
      const name = [...utf.encode(path)], data = utf.encode(content);
      let crc = -1;
      for (const b of data) {
        crc ^= b;
        for (let i=0;i<8;i++) crc = (crc>>>1) ^ ((crc&1) ? 0xedb88320 : 0);
      }
      const fields = [short(20),short(0),short(0),short(0),short(33),long(~crc),long(data.length),long(data.length),short(name.length),short(0)];
      const head = bytes(long(0x04034b50),fields.flat(),name);
      const entry = bytes(long(0x02014b50),short(20),fields.flat(),short(0),short(0),short(0),long(0),long(offset),name);
      local.push(head,data); central.push(entry);
      offset += head.length+data.length; size += entry.length;
    }
    return new Blob([...local,...central,bytes(long(0x06054b50),long(0),short(central.length),short(central.length),long(size),long(offset),short(0))],
      {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }


  async function download(grid) {
    const rows = await grid.GetDataReport();
    const visible = grid.Columns.filter(c => c.sknVisible !== false && c.sknField);
    if (!visible.length || !rows?.length) throw Error('Selecione as colunas e confira os filtros.');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(workbook(rows,new Set(visible.map(c=>c.sknField))));
    link.download = 'Insumos por produto.xlsx';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),60000);
  }

  function register(grid,compile) {
    let prefs = {};
    try { prefs = JSON.parse(localStorage.getItem(grid.getNomeTransacao())) || {}; } catch {}
    for (const [key,title,places] of columns) {
      if (grid.Columns.some(c => c.sknField === key)) continue;
      const fmt = places && new Intl.NumberFormat('pt-BR',{minimumFractionDigits:places, maximumFractionDigits:key==='QIP_NR_CONSUMO' || key==='QIP_VL_TOTAL' ? places : 10});
      const holder = angular.element('<div></div>');
      holder.data('$comDataGridController',{AddColumn(col) {
        col.getColumnText = () => title;
        col.sknVisible = prefs[title+key] !== false;
        col.sknReportTotalizar = false;
        col.GetLabelField = row => {
          const v = typeof row === 'object' ? row?.[key] : row;
          if (v == null) return undefined;
          const label = fmt ? fmt.format(v) : v;
          return key==='QIP_NR_QTD' && row?.QIP_VC_UND ? label+' '+row.QIP_VC_UND : label;
        };
        // ReportApi transforma zero numérico em null antes de chamar a fábrica.
        // Object(0) passa pela verificação booleana e serializa como número no JSON.
        col.sknCellFactoryReport = ({Data}) => key==='QIP_NR_QTD' && Data?.QIP_VC_UND
          ? col.GetLabelField(Data) : Data?.[key] === 0 ? Object(0) : Data?.[key];
        grid.Columns.push(col);
        if (grid.ColumnsReport && grid.ColumnsReport !== grid.Columns) grid.ColumnsReport.push(col);
      }});
      const node = angular.element('<com-column skn-field="'+key+'" skn-text="'+title+
        '" skn-align="'+(places?'right':'center')+'" skn-sort-numerico="'+!!places+'"></com-column>');
      holder.append(node);
      compile(node)(grid);
    }
  }

  const mounted = new WeakSet();
  function bind(grid,bar,injector,root) {
    root.classList.add('qip-report');
    const style = document.createElement('style');
    style.textContent = `
      .qip-report .qip-loading {display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 12px}
      .qip-report .qip-loading[hidden] {display:none}
      .qip-report .qip-loading progress {flex:1 1 160px;height:5px;border:0;border-radius:3px;
        overflow:hidden;background:#e3ebee;accent-color:#607d8b}
      .qip-report progress::-webkit-progress-bar {background:#e3ebee}
      .qip-report progress::-webkit-progress-value {background:#607d8b;transition:width 100ms linear}
      .qip-report progress::-moz-progress-bar {background:#607d8b}
      .qip-report .uk-overflow-container {overflow-x:auto}
      .qip-report table.uk-table {width:100%;table-layout:auto!important}
      .qip-report table.uk-table :is(th,td) {
        box-sizing:border-box; width:auto!important; max-width:none!important;
        padding:9px 10px!important; white-space:normal!important; overflow-wrap:anywhere;
      }
      .qip-report table.uk-table thead th {white-space:nowrap!important}
      .qip-report table.uk-table thead th>div {padding-right:22px;line-height:20px}
      .qip-report table.uk-table thead input {width:100%;min-width:0;max-width:100%;box-sizing:border-box}
      .qip-report table.uk-table tbody td.clAlign-right {white-space:nowrap!important}
      .qip-report table.uk-table tbody td span {white-space:inherit;overflow-wrap:anywhere}
      .qip-report table.uk-table thead th:nth-child(2),
      .qip-report table.uk-table thead th:nth-child(4) {min-width:210px;width:19%!important}
    `;
    root.append(style);
    register(grid,injector.get('$compile'));
    const service = injector.get('FacQuery');
    const context = () => {
      const company = injector.get('FacCCParameter').getCCParameter();
      return [company?.AD001_NR_EMPRESA,company?.AD002_NR_FILIAL].join('/');
    };
    const loading = document.createElement('div');
    loading.className = 'qip-loading uk-text-small';
    loading.hidden = true;
    const label = document.createElement('span');
    const meter = document.createElement('progress');
    meter.setAttribute('aria-label','Fichas técnicas processadas');
    loading.append(label,meter);
    bar.before(loading);
    const note = document.createElement('span');
    note.className = 'uk-text-muted uk-text-small';
    note.setAttribute('role','status');
    note.style.marginRight = 'auto';
    const excel = document.createElement('button');
    excel.type = 'button';
    excel.className = 'md-btn md-btn-success md-btn-wave-light';
    excel.textContent = 'XLSX';
    excel.title = 'Exportar insumos agrupados por produto, com quantidades e unidades';
    excel.style.marginRight = '10px';
    excel.onclick = () => download(grid).catch(() => {
      note.textContent = 'Confira as colunas e os filtros ou use Exportar.';
    });
    bar.prepend(note,excel);
    let version = 0, busy = false;
    const original = grid.OnExport;
    grid.OnExport = function(...args) {
      if (busy) { note.textContent = 'Aguarde as fichas técnicas para exportar.'; return; }
      return original.apply(this,args);
    };
    grid.$watchCollection('sknDataProvider', async rows => {
      const run = ++version, company = context();
      const alive = () => run === version && !grid.$$destroyed && route() &&
        grid.sknDataProvider === rows && context() === company;
      busy = !!rows?.length;
      excel.disabled = true;
      note.textContent = '';
      loading.hidden = !busy;
      meter.removeAttribute('value');
      label.textContent = 'Consultando produtos…';
      if (!busy) return;
      try {
        const updates = await enrich(rows,service,alive,(n,total) => {
          meter.max = total;
          meter.value = n;
          label.textContent = 'Fichas técnicas · '+n+' de '+total+' · '+Math.floor(n*100/total)+'%';
        });
        if (!alive()) return;
        grid.$evalAsync(() => {
          if (!alive()) return;
          let missing = 0;
          for (const row of rows) {
            const data = updates.get(row);
            row.QIP_VC_UND = data?.QIP_VC_UND ?? null;
            for (const [key] of columns) row[key] = data?.[key] ?? null;
            if (columns.some(([key]) => row[key] == null)) missing++;
          }
          grid.setDataProvider(rows);
          loading.hidden = true;
          busy = false;
          excel.disabled = false;
          note.textContent = missing ? missing+' de '+rows.length+' linhas com dados incompletos. Campos vazios indicam dados indisponíveis.' : '';
        });
      } catch {
        if (alive()) {
          loading.hidden = true;
          busy = false;
          excel.disabled = false;
          note.textContent = 'Fichas indisponíveis. Confira o acesso a Produtos e clique em Visualizar novamente.';
        }
      }
    });
    mounted.add(grid);
  }
  function mount() {
    if (!route() || !window.angular) return;
    for (const bar of document.querySelectorAll('.comToolBar')) {
      for (let node=bar.parentElement;node;node=node.parentElement) {
        const el = angular.element(node), grid = el.isolateScope?.();
        if (!Array.isArray(grid?.Columns) || !grid.setDataProvider) continue;
        if (!mounted.has(grid) && !grid.$$destroyed &&
            ['CC040_VC_CODINS','CC040_VC_CODPRO','CC040_VC_BXVEND'].every(k => grid.Columns.some(c => c.sknField===k))) {
          bind(grid,bar,el.injector(),node);
        }
        break;
      }
    }
  }
  setInterval(mount,500);
  mount();
});

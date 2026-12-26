// ==UserScript==
// @name         Qook Auditoria [Beta]
// @namespace    qook.cloudfy.beta
// @version      1.1.2
// @match        https://app.cloudfy.net.br/site/*
// @grant        none
// @noframes
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-auditoria.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-auditoria.user.js
// ==/UserScript==

// Gerado a partir de core/ e modules/. Edite os arquivos de origem.
(()=>{
'use strict';
if(window.top!==window.self)return;
// Um registro por aba, inclusive com vários pacotes instalados.
function runtime() {
  const symbol=Symbol.for('qook.core.v1');
  if(window[symbol]) return window[symbol];
  const tasks=new Set();
  const route=()=>location.hash.split(/[?&]/)[0].replace(/^#\/?/,'').split('/')[0].toUpperCase();
  function identity(){
    try {
      const ng=window.angular;
      const app=ng?.element(document.body).injector()?.get('FacAppParameter');
      const user=app?.getUser(), b=user?.CompanyBranch;
      if(b?.CompanyNumber!=null && b.BranchNumber!=null)
        return [user.UserNr,b.CompanyNumber,b.BranchNumber].join('/');
    } catch {}
    return document.querySelector('#header_main [title="Empresa"]')?.textContent.trim()||'';
  }
  function refresh(){
    for(const update of tasks) {
      try {update();} catch(error){console.error('[Qook Core]',error);}
    }
  }
  function poll(test,fn,interval) {
    let timer;
    function update(){
      if(test(route())) {
        if(timer==null) timer=setInterval(fn,interval);
      } else if(timer!=null) {
        clearInterval(timer);
        timer=null;
        fn(); // última passagem para desmontar os componentes da tela anterior
      }
    }
    tasks.add(update);
    update();
  }
  function screen(test,mount){
    let current,stop;
    function update(){
      const next=test(route())?identity():null;
      if(next===current) return;
      stop?.();
      current=next;
      if(next===null) return;
      const controller=new AbortController(), signal=controller.signal;
      const onExit=fn=>signal.addEventListener('abort',fn,{once:true});
      stop=()=>controller.abort();
      const listen=(target,event,fn,capture=false)=>target.addEventListener(event,fn,{capture,signal});
      const every=(fn,ms)=>{const timer=setInterval(fn,ms);onExit(()=>clearInterval(timer));};
      const later=(fn,ms)=>setTimeout(()=>{if(!signal.aborted)fn();},ms);
      const css=text=>{
        const node=document.createElement('style');
        node.textContent=text;
        document.head.append(node);
        onExit(()=>node.remove());
      };
      try {mount({signal,listen,onExit,every,later,css,identity});}
      catch(error){stop();console.error('[Qook Core]',error);}
    }
    tasks.add(update);
    update();
    // A troca de filial pode ocorrer sem alterar o endereço.
    poll(test,update,1200);
  }
  window.addEventListener('hashchange',refresh);
  window.addEventListener('pageshow',refresh);
  return window[symbol]=Object.freeze({poll,screen,identity});
}
const Qook=runtime();
function install(id,channel,load) {
  const root=document.documentElement;
  const marker='data-qook-'+id;
  const report=()=>document.dispatchEvent(new CustomEvent('qook:version',{
    detail:JSON.stringify({id,channel,version:GM_info.script.version,active:root.getAttribute(marker)===channel})
  }));
  document.addEventListener('qook:inventory',report);
  report();
  const preferred=localStorage.getItem('qook.channel.'+id);
  if(preferred && preferred!==channel) setTimeout(start,750);
  else start();
  function start(){
    if(root.hasAttribute(marker)) return;
    root.setAttribute(marker,channel);
    report();
    load(mount);
  }
  function mount(legacy,run){
    const key='data-qook-'+legacy;
    if(root.hasAttribute(key))return;
    root.setAttribute(key,id);
    try {run();} catch(error){console.error('[Qook]',legacy,error);}
  }
}

install('qook-auditoria','beta',mount=>{
mount('cloudfy-auditoria-praca',()=>{
  'use strict';

  const instance = Symbol.for('qook.cloudfy.editor-praca');
  if (window[instance]) return;
  window[instance] = true;

  const route = 'H02SF0101R';
  const panelId = 'qook-praca-editor';
  const fieldSelector = '[skn-field="RS.CC038_VC_PRACA"]';
  const colorNames = [
    'Vermelho', 'Azul', 'Verde', 'Amarelo', 'Laranja', 'Roxo', 'Rosa',
    'Turquesa', 'Ciano', 'Índigo', 'Marrom', 'Cinza', 'Azul acinzentado',
    'Lima', 'Âmbar', 'Laranja escuro', 'Verde escuro', 'Azul claro'
  ];
  let mounted;

  const code = value => {
    const text = String(value ?? '').trim();
    return /^\d+$/.test(text) ? text.replace(/^0+(?=\d)/, '') : '';
  };

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function current() {
    if (location.hash.split(/[/?&]/)[1] !== route || !window.angular) return null;
    const field = [...document.querySelectorAll(fieldSelector)].find(node => node.getClientRects().length);
    const main = field?.closest('main');
    const injector = main && angular.element(main).injector();
    if (!injector) return null;

    const app = injector.get('FacAppParameter');
    if (app.getCurrentTransaction() !== route) return null;
    const crud = main.querySelector('[skn-model="RS"][skn-query-search="H02SF0101R/QueryGetPraca"]');
    const model = angular.element(crud || main).isolateScope()?.sknModel
      || angular.element(main).scope()?.RS || app.getControllerScope()?.RS;
    const id = code(model?.CC038_NR_PRACA);
    if (!id || id === '0') return null;

    return {
      main, field, injector, id,
      name: model.CC038_VC_PRACA || id,
      company: injector.get('FacCCParameter').getCCParameter(),
      user: app.getUser()
    };
  }

  function same(a, b) {
    return a && b && a.main === b.main && a.id === b.id &&
      a.company === b.company && a.user === b.user;
  }

  async function query(context, endpoint, parameters, acceptNullResult = false) {
    if (!same(context, current())) throw new Error('A praça ou a sessão mudou. Abra a praça e rode a auditoria de novo.');
    const http = context.injector.get('FacNodeHttp');
    const response = await http.Post(endpoint, parameters, false, undefined, 45000);
    if (String(response?.Status) !== '0') throw new Error('A Cloudfy recusou a consulta ' + parameters.Query + '.');
    const result = typeof response.ResultSet === 'string' ? JSON.parse(response.ResultSet) : response.ResultSet;
    const rows = result?.ResultSet;
    const countText = String(result?.LineCount ?? '').trim();
    const count = /^\d+$/.test(countText) ? Number(countText) : null;
    const empty = rows === null || (rows === undefined && count === 0) || (acceptNullResult && result === null);
    if (!Array.isArray(rows) && !empty) {
      throw new Error('A Cloudfy retornou um formato inesperado em ' + parameters.Query + '.');
    }
    return {
      rows: (rows || []).map(row => Object.fromEntries(
        Object.entries(row).map(([key, value]) => [key.toUpperCase(), value])
      )),
      count: Number.isSafeInteger(count) ? count : null
    };
  }

  async function catalog(context, progress) {
    const rows = [];
    const signatures = new Set();
    let total;
    for (let offset = 0; ; ) {
      progress(offset ? 'Consultando catálogo · ' + offset + (total ? ' de ' + total : '') + ' registros' : 'Consultando produtos ativos…');
      const page = await query(context, 'QuerySearchApi', {
        Query: 'site/H02SF0102B/QueryGetProduto',
        QueryParameter: { ENT_IT_SITUAC: 1 },
        SearchField: [{ Field: 'CC040_VC_PROD', Value: '', Operacao: 1 }],
        OrderBy: [{ Field: 'CC040_NR_PROD', Direction: 1 }],
        OffSet: offset,
        Limit: 500,
        GerarCount: offset === 0
      });
      if (offset === 0) total = page.count;
      if (!page.rows.length) {
        if (total !== null && offset !== total) {
          throw new Error('A quantidade retornada divergiu do total do cadastro. Rode a auditoria novamente.');
        }
        return rows;
      }
      const signature = JSON.stringify(page.rows.map(row => [
        row.CC040_NR_PROD, row.CC045_VC_CODREF, row.CC045_VC_BAR
      ]));
      if (signatures.has(signature)) throw new Error('A paginação do cadastro repetiu uma página.');
      signatures.add(signature);
      rows.push(...page.rows);
      offset += page.rows.length;
      if (total !== null && offset > total) {
        throw new Error('A quantidade retornada divergiu do total do cadastro. Rode a auditoria novamente.');
      }
      if (offset === total) return rows;
    }
  }

  function normalize(value) {
    return String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
  }

  function activeProducts(rows) {
    const products = new Map();
    for (const row of rows) {
      const id = code(row.CC040_NR_PROD);
      const type = String(row.CC040_IT_PROD);
      const active = String(row.CC040_IT_SITUAC);
      if (!id || !['10', '20', '30'].includes(type) || !['1', '2'].includes(active)) {
        throw new Error('O cadastro retornou um produto sem código, tipo ou situação reconhecidos.');
      }
      if (active !== '1' || type === '10' || products.has(id)) continue;
      const [group = '', ...subgroups] = String(row.CC040_VC_ARVGRP || row.CC024_VC_DESCGRP || '')
        .split(/\s*[|›>]\s*/).map(part => part.trim()).filter(Boolean);
      products.set(id, {
        id, name: String(row.CC040_VC_PROD || ''), ref: String(row.CC045_VC_CODREF || ''),
        group, subgroup: subgroups.join(' › '), barcode: String(row.CC045_VC_BAR || ''),
        price: row.CC040_VL_VVISTA ?? null,
        groupId: row.CC040_NR_CODGRP
      });
    }
    return [...products.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }));
  }

  function matchReferences(text, rows) {
    const key = value => String(value ?? '').trim().toUpperCase();
    const index = new Map();
    for (const row of rows) {
      const ref = key(row.QOOK_REF);
      if (!index.has(ref)) index.set(ref, []);
      index.get(ref).push(row);
    }
    const selected = [];
    const issues = [];
    const seen = new Set();
    for (const token of String(text || '').split(/[\r\n\t;,]+/)) {
      const ref = key(token.replace(/^[\s"“”]+|[\s"“”]+$/g, ''));
      if (!ref) continue;
      const matches = index.get(ref) || [];
      if (seen.has(ref)) issues.push(ref + ' — repetido');
      else if (!matches.length) issues.push(ref + ' — não encontrado');
      else if (matches.length > 1) issues.push(ref + ' — referência ambígua');
      else selected.push(matches[0]);
      seen.add(ref);
    }
    return { selected, issues };
  }

  function placeEditor(context) {
    const grid = context?.main.querySelector('#divdrapdrop');
    if (!grid?.getClientRects().length) return null;
    const scope = angular.element(grid).scope();
    return typeof scope?.OnGrupoSelecionado === 'function' && Array.isArray(scope.GruposMain)
      ? { grid, scope, group: scope.ExibindoAtual }
      : null;
  }

  function groupMembers(context, cache, groupId) {
    if (!cache.has(groupId)) {
      cache.set(groupId, query(context, 'QueryApi', {
        Query: 'site/H02SF0101R/QueryGetProdGrp',
        QueryParameter: { ENT_NR_GRP: groupId }
      }).then(({ rows }) => rows.map(row => {
        const id = code(row.CC040_NR_PROD);
        if (!id) throw new Error('O grupo ' + groupId + ' retornou um produto sem código interno.');
        return id;
      })).catch(error => {
        cache.delete(groupId);
        throw error;
      }));
    }
    return cache.get(groupId);
  }

  function walkPlace(items, path, visit) {
    for (const item of items) {
      const type = String(item.CC039_IT_TIPO);
      if (type === '1') {
        walkPlace(item.Produtos || [], [...path, item.CC039_VC_GRUPO || 'Sem nome'], visit);
      } else {
        visit(item, type, path.join(' › '));
      }
    }
  }

  async function indexPlace(context, cache, groups, progress) {
    const paths = new Map();
    const products = new Map();
    const references = [];
    function mark(id, path) {
      if (!paths.has(id)) paths.set(id, new Set());
      paths.get(id).add(path || 'Raiz da praça');
    }

    walkPlace(groups, [], (item, type, path) => {
      const id = code(item.CC039_NR_COD);
      if (!id || !['2', '3'].includes(type)) throw new Error('A praça retornou um vínculo em formato desconhecido.');
      if (type === '2') {
        mark(id, path);
        products.set(id, {
          id, name: item.CC039_VC_GRUPO || 'Produto ' + id,
          ref: String(item.CC045_VC_CODREF || ''), price: item.CC040_VL_VVISTA
        });
      }
      else references.push({ id, path });
    });
    let checkedGroups = 0;
    for (const { id, path } of references) {
      progress('Conferindo grupos vinculados · ' + (++checkedGroups) + ' de ' + references.length);
      for (const productId of await groupMembers(context, cache, id)) mark(productId, path);
    }
    return { paths, products };
  }

  async function printIsland(context, product) {
    let groupId = product.groupId;
    let name = product.name;
    let ref = product.ref;
    if (groupId === undefined) {
      const { rows } = await query(context, 'QueryApi', {
        Query: 'site/H02SF0102B/QueryGetProdutoPontual',
        QueryParameter: { ENT_NR_PROD: product.id }
      });
      const detail = rows.find(row => code(row.CC040_NR_PROD) === product.id);
      if (!detail || !Object.hasOwn(detail, 'CC040_NR_CODGRP')) {
        throw new Error('O cadastro do produto não retornou seu grupo.');
      }
      groupId = detail.CC040_NR_CODGRP;
      name = detail.CC040_VC_PROD || name;
      ref = detail.CC045_VC_CODREF || ref;
    }
    const { rows } = await query(context, 'QueryApi', {
      Query: 'site/H02SF0102B/QueryGetIlhasImpressaoVinculadas',
      QueryParameter: { ENT_NR_PROD: product.id, ENT_NR_CODGRP: groupId }
    }, true);
    const labels = new Set();
    for (const row of rows) {
      const id = code(row.CC030_NR_ILHA);
      if (!id || id === '0') continue;
      labels.add(String(row.CC030_VC_ILHA || row.CC030_VC_ILHADES || '').trim() || 'Ilha ' + id);
    }
    if (rows.length && !labels.size) throw new Error('Vínculos sem identificação de ilha.');
    return { state: labels.size ? 'linked' : 'missing', label: [...labels].join(' · '), name, ref };
  }

  async function appendSelection(context, cache, target, selected) {
    const { scope, group } = target;
    function stillOpen() {
      return same(context, current()) && placeEditor(context)?.group === group;
    }
    if (!group || !Array.isArray(group.Produtos) || !stillOpen()) {
      throw new Error('O grupo de destino mudou. Abra o grupo novamente.');
    }
    const linkedGroups = () => group.Produtos.filter(item => String(item.CC039_IT_TIPO) === '3')
      .map(item => code(item.CC039_NR_COD));
    const links = linkedGroups();
    const indirectIds = new Set();
    for (const id of links) {
      if (!id) throw new Error('O grupo de destino tem um vínculo sem código.');
      for (const member of await groupMembers(context, cache, id)) indirectIds.add(member);
    }
    // Usa o modelo original da praça, que o botão Salvar da Cloudfy serializa.
    return new Promise((resolve, reject) => {
      scope.$evalAsync(() => {
        try {
          if (!stillOpen()) throw new Error('O grupo de destino mudou. Abra o grupo novamente.');
          if (links.join(',') !== linkedGroups().join(',')) {
            throw new Error('Os vínculos do grupo mudaram. Tente adicionar novamente.');
          }
          const existing = new Set(productsIn(group).map(item => code(item.CC039_NR_COD)));
          const entries = [];
          for (const product of selected) {
            if (existing.has(product.id) || indirectIds.has(product.id)) continue;
            if (!product.name.trim() || /@\.@|#@#/.test(product.name)) {
              throw new Error('O nome do produto ' + product.id + ' não pode ser gravado nesta praça.');
            }
            existing.add(product.id);
            entries.push({
              CC039_IT_TIPO: 2, CC039_NR_COD: product.id,
              CC039_NR_CODSUP: group.CC039_NR_COD || 1, CC039_VC_GRUPO: product.name,
              CC045_VC_CODREF: product.ref, CC040_VL_VVISTA: product.price,
              CC039_IT_COR: group.CC039_IT_COR, CC039_IT_ICONE: null,
              Produtos: [], Pai: group, Novo: false
            });
          }
          for (const entry of entries) group.Produtos.push(entry);
          resolve({ added: entries.length, skipped: selected.length - entries.length });
        } catch (error) {
          reject(error);
        }
      });
    });
  }

  function additionMessage({ added, skipped }) {
    if (!added) return 'Os produtos selecionados já estão no grupo aberto.';
    const skippedText = skipped ? ' Já no grupo: ' + skipped + '.' : '';
    return 'Produtos adicionados: ' + added + '.' + skippedText + ' Clique em Salvar na Cloudfy para gravar.';
  }

  function action(label, primary = false) {
    const button = element('button', label, 'md-btn' + (primary ? ' md-btn-primary' : ''));
    button.type = 'button';
    return button;
  }

  // Arquivos locais, sem enviar dados a conversores externos.
  function auditXlsx(matrix) {
    const utf = new TextEncoder();
    const xml = v => String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const ns = 'http://schemas.openxmlformats.org/';
    const sheet = ns+'spreadsheetml/2006/main';
    const rel = ns+'officeDocument/2006/relationships';
    const link = (kind,target) => `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${kind}" Target="${target}"/></Relationships>`;
    const files = {
      '[Content_Types].xml': `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
      '_rels/.rels': link('officeDocument','xl/workbook.xml'),
      'xl/workbook.xml': `<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="Auditoria" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': link('worksheet','worksheets/sheet1.xml'),
      'xl/worksheets/sheet1.xml': `<worksheet xmlns="${sheet}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${[20,46,38,58,25].map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')}</cols><sheetData>${matrix.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join('')+'</row>').join('')}</sheetData><autoFilter ref="A1:E${matrix.length}"/></worksheet>`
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

  function auditPdf(matrix,title) {
    // A4 paisagem, Helvetica WinAnsi. Fragmenta caminhos extensos entre páginas.
    const pages = [], widths = [94,204,161,212,115];
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = '9px Arial';
    const safe = v => String(v).normalize('NFC').replace(/›/g,'>').replace(/[–—]/g,'-').replace(/[^ -~\xa0-\xff]/gu,'?').replace(/[()\\]/g,'\\$&');
    const write = (x,y,v,size=9) => 'BT /F '+size+' Tf '+x+' '+y+' Td ('+safe(v)+') Tj ET\n';
    function wrap(v,w) {
      const lines = [''];
      for (const ch of String(v)) {
        if (ctx.measureText(lines.at(-1)+ch).width>w-14) lines.push('');
        lines[lines.length-1]+=ch;
      }
      return lines;
    }
    let stream='', y=0;
    function begin() {
      if (stream) pages.push(stream);
      stream='0.16 0.26 0.31 rg\n'+write(28,560,title.slice(0,97),13)+write(28,540,(matrix.length-1)+' produtos  |  '+new Date().toLocaleDateString('pt-BR'))+write(732,540,'Página '+(pages.length+1))+
        '0.36 0.48 0.54 rg 28 504 786 24 re f 1 1 1 rg\n';
      let x=34;
      matrix[0].forEach((v,i)=>{stream+=write(x,512,v);x+=widths[i];});
      y=489;
    }
    matrix.slice(1).forEach((row,r)=>{
      const cells=row.map((v,i)=>wrap(v,widths[i]));
      const count=Math.max(...cells.map(c=>c.length));
      if (y-12*count<24) begin();
      for(let j=0;j<count;j++) {
        if(y<32) begin();
        if(r%2) stream+='0.94 0.96 0.97 rg 28 '+(y-4)+' 786 13 re f\n';
        stream+='0.15 0.21 0.24 rg\n';
        let x=34;
        cells.forEach((lines,i)=>{stream+=write(x,y,lines[j]||'');x+=widths[i];});
        y-=12;
      }
      y-=6;
    });
    if(!stream) begin();
    pages.push(stream);
    const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(4+i*2)+' 0 R').join(' ')+'] >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
    pages.forEach((p,i)=>objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F 3 0 R >> >> /Contents '+(5+i*2)+' 0 R >>','<< /Length '+p.length+' >>\nstream\n'+p+'endstream'));
    let pdf='%PDF-1.4\n', xref='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n';
    objects.forEach((o,i)=>{xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});
    pdf+=xref+'trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF';
    return new Blob([Uint8Array.from(pdf,c=>c.charCodeAt(0))],{type:'application/pdf'});
  }
  function renderAudit(host, controls) {
    let products = [];
    let paths = new Map();
    let islands = new Map();
    let checkingIslands = false;
    let onlyMissing = false;
    let showInside = false;
    let adding = false;

    const boxes = element('div', null, 'qook-audit-boxes');
    function box(label) {
      const button = element('button', null, 'md-card qook-audit-box');
      button.type = 'button';
      const amount = element('strong', '0');
      button.append(element('span', label), amount);
      boxes.append(button);
      return { button, amount };
    }
    const outside = box('Fora da praça');
    const inside = box('Dentro da praça');
    const warning = box('Sem ilha de impressão');
    warning.button.classList.add('qook-island-alert');
    const islandSummary = element('p',null,'uk-text-muted');
    const meter = element('progress',null,'uk-width-1-1');
    meter.style.cssText='display:block;height:4px;accent-color:#607d8b;margin-bottom:8px';
    meter.setAttribute('aria-label','Verificação de ilhas de impressão');
    islandSummary.setAttribute('role', 'status');

    const toolbar = element('div', null, 'qook-audit-toolbar');
    const target = element('span');
    const add = action('Adicionar ao grupo aberto', true);
    const clear = action('Limpar seleção');
    toolbar.append(target, add, clear);

    const scope = controls.scope.$new();
    const state = scope.Audit = { Rows: [] };
    const exportPDF = action('PDF'), exportExcel = action('XLSX');
    const caption = element('strong');
    const exports = element('div',null,'qook-audit-toolbar');
    exports.style.margin='0 0 0 auto';
    exportPDF.classList.add('md-btn-danger');
    exportExcel.classList.add('md-btn-success');
    exports.append(caption,exportPDF,exportExcel);
    toolbar.append(exports);
    const grid = element('div',null,'qook-native-audit');
    grid.innerHTML = `<com-data-grid skn-id="Audit.Grid" skn-data-provider="Audit.Rows"
      skn-auto-inicialize="true" skn-on-before-search="ReloadAudit()"
      skn-check-box-header="true" skn-btn-check-box-hide="true"
      skn-btn-check-box-on-click="AddAudit(Data)" skn-table-name="Auditoria da praça" skn-show-excel-csv="false">
      <com-column skn-field="REF" skn-text="Referência"></com-column>
      <com-column skn-field="PROD" skn-text="Produto"></com-column>
      <com-column skn-field="CAD" skn-searchable="true" skn-cell-factory-report="Data.CAD" skn-text="Grupo do cadastro" skn-cell-factory="AuditTree(Data, Index, DataProvider, 'CAD')"></com-column>
      <com-column skn-field="PASTA" skn-searchable="true" skn-cell-factory-report="Data.PASTA" skn-text="Pasta da praça" skn-cell-factory="AuditTree(Data, Index, DataProvider, 'PASTA')"></com-column>
      <com-column skn-field="ILHA" skn-searchable="true" skn-text="Ilha de impressão"></com-column>
    </com-data-grid>`;
    host.append(boxes,islandSummary,meter,toolbar,grid);
    const escape = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('{','&#123;');
    scope.AuditTree = (data,index,rows,key) => String(rows?.[index]?.[key] ?? data?.[key] ?? '—').split(' · ').map(path=>{
      const [top,...subs]=path.split(' › ');
      return '<span>'+escape(top)+'</span>'+subs.map((v,i)=>'<br><span class="uk-text-bold uk-text-success">'+'&nbsp;&nbsp;'.repeat(i+1)+'- '+escape(v)+'</span>').join('');
    }).join('<br>');
    let initialized = false;
    scope.ReloadAudit = () => {
      // Na inicialização a grade chama Refresh depois do primeiro $watchCollection.
      if (initialized) { controls.reload(); return; }
      initialized = true;
      return state.Rows;
    };
    const pick = () => state.Rows.filter(r=>r.sknCheckBoxActive);
    function updateSelection() {
      const group=controls.target()?.group;
      const checked=pick(), count=checked.filter(r=>!r.extra).length;
      target.textContent = group ? 'Destino — '+group.CC039_VC_GRUPO : 'Abra um grupo para adicionar produtos.';
      if(checked.length>count) target.textContent+=' · Itens fora do cadastro ativo não serão adicionados.';
      add.disabled=adding || !group || !count;
      add.textContent=count?'Adicionar ao grupo ('+count+')':'Adicionar ao grupo aberto';
      clear.disabled=adding || !checked.length;
    }
    function uncheck() {
      state.Rows=state.Rows.map(r=>({...r,sknCheckBoxActive:false}));
      scope.$evalAsync();
      updateSelection();
    }
    scope.AddAudit = async () => {
      const destination=controls.target();
      if(adding || !destination?.group) return;
      const ids=new Set(pick().filter(r=>!r.extra).map(r=>r.id));
      const picked=products.filter(p=>ids.has(p.id));
      if(!picked.length) return;
      adding=true; updateSelection(); grid.inert=true;
      try { await controls.add(destination,picked,uncheck); }
      catch(error){controls.status(error);}
      finally {adding=false; grid.inert=false;updateSelection();}
    };
    add.onclick=scope.AddAudit;
    clear.onclick=uncheck;
    scope.$watch(()=>pick().length,updateSelection);
    controls.injector.get('$compile')(grid)(scope);
    const category = ()=>onlyMissing?'Sem ilha de impressão':showInside?'Dentro da praça':'Fora da praça';
    function download(format) {
      try {
        let g;
        for(let n=grid.querySelector('.comToolBar');n && n!==grid;n=n.parentElement){
          const candidate=angular.element(n).isolateScope();
          if(candidate?.Columns && candidate.sknFilterField){g=candidate;break;}
        }
        g ||= state.Grid;
        if(!g?.Columns?.length || !g.sknFilterField) throw Error('Aguarde a grade carregar antes de exportar.');
        const filter=controls.injector.get('$filter');
        const labels=filter('FilColumnText')(state.Rows,g.Columns,g.IsMobile);
        const filtered=filter('FilFilterField')(labels,g.sknFilterField);
        const matrix=[['Referência','Produto','Grupo do cadastro','Pasta da praça','Ilha de impressão']];
        for(const item of filtered){
          const r=state.Rows[item.sknIndex];
          matrix.push([r.REF,r.PROD,r.CAD,r.PASTA,r.ILHA]);
        }
        if(matrix.length===1) throw Error('Nenhum produto corresponde aos filtros.');
        const title=category()+' - '+controls.name;
        const blob=format==='pdf'?auditPdf(matrix,title):auditXlsx(matrix);
        const link=document.createElement('a');
        link.href=URL.createObjectURL(blob);
        link.download=title.replace(/[^\p{L}\d ._-]/gu,'_')+'.'+format;
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),60000);
      } catch(error) {controls.status(error);}
    }
    exportPDF.onclick=()=>download('pdf');
    exportExcel.onclick=()=>download('xlsx');
    function draw(islandUpdate=false) {
      const insideCount = products.filter(product => paths.has(product.id)).length;
      const entries = [...islands.entries()];
      const results = entries.filter(([id])=>paths.has(id)===showInside).map(([,r])=>r);
      const missing = entries.filter(([id,r])=>paths.has(id) && r.state==='missing').length;
      const unverified = results.filter(r=>r.state==='unverified').length;
      const total = showInside ? insideCount : products.length-insideCount;
      const pending = total-results.length;
      const pendingInside = insideCount-entries.filter(([id])=>paths.has(id)).length;
      inside.amount.textContent = insideCount;
      outside.amount.textContent = products.length - insideCount;
      inside.button.setAttribute('aria-pressed', String(showInside && !onlyMissing));
      outside.button.setAttribute('aria-pressed', String(!showInside));
      warning.button.setAttribute('aria-pressed', String(onlyMissing));
      warning.amount.textContent = !checkingIslands && pendingInside ? 'Verificar' : pendingInside && !missing ? '…' : missing;
      islandSummary.textContent = pending
        ? 'Verificando ilhas de impressão (' + results.length + ' de ' + total + ')…'
        : unverified ? unverified + ' produto(s) não verificado(s). Use Atualizar auditoria para tentar novamente.' : '';
      meter.hidden = !pending;
      meter.max = total || 1;
      meter.value = results.length;
      islandSummary.hidden = !islandSummary.textContent;
      caption.textContent='Exportar · '+category();
      const locked=pending>0 || (onlyMissing && unverified>0);
      exportPDF.disabled=exportExcel.disabled=locked;
      if(onlyMissing && unverified) islandSummary.textContent+=' Atualize a auditoria para liberar a exportação completa.';
      if(islandUpdate && (islandUpdate.side !== showInside || pending > 0)) return;
      const ids=new Set(pick().map(r=>r.id));
      state.Rows=products.filter(p=>paths.has(p.id)===showInside && (!onlyMissing || islands.get(p.id)?.state==='missing')).map(p=>{
        const result=islands.get(p.id);
        return {id:p.id,extra:!!p.placeOnly,REF:String(result?.ref||p.ref||p.id),PROD:result?.name||p.name,
          CAD:[p.group,p.subgroup].filter(Boolean).join(' › ')||'—',
          PASTA:[...(paths.get(p.id)||[])].join(' · ')||'—',
          ILHA:({missing:'Sem ilha',linked:result?.label || 'Vinculado',unverified:'Não verificada'}[result?.state]||'Verificando…'),
          sknCheckBoxActive:ids.has(p.id)};
      });
      scope.$evalAsync(); updateSelection();
    }
    function changeList(inPlace, alertsOnly=false) {
      if(adding) return;
      if(showInside===inPlace && onlyMissing===alertsOnly) return;
      state.Rows=[];
      showInside=inPlace; onlyMissing=alertsOnly;
      if(inPlace && !checkingIslands){checkingIslands=true;controls.verifyIslands();}
      draw();
    }
    outside.button.onclick=()=>changeList(false);
    inside.button.onclick=()=>changeList(true);
    warning.button.onclick=()=>changeList(true,true);
    return {
      update(list,folders,results,checking) {
        products=list; paths=folders; islands=results; checkingIslands=checking; draw();
      },
      refreshIslands(side){ draw({side}); },
      updateTarget:updateSelection,
      destroy(){if(!scope.$$destroyed) scope.$destroy();}
    };
  }

  function mount(context) {
    const panel = element('section', null, 'md-card uk-margin-small-bottom');
    panel.id = panelId;
    const content = element('div', null, 'md-card-content');
    const button = action('Auditar praça', true);
    const status = element('p');
    status.setAttribute('role', 'status');
    const data = element('div');
    data.hidden = true;
    const header = element('div', null, 'qook-place-heading');
    const identity = element('div', null, 'qook-place-identity');
    identity.append(element('small', 'Praça de terminal'), element('strong', context.name));
    const metrics = element('div', null, 'qook-place-metrics');
    const counters = ['Grupos', 'Subgrupos', 'Produtos diretos', 'Grupos vinculados'].map(label => {
      const cell = element('div');
      const number = element('strong', '—');
      cell.append(element('small', label), number);
      metrics.append(cell);
      return number;
    });
    metrics.title = 'Produtos diretos conta cada produto uma vez, sem expandir os grupos vinculados.';
    header.append(identity, metrics, button);
    content.append(header, status, data);

    function updateSummary(items) {
      const products = new Set();
      const links = new Set();
      let groups = 0;
      let subgroups = 0;
      function visit(list, nested) {
        for (const item of list) {
          const type = String(item.CC039_IT_TIPO);
          if (type === '1') {
            if (nested) subgroups++;
            else groups++;
            visit(item.Produtos || [], true);
          } else {
            const id = code(item.CC039_NR_COD);
            if (id && type === '2') products.add(id);
            if (id && type === '3') links.add(id);
          }
        }
      }
      if (items) visit(items, false);
      const values = [groups, subgroups, products.size, links.size];
      counters.forEach((counter, index) => {
        const text = items ? String(values[index]) : '—';
        if (counter.textContent !== text) counter.textContent = text;
      });
    }
    panel.append(content);
    const card = context.field.closest('.md-card');
    if (card && context.main.contains(card)) card.before(panel);
    else context.main.prepend(panel);

    let productRequest;
    let catalogReady = false;
    let auditor;
    let picker;
    let toolsPanel;
    let cascadePanel;
    let closed = false;
    let auditRevision = 0;
    let lastTarget;
    let verifyIslands = false;
    let startIslandScan;
    const groupCache = new Map();
    let islandCache = new Map();
    const progress = message => {
      const busy = button.disabled && !(message instanceof Error);
      status.className = 'uk-margin-small-top ' + (message instanceof Error ? 'uk-text-danger' : 'uk-text-muted');
      status.replaceChildren();
      if (busy) status.append(element('i',null,'uk-icon-spinner uk-icon-spin uk-margin-small-right'));
      status.append(document.createTextNode(message?.message || String(message)));
    };
    const target = () => placeEditor(context);
    const loadProducts = (report = progress, force = false) => {
      if (force && catalogReady) productRequest = null;
      if (!productRequest) {
        catalogReady = false;
        productRequest = catalog(context, report).then(activeProducts).then(products => {
          catalogReady = true;
          return products;
        }).catch(error => {
          productRequest = null;
          throw error;
        });
      }
      return productRequest;
    };

    async function refresh(products) {
      const revision = ++auditRevision;
      const editor = target();
      if (!editor) throw new Error('A praça ainda está carregando.');
      const { paths, products: placeProducts } = await indexPlace(context, groupCache, editor.scope.GruposMain, progress);
      if (closed || revision !== auditRevision || !same(context, current())) return;
      const eligibleIds = new Set(products.map(product => product.id));
      const extra = [...paths.keys()].filter(id => !eligibleIds.has(id)).map(id => ({
        ...(placeProducts.get(id) || { id, name: 'Produto ' + id }),
        placeOnly: true
      }));
      const allProducts = [...products, ...extra];
      const inside = allProducts.filter(product => paths.has(product.id));
      const cache = islandCache;
      const islands = new Map();
      for (const product of allProducts) {
        const result = cache.get(product.id)?.result;
        if (result) islands.set(product.id, result);
      }
      auditor ||= renderAudit(data, { scope: editor.scope.$root, injector: context.injector, name:context.name, reload:()=>{if(!button.disabled)button.click();}, target, add, status: progress, verifyIslands() {
        verifyIslands = true;
        startIslandScan?.();
      } });
      auditor.update(allProducts, paths, islands, verifyIslands);
      data.hidden = false;
      status.className = 'uk-text-muted uk-margin-small-top';
      status.textContent = 'Auditoria concluída às ' + new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}) +
        ' · ' + products.length + ' produtos ativos de venda' + (extra.length ? ' · ' + extra.length + ' adicionais na praça' : '');
      const queue = [];
      let running = 0;
      function schedule(list) {
        const pending = list.filter(product=>!islands.has(product.id));
        const batch = {side:list===inside,remaining:pending.length};
        for(const product of pending) queue.push({product,batch});
        while(running<4 && queue.length) void worker();
      }
      const isCurrent = () => !closed && revision === auditRevision && same(context, current());
      async function worker() {
        running++;
        try { while(queue.length) {
          const {product,batch}=queue.shift();
          if (!isCurrent()) return;
          let result;
          try {
            let entry = cache.get(product.id);
            if (!entry) {
              entry = {};
              cache.set(product.id, entry);
              entry.promise = printIsland(context, product).then(value => {
                entry.result = value;
                return value;
              }).catch(error => {
                cache.delete(product.id);
                throw error;
              });
            }
            result = await entry.promise;
          } catch {
            result = { state: 'unverified' };
          }
          if (!isCurrent()) return;
          islands.set(product.id, result);
          if (--batch.remaining % 12 === 0) auditor.refreshIslands(batch.side);
        } } finally { running--; }
      }
      startIslandScan = () => {
        startIslandScan = null;
        schedule(inside);
      };
      schedule(allProducts.filter(p=>!paths.has(p.id)));
      if (verifyIslands) startIslandScan();
    }

    async function add(destination, products, onAdded) {
      const result = await appendSelection(context, groupCache, destination, products);
      onAdded();
      if (auditor) {
        try {
          await refresh(await loadProducts());
        } catch (error) {
          data.hidden = true;
          progress(additionMessage(result) + ' A auditoria precisa ser atualizada. ' + error.message);
          return;
        }
      }
      progress(additionMessage(result));
    }

    button.addEventListener('click', async () => {
      button.disabled = true;
      button.textContent = 'Auditando…';
      progress('Preparando auditoria…');
      auditRevision++;
      groupCache.clear();
      islandCache = new Map();
      try {
        await refresh(await loadProducts(progress, Boolean(auditor)));
        button.textContent = 'Atualizar auditoria';
      } catch (error) {
        data.hidden = true;
        progress(error);
      } finally {
        button.disabled = false;
        button.textContent = auditor ? 'Atualizar auditoria' : 'Auditar praça';
      }
    });

    function openPicker(sourceButton) {
      if (picker || sourceButton.disabled) return;
      const destination = target();
      if (!destination?.group) return;
      sourceButton.disabled = true;
      try {
        progress('Grupo de destino — ' + destination.group.CC039_VC_GRUPO);
        const scope = destination.scope.$new();
        const modal = context.injector.get('FacModal');
        let byId = new Map();
        let pickerClosed = false;
        let ownPicker;
        let pickerLoaded = false;
        const state = scope.Picker = {
          Rows: [], Destination: destination.group.CC039_VC_GRUPO, Status: 'Carregando catálogo…'
        };

        async function reloadProducts() {
          if (pickerClosed || state.Loading || state.Adding) return;
          state.Loading = true;
          state.Preview = null;
          try {
            const products = await loadProducts(message => {
              if (!pickerClosed) scope.$evalAsync(() => { state.Status = message; });
            }, pickerLoaded);
            pickerLoaded = true;
            if (pickerClosed) return;
            scope.$evalAsync(() => {
              if (pickerClosed) return;
              const checked = new Set(state.Rows.filter(row => row.sknCheckBoxActive).map(row => row.QOOK_ID));
              byId = new Map(products.map(product => [product.id, product]));
              state.Rows = products.map(product => ({
                QOOK_ID: product.id, QOOK_REF: product.ref || product.id, QOOK_PRODUCT: product.name,
                QOOK_GROUP: product.group, QOOK_SUBGROUP: product.subgroup, QOOK_BARCODE: product.barcode,
                sknCheckBoxActive: checked.has(product.id)
              }));
              state.Status = products.length ? products.length + ' produtos ativos de venda disponíveis.'
                : 'O cadastro não retornou produtos ativos dos tipos Venda ou Ambos.';
              state.Loading = false;
            });
          } catch (error) {
            if (!pickerClosed) scope.$evalAsync(() => {
              state.Status = 'Não foi possível carregar o catálogo. ' + (error?.message || String(error));
              state.Loading = false;
            });
          }
        }

        // A grade executa o mesmo callback na inicialização e no botão de recarga.
        scope.ReloadPicker = () => { void reloadProducts(); };
        scope.CheckReferences = () => {
          state.Preview = matchReferences(state.Codes, state.Rows);
        };
        scope.AddPickedProducts = async rows => {
          if (state.Loading || state.Adding) return;
          const selected = (rows || []).map(row => byId.get(row.QOOK_ID)).filter(Boolean);
          if (!selected.length) {
            state.Status = 'Selecione os produtos que deseja adicionar.';
            return;
          }
          state.Adding = true;
          try {
            await add(destination, selected, () => {
              if (!pickerClosed) ownPicker?.close();
            });
          } catch (error) {
            if (!pickerClosed) scope.$evalAsync(() => {
              state.Status = error?.message || String(error);
              state.Adding = false;
            });
          }
        };
        try {
          const id = modal.CreateModal(`
            <div class="md-card"><div class="md-card-content">
              <div class="qook-place-heading qook-picker-heading">
                <div class="qook-place-identity">
                  <h3 class="heading_b">Seleção personalizada</h3>
                  <div>Grupo de destino — <strong ng-bind="Picker.Destination"></strong></div>
                  <small role="status" ng-bind="Picker.Status"></small>
                </div>
                <div class="qook-picker-actions">
                  <button type="button" class="md-btn"
                    ng-click="Picker.TextOpen = !Picker.TextOpen" ng-disabled="Picker.Adding"
                    ng-attr-aria-expanded="{{!!Picker.TextOpen}}">Adição em texto</button>
                  <button type="button" class="md-btn md-btn-primary"
                    ng-click="Picker.Grid.ClickBtnCheckBox()"
                    ng-disabled="Picker.Loading || Picker.Adding || !Picker.Grid || !Picker.Rows.length">
                    Adicionar selecionados
                  </button>
                </div>
              </div>
              <div ng-if="Picker.TextOpen" class="uk-margin-bottom uk-form">
                <label for="qook-product-codes">Referências dos produtos, uma por linha</label>
                <textarea id="qook-product-codes" class="uk-width-1-1 uk-margin-small-bottom"
                  rows="5" placeholder="1234&#10;PA0001&#10;500019&#10;COMBO-01HB"
                  ng-model="Picker.Codes" ng-change="Picker.Preview = null"
                  ng-disabled="Picker.Adding" spellcheck="false"></textarea>
                <button type="button" class="md-btn" ng-click="CheckReferences()"
                  ng-disabled="Picker.Loading || Picker.Adding || !Picker.Rows.length || !Picker.Codes">
                  Conferir códigos
                </button>
                <button type="button" class="md-btn md-btn-primary" ng-if="Picker.Preview.selected.length"
                  ng-disabled="Picker.Loading || Picker.Adding"
                  ng-click="AddPickedProducts(Picker.Preview.selected)">
                  Adicionar ao grupo ({{Picker.Preview.selected.length}})
                </button>
                <div ng-if="Picker.Preview" role="status" class="uk-margin-small-top"
                  style="max-height:210px;overflow:auto;overflow-wrap:anywhere">
                  <strong>{{Picker.Preview.selected.length}} para adicionar · {{Picker.Preview.issues.length}} ignorados</strong>
                  <div ng-repeat="issue in Picker.Preview.issues track by $index"
                    style="color:#ad4614" ng-bind="issue"></div>
                  <div ng-repeat="item in Picker.Preview.selected track by item.QOOK_ID"
                    ng-bind="item.QOOK_REF + ' — ' + item.QOOK_PRODUCT"></div>
                </div>
              </div>
              <com-data-grid skn-id="Picker.Grid" skn-data-provider="Picker.Rows"
                skn-auto-inicialize="true" skn-on-before-search="ReloadPicker()"
                skn-check-box-header="true" skn-btn-check-box-hide="true"
                skn-btn-check-box-on-click="AddPickedProducts(Data)"
                skn-table-name="Produtos ativos de venda" skn-show-excel-csv="false">
                <com-column skn-field="QOOK_REF" skn-text="Referência"></com-column>
                <com-column skn-field="QOOK_PRODUCT" skn-text="Produto"></com-column>
                <com-column skn-field="QOOK_GROUP" skn-text="Grupo"></com-column>
                <com-column skn-field="QOOK_SUBGROUP" skn-text="Subgrupo"></com-column>
                <com-column skn-field="QOOK_BARCODE" skn-text="Código de barras"></com-column>
              </com-data-grid>
            </div></div>`, scope, 16, true, 1120);
          const handle = modal.ShowModal(id, () => {
            pickerClosed = true;
            picker = null;
            scope.$destroy();
            sourceButton.disabled = false;
          }, false, true);
          ownPicker = { close: () => modal.HideModal(handle) };
          picker = ownPicker;
          scope.$evalAsync();
        } catch (error) {
          pickerClosed = true;
          scope.$destroy();
          throw error;
        }
      } catch (error) {
        progress(error);
      } finally {
        if (!picker) sourceButton.disabled = false;
      }
    }

    return {
      panel,
      sync() {
        const editor = target();
        updateSummary(editor?.scope.GruposMain);
        const placeChanged = lastTarget !== editor?.group;
        lastTarget = editor?.group;
        if (placeChanged) {
          picker?.close();
          toolsPanel?.remove();
          auditor?.updateTarget();
        }
        const grid = editor?.grid;
        if (!grid || editor.group || cascadePanel?.root.parentElement !== grid.parentElement) {
          cascadePanel?.remove();
          cascadePanel = null;
        }
        if (grid && !editor.group && !cascadePanel) {
          cascadePanel = cascadeTools(context, editor, loadProducts, () => {
            if (auditor) void loadProducts().then(refresh).catch(error => progress(error));
          });
        }
        if (!editor?.group || !grid) return;
        if (!toolsPanel?.isConnected || toolsPanel.parentElement !== grid.parentElement) {
          toolsPanel?.remove();
          toolsPanel = groupTools(context, editor, groupCache, openPicker, () => {
            if (auditor) void loadProducts().then(refresh).catch(error => {
              data.hidden = true;
              progress(error);
            });
          });
        }
      },
      close() {
        closed = true;
        cascadePanel?.remove();
        auditor?.destroy();
        picker?.close();
        toolsPanel?.remove();
        panel.remove();
      }
    };
  }

  function productsIn(group) {
    return Array.isArray(group?.Produtos)
      ? group.Produtos.filter(item => String(item?.CC039_IT_TIPO) === '2')
      : [];
  }

  function plazaGroups(items, parent = null, path = [], groups = []) {
    for (const item of items) {
      if (String(item.CC039_IT_TIPO) !== '1' || !Array.isArray(item.Produtos)) continue;
      const next = [...path, item.CC039_VC_GRUPO || 'Sem nome'];
      groups.push({ group: item, parent, items, path: next.join(' › ') });
      plazaGroups(item.Produtos, item, next, groups);
    }
    return groups;
  }

  function groupDestinations(groups, origin, wholeGroup) {
    const blocked = new Set([origin]);
    const parent = groups.find(entry => entry.group === origin)?.parent;
    if (wholeGroup) {
      // A lista vem na ordem da árvore: o pai sempre precede os filhos.
      for (const entry of groups) {
        if (blocked.has(entry.parent)) blocked.add(entry.group);
      }
      blocked.add(parent);
    }
    return groups.filter(entry => !blocked.has(entry.group));
  }

  function productPrice(product) {
    const raw = product.CC040_VL_VVISTA;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    const text = String(raw ?? '').replace(/^\s*R\$/, '').replace(/\s/g, '');
    if (!/^-?\d+(?:\.\d+)*(?:,\d+)?$/.test(text)) return null;
    const price = Number(text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text);
    return Number.isFinite(price) ? price : null;
  }

  function sortedProducts(group, order, direction, keywords) {
    const products = productsIn(group);
    const name = item => String(item.CC039_VC_GRUPO ?? '');
    const multiplier = direction === 'desc' ? -1 : 1;
    if (order === 'name') {
      return products.sort((a, b) => multiplier * name(a).localeCompare(name(b), 'pt-BR', {
        numeric: true, sensitivity: 'base'
      }));
    }
    if (order === 'price') {
      return products.sort((a, b) => {
        const first = productPrice(a);
        const second = productPrice(b);
        if (first === null) return second === null ? 0 : 1;
        if (second === null) return -1;
        return multiplier * (first - second);
      });
    }
    const ranks = new Map(products.map(product => {
      const title = normalize(name(product));
      const position = keywords.findIndex(keyword => title.includes(keyword));
      return [product, position < 0 ? keywords.length : position];
    }));
    return products.sort((a, b) => ranks.get(a) - ranks.get(b));
  }

  function confirmGroup(context, editor) {
    const active = current();
    if (!same(context, active) || placeEditor(active)?.group !== editor.group) {
      throw new Error('O grupo aberto mudou. Abra o grupo novamente.');
    }
  }

  function angularUpdate(scope, update) {
    return new Promise((resolve, reject) => {
      scope.$evalAsync(() => {
        try { resolve(update()); }
        catch (error) { reject(error); }
      });
    });
  }

  async function moveGroupItems(context, cache, editor, mode, destination, selected) {
    confirmGroup(context, editor);
    const { scope, group } = editor;
    const wholeGroup = mode === 'group';
    const groupLinks = () => destination?.Produtos.filter(item => String(item.CC039_IT_TIPO) === '3')
      .map(item => code(item.CC039_NR_COD)) || [];
    const links = wholeGroup ? [] : groupLinks();
    const linkedIds = new Set();
    for (const id of links) {
      if (!id) throw new Error('O destino tem um vínculo sem código.');
      for (const productId of await groupMembers(context, cache, id)) linkedIds.add(productId);
    }

    return angularUpdate(scope, () => {
      confirmGroup(context, editor);
      const groups = plazaGroups(scope.GruposMain);
      const source = groups.find(entry => entry.group === group);
      const allowed = groupDestinations(groups, group, wholeGroup);
      if (!source || (destination ? !allowed.some(entry => entry.group === destination) : !wholeGroup || !source.parent)) {
        throw new Error('Escolha um destino disponível nesta praça.');
      }
      if (wholeGroup) {
        source.items.splice(source.items.indexOf(group), 1);
        (destination ? destination.Produtos : scope.GruposMain).push(group);
        group.Pai = destination;
        group.CC039_NR_CODSUP = destination ? destination.CC039_NR_COD || 1 : null;
        return 'Grupo movido com todos os itens e subgrupos.';
      }

      if (links.join(',') !== groupLinks().join(',')) {
        throw new Error('Os vínculos do destino mudaram. Tente mover novamente.');
      }
      const products = productsIn(group);
      const candidates = mode === 'all' ? products : products.filter(product => selected.has(product));
      if (!candidates.length) throw new Error('Selecione pelo menos um produto.');
      const existing = new Set(productsIn(destination).map(item => code(item.CC039_NR_COD)));
      const moving = candidates.filter(product => {
        const id = code(product.CC039_NR_COD);
        if (!id) throw new Error('Há um produto sem código no grupo de origem.');
        if (existing.has(id) || linkedIds.has(id)) return false;
        existing.add(id);
        return true;
      });
      const movingSet = new Set(moving);
      for (let index = group.Produtos.length - 1; index >= 0; index--) {
        if (movingSet.has(group.Produtos[index])) group.Produtos.splice(index, 1);
      }
      for (const product of moving) {
        product.Pai = destination;
        product.CC039_NR_CODSUP = destination.CC039_NR_COD || 1;
        destination.Produtos.push(product);
      }
      if (movingSet.has(scope.ObjetoAlteracao)) scope.SetarGrupo(group);
      const skipped = candidates.length - moving.length;
      return moving.length + ' produto(s) movido(s).' +
        (skipped ? ' Duplicados no destino, mantidos na origem: ' + skipped + '.' : '');
    });
  }

  function groupTools(context, editor, cache, onPick, onMove) {
    const { grid, scope, group } = editor;
    const root = element('section', null, 'qook-group-tools');
    const buttons = element('div', null, 'qook-audit-toolbar');
    const sortButton = action('Ordenar grupo');
    const moveButton = action('Mover em lote');
    const choose = action('Seleção personalizada');
    choose.setAttribute('data-qook-pick-products', '');
    const colors = typeof scope.getCardStyle === 'function' ? createColors(context, scope, group) : null;
    const feedback = element('span');
    feedback.setAttribute('role', 'status');
    buttons.append(sortButton, moveButton, choose);
    if (colors) buttons.append(colors.toggle);
    buttons.append(feedback);
    root.append(buttons);

    function select(label, choices) {
      const control = element('select', null, 'md-input');
      control.setAttribute('aria-label', label);
      for (const [value, text] of choices) {
        const option = element('option', text);
        option.value = value;
        control.append(option);
      }
      return control;
    }

    const sortPanel = element('div', null, 'qook-group-panel');
    sortPanel.id = 'qook-group-sort';
    const sortMode = select('Critério de ordenação', [
      ['name', 'Nome'], ['price', 'Preço'], ['keywords', 'Palavras-chave']
    ]);
    const direction = select('Direção da ordenação', [['asc', 'A → Z'], ['desc', 'Z → A']]);
    const keywordBox = element('div', null, 'qook-group-keywords');
    const keywordInput = element('textarea', null, 'md-input');
    keywordInput.setAttribute('aria-label', 'Palavras-chave em ordem de prioridade');
    keywordInput.placeholder = 'LATA\nKS\nPET';
    keywordInput.rows = 3;
    keywordBox.append(element('label', 'Uma palavra ou termo por linha, em ordem de prioridade.'), keywordInput);
    const sortApply = action('Aplicar ordenação', true);
    sortPanel.append(sortMode, direction, keywordBox, sortApply);
    root.append(sortPanel);

    function updateSort() {
      keywordBox.hidden = sortMode.value !== 'keywords';
      direction.hidden = !keywordBox.hidden;
      const labels = sortMode.value === 'price' ? ['Menor preço primeiro', 'Maior preço primeiro'] : ['A → Z', 'Z → A'];
      [...direction.options].forEach((option, index) => { option.textContent = labels[index]; });
      sortApply.disabled = productsIn(group).length < 2;
    }
    sortMode.addEventListener('change', updateSort);
    sortApply.addEventListener('click', () => {
      const criterion = sortMode.value;
      const order = direction.value;
      const keywords = [...new Set(keywordInput.value.split(/[\n,;]+/).map(normalize).filter(Boolean))];
      if (criterion === 'keywords' && !keywords.length) {
        feedback.textContent = 'Informe pelo menos uma palavra-chave.';
        keywordInput.focus();
        return;
      }
      scope.$evalAsync(() => {
        try {
          if (!root.isConnected) return;
          confirmGroup(context, editor);
          const sorted = sortedProducts(group, criterion, order, keywords);
          let next = 0;
          group.Produtos = group.Produtos.map(item => String(item.CC039_IT_TIPO) === '2' ? sorted[next++] : item);
          openPanel(null);
          feedback.textContent = 'Produtos ordenados. Clique em Salvar na Cloudfy para gravar.';
        } catch (error) {
          feedback.textContent = error.message;
        }
      });
    });

    const movePanel = element('div', null, 'qook-group-panel');
    movePanel.id = 'qook-group-move';
    const moveMode = select('O que mover', [
      ['all', 'Todos os produtos deste grupo'], ['selected', 'Selecionar produtos'],
      ['group', 'Grupo inteiro, com subgrupos']
    ]);
    const destinationSelect = select('Grupo de destino', []);
    const productList = element('div', null, 'qook-group-products');
    const moveApply = action('Mover para o destino', true);
    movePanel.append(moveMode, destinationSelect, productList, moveApply);
    root.append(movePanel);
    if (colors) root.append(colors.feedback, colors.panel);
    let destinations = new Map();
    let moving = false;

    function updateMove() {
      const prior = destinations.get(destinationSelect.value);
      const groups = plazaGroups(scope.GruposMain);
      const wholeGroup = moveMode.value === 'group';
      const source = groups.find(entry => entry.group === group);
      const allowed = groupDestinations(groups, group, wholeGroup);
      destinations = new Map();
      if (wholeGroup && source?.parent) destinations.set('root', null);
      for (const [index, entry] of allowed.entries()) destinations.set(String(index), entry.group);
      destinationSelect.replaceChildren();
      const placeholder = element('option', 'Escolha o destino');
      placeholder.value = '';
      destinationSelect.append(placeholder);
      for (const [value, destination] of destinations) {
        const option = element('option', allowed.find(entry => entry.group === destination)?.path || 'Raiz da praça');
        option.value = value;
        destinationSelect.append(option);
      }
      destinationSelect.value = [...destinations].find(([, destination]) => destination === prior)?.[0] ?? '';
      productList.replaceChildren();
      productList.hidden = moveMode.value !== 'selected';
      if (!productList.hidden) {
        for (const product of productsIn(group)) {
          const label = element('label');
          const check = element('input');
          check.type = 'checkbox';
          check.product = product;
          label.append(check, document.createTextNode(' ' + (product.CC039_VC_GRUPO || product.CC039_NR_COD)));
          productList.append(label);
        }
      }
      moveApply.disabled = moving || !destinations.size || (!wholeGroup && !productsIn(group).length);
    }

    moveMode.addEventListener('change', updateMove);
    moveApply.addEventListener('click', async () => {
      if (moving) return;
      if (!destinations.has(destinationSelect.value)) {
        feedback.textContent = 'Escolha o destino.';
        destinationSelect.focus();
        return;
      }
      const selected = new Set([...productList.querySelectorAll('input:checked')].map(check => check.product));
      moving = true;
      moveApply.disabled = true;
      try {
        const result = await moveGroupItems(context, cache, editor, moveMode.value, destinations.get(destinationSelect.value), selected);
        openPanel(null);
        feedback.textContent = result + ' Clique em Salvar na Cloudfy para gravar.';
        onMove();
      } catch (error) {
        feedback.textContent = error?.message || String(error);
      } finally {
        moving = false;
        moveApply.disabled = false;
      }
    });

    function openPanel(panel) {
      sortPanel.hidden = panel !== sortPanel;
      movePanel.hidden = panel !== movePanel;
      colors?.setOpen(panel === colors.panel);
      sortButton.setAttribute('aria-expanded', String(!sortPanel.hidden));
      moveButton.setAttribute('aria-expanded', String(!movePanel.hidden));
      if (panel === sortPanel) updateSort();
      if (panel === movePanel) updateMove();
    }

    sortButton.setAttribute('aria-controls', sortPanel.id);
    moveButton.setAttribute('aria-controls', movePanel.id);
    sortButton.addEventListener('click', () => openPanel(sortPanel.hidden ? sortPanel : null));
    moveButton.addEventListener('click', () => openPanel(movePanel.hidden ? movePanel : null));
    choose.addEventListener('click', () => {
      openPanel(null);
      onPick(choose);
    });
    colors?.toggle.addEventListener('click', () => openPanel(colors.panel.hidden ? colors.panel : null));
    openPanel(null);

    const container = grid.parentElement;
    let nativeSort = container.querySelector('[skn-text="H02SF0101R_ORDER_ALFABET"], [skn-on-click="Ordenar()"], [ng-click="Ordenar()"]');
    nativeSort ||= [...container.querySelectorAll('button, a')].find(button =>
      normalize(button.textContent).replace(/\s+/g, ' ').endsWith('ordenar alfabeticamente')
    );
    while (nativeSort && nativeSort.parentElement !== container) nativeSort = nativeSort.parentElement;
    const addCard = container.querySelector('.cfy-praca-card--add');
    if (nativeSort) nativeSort.setAttribute('data-qook-native-sort-row', '');
    (nativeSort || addCard || grid).before(root);
    return root;
  }

  const styles = element('style', `
    #qook-auditoria-praca,
    section:has(> [aria-controls="qook-cores-praca"]) { display: none !important; }
    #qook-praca-editor [hidden] { display: none !important; }
    #qook-praca-editor .md-card-content > p:empty { display: none; }
    .qook-place-heading, .qook-picker-actions {
      display: flex; align-items: center; flex-wrap: wrap; gap: 16px 24px;
    }
    .qook-place-heading > .md-btn, .qook-picker-actions { margin-left: auto; }
    .qook-place-identity { flex: 1 1 200px; min-width: 0; overflow-wrap: anywhere; }
    .qook-place-heading small { display: block; color: #607d8b; font-size: 13px; }
    .qook-place-identity > strong { display: block; font-size: 18px; margin-top: 4px; }
    .qook-place-metrics { display: flex; flex-wrap: wrap; gap: 12px 0; }
    .qook-place-metrics > div { padding: 0 20px; border-left: 1px solid #dfe5e8; }
    .qook-place-metrics strong { display: block; font-size: 20px; line-height: 1.3; color: #37474f; }
    .qook-picker-heading { margin-bottom: 18px; }
    .qook-picker-heading .heading_b { margin: 0 0 8px; }
    .qook-picker-heading small { margin-top: 4px; }
    .qook-picker-actions { gap: 10px; justify-content: flex-end; }
    .qook-picker-actions .md-btn { margin: 0; }
    @media (max-width: 760px) {
      .qook-place-metrics { width: 100%; display: grid; grid-template-columns: 1fr 1fr; }
      .qook-place-metrics > div { padding: 0 10px; }
    }
    .qook-audit-boxes { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; }
    .qook-audit-box {
      padding: 12px 16px; text-align: left; cursor: pointer; color: inherit;
      background: #fff; border: 1px solid #ddd; border-left: 4px solid #90a4ae;
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      font: inherit; font-weight: 500;
    }
    .qook-audit-box strong { font-size: 24px; }
    .qook-audit-box[aria-pressed="true"] { border-color: #1976d2; background: #eef6ff; }
    .qook-audit-box.qook-island-alert { border-left-color: #d98014; }
    .qook-audit-box.qook-island-alert[aria-pressed="true"] { border-color: #d98014; background: #fff4e2; }
    .qook-island-badge { margin-top: 2px; color: #8a4100; font-size: .86em; font-weight: 600; }
    .qook-audit-toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
    .qook-native-audit { min-width:0; max-width:100%; }
    .qook-group-tools [hidden] { display: none !important; }
    .qook-group-tools + [data-qook-native-sort-row] { display: none !important; }
    .qook-group-tools > .qook-audit-toolbar { margin: 0; }
    .qook-group-tools .qook-group-panel { margin-top: 12px; }
    .qook-group-panel {
      display: flex; align-items: flex-start; flex-wrap: wrap; gap: 10px;
      padding: 12px; margin: 0 0 12px; border: 1px solid #ddd; border-radius: 4px;
    }
    .qook-group-panel select { width: auto; max-width: 100%; }
    .qook-group-keywords label, .qook-group-products label { display: block; }
    .qook-group-products { flex-basis: 100%; max-height: 240px; overflow: auto; }
    .qook-group-products label { padding: 4px; }
  `);
  document.head.append(styles);

  Qook.poll(screen=>screen==='H02SF0101R',() => {
    const context = current();
    if (!mounted?.editor.panel.isConnected || !same(context, mounted.context)) {
      mounted?.editor.close();
      mounted = context ? { context, editor: mount(context) } : null;
    }
    mounted?.editor.sync();
  }, 600);
  function cascadeCatalog(groups, products) {
    const nodes = new Map();
    for (const row of groups) {
      const id = code(row.CC024_NR_CODGRP);
      const parent = code(row.CC024_NR_CODSUP);
      const name = String(row.CC024_VC_DESCGRP ?? '').trim();
      if (!id || !name || nodes.has(id)) throw new Error('O cadastro retornou grupos inválidos ou repetidos.');
      nodes.set(id, { id, parent, name, children: [], products: [] });
    }

    const byPath = new Map();
    for (const node of nodes.values()) {
      const path = [node.name];
      const visited = new Set([node.id]);
      let ancestor = node;
      while (ancestor.parent && ancestor.parent !== '0') {
        ancestor = nodes.get(ancestor.parent);
        if (!ancestor || visited.has(ancestor.id)) throw new Error('A hierarquia do cadastro está incompleta ou contém um ciclo.');
        visited.add(ancestor.id);
        path.unshift(ancestor.name);
      }
      node.path = path.join(' › ');
      const key = normalize(node.path);
      byPath.set(key, byPath.has(key) ? null : node);
      nodes.get(node.parent)?.children.push(node);
    }

    for (const product of products) {
      const groupId = code(product.groupId);
      const key = normalize([product.group, product.subgroup].filter(Boolean).join(' › '));
      if (nodes.has(groupId)) {
        nodes.get(groupId).products.push(product);
      } else if (key) {
        const node = byPath.get(key);
        if (node === null) throw new Error('O produto ' + product.id + ' pertence a um caminho de grupos ambíguo.');
        node?.products.push(product);
      }
    }
    const byName = (a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true });
    for (const node of nodes.values()) node.children.sort(byName);
    return [...nodes.values()].sort((a, b) => a.path.localeCompare(b.path, 'pt-BR', { numeric: true }));
  }

  async function cascadeProducts(context, root, isCurrent, progress) {
    const branch = [];
    function copy(node) {
      const entry = { ...node, products: [] };
      branch.push(entry);
      entry.children = node.children.map(copy);
      return entry;
    }
    const selected = copy(root);
    let next = 0;
    let completed = 0;
    let needsCatalog = false;
    async function worker() {
      while (isCurrent() && !needsCatalog && next < branch.length) {
        const node = branch[next++];
        const { rows, count } = await query(context, 'QueryApi', {
          Query: 'site/H02SF0101R/QueryGetProdGrp',
          QueryParameter: { ENT_NR_GRP: node.id }
        }, true);
        if (!isCurrent()) return;
        // A consulta da praça nem sempre informa situação e tipo. Nessa
        // resposta, use o catálogo para preservar a elegibilidade dos itens.
        if (count > rows.length || rows.some(row =>
          !code(row.CC040_NR_PROD) || !['1', '2'].includes(String(row.CC040_IT_SITUAC)) ||
          !['10', '20', '30'].includes(String(row.CC040_IT_PROD)) ||
          (code(row.CC040_NR_CODGRP) && code(row.CC040_NR_CODGRP) !== node.id) ||
          !String(row.CC040_VC_PROD ?? '').trim()
        )) {
          needsCatalog = true;
          return;
        }
        node.products = activeProducts(rows);
        progress(++completed, branch.length);
      }
    }
    await Promise.all(Array.from({ length: Math.min(branch.length, 4) }, worker));
    return needsCatalog ? null : selected;
  }

  function cascadeDraft(node, color) {
    if (!colorNames[Number(color) - 1]) throw new Error('Selecione a cor dos cartões.');
    let groups = 0;
    let products = 0;
    function validName(name) {
      if (!name.trim() || /@\.@|#@#/.test(name)) {
        throw new Error('Nome incompatível com a praça: ' + (name || '(vazio)'));
      }
      return name;
    }
    function folder(source, parent = null) {
      groups++;
      const group = {
        CC039_IT_TIPO: 1, CC039_NR_CODSUP: parent ? 1 : null,
        CC039_IT_COR: color, CC039_VC_GRUPO: validName(source.name), Produtos: [], Pai: parent, Novo: false
      };
      group.Produtos = source.children.map(child => folder(child, group));
      for (const product of source.products) {
        products++;
        group.Produtos.push({
          CC039_IT_TIPO: 2, CC039_NR_COD: product.id, CC039_NR_CODSUP: 1,
          CC039_IT_COR: color, CC039_VC_GRUPO: validName(product.name), CC045_VC_CODREF: product.ref,
          CC040_VL_VVISTA: product.price, Produtos: [], Pai: group, Novo: false
        });
      }
      return group;
    }
    return { root: folder(node), groups, products };
  }

  function cascadeTools(context, editor, loadProducts, onCreated) {
    const { scope, grid } = editor;
    const root = element('div', null, 'qook-group-tools qook-cascade-tools');
    const toggle = action('Em cascata');
    const panel = element('div', null, 'qook-group-panel');
    const colors = typeof scope.getCardStyle === 'function' ? createColors(context, scope, null) : null;
    const select = element('select');
    select.setAttribute('aria-label', 'Grupo do cadastro de produtos');
    const selectPlaceholder = () => select.replaceChildren(new Option('Selecione um grupo de produtos', ''));
    const color = element('select');
    color.setAttribute('aria-label', 'Cor inicial dos cartões');
    color.add(new Option('Selecione a cor inicial', ''));
    colorNames.forEach((name, index) => color.add(new Option(name, String(index + 1))));
    const create = action('Criar grupo na praça', true);
    const status = element('span');
    status.setAttribute('role', 'status');
    panel.id = 'qook-praca-cascata';
    panel.hidden = true;
    toggle.setAttribute('aria-controls', panel.id);
    toggle.setAttribute('aria-expanded', 'false');
    selectPlaceholder();
    select.disabled = create.disabled = true;
    panel.append(select, color, create, status);
    root.append(panel);
    if (colors) root.append(colors.feedback, colors.panel);
    colors?.toggle.addEventListener('click', () => {
      panel.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      colors.setOpen(colors.panel.hidden);
    });

    let nodes = [];
    let groupRows = [];
    let selectionRevision = 0;
    let loadedBranch;
    let draft;
    let loading = false;
    function stillOpen() {
      const active = current();
      const editorNow = placeEditor(active);
      return root.isConnected && same(context, active) && editorNow?.scope === scope &&
        editorNow.grid === grid && !editorNow.group;
    }

    toggle.addEventListener('click', async () => {
      panel.hidden = !panel.hidden;
      colors?.setOpen(false);
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
      if (panel.hidden || loading || nodes.length) return;
      loading = true;
      status.textContent = 'Consultando grupos…';
      try {
        const { rows } = await query(context, 'QueryApi', {
          Query: 'site/H02SF0101R/QuerySearchGrupoProd', QueryParameter: {}
        });
        if (!stillOpen()) return;
        groupRows = rows;
        nodes = cascadeCatalog(rows, []);
        for (const node of nodes) select.add(new Option(node.path, node.id));
        select.disabled = !nodes.length;
        status.textContent = nodes.length ? '' : 'Nenhum grupo encontrado no cadastro.';
      } catch (error) {
        if (stillOpen()) status.textContent = error.message;
      } finally {
        loading = false;
      }
    });

    function preview() {
      draft = null;
      create.disabled = true;
      if (!loadedBranch) return;
      try {
        const candidate = cascadeDraft(loadedBranch, color.value || '1');
        status.textContent = (candidate.groups - 1) + ' subgrupo(s) · ' + candidate.products + ' produto(s) ativos de venda ou uso misto.';
        if (color.value) {
          draft = candidate;
          create.disabled = false;
        }
      } catch (error) {
        status.textContent = error.message;
      }
    }
    select.addEventListener('change', async () => {
      const revision = ++selectionRevision;
      const isCurrent = () => revision === selectionRevision && stillOpen();
      const node = nodes.find(entry => entry.id === select.value);
      loadedBranch = draft = null;
      create.disabled = true;
      status.textContent = '';
      if (!node) return;
      status.textContent = 'Consultando produtos de ' + node.name + '…';
      try {
        let branch = await cascadeProducts(context, node, isCurrent, (done, total) => {
          status.textContent = 'Consultando produtos · ' + done + ' de ' + total + ' grupos';
        });
        if (!isCurrent()) return;
        if (!branch) {
          const report = message => { if (isCurrent()) status.textContent = message; };
          report('Conferindo situação e tipo dos produtos no catálogo…');
          const products = await loadProducts(report);
          if (!isCurrent()) return;
          branch = cascadeCatalog(groupRows, products).find(entry => entry.id === node.id);
        }
        loadedBranch = branch;
        preview();
      } catch (error) {
        if (!isCurrent()) return;
        select.value = '';
        status.textContent = error.message;
      }
    });
    color.addEventListener('change', preview);

    create.addEventListener('click', async () => {
      if (!draft || create.disabled) return;
      const pending = draft;
      create.disabled = select.disabled = color.disabled = true;
      try {
        await angularUpdate(scope, () => {
          if (!stillOpen()) throw new Error('A praça mudou. Abra a ferramenta novamente.');
          const name = normalize(pending.root.CC039_VC_GRUPO);
          if (scope.GruposMain.some(item => String(item.CC039_IT_TIPO) === '1' && normalize(item.CC039_VC_GRUPO) === name)) {
            throw new Error('Já existe um grupo com esse nome na praça.');
          }
          scope.GruposMain.push(pending.root);
        });
        loadedBranch = draft = null;
        select.value = '';
        status.textContent = 'Grupo criado com ' + (pending.groups - 1) + ' subgrupo(s) e ' +
          pending.products + ' produto(s). Clique em Salvar na Cloudfy.';
        onCreated();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        select.disabled = color.disabled = false;
        create.disabled = !draft;
      }
    });

    const container = grid.parentElement;
    let nativeSort = container.querySelector('[skn-text="H02SF0101R_ORDER_ALFABET"], [skn-on-click="Ordenar()"], [ng-click="Ordenar()"]');
    nativeSort ||= [...container.querySelectorAll('button, a')].find(button =>
      normalize(button.textContent).replace(/\s+/g, ' ').endsWith('ordenar alfabeticamente')
    );
    if (nativeSort) nativeSort.after(toggle);
    else root.prepend(toggle);
    if (colors) toggle.after(colors.toggle);
    while (nativeSort && nativeSort.parentElement !== container) nativeSort = nativeSort.parentElement;
    if (nativeSort) nativeSort.after(root);
    else grid.before(root);
    return {
      root,
      remove() {
        toggle.remove();
        colors?.toggle.remove();
        root.remove();
      }
    };
  }

  function placeColorTargets(items, targets = { folders: [], products: [] }) {
    for (const item of items) {
      const type = String(item.CC039_IT_TIPO);
      if (type === '1') {
        targets.folders.push(item);
        placeColorTargets(item.Produtos || [], targets);
      } else if (type === '2') {
        targets.products.push(item);
      }
    }
    return targets;
  }

  function paintPlaceCards(items, sequence) {
    items.forEach((item, index) => {
      item.CC039_IT_COR = sequence[Math.floor(index / 2) % sequence.length];
    });
  }

  function createColors(context, scope, group) {
    const picked = [];
    const toggle = action('Cores em lote');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'qook-cores-praca-v2');

    const feedback = element('p', null, 'uk-margin-small-top');
    feedback.setAttribute('role', 'status');
    feedback.hidden = true;
    const panel = element('div', null, 'uk-margin-small-top');
    panel.id = 'qook-cores-praca-v2';
    panel.hidden = true;
    const instruction = element('p', 'Clique nas cores na ordem que quiser. A sequência se repete a cada dois cartões, separadamente para grupos e produtos.');
    const selection = element('select');
    selection.setAttribute('aria-label', 'Aplicar cores em');
    selection.add(new Option('Grupos, subgrupos e produtos', 'all'));
    selection.add(new Option('Grupos e subgrupos', 'folders'));
    selection.add(new Option('Produtos', 'products'));
    selection.value = group ? 'all' : 'folders';
    const targets = () => {
      const found = placeColorTargets(group ? [group] : scope.GruposMain);
      if (selection.value === 'products') found.folders.length = 0;
      if (selection.value === 'folders') found.products.length = 0;
      return found;
    };
    selection.addEventListener('change', update);
    const palette = element('div');
    palette.style.cssText = 'display:flex; flex-wrap:wrap; gap:4px;';
    const summary = element('p');
    summary.setAttribute('aria-live', 'polite');
    const apply = element('button', 'Aplicar cores', 'md-btn md-btn-primary');
    apply.type = 'button';
    apply.disabled = true;

    const cards = colorNames.map((name, index) => {
      const id = String(index + 1);
      const button = element('button', null, 'cfy-praca-card');
      button.type = 'button';
      button.style.cssText = 'width:100px; height:100px; border:0;';
      button.setAttribute('aria-label', name);
      const style = scope.getCardStyle({ CC039_IT_COR: id });
      button.style.background = style.background;
      button.style.boxShadow = style['box-shadow'];
      const body = element('span', null, 'cfy-praca-card__body');
      body.append(element('span', name, 'cfy-praca-card__name'));
      const order = element('span', null, 'cfy-praca-card__price');
      order.setAttribute('aria-hidden', 'true');
      button.append(body, order);
      palette.append(button);
      button.addEventListener('click', () => {
        const index = picked.indexOf(id);
        if (index === -1) picked.push(id);
        else picked.splice(index, 1);
        update();
      });
      return { id, button, order };
    });

    function update() {
      for (const { id, button, order } of cards) {
        const position = picked.indexOf(id) + 1;
        button.setAttribute('aria-pressed', String(position > 0));
        button.style.border = position ? '3px solid currentColor' : '0';
        order.hidden = position === 0;
        order.textContent = position ? String(position) : '';
      }
      const { folders, products } = targets();
      apply.disabled = picked.length === 0 || folders.length + products.length === 0;
      summary.textContent = picked.length
        ? 'Sequência — ' + picked.map(id => colorNames[Number(id) - 1]).join(' → ')
        : 'Selecione as cores para montar a sequência.';
    }

    function setOpen(open) {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) update();
    }

    apply.addEventListener('click', () => {
      if (apply.disabled) return;
      const sequence = picked.slice();
      apply.disabled = true;
      scope.$evalAsync(() => {
        const active = current();
        const editor = placeEditor(active);
        if (!same(context, active) || !panel.isConnected || editor?.scope !== scope ||
            (editor.group || null) !== (group || null)) return;
        const { folders, products } = targets();
        paintPlaceCards(folders, sequence);
        paintPlaceCards(products, sequence);
        feedback.hidden = false;
        feedback.textContent = folders.length + ' grupo(s) e subgrupo(s) · ' + products.length +
          ' produto(s). Clique em Salvar na Cloudfy para gravar as cores.';
        setOpen(false);
        toggle.focus();
      });
    });

    panel.append(instruction, selection, palette, summary, apply);
    return { toggle, feedback, panel, setOpen };
  }
});
mount('cloudfy-pesquisa-cupons',()=>{
  'use strict';
  const day=86400000;
  const fields='DT_INI DT_FIM HR_INI HR_FIM VL_ITEM VL_TOTAL IT_QTDITEM IT_FPAGAME IT_TIPO NR_BAND IT_TPCUP NR_PROD NR_CLIENTE NR_CAIXA NR_CUPOM NR_PEDIDO NR_COMANDA VC_DESPRO NR_USR'.split(' ').map(k=>'ENT_'+k);
  const format=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  function clock(value) {
    if (!/^\d{1,6}$/.test(String(value))) return '';
    const s=String(value).padStart(6,'0');
    return /^(?:[01]\d|2[0-3])[0-5]\d[0-5]\d$/.test(s) ? s.match(/../g).join(':') : '';
  }
  const key=t=>new Date(t).toISOString().slice(0,10).replaceAll('-','');
  function date(value) {
    const s=String(value);
    const t=Date.parse(s.replace(/^(\d{4})(\d\d)(\d\d)$/,'$1-$2-$3')+'T00:00:00Z');
    if (!Number.isFinite(t)||key(t)!==s) throw Error('Confira as datas informadas.');
    return t;
  }
  function today(now=new Date()) {
    return String(now.getFullYear())+String(now.getMonth()+1).padStart(2,'0')+String(now.getDate()).padStart(2,'0');
  }
  function cents(v) {
    if (!/^-?\d+(?:[.,]\d{1,2}0*)?$/.test(String(v))) throw Error('Valor inválido');
    return Math.round(Number(String(v).replace(',','.'))*100);
  }
  function changeDue(row,parts) {
    if (!parts.length || parts.some(p=>!p.CC074_NR_PAGTO) ||
        new Set(parts.map(p=>String(p.CC074_NR_PAGTO))).size!==parts.length) throw Error('Pagamentos incompletos');
    const paid=parts.reduce((sum,p)=>sum+cents(p.CC074_VL_PAGAME),0);
    const change=paid-cents(row.CC072_VL_TOTAL);
    const cash=parts.filter(p=>String(p.CC074_VC_FPAGAME).trim().toUpperCase()==='DINHEIRO');
    if(change<0||change>0&&(cash.length!==1||change>cents(cash[0].CC074_VL_PAGAME)))
      throw Error('Conferir composição');
    return change/100;
  }
  function query(service,name,params) {
    return new Promise((resolve,reject)=>{
      const fail=()=>{clearTimeout(timer);reject(Error('Falha na consulta.'));};
      const timer=setTimeout(fail,45000);
      try {
        service.Exec({Query:'H02SF0108C/'+name,Parameters:params,ShowWaitWindow:false,Timeout:40000,OnError:fail,
          OnSucess(rows) {
            clearTimeout(timer);
            if (!Array.isArray(rows)||rows.some(r=>!r || Number(r.CD_ERRO||0)<0)) return fail();
            resolve(rows);
          }});
      } catch {fail();}
    });
  }
  function column(grid,compile,k,title) {
    if (grid.Columns.some(c=>c.sknField===k)) return;
    const holder=angular.element('<div></div>');
    holder.data('$comDataGridController',{AddColumn(c) {
      c.getColumnText=()=>title;
      c.sknVisible=k!=='QK_FILIAL'&&k!=='QK_MISTO';
      c.sknReportTotalizar=false;
      c.GetLabelField=row=>{
        const v=typeof row==='object'?row?.[k]:row;
        if(k!=='QK_TROCO') return v??'';
        return typeof v==='number'?format.format(v):v??'—';
      };
      c.sknCellFactoryReport=({Data})=>Data?.[k]===0?Object(0):Data?.[k];
      for(const cols of new Set([grid.Columns,grid.ColumnsReport])) {
        if (!Array.isArray(cols)) continue;
        const at=cols.findIndex(col=>k==='QK_HORA'?col.sknField==='CC072_DT_MOVTO':k==='QK_FILIAL'?col.sknField==='CC003_VC_CAIXA':!col.sknField&&col.sknBtnIcon);
        cols.splice(at<0?cols.length:at+(k==='QK_HORA'?1:0),0,c);
      }
    }});
    const node=angular.element('<com-column skn-field="'+k+'" skn-text="'+title+'" skn-sortable="true"></com-column>');
    holder.append(node);
    compile(node)(grid);
  }
  function setup(scope,grid,bar,injector) {
    const service=injector.get('FacQuery'),app=injector.get('FacAppParameter');
    const branch=()=>app.getUser()?.CompanyBranch;
    const context=()=>[branch()?.CompanyNumber,branch()?.BranchNumber,app.getUser()?.UserNr].join('/');
    const initial=context();
    const original=scope.onClickPesquisar;
    if(scope.RS)scope.RS.ENT_DT_INI=scope.RS.ENT_DT_FIM=today();
    const line=document.createElement('div');
    line.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin:8px 0';
    line.innerHTML='<button type="button" class="md-btn md-btn-primary md-btn-small">Conferir pagamentos</button><select aria-label="Abrangência da conferência" class="md-input" style="width:auto"><option>Página atual</option><option>Todos os filtrados</option></select><button type="button" class="md-btn md-btn-small" hidden>Cancelar</button><span role="status" class="uk-text-muted uk-text-small"></span>';
    const [check,select,cancel,note]=line.children;
    bar.before(line);
    let run=0,busy='',source;
    function state(mode='',message='') {
      busy=mode;
      check.disabled=select.disabled=!!mode;
      cancel.hidden=!mode;
      note.textContent=message;
    }
    function valid(id) {
      if (run!==id||scope.$$destroyed||grid.$$destroyed) return false;
      if (initial!==context()) {run++;state('','Filial alterada. Reabra a pesquisa.');return false;}
      return true;
    }
    cancel.onclick=()=>{run++;state('','Operação cancelada. Nenhum resultado parcial foi aplicado.');};
    const cols=[['QK_HORA','Hora do fechamento'],['QK_FILIAL','Filial'],['QK_MISTO','Pagamento misto'],['QK_TROCO','Troco (R$)']];
    for (const [k,label] of cols) column(grid,injector.get('$compile'),k,label);
    scope.ColVisible.CC072_NR_PEDID=false;
    // A grade usa track by $index e ng-disabled de avaliação única.
    // Recria os filtros afetados após reposicionar as colunas.
    const refresh=[];
    for(const c of grid.Columns) {
      if(c.sknField==='CC072_NR_PEDID')c.sknVisible=false;
      if(!['CC072_DT_MOVTO','AD010_VC_USR','CC074_VC_FPAGAME','CC072_IT_SITUAC'].includes(c.sknField))continue;
      c.sknSearchable=true;
      c.IsSearchable=()=>c.sknSearchable!==false;
      if(c.sknVisible!==false){refresh.push(c);c.sknVisible=false;}
    }
    scope.$evalAsync(()=>injector.get('$timeout')(()=>{
      if(!grid.$$destroyed)for(const c of refresh)c.sknVisible=true;
    },0));
    for(const k of ['CC072_NR_COMANDA','CC072_IT_QTDCLI','CC073_NR_COMANDA','CC073_DT_COMANDA','CC073_VC_PROMO'])
      scope.ColVisible[k]=true;
    const oldItem=scope.CellFactoryDTComanda,oldMovement=scope.CellFactoryMovto;
    scope.CellFactoryDTComanda=(row,index,provider)=>{
      const item=provider?.[index];
      // O produto pode vir em HHMM ou HHMMSS, sem o zero inicial.
      const raw=String(row.CC073_IT_HRFECHM??item?.CC073_IT_HRFECHM??'').trim();
      const digits=raw.replace(/^(\d{1,2}):(\d\d)(?::(\d\d))?$/,'$1$2$3');
      const time=clock(/^\d{1,4}$/.test(digits)?digits+'00':digits).slice(0,5);
      const day=String(row.CC073_DT_COMANDA??item?.CC073_DT_COMANDA??'').trim().split(/[ T]/)[0]
        .replace(/^(\d{4})-?(\d\d)-?(\d\d)$/,'$3/$2/$1').replace(/[^0-9/.-]/g,'');
      return '<span>'+[day,time].filter(Boolean).join(' ')+'</span>';
    };
    scope.CellFactoryMovto=row=>'<span>'+String(row.CC072_DT_MOVTO??'').split(/[ T]/)[0].replace(/[^0-9/.-]/g,'')+'</span>';
    function enrich(rows) {
      for(const row of rows) {
        row.QK_HORA=clock(row.CC072_IT_HRFECHM);
        row.QK_FILIAL=branch()?.BranchDescription||String(branch()?.BranchNumber??'');
        const forms=String(row.CC074_VC_FPAGAME||'').split(',').map(x=>x.trim()).filter(Boolean);
        row.QK_MISTO=forms.length?(new Set(forms).size>1?'Sim':'Não'):'—';
        row.QK_TROCO=null;
      }
    }
    const unwatch=scope.$watch('RS.DPCupons',rows=>{
      if(!Array.isArray(rows)||rows===source||!valid(run))return;
      source=rows;
      run++;
      state();
      enrich(rows);
      grid.setDataProvider(rows);
    });
    scope.onClickPesquisar=function(...args) {
      if(!valid(run)||busy==='search')return;
      if(busy==='payment'){run++;state();}
      const f=scope.RS;
      const params=Object.fromEntries(fields.filter(k=>f[k]!=null).map(k=>[k,f[k]]));
      // A tela nativa bloqueia intervalos a partir de sete dias de diferença.
      let native=true;
      try {
        if(f.ENT_DT_INI&&f.ENT_DT_FIM){
          const span=date(f.ENT_DT_FIM)-date(f.ENT_DT_INI);
          if(span<0)throw Error('Data inicial posterior à data final.');
          native=span<7*day;
        }
      }catch(err){state('',err.message);return;}
      if(native){run++;state();return original.apply(this,args);}
      const id=++run;
      state('search','Consultando…');
      (async()=>{
        const all=new Map();
        const rows=await query(service,'QueryGetCupons',params);
        if(!valid(id))return;
        for(const row of rows) {
          const {CC072_DT_MOVTO:d,CC072_NR_CAIXA:c,CC072_NR_CUPOM:n}=row;
          if(c==null||n==null||!/^\d{8}$/.test(d)||+d<+params.ENT_DT_INI||+d>+params.ENT_DT_FIM) throw Error('Resposta fora do período.');
          const k=[d,c,n].join('/');
          if(all.has(k)&&JSON.stringify(all.get(k))!==JSON.stringify(row))throw Error('Cupons conflitantes.');
          all.set(k,row);
        }
        scope.$evalAsync(()=>{
          if(!valid(id))return;
          source=[...all.values()];
          enrich(source);
          scope.RS.DPCupons=source;
          state('',source.length+' cupons.');
        });
      })().catch(err=>{if(valid(id))state('',err.message+' Pesquisa interrompida. Lista anterior preservada.');});
    };
    check.onclick=async()=>{
      if(!valid(run)||busy)return;
      const page=grid.sknDataProviderFiltered;
      const id=++run;
      let targets;
      try {
        targets=select.selectedIndex===1 ? await grid.GetDataReport()
          : (Array.isArray(page)?page.map(r=>source?.[r.sknIndex]).filter(Boolean):[]);
      } catch { if(valid(id))state('','Não foi possível ler a seleção.');return; }
      if(!valid(id))return;
      if(!targets?.length) return state('','Nenhum cupom disponível para conferência.');
      const updates=new Map();
      let missing=0;
      state('payment');
      for(const [i,row] of targets.entries()) {
        if(!valid(id))return;
        note.textContent='Conferindo pagamentos · '+(i+1)+' de '+targets.length;
        const {CC072_NR_CAIXA:ENT_NR_CAIXA,CC072_NR_CUPOM:ENT_NR_CUPOM}=row;
        if(String(row.CC072_IT_SITUAC)!=='9'||ENT_NR_CAIXA==null||ENT_NR_CUPOM==null) {
          updates.set(row,'Não aplicável');continue;
        }
        try {
          const parts=await query(service,'QueryGetPagamentos',{ENT_NR_CAIXA,ENT_NR_CUPOM});
          updates.set(row,changeDue(row,parts));
        } catch {missing++;updates.set(row,'Sem confirmação');}
        if(i%50===49)await new Promise(resolve=>setTimeout(resolve,30));
      }
      scope.$evalAsync(()=>{
        if(!valid(id))return;
        for(const [row,v] of updates)row.QK_TROCO=v;
        grid.setDataProvider(source);
        state('',targets.length+' processados · '+missing+' sem confirmação. Troco = pagamentos − total do cupom.');
      });
    };
    grid.$on('$destroy',()=>{run++;unwatch?.();line.remove();scope.onClickPesquisar=original;scope.CellFactoryDTComanda=oldItem;scope.CellFactoryMovto=oldMovement;});
    scope.$evalAsync();
  }

  const mounted=new WeakSet();
  function scan() {
    if(!window.angular||!location.hash.includes('H02SF0108C'))return;
    for(const bar of document.querySelectorAll('.comToolBar')) {
      for(let node=bar.parentElement;node;node=node.parentElement) {
        const el=angular.element(node),grid=el.isolateScope?.();
        if(!grid?.Columns?.some(c=>c.sknField==='CC072_NR_CUPOM')||!grid.setDataProvider) continue;
        if(mounted.has(grid)||grid.$$destroyed)break;
        let scope=grid.$parent;
        while(scope&&!Object.hasOwn(scope,'onClickPesquisar'))scope=scope.$parent;
        if(scope?.ColVisible && scope.onConsultaCupom) {
          setup(scope,grid,bar,el.injector());
          mounted.add(grid);
        }
        break;
      }
    }
  }
  Qook.poll(screen=>screen==='H02SF0108C',scan,500);
  scan();
});
});
})();

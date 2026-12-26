// ==UserScript==
// @name         Cloudfy — Qook Usuários [Beta]
// @namespace    https://github.com/victorgtitan/qook-tools
// @version      0.1.0
// @description  Cadastro individual e importação TXT/XLSX na H00SF0401A.
// @match        https://app.cloudfy.net.br/site/*
// @require      https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js
// @updateURL    https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-usuarios.user.js
// @downloadURL  https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/qook-usuarios.user.js
// @grant        unsafeWindow
// ==/UserScript==

(() => {
  'use strict';

  const screen = 'H00SF0401A';
  const page = unsafeWindow;
  const versionInfo = JSON.stringify({
    id: 'qook-usuarios', channel: 'beta', version: '0.1.0', active: true,
  });
  const announce = () => document.dispatchEvent(new CustomEvent('qook:version', { detail: versionInfo }));
  document.addEventListener('qook:inventory', announce);
  announce();
  const prefix = screen + '/';
  const instance = 'qook-users-batch';
  const columns = ['cpf', 'nome', 'email', 'senha', 'senhaAtendente'];
  const normalize = (value) => String(value ?? '').trim().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const digits = (value) => String(value ?? '').replace(/\D/g, '');

  function readText(text) {
    return text.replace(/^\uFEFF/, '').split(/\r?\n/)
      .map((line) => line.split(line.includes('\t') ? '\t' : ';'));
  }

  function inputRows(matrix) {
    const nonempty = matrix.filter((row) => row.some((value) => String(value ?? '').trim()));
    if (!nonempty.length) return [];
    const aliases = {
      cpf: 'cpf', nome: 'nome', nomecompleto: 'nome', nomesobrenome: 'nome',
      nomeesobrenome: 'nome',
      email: 'email', senha: 'senha', senhadeacesso: 'senha', senhaacesso: 'senha',
      senhadeatendente: 'senhaAtendente', senhaatendente: 'senhaAtendente',
    };
    const header = nonempty[0].map((cell) => aliases[normalize(cell).replace(/[^a-z]/g, '')]);
    const hasHeader = header.includes('cpf') && header.includes('nome');
    const keys = hasHeader ? header : columns;
    return nonempty.slice(hasHeader ? 1 : 0).map((row) => Object.fromEntries(
      keys.flatMap((key, index) => key ? [[key, String(row[index] ?? '').trim()]] : [])
    ));
  }

  function validCpf(cpf) {
    if (!/^\d{11}$/.test(cpf) || /^(\d)\1+$/.test(cpf)) return false;
    for (const size of [9, 10]) {
      const sum = [...cpf.slice(0, size)].reduce((total, digit, index) =>
        total + Number(digit) * (size + 1 - index), 0);
      if ((sum * 10 % 11) % 10 !== Number(cpf[size])) return false;
    }
    return true;
  }

  function prepare(input, branch, users, passwordPolicy) {
    const knownCpfs = new Set(users.map((user) => digits(user.AD010_VC_CPF)));
    const knownLogins = new Set(users.flatMap((user) =>
      [normalize(user.AD010_VC_LOGIN), normalize(user.AD010_VC_EMAIL)]));
    const domain = normalize(branch).replace(/[^a-z0-9]/g, '');
    return input.map((row) => {
      const cpf = digits(row.cpf);
      const name = String(row.nome ?? '').trim().replace(/\s+/g, ' ');
      const parts = name.split(' ');
      const local = [parts[0], parts.at(-1)].map((part) =>
        normalize(part).replace(/[^a-z0-9-]/g, '')).join('.');
      const email = normalize(row.email || (domain ? local + '@' + domain + '.com' : ''));
      const password = row.senha || cpf.slice(0, 6);
      const pin = row.senhaAtendente || cpf.slice(0, 4);
      const errors = [];
      if (!validCpf(cpf)) errors.push('CPF inválido');
      if (parts.length < 2 || name.length > 60) errors.push('Informe nome e sobrenome (até 60 caracteres)');
      if (!/^[^\s@]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email) || email.length > 100) {
        errors.push('E-mail inválido ou longo demais para o login');
      }
      if (knownCpfs.has(cpf)) errors.push('CPF já cadastrado ou repetido no lote');
      if (knownLogins.has(email)) errors.push('E-mail ou login já utilizado');
      if (password.length < 6 || password.length > 20) errors.push('Senha de acesso deve ter de 6 a 20 caracteres');
      else if (!passwordPolicy(password)) errors.push('Informe uma senha que atenda à política da empresa');
      if (!/^\d{4}$/.test(pin)) errors.push('Senha de atendente deve ter 4 dígitos');
      knownCpfs.add(cpf);
      knownLogins.add(email);
      return { cpf, name, email, password, pin, errors };
    });
  }

  function mount(main, anchor, injector) {
    const service = (name) => injector.get(name);
    const app = service('FacAppParameter');
    const util = service('FacUtil');
    const queryService = service('FacQuery');
    const staging = service('FacMultiParam');
    const crypt = service('FacCrypt');
    const policy = service('FacPasswordPolicy');
    const context = () => {
      const user = app.getUser();
      const branch = user?.CompanyBranch;
      if (!branch?.BranchNumber || !branch.BranchDescription) throw new Error('Filial ativa indisponível.');
      return { user, branch, hash: location.hash };
    };
    const identity = () => {
      const { user, branch, hash } = context();
      return JSON.stringify([hash, branch, user.UserNumber, user.UserId, user.Login]);
    };

    function request(start) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Tempo de resposta excedido.')), 30000);
        const finish = (callback) => (value) => {
          clearTimeout(timer);
          callback(value);
        };
        try {
          start(finish(resolve), finish(() => reject(new Error('A Cloudfy recusou a operação.'))));
        } catch (error) {
          finish(reject)(error);
        }
      });
    }

    function query(name, Parameters = {}) {
      return request((OnSucess, OnError) => queryService.Exec({
        Query: name.includes('/') ? name : prefix + name,
        Parameters, OnSucess, OnError, ShowWaitWindow: false,
      }));
    }

    async function create(row, links, uf) {
      const guid = util.GenerateUUID();
      const stage = (records, type) => request((done) => staging.Insert(records, done, guid, type, 'AD'));
      await stage([{}], 20);
      assertContext();
      await stage(links, 10);
      assertContext();
      const [result] = await query('PAD01005_EXEC', {
        ENT_VC_ACTION: 'I',
        ENT_VC_USR: row.name.toUpperCase(),
        ENT_VC_LOGIN: row.email,
        ENT_VC_EMAIL: row.email,
        ENT_VC_CPF: row.cpf,
        ENT_VC_UF: uf,
        ENT_IT_SITUAC: '1',
        ENT_VC_PSW: crypt.MD5(row.password),
        ENT_VC_CHAVE: guid,
        ENT_VC_PSWAT: crypt.MD5(row.pin),
        ENT_IT_SITAT: '1',
        ENT_IT_PEREXT: '0',
        ENT_IT_PERTRANS: '0',
      });
      if (!result || String(result.CD_ERRO) !== '0') {
        return { error: result ? String(util.GetSPMessage(result.DS_ERRO) || 'Cadastro recusado.') : null };
      }
      return { code: result.NR_USREMP };
    }

    const button = document.createElement('button');
    button.id = instance;
    button.type = 'button';
    button.className = anchor.className;
    button.textContent = 'Cadastrar usuários';
    button.style.marginRight = '8px';
    anchor.before(button);

    let snapshot;
    let dialog;
    let busy = false;
    function assertContext() {
      if (!main.isConnected || identity() !== snapshot) throw new Error('A sessão ou filial mudou. Reabra o cadastro.');
    }

    button.addEventListener('click', async () => {
      if (busy || dialog?.open || !util.ValidaPermissaoTela(screen, 'I')) return;
      const route = location.hash;
      let branch;
      try {
        snapshot = identity();
        ({ branch } = context());
      } catch (error) {
        page.alert(error.message);
        return;
      }
      dialog = document.createElement('dialog');
      dialog.className = 'md-card';
      dialog.style.cssText = 'width:min(920px,94vw);max-height:88vh;overflow:auto;padding:24px;border:0;border-radius:4px;color:inherit';
      dialog.innerHTML = `
        <h2 class="heading_a">Cadastrar usuários</h2>
        <p data-branch></p>
        <fieldset class="uk-margin" disabled>
          <div class="uk-grid uk-grid-small uk-grid-width-medium-1-3">
            <label>CPF<input class="uk-width-1-1" data-field="cpf" inputmode="numeric"></label>
            <label>Nome e sobrenome<input class="uk-width-1-1" data-field="nome"></label>
            <label>E-mail<input class="uk-width-1-1" data-field="email" type="email"></label>
            <label>Senha de acesso<input class="uk-width-1-1" data-field="senha" type="password" autocomplete="new-password"></label>
            <label>Senha de atendente<input class="uk-width-1-1" data-field="senhaAtendente" type="password" inputmode="numeric" autocomplete="new-password"></label>
          </div>
          <button type="button" class="md-btn uk-margin-small-top" data-add>Adicionar à lista</button>
          <div class="uk-margin-top">
            <label>Importar usuários <input type="file" accept=".txt,.xlsx"></label>
            <small class="uk-display-block">TXT com ponto e vírgula ou tabulação. XLSX usa a primeira aba. Ordem sem cabeçalho: CPF, Nome, E-mail, Senha, Senha de atendente. Formate CPF e senhas como texto para manter zeros à esquerda.</small>
          </div>
          <div class="uk-margin-top" data-profiles></div>
          <button type="button" class="md-btn uk-margin-small-top" data-review>Revisar cadastros</button>
          <button type="button" class="md-btn" data-clear>Limpar lista</button>
        </fieldset>
        <p data-status role="status" aria-live="polite"></p>
        <div data-results style="overflow:auto"></div>
        <button type="button" class="md-btn md-btn-primary" data-save disabled>Confirmar cadastro</button>
        <button type="button" class="md-btn" data-close>Fechar</button>`;
      document.body.append(dialog);
      const select = (selector) => dialog.querySelector(selector);
      const fieldset = select('fieldset');
      const save = select('[data-save]');
      const status = select('[data-status]');
      const resultBox = select('[data-results]');
      const controls = [...dialog.querySelectorAll('[data-field]')];
      const close = select('[data-close]');
      const file = select('input[type=file]');
      const current = dialog;
      const input = [];
      let reviewed = [];
      let users;
      let uf;
      let checkPassword;
      let importPending = false;
      let locked = false;
      let results = [];

      const selectedLinks = () => [...dialog.querySelectorAll('[data-profile]:checked')].map((element) => ({
        NR_NUM01: element.dataset.branchId,
        NR_NUM02: element.dataset.profile,
      }));

      function showRows() {
        const table = document.createElement('table');
        table.className = 'uk-table uk-table-striped uk-table-condensed';
        for (const cells of [['CPF', 'Nome', 'E-mail e login', 'Resultado'], ...reviewed.map((row, index) =>
          [row.cpf, row.name, row.email, results[index] || row.errors.join('. ') || 'Pronto para cadastro'])]) {
          const tr = table.insertRow();
          cells.forEach((value) => { tr.insertCell().textContent = value; });
        }
        resultBox.replaceChildren(table);
      }

      function invalidate() {
        reviewed = [];
        results = [];
        save.disabled = true;
        resultBox.replaceChildren();
        status.textContent = input.length + ' registro(s) na lista.';
      }

      function review() {
        try {
          assertContext();
          const manual = Object.fromEntries(controls.map((control) => [control.dataset.field, control.value.trim()]));
          const rows = Object.values(manual).some(Boolean) ? [...input, manual] : input;
          reviewed = prepare(rows, branch.BranchDescription, users, checkPassword);
          results = [];
          showRows();
          const links = selectedLinks();
          save.disabled = !reviewed.length || !links.length || reviewed.some((row) => row.errors.length);
          status.textContent = links.length
            ? reviewed.length + ' cadastro(s) para revisão · ' + links.length + ' vínculo(s) de filial e perfil por usuário.'
            : 'Selecione pelo menos um perfil em uma filial.';
        } catch (error) {
          save.disabled = true;
          status.textContent = error.message;
        }
      }

      select('[data-branch]').textContent = 'Filial ativa: ' + branch.BranchDescription;
      fieldset.addEventListener('input', invalidate);
      select('[data-add]').onclick = () => {
        const row = Object.fromEntries(controls.map((control) => [control.dataset.field, control.value.trim()]));
        if (!Object.values(row).some(Boolean)) return;
        input.push(row);
        controls.forEach((control) => { control.value = ''; });
        invalidate();
      };
      select('[data-clear]').onclick = () => {
        input.length = 0;
        controls.forEach((control) => { control.value = ''; });
        invalidate();
      };
      select('[data-review]').onclick = review;
      close.onclick = () => current.close();
      current.addEventListener('cancel', (event) => { if (busy) event.preventDefault(); });
      const onNavigation = () => { if (!busy && current.open) current.close(); };
      window.addEventListener('hashchange', onNavigation);
      current.addEventListener('close', () => {
        window.removeEventListener('hashchange', onNavigation);
        current.remove();
      }, { once: true });

      file.onchange = async () => {
        const [selected] = file.files;
        if (!selected || importPending) return;
        importPending = true;
        fieldset.disabled = true;
        try {
          let matrix;
          if (/\.xlsx$/i.test(selected.name)) {
            const book = XLSX.read(await selected.arrayBuffer(), { type: 'array' });
            matrix = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1, raw: false });
          } else {
            matrix = readText(await selected.text());
          }
          assertContext();
          const rows = inputRows(matrix);
          if (!rows.length) throw new Error('Arquivo sem registros.');
          input.push(...rows);
          invalidate();
        } catch (error) {
          status.textContent = 'Falha ao importar: ' + error.message;
        } finally {
          file.value = '';
          fieldset.disabled = false;
          importPending = false;
        }
      };

      save.onclick = async () => {
        if (busy || importPending || locked || save.disabled) return;
        busy = true;
        fieldset.disabled = save.disabled = close.disabled = true;
        const links = selectedLinks();
        try {
          assertContext();
          if (!util.ValidaPermissaoTela(screen, 'I')) throw new Error('Sem permissão para incluir usuários.');
          const latest = await query('QueryGetUsers');
          if (!Array.isArray(latest)) throw new Error('A lista de usuários não pôde ser revalidada.');
          const logins = new Set(latest.flatMap((item) => [item.AD010_VC_EMAIL, item.AD010_VC_LOGIN]).map(normalize));
          for (const [index, row] of reviewed.entries()) {
            status.textContent = 'Cadastrando ' + (index + 1) + ' de ' + reviewed.length + '…';
            assertContext();
            const cpfMatches = await query('QueryGetCPFUser', { ENT_VC_CPF: row.cpf });
            assertContext();
            if (!Array.isArray(cpfMatches)) throw new Error('A Cloudfy não confirmou a consulta de CPF.');
            if (cpfMatches.length || logins.has(row.email)) {
              results[index] = 'Ignorado: CPF, e-mail ou login já existente.';
              continue;
            }
            locked = true;
            let result;
            try {
              result = await create(row, links, uf);
            } catch {
              results[index] = 'Resultado indeterminado. Confira o CPF na tela antes de repetir.';
              throw new Error('Lote interrompido após falha de comunicação.');
            }
            if (result.error) {
              results[index] = result.error;
            } else if (!result.code) {
              results[index] = 'Resultado indeterminado. Confira o CPF na tela antes de repetir.';
              throw new Error('A Cloudfy não retornou o código de atendente.');
            } else {
              results[index] = 'Cadastrado · código de atendente ' + result.code;
              logins.add(row.email);
            }
          }
          status.textContent = 'Processamento concluído.';
        } catch (error) {
          status.textContent = error.message;
        } finally {
          reviewed.forEach((_, index) => { results[index] ||= 'Não processado'; });
          showRows();
          busy = false;
          close.disabled = false;
          fieldset.disabled = locked;
          if (main.isConnected && location.hash === route && locked) {
            const scope = page.angular.element(main.querySelector('com-crud')).scope();
            scope?.Components?.CRUD?.Refresh?.();
          }
        }
      };

      current.showModal();
      status.textContent = 'Buscando usuários, filiais e perfis…';
      try {
        const [existing, branches, profiles, config, company] = await Promise.all([
          query('QueryGetUsers'),
          query('H00SF0401B/QueryGetUserBranch'),
          query('QueryGetProfiles'),
          query('QueryGetEmpresaExigeSenhaComplexa'),
          query('Home/QueryGetParamEmp'),
        ]);
        if (!current.open) return;
        assertContext();
        if (!Array.isArray(existing) || !branches?.length || !profiles?.length || !config?.length) {
          throw new Error('A Cloudfy não retornou todos os dados de cadastro.');
        }
        users = existing;
        uf = company?.[0]?.AD001_VC_UF;
        checkPassword = (password) => Number(config[0].AD001_IT_PSWCOMPL) !== 1 || policy.IsComplex(password);
        const container = select('[data-profiles]');
        for (const item of branches) {
          const group = document.createElement('details');
          group.open = String(item.AD002_NR_FILIAL) === String(branch.BranchNumber);
          const legend = document.createElement('summary');
          legend.textContent = item.AD002_VC_FILIAL;
          group.append(legend);
          for (const profile of profiles) {
            const label = document.createElement('label');
            label.className = 'uk-display-block';
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.dataset.branchId = item.AD002_NR_FILIAL;
            checkbox.dataset.profile = profile.AD006_NR_PERFIL;
            label.append(checkbox, ' ' + profile.AD006_VC_PERFIL);
            group.append(label);
          }
          container.append(group);
        }
        fieldset.disabled = false;
        status.textContent = 'Selecione os perfis por filial e adicione os usuários.';
      } catch (error) {
        if (current.open) status.textContent = error.message;
      }
    });
  }

  function findToolbar() {
    if (document.getElementById(instance)) return;
    const crud = document.querySelector('com-crud[skn-query-search="H00SF0401A/QueryGetUsers"]');
    const main = crud?.closest('main');
    const anchor = main && [...main.querySelectorAll('button, a.md-btn, a.uk-button')].find(
      (element) => normalize(element.textContent) === 'colunas');
    const injector = anchor && page.angular?.element(main).injector();
    if (injector) mount(main, anchor, injector);
  }
  new MutationObserver(findToolbar).observe(document.documentElement, { childList: true, subtree: true });
  findToolbar();
})();

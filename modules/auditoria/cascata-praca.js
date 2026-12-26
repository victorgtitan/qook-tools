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

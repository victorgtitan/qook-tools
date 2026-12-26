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

  function cascadeDraft(node) {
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
        CC039_VC_GRUPO: validName(source.name), Produtos: [], Pai: parent, Novo: false
      };
      group.Produtos = source.children.map(child => folder(child, group));
      for (const product of source.products) {
        products++;
        group.Produtos.push({
          CC039_IT_TIPO: 2, CC039_NR_COD: product.id, CC039_NR_CODSUP: 1,
          CC039_VC_GRUPO: validName(product.name), CC045_VC_CODREF: product.ref,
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
    const select = element('select');
    select.setAttribute('aria-label', 'Grupo do cadastro de produtos');
    const selectPlaceholder = () => select.replaceChildren(new Option('Selecione um grupo de produtos', ''));
    const create = action('Criar grupo na praça', true);
    const status = element('span');
    status.setAttribute('role', 'status');
    panel.id = 'qook-praca-cascata';
    panel.hidden = true;
    toggle.setAttribute('aria-controls', panel.id);
    toggle.setAttribute('aria-expanded', 'false');
    selectPlaceholder();
    select.disabled = create.disabled = true;
    panel.append(select, create, status);
    root.append(panel);

    let nodes = [];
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
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
      if (panel.hidden || loading || nodes.length) return;
      loading = true;
      status.textContent = 'Consultando grupos e produtos…';
      try {
        const [{ rows }, products] = await Promise.all([
          query(context, 'QueryApi', { Query: 'site/H02SF0101R/QuerySearchGrupoProd', QueryParameter: {} }),
          loadProducts(message => { if (stillOpen()) status.textContent = message; }, true)
        ]);
        if (!stillOpen()) return;
        nodes = cascadeCatalog(rows, products);
        for (const node of nodes) select.add(new Option(node.path, node.id));
        select.disabled = !nodes.length;
        status.textContent = nodes.length ? '' : 'Nenhum grupo encontrado no cadastro.';
      } catch (error) {
        if (stillOpen()) status.textContent = error.message;
      } finally {
        loading = false;
      }
    });

    select.addEventListener('change', () => {
      draft = null;
      create.disabled = true;
      status.textContent = '';
      const node = nodes.find(entry => entry.id === select.value);
      if (!node) return;
      try {
        draft = cascadeDraft(node);
        status.textContent = (draft.groups - 1) + ' subgrupo(s) · ' + draft.products + ' produto(s) ativos de venda ou uso misto.';
        create.disabled = false;
      } catch (error) {
        status.textContent = error.message;
      }
    });

    create.addEventListener('click', async () => {
      if (!draft || create.disabled) return;
      const pending = draft;
      create.disabled = select.disabled = true;
      try {
        await angularUpdate(scope, () => {
          if (!stillOpen()) throw new Error('A praça mudou. Abra a ferramenta novamente.');
          const name = normalize(pending.root.CC039_VC_GRUPO);
          if (scope.GruposMain.some(item => String(item.CC039_IT_TIPO) === '1' && normalize(item.CC039_VC_GRUPO) === name)) {
            throw new Error('Já existe um grupo com esse nome na praça.');
          }
          scope.GruposMain.push(pending.root);
        });
        draft = null;
        select.value = '';
        status.textContent = 'Grupo criado com ' + (pending.groups - 1) + ' subgrupo(s) e ' +
          pending.products + ' produto(s). Clique em Salvar na Cloudfy.';
        onCreated();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        select.disabled = false;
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
    while (nativeSort && nativeSort.parentElement !== container) nativeSort = nativeSort.parentElement;
    if (nativeSort) nativeSort.after(root);
    else grid.before(root);
    return {
      root,
      remove() {
        toggle.remove();
        root.remove();
      }
    };
  }

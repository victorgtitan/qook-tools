  'use strict';

  const onScreen = () => /^#\/H02SF0102A(?:[/?&]|$)/i.test(location.hash);
  const trees = [
    'ul.fancytree-container', 'ul.dynatree-container', '.jstree',
    '.ztree', '[role="tree"]', 'com-tree', 'com-tree-view'
  ].join(',');
  const expanders = [
    '.fancytree-has-children:not(.fancytree-expanded):not(.fancytree-loading) > .fancytree-expander',
    '.fancytree-lazy:not(.fancytree-expanded):not(.fancytree-loading) > .fancytree-expander',
    '.dynatree-has-children:not(.dynatree-expanded) > .dynatree-expander',
    '.dynatree-lazy:not(.dynatree-expanded) > .dynatree-expander',
    '.jstree-closed > .jstree-ocl', '.jstree-closed > ins.jstree-icon',
    '.switch[class*="_close"]',
    '[role="treeitem"][aria-expanded="false"] > button[aria-expanded="false"]',
    'button[aria-expanded="false"][aria-controls]'
  ].join(',');
  let observer, frame, timeout, current, stopped = false;
  let visited = new WeakSet();

  function finish() {
    observer?.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
    frame = 0;
    document.removeEventListener('pointerdown', manual, true);
    document.removeEventListener('keydown', manual, true);
    document.removeEventListener('click', manual, true);
    stopped = true;
  }
  function manual(event) {
    if (event.isTrusted && event.target.closest?.(trees) && current?.contains(event.target)) finish();
  }
  function expand() {
    frame = 0;
    if (!onScreen() || stopped) return finish();
    const main = document.querySelector('main');
    if (!main) return;
    const tree = [...main.querySelectorAll(trees)].find(t =>
      t.getClientRects().length && !t.closest('[aria-hidden="true"],[role="dialog"]') &&
      t.querySelector(expanders));
    if (!tree) return;
    current = main;
    // Os filhos podem surgir apenas depois que o pai foi expandido.
    const nodes = [...tree.querySelectorAll(expanders)].filter(n =>
      !visited.has(n) && n.getClientRects().length && !n.matches(':disabled,[aria-disabled="true"]'));
    for (const node of nodes.slice(0, 40)) {
      if (!node.isConnected || !onScreen() || stopped) break;
      visited.add(node);
      if (node.matches(expanders)) node.click();
    }
    if (nodes.length) schedule();
  }
  function schedule() {
    if (!frame && !stopped) frame = requestAnimationFrame(expand);
  }
  function enter() {
    finish();
    if (!onScreen()) return;
    stopped = false;
    visited = new WeakSet();
    current = document.querySelector('main');
    document.addEventListener('pointerdown', manual, true);
    document.addEventListener('keydown', manual, true);
    document.addEventListener('click', manual, true);
    observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['class', 'aria-expanded', 'hidden', 'style'] });
    timeout = setTimeout(finish, 30000);
    schedule();
  }
  window.addEventListener('hashchange', enter);
  enter();

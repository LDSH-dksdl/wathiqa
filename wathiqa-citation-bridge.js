/* Connect document citations to source cards using their exact URLs. */
(() => {
  const byId = id => document.getElementById(id);
  let selected = null;
  const results = byId('wq-kb-results');
  function clearSelection() {
    selected = null;
    window.wqCitationTarget = null;
    for (const card of results?.querySelectorAll('[data-wq-bridge-selected]') || []) {
      delete card.dataset.wqBridgeSelected;
      card.removeAttribute('aria-current');
      card.classList.remove('is-cited');
    }
  }
  function updateCards() {
    if (!results) return;
    for (const card of results.querySelectorAll('.wq-kb-card')) {
      const matches = !!selected && card.dataset.section === selected.section && [...card.querySelectorAll('a[href]')]
        .some(a => selected.urls.includes(a.getAttribute('href')));
      if (matches) {
        card.dataset.wqBridgeSelected = 'true';
        card.setAttribute('aria-current', 'true');
        card.classList.add('is-cited');
        card.tabIndex = -1;
      }
      const ids = (card.dataset.locationIds || '').split(',').filter(id => id && byId(id));
      const id = matches && byId(selected.id) ? selected.id : ids[0];
      const existing = card.querySelector('[data-wq-return]');
      if (existing && existing.dataset.wqReturn !== id) existing.remove();
      if (!id || card.querySelector('[data-wq-return]')) continue;
      const link = document.createElement('a');
      link.href = '#' + encodeURIComponent(id);
      link.className = 'wq-kb-link';
      link.dataset.wqReturn = id;
      link.textContent = 'العودة إلى موضع المصدر';
      link.addEventListener('click', event => {
        event.preventDefault();
        const target = byId(id);
        byId('wq-kb-close')?.click();
        target?.scrollIntoView({block:'center'});
        if (target) { target.tabIndex = -1; target.focus({preventScroll:true}); }
        clearSelection();
      });
      card.appendChild(link);
    }
    const active = results.querySelector('[data-wq-bridge-selected]');
    if (active && selected && !selected.focused) {
      selected.focused = true;
      active.scrollIntoView({block:'nearest'});
      active.focus({preventScroll:true});
    }
  }
  if (results) new MutationObserver(updateCards).observe(results, {childList:true});
  document.addEventListener('click', event => {
    const link = event.target.closest('[data-wq-cite-section]');
    if (!link) return;
    const fab = byId('wq-kb-fab'), panel = byId('wq-kb-panel');
    const section = byId('wq-kb-section'), scope = byId('wq-kb-scope-select');
    const search = byId('wq-kb-search');
    if (!fab || !panel || !section || !scope || !search) return;
    event.preventDefault();
    clearSelection();
    if (panel.hidden) fab.click();
    selected = {id: link.closest('sup')?.id, section: link.dataset.wqCiteSection, urls: JSON.parse(link.dataset.wqCiteUrls || '[]')};
    window.wqCitationTarget = {section: Number(selected.section), urls: selected.urls};
    section.value = link.dataset.wqCiteSection;
    section.dispatchEvent(new Event('change', {bubbles:true}));
    byId('wq-kb-tabs')?.querySelector('[data-kind="sources"]')?.click();
    updateCards();
  });
  byId('wq-kb-close')?.addEventListener('click', clearSelection);
  byId('wq-kb-fab')?.addEventListener('click', clearSelection);
})();

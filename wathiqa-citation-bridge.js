/* Connect new citations to the document's existing source panel. */
(() => {
  const byId = id => document.getElementById(id);
  let selected = null;
  const addReturns = () => {
    const results = byId('wq-kb-results');
    if (!results) return;
    for (const card of results.querySelectorAll('.wq-kb-card')) {
      if (card.querySelector('[data-wq-return]')) continue;
      const locations = (card.dataset.locationIds || '').split(',')
        .filter(id => id && byId(id));
      const locationId = selected && locations.includes(selected.id)
        ? selected.id : locations[0];
      if (!locationId) continue;
      const link = document.createElement('a');
      link.href = '#' + encodeURIComponent(locationId);
      link.className = 'wq-kb-link';
      link.dataset.wqReturn = locationId;
      link.textContent = 'العودة إلى موضع المصدر';
      link.addEventListener('click', event => {
        event.preventDefault();
        byId('wq-kb-close')?.click();
        location.hash = locationId;
        selected = null;
      });
      card.appendChild(link);
      if (selected && locations.includes(selected.id)) {
        card.setAttribute('aria-current', 'true');
        card.tabIndex = -1;
      }
    }
  };
  const results = byId('wq-kb-results');
  if (results) new MutationObserver(addReturns).observe(results, {childList:true});
  document.addEventListener('click', event => {
    const link = event.target.closest('[data-wq-cite-section]');
    if (!link) return;
    const fab = byId('wq-kb-fab'), panel = byId('wq-kb-panel');
    const section = byId('wq-kb-section'), scope = byId('wq-kb-scope-select');
    const search = byId('wq-kb-search');
    if (!fab || !panel || !section || !scope || !search) return;
    event.preventDefault();
    if (panel.hidden) fab.click();
    selected = {id: link.closest('sup')?.id, urls: JSON.parse(link.dataset.wqCiteUrls || '[]')};
    scope.value = 'current';
    search.value = '';
    section.value = link.dataset.wqCiteSection;
    section.dispatchEvent(new Event('change', {bubbles:true}));
    byId('wq-kb-tabs')?.querySelector('[data-kind="sources"]')?.click();
    addReturns();
    const cards = [...(results?.querySelectorAll('.wq-kb-card') || [])];
    const match = cards.find(card =>
      (card.dataset.locationIds || '').split(',').includes(selected.id) &&
      [...card.querySelectorAll('a[href]')].some(a => selected.urls.includes(a.getAttribute('href'))));
    if (match) {
      match.scrollIntoView({block:'nearest'});
      match.focus({preventScroll:true});
    }
  });
  byId('wq-kb-close')?.addEventListener('click', () => { selected = null; });
  byId('wq-kb-fab')?.addEventListener('click', () => { selected = null; });
})();

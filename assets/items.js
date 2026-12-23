// Search and filters for the 100 items page. Without this script the full list still shows.

const filters = document.querySelector('.filters');
if (filters) {
  const search = filters.querySelector('input[type="search"]');
  const chips = [...filters.querySelectorAll('button[data-kind]')];
  const count = filters.querySelector('.count');
  const groups = [...document.querySelectorAll('.item-group')];
  const total = document.querySelectorAll('.items > li').length;
  let kind = 'all';

  const apply = () => {
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const group of groups) {
      let inGroup = 0;
      for (const li of group.querySelectorAll('.items > li')) {
        const ok = (kind === 'all' || li.dataset.kind === kind) && words.every((w) => li.dataset.search.includes(w));
        li.hidden = !ok;
        if (ok) inGroup += 1;
      }
      group.hidden = inGroup === 0;
      shown += inGroup;
    }
    count.textContent = shown === total ? `Showing all ${total}.` : shown ? `Showing ${shown} of ${total}.` : 'Nothing matches. Try a shorter word.';
  };

  for (const chip of chips) {
    chip.addEventListener('click', () => {
      kind = chip.dataset.kind;
      for (const c of chips) c.setAttribute('aria-pressed', String(c === chip));
      apply();
    });
  }
  search.addEventListener('input', apply);
  filters.hidden = false;
  apply();
}

/**
 * "換一批" in the right rail (components/rail/RandomPosts.astro). The first pick is made by the
 * component's inline script; swup keeps the section in place between pages that both have it.
 */
function pick(root: HTMLElement): void {
  const items = [...root.querySelectorAll<HTMLElement>('[data-random-item]')];
  const n = Number(root.dataset.count) || 3;
  const current = items.filter((el) => !el.hidden);
  // Prefer posts not on screen now, so "換一批" always changes something.
  const pool = items.length - current.length >= n ? items.filter((el) => el.hidden) : items;
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const keep = new Set(pool.slice(0, n));
  for (const el of items) el.hidden = !keep.has(el);
}

/** One listener for the whole visit, so it also covers sections added by page changes. */
export function initRandomPosts(): void {
  document.addEventListener('click', (e) => {
    const root = (e.target as Element).closest('[data-random-shuffle]')?.closest<HTMLElement>('[data-random-posts]');
    if (root) pick(root);
  });
}

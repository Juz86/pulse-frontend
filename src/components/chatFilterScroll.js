/** Reveal the chosen filter without scrolling the surrounding page. */
export function revealChatFilter(button) {
  const row = button?.parentElement;
  if (!row || typeof row.scrollBy !== 'function') return;
  const rowRect = row.getBoundingClientRect();
  const buttonRect = button.getBoundingClientRect();
  const inset = 8;
  const leftEdge = rowRect.left + row.clientLeft + inset;
  const rightEdge = rowRect.left + row.clientLeft + row.clientWidth - inset;
  const delta = buttonRect.left < leftEdge
    ? buttonRect.left - leftEdge
    : Math.max(0, buttonRect.right - rightEdge);
  if (!delta) return;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  row.scrollBy({ left: delta, behavior: reducedMotion ? 'auto' : 'smooth' });
}

/** Observe only mounted nodes: the shared footer is mounted after the sidebar. */
export function observeAvailableElements(observer, elements) {
  if (!observer) return;
  elements.forEach((element) => {
    if (element) observer.observe(element);
  });
}

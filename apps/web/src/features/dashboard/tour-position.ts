const gap = 16;

export function followTarget(step: string, ring: HTMLElement, panel: HTMLElement) {
  const targets = Array.from(document.querySelectorAll<HTMLElement>(`[data-home-tour="${step}"]`));
  function position() {
    const target = targets.find((element) => element.getClientRects().length);
    if (!target) return;
    const height = document.documentElement.clientHeight;
    const width = document.documentElement.clientWidth;
    const bounds = target.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > height - 72) {
      target.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    const rect = target.getBoundingClientRect();
    Object.assign(ring.style, {
      top: `${rect.top - 4}px`,
      left: `${rect.left - 4}px`,
      width: `${rect.width + 8}px`,
      height: `${rect.height + 8}px`,
    });
    const above = rect.top;
    const below = height - rect.bottom;
    const available = Math.max(above, below) - gap * 2;
    panel.style.maxHeight = `${Math.max(available, 100)}px`;
    const top = below >= above ? rect.bottom + gap : rect.top - gap - panel.offsetHeight;
    const left = rect.left + (rect.width - panel.offsetWidth) / 2;
    panel.style.left = `${Math.max(gap, Math.min(left, width - panel.offsetWidth - gap))}px`;
    panel.style.top = `${Math.max(gap, top)}px`;
  }
  position();
  const observer = new ResizeObserver(position);
  for (const element of [...targets, panel, document.body]) observer.observe(element);
  window.addEventListener('resize', position);
  document.addEventListener('scroll', position, true);
  return () => {
    observer.disconnect();
    window.removeEventListener('resize', position);
    document.removeEventListener('scroll', position, true);
  };
}

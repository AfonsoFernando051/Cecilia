const GAP = 16;
/** A barra fixa do celular cobre o pé da página. */
const BOTTOM_BAR = 72;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/** Sem destaque, o painel fica no centro; o anel, sem tamanho, só escurece a página. */
function center(ring: HTMLElement, panel: HTMLElement, width: number, height: number) {
  Object.assign(ring.style, {
    top: `${height / 2}px`,
    left: `${width / 2}px`,
    width: '0px',
    height: '0px',
    borderWidth: '0px',
  });
  panel.style.maxHeight = `${height - GAP * 2}px`;
  panel.style.left = `${Math.max(GAP, (width - panel.offsetWidth) / 2)}px`;
  panel.style.top = `${Math.max(GAP, (height - panel.offsetHeight) / 2)}px`;
}

/**
 * Mantém o anel sobre o controle do passo e o painel perto dele: ao lado, quando cabe, para não
 * cobrir a barra lateral; senão, abaixo ou acima. `body` é a parte do painel que rola quando ele
 * não cabe inteiro. Devolve como parar de acompanhar.
 */
export function followTarget(
  selector: string | null,
  ring: HTMLElement,
  panel: HTMLElement,
  body: HTMLElement,
) {
  const targets = selector ? Array.from(document.querySelectorAll<HTMLElement>(selector)) : [];
  function position() {
    const height = document.documentElement.clientHeight;
    const width = document.documentElement.clientWidth;
    const target = targets.find((element) => element.getClientRects().length);
    if (!target) {
      center(ring, panel, width, height);
      return;
    }
    const fitsBeside = () =>
      width - target.getBoundingClientRect().right >= panel.offsetWidth + GAP * 2;
    const bounds = target.getBoundingClientRect();
    const room = Math.max(bounds.top, height - bounds.bottom) - GAP * 2;
    const wholePanel = panel.offsetHeight - body.clientHeight + body.scrollHeight;
    const cramped = !fitsBeside() && wholePanel > room;
    if (bounds.top < 0 || bounds.bottom > height - BOTTOM_BAR || cramped) {
      target.scrollIntoView({ block: fitsBeside() ? 'nearest' : 'start', behavior: 'instant' });
    }
    const rect = target.getBoundingClientRect();
    Object.assign(ring.style, {
      top: `${rect.top - 4}px`,
      left: `${rect.left - 4}px`,
      width: `${rect.width + 8}px`,
      height: `${rect.height + 8}px`,
      borderWidth: '',
    });
    if (fitsBeside()) {
      panel.style.maxHeight = `${height - GAP * 2}px`;
      const top = rect.top + (rect.height - panel.offsetHeight) / 2;
      panel.style.left = `${rect.right + GAP}px`;
      panel.style.top = `${clamp(top, GAP, Math.max(GAP, height - panel.offsetHeight - GAP))}px`;
      return;
    }
    const above = rect.top;
    const below = height - rect.bottom;
    panel.style.maxHeight = `${Math.max(Math.max(above, below) - GAP * 2, 100)}px`;
    const top = below >= above ? rect.bottom + GAP : rect.top - GAP - panel.offsetHeight;
    const left = rect.left + (rect.width - panel.offsetWidth) / 2;
    panel.style.left = `${clamp(left, GAP, Math.max(GAP, width - panel.offsetWidth - GAP))}px`;
    panel.style.top = `${Math.max(GAP, top)}px`;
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

import { placeTourPanel, TOUR_PANEL_GAP as GAP } from '@missa/app-core';

/** A partir daqui a barra lateral toma o lugar da barra do pé da tela (`lg`). */
const COMPUTER = 1024;
const BOTTOM_BAR = 72;
/** Celular deitado: sem destaque, o painel precisa também do espaço da barra. */
const LOW = 480;
const RING = 4;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

const textScale = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;

/** Preso ao pé da tela, como a barra de seções: a rolagem da página não o move. */
function isFixed(element: HTMLElement) {
  for (let node: HTMLElement | null = element; node; node = node.parentElement)
    if (getComputedStyle(node).position === 'fixed') return true;
  return false;
}

/**
 * Mantém o anel sobre o controle do passo e põe o painel onde `placeTourPanel` diz, rolando a página
 * até o controle ficar à vista. Devolve como parar de acompanhar.
 */
export function followTarget(selector: string | null, ring: HTMLElement, panel: HTMLElement) {
  const targets = selector ? Array.from(document.querySelectorAll<HTMLElement>(selector)) : [];

  function position() {
    const { clientWidth: width, clientHeight: height } = document.documentElement;
    const target = targets.find((element) => element.getClientRects().length);
    const computer = width >= COMPUTER;
    const fixed = target !== undefined && isFixed(target);
    const bar = computer || (!target && height < LOW) ? 0 : BOTTOM_BAR;
    const rect = target?.getBoundingClientRect() ?? null;
    const place = placeTourPanel({
      screen: { width, height },
      insets: { top: 0, right: 0, bottom: bar, left: 0 },
      target: rect,
      // O que está na página rola até o alto; o que está na barra fica abaixo do painel.
      targetEnd: rect && !fixed ? GAP + rect.height : 0,
      textScale: textScale(),
      preferBeside: computer,
    });

    // Ao lado do destaque, o painel pode cobrir a barra do pé da tela.
    const tallest = place.side === 'beside' ? height - GAP * 2 : place.maxHeight;
    Object.assign(panel.style, {
      left: `${place.left}px`,
      width: `${place.width}px`,
      maxHeight: `${tallest}px`,
    });
    const panelHeight = panel.offsetHeight;
    const footTop = height - bar - GAP - panelHeight;

    if (!target) {
      // O anel, sem tamanho, só escurece a página.
      Object.assign(ring.style, {
        top: `${height / 2}px`,
        left: `${width / 2}px`,
        width: '0px',
        height: '0px',
        borderWidth: '0px',
      });
      panel.style.top = `${computer ? (height - panelHeight) / 2 : footTop}px`;
      return;
    }

    if (computer) target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    else if (!fixed) {
      const end = (place.side === 'foot' ? footTop : height - bar) - GAP;
      // Os últimos controles só chegam acima do painel se a página tiver para onde rolar.
      document.body.style.paddingBottom = `${height - end}px`;
      const { top, bottom } = target.getBoundingClientRect();
      if (top < GAP || bottom > end)
        window.scrollBy({
          top: top - Math.max(GAP, (GAP + end - (bottom - top)) / 2),
          behavior: 'instant',
        });
    }

    const placed = target.getBoundingClientRect();
    Object.assign(ring.style, {
      top: `${placed.top - RING}px`,
      left: `${placed.left - RING}px`,
      width: `${placed.width + RING * 2}px`,
      height: `${placed.height + RING * 2}px`,
      borderWidth: '',
    });
    const beside = placed.top + (placed.height - panelHeight) / 2;
    panel.style.top = `${
      place.side === 'foot'
        ? footTop
        : clamp(beside, GAP, Math.max(GAP, height - panelHeight - GAP))
    }px`;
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
    document.body.style.paddingBottom = '';
  };
}

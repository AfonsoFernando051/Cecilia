export const TOUR_PANEL_GAP = 16;
/** Mais largo que isto, a linha fica longa para ler; mais estreito, o texto vira uma tira. */
const MAX_WIDTH = 400;
const MIN_WIDTH = 260;
/** Abaixo desta altura, com a letra no tamanho padrão, o texto do passo não caberia. */
const MIN_HEIGHT = 240;
/** Quanto de um controle largo precisa continuar à vista ao lado do cartão. */
const MIN_IN_SIGHT = 160;

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface TourPanelSpace {
  readonly screen: { readonly width: number; readonly height: number };
  /** O que cobre as bordas: barras do sistema, câmera e a navegação do pé da tela. */
  readonly insets: Readonly<Record<'top' | 'right' | 'bottom' | 'left', number>>;
  /** O controle em destaque; `null` no passo que não destaca nada. */
  readonly target: Rect | null;
  /** Até onde o destaque desce na tela depois da rolagem; 0 se ele não disputa espaço. */
  readonly targetEnd: number;
  /** Tamanho da letra em relação ao padrão. */
  readonly textScale?: number;
  /** No computador, o cartão acompanha a barra lateral. */
  readonly preferBeside?: boolean;
}

export type TourPanelPlace =
  | {
      readonly side: 'foot';
      readonly left: number;
      readonly width: number;
      readonly bottom: number;
      readonly maxHeight: number;
    }
  | {
      readonly side: 'beside';
      readonly left: number;
      readonly width: number;
      readonly maxHeight: number;
    };

/**
 * Onde fica o cartão do tour. No pé da tela, sempre igual, para os botões não mudarem de lugar a
 * cada passo. Ao lado do destaque quando falta altura, como no celular deitado.
 */
export function placeTourPanel(space: TourPanelSpace): TourPanelPlace {
  const { screen, insets, target, targetEnd, textScale = 1, preferBeside = false } = space;
  const start = insets.left + TOUR_PANEL_GAP;
  const end = screen.width - insets.right - TOUR_PANEL_GAP;
  const tallest = screen.height - insets.top - insets.bottom - TOUR_PANEL_GAP * 2;
  const foot = screen.height - insets.bottom - Math.max(targetEnd, insets.top) - TOUR_PANEL_GAP * 2;

  if (target && (preferBeside || foot < MIN_HEIGHT * textScale)) {
    const before = target.x - TOUR_PANEL_GAP - start;
    const after = end - (target.x + target.width + TOUR_PANEL_GAP);
    const room = Math.max(before, after);
    if (room >= MIN_WIDTH) {
      const width = Math.min(MAX_WIDTH, room);
      const left =
        after >= before
          ? target.x + target.width + TOUR_PANEL_GAP
          : target.x - TOUR_PANEL_GAP - width;
      return { side: 'beside', left, width, maxHeight: tallest };
    }
    // Controle da largura da tela: melhor cobrir o fim dele do que esconder o texto do passo.
    const left = end - MAX_WIDTH;
    if (left - TOUR_PANEL_GAP - target.x >= MIN_IN_SIGHT)
      return { side: 'beside', left, width: MAX_WIDTH, maxHeight: tallest };
  }

  const width = Math.min(MAX_WIDTH, end - start);
  return {
    side: 'foot',
    left: start + (end - start - width) / 2,
    width,
    bottom: insets.bottom + TOUR_PANEL_GAP,
    maxHeight: Math.max(foot, 0),
  };
}

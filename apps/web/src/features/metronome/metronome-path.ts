/** O metrônomo aberto de um lugar do app, para onde o "Voltar" dele leva. */
export function metronomePath(back: string): string {
  return `/metronome?back=${encodeURIComponent(back)}`;
}

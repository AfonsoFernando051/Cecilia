import type { SheetView } from '@missa/app-core';

/** O caminho leva a cifra escolhida no parâmetro `version` (BR58); sem ele, vale a completa. */
export const withSheet = (path: string, view: SheetView): string =>
  view === 'complete' ? path : `${path}?version=${view}`;

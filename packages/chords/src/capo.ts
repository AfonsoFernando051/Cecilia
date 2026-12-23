import { parseKey, shapeKey } from './key';

/** Formas de acorde abertas, sem pestana, que o violão toca com mais facilidade. */
const OPEN_SHAPES: ReadonlySet<string> = new Set(['C', 'D', 'E', 'G', 'A', 'Am', 'Dm', 'Em']);

/**
 * Casas do capotraste, de 0 a `maxCapo`, em que a música soa no tom pedido tocando formas
 * abertas. Ajuda quem toca a escolher o capotraste sem fazer a conta de cabeça.
 */
export function openShapeCapos(soundKey: string, maxCapo: number): number[] {
  if (!parseKey(soundKey)) return [];
  return Array.from({ length: maxCapo + 1 }, (_, capo) => capo).filter((capo) =>
    OPEN_SHAPES.has(shapeKey(soundKey, capo)),
  );
}

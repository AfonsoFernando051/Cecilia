/** A extensão confortável da pessoa, medida ou informada: as notas extremas, em MIDI. */
export interface VocalSpan {
  readonly lowest: number;
  readonly highest: number;
}

export type SpanCheck = 'ok' | 'inverted' | 'narrow';

/** Os exercícios têm saltos de oitava: com menos que isso, não caberiam na voz. */
const NARROWEST = 12;
/** De Dó 2 a Mi 6, mais do que as vozes comuns alcançam. */
const FIRST_NOTE = 36;
const LAST_NOTE = 88;

/** As notas que a pessoa pode informar. */
export const SPAN_NOTES: readonly number[] = Array.from(
  { length: LAST_NOTE - FIRST_NOTE + 1 },
  (_, index) => FIRST_NOTE + index,
);

export function checkSpan({ lowest, highest }: VocalSpan): SpanCheck {
  if (highest <= lowest) return 'inverted';
  return highest - lowest < NARROWEST ? 'narrow' : 'ok';
}

/** Lê o que o aparelho guardou; uma extensão que não serve volta a ser nenhuma. */
export function readSpan(stored: unknown): VocalSpan | null {
  if (typeof stored !== 'object' || stored === null) return null;
  const { lowest, highest } = stored as Record<string, unknown>;
  if (!SPAN_NOTES.includes(lowest as number) || !SPAN_NOTES.includes(highest as number))
    return null;
  const span = { lowest: lowest as number, highest: highest as number };
  return checkSpan(span) === 'ok' ? span : null;
}

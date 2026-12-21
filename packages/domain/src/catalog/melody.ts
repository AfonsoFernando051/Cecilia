import type { Result } from '../shared/result';

/**
 * A nota mais grave e a mais aguda da melodia, em MIDI, no tom original da versão. São só dois
 * números: a melodia em si não é guardada (Lei 9.610).
 */
export interface MelodyRange {
  readonly lowest: number;
  readonly highest: number;
}

export type MelodyError = 'incomplete' | 'inverted' | 'too-wide' | 'out-of-range';

/** De Dó 2 a Mi 6, as mesmas notas em que a pessoa informa a extensão. */
const FIRST_NOTE = 36;
const LAST_NOTE = 88;
/** Três oitavas: mais que isso é engano ao informar. */
const WIDEST = 36;

const isNote = (midi: number) => Number.isInteger(midi) && midi >= FIRST_NOTE && midi <= LAST_NOTE;

/** As duas notas são opcionais, mas vêm juntas. */
export function checkMelody(
  lowest: number | null | undefined,
  highest: number | null | undefined,
): Result<MelodyRange | null, MelodyError> {
  const first = lowest ?? null;
  const last = highest ?? null;
  if (first === null && last === null) return { ok: true, value: null };
  if (first === null || last === null) return { ok: false, error: 'incomplete' };
  if (!isNote(first) || !isNote(last)) return { ok: false, error: 'out-of-range' };
  if (last < first) return { ok: false, error: 'inverted' };
  if (last - first > WIDEST) return { ok: false, error: 'too-wide' };
  return { ok: true, value: { lowest: first, highest: last } };
}

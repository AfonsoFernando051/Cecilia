import { parseKey } from './key';

/** Dó 3: a tônica fica de Dó 3 a Si 3, onde quase toda voz a encontra. */
const LOWEST_TONIC = 48;
const TRIADS = { major: [0, 4, 7], minor: [0, 3, 7] } as const;

/** Notas MIDI do acorde do tom, para dar o tom a quem vai cantar; vazio se não reconhece o tom. */
export function keyChord(soundKey: string): number[] {
  const key = parseKey(soundKey);
  if (!key) return [];
  return TRIADS[key.mode].map((interval) => LOWEST_TONIC + key.tonic + interval);
}

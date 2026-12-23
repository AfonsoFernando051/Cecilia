import type { VocalSpan } from './span';

/** Os tipos de voz, do mais grave ao mais agudo. */
export type VoiceType = 'bass' | 'baritone' | 'tenor' | 'contralto' | 'mezzo-soprano' | 'soprano';

/** A extensão típica de cada tipo, em MIDI, como se usa em coro: duas oitavas cada. */
const TYPICAL_SPANS: readonly (VocalSpan & { readonly type: VoiceType })[] = [
  { type: 'bass', lowest: 40, highest: 64 },
  { type: 'baritone', lowest: 45, highest: 69 },
  { type: 'tenor', lowest: 48, highest: 72 },
  { type: 'contralto', lowest: 53, highest: 77 },
  { type: 'mezzo-soprano', lowest: 57, highest: 81 },
  { type: 'soprano', lowest: 60, highest: 84 },
];

/** Com os dois tipos quase à mesma distância, em semitons, a voz está entre eles. */
const HALFWAY = 1;

const middleOf = ({ lowest, highest }: VocalSpan) => (lowest + highest) / 2;

/**
 * O tipo de voz que a extensão lembra, ou os dois de que ela fica no meio, o mais grave primeiro.
 * Compara o meio das extensões, porque a confortável é mais estreita que a típica. É só uma dica:
 * timbre, tessitura e passagem também definem a voz, e o app não os mede.
 */
export function voiceTypesOf(span: VocalSpan): readonly VoiceType[] {
  const distances = TYPICAL_SPANS.map((typical) => ({
    type: typical.type,
    distance: Math.abs(middleOf(typical) - middleOf(span)),
  }));
  const closest = Math.min(...distances.map(({ distance }) => distance));
  return distances.filter(({ distance }) => distance - closest <= HALFWAY).map(({ type }) => type);
}

import type { Chord } from '../types';
import { chordShapes, shapeId, type ChordDiagram } from './chord-shapes';
import { chordTones, tonesSignature } from './chord-tones';

/**
 * A forma que a pessoa escolheu para cada acorde (BR86): da chave do acorde à identidade da
 * forma. O acorde fora daqui usa a primeira forma.
 */
export type ChosenShapes = Readonly<Record<string, string>>;

/** O mesmo acorde escrito de outro jeito (C7M, Cmaj7) tem a mesma chave. */
function chordKey({ root, suffix, bass }: Chord): string {
  const tones = chordTones(suffix);
  return [root, tones ? tonesSignature(tones) : suffix, bass ?? root].join(':');
}

/** Posição da forma escolhida entre as do acorde; a primeira sem escolha ou se ela não existe mais. */
export function chosenShapeIndex(
  chord: Chord,
  shapes: readonly ChordDiagram[],
  chosen: ChosenShapes,
): number {
  const id = chosen[chordKey(chord)];
  return Math.max(
    0,
    shapes.findIndex((shape) => shapeId(shape) === id),
  );
}

/** As escolhas com a forma seguinte deste acorde; depois da última, ele volta à primeira. */
export function withNextShape(chord: Chord, chosen: ChosenShapes): ChosenShapes {
  const shapes = chordShapes(chord);
  const key = chordKey(chord);
  const next = shapes[chosenShapeIndex(chord, shapes, chosen) + 1];
  if (next) return { ...chosen, [key]: shapeId(next) };
  return Object.fromEntries(Object.entries(chosen).filter(([other]) => other !== key));
}

import type { Chord } from '../types';
import { chordShapes, type ChordDiagram } from './chord-shapes';
import { chosenShapeIndex, type ChosenShapes } from './chosen-shapes';

export {
  DIAGRAM_FRETS,
  type Barre,
  type ChordDiagram,
  type DiagramString,
  type Finger,
} from './chord-shapes';

/**
 * Desenho do acorde no violão: a forma escolhida pela pessoa (BR86) ou, sem escolha, a de
 * referência. `null` quando o acorde não tem desenho.
 */
export function chordDiagram(chord: Chord, chosen: ChosenShapes = {}): ChordDiagram | null {
  const shapes = chordShapes(chord);
  return shapes[chosenShapeIndex(chord, shapes, chosen)] ?? null;
}

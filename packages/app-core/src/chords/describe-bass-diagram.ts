import { TUNINGS, type BassNote, type SongBassDiagram } from '@missa/chords';
import type { Messages } from '@missa/i18n';

/** Texto do desenho para leitor de tela: a nota que o baixo toca e as outras do acorde. */
export function describeBassDiagram({ name, diagram }: SongBassDiagram, t: Messages): string {
  const { length } = TUNINGS[diagram.instrument].strings;
  const describe = (note: BassNote) => {
    // A corda 1 é a mais aguda; o desenho guarda as cordas da mais grave à mais aguda.
    const string = length - note.string;
    const place =
      note.fret === 0 ? t.bassDiagrams.open(string) : t.bassDiagrams.fretted(string, note.fret);
    return t.bassDiagrams.note(note.degree, place);
  };
  const played = diagram.notes.filter((note) => note.played).map(describe);
  const others = diagram.notes.filter((note) => !note.played).map(describe);
  return t.bassDiagrams.diagram(name, played.join('; '), others);
}

import type { DiagramString, SongChordDiagram } from '@missa/chords';
import type { Messages } from '@missa/i18n';

/** No violão a corda 1 é a mais aguda; o desenho guarda as cordas da mais grave à mais aguda. */
function stringNumber(index: number, stringCount: number): number {
  return stringCount - index;
}

function describeString(string: DiagramString, number: number, t: Messages): string {
  if (string.kind === 'muted') return t.chordDiagrams.muted(number);
  if (string.kind === 'open') return t.chordDiagrams.open(number);
  return t.chordDiagrams.fretted(number, string.fret, string.finger);
}

/** Texto do desenho para leitor de tela: casa inicial, pestana e cada corda. */
export function describeChordDiagram(
  { name, diagram }: Pick<SongChordDiagram, 'name' | 'diagram'>,
  t: Messages,
): string {
  const count = diagram.strings.length;
  const { barre } = diagram;
  const parts = [
    ...(diagram.baseFret > 1 ? [t.chordDiagrams.fromFret(diagram.baseFret)] : []),
    ...(barre
      ? [
          t.chordDiagrams.barre(
            barre.fret,
            stringNumber(barre.fromString, count),
            stringNumber(barre.toString, count),
          ),
        ]
      : []),
    ...diagram.strings.map((string, index) =>
      describeString(string, stringNumber(index, count), t),
    ),
  ];
  return t.chordDiagrams.diagram(name, parts);
}

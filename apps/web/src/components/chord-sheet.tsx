import {
  describeChordDiagram,
  isBass,
  useChordShapes,
  useMessages,
  type ReadingInstrument,
} from '@missa/app-core';
import {
  bassDiagram,
  bassNoteParts,
  chordDiagram,
  parseChordPro,
  parseKey,
  toWords,
  transposeSong,
  withoutRiffs,
  type ChordSymbol,
  type Line,
  type Segment,
  type Song,
} from '@missa/chords';
import { useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import { BassDiagramFigure, BassDiagrams } from './bass-diagrams';
import { ChordDiagrams, DiagramFigure } from './chord-diagrams';

interface ChordSheetProps {
  readonly song: Song;
  readonly showChords?: boolean;
  /** Tamanho da fonte em px (modo músico). */
  readonly fontSize?: number;
  /** Modo músico: o desenho do acorde aparece com o mouse sobre ele. */
  readonly chordPreview?: boolean;
  /** Para quem a cifra é lida: no baixo, a nota dele fica em destaque em cada acorde (BR68). */
  readonly instrument?: ReadingInstrument;
  /** Onde a cifra começa, para a rolagem automática do modo músico. */
  readonly sheetRef?: Ref<HTMLDivElement>;
}

type LyricsLine = Extract<Line, { kind: 'lyrics' }>;

/** Texto lido pelo leitor de tela: acordes e trechos na ordem, ou só a letra. */
function lineLabel(line: LyricsLine, showChords: boolean): string {
  if (!showChords)
    return line.segments
      .map((s) => s.lyric)
      .join('')
      .trim();
  return line.segments
    .flatMap(({ chord, lyric }) => [chord?.text, lyric.trim()])
    .filter((part): part is string => Boolean(part))
    .join(', ');
}

/**
 * Um acorde só reserva largura quando o próximo trecho também tem acorde (para não
 * colidirem) ou quando fecha a linha sem letra; senão avança sobre a letra (design).
 */
function reservesWidth(segment: Segment, next: Segment | undefined): boolean {
  if (segment.chord === null) return false;
  return next === undefined ? segment.lyric.trim() === '' : next.chord !== null;
}

/** O nome do acorde; no Modo Baixo, com a nota que o baixo toca em destaque. */
function ChordName({ symbol, instrument }: { symbol: ChordSymbol; instrument: ReadingInstrument }) {
  const parts = isBass(instrument) ? bassNoteParts(symbol) : null;
  if (!parts) return symbol.text;
  return (
    <span className="bass-chord">
      {parts.before}
      <b className="bass-note">{parts.note}</b>
      {parts.after}
    </span>
  );
}

/** O desenho do acorde no instrumento de quem lê; `null` quando não há desenho conhecido. */
function useChordFigure(symbol: ChordSymbol, instrument: ReadingInstrument): ReactNode {
  const t = useMessages();
  const { chosen } = useChordShapes();
  if (symbol.kind !== 'chord') return null;
  const { text: name, chord } = symbol;
  if (isBass(instrument)) {
    return <BassDiagramFigure entry={{ name, diagram: bassDiagram(chord, instrument) }} />;
  }
  const diagram = chordDiagram(chord, chosen);
  return (
    diagram && (
      <DiagramFigure diagram={diagram} label={describeChordDiagram({ name, diagram }, t)} />
    )
  );
}

/**
 * O acorde com o desenho dele ao passar o mouse, no modo músico. É ajuda visual: o leitor de tela
 * já ouve a linha inteira, e a faixa de desenhos acima da cifra descreve cada acorde.
 */
function ChordWithPreview({
  symbol,
  instrument,
}: {
  symbol: ChordSymbol;
  instrument: ReadingInstrument;
}) {
  const [open, setOpen] = useState(false);
  const figure = useChordFigure(symbol, instrument);
  const name = <ChordName symbol={symbol} instrument={instrument} />;
  if (!figure) return <span>{name}</span>;
  return (
    <span
      className="chord-preview-anchor"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      {name}
      {open && (
        <span role="tooltip" className="chord-preview">
          <span className="chord-diagram-name font-mono font-bold text-chord">{symbol.text}</span>
          {figure}
        </span>
      )}
    </span>
  );
}

/** Cada palavra é indivisível; a linha quebra só entre palavras, sem separar acorde e sílaba. */
function LyricsRow({
  line,
  showChords,
  chordPreview,
  instrument,
}: {
  line: LyricsLine;
  showChords: boolean;
  chordPreview: boolean;
  instrument: ReadingInstrument;
}) {
  const words = toWords(line.segments);
  const segments = words.flat();
  const hasChords = segments.some((segment) => segment.chord !== null);
  let position = 0;

  return (
    <div className="chord-line" role="group" aria-label={lineLabel(line, showChords)}>
      {words.map((word, wordIndex) => (
        <span className="chord-word" key={wordIndex} aria-hidden>
          {word.map((segment, segmentIndex) => {
            const next = segments[++position];
            return (
              <span className="chord-segment" key={segmentIndex}>
                {hasChords && (
                  <span
                    className={
                      reservesWidth(segment, next)
                        ? 'chord-symbol chord-symbol-reserved'
                        : 'chord-symbol'
                    }
                  >
                    {segment.chord &&
                      (chordPreview ? (
                        <ChordWithPreview symbol={segment.chord} instrument={instrument} />
                      ) : (
                        <span>
                          <ChordName symbol={segment.chord} instrument={instrument} />
                        </span>
                      ))}
                  </span>
                )}
                <span className="chord-lyric">{segment.lyric}</span>
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}

/** Renderiza a AST como no design: acorde sobre a sílaba, sem depender de espaços da fonte. */
export function ChordSheet({
  song,
  showChords = true,
  fontSize,
  chordPreview = false,
  instrument = 'guitar',
  sheetRef,
}: ChordSheetProps) {
  const style = fontSize ? ({ '--sheet-font-size': `${fontSize}px` } as CSSProperties) : undefined;
  return (
    <div
      ref={sheetRef}
      className={showChords ? 'chord-sheet' : 'chord-sheet chords-hidden'}
      style={style}
    >
      {song.sections.map((section, sectionIndex) => (
        <div
          key={sectionIndex}
          className={`mb-4 ${section.type === 'chorus' ? 'chord-chorus' : ''}`}
        >
          {section.label && <p className="rubric mb-2">{section.label}</p>}
          {section.lines.map((line, lineIndex) => {
            if (line.kind === 'empty') return <div key={lineIndex} className="h-3" />;
            if (line.kind === 'comment') {
              return (
                <p key={lineIndex} className="sheet-comment">
                  {line.text}
                </p>
              );
            }
            return (
              <LyricsRow
                key={lineIndex}
                line={line}
                showChords={showChords}
                chordPreview={chordPreview && showChords}
                instrument={instrument}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

interface TransposedChordSheetProps extends Omit<ChordSheetProps, 'song'> {
  readonly source: string;
  readonly originalKey: string;
  readonly displayKey: string;
  /** Desenhos dos acordes acima da cifra, no instrumento de quem lê. */
  readonly showDiagrams?: boolean;
  /** Riffs, dedilhados e tablaturas; escondidos, saem também dos desenhos (BR37). */
  readonly showRiffs?: boolean;
}

/** Faz parse e transposição da fonte ChordPro para o tom de exibição. */
export function TransposedChordSheet({
  source,
  originalKey,
  displayKey,
  showDiagrams = false,
  showRiffs = true,
  ...props
}: TransposedChordSheetProps) {
  const parsed = parseChordPro(source);
  const song = showRiffs ? parsed : withoutRiffs(parsed);
  const from = parseKey(originalKey);
  const to = parseKey(displayKey);
  const shown = from && to ? transposeSong(song, { from, to }) : song;
  const { instrument = 'guitar' } = props;
  if (!showDiagrams) return <ChordSheet song={shown} {...props} />;
  return (
    <div className="grid gap-4">
      {isBass(instrument) ? (
        <BassDiagrams song={shown} instrument={instrument} />
      ) : (
        <ChordDiagrams song={shown} />
      )}
      <ChordSheet song={shown} {...props} />
    </div>
  );
}

import {
  parseChordPro,
  parseKey,
  toWords,
  transposeSong,
  withoutRiffs,
  type Line,
  type Segment,
  type Song,
} from '@missa/chords';
import type { CSSProperties } from 'react';
import { ChordDiagrams } from './chord-diagrams';

interface ChordSheetProps {
  readonly song: Song;
  readonly showChords?: boolean;
  /** Tamanho da fonte em px (modo músico). */
  readonly fontSize?: number;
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

/** Cada palavra é indivisível; a linha quebra só entre palavras, sem separar acorde e sílaba. */
function LyricsRow({ line, showChords }: { line: LyricsLine; showChords: boolean }) {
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
                    {segment.chord && <span>{segment.chord.text}</span>}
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
export function ChordSheet({ song, showChords = true, fontSize }: ChordSheetProps) {
  const style = fontSize ? ({ '--sheet-font-size': `${fontSize}px` } as CSSProperties) : undefined;
  return (
    <div className={showChords ? 'chord-sheet' : 'chord-sheet chords-hidden'} style={style}>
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
            return <LyricsRow key={lineIndex} line={line} showChords={showChords} />;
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
  /** Desenhos dos acordes no violão acima da cifra. */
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
  if (!showDiagrams) return <ChordSheet song={shown} {...props} />;
  return (
    <div className="grid gap-4">
      <ChordDiagrams song={shown} />
      <ChordSheet song={shown} {...props} />
    </div>
  );
}

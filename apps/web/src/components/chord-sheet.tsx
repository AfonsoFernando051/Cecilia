import { parseChordPro, parseKey, transposeSong, type Line, type Song } from '@missa/chords';
import type { CSSProperties } from 'react';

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

/** Renderiza a AST: cada segmento é uma coluna (acorde acima do trecho), sem depender de espaços. */
export function ChordSheet({ song, showChords = true, fontSize }: ChordSheetProps) {
  const style = fontSize ? ({ '--sheet-font-size': `${fontSize}px` } as CSSProperties) : undefined;
  return (
    <div className={showChords ? 'chord-sheet' : 'chord-sheet chords-hidden'} style={style}>
      {song.sections.map((section, sectionIndex) => (
        <div key={sectionIndex} className="mb-4">
          {section.label && <p className="section-label">{section.label}</p>}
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
              <div
                className="chord-line"
                key={lineIndex}
                role="group"
                aria-label={lineLabel(line, showChords)}
              >
                {line.segments.map((segment, segmentIndex) => (
                  <span className="chord-segment" key={segmentIndex} aria-hidden>
                    <span className="chord-symbol">{segment.chord?.text}</span>
                    <span>{segment.lyric}</span>
                  </span>
                ))}
              </div>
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
}

/** Faz parse e transposição da fonte ChordPro para o tom de exibição. */
export function TransposedChordSheet({
  source,
  originalKey,
  displayKey,
  ...props
}: TransposedChordSheetProps) {
  const song = parseChordPro(source);
  const from = parseKey(originalKey);
  const to = parseKey(displayKey);
  const shown = from && to ? transposeSong(song, { from, to }) : song;
  return <ChordSheet song={shown} {...props} />;
}

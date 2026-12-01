import { prefersFlats, transposeChord, transposeKey } from "@/domain/chordpro";
import type { LyricLine, ParsedSong } from "@/domain/chordpro";
import { cn } from "@/lib/utils";

export interface ChordSheetProps {
  song: ParsedSong;
  /**
   * Semitons a partir do tom da cifra. No repertório use
   * `semitonesBetween(song.key, tomDoEvento)`; a cifra salva não muda.
   */
  semitones?: number;
  showChords?: boolean;
  /** O tamanho vem do container (ex.: `style={{ fontSize: 18 }}`): acorde e letra usam em. */
  className?: string;
}

/**
 * Cifra renderizada a partir do ChordPro.
 * Cada acorde forma um bloco com a sílaba onde cai e cada palavra é indivisível,
 * então a linha quebra entre palavras em qualquer largura sem separar acorde e letra.
 */
export function ChordSheet({ song, semitones = 0, showChords = true, className }: ChordSheetProps) {
  const targetKey = song.key === null ? null : transposeKey(song.key, semitones);
  const useFlats = targetKey !== null && prefersFlats(targetKey);

  return (
    <div className={cn("font-mono text-foreground", className)}>
      {song.sections.map((section, sectionIndex) => (
        <div key={sectionIndex} className="mt-[1em] first:mt-0">
          {section.label === null ? null : <p className="rubric mb-[0.35em] font-sans">{section.label}</p>}
          <div className={cn(section.kind === "chorus" && "pl-[1.5ch]")}>
            {section.lines.map((line) => (
              <ChordLine
                key={line.sourceLine}
                line={line}
                semitones={semitones}
                useFlats={useFlats}
                showChords={showChords}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

interface ChordLineProps {
  line: LyricLine;
  semitones: number;
  useFlats: boolean;
  showChords: boolean;
}

function ChordLine({ line, semitones, useFlats, showChords }: ChordLineProps) {
  const withChords = showChords && line.hasChords;
  const segments = line.words.flatMap((word) => word.segments);
  let position = 0;

  return (
    <p className="m-0">
      {/* Leitores de tela recebem a letra corrida; a grade visual fica oculta para eles. */}
      <span className="sr-only">{line.lyrics}</span>
      <span aria-hidden="true" className="flex flex-wrap items-start">
        {line.words.map((word, wordIndex) => (
          <span key={wordIndex} className="inline-flex items-start">
            {word.segments.map((segment, segmentIndex) => {
              const next = segments[position + 1];
              position += 1;
              // O acorde só ocupa largura quando o próximo segmento também tem acorde
              // (para não colidirem) ou quando fecha a linha sem letra. Nos outros casos
              // ele avança sobre a letra seguinte, sem abrir espaço entre as palavras.
              const reserve =
                segment.chord !== null && (next === undefined ? segment.text.trim() === "" : next.chord !== null);
              return (
                <span key={segmentIndex} className="inline-flex flex-col">
                  {withChords ? (
                    <span
                      className={cn(
                        "block h-[1.3em] leading-[1.3em] font-bold whitespace-nowrap text-chord",
                        reserve ? "pr-[0.5ch]" : "w-0 overflow-visible",
                      )}
                    >
                      {segment.chord === null ? "" : transposeChord(segment.chord, semitones, useFlats)}
                    </span>
                  ) : null}
                  <span className="block min-h-[1.5em] leading-[1.5em] whitespace-pre">{segment.text}</span>
                </span>
              );
            })}
          </span>
        ))}
      </span>
    </p>
  );
}

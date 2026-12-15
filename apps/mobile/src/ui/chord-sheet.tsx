import {
  parseChordPro,
  parseKey,
  toWords,
  transposeSong,
  withoutRiffs,
  type Line,
} from '@missa/chords';
import { View, Text } from 'react-native';
import { fonts, useTheme } from '../theme/theme';
import { ChordDiagrams } from './chord-diagrams';
import { Muted, Rubric } from './text';

interface ChordSheetProps {
  readonly source: string;
  readonly originalKey: string;
  readonly displayKey: string;
  readonly showChords?: boolean;
  /** Desenhos dos acordes no violão acima da cifra. */
  readonly showDiagrams?: boolean;
  /** Riffs, dedilhados e tablaturas; escondidos, saem também dos desenhos (BR37). */
  readonly showRiffs?: boolean;
  readonly fontSize?: number;
}

type LyricsLine = Extract<Line, { kind: 'lyrics' }>;

function transposed(source: string, originalKey: string, displayKey: string, showRiffs: boolean) {
  const parsed = parseChordPro(source);
  const song = showRiffs ? parsed : withoutRiffs(parsed);
  const from = parseKey(originalKey);
  const to = parseKey(displayKey);
  return from && to ? transposeSong(song, { from, to }) : song;
}

/** Texto lido pelo leitor de tela: acordes e trechos na ordem, ou só a letra. */
function lineLabel(line: LyricsLine, showChords: boolean): string {
  if (!showChords) {
    return line.segments
      .map((segment) => segment.lyric)
      .join('')
      .trim();
  }
  return line.segments
    .flatMap(({ chord, lyric }) => [chord?.text, lyric.trim()])
    .filter(Boolean)
    .join(', ');
}

function LyricsRow({
  line,
  showChords,
  size,
}: {
  line: LyricsLine;
  showChords: boolean;
  size: number;
}) {
  const { colors } = useTheme();
  const hasChords = showChords && line.segments.some((segment) => segment.chord !== null);
  return (
    <View
      accessible
      accessibilityLabel={lineLabel(line, showChords)}
      style={{ flexDirection: 'row', flexWrap: 'wrap' }}
    >
      {toWords(line.segments).map((word, wordIndex) => (
        // Cada palavra é indivisível: a linha quebra só entre palavras (design).
        <View key={wordIndex} style={{ flexDirection: 'row', maxWidth: '100%' }}>
          {word.map((segment, segmentIndex) => (
            <View key={segmentIndex} style={{ flexShrink: 1 }}>
              {hasChords && (
                <Text style={{ color: colors.chord, fontFamily: fonts.monoBold, fontSize: size }}>
                  {segment.chord ? segment.chord.text : ' '}
                </Text>
              )}
              <Text style={{ color: colors.foreground, fontFamily: fonts.mono, fontSize: size }}>
                {segment.lyric}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Cifra em JetBrains Mono, transposta para o tom de exibição. */
export function ChordSheet(props: ChordSheetProps) {
  const { spacing, fontSize } = useTheme();
  const { source, originalKey, displayKey, showChords = true, showDiagrams = false } = props;
  const size = props.fontSize ?? fontSize.md;
  const song = transposed(source, originalKey, displayKey, props.showRiffs ?? true);

  return (
    <View testID="chord-sheet" style={{ gap: spacing[4] }}>
      {showDiagrams && <ChordDiagrams song={song} />}
      {song.sections.map((section, sectionIndex) => (
        <View
          key={sectionIndex}
          style={{ gap: spacing[1], paddingLeft: section.type === 'chorus' ? spacing[3] : 0 }}
        >
          {section.label && <Rubric>{section.label}</Rubric>}
          {section.lines.map((line, lineIndex) => {
            if (line.kind === 'empty') {
              return <View key={lineIndex} style={{ height: spacing[3] }} />;
            }
            if (line.kind === 'comment') return <Muted key={lineIndex}>{line.text}</Muted>;
            return <LyricsRow key={lineIndex} line={line} showChords={showChords} size={size} />;
          })}
        </View>
      ))}
    </View>
  );
}

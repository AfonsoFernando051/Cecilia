import { describeChordDiagram, useMessages } from '@missa/app-core';
import {
  chordDiagram,
  parseChordPro,
  parseKey,
  toWords,
  transposeSong,
  withoutRiffs,
  type ChordDiagram,
  type Line,
} from '@missa/chords';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { fonts, useTheme } from '../theme/theme';
import { BottomSheet } from './bottom-sheet';
import { ChordDiagrams, DiagramFigure } from './chord-diagrams';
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
  /** Modo músico: tocar no acorde abre o desenho dele. */
  readonly chordPreview?: boolean;
}

interface Preview {
  readonly name: string;
  readonly diagram: ChordDiagram;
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

/** Os acordes da linha que têm desenho, cada um uma vez, na ordem em que aparecem. */
function previewsOf(line: LyricsLine): Preview[] {
  const previews = new Map<string, Preview>();
  for (const { chord } of line.segments) {
    if (chord?.kind !== 'chord' || previews.has(chord.text)) continue;
    const diagram = chordDiagram(chord.chord);
    if (diagram) previews.set(chord.text, { name: chord.text, diagram });
  }
  return [...previews.values()];
}

function LyricsRow({
  line,
  showChords,
  size,
  onPreview,
}: {
  line: LyricsLine;
  showChords: boolean;
  size: number;
  /** Sem ela, os acordes são só texto. */
  onPreview?: ((preview: Preview) => void) | undefined;
}) {
  const t = useMessages();
  const { colors } = useTheme();
  const hasChords = showChords && line.segments.some((segment) => segment.chord !== null);
  const previews = onPreview && hasChords ? previewsOf(line) : [];
  const chordStyle = { color: colors.chord, fontFamily: fonts.monoBold, fontSize: size };
  return (
    <View
      accessible
      accessibilityLabel={lineLabel(line, showChords)}
      // O leitor de tela ouve a linha inteira; o desenho de cada acorde vem pelas ações dela.
      accessibilityActions={previews.map((preview, index) => ({
        name: `chord-${index}`,
        label: t.chordDiagrams.show(preview.name),
      }))}
      onAccessibilityAction={(event) => {
        const index = Number(event.nativeEvent.actionName.replace('chord-', ''));
        const preview = previews[index];
        if (preview) onPreview?.(preview);
      }}
      style={{ flexDirection: 'row', flexWrap: 'wrap' }}
    >
      {toWords(line.segments).map((word, wordIndex) => (
        // Cada palavra é indivisível: a linha quebra só entre palavras (design).
        <View key={wordIndex} style={{ flexDirection: 'row', maxWidth: '100%' }}>
          {word.map((segment, segmentIndex) => (
            <View key={segmentIndex} style={{ flexShrink: 1 }}>
              {hasChords && (
                <ChordText
                  text={segment.chord ? segment.chord.text : ' '}
                  preview={previews.find((preview) => preview.name === segment.chord?.text)}
                  onPreview={onPreview}
                  style={chordStyle}
                />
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

/** O acorde: com desenho, no modo músico, abre a folha ao ser tocado. */
function ChordText({
  text,
  preview,
  onPreview,
  style,
}: {
  text: string;
  preview: Preview | undefined;
  onPreview: ((preview: Preview) => void) | undefined;
  style: { color: string; fontFamily: string; fontSize: number };
}) {
  if (!preview || !onPreview) return <Text style={style}>{text}</Text>;
  return (
    <Pressable
      hitSlop={8}
      onPress={() => onPreview(preview)}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Text style={[style, { textDecorationLine: 'underline', textDecorationStyle: 'dotted' }]}>
        {text}
      </Text>
    </Pressable>
  );
}

/** O desenho de um acorde tocado na cifra, numa folha por cima do modo músico. */
function ChordPreviewSheet({ preview, onClose }: { preview: Preview; onClose: () => void }) {
  const t = useMessages();
  const { colors, spacing } = useTheme();
  return (
    <BottomSheet
      testID="chord-preview"
      title={t.chordDiagrams.sheetTitle(preview.name)}
      onClose={onClose}
    >
      <View style={{ alignItems: 'center', gap: spacing[2], paddingVertical: spacing[3] }}>
        <Text
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ color: colors.chord, fontFamily: fonts.monoBold, fontSize: 28 }}
        >
          {preview.name}
        </Text>
        <View style={{ transform: [{ scale: 1.6 }], margin: spacing[8] }}>
          <DiagramFigure diagram={preview.diagram} label={describeChordDiagram(preview, t)} />
        </View>
      </View>
    </BottomSheet>
  );
}

/** Cifra em JetBrains Mono, transposta para o tom de exibição. */
export function ChordSheet(props: ChordSheetProps) {
  const { spacing, fontSize } = useTheme();
  const { source, originalKey, displayKey, showChords = true, showDiagrams = false } = props;
  const size = props.fontSize ?? fontSize.md;
  const song = transposed(source, originalKey, displayKey, props.showRiffs ?? true);
  const [preview, setPreview] = useState<Preview | null>(null);
  const onPreview = props.chordPreview && showChords ? setPreview : undefined;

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
            return (
              <LyricsRow
                key={lineIndex}
                line={line}
                showChords={showChords}
                size={size}
                onPreview={onPreview}
              />
            );
          })}
        </View>
      ))}
      {preview && <ChordPreviewSheet preview={preview} onClose={() => setPreview(null)} />}
    </View>
  );
}

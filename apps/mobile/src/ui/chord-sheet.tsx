import {
  describeChordDiagram,
  isBass,
  useChordShapes,
  useMessages,
  type ReadingInstrument,
} from '@missa/app-core';
import type { Messages } from '@missa/i18n';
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
  type ChosenShapes,
  type Line,
} from '@missa/chords';
import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { fonts, useTheme } from '../theme/theme';
import { BassDiagramFigure, BassDiagrams } from './bass-diagrams';
import { BottomSheet } from './bottom-sheet';
import { ChordDiagrams, DiagramFigure } from './chord-diagrams';
import { Muted, Rubric } from './text';

interface ChordSheetProps {
  readonly source: string;
  readonly originalKey: string;
  readonly displayKey: string;
  readonly showChords?: boolean;
  /** Desenhos dos acordes acima da cifra, no instrumento de quem lê. */
  readonly showDiagrams?: boolean;
  /** Riffs, dedilhados e tablaturas; escondidos, saem também dos desenhos (BR37). */
  readonly showRiffs?: boolean;
  readonly fontSize?: number;
  /** Modo músico: tocar no acorde abre o desenho dele. */
  readonly chordPreview?: boolean;
  /** Para quem a cifra é lida: no baixo, a nota dele fica em destaque em cada acorde (BR68). */
  readonly instrument?: ReadingInstrument;
}

interface Preview {
  readonly name: string;
  /** Título da folha e da ação do leitor de tela, conforme o instrumento. */
  readonly title: string;
  readonly action: string;
  readonly figure: ReactNode;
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

/** O desenho do acorde no instrumento de quem lê; `null` quando não há desenho conhecido. */
function previewOf(
  { text: name, chord }: Extract<ChordSymbol, { kind: 'chord' }>,
  instrument: ReadingInstrument,
  chosen: ChosenShapes,
  t: Messages,
): Preview | null {
  if (isBass(instrument)) {
    return {
      name,
      title: t.bassDiagrams.sheetTitle(name),
      action: t.bassDiagrams.show(name),
      figure: <BassDiagramFigure entry={{ name, diagram: bassDiagram(chord, instrument) }} />,
    };
  }
  const diagram = chordDiagram(chord, chosen);
  return (
    diagram && {
      name,
      title: t.chordDiagrams.sheetTitle(name),
      action: t.chordDiagrams.show(name),
      figure: (
        <DiagramFigure diagram={diagram} label={describeChordDiagram({ name, diagram }, t)} />
      ),
    }
  );
}

/** Os acordes da linha que têm desenho, cada um uma vez, na ordem em que aparecem. */
function previewsOf(
  line: LyricsLine,
  instrument: ReadingInstrument,
  chosen: ChosenShapes,
  t: Messages,
): Preview[] {
  const previews = new Map<string, Preview>();
  for (const { chord } of line.segments) {
    if (chord?.kind !== 'chord' || previews.has(chord.text)) continue;
    const preview = previewOf(chord, instrument, chosen, t);
    if (preview) previews.set(chord.text, preview);
  }
  return [...previews.values()];
}

function LyricsRow({
  line,
  showChords,
  size,
  instrument,
  onPreview,
}: {
  line: LyricsLine;
  showChords: boolean;
  size: number;
  instrument: ReadingInstrument;
  /** Sem ela, os acordes são só texto. */
  onPreview?: ((preview: Preview) => void) | undefined;
}) {
  const t = useMessages();
  const { colors } = useTheme();
  const { chosen } = useChordShapes();
  const hasChords = showChords && line.segments.some((segment) => segment.chord !== null);
  const previews = onPreview && hasChords ? previewsOf(line, instrument, chosen, t) : [];
  const chordStyle = { color: colors.chord, fontFamily: fonts.monoBold, fontSize: size };
  return (
    <View
      accessible
      accessibilityLabel={lineLabel(line, showChords)}
      // O leitor de tela ouve a linha inteira; o desenho de cada acorde vem pelas ações dela.
      accessibilityActions={previews.map((preview, index) => ({
        name: `chord-${index}`,
        label: preview.action,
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
                  symbol={segment.chord}
                  instrument={instrument}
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

/** O nome do acorde; no Modo Baixo, com a nota que o baixo toca em destaque. */
function ChordName({
  symbol,
  instrument,
}: {
  symbol: ChordSymbol | null;
  instrument: ReadingInstrument;
}) {
  const { colors } = useTheme();
  // Sem acorde, um espaço guarda a altura da linha dos acordes.
  if (!symbol) return ' ';
  const parts = isBass(instrument) ? bassNoteParts(symbol) : null;
  if (!parts) return symbol.text;
  const rest = { color: colors.mutedForeground, fontFamily: fonts.mono };
  return (
    <>
      {parts.before !== '' && <Text style={rest}>{parts.before}</Text>}
      <Text testID="bass-note" style={{ textDecorationLine: 'underline' }}>
        {parts.note}
      </Text>
      {parts.after !== '' && <Text style={rest}>{parts.after}</Text>}
    </>
  );
}

/** O acorde: com desenho, no modo músico, abre a folha ao ser tocado. */
function ChordText({
  symbol,
  instrument,
  preview,
  onPreview,
  style,
}: {
  symbol: ChordSymbol | null;
  instrument: ReadingInstrument;
  preview: Preview | undefined;
  onPreview: ((preview: Preview) => void) | undefined;
  style: { color: string; fontFamily: string; fontSize: number };
}) {
  const name = <ChordName symbol={symbol} instrument={instrument} />;
  if (!preview || !onPreview) return <Text style={style}>{name}</Text>;
  // No Modo Baixo o sublinhado é da nota do baixo; o resto do acorde fica sem ele.
  const touchable = isBass(instrument)
    ? undefined
    : ({ textDecorationLine: 'underline', textDecorationStyle: 'dotted' } as const);
  return (
    <Pressable
      hitSlop={8}
      onPress={() => onPreview(preview)}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Text style={[style, touchable]}>{name}</Text>
    </Pressable>
  );
}

/** O desenho de um acorde tocado na cifra, numa folha por cima do modo músico. */
function ChordPreviewSheet({ preview, onClose }: { preview: Preview; onClose: () => void }) {
  const { colors, spacing } = useTheme();
  return (
    <BottomSheet testID="chord-preview" title={preview.title} onClose={onClose}>
      <View style={{ alignItems: 'center', gap: spacing[2], paddingVertical: spacing[3] }}>
        <Text
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ color: colors.chord, fontFamily: fonts.monoBold, fontSize: 28 }}
        >
          {preview.name}
        </Text>
        <View style={{ transform: [{ scale: 1.6 }], margin: spacing[8] }}>{preview.figure}</View>
      </View>
    </BottomSheet>
  );
}

/** Cifra em JetBrains Mono, transposta para o tom de exibição. */
export function ChordSheet(props: ChordSheetProps) {
  const { spacing, fontSize } = useTheme();
  const { source, originalKey, displayKey, showChords = true, showDiagrams = false } = props;
  const { instrument = 'guitar' } = props;
  const size = props.fontSize ?? fontSize.md;
  const song = transposed(source, originalKey, displayKey, props.showRiffs ?? true);
  const [preview, setPreview] = useState<Preview | null>(null);
  const onPreview = props.chordPreview && showChords ? setPreview : undefined;

  return (
    <View testID="chord-sheet" style={{ gap: spacing[4] }}>
      {showDiagrams &&
        (isBass(instrument) ? (
          <BassDiagrams song={song} instrument={instrument} />
        ) : (
          <ChordDiagrams song={song} />
        ))}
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
                instrument={instrument}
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

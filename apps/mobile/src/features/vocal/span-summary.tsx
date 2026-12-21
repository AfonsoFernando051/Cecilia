import { useMessages } from '@missa/app-core';
import { noteOfMidi } from '@missa/chords';
import type { VocalSpan } from '@missa/domain';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Strong } from '../../ui/text';

/** O nome de uma nota por extenso, com a oitava: "Lá 2". */
export function useNoteName(): (midi: number) => string {
  const { spokenNote } = useMessages().tuner;
  return (midi) => {
    const { pitchClass, octave } = noteOfMidi(midi);
    return spokenNote(pitchClass, octave);
  };
}

/** "Lá 2 a Mi 4"; nulo sem extensão. */
export function useSpanText(span: VocalSpan | null): string | null {
  const t = useMessages().warmup.span;
  const nameOf = useNoteName();
  return span && t.value(nameOf(span.lowest), nameOf(span.highest));
}

/** No exercício, a extensão da pessoa toma o lugar da escolha entre grave, média e aguda. */
export function SpanSummary({ span }: { readonly span: VocalSpan }) {
  const t = useMessages().warmup.span;
  const router = useRouter();
  const { colors, spacing } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: spacing[1] }}>
      <Strong style={{ color: colors.chord }}>{`${t.yours}: ${useSpanText(span) ?? ''}`}</Strong>
      <Button label={t.change} variant="ghost" onPress={() => router.push('/vocal/span')} />
    </View>
  );
}

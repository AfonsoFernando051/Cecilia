import { useMessages, useNoteName } from '@missa/app-core';
import { voiceTypesOf, type VocalSpan } from '@missa/domain';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Muted, Strong } from '../../ui/text';

/** "Lá 2 a Mi 4"; nulo sem extensão. */
export function useSpanText(span: VocalSpan | null): string | null {
  const t = useMessages().warmup.span;
  const nameOf = useNoteName();
  return span && t.value(nameOf(span.lowest), nameOf(span.highest));
}

/** O tipo de voz que a extensão lembra, sempre como dica. */
export function VoiceTypeHint({ span }: { readonly span: VocalSpan }) {
  const t = useMessages().warmup.span;
  const text = t.voiceTypeHint(voiceTypesOf(span).map((type) => t.voiceTypes[type]));
  return <Muted>{text}</Muted>;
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

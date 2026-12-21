import { useMelody, useMessages, useNoteName, type MelodyDraft } from '@missa/app-core';
import { fitInKey, suggestKeys, type KeySuggestion, type MelodyRange } from '@missa/domain';
import { useRouter } from 'expo-router';
import { MicVocal } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { MelodyNotes } from '../../ui/melody-notes';
import { Body, Heading, Muted, Strong } from '../../ui/text';
import { useSpanText } from '../vocal/span-summary';
import { useVocalSettings } from '../vocal/vocal-settings';

interface KeyForMyVoiceProps {
  readonly versionId: string;
  readonly originalKey: string;
  /** O tom em que a pessoa lê agora. */
  readonly currentKey: string;
  readonly melody: MelodyRange | undefined;
  readonly onUse: (key: string) => void;
}

/** O tom em que a melodia cabe na voz de quem lê; muda só a leitura dela (BR54). */
export function KeyForMyVoice({
  versionId,
  originalKey,
  currentKey,
  melody: published,
  onUse,
}: KeyForMyVoiceProps) {
  const t = useMessages().melody.myKey;
  const router = useRouter();
  const { spacing } = useTheme();
  const { span } = useVocalSettings();
  const spanText = useSpanText(span);
  const { melody, draft } = useMelody(versionId, published);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <Button label={t.open} icon={MicVocal} variant="outline" onPress={() => setOpen(true)} />
      {open && (
        <BottomSheet title={t.open} onClose={close} closeLabel={t.close} testID="key-for-my-voice">
          <View style={{ gap: spacing[3] }}>
            <Muted>{spanText ? t.yourVoice(spanText) : t.needSpan}</Muted>
            {!span ? (
              <Button
                label={t.findSpan}
                onPress={() => {
                  close();
                  router.push('/vocal/span');
                }}
              />
            ) : !melody ? (
              <MelodyForMe originalKey={originalKey} draft={draft} />
            ) : (
              <Suggestions
                song={{ originalKey, melody, span }}
                currentKey={currentKey}
                onUse={(key) => {
                  onUse(key);
                  close();
                }}
              />
            )}
          </View>
        </BottomSheet>
      )}
    </>
  );
}

function MelodyForMe({
  originalKey,
  draft,
}: {
  readonly originalKey: string;
  readonly draft: MelodyDraft;
}) {
  const t = useMessages().melody.myKey;
  return (
    <>
      <Body>{t.needMelody(originalKey)}</Body>
      <MelodyNotes
        lowest={draft.lowest}
        highest={draft.highest}
        onChange={draft.change}
        error={draft.error}
      />
      <Button label={t.use} onPress={draft.use} />
    </>
  );
}

interface SuggestionsProps {
  readonly song: Parameters<typeof fitInKey>[0];
  readonly currentKey: string;
  readonly onUse: (key: string) => void;
}

function Suggestions({ song, currentKey, onUse }: SuggestionsProps) {
  const t = useMessages().melody.myKey;
  const nameOf = useNoteName();
  const today = fitInKey(song, currentKey);
  const suggestions = suggestKeys({ ...song, currentKey });
  return (
    <>
      {today && (
        <View>
          <Strong>{t.today(currentKey)}</Strong>
          <Body>
            {today.outside === 0
              ? t.fits(nameOf(today.lowest), nameOf(today.highest))
              : t.passes(nameOf(today.lowest), nameOf(today.highest), today.outside)}
          </Body>
        </View>
      )}
      <Heading>{suggestions[0]?.outside ? t.closest : t.suggestions}</Heading>
      {suggestions.map((suggestion) => (
        <Suggestion
          key={suggestion.key}
          suggestion={suggestion}
          current={suggestion.key === currentKey}
          onUse={onUse}
        />
      ))}
      <Muted>{t.onlyYou}</Muted>
    </>
  );
}

function Suggestion({
  suggestion: { key, lowest, highest, capo, shape },
  current,
  onUse,
}: {
  readonly suggestion: KeySuggestion;
  readonly current: boolean;
  readonly onUse: (key: string) => void;
}) {
  const t = useMessages().melody.myKey;
  const nameOf = useNoteName();
  const { colors, spacing, radius, touchTarget } = useTheme();
  const label = current ? `${key} · ${t.current}` : t.useKey(key);
  const range = t.from(nameOf(lowest), nameOf(highest));
  const guitar = capo !== null && shape ? t.guitar(capo, shape) : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[label, range, guitar].filter(Boolean).join('. ')}
      accessibilityState={{ selected: current }}
      onPress={() => onUse(key)}
      style={({ pressed }) => ({
        minHeight: touchTarget,
        padding: spacing[3],
        borderWidth: current ? 2 : 1,
        borderColor: current ? colors.primary : colors.border,
        borderRadius: radius.lg,
        backgroundColor: pressed ? colors.accent : colors.card,
      })}
    >
      <Strong>{label}</Strong>
      <Muted>{range}</Muted>
      {guitar ? <Muted>{guitar}</Muted> : null}
    </Pressable>
  );
}

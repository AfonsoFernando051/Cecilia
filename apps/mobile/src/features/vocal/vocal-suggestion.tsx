import { useClock, useMessages } from '@missa/app-core';
import { routineSeconds, warmupSuggestion, type MinistryEvent } from '@missa/domain';
import { useRouter } from 'expo-router';
import { Mic, Play } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Heading, Muted, Strong } from '../../ui/text';
import { useVocalSettings } from './vocal-settings';

/** De quanto em quanto tempo a sugestão confere a hora: ela entra e sai sozinha. */
const RECHECK_MS = 30_000;

function useNow(): Date {
  const clock = useClock();
  const [now, setNow] = useState(clock);
  useEffect(() => {
    const timer = setInterval(() => setNow(clock()), RECHECK_MS);
    return () => clearInterval(timer);
  }, [clock]);
  return now;
}

/**
 * O convite para aquecer a voz (BR50): aparece uma hora antes do evento e some quando ele
 * começa. "Agora não" o dispensa só para aquele evento.
 */
export function VocalSuggestion({ events }: { events: readonly MinistryEvent[] }) {
  const t = useMessages().warmup;
  const router = useRouter();
  const { colors, spacing, radius } = useTheme();
  const now = useNow();
  const settings = useVocalSettings();
  const event = settings.loaded
    ? warmupSuggestion(events, now, { enabled: settings.suggest, dismissed: settings.dismissed })
    : null;
  if (!event) return null;
  const minutesLeft = Math.ceil((Date.parse(event.startsAt) - now.getTime()) / 60_000);

  return (
    <View
      testID="vocal-suggestion"
      accessibilityLabel={t.suggestion.label}
      style={{
        gap: spacing[3],
        padding: spacing[4],
        borderWidth: 1,
        borderColor: colors.primary,
        borderRadius: radius.xxl,
        backgroundColor: colors.card,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing[3] }}>
        <View
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={{
            width: 44,
            height: 44,
            borderRadius: radius.lg,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.secondary,
          }}
        >
          <Mic size={24} strokeWidth={1.75} color={colors.primary} />
        </View>
        <View style={{ flex: 1, gap: spacing[1] }}>
          <Strong style={{ color: colors.rubric, fontSize: 12, letterSpacing: 1 }}>
            {t.suggestion.startsIn(minutesLeft)}
          </Strong>
          <Heading>{t.suggestion.title(event.title)}</Heading>
          <Muted>{t.suggestion.routine(routineSeconds('before-event') / 60)}</Muted>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        <Button
          label={t.suggestion.start}
          icon={Play}
          onPress={() => router.push(`/vocal/before-event?event=${encodeURIComponent(event.id)}`)}
        />
        <Button
          label={t.suggestion.dismiss}
          variant="outline"
          onPress={() => settings.change({ dismissed: [...settings.dismissed, event.id] })}
        />
      </View>
    </View>
  );
}

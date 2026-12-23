import { formatEventTime, useEventDateParts, useMessages } from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { useRouter } from 'expo-router';
import { useRef } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';
import { useTheme } from '../../theme/theme';
import { StatusMessage } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';
import { CalendarPage } from './calendar-page';
import { useDescribeEvent } from './event-list';

interface EventDatesProps {
  /** Em ordem, com a aberta e as canceladas. */
  readonly dates: readonly MinistryEvent[];
  readonly openId: string;
  /** Uma data acabou de entrar: o aviso fica ao lado do título da fileira. */
  readonly added?: boolean;
  /** O repertório tem edição não salva, que a outra data não mostra. */
  readonly unsaved: boolean;
}

/**
 * As datas do mesmo evento, cada uma com a sua tela (BR39), numa faixa que rola na horizontal e
 * começa na data aberta: o repertório continua perto, por mais datas que haja.
 */
export function EventDates({ dates, openId, added = false, unsaved }: EventDatesProps) {
  const t = useMessages();
  const router = useRouter();
  const { spacing } = useTheme();
  const strip = useRef<ScrollViewInstance>(null);
  const open = (eventId: string) => {
    const leave = () => router.push(`/events/${eventId}`);
    if (!unsaved) return leave();
    Alert.alert(t.events.dates.unsavedTitle, t.events.dates.unsavedMessage, [
      { text: t.common.back, style: 'cancel' },
      { text: t.events.dates.leaveUnsaved, onPress: leave },
    ]);
  };
  const showOpenDate = ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
    strip.current?.scrollTo({ x: Math.max(0, layout.x - spacing[12]), animated: false });
  return (
    <View style={{ gap: spacing[2] }}>
      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2] }}
      >
        <Heading>{t.events.dates.title}</Heading>
        {added && <StatusMessage>{t.events.dates.added}</StatusMessage>}
      </View>
      <ScrollView
        ref={strip}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing[2] }}
      >
        {dates.map((date) => (
          <EventDateChip
            key={date.id}
            date={date}
            {...(date.id === openId
              ? { open: true, onLayout: showOpenDate }
              : { onPress: () => open(date.id) })}
          />
        ))}
      </ScrollView>
    </View>
  );
}

interface EventDateChipProps {
  readonly date: MinistryEvent;
  readonly open?: boolean;
  readonly onPress?: () => void;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
}

function EventDateChip({ date, open = false, onPress, onLayout }: EventDateChipProps) {
  const t = useMessages();
  const describeEvent = useDescribeEvent();
  const { colors, spacing, radius, touchTarget } = useTheme();
  const parts = useEventDateParts()(date.startsAt, date.timezone, date.endDate);
  const cancelled = date.status === 'cancelled';
  const status = date.status === 'cancelled' ? t.eventStatuses.cancelled : null;
  // Sobre o tom da paleta, o texto secundário perderia contraste.
  const tint = open ? { color: colors.secondaryForeground } : undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[describeEvent(date), status].filter(Boolean).join(', ')}
      accessibilityState={{ selected: open }}
      onPress={onPress}
      onLayout={onLayout}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        minHeight: touchTarget,
        paddingHorizontal: spacing[3],
        paddingVertical: spacing[2],
        borderWidth: open ? 2 : 1,
        borderColor: open ? colors.primary : colors.border,
        borderRadius: radius.xl,
        backgroundColor: open ? colors.secondary : pressed ? colors.accent : colors.card,
      })}
    >
      <CalendarPage date={parts} size="row" tone={cancelled ? 'past' : open ? 'now' : 'next'} />
      <View style={{ gap: spacing[1] }}>
        <Muted style={[tint, cancelled && { textDecorationLine: 'line-through' }]}>
          {formatEventTime(date.startsAt, date.timezone, t)}
        </Muted>
        {status && <Muted style={{ color: colors.destructive }}>{status}</Muted>}
      </View>
    </Pressable>
  );
}

import { queryKeys } from '@missa/api-client';
import {
  formatEventHours,
  useApi,
  useEventDateParts,
  useFeatures,
  useFormatEventDate,
  useMessages,
} from '@missa/app-core';
import { seriesIdOf, type MinistryEvent } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ArrowRight, Clock, MapPin, Music, Tag } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Ribbon } from '../../ui/ribbon';
import { Body, Rubric } from '../../ui/text';
import { CalendarPage } from '../events/calendar-page';

/** O modo músico só existe para repertório publicado, como na tela do evento. */
function usePublishedSetlist(event: MinistryEvent): string | null {
  const api = useApi();
  const features = useFeatures();
  const setlistId = seriesIdOf(event);
  const setlist = useQuery({
    queryKey: queryKeys.setlist(setlistId),
    queryFn: () => api.setlists.get(setlistId),
    enabled: features.setlists,
  });
  return setlist.data?.published ? setlistId : null;
}

interface FeaturedEventProps {
  readonly event: MinistryEvent;
  readonly happeningNow: boolean;
}

/**
 * O evento em destaque. Em andamento, ganha a fita do marcador e o fundo da paleta; a cor fica na
 * folhinha, no status e no botão, e o título continua na cor do texto.
 */
export function FeaturedEvent({ event, happeningNow }: FeaturedEventProps) {
  const t = useMessages();
  const router = useRouter();
  const formatDate = useFormatEventDate();
  const dateParts = useEventDateParts();
  const published = usePublishedSetlist(event);
  const { colors, spacing, radius } = useTheme();
  const accent = happeningNow ? colors.secondaryForeground : colors.primary;
  const details = [
    { icon: Clock, text: formatEventHours(event.startsAt, event.timezone, event.endTime, t) },
    { icon: Tag, text: t.eventTypes[event.type] },
    { icon: MapPin, text: event.location },
  ];

  return (
    <View
      testID="home-featured"
      style={{
        gap: spacing[4],
        padding: spacing[5],
        borderWidth: happeningNow ? 2 : 1,
        borderColor: happeningNow ? colors.primary : colors.border,
        borderRadius: radius.xxl,
        backgroundColor: happeningNow ? colors.secondary : colors.card,
      }}
    >
      {happeningNow && <Ribbon size="card" right={spacing[5]} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
        {happeningNow && (
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: colors.primary,
              borderWidth: 2,
              borderColor: colors.card,
            }}
          />
        )}
        <Rubric accessibilityRole="header" style={{ color: accent, letterSpacing: 1.5 }}>
          {happeningNow ? t.events.inProgress : t.home.nextEvent}
        </Rubric>
      </View>
      {/* O título usa a largura toda, para um nome longo não virar uma coluna. */}
      <Text
        accessibilityRole="header"
        style={{
          paddingRight: happeningNow ? spacing[8] : 0,
          color: colors.foreground,
          fontFamily: fonts.bold,
          fontSize: 26,
          lineHeight: 31,
        }}
      >
        {event.title}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing[4] }}>
        <CalendarPage date={dateParts(event.startsAt, event.timezone, event.endDate)} size="card" />
        <View style={{ flex: 1, gap: spacing[2], paddingTop: spacing[2] }}>
          <Body style={{ fontFamily: fonts.bold, fontSize: 15 }}>
            {formatDate(event.startsAt, event.timezone, event.endDate)}
          </Body>
          {details.map(({ icon: Icon, text }) => (
            <View key={text} style={{ flexDirection: 'row', gap: spacing[2] }}>
              <View style={{ paddingTop: 2 }}>
                <Icon size={16} strokeWidth={1.75} color={accent} />
              </View>
              <Body style={{ flex: 1, fontSize: 14 }}>{text}</Body>
            </View>
          ))}
        </View>
      </View>
      <View style={{ gap: spacing[2] }}>
        <Button
          label={t.home.openEvent}
          accessibilityLabel={t.home.openEventNamed(event.title)}
          icon={ArrowRight}
          onPress={() => router.push(`/events/${event.id}`)}
        />
        {published && (
          <Button
            label={t.events.openMusician}
            variant="outline"
            icon={Music}
            onPress={() => router.push(`/play/${published}`)}
          />
        )}
      </View>
    </View>
  );
}

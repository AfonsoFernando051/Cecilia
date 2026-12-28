import {
  formatEventTime,
  useFormatEventDate,
  useMessages,
  type useRosterInvitations,
} from '@missa/app-core';
import { rosterFunctionNames } from '@missa/i18n';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { ListRow } from '../../ui/panel';
import { Heading } from '../../ui/text';

/** No Início: os eventos, de todos os ministérios, em que falta a resposta da pessoa (BR59). */
export function RosterInvitations({
  waiting,
}: {
  readonly waiting: ReturnType<typeof useRosterInvitations>['waiting'];
}) {
  const t = useMessages();
  const router = useRouter();
  const formatDate = useFormatEventDate();
  const { spacing } = useTheme();
  if (waiting.length === 0) return null;
  return (
    <View testID="roster-invitations" style={{ gap: spacing[3] }}>
      <Heading>{t.roster.waiting}</Heading>
      {waiting.map(({ event, ministryName, ...functions }) => {
        const when = `${formatDate(event.startsAt, event.timezone, event.endDate)}, ${formatEventTime(event.startsAt, event.timezone, t)}`;
        const what = [rosterFunctionNames(functions, t), ministryName].filter(Boolean).join(' · ');
        return (
          <ListRow
            key={event.id}
            title={event.title}
            subtitle={`${when}\n${what}`}
            onPress={() => router.push(`/events/${event.id}`)}
          />
        );
      })}
    </View>
  );
}

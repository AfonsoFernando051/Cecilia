import { ApiError, queryKeys } from '@missa/api-client';
import {
  EVENT_TIMEZONES,
  formatBrDate,
  maskBrDate,
  maskTime,
  parseBrDate,
  toUtcIso,
  useApi,
  useLiturgicalDay,
  validateEventDraft,
  type EventDraftErrors,
  type EventTimezone,
} from '@missa/app-core';
import { eventTypeLabels, type EventType } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { LiturgicalDaySummary } from '../calendar/liturgical-day';
import { MinistryScope, type MinistryScopeValue } from '../ministry/ministry-scope';

const TYPES: ReadonlyArray<{ value: EventType; label: string }> = [
  { value: 'mass', label: eventTypeLabels.mass },
  { value: 'rehearsal', label: eventTypeLabels.rehearsal },
];
const DEFAULT_TIME = '10:00';

export function EventFormScreen({ initialDate }: { initialDate?: string }) {
  return (
    <MinistryScope title="Novo evento" back>
      {(scope) =>
        scope.can('manage_events') ? (
          <EventForm {...scope} initialDate={initialDate} />
        ) : (
          <Screen title="Novo evento" back>
            <ErrorState error={new ApiError('forbidden')} />
          </Screen>
        )
      }
    </MinistryScope>
  );
}

function EventForm({ ministry, initialDate }: MinistryScopeValue & { initialDate?: string }) {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [type, setType] = useState<EventType>('mass');
  const [title, setTitle] = useState('');
  const [dateText, setDateText] = useState(() => formatBrDate(initialDate ?? ''));
  const [time, setTime] = useState(DEFAULT_TIME);
  const [location, setLocation] = useState('');
  const [timezone, setTimezone] = useState<EventTimezone>(EVENT_TIMEZONES[0].value);
  const [errors, setErrors] = useState<EventDraftErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  const date = parseBrDate(dateText);
  const day = useLiturgicalDay(date);

  const create = async () => {
    const found = validateEventDraft({ title, date, time, location });
    setErrors(found);
    const startsAt = date && toUtcIso(date, time, timezone);
    if (Object.keys(found).length > 0 || !startsAt) return;
    setPending(true);
    setFailure(null);
    try {
      const created = await api.events.create({
        ministryId: ministry.ministry.id,
        type,
        title,
        startsAt,
        timezone,
        location,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.events(ministry.ministry.id) });
      router.replace(`/events/${created.id}`);
    } catch (caught) {
      setFailure(caught);
      setPending(false);
    }
  };

  return (
    <Screen title="Novo evento" eyebrow={ministry.ministry.name} back>
      <SelectField label="Tipo de evento" value={type} options={TYPES} onChange={setType} />
      <TextField label="Título" value={title} onChangeText={setTitle} error={errors.title} />
      <TextField
        label="Data (DD/MM/AAAA)"
        value={dateText}
        onChangeText={(text) => setDateText(maskBrDate(text))}
        keyboardType="number-pad"
        error={errors.date}
      />
      <TextField
        label="Horário (HH:MM)"
        value={time}
        onChangeText={(text) => setTime(maskTime(text))}
        keyboardType="number-pad"
        error={errors.time}
      />
      <SelectField
        label="Fuso horário"
        value={timezone}
        options={EVENT_TIMEZONES}
        onChange={setTimezone}
      />
      <TextField
        label="Local"
        value={location}
        onChangeText={setLocation}
        error={errors.location}
      />
      <Heading>Dia litúrgico</Heading>
      {date === null ? (
        <Muted>Informe a data para ver o dia no calendário.</Muted>
      ) : day.isPending ? (
        <LoadingState label="Consultando o calendário" />
      ) : day.isError ? (
        <ErrorState error={day.error} />
      ) : (
        <LiturgicalDaySummary day={day.data ?? null} />
      )}
      {failure !== null && <ErrorState error={failure} />}
      <Button label="Criar evento" disabled={pending} onPress={() => void create()} />
    </Screen>
  );
}

'use client';

import { ApiError, queryKeys } from '@missa/api-client';
import { eventTypeLabels, type EventType } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { SelectField, TextField } from '../../components/ui/field';
import { useApi } from '../../providers/data-provider';
import { LiturgicalDaySummary } from '../liturgy/liturgical-day';
import { MinistryScope, type MinistryContextValue } from '../ministries/ministry-scope';
import { toUtcIso } from './event-format';
import { useLiturgicalDay } from './queries';

const TIMEZONES: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'America/Sao_Paulo', label: 'Brasília (UTC−3)' },
  { value: 'America/Manaus', label: 'Manaus (UTC−4)' },
  { value: 'America/Rio_Branco', label: 'Rio Branco (UTC−5)' },
  { value: 'America/Noronha', label: 'Fernando de Noronha (UTC−2)' },
];

const DEFAULT_TIMEZONE = 'America/Sao_Paulo';
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

interface FormState {
  type: EventType;
  title: string;
  date: string;
  time: string;
  location: string;
  timezone: string;
}

type FieldErrors = Partial<Record<'title' | 'date' | 'time' | 'location', string>>;

function validate(form: FormState): FieldErrors {
  const errors: FieldErrors = {};
  if (!form.title.trim()) errors.title = 'Informe o título.';
  if (!DATE_PATTERN.test(form.date)) errors.date = 'Informe a data.';
  if (!form.time) errors.time = 'Informe o horário.';
  if (!form.location.trim()) errors.location = 'Informe o local.';
  return errors;
}

export function EventFormScreen({ initialDate }: { initialDate?: string }) {
  return (
    <MinistryScope>
      {(scope) =>
        scope.can('manage_events') ? (
          <EventForm {...scope} initialDate={initialDate} />
        ) : (
          <ErrorState error={new ApiError('forbidden')} />
        )
      }
    </MinistryScope>
  );
}

function EventForm({ ministry, initialDate }: MinistryContextValue & { initialDate?: string }) {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>({
    type: 'mass',
    title: '',
    date: initialDate && DATE_PATTERN.test(initialDate) ? initialDate : '',
    time: '10:00',
    location: '',
    timezone: DEFAULT_TIMEZONE,
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  const day = useLiturgicalDay(DATE_PATTERN.test(form.date) ? form.date : null);

  const set = (field: keyof FormState) => (event: { currentTarget: { value: string } }) => {
    const { value } = event.currentTarget;
    setForm((current) => ({ ...current, [field]: value }));
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    const startsAt = toUtcIso(form.date, form.time, form.timezone);
    if (Object.keys(found).length > 0 || !startsAt) return;
    setPending(true);
    setFailure(null);
    try {
      const created = await api.events.create({
        ministryId: ministry.ministry.id,
        type: form.type,
        title: form.title,
        startsAt,
        timezone: form.timezone,
        location: form.location,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.events(ministry.ministry.id) });
      router.push(`/events/${created.id}`);
    } catch (caught) {
      setFailure(caught);
      setPending(false);
    }
  };

  return (
    <>
      <PageHeader eyebrow={ministry.ministry.name} title="Novo evento" />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
        <form className="grid gap-4" onSubmit={onSubmit} noValidate>
          <SelectField label="Tipo de evento" value={form.type} onChange={set('type')}>
            <option value="mass">{eventTypeLabels.mass}</option>
            <option value="rehearsal">{eventTypeLabels.rehearsal}</option>
          </SelectField>
          <TextField
            label="Título"
            value={form.title}
            onChange={set('title')}
            error={errors.title}
            placeholder="Ex.: Missa das 10h"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Data"
              type="date"
              value={form.date}
              onChange={set('date')}
              error={errors.date}
            />
            <TextField
              label="Horário"
              type="time"
              value={form.time}
              onChange={set('time')}
              error={errors.time}
            />
          </div>
          <SelectField label="Fuso horário" value={form.timezone} onChange={set('timezone')}>
            {TIMEZONES.map((zone) => (
              <option key={zone.value} value={zone.value}>
                {zone.label}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Local"
            value={form.location}
            onChange={set('location')}
            error={errors.location}
          />
          {failure !== null && <ErrorState error={failure} />}
          <Button type="submit" disabled={pending}>
            {pending ? 'Criando…' : 'Criar evento'}
          </Button>
        </form>
        <aside className="grid content-start gap-3" aria-labelledby="day-title">
          <h2 id="day-title">Dia litúrgico</h2>
          {!DATE_PATTERN.test(form.date) ? (
            <p className="text-muted-foreground">Escolha a data para ver o dia no calendário.</p>
          ) : day.isPending ? (
            <LoadingState label="Consultando o calendário" />
          ) : day.isError ? (
            <ErrorState error={day.error} />
          ) : (
            <LiturgicalDaySummary day={day.data ?? null} />
          )}
          {form.type === 'mass' && (
            <p className="text-sm text-muted-foreground">
              A missa começa com o modelo de momentos editável no próximo passo.
            </p>
          )}
        </aside>
      </div>
    </>
  );
}

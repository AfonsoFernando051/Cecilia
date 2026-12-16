import {
  changeEventDate,
  localDateOf,
  useClock,
  useMessages,
  withAnotherDate,
  withoutDate,
  type EventDateErrors,
  type EventDateValues,
  type EventDraftErrors,
  type EventFormValues,
} from '@missa/app-core';
import type { EventType } from '@missa/domain';
import { CalendarPlus } from 'lucide-react-native';
import type { RefObject } from 'react';
import type { ViewInstance } from 'react-native';
import { Button } from '../../ui/button';
import { DateField } from '../../ui/date-field';
import { Panel } from '../../ui/panel';
import { Heading, Muted } from '../../ui/text';
import { TimeField } from '../../ui/time-field';

interface EventDateFieldsProps {
  readonly type: EventType;
  readonly timezone: string;
  readonly values: EventDateValues;
  readonly errors: EventDateErrors;
  readonly onChange: (field: keyof EventDateValues, value: string) => void;
  /** Qual das datas do formulário é esta; sem ele, a primeira. */
  readonly name?: string;
  /** Para levar o leitor de tela ao campo com erro. */
  readonly fieldRefs?: Partial<Record<keyof EventDateValues, RefObject<ViewInstance | null>>>;
}

/** Quando é uma data do evento. O retiro tem também o último dia e o horário de término. */
export function EventDateFields(props: EventDateFieldsProps) {
  const t = useMessages();
  const today = localDateOf(useClock()().toISOString(), props.timezone);
  const isRetreat = props.type === 'retreat';
  const field = (name: keyof EventDateValues) => ({
    group: props.name,
    value: props.values[name],
    error: props.errors[name],
    onChange: (value: string) => props.onChange(name, value),
    ref: props.fieldRefs?.[name],
  });
  return (
    <>
      <DateField
        label={isRetreat ? t.events.startDate : t.events.date}
        today={today}
        {...field('date')}
      />
      <TimeField label={isRetreat ? t.events.startTime : t.events.time} {...field('time')} />
      {isRetreat && (
        <>
          <DateField
            label={t.events.endDate}
            today={today}
            minDate={props.values.date || undefined}
            {...field('endDate')}
          />
          <TimeField label={t.events.endTime} {...field('endTime')} />
        </>
      )}
    </>
  );
}

interface OtherDatesFieldsProps {
  readonly values: EventFormValues;
  readonly errors: EventDraftErrors['otherDates'];
  readonly onChange: (change: (current: EventFormValues) => EventFormValues) => void;
}

/** As datas do evento novo além da primeira, todas com o mesmo repertório (BR39). */
export function OtherDatesFields({ values, errors, onChange }: OtherDatesFieldsProps) {
  const t = useMessages();
  return (
    <>
      {values.otherDates.map((date, index) => {
        const position = index + 2;
        const name = t.events.dates.ordinal(position);
        return (
          <Panel key={position}>
            <Heading>{name}</Heading>
            <EventDateFields
              type={values.type}
              timezone={values.timezone}
              values={date}
              errors={errors?.get(date) ?? {}}
              name={name}
              onChange={(field, value) =>
                onChange((current) => changeEventDate(current, index, field, value))
              }
            />
            <Button
              label={t.events.dates.remove(position)}
              variant="ghost"
              onPress={() => onChange((current) => withoutDate(current, index))}
            />
          </Panel>
        );
      })}
      <Button
        label={t.events.dates.add}
        variant="outline"
        icon={CalendarPlus}
        onPress={() => onChange(withAnotherDate)}
      />
      <Muted>{t.events.dates.addHint}</Muted>
    </>
  );
}

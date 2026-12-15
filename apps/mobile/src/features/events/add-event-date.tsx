import { useAddEventDate, useMessages } from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { CalendarPlus } from 'lucide-react-native';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { ErrorState, StatusMessage } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';
import { EventDateFields } from './event-date-fields';

/** Repete o evento em mais uma data, com o mesmo repertório (BR39). */
export function AddEventDate({ event }: { event: MinistryEvent }) {
  const t = useMessages();
  const addition = useAddEventDate(event);
  const [open, setOpen] = useState(false);

  const save = async () => {
    if (await addition.submit()) setOpen(false);
  };

  if (!open) {
    return (
      <>
        {addition.added && <StatusMessage>{t.events.dates.added}</StatusMessage>}
        <Button
          label={t.events.dates.add}
          variant="outline"
          icon={CalendarPlus}
          onPress={() => {
            addition.reset();
            setOpen(true);
          }}
        />
      </>
    );
  }
  return (
    <Panel>
      <Heading>{t.events.dates.add}</Heading>
      <Muted>{t.events.dates.addDescription}</Muted>
      <EventDateFields
        type={event.type}
        timezone={event.timezone}
        values={addition.values}
        errors={addition.errors}
        onChange={addition.change}
      />
      {addition.failure !== null && <ErrorState error={addition.failure} />}
      <Button
        label={addition.pending ? t.events.dates.adding : t.events.dates.confirmAdd}
        disabled={addition.pending}
        onPress={() => void save()}
      />
      <Button
        label={t.common.cancel}
        variant="ghost"
        disabled={addition.pending}
        onPress={() => setOpen(false)}
      />
    </Panel>
  );
}

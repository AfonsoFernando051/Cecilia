import { useEventTransfer, useMessages } from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { SelectField } from '../../ui/select-field';
import { ErrorState, StatusMessage } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';

interface TransferEventProps {
  readonly event: MinistryEvent;
  /** O evento tem outras datas, que vão junto (BR39). */
  readonly repeats: boolean;
}

export function TransferEvent({ event, repeats }: TransferEventProps) {
  const t = useMessages();
  const { destinations, mutation } = useEventTransfer(event);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState('');
  const destination = destinations.find(({ id }) => id === selected);

  return (
    <>
      {mutation.isSuccess && <StatusMessage>{t.events.transferred}</StatusMessage>}
      {mutation.isError && <ErrorState error={mutation.error} />}
      {destinations.length > 0 &&
        (open ? (
          <Panel>
            <Heading>{t.events.transfer}</Heading>
            <Muted>{t.events.transferDescription}</Muted>
            {repeats && <Muted>{t.events.dates.transfersAll}</Muted>}
            {mutation.isPending ? (
              <Muted>{destination?.name}</Muted>
            ) : (
              <SelectField
                label={t.events.transferDestination}
                value={destination?.id ?? ''}
                options={destinations.map(({ id, name }) => ({ value: id, label: name }))}
                onChange={setSelected}
              />
            )}
            <Button
              label={mutation.isPending ? t.events.transferring : t.events.transfer}
              disabled={!destination || mutation.isPending}
              onPress={() => {
                if (destination)
                  mutation.mutate(destination.id, { onSuccess: () => setOpen(false) });
              }}
            />
            <Button
              label={t.common.back}
              variant="ghost"
              disabled={mutation.isPending}
              onPress={() => setOpen(false)}
            />
          </Panel>
        ) : (
          <Button
            label={t.events.transfer}
            variant="outline"
            onPress={() => {
              mutation.reset();
              setSelected('');
              setOpen(true);
            }}
          />
        ))}
    </>
  );
}

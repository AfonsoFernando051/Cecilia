import type { useEventTransfer } from '@missa/app-core';
import { useMessages } from '@missa/app-core';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { SelectField } from '../../ui/select-field';
import { Heading, Muted } from '../../ui/text';
import { useFocusOnOpen } from '../../ui/use-focus-on-open';

interface TransferEventProps {
  /** Fica com a tela: "Evento transferido." continua depois de o painel fechar. */
  readonly transfer: ReturnType<typeof useEventTransfer>;
  /** O evento tem outras datas, que vão junto (BR39). */
  readonly repeats: boolean;
  readonly onClose: () => void;
}

export function TransferEvent({ transfer, repeats, onClose }: TransferEventProps) {
  const t = useMessages();
  const { destinations, mutation } = transfer;
  const heading = useFocusOnOpen();
  const [selected, setSelected] = useState('');
  const destination = destinations.find(({ id }) => id === selected);

  return (
    <Panel>
      <Heading ref={heading}>{t.events.transfer}</Heading>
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
          if (destination) mutation.mutate(destination.id, { onSuccess: onClose });
        }}
      />
      <Button
        label={t.common.back}
        variant="ghost"
        disabled={mutation.isPending}
        onPress={onClose}
      />
    </Panel>
  );
}

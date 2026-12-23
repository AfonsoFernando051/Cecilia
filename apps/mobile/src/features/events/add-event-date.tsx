import type { useAddEventDate } from '@missa/app-core';
import { useMessages } from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { ErrorState } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';
import { useFocusOnOpen } from '../../ui/use-focus-on-open';
import { EventDateFields } from './event-date-fields';

interface AddEventDateProps {
  readonly event: MinistryEvent;
  /** Fica com a tela: "Data adicionada." continua depois de o painel fechar. */
  readonly addition: ReturnType<typeof useAddEventDate>;
  readonly onClose: () => void;
}

/** Repete o evento em mais uma data, com o mesmo repertório (BR39). */
export function AddEventDate({ event, addition, onClose }: AddEventDateProps) {
  const t = useMessages();
  const heading = useFocusOnOpen();

  const save = async () => {
    if (await addition.submit()) onClose();
  };

  return (
    <Panel>
      <Heading ref={heading}>{t.events.dates.add}</Heading>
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
        onPress={onClose}
      />
    </Panel>
  );
}

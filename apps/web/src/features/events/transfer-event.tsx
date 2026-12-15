'use client';

import { type useEventTransfer, useMessages } from '@missa/app-core';
import { useState } from 'react';
import { ErrorState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog';
import { SelectField } from '../../components/ui/field';

interface TransferEventDialogProps {
  readonly transfer: ReturnType<typeof useEventTransfer>;
  /** O evento tem outras datas, que vão junto (BR39). */
  readonly repeats: boolean;
  /** Aberto pelo menu de ações do evento. */
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

export function TransferEventDialog({
  transfer,
  repeats,
  open,
  onOpenChange,
}: TransferEventDialogProps) {
  const t = useMessages();
  const { destinations, mutation } = transfer;
  const [selected, setSelected] = useState('');
  const destination = destinations.find(({ id }) => id === selected);
  const visible = open && (destinations.length > 0 || mutation.isPending);
  return (
    <Dialog
      open={visible}
      onOpenChange={(next) => {
        if (mutation.isPending) return;
        onOpenChange(next);
      }}
    >
      <DialogContent
        onOpenAutoFocus={() => {
          setSelected('');
          mutation.reset();
        }}
      >
        <DialogTitle>{t.events.transfer}</DialogTitle>
        <DialogDescription>
          {t.events.transferDescription}
          {repeats && ` ${t.events.dates.transfersAll}`}
        </DialogDescription>
        <SelectField
          label={t.events.transferDestination}
          value={destination?.id ?? ''}
          disabled={mutation.isPending}
          onChange={(e) => setSelected(e.currentTarget.value)}
        >
          <option value="" disabled>
            {t.events.transferDestination}
          </option>
          {destinations.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
        {mutation.isError && <ErrorState error={mutation.error} />}
        <Button
          disabled={!destination || mutation.isPending}
          onClick={() => {
            if (destination)
              mutation.mutate(destination.id, { onSuccess: () => onOpenChange(false) });
          }}
        >
          {mutation.isPending ? t.events.transferring : t.events.transfer}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

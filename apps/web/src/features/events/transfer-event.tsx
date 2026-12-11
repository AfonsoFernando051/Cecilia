'use client';

import { useEventTransfer, useMessages } from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { useState } from 'react';
import { ErrorState, StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { SelectField } from '../../components/ui/field';

export function TransferEvent({ event }: { event: MinistryEvent }) {
  const t = useMessages();
  const { destinations, mutation } = useEventTransfer(event);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState('');
  const destination = destinations.find(({ id }) => id === selected);
  const visible = open && (destinations.length > 0 || mutation.isPending);
  return (
    <>
      {destinations.length > 0 && (
        <Dialog
          open={visible}
          onOpenChange={(next) => {
            if (mutation.isPending) return;
            setOpen(next);
            if (next) {
              setSelected('');
              mutation.reset();
            }
          }}
        >
          <DialogTrigger asChild>
            <Button variant="outline">{t.events.transfer}</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogTitle>{t.events.transfer}</DialogTitle>
            <DialogDescription>{t.events.transferDescription}</DialogDescription>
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
                  mutation.mutate(destination.id, { onSuccess: () => setOpen(false) });
              }}
            >
              {mutation.isPending ? t.events.transferring : t.events.transfer}
            </Button>
          </DialogContent>
        </Dialog>
      )}
      {mutation.isSuccess && <StatusMessage>{t.events.transferred}</StatusMessage>}
      {mutation.isError && !visible && <ErrorState error={mutation.error} />}
    </>
  );
}

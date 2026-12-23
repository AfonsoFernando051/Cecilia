'use client';

import { type useAddEventDate, useMessages } from '@missa/app-core';
import type { EventType } from '@missa/domain';
import type { FormEvent } from 'react';
import { ErrorState } from '../../components/states';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../components/ui/dialog';
import { useFocusFirstInvalid } from '../../components/ui/use-focus-first-invalid';
import { EventDateFields } from './event-date-fields';

interface AddEventDateDialogProps {
  readonly eventType: EventType;
  readonly addition: ReturnType<typeof useAddEventDate>;
  /** Aberto pelo menu de ações do evento. */
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

/** Repete o evento em mais uma data, com o mesmo repertório (BR39). */
export function AddEventDateDialog({
  eventType,
  addition,
  open,
  onOpenChange,
}: AddEventDateDialogProps) {
  const t = useMessages();
  const { formRef, focusFirstInvalid } = useFocusFirstInvalid();

  const onSubmit = async (submission: FormEvent) => {
    submission.preventDefault();
    if (await addition.submit()) onOpenChange(false);
    else focusFirstInvalid();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!addition.pending) onOpenChange(next);
      }}
    >
      <DialogContent onOpenAutoFocus={() => addition.reset()}>
        <DialogTitle className="text-xl">{t.events.dates.add}</DialogTitle>
        <DialogDescription>{t.events.dates.addDescription}</DialogDescription>
        <form ref={formRef} className="grid w-full gap-4" onSubmit={onSubmit} noValidate>
          <EventDateFields
            type={eventType}
            values={addition.values}
            errors={addition.errors}
            onChange={addition.change}
          />
          {addition.failure !== null && <ErrorState error={addition.failure} />}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={addition.pending}>
              {addition.pending ? t.events.dates.adding : t.events.dates.confirmAdd}
            </Button>
            <DialogClose asChild>
              <Button variant="outline" disabled={addition.pending}>
                {t.common.cancel}
              </Button>
            </DialogClose>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

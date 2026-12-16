'use client';

import { formatDayAndMonth, useMessages, type RecurrenceChangeResult } from '@missa/app-core';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../components/ui/dialog';
import { ErrorState } from '../../components/states';

interface EndRecurrenceDialogProps {
  /** A data aberta, de onde a repetição deixa de valer (AAAA-MM-DD). */
  readonly fromDate: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly pending: boolean;
  readonly failure: unknown;
  readonly onConfirm: () => Promise<RecurrenceChangeResult | null>;
}

/** "Encerrar a repetição" a partir da data aberta (BR43). */
export function EndRecurrenceDialog({
  fromDate,
  open,
  onOpenChange,
  pending,
  failure,
  onConfirm,
}: EndRecurrenceDialogProps) {
  const t = useMessages();
  const words = t.events.recurrence;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle className="text-xl">{words.endTitle}</DialogTitle>
        <DialogDescription>{words.endFrom(formatDayAndMonth(fromDate, t))}</DialogDescription>
        {failure !== null && <ErrorState error={failure} />}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="destructive"
            disabled={pending}
            onClick={async () => {
              if (await onConfirm()) onOpenChange(false);
            }}
          >
            {pending ? words.ending : words.confirmEnd}
          </Button>
          <DialogClose asChild>
            <Button variant="outline">{t.common.back}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

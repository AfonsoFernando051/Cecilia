'use client';

import { useApiMode, useMessages } from '@missa/app-core';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../components/ui/dialog';

interface CancelEventDialogProps {
  /** O evento tem outras datas, que não são canceladas com esta (BR39). */
  readonly repeats: boolean;
  /** Aberto pelo menu de ações do evento. */
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onConfirm: () => void;
}

export function CancelEventDialog({
  repeats,
  open,
  onOpenChange,
  onConfirm,
}: CancelEventDialogProps) {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle className="text-xl">{t.events.cancel}</DialogTitle>
        <DialogDescription>
          {repeats ? t.events.dates.cancelsOnlyThis : t.events.staysCancelled}{' '}
          {demo ? t.events.cannotUndoInDemo : t.events.cannotUndo}
        </DialogDescription>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="destructive"
            onClick={() => {
              onOpenChange(false);
              onConfirm();
            }}
          >
            {t.events.confirmCancel}
          </Button>
          <DialogClose asChild>
            <Button variant="outline">{t.common.back}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

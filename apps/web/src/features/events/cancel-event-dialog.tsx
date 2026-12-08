'use client';

import { useApiMode, useMessages } from '@missa/app-core';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';

export function CancelEventDialog({ onConfirm }: { onConfirm: () => void }) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  const demo = useApiMode() === 'demo';
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">{t.events.cancel}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{t.events.cancel}</DialogTitle>
        <DialogDescription>
          {t.events.staysCancelled} {demo ? t.events.cannotUndoInPrototype : t.events.cannotUndo}
        </DialogDescription>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="destructive"
            onClick={() => {
              setOpen(false);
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

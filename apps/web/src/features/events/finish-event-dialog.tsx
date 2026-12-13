'use client';

import { useMessages } from '@missa/app-core';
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

export function FinishEventDialog({ onConfirm }: { onConfirm: () => void }) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">{t.events.finish}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{t.events.finish}</DialogTitle>
        <DialogDescription>{t.events.finishNote}</DialogDescription>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            {t.events.confirmFinish}
          </Button>
          <DialogClose asChild>
            <Button variant="outline">{t.common.back}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

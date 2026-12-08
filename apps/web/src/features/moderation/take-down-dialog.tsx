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

export function TakeDownDialog({ onConfirm }: { onConfirm: () => void }) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive">{t.moderation.takeDown}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{t.moderation.takeDown}</DialogTitle>
        <DialogDescription>
          {t.moderation.takeDownEffect} {t.moderation.takeDownSetlists}
        </DialogDescription>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="destructive"
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            {t.moderation.confirmTakeDown}
          </Button>
          <DialogClose asChild>
            <Button variant="outline">{t.common.back}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

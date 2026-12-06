'use client';

import { useApiMode } from '@missa/app-core';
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
  const [open, setOpen] = useState(false);
  const demo = useApiMode() === 'demo';
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Cancelar evento</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">Cancelar evento</DialogTitle>
        <DialogDescription>
          O evento continua na lista como cancelado. Esta ação não pode ser desfeita
          {demo ? ' no protótipo' : ''}.
        </DialogDescription>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="destructive"
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            Confirmar cancelamento
          </Button>
          <DialogClose asChild>
            <Button variant="outline">Voltar</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

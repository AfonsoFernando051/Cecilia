'use client';

import { useState } from 'react';
import { MockBadge } from '../../components/mock-badge';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { useCreateItemKey } from '@missa/app-core';

interface PublishDialogProps {
  readonly nextRevision: number;
  readonly disabled: boolean;
  readonly onConfirm: (idempotencyKey: string) => void;
}

export function PublishDialog({ nextRevision, disabled, onConfirm }: PublishDialogProps) {
  const createItemKey = useCreateItemKey();
  const [open, setOpen] = useState(false);
  // Uma chave por tentativa de publicação: repetir o envio não cria outra revisão.
  const [idempotencyKey, setIdempotencyKey] = useState('');

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setIdempotencyKey(createItemKey());
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button disabled={disabled}>Publicar repertório</Button>
      </DialogTrigger>
      <DialogContent>
        <MockBadge label="Simulado" />
        <DialogTitle className="text-xl">Publicar repertório</DialogTitle>
        <DialogDescription>
          Cria a revisão {nextRevision}, visível aos membros. A revisão anterior não muda. Nada é
          enviado a um servidor real.
        </DialogDescription>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              setOpen(false);
              onConfirm(idempotencyKey);
            }}
          >
            Publicar (simulado)
          </Button>
          <DialogClose asChild>
            <Button variant="outline">Cancelar</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

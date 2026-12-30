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
import { useApiMode, useCreateItemKey, useMessages } from '@missa/app-core';

interface PublishDialogProps {
  readonly nextRevision: number;
  /** Repertório de um espaço pessoal: ninguém mais vai vê-lo. */
  readonly alone: boolean;
  /** Momentos sem música, que ficam só no rascunho (BR73). */
  readonly leftOut: readonly string[];
  readonly disabled: boolean;
  readonly onConfirm: (idempotencyKey: string) => void;
}

export function PublishDialog({
  nextRevision,
  alone,
  leftOut,
  disabled,
  onConfirm,
}: PublishDialogProps) {
  const t = useMessages();
  const createItemKey = useCreateItemKey();
  const demo = useApiMode() === 'demo';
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
        <Button disabled={disabled}>{t.setlist.publish}</Button>
      </DialogTrigger>
      <DialogContent>
        {demo && <MockBadge label={t.common.simulated} />}
        <DialogTitle className="text-xl">{t.setlist.publish}</DialogTitle>
        <DialogDescription>
          {t.setlist.revisionExplanation(nextRevision, alone)}{' '}
          {demo ? ` ${t.setlist.nothingSent}` : ''}
        </DialogDescription>
        {leftOut.length > 0 && <p>{t.setlist.momentsLeftOut(leftOut)}</p>}
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              setOpen(false);
              onConfirm(idempotencyKey);
            }}
          >
            {demo ? t.setlist.publishSimulatedConfirm : t.setlist.publishConfirm}
          </Button>
          <DialogClose asChild>
            <Button variant="outline">{t.common.cancel}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

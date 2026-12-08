'use client';

import { useDeleteAccount, useMessages } from '@missa/app-core';
import { ACCOUNT_DELETION_GRACE_DAYS } from '@missa/domain';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { TextField } from '../../components/ui/field';
import { openDocument } from './open-document';

/** Pedido de exclusão da conta, com o que acontece dito antes (ADR-022). */
export function DeleteAccountDialog() {
  const t = useMessages();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">{t.account.deleteMine}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{t.account.deleteMine}</DialogTitle>
        <DialogDescription>
          {t.account.deletionWarning(ACCOUNT_DELETION_GRACE_DAYS)}
        </DialogDescription>
        <DeletionForm />
      </DialogContent>
    </Dialog>
  );
}

/** Montado só com o diálogo aberto: fechar esquece a senha digitada e a recusa anterior. */
function DeletionForm() {
  const t = useMessages();
  const { requestDeletion, pending, error } = useDeleteAccount({
    leave: () => openDocument('/delete-account?requested=1'),
  });
  const [password, setPassword] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    await requestDeletion(password);
  };

  return (
    <form className="grid gap-3" onSubmit={(event) => void submit(event)}>
      <TextField
        label={t.account.yourPassword}
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.currentTarget.value)}
      />
      {error && (
        <p role="alert" className="notice notice-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="destructive" disabled={pending}>
          {t.account.confirmDeletion}
        </Button>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            {t.common.back}
          </Button>
        </DialogClose>
      </div>
    </form>
  );
}

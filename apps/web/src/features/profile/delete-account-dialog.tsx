'use client';

import { useDeleteAccount } from '@missa/app-core';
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
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Excluir minha conta</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">Excluir minha conta</DialogTitle>
        <DialogDescription>
          Sua conta sai dos ministérios agora e os dados pessoais são apagados depois de{' '}
          {ACCOUNT_DELETION_GRACE_DAYS} dias. Se você entrar de novo antes disso, o pedido é
          cancelado. Repertórios e eventos continuam no ministério, sem o seu nome.
        </DialogDescription>
        <DeletionForm />
      </DialogContent>
    </Dialog>
  );
}

/** Montado só com o diálogo aberto: fechar esquece a senha digitada e a recusa anterior. */
function DeletionForm() {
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
        label="Sua senha"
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
          Confirmar exclusão
        </Button>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Voltar
          </Button>
        </DialogClose>
      </div>
    </form>
  );
}

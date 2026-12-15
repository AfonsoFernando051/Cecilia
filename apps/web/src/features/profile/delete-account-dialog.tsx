'use client';

import { useApiMode, useDeleteAccount, useGoogleLink, useMessages } from '@missa/app-core';
import { ACCOUNT_DELETION_GRACE_DAYS } from '@missa/domain';
import { Church, LogOut, Trash2, Undo2 } from 'lucide-react';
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
import { PasswordField } from '../../components/ui/password-field';
import { openDocument } from './open-document';

/** Pedido de exclusão da conta, com o que acontece dito antes (ADR-022). */
export function DeleteAccountDialog() {
  const t = useMessages();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="link" className="px-0 text-sm text-destructive">
          {t.account.deleteMine}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{t.account.deleteMine}</DialogTitle>
        <DialogDescription asChild>
          <div className="grid gap-4">
            <WhatHappens />
          </div>
        </DialogDescription>
        <DeletionForm />
      </DialogContent>
    </Dialog>
  );
}

/** O que sai agora, o que é apagado depois, o que fica e como desistir. */
function WhatHappens() {
  const t = useMessages();
  const { now, later, staying } = t.account.deletionSteps;
  const steps = [
    { icon: LogOut, ...now },
    { icon: Trash2, ...later(ACCOUNT_DELETION_GRACE_DAYS) },
    { icon: Church, ...staying },
  ];
  return (
    <>
      <ul className="grid gap-3">
        {steps.map(({ icon: Icon, when, what }) => (
          <li key={when} className="flex gap-3 text-[15px] leading-[22px]">
            <Icon
              aria-hidden
              size={20}
              strokeWidth={1.75}
              className="mt-px shrink-0 text-muted-foreground"
            />
            <span className="min-w-0">
              <strong>{when}</strong> {what}
            </span>
          </li>
        ))}
      </ul>
      <p className="flex gap-3 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
        <Undo2 aria-hidden size={20} strokeWidth={1.75} className="shrink-0" />
        <span className="min-w-0">
          {t.account.deletionChangeOfMind(ACCOUNT_DELETION_GRACE_DAYS)}
        </span>
      </p>
    </>
  );
}

/**
 * A senha confirma o pedido de quem tem uma; quem entra só com o Google não tem o que digitar.
 * Sem saber como a conta entra, o campo fica livre e quem decide é o servidor.
 */
function usePasswordNeed(): 'required' | 'optional' | 'none' {
  const { loading, unknown, hasPassword } = useGoogleLink();
  if (loading || unknown) return 'optional';
  return hasPassword ? 'required' : 'none';
}

/** Montado só com o diálogo aberto: fechar esquece a senha digitada e a recusa anterior. */
function DeletionForm() {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  const need = usePasswordNeed();
  const { requestDeletion, pending, error } = useDeleteAccount({
    leave: () => openDocument('/delete-account?requested=1'),
  });
  const [password, setPassword] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    await requestDeletion(password || undefined);
  };

  return (
    <form className="grid w-full gap-4" onSubmit={(event) => void submit(event)}>
      {need !== 'none' && (
        <PasswordField
          label={t.account.yourPassword}
          hint={need === 'optional' ? t.account.googleOnlyHint : undefined}
          autoComplete="current-password"
          required={need === 'required'}
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
        />
      )}
      {error && (
        <p role="alert" className="notice notice-danger">
          {error}
        </p>
      )}
      <div className="grid gap-2 sm:flex">
        <Button type="submit" variant="destructive" disabled={pending}>
          {t.account.deleteMine}
        </Button>
        <DialogClose asChild>
          {/* Sem campo a preencher, o foco começa em desistir: um Enter a mais não exclui a conta. */}
          <Button variant="outline" autoFocus={need === 'none'}>
            {t.common.back}
          </Button>
        </DialogClose>
      </div>
      {demo && <p className="text-sm text-muted-foreground">{t.account.deletionSimulated}</p>}
    </form>
  );
}

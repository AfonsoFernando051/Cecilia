'use client';

import {
  findPasswordProblem,
  IdentityProviderError,
  type InvalidPassword,
  useGooglePassword,
  useMessages,
} from '@missa/app-core';
import { PASSWORD_MIN_LENGTH } from '@missa/domain';
import { useRef, useState, type FormEvent } from 'react';
import { PasswordField } from '../../components/ui/password-field';
import { GoogleWebButton } from '../auth/google-web-button';

/** A primeira senha da conta criada pelo Google, que confirma o pedido (ADR-038). */
export function CreatePasswordForm({ onCreated }: { readonly onCreated: () => void }) {
  const t = useMessages();
  const { create, error, fail, clearError } = useGooglePassword();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [invalid, setInvalid] = useState<InvalidPassword>({});
  // O Google responde depois, num quadro próprio: valem as senhas de quando ele responde.
  const typed = useRef({ password: '', confirmation: '' });

  const choose = async (idToken: string) => {
    clearError();
    const found = findPasswordProblem(typed.current.password, typed.current.confirmation, t);
    setInvalid(found);
    if (found.password || found.confirmation) return;
    if (await create(idToken, typed.current.password)) onCreated();
  };

  return (
    <form
      className="grid w-full gap-4"
      onSubmit={(submission: FormEvent) => submission.preventDefault()}
    >
      <PasswordField
        label={t.auth.newPassword}
        hint={t.auth.passwordHint(PASSWORD_MIN_LENGTH)}
        autoComplete="new-password"
        value={password}
        error={invalid.password}
        onChange={(event) => {
          typed.current.password = event.currentTarget.value;
          setPassword(event.currentTarget.value);
        }}
      />
      <PasswordField
        label={t.auth.repeatNewPassword}
        autoComplete="new-password"
        value={confirmation}
        error={invalid.confirmation}
        onChange={(event) => {
          typed.current.confirmation = event.currentTarget.value;
          setConfirmation(event.currentTarget.value);
        }}
      />
      <div className="grid gap-3 border-t pt-4">
        <p className="text-sm text-muted-foreground">{t.account.passwordCreationConfirm}</p>
        {error && (
          <p role="alert" className="notice notice-danger">
            {error}
          </p>
        )}
        <GoogleWebButton
          onCredential={(idToken) => void choose(idToken)}
          onFailure={() => fail(new IdentityProviderError('failed'))}
        />
      </div>
    </form>
  );
}

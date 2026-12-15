'use client';

import { useGoogleLink, useMessages } from '@missa/app-core';
import { useRef, useState, type FormEvent } from 'react';
import { PasswordField } from '../../components/ui/password-field';
import { GoogleWebButton } from '../auth/google-web-button';

/** Vincula uma conta Google à conta, para entrar também por ela (ADR-029). */
export function ConnectGoogleForm({ onConnected }: { readonly onConnected: () => void }) {
  const t = useMessages();
  const { link, error, clearError } = useGoogleLink();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  // O Google responde depois, num quadro próprio: vale a senha de quando ele responde.
  const typed = useRef('');

  const choose = async (idToken: string) => {
    clearError();
    setProblem(null);
    if (!typed.current) {
      setProblem(t.account.googlePasswordRequired);
      return;
    }
    if (await link(idToken, typed.current)) onConnected();
  };

  return (
    <form
      className="grid w-full gap-4"
      onSubmit={(submission: FormEvent) => submission.preventDefault()}
    >
      <PasswordField
        label={t.account.yourPassword}
        hint={t.account.googlePasswordFirst}
        autoComplete="current-password"
        value={password}
        onChange={(event) => {
          typed.current = event.currentTarget.value;
          setPassword(event.currentTarget.value);
        }}
      />
      {(problem ?? error) && (
        <p role="alert" className="notice notice-danger">
          {problem ?? error}
        </p>
      )}
      <GoogleWebButton
        onCredential={(idToken) => void choose(idToken)}
        onFailure={() => setProblem(t.auth.google.failed)}
      />
    </form>
  );
}

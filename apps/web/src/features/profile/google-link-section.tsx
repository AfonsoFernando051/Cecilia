'use client';

import { useGoogleLink, useMessages } from '@missa/app-core';
import { useRef, useState, type FormEvent } from 'react';
import { PasswordField } from '../../components/ui/password-field';
import { useGoogleWeb } from '../auth/google-web';
import { GoogleWebButton } from '../auth/google-web-button';

/**
 * Vincular uma conta Google à conta, para entrar também por ela (ADR-029). Só aparece onde
 * o ambiente tem o client ID do Google.
 */
export function GoogleLinkSection() {
  const t = useMessages();
  const google = useGoogleLink();
  if (!useGoogleWeb()) return null;

  return (
    <section className="panel grid gap-3 p-4" aria-labelledby="google-title">
      <h2 id="google-title">{t.account.googleTitle}</h2>
      {google.loading ? (
        <p className="text-muted-foreground">{t.account.googleChecking}</p>
      ) : google.unknown ? (
        <p className="text-muted-foreground">{t.account.googleUnknown}</p>
      ) : google.linked ? (
        <p role="status">
          {google.hasPassword ? t.account.googleLinkedNote : t.account.googleOnlyNote}
        </p>
      ) : (
        <LinkForm />
      )}
    </section>
  );
}

/** Montado só com a conta ainda sem Google: vincular o troca pela confirmação. */
function LinkForm() {
  const t = useMessages();
  const { link, error, clearError } = useGoogleLink();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  // O Google responde depois, num quadro próprio: vale a senha de quando ele responde.
  const typed = useRef('');

  const change = (value: string) => {
    typed.current = value;
    setPassword(value);
  };

  const choose = async (idToken: string) => {
    clearError();
    setProblem(null);
    if (!typed.current) {
      setProblem(t.account.googlePasswordRequired);
      return;
    }
    if (await link(idToken, typed.current)) change('');
  };

  return (
    <form className="grid gap-3" onSubmit={(event: FormEvent) => event.preventDefault()}>
      <p>{t.account.googleExplanation}</p>
      <PasswordField
        label={t.account.yourPassword}
        hint={t.account.googlePasswordFirst}
        autoComplete="current-password"
        value={password}
        onChange={(event) => change(event.currentTarget.value)}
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

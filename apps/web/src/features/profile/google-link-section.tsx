'use client';

import {
  findPasswordProblem,
  IdentityProviderError,
  type InvalidPassword,
  useGoogleLink,
  useGooglePassword,
  useMessages,
} from '@missa/app-core';
import { PASSWORD_MIN_LENGTH } from '@missa/domain';
import { useRef, useState, type FormEvent } from 'react';
import { PasswordField } from '../../components/ui/password-field';
import { useGoogleWeb } from '../auth/google-web';
import { GoogleWebButton } from '../auth/google-web-button';

/**
 * Vincular uma conta Google à conta, para entrar também por ela (ADR-029), e dar a senha à
 * conta criada pelo Google (ADR-038). Só aparece onde o ambiente tem o client ID do Google.
 */
export function GoogleLinkSection({ email }: { readonly email: string }) {
  const t = useMessages();
  const google = useGoogleLink();
  // A senha acabou de ser criada: diz com o que se entra agora.
  const [passwordCreated, setPasswordCreated] = useState(false);
  if (!useGoogleWeb()) return null;

  return (
    <section className="panel grid gap-3 p-4" aria-labelledby="google-title">
      <h2 id="google-title">{t.account.googleTitle}</h2>
      {google.loading ? (
        <p className="text-muted-foreground">{t.account.googleChecking}</p>
      ) : google.unknown ? (
        <p className="text-muted-foreground">{t.account.googleUnknown}</p>
      ) : google.linked && !google.hasPassword ? (
        <PasswordForm email={email} onCreated={() => setPasswordCreated(true)} />
      ) : google.linked ? (
        <p role="status">
          {passwordCreated ? t.account.passwordCreated(email) : t.account.googleLinkedNote}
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

/**
 * A primeira senha da conta criada pelo Google (ADR-038). Montado só enquanto a conta não tem
 * senha: criá-la o troca pela confirmação.
 */
function PasswordForm({
  email,
  onCreated,
}: {
  readonly email: string;
  readonly onCreated: () => void;
}) {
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
    <form className="grid gap-3" onSubmit={(event: FormEvent) => event.preventDefault()}>
      <p>
        {t.account.googleOnlyNote} {t.account.passwordCreationExplanation(email)}
      </p>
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
      <p className="text-muted-foreground">{t.account.passwordCreationConfirm}</p>
      {error && (
        <p role="alert" className="notice notice-danger">
          {error}
        </p>
      )}
      <GoogleWebButton
        onCredential={(idToken) => void choose(idToken)}
        onFailure={() => fail(new IdentityProviderError('failed'))}
      />
    </form>
  );
}

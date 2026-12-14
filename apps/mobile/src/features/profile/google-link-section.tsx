import {
  describeGoogleLinkError,
  findPasswordProblem,
  type InvalidPassword,
  useGoogleLink,
  useGooglePassword,
  useMessages,
} from '@missa/app-core';
import { PASSWORD_MIN_LENGTH } from '@missa/domain';
import { useState } from 'react';
import { GoogleBrandButton } from '../auth/google-brand-button';
import { Panel } from '../../ui/panel';
import { PasswordField } from '../../ui/password-field';
import { AlertMessage } from '../../ui/states';
import { Body, Heading, Muted } from '../../ui/text';

/**
 * Vincular uma conta Google à conta, para entrar também por ela (ADR-029), e dar a senha à
 * conta criada pelo Google (ADR-038). Só aparece onde o aparelho sabe pedir o token ao
 * Google, ou seja, no modo real com os client IDs.
 */
export function GoogleLinkSection({ email }: { readonly email: string }) {
  const t = useMessages();
  const google = useGoogleLink();
  // A senha acabou de ser criada: diz com o que se entra agora.
  const [passwordCreated, setPasswordCreated] = useState(false);
  if (!google.requestCredential) return null;

  return (
    <Panel>
      <Heading>{t.account.googleTitle}</Heading>
      {google.loading ? (
        <Muted>{t.account.googleChecking}</Muted>
      ) : google.unknown ? (
        <Muted>{t.account.googleUnknown}</Muted>
      ) : google.linked && !google.hasPassword ? (
        <PasswordForm
          email={email}
          requestCredential={google.requestCredential}
          onCreated={() => setPasswordCreated(true)}
        />
      ) : google.linked ? (
        <Body>
          {passwordCreated ? t.account.passwordCreated(email) : t.account.googleLinkedNote}
        </Body>
      ) : (
        <LinkForm requestCredential={google.requestCredential} />
      )}
    </Panel>
  );
}

function LinkForm({
  requestCredential,
}: {
  readonly requestCredential: () => Promise<string | null>;
}) {
  const t = useMessages();
  const { link, pending, error, clearError } = useGoogleLink();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const message = problem ?? error;

  const choose = async () => {
    clearError();
    setProblem(null);
    if (!password) {
      setProblem(t.account.googlePasswordRequired);
      return;
    }
    try {
      // A conta Google só é pedida depois da senha: sem ela, nada seria vinculado.
      const idToken = await requestCredential();
      if (idToken !== null && (await link(idToken, password))) setPassword('');
    } catch (caught) {
      setProblem(describeGoogleLinkError(caught, t));
    }
  };

  return (
    <>
      <Body>{t.account.googleExplanation}</Body>
      <PasswordField
        label={t.account.yourPassword}
        hint={t.account.googlePasswordFirst}
        autoComplete="current-password"
        value={password}
        onChangeText={setPassword}
      />
      {message && <AlertMessage>{message}</AlertMessage>}
      <GoogleBrandButton
        label={t.auth.continueWithGoogle}
        disabled={pending}
        onPress={() => void choose()}
      />
    </>
  );
}

/**
 * A primeira senha da conta criada pelo Google (ADR-038). Montado só enquanto a conta não tem
 * senha: criá-la o troca pela confirmação.
 */
function PasswordForm({
  email,
  requestCredential,
  onCreated,
}: {
  readonly email: string;
  readonly requestCredential: () => Promise<string | null>;
  readonly onCreated: () => void;
}) {
  const t = useMessages();
  const { create, pending, error, fail, clearError } = useGooglePassword();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [invalid, setInvalid] = useState<InvalidPassword>({});

  const choose = async () => {
    clearError();
    const found = findPasswordProblem(password, confirmation, t);
    setInvalid(found);
    // A conta Google só é pedida com a senha pronta: sem ela, nada seria criado.
    if (found.password || found.confirmation) return;
    try {
      const idToken = await requestCredential();
      if (idToken !== null && (await create(idToken, password))) onCreated();
    } catch (caught) {
      fail(caught);
    }
  };

  return (
    <>
      <Body>
        {t.account.googleOnlyNote} {t.account.passwordCreationExplanation(email)}
      </Body>
      <PasswordField
        label={t.auth.newPassword}
        hint={t.auth.passwordHint(PASSWORD_MIN_LENGTH)}
        autoComplete="new-password"
        value={password}
        onChangeText={setPassword}
        error={invalid.password}
      />
      <PasswordField
        label={t.auth.repeatNewPassword}
        autoComplete="new-password"
        value={confirmation}
        onChangeText={setConfirmation}
        error={invalid.confirmation}
      />
      <Muted>{t.account.passwordCreationConfirm}</Muted>
      {error && <AlertMessage>{error}</AlertMessage>}
      <GoogleBrandButton
        label={t.auth.continueWithGoogle}
        disabled={pending}
        onPress={() => void choose()}
      />
    </>
  );
}

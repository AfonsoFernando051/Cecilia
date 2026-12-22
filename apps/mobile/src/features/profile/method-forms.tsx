import {
  describeRecoveryError,
  describeGoogleLinkError,
  findPasswordProblem,
  type InvalidPassword,
  useApi,
  useApiMode,
  useGoogleLink,
  useGooglePassword,
  useMessages,
} from '@missa/app-core';
import { PASSWORD_MIN_LENGTH } from '@missa/domain';
import { useState } from 'react';
import { GoogleBrandButton } from '../auth/google-brand-button';
import { useSubmit } from '../auth/use-submit';
import { Button } from '../../ui/button';
import { PasswordField } from '../../ui/password-field';
import { AlertMessage, StatusMessage } from '../../ui/states';
import { Body, Muted } from '../../ui/text';

type RequestCredential = () => Promise<string | null>;

/**
 * Conectar uma conta Google à conta, para entrar também por ela (ADR-029). A conta Google só é
 * pedida depois da senha: sem ela, nada seria vinculado.
 */
export function ConnectGoogleForm({
  requestCredential,
  onConnected,
}: {
  readonly requestCredential: RequestCredential;
  readonly onConnected: () => void;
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
      const idToken = await requestCredential();
      if (idToken !== null && (await link(idToken, password))) onConnected();
    } catch (caught) {
      setProblem(describeGoogleLinkError(caught, t));
    }
  };

  return (
    <>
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
 * A primeira senha da conta criada pelo Google (ADR-038). A conta Google só é pedida com a senha
 * pronta: sem ela, nada seria criado.
 */
export function CreatePasswordForm({
  requestCredential,
  onCreated,
}: {
  readonly requestCredential: RequestCredential;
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

/**
 * Trocar a senha que já existe prova a posse do e-mail (ADR-038): o link vai para o e-mail da
 * conta, e a nova senha é escolhida nele.
 */
export function ChangePasswordForm({ email }: { readonly email: string }) {
  const t = useMessages();
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const [sent, setSent] = useState(false);
  const { pending, error, submit } = useSubmit((caught) => describeRecoveryError(caught, t));

  const send = () =>
    void submit(async () => {
      await api.session.requestPasswordReset(email);
      setSent(true);
    });

  return (
    <>
      <Body>{t.account.signInMethods.changePasswordIntro(email)}</Body>
      {error && <AlertMessage>{error}</AlertMessage>}
      {sent ? (
        <StatusMessage>
          {demo ? `${t.auth.instructionsSent} ${t.auth.sendingSimulated}` : t.auth.instructionsSent}
        </StatusMessage>
      ) : (
        <Button label={t.auth.sendInstructions} disabled={pending} onPress={send} />
      )}
    </>
  );
}

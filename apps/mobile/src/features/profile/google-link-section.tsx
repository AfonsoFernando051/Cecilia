import { describeGoogleLinkError, useGoogleLink, useMessages } from '@missa/app-core';
import { useState } from 'react';
import { GoogleBrandButton } from '../auth/google-brand-button';
import { Panel } from '../../ui/panel';
import { PasswordField } from '../../ui/password-field';
import { AlertMessage } from '../../ui/states';
import { Body, Heading, Muted } from '../../ui/text';

/**
 * Vincular uma conta Google à conta, para entrar também por ela (ADR-029). Só aparece onde o
 * aparelho sabe pedir o token ao Google, ou seja, no modo real com os client IDs.
 */
export function GoogleLinkSection() {
  const t = useMessages();
  const google = useGoogleLink();
  if (!google.requestCredential) return null;

  return (
    <Panel>
      <Heading>{t.account.googleTitle}</Heading>
      {google.loading ? (
        <Muted>{t.account.googleChecking}</Muted>
      ) : google.unknown ? (
        <Muted>{t.account.googleUnknown}</Muted>
      ) : google.linked ? (
        <Body>{google.hasPassword ? t.account.googleLinkedNote : t.account.googleOnlyNote}</Body>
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

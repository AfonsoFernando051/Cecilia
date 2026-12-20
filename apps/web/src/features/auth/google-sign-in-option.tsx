'use client';

import { describeGoogleSignInError, useMessages, useSession } from '@missa/app-core';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useGoogleWeb } from './google-web';
import { GoogleWebButton } from './google-web-button';
import { destinationAfterAuth } from '../../providers/onboarding-storage';

/**
 * "Continuar com Google" nas telas de entrada e de cadastro (ADR-029). O primeiro acesso
 * cria a conta, então o mesmo botão serve às duas. Não aparece sem o client ID.
 */
export function GoogleSignInOption({
  stayOnPage = false,
  purpose = 'sign-in',
}: { stayOnPage?: boolean; purpose?: 'sign-in' | 'sign-up' } = {}) {
  const t = useMessages();
  const router = useRouter();
  const session = useSession();
  const [error, setError] = useState<string | null>(null);
  if (!useGoogleWeb()) return null;

  const enter = async (idToken: string) => {
    setError(null);
    try {
      await session.signInWithGoogleCredential(idToken);
      if (!stayOnPage) router.replace(destinationAfterAuth());
    } catch (caught) {
      setError(describeGoogleSignInError(caught, t));
    }
  };

  return (
    <div className="grid gap-3">
      <p className="text-center text-sm text-muted-foreground">{t.auth.or}</p>
      <GoogleWebButton
        onCredential={(idToken) => void enter(idToken)}
        onFailure={() => setError(t.auth.google.failed)}
        purpose={purpose}
      />
      {error && (
        <p role="alert" className="notice notice-danger">
          {error}
        </p>
      )}
    </div>
  );
}

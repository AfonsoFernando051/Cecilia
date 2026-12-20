'use client';

import type { OnboardingChoice } from '@missa/domain';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import {
  hasSeenOnboarding,
  markOnboardingSeen,
  saveOnboardingChoice,
} from '../../providers/onboarding-storage';
import { SignInScreen } from '../auth/auth-screens';
import { OnboardingScreen } from './onboarding-screen';

const nothingChanges = () => () => undefined;

/**
 * A entrada do app sem conta (BR52): na primeira vez, a apresentação; depois, o acesso. No HTML
 * do servidor não se sabe se já foi vista, então nada aparece até o navegador responder.
 */
export function OnboardingGate() {
  const router = useRouter();
  const seen = useSyncExternalStore(nothingChanges, hasSeenOnboarding, () => null);
  const [dismissed, setDismissed] = useState(false);

  if (seen === null) return null;
  if (seen || dismissed) return <SignInScreen />;

  const finish = (choice: OnboardingChoice) => {
    saveOnboardingChoice(choice);
    markOnboardingSeen();
    router.push('/sign-up');
  };
  return (
    <OnboardingScreen
      onSignIn={() => {
        markOnboardingSeen();
        setDismissed(true);
      }}
      onFinish={finish}
    />
  );
}

import type { OnboardingChoice } from '@missa/domain';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { onboardingStorage } from '../../providers/onboarding-storage';
import { SignInScreen } from '../auth/sign-in-screen';
import { OnboardingScreen } from './onboarding-screen';

/** A entrada do app sem conta (BR52): na primeira vez, a apresentação; depois, o acesso. */
export function OnboardingGate() {
  const router = useRouter();
  const [seen, setSeen] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;
    void onboardingStorage.hasSeen().then(
      (value) => mounted && setSeen(value),
      () => mounted && setSeen(true),
    );
    return () => {
      mounted = false;
    };
  }, []);

  if (seen === null) return null;
  if (seen) return <SignInScreen />;

  const markSeen = () => void onboardingStorage.markSeen().catch(() => undefined);
  const finish = (choice: OnboardingChoice) => {
    void onboardingStorage.saveChoice(choice).catch(() => undefined);
    markSeen();
    router.push('/sign-up');
  };
  return (
    <OnboardingScreen
      onSignIn={() => {
        markSeen();
        setSeen(true);
      }}
      onFinish={finish}
    />
  );
}

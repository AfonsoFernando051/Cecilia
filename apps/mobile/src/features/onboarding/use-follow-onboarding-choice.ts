import { afterOnboarding } from '@missa/domain';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { onboardingStorage } from '../../providers/onboarding-storage';

/**
 * No primeiro Início depois de criar a conta, segue a escolha feita na apresentação (BR52):
 * o convite e o ministério novo vão à tela de entrar ou criar um ministério.
 */
export function useFollowOnboardingChoice() {
  const router = useRouter();
  useEffect(() => {
    let mounted = true;
    void onboardingStorage.takeChoice().then(
      (choice) => {
        if (mounted && choice && afterOnboarding(choice) === 'join') router.push('/join');
      },
      () => undefined,
    );
    return () => {
      mounted = false;
    };
  }, [router]);
}

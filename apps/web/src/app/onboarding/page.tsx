import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { OnboardingScreen } from '../../features/onboarding/onboarding-screen';

export const metadata: Metadata = { title: t.onboarding.firstSteps };

export default function Page() {
  return <OnboardingScreen />;
}

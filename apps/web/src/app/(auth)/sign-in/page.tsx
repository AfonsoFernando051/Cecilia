import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { OnboardingGate } from '../../../features/onboarding/onboarding-gate';

export const metadata: Metadata = { title: t.auth.enterTitle };

export default function Page() {
  return <OnboardingGate />;
}

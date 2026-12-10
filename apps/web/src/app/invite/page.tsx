import type { Metadata } from 'next';
import { interfaceMessages } from '@missa/i18n';
import { InvitationLanding } from '../../features/ministries/invitation-landing';

export const metadata: Metadata = {
  title: interfaceMessages.joining.receivedLink,
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function Page() {
  return <InvitationLanding />;
}

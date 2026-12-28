import type { Metadata } from 'next';
import { interfaceMessages } from '@missa/i18n';
import { InvitationLanding } from '../../features/ministries/invitation-landing';
import { linkPreview } from '../../features/public-site/link-preview';

export const metadata: Metadata = {
  openGraph: linkPreview('/invite'),
  title: interfaceMessages.joining.receivedLink,
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function Page() {
  return <InvitationLanding />;
}

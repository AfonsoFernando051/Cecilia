import type { Metadata } from 'next';
import { interfaceMessages } from '@missa/i18n';
import { EventInvitationLanding } from '../../features/event-guests/event-invitation-landing';
import { linkPreview } from '../../features/public-site/link-preview';

export const metadata: Metadata = {
  openGraph: linkPreview('/event-invite'),
  title: interfaceMessages.eventInvite.received,
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function Page() {
  return <EventInvitationLanding />;
}

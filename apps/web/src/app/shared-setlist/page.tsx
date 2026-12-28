import { interfaceMessages } from '@missa/i18n';
import type { Metadata } from 'next';
import { SharedSetlistLanding } from '../../features/shared-setlists/shared-setlist-landing';
import { linkPreview } from '../../features/public-site/link-preview';

export const metadata: Metadata = {
  openGraph: linkPreview('/shared-setlist'),
  title: interfaceMessages.sharedSetlist.title,
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function Page() {
  return <SharedSetlistLanding />;
}

import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { AboutPage } from '../../features/public-site/about-page';
import { linkPreview } from '../../features/public-site/link-preview';

export const metadata: Metadata = {
  openGraph: linkPreview('/about'),
  title: { absolute: t.about.searchTitle },
  alternates: { canonical: '/about' },
};

export default function Page() {
  return <AboutPage />;
}

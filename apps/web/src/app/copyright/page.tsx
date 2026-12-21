import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { LegalPage } from '../../features/legal/legal-page';

export const metadata: Metadata = { title: t.legal.copyright.title, robots: { index: false } };

export default function Page() {
  return <LegalPage topic="copyright" />;
}

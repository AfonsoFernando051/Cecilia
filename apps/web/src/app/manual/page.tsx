import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { ManualPage } from '../../features/manual/manual-page';
import { linkPreview } from '../../features/public-site/link-preview';

const { title, intro: description } = t.manual;

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: '/manual' },
  openGraph: { ...linkPreview('/manual'), type: 'article', title, description },
};

export default function Page() {
  return <ManualPage />;
}

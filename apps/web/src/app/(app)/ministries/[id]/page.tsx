import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { MinistryScreen } from '../../../../features/ministries/ministry-screen';

export const metadata: Metadata = { title: t.ministries.one };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MinistryScreen ministryId={id} />;
}

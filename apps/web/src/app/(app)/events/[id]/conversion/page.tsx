import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { ConvertRehearsalScreen } from '../../../../../features/events/rehearsal-conversion-screen';

export const metadata: Metadata = { title: t.events.one };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ConvertRehearsalScreen eventId={id} />;
}

import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { NewVersionScreen } from '../../../../../features/chord-editor/new-version-screen';

export const metadata: Metadata = { title: t.editor.newVersionTitle };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <NewVersionScreen songId={id} />;
}

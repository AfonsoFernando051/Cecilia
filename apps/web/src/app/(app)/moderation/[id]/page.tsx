import type { Metadata } from 'next';
import { ModerationCaseScreen } from '../../../../features/moderation/moderation-case-screen';

export const metadata: Metadata = { title: 'Análise' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ModerationCaseScreen songId={id} />;
}

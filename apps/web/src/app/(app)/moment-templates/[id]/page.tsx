import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { MomentTemplateScreen } from '../../../../features/moment-templates/moment-template-screen';

export const metadata: Metadata = { title: t.momentTemplates.title };

/** `/moment-templates/new` abre um template em branco. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MomentTemplateScreen templateId={id === 'new' ? null : id} />;
}

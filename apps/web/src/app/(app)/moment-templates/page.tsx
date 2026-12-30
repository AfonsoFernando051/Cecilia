import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { MomentTemplatesScreen } from '../../../features/moment-templates/moment-templates-screen';

export const metadata: Metadata = { title: t.momentTemplates.title };

export default function Page() {
  return <MomentTemplatesScreen />;
}

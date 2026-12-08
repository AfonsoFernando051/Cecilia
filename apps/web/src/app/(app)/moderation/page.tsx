import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { ModerationScreen } from '../../../features/moderation/moderation-screen';

export const metadata: Metadata = { title: t.navigation.moderation };

export default function Page() {
  return <ModerationScreen />;
}

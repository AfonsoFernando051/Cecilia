import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { AppearanceScreen } from '../../../../features/profile/profile-subscreens';

export const metadata: Metadata = { title: t.profile.appearance };

export default function Page() {
  return <AppearanceScreen />;
}

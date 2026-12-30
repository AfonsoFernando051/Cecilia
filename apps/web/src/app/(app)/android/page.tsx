import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { AndroidAppScreen } from '../../../features/android-app/android-app-screen';

export const metadata: Metadata = { title: t.navigation.androidApp };

export default function Page() {
  return <AndroidAppScreen />;
}

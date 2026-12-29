import { useApiMode, useMessages, useSession } from '@missa/app-core';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Screen } from '../../ui/screen';
import { LoadingState } from '../../ui/states';
import { Rubric } from '../../ui/text';
import { AppearanceSection } from './appearance-section';
import { DemoTools } from './demo-tools';
import { DeviceReminders } from './device-reminders';
import { FollowCecilia } from './follow-cecilia';
import { LeaveAccount } from './leave-account';
import { MoreSections } from './more-sections';
import { MyMinistries } from './my-ministries';
import { NotificationsSection } from './notifications-section';
import { ProfileHeader } from './profile-header';
import { RecommendCecilia } from './recommend-cecilia';
import { SignInMethods } from './sign-in-methods';

/**
 * Quem é a pessoa, o que as abas não trazem e duas partes: a conta, que a acompanha onde ela
 * entrar, e o que fica só neste aparelho. O fim da tela é para sair ou excluir a conta.
 */
export function ProfileScreen() {
  const t = useMessages();
  const { user } = useSession();
  const demo = useApiMode() === 'demo';
  return (
    <Screen
      title={t.profile.title}
      eyebrow={user ? t.profile.title : undefined}
      header={user ? <ProfileHeader user={user} /> : undefined}
    >
      {!user ? (
        <LoadingState />
      ) : (
        <View style={{ gap: 36 }}>
          <MoreSections />
          <Part title={t.profile.yourAccount}>
            <MyMinistries />
            <SignInMethods email={user.email} />
            <NotificationsSection />
          </Part>
          <Part title={t.profile.thisDevice}>
            <DeviceReminders />
            <AppearanceSection />
            {demo && <DemoTools />}
          </Part>
          <RecommendCecilia />
          <FollowCecilia />
          <LeaveAccount />
        </View>
      )}
    </Screen>
  );
}

function Part({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <View style={{ gap: 14 }}>
      <Rubric>{title}</Rubric>
      <View style={{ gap: 28 }}>{children}</View>
    </View>
  );
}

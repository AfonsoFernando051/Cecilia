'use client';

import { useMessages, useSession } from '@missa/app-core';
import type { ReactNode } from 'react';
import { LoadingState } from '../../components/states';
import { AppearanceSection } from '../appearance/appearance-section';
import { BrowserReminders } from './browser-reminders';
import { LeaveAccount } from './leave-account';
import { MoreSections } from './more-sections';
import { MyMinistries } from './my-ministries';
import { NotificationsSection } from './notifications-section';
import { ProfileHeader } from './profile-header';
import { SignInMethods } from './sign-in-methods';

/**
 * Quem é a pessoa, e duas partes: a conta, que a acompanha onde ela entrar, e o que fica só neste
 * aparelho. O fim da tela é para sair ou excluir a conta.
 */
export function ProfileScreen() {
  const t = useMessages();
  const { user } = useSession();
  if (!user) return <LoadingState />;
  return (
    <div className="grid gap-9">
      <ProfileHeader user={user} />
      <MoreSections />
      <Part title={t.profile.yourAccount}>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(22rem,100%),1fr))] items-start gap-x-6 gap-y-7">
          <MyMinistries />
          <SignInMethods email={user.email} />
          <NotificationsSection />
        </div>
      </Part>
      <Part title={t.profile.thisDevice}>
        <BrowserReminders />
        <AppearanceSection />
      </Part>
      <LeaveAccount />
    </div>
  );
}

interface PartProps {
  readonly title: string;
  readonly children: ReactNode;
}

function Part({ title, children }: PartProps) {
  return (
    <div className="grid min-w-0 gap-3.5">
      <p className="eyebrow">{title}</p>
      {children}
    </div>
  );
}

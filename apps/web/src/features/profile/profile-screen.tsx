'use client';

import { useMessages, useSession } from '@missa/app-core';
import { Bell, ListChecks, Palette } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useId, type ReactNode } from 'react';
import { LoadingState } from '../../components/states';
import { usePalette } from '../appearance/use-palette';
import { FollowCecilia } from '../public-site/follow-cecilia';
import { RecommendCecilia } from '../public-site/recommend-cecilia';
import { LeaveAccount } from './leave-account';
import { LinkRow } from './link-row';
import { MoreSections } from './more-sections';
import { MyMinistries } from './my-ministries';
import { ProfileHeader } from './profile-header';
import { SignInMethods } from './sign-in-methods';

/**
 * Quem é a pessoa e, em grupos, o que ela ajusta: a conta (ministérios e como entra) e, em
 * telas próprias, as notificações e a aparência. O fim da tela é para sair ou excluir a conta.
 */
export function ProfileScreen() {
  const t = useMessages();
  const { user } = useSession();
  if (!user) return <LoadingState />;
  return (
    <div className="grid gap-9">
      <ProfileHeader user={user} />
      <Part title={t.profile.yourAccount}>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(22rem,100%),1fr))] items-start gap-x-6 gap-y-7">
          <MyMinistries />
          <SignInMethods email={user.email} />
        </div>
        <ul aria-label={t.profile.yourLists} className="panel divided overflow-hidden">
          <LinkRow
            href="/moment-templates"
            icon={ListChecks}
            title={t.momentTemplates.title}
            detail={t.profile.momentTemplatesDetail}
          />
        </ul>
      </Part>
      <Part title={t.profile.thisDevice}>
        <Settings />
        <MoreSections />
      </Part>
      <RecommendCecilia labels={t.recommend} />
      <FollowCecilia labels={t.follow} />
      <LeaveAccount />
    </div>
  );
}

/** Notificações e aparência, cada uma na sua tela; a linha diz o que está escolhido. */
function Settings() {
  const t = useMessages();
  const { palette } = usePalette();
  const { theme } = useTheme();
  const themeName = theme === 'light' || theme === 'dark' ? theme : 'system';
  return (
    <ul aria-label={t.profile.settingsList} className="panel divided overflow-hidden">
      <LinkRow
        href="/profile/notifications"
        icon={Bell}
        title={t.notifications.title}
        detail={t.profile.notificationsDetail}
      />
      <LinkRow
        href="/profile/appearance"
        icon={Palette}
        title={t.profile.appearance}
        detail={`${t.profile.palettes[palette]} · ${t.profile.themes[themeName]}`}
      />
    </ul>
  );
}

interface PartProps {
  readonly title: string;
  readonly children: ReactNode;
}

function Part({ title, children }: PartProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid min-w-0 gap-3.5">
      <p id={id} className="eyebrow">
        {title}
      </p>
      {children}
    </section>
  );
}

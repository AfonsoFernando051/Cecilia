'use client';

import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { PageHeader } from '../../components/page-header';
import { LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import { SelectField } from '../../components/ui/field';
import {
  useActiveMinistry,
  useApiMode,
  useFeatures,
  useIsModerator,
  usePreferences,
  useSession,
  useSignOut,
  useMessages,
} from '@missa/app-core';
import { PaletteChoice } from '../appearance/palette-choice';
import { DeleteAccountDialog } from './delete-account-dialog';
import { tunerEnabled } from '../tuner/tuner-enabled';
import { GoogleLinkSection } from './google-link-section';

const SECTIONS = [
  { href: '/calendar', name: 'calendar', area: 'liturgy' },
  { href: '/downloads', name: 'downloads', area: 'downloads' },
  { href: '/plans', name: 'plans', area: 'plans' },
] as const;

const MODERATION_SECTION = {
  href: '/moderation',
  name: 'moderation',
  area: 'moderation',
} as const;

function ThemeChoice() {
  const t = useMessages();
  const { theme, setTheme } = useTheme();
  // O tema só é conhecido no navegador; evita divergência na hidratação.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <SelectField
      label={t.profile.theme}
      value={mounted ? (theme ?? 'system') : 'system'}
      onChange={(e) => setTheme(e.currentTarget.value)}
    >
      <option value="system">{t.profile.themes.system}</option>
      <option value="light">{t.profile.themes.light}</option>
      <option value="dark">{t.profile.themes.dark}</option>
    </SelectField>
  );
}

export function ProfileScreen() {
  const t = useMessages();
  const { user } = useSession();
  const { signOut, pending, error } = useSignOut();
  const { ministries } = useActiveMinistry();
  const preferences = usePreferences();
  const router = useRouter();
  const isModerator = useIsModerator();
  const features = useFeatures();
  const demo = useApiMode() === 'demo';
  const sections = [
    ...[...SECTIONS, ...(isModerator ? [MODERATION_SECTION] : [])]
      .filter((section) => features[section.area])
      .map(({ href, name }) => ({ href, label: t.navigation[name] })),
    // O afinador não depende do servidor: está sempre entre as seções (ADR-033).
    ...(tunerEnabled() ? [{ href: '/tuner', label: t.navigation.tuner }] : []),
  ];

  if (!user) return <LoadingState />;

  const leave = async () => {
    if (await signOut()) router.replace('/sign-in');
  };

  return (
    <>
      <PageHeader title={t.profile.title} />
      <div className="grid max-w-xl gap-6">
        <section className="panel grid gap-1 p-4" aria-label={t.profile.account}>
          <p className="text-lg font-semibold">{user.displayName}</p>
          <p className="text-muted-foreground">{user.email}</p>
          <ul className="mt-2 grid gap-1 text-sm">
            {ministries.map((m) => (
              <li key={m.ministry.id}>
                {m.ministry.kind === 'group'
                  ? `${m.ministry.name} · ${m.roleName}`
                  : m.ministry.name}
              </li>
            ))}
          </ul>
        </section>
        <section className="panel grid gap-4 p-4" aria-labelledby="preferences-title">
          <h2 id="preferences-title">{t.profile.preferences}</h2>
          <ThemeChoice />
          <PaletteChoice />
          {features.setlists && (
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                checked={preferences.showChords}
                onChange={(e) => preferences.setShowChords(e.currentTarget.checked)}
              />
              {t.profile.showChords}
            </label>
          )}
        </section>
        <GoogleLinkSection email={user.email} />
        <nav aria-label={t.profile.moreSections} className="flex flex-wrap gap-2">
          {sections.map((section) => (
            <ButtonLink key={section.href} href={section.href} variant="outline">
              {section.label}
            </ButtonLink>
          ))}
        </nav>
        <section className="grid justify-items-start gap-3 border-t pt-4">
          <Button variant="outline" disabled={pending} onClick={() => void leave()}>
            {t.account.signOut}
          </Button>
          {error && (
            <p role="alert" className="notice notice-danger">
              {error}
            </p>
          )}
          <DeleteAccountDialog />
          {demo && <p className="text-sm text-muted-foreground">{t.account.deletionSimulated}</p>}
        </section>
      </div>
    </>
  );
}

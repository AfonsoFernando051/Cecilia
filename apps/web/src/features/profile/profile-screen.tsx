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
} from '@missa/app-core';
import { PaletteChoice } from '../appearance/palette-choice';
import { DeleteAccountDialog } from './delete-account-dialog';

const SECTIONS = [
  { href: '/calendar', label: 'Calendário', area: 'liturgy' },
  { href: '/downloads', label: 'Downloads', area: 'downloads' },
  { href: '/plans', label: 'Planos', area: 'plans' },
] as const;

const MODERATION_SECTION = { href: '/moderation', label: 'Moderação', area: 'moderation' } as const;

function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  // O tema só é conhecido no navegador; evita divergência na hidratação.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <SelectField
      label="Tema do aplicativo"
      value={mounted ? (theme ?? 'system') : 'system'}
      onChange={(e) => setTheme(e.currentTarget.value)}
    >
      <option value="system">Do sistema</option>
      <option value="light">Claro</option>
      <option value="dark">Escuro</option>
    </SelectField>
  );
}

export function ProfileScreen() {
  const { user } = useSession();
  const { signOut, pending, error } = useSignOut();
  const { ministries } = useActiveMinistry();
  const preferences = usePreferences();
  const router = useRouter();
  const isModerator = useIsModerator();
  const features = useFeatures();
  const demo = useApiMode() === 'demo';
  const sections = [...SECTIONS, ...(isModerator ? [MODERATION_SECTION] : [])].filter(
    (section) => features[section.area],
  );

  if (!user) return <LoadingState />;

  const leave = async () => {
    if (await signOut()) router.replace('/sign-in');
  };

  return (
    <>
      <PageHeader title="Perfil" />
      <div className="grid max-w-xl gap-6">
        <section className="panel grid gap-1 p-4" aria-label="Conta">
          <p className="text-lg font-semibold">{user.displayName}</p>
          <p className="text-muted-foreground">{user.email}</p>
          <ul className="mt-2 grid gap-1 text-sm">
            {ministries.map((m) => (
              <li key={m.ministry.id}>
                {m.ministry.name} · {m.roleName}
              </li>
            ))}
          </ul>
        </section>
        <section className="panel grid gap-4 p-4" aria-labelledby="preferences-title">
          <h2 id="preferences-title">Preferências deste aparelho</h2>
          <ThemeChoice />
          <PaletteChoice />
          {features.setlists && (
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                checked={preferences.showChords}
                onChange={(e) => preferences.setShowChords(e.currentTarget.checked)}
              />
              Mostrar acordes no modo músico
            </label>
          )}
        </section>
        {sections.length > 0 && (
          <nav aria-label="Mais seções" className="flex flex-wrap gap-2">
            {sections.map((section) => (
              <ButtonLink key={section.href} href={section.href} variant="outline">
                {section.label}
              </ButtonLink>
            ))}
          </nav>
        )}
        <section className="grid justify-items-start gap-3 border-t pt-4">
          <Button variant="outline" disabled={pending} onClick={() => void leave()}>
            Sair da conta
          </Button>
          {error && (
            <p role="alert" className="notice notice-danger">
              {error}
            </p>
          )}
          <DeleteAccountDialog />
          {demo && (
            <p className="text-sm text-muted-foreground">
              Na demonstração, a exclusão é simulada: nada é apagado.
            </p>
          )}
        </section>
      </div>
    </>
  );
}

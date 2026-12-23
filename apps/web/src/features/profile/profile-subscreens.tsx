'use client';

import { useMessages } from '@missa/app-core';
import { PageHeader } from '../../components/page-header';
import { PaletteChoice } from '../appearance/palette-choice';
import { ThemeChoice } from '../appearance/theme-choice';
import { BrowserReminders } from './browser-reminders';
import { NotificationsSection } from './notifications-section';

/**
 * As notificações numa tela própria: primeiro se os avisos chegam a este navegador, depois quando
 * cada aviso sai, escolha que vale para a conta. Antes ficavam separadas, em partes diferentes do
 * Perfil.
 */
export function NotificationsScreen() {
  const t = useMessages();
  return (
    <div className="grid max-w-2xl gap-8">
      <PageHeader title={t.notifications.title} />
      <BrowserReminders />
      <NotificationsSection title={t.profile.yourAccount} />
    </div>
  );
}

/** O tema e as cores deste navegador, numa tela própria. */
export function AppearanceScreen() {
  const t = useMessages();
  return (
    <div className="grid max-w-3xl gap-6">
      <PageHeader title={t.profile.appearance} description={t.profile.appearanceNote} />
      <div className="panel grid grid-cols-[repeat(auto-fit,minmax(min(20rem,100%),1fr))] gap-x-8 gap-y-5 p-4">
        <ThemeChoice />
        <PaletteChoice />
      </div>
    </div>
  );
}

'use client';

import { useFeatures, useMessages } from '@missa/app-core';
import { AudioLines, CalendarDays, Download, Metronome, Mic, Search } from 'lucide-react';
import Link from 'next/link';
import { useId } from 'react';
import { tunerEnabled } from '../tuner/tuner-enabled';

export function HomeShortcuts() {
  const t = useMessages();
  const features = useFeatures();
  const headingId = useId();
  const shortcuts = [
    {
      href: '/calendar',
      label: t.calendar.title,
      icon: CalendarDays,
      available: features.liturgy,
    },
    { href: '/songs', label: t.home.searchSongs, icon: Search, available: features.catalog },
    {
      href: '/downloads',
      label: t.navigation.downloads,
      icon: Download,
      available: features.downloads,
    },
    { href: '/tuner', label: t.navigation.tuner, icon: AudioLines, available: tunerEnabled() },
    // Só dependem do navegador: aparecem em qualquer modo.
    { href: '/metronome', label: t.navigation.metronome, icon: Metronome, available: true },
    { href: '/vocal', label: t.warmup.title, icon: Mic, available: true },
  ].filter((shortcut) => shortcut.available);

  return (
    <nav aria-labelledby={headingId} className="grid content-start gap-3">
      <h2 id={headingId}>{t.home.shortcuts}</h2>
      {/* Uma linha só a partir de 640 px, quantos atalhos houver: com quatro colunas fixas, o
          quinto ficava sozinho embaixo. */}
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] xl:grid-cols-1">
        {shortcuts.map(({ href, label, icon: Icon }) => (
          <li key={href} className="grid">
            <Link
              href={href}
              data-home-tour={href === '/songs' ? 'search' : undefined}
              className="panel flex flex-col items-start gap-2 p-3 text-sm font-semibold no-underline hover:bg-accent xl:flex-row xl:items-center xl:gap-3"
            >
              <Icon aria-hidden size={20} strokeWidth={1.75} className="shrink-0 text-primary" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

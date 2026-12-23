'use client';

import { NO_FILTERS, useMessages } from '@missa/app-core';
import { SONG_THEMES, type SongTheme } from '@missa/domain';
import Link from 'next/link';
import { libraryHref } from './library-filters';
import { THEME_ICONS } from './theme-icons';

// As cores litúrgicas têm sentido próprio e não entram aqui: a diferença vem do ícone, do
// destaque da Missa e do tom neutro de Resenha/Fraternidade, que é de fora da liturgia. A Missa
// se destaca pelo contorno e pelo ícone: preenchida, parecia já escolhida.
const SURFACE: Partial<Record<SongTheme, string>> = {
  mass: 'border-2 border-primary bg-card hover:bg-accent',
};
const PLAIN = 'border border-border bg-card hover:bg-accent';
const ICON_TILE: Partial<Record<SongTheme, string>> = {
  mass: 'bg-primary text-primary-foreground',
  fellowship: 'bg-muted text-foreground',
};
const TINTED = 'bg-secondary text-secondary-foreground';

// "Resenha/Fraternidade" quebra na barra, e não no meio de uma palavra. O texto continua um só.
const breakable = (name: string) => name.replace('/', '/\u200B');

export function CategoryGrid() {
  const t = useMessages();
  return (
    <section aria-labelledby="categories-title" className="grid gap-3">
      <h2 id="categories-title">{t.library.exploreByCategory}</h2>
      <ul aria-labelledby="categories-title" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {SONG_THEMES.map((theme) => {
          const Icon = THEME_ICONS[theme];
          return (
            <li key={theme} className={theme === 'mass' ? 'col-span-2 grid' : 'grid'}>
              <Link
                href={libraryHref({ ...NO_FILTERS, theme })}
                aria-label={t.themes[theme]}
                className={`flex min-h-18 min-w-0 items-center gap-3 rounded-2xl p-3 font-semibold no-underline ${SURFACE[theme] ?? PLAIN}`}
              >
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-lg ${ICON_TILE[theme] ?? TINTED}`}
                >
                  <Icon aria-hidden size={22} strokeWidth={1.75} />
                </span>
                <span className="min-w-0 text-sm leading-tight break-words md:text-base">
                  {breakable(t.themes[theme])}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

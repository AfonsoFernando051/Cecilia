'use client';

import type { SongListing } from '@missa/api-client';
import {
  LIBRARY_SELECTION_SIZE,
  NO_FILTERS,
  useLibraryDiscovery,
  useMessages,
} from '@missa/app-core';
import { LITURGICAL_SEASONS, type SongTheme } from '@missa/domain';
import Link from 'next/link';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { CategoryGrid } from './category-grid';
import { libraryHref } from './library-filters';
import { SongListingRow } from './song-listing-row';

/**
 * A entrada de quem explora: categorias, momentos e tempos litúrgicos da missa e seleções do
 * acervo.
 */
export function LibraryHome() {
  const t = useMessages();
  const { mass, adoration, total, moments, isPending, error, retry } = useLibraryDiscovery();

  if (total === 0) {
    return <EmptyState title={t.library.noneTitle} message={t.library.noneMessage} />;
  }
  return (
    <div className="grid gap-8">
      <CategoryGrid />
      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : isPending ? (
        <LoadingState label={t.library.searching} />
      ) : (
        <>
          {moments.length > 0 && (
            <Shortcuts
              id="moments-title"
              title={t.library.massMoments}
              shortcuts={moments.map((moment) => ({
                label: t.moments[moment],
                href: libraryHref({ ...NO_FILTERS, theme: 'mass', moment }),
              }))}
            />
          )}
          {/* Os mesmos tempos que os resultados da Missa oferecem, e só quando há missa. */}
          {(mass?.total ?? 0) > 0 && (
            <Shortcuts
              id="seasons-title"
              title={t.library.massSeasons}
              shortcuts={LITURGICAL_SEASONS.map((season) => ({
                label: t.seasons[season],
                href: libraryHref({ ...NO_FILTERS, theme: 'mass', season }),
              }))}
            />
          )}
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <Selection theme="mass" songs={mass?.items ?? []} />
            <Selection theme="adoration" songs={adoration?.items ?? []} />
          </div>
          {total !== undefined && (
            <ButtonLink
              variant="outline"
              className="justify-self-start"
              href={libraryHref({ ...NO_FILTERS, all: true })}
            >
              {t.library.seeCatalog(total)}
            </ButtonLink>
          )}
        </>
      )}
    </div>
  );
}

interface ShortcutsProps {
  readonly id: string;
  readonly title: string;
  readonly shortcuts: readonly { readonly label: string; readonly href: string }[];
}

/** Atalhos da Missa, por momento ou por tempo litúrgico, que abrem os resultados já filtrados. */
function Shortcuts({ id, title, shortcuts }: ShortcutsProps) {
  return (
    <section aria-labelledby={id} className="grid gap-3">
      <h2 id={id}>{title}</h2>
      <ul aria-labelledby={id} className="flex flex-wrap gap-2">
        {shortcuts.map(({ label, href }) => (
          <li key={href}>
            <ButtonLink variant="outline" href={href}>
              {label}
            </ButtonLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** As primeiras em ordem alfabética, que é a ordem da busca; some quando não há nenhuma. */
function Selection({ theme, songs }: { theme: SongTheme; songs: readonly SongListing[] }) {
  const t = useMessages();
  if (songs.length === 0) return null;
  const name = t.themes[theme];
  const titleId = `selection-${theme}`;
  return (
    <section aria-labelledby={`${titleId}-heading`} className="grid gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={`${titleId}-heading`}>{name}</h2>
        <Link
          href={libraryHref({ ...NO_FILTERS, theme })}
          aria-label={t.library.seeAllOf(name)}
          className="inline-flex min-h-11 items-center font-semibold text-primary"
        >
          {t.library.seeAll}
        </Link>
      </div>
      <ul aria-label={t.library.songsOf(name)} className="panel divided px-4">
        {songs.slice(0, LIBRARY_SELECTION_SIZE).map((song) => (
          <SongListingRow key={song.id} song={song} library={libraryHref(NO_FILTERS)} />
        ))}
      </ul>
    </section>
  );
}

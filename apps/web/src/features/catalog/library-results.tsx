'use client';

import { queryKeys } from '@missa/api-client';
import { useApi, useMessages } from '@missa/app-core';
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  SONG_THEMES,
  type LiturgicalMoment,
  type LiturgicalSeason,
} from '@missa/domain';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { changeFilters, libraryHref, NO_FILTERS, type LibraryFilters } from './library-filters';
import { fromLibrary } from './library-location';
import { FilterGroup } from './filter-group';
import { SongListingRow } from './song-listing-row';
import { THEME_ICONS } from './theme-icons';
import { useMassMoments } from './use-discovery';

const PAGE_SIZE = 10;
const ARTIST_LIMIT = 5;

export type Navigate = (filters: LibraryFilters, mode: 'push' | 'replace') => void;

interface ResultsProps {
  readonly filters: LibraryFilters;
  readonly navigate: Navigate;
}

export function LibraryResults({ filters, navigate }: ResultsProps) {
  const t = useMessages();
  const api = useApi();
  const { query, theme, moment, season, page } = filters;
  const input = {
    query: query.trim(),
    page,
    pageSize: PAGE_SIZE,
    ...(moment ? { moment } : {}),
    ...(season ? { season } : {}),
    ...(theme ? { theme } : {}),
  };
  const results = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    placeholderData: keepPreviousData,
  });
  const totalPages = Math.max(1, Math.ceil((results.data?.total ?? 0) / PAGE_SIZE));
  // Quem busca por um nome acha também o artista, com a lista das suas músicas.
  const artistSearch = { query: query.trim(), page: 1, pageSize: ARTIST_LIMIT };
  const artists = useQuery({
    queryKey: queryKeys.artists(artistSearch),
    queryFn: () => api.songs.artists(artistSearch),
    enabled: artistSearch.query !== '',
    placeholderData: keepPreviousData,
  });
  const foundArtists = artistSearch.query === '' ? [] : (artists.data?.items ?? []);

  // Um endereço antigo pode pedir uma página que o acervo já não tem.
  const pastTheEnd =
    !results.isPlaceholderData && (results.data?.total ?? 0) > 0 && page > totalPages;
  useEffect(() => {
    if (pastTheEnd) navigate({ ...filters, page: totalPages }, 'replace');
  }, [pastTheEnd, totalPages, filters, navigate]);

  const here = libraryHref(filters);
  const change = (next: Partial<LibraryFilters>) =>
    navigate(changeFilters(filters, next), 'replace');

  return (
    <div className="grid gap-6">
      <ResultFilters filters={filters} change={change} />
      <section aria-labelledby="results-title" className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="results-title">
            {query.trim() || theme ? t.library.resultsTitle : t.library.allSongs}
          </h2>
          <div className="flex flex-wrap items-center gap-1">
            <p aria-live="polite" className="text-sm text-muted-foreground">
              {results.data && !results.isPlaceholderData
                ? t.library.found(results.data.total)
                : ''}
            </p>
            <ClearFilters filters={filters} navigate={navigate} />
          </div>
        </div>
        <SearchFilter filters={filters} navigate={navigate} />

        {results.isPending && <LoadingState label={t.library.searching} />}
        {results.isError && (
          <ErrorState error={results.error} onRetry={() => void results.refetch()} />
        )}
        {foundArtists.length > 0 && (
          <ul aria-label={t.library.artists} className="panel divided px-4">
            {foundArtists.map((artist) => (
              <li key={artist.id}>
                <Link
                  href={fromLibrary(`/artists/${encodeURIComponent(artist.id)}`, here)}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-3 no-underline"
                >
                  <span className="font-semibold">{artist.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {t.artist.songCount(artist.songCount)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {results.data?.total === 0 && foundArtists.length === 0 && (
          <EmptyState title={t.library.noneTitle} message={t.library.noneMessage} />
        )}
        {results.data && results.data.items.length > 0 && (
          <>
            <ul aria-label={t.library.results} className="panel divided px-4">
              {results.data.items.map((song) => (
                <SongListingRow key={song.id} song={song} library={here} />
              ))}
            </ul>
            {totalPages > 1 && (
              <nav
                aria-label={t.library.pages}
                className="flex flex-wrap items-center justify-between gap-3"
              >
                <Button
                  variant="outline"
                  disabled={page === 1}
                  onClick={() => navigate({ ...filters, page: page - 1 }, 'push')}
                >
                  {t.library.previousPage}
                </Button>
                <span aria-live="polite" className="text-sm text-muted-foreground">
                  {t.library.pageOf(page, totalPages)}
                </span>
                <Button
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => navigate({ ...filters, page: page + 1 }, 'push')}
                >
                  {t.library.nextPage}
                </Button>
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
}

interface ResultFiltersProps {
  readonly filters: LibraryFilters;
  readonly change: (next: Partial<LibraryFilters>) => void;
}

/**
 * Os filtros continuam como os botões do início da Biblioteca, e não viram lista de opções: a
 * categoria com os mesmos ícones e, na Missa, o momento e o tempo litúrgico (BR23).
 */
function ResultFilters({ filters, change }: ResultFiltersProps) {
  const t = useMessages();
  const themes = SONG_THEMES.map((value) => ({
    value,
    label: t.themes[value],
    icon: THEME_ICONS[value],
    neutral: value === 'fellowship',
  }));
  return (
    <div className="grid gap-5">
      <FilterGroup
        label={t.library.theme}
        options={themes}
        selected={filters.theme}
        onSelect={(theme) => change({ theme })}
      />
      {filters.theme === 'mass' && (
        <MassFilters moment={filters.moment} season={filters.season} change={change} />
      )}
    </div>
  );
}

interface MassFiltersProps {
  readonly moment: LiturgicalMoment | '';
  readonly season: LiturgicalSeason | '';
  readonly change: (next: Partial<LibraryFilters>) => void;
}

function MassFilters({ moment, season, change }: MassFiltersProps) {
  const t = useMessages();
  const { moments } = useMassMoments();
  // Como no início, só os momentos com música; o que o endereço pede aparece, para ser desfeito.
  const shown = LITURGICAL_MOMENTS.filter((value) => moments.includes(value) || value === moment);
  return (
    <>
      {shown.length > 0 && (
        <FilterGroup
          label={t.library.moment}
          options={shown.map((value) => ({ value, label: t.moments[value] }))}
          selected={moment}
          onSelect={(next) => change({ moment: next })}
        />
      )}
      <FilterGroup
        label={t.library.season}
        options={LITURGICAL_SEASONS.map((value) => ({ value, label: t.seasons[value] }))}
        selected={season}
        onSelect={(next) => change({ season: next })}
      />
    </>
  );
}

/** A busca é o único filtro que não aparece num botão marcado. */
function SearchFilter({ filters, navigate }: ResultsProps) {
  const t = useMessages();
  const query = filters.query.trim();
  if (!query) return null;
  const label = t.library.searchFilter(query);
  return (
    <ul aria-label={t.library.activeFilters} className="flex flex-wrap gap-2">
      <li>
        <Button
          variant="secondary"
          size="sm"
          aria-label={t.library.removeFilter(label)}
          onClick={() => navigate(changeFilters(filters, { query: '' }), 'replace')}
        >
          {label}
          <X aria-hidden />
        </Button>
      </li>
    </ul>
  );
}

function ClearFilters({ filters, navigate }: ResultsProps) {
  const t = useMessages();
  const { query, theme, moment, season } = filters;
  const filtered = Boolean(query.trim() || theme || moment || season);
  return (
    <Button variant="ghost" size="sm" onClick={() => navigate(NO_FILTERS, 'push')}>
      {filtered ? t.library.clearFilters : t.library.backToDiscovery}
    </Button>
  );
}

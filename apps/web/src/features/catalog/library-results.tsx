'use client';

import { queryKeys } from '@missa/api-client';
import { useApi, useMessages } from '@missa/app-core';
import { LITURGICAL_MOMENTS, LITURGICAL_SEASONS, SONG_THEMES } from '@missa/domain';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { SelectField } from '../../components/ui/field';
import { changeFilters, libraryHref, NO_FILTERS, type LibraryFilters } from './library-filters';
import { fromLibrary } from './library-location';
import { SongListingRow } from './song-listing-row';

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
    <section aria-labelledby="results-title" className="grid gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="results-title">
          {query.trim() || theme ? t.library.resultsTitle : t.library.allSongs}
        </h2>
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {results.data && !results.isPlaceholderData ? t.library.found(results.data.total) : ''}
        </p>
      </div>

      <div className={`grid gap-3 ${theme === 'mass' ? 'md:grid-cols-3' : 'md:max-w-xs'}`}>
        <SelectField
          label={t.library.theme}
          value={theme}
          onChange={(e) => change({ theme: e.currentTarget.value as LibraryFilters['theme'] })}
        >
          <option value="">{t.library.allThemes}</option>
          {SONG_THEMES.map((value) => (
            <option key={value} value={value}>
              {t.themes[value]}
            </option>
          ))}
        </SelectField>
        {theme === 'mass' && (
          <>
            <SelectField
              label={t.library.moment}
              value={moment}
              onChange={(e) =>
                change({ moment: e.currentTarget.value as LibraryFilters['moment'] })
              }
            >
              <option value="">{t.library.all}</option>
              {LITURGICAL_MOMENTS.map((value) => (
                <option key={value} value={value}>
                  {t.moments[value]}
                </option>
              ))}
            </SelectField>
            <SelectField
              label={t.library.season}
              value={season}
              onChange={(e) =>
                change({ season: e.currentTarget.value as LibraryFilters['season'] })
              }
            >
              <option value="">{t.library.all}</option>
              {LITURGICAL_SEASONS.map((value) => (
                <option key={value} value={value}>
                  {t.seasons[value]}
                </option>
              ))}
            </SelectField>
          </>
        )}
      </div>

      <ActiveFilters filters={filters} navigate={navigate} />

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
  );
}

function ActiveFilters({ filters, navigate }: ResultsProps) {
  const t = useMessages();
  const { query, theme, moment, season } = filters;
  const chips = [
    query.trim() && { label: t.library.searchFilter(query.trim()), clear: { query: '' } },
    theme && { label: t.themes[theme], clear: { theme: '' as const } },
    moment && { label: t.moments[moment], clear: { moment: '' as const } },
    season && { label: t.seasons[season], clear: { season: '' as const } },
  ].filter((chip) => !!chip);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.length > 0 && (
        <ul aria-label={t.library.activeFilters} className="flex flex-wrap gap-2">
          {chips.map(({ label, clear }) => (
            <li key={label}>
              <Button
                variant="secondary"
                size="sm"
                aria-label={t.library.removeFilter(label)}
                onClick={() => navigate(changeFilters(filters, clear), 'replace')}
              >
                {label}
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Button variant="ghost" size="sm" onClick={() => navigate(NO_FILTERS, 'push')}>
        {chips.length > 0 ? t.library.clearFilters : t.library.backToDiscovery}
      </Button>
    </div>
  );
}

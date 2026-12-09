'use client';

import { queryKeys, type SongSearchInput } from '@missa/api-client';
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  SONG_THEMES,
  type LiturgicalMoment,
  type LiturgicalSeason,
  type SongTheme,
} from '@missa/domain';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import { SelectField, TextField } from '../../components/ui/field';
import { useApi, useApiMode, useMessages } from '@missa/app-core';

const PAGE_SIZE = 10;
const ARTIST_LIMIT = 5;

interface Filters {
  query: string;
  moment: LiturgicalMoment | '';
  season: LiturgicalSeason | '';
  theme: SongTheme | '';
}

const EMPTY_FILTERS: Filters = { query: '', moment: '', season: '', theme: '' };

function toSearch({ query, moment, season, theme }: Filters, page: number): SongSearchInput {
  return {
    query,
    page,
    pageSize: PAGE_SIZE,
    ...(moment ? { moment } : {}),
    ...(season ? { season } : {}),
    ...(theme ? { theme } : {}),
  };
}

/** Biblioteca pública de cifras publicadas (RF05, RF06). */
export function LibraryScreen() {
  const t = useMessages();
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const input = toSearch(filters, page);
  const results = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    placeholderData: keepPreviousData,
  });
  const totalPages = Math.max(1, Math.ceil((results.data?.total ?? 0) / PAGE_SIZE));
  // Quem busca por um nome acha também o artista, com a lista das suas músicas.
  const artistSearch = { query: filters.query.trim(), page: 1, pageSize: ARTIST_LIMIT };
  const artists = useQuery({
    queryKey: queryKeys.artists(artistSearch),
    queryFn: () => api.songs.artists(artistSearch),
    enabled: artistSearch.query !== '',
    placeholderData: keepPreviousData,
  });
  const foundArtists = artistSearch.query === '' ? [] : (artists.data?.items ?? []);

  const change = (next: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...next }));
    setPage(1);
  };
  // Momento e tempo litúrgico só existem na missa: ao sair dela, deixam de filtrar.
  const isMass = filters.theme === 'mass';
  const changeTheme = (theme: Filters['theme']) =>
    change({ theme, ...(theme === 'mass' ? {} : { moment: '', season: '' }) });

  return (
    <>
      <PageHeader
        title={t.navigation.library}
        description={<p>{demo ? t.library.demoDescription : t.library.description}</p>}
        actions={<ButtonLink href="/songs/new">{t.library.contribute}</ButtonLink>}
      />
      <div
        className={`mb-4 grid gap-3 ${isMass ? 'md:grid-cols-[2fr_1fr_1fr_1fr]' : 'md:grid-cols-[2fr_1fr]'}`}
      >
        <TextField
          label={t.library.search}
          type="search"
          value={filters.query}
          onChange={(e) => change({ query: e.currentTarget.value })}
        />
        <SelectField
          label={t.library.theme}
          value={filters.theme}
          onChange={(e) => changeTheme(e.currentTarget.value as Filters['theme'])}
        >
          <option value="">{t.library.allThemes}</option>
          {SONG_THEMES.map((theme) => (
            <option key={theme} value={theme}>
              {t.themes[theme]}
            </option>
          ))}
        </SelectField>
        {isMass && (
          <>
            <SelectField
              label={t.library.moment}
              value={filters.moment}
              onChange={(e) => change({ moment: e.currentTarget.value as Filters['moment'] })}
            >
              <option value="">{t.library.all}</option>
              {LITURGICAL_MOMENTS.map((moment) => (
                <option key={moment} value={moment}>
                  {t.moments[moment]}
                </option>
              ))}
            </SelectField>
            <SelectField
              label={t.library.season}
              value={filters.season}
              onChange={(e) => change({ season: e.currentTarget.value as Filters['season'] })}
            >
              <option value="">{t.library.all}</option>
              {LITURGICAL_SEASONS.map((season) => (
                <option key={season} value={season}>
                  {t.seasons[season]}
                </option>
              ))}
            </SelectField>
          </>
        )}
      </div>
      {results.isPending && <LoadingState label={t.library.searching} />}
      {results.isError && (
        <ErrorState error={results.error} onRetry={() => void results.refetch()} />
      )}
      {foundArtists.length > 0 && (
        <ul aria-label={t.library.artists} className="panel divided mb-4 px-4">
          {foundArtists.map((artist) => (
            <li key={artist.name}>
              <Link
                href={`/artists/${encodeURIComponent(artist.name)}`}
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
      {results.data && results.data.total > 0 && (
        <>
          <ul aria-label={t.library.results} className="panel divided px-4">
            {results.data.items.map((song) => (
              <li key={song.id}>
                <Link href={`/songs/${song.id}`} className="grid gap-0.5 py-3 no-underline">
                  <span className="font-semibold">{song.title}</span>
                  <span className="text-sm text-muted-foreground">{song.artist}</span>
                  {(song.tags.moments.length > 0 || song.tags.themes.length > 0) && (
                    <span className="rubric">
                      {[
                        ...song.tags.moments.map((moment) => t.moments[moment]),
                        ...song.tags.themes.map((theme) => t.themes[theme]),
                      ].join(' · ')}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
          <nav
            aria-label={t.library.pages}
            className="mt-4 flex flex-wrap items-center justify-between gap-3"
          >
            <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
              {t.library.previousPage}
            </Button>
            <span aria-live="polite" className="text-sm text-muted-foreground">
              {t.library.pageOf(page, totalPages)}
            </span>
            <Button
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              {t.library.nextPage}
            </Button>
          </nav>
        </>
      )}
    </>
  );
}

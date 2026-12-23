'use client';

import {
  changeFilters,
  isFiltered,
  NO_FILTERS,
  SEARCH_IN,
  useLibraryResults,
  useMassMoments,
  useMessages,
  type LibraryFilters,
  type SearchIn,
} from '@missa/app-core';
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  SONG_THEMES,
  type ArtistSummary,
  type LiturgicalMoment,
  type LiturgicalSeason,
} from '@missa/domain';
import { MicVocal, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { libraryHref } from './library-filters';
import { fromLibrary } from './library-location';
import { FilterGroup } from './filter-group';
import { SongListingRow } from './song-listing-row';
import { THEME_ICONS } from './theme-icons';

export type Navigate = (filters: LibraryFilters, mode: 'push' | 'replace') => void;

interface ResultsProps {
  readonly filters: LibraryFilters;
  readonly navigate: Navigate;
}

export function LibraryResults({ filters, navigate }: ResultsProps) {
  const t = useMessages();
  const { query, theme, page } = filters;
  const searching = query.trim() !== '';
  // Sem texto buscado não há artista: aí a escolha entre músicas e artistas não aparece.
  const scope: SearchIn = searching ? filters.searchIn : 'all';
  const found = useLibraryResults(filters);
  const { results, artists, artistTotal, totalPages, pastTheEnd } = found;
  useEffect(() => {
    if (pastTheEnd) navigate({ ...filters, page: totalPages }, 'replace');
  }, [pastTheEnd, totalPages, filters, navigate]);

  const here = libraryHref(filters);
  const change = (next: Partial<LibraryFilters>) =>
    navigate(changeFilters(filters, next), 'replace');
  const songTotal = results.data && !results.isPlaceholderData ? results.data.total : null;
  const songs = results.data?.items ?? [];
  // Em "Tudo", os dois aparecem com títulos próprios, artistas primeiro.
  const bothShown = scope === 'all' && artists.length > 0;

  return (
    <div className="grid gap-6">
      {/* A categoria é das músicas: some enquanto só os artistas estão à vista. */}
      {scope !== 'artists' && <ResultFilters filters={filters} change={change} />}
      <section aria-labelledby="results-title" className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="results-title">
            {searching || theme ? t.library.resultsTitle : t.library.allSongs}
          </h2>
          <div className="flex flex-wrap items-center gap-1">
            <p aria-live="polite" className="text-sm text-muted-foreground">
              {scope === 'artists'
                ? t.library.artistsFound(artistTotal)
                : songTotal !== null
                  ? t.library.found(songTotal)
                  : ''}
            </p>
            <ClearFilters filters={filters} navigate={navigate} />
          </div>
        </div>
        <SearchFilter filters={filters} navigate={navigate} />
        {searching && (
          <SearchInChoice
            selected={scope}
            songTotal={songTotal}
            artistTotal={artistTotal}
            onSelect={(searchIn) => navigate(changeFilters(filters, { searchIn }), 'replace')}
          />
        )}

        {scope === 'artists' ? (
          <>
            {found.artistsPending && <LoadingState label={t.library.searching} />}
            {found.artistsError !== null && (
              <ErrorState error={found.artistsError} onRetry={found.retryArtists} />
            )}
            {!found.artistsPending && found.artistsError === null && artistTotal === 0 && (
              <EmptyState title={t.library.noArtistsTitle} message={t.library.noArtistsMessage} />
            )}
            {artists.length > 0 && <ArtistList artists={artists} library={here} />}
          </>
        ) : (
          <>
            {results.isPending && <LoadingState label={t.library.searching} />}
            {results.isError && (
              <ErrorState error={results.error} onRetry={() => void results.refetch()} />
            )}
            {bothShown && (
              <section aria-labelledby="artists-title" className="grid gap-2">
                <h3 id="artists-title">{t.library.artists}</h3>
                <ArtistList artists={artists} library={here} />
                {artistTotal > artists.length && (
                  <Button
                    variant="link"
                    className="justify-self-start"
                    onClick={() =>
                      navigate(changeFilters(filters, { searchIn: 'artists' }), 'replace')
                    }
                  >
                    {t.library.seeAllArtists(artistTotal)}
                  </Button>
                )}
              </section>
            )}
            {results.data?.total === 0 && (scope === 'songs' || artists.length === 0) && (
              <EmptyState title={t.library.noneTitle} message={t.library.noneMessage} />
            )}
            {songs.length > 0 && (
              <section
                aria-labelledby={bothShown ? 'songs-title' : undefined}
                className="grid gap-2"
              >
                {bothShown && <h3 id="songs-title">{t.library.results}</h3>}
                <ul aria-label={t.library.results} className="panel divided px-4">
                  {songs.map((song) => (
                    <SongListingRow key={song.id} song={song} library={here} />
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
        {totalPages > 1 && (scope === 'artists' ? artists.length > 0 : songs.length > 0) && (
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
      </section>
    </div>
  );
}

function ArtistList({ artists, library }: { artists: readonly ArtistSummary[]; library: string }) {
  const t = useMessages();
  return (
    <ul aria-label={t.library.artists} className="panel divided px-4">
      {artists.map((artist) => (
        <li key={artist.id}>
          <Link
            href={fromLibrary(`/artists/${encodeURIComponent(artist.id)}`, library)}
            className="flex flex-wrap items-center justify-between gap-2 py-3 no-underline"
          >
            <span className="flex items-center gap-3 font-semibold">
              <span aria-hidden className="artist-mark">
                <MicVocal size={18} strokeWidth={1.75} />
              </span>
              {artist.name}
            </span>
            <span className="text-sm text-muted-foreground">
              {t.artist.songCount(artist.songCount)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * O que a busca mostra: músicas e artistas juntos, ou só um dos dois. Cada opção traz o total,
 * para a pessoa saber onde está o que procura antes de escolher.
 */
function SearchInChoice({
  selected,
  songTotal,
  artistTotal,
  onSelect,
}: {
  selected: SearchIn;
  songTotal: number | null;
  artistTotal: number;
  onSelect: (searchIn: SearchIn) => void;
}) {
  const t = useMessages().library.searchIn;
  const counts: Record<SearchIn, number | null> = {
    all: null,
    songs: songTotal,
    artists: artistTotal,
  };
  return (
    <div role="group" aria-label={t.label} className="segmented">
      {SEARCH_IN.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === selected}
          onClick={() => onSelect(option)}
        >
          {t[option]}
          {counts[option] !== null && (
            <>
              {' '}
              <span className="segmented-count">{counts[option]?.toLocaleString('pt-BR')}</span>
            </>
          )}
        </button>
      ))}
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
  return (
    <Button variant="ghost" size="sm" onClick={() => navigate(NO_FILTERS, 'push')}>
      {isFiltered(filters) ? t.library.clearFilters : t.library.backToDiscovery}
    </Button>
  );
}

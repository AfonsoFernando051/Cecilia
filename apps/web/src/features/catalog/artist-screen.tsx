'use client';

import { isApiError, type SongListing } from '@missa/api-client';
import {
  changeFilters,
  isFiltered,
  NO_FILTERS,
  useArtistSongs,
  useMessages,
  type LibraryFilters,
} from '@missa/app-core';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect } from 'react';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import { artistHref, parseLibraryFilters } from './library-filters';
import { fromLibrary, useLibraryBack } from './library-location';
import type { Navigate } from './library-results';
import { LibrarySearch } from './library-search';
import { SongFilters } from './song-filters';

/**
 * As músicas publicadas de um artista (RF06), com a busca e os filtros da Biblioteca. Como nela,
 * o endereço os guarda: quem volta da música cai no mesmo ponto.
 */
export function ArtistScreen({ artistId }: { artistId: string }) {
  const t = useMessages();
  const library = useLibraryBack();
  const params = useSearchParams();
  const back = params.get('back');
  const filters = parseLibraryFilters(params);
  const { artist, results, totalPages, pastTheEnd } = useArtistSongs(artistId, filters);
  const navigate = useCallback<Navigate>(
    (next, mode) => {
      const href = artistHref(artistId, next, back);
      window.history[mode === 'push' ? 'pushState' : 'replaceState'](null, '', href);
    },
    [artistId, back],
  );
  const change = (next: Partial<LibraryFilters>) =>
    navigate(changeFilters(filters, next), 'replace');
  useEffect(() => {
    if (pastTheEnd) navigate({ ...filters, page: totalPages }, 'replace');
  }, [pastTheEnd, totalPages, filters, navigate]);

  if (artist.isPending) return <LoadingState label={t.artist.loading} />;
  if (artist.isError) {
    if (isApiError(artist.error) && artist.error.kind === 'not_found') {
      return (
        <>
          <PageHeader title={t.artist.title} />
          <EmptyState title={t.artist.notFoundTitle} message={t.artist.notFoundMessage} />
          <ButtonLink variant="outline" href={library}>
            {t.artist.backToLibrary}
          </ButtonLink>
        </>
      );
    }
    return <ErrorState error={artist.error} onRetry={() => void artist.refetch()} />;
  }

  const filtered = isFiltered(filters);
  const songs = results.data?.items ?? [];
  return (
    <>
      <PageHeader
        eyebrow={t.artist.title}
        title={artist.data.name}
        description={<p>{t.artist.songCount(artist.data.songCount)}</p>}
        actions={
          <ButtonLink variant="outline" href={library}>
            {t.artist.backToLibrary}
          </ButtonLink>
        }
      />
      {/* Com uma música só, não há o que filtrar; o filtro do endereço aparece, para ser desfeito. */}
      {(artist.data.songCount > 1 || filtered) && (
        <div className="mb-6">
          <LibrarySearch
            label={t.artist.search}
            query={filters.query}
            onSearch={(query) => change({ query })}
          />
          <SongFilters filters={filters} change={change} />
        </div>
      )}
      <div className="grid gap-4">
        {filtered && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p aria-live="polite" className="text-sm text-muted-foreground">
              {results.data && !results.isPlaceholderData
                ? t.library.found(results.data.total)
                : ''}
            </p>
            <Button variant="ghost" size="sm" onClick={() => navigate(NO_FILTERS, 'push')}>
              {t.library.clearFilters}
            </Button>
          </div>
        )}
        {results.isPending && <LoadingState label={t.library.searching} />}
        {results.isError && (
          <ErrorState error={results.error} onRetry={() => void results.refetch()} />
        )}
        {results.data?.total === 0 && (
          <EmptyState title={t.library.noneTitle} message={t.artist.noneMessage} />
        )}
        {songs.length > 0 && <ArtistSongs songs={songs} library={library} />}
        {totalPages > 1 && (
          <nav
            aria-label={t.library.pages}
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <Button
              variant="outline"
              disabled={filters.page === 1}
              onClick={() => navigate({ ...filters, page: filters.page - 1 }, 'push')}
            >
              {t.library.previousPage}
            </Button>
            <span aria-live="polite" className="text-sm text-muted-foreground">
              {t.library.pageOf(filters.page, totalPages)}
            </span>
            <Button
              variant="outline"
              disabled={filters.page >= totalPages}
              onClick={() => navigate({ ...filters, page: filters.page + 1 }, 'push')}
            >
              {t.library.nextPage}
            </Button>
          </nav>
        )}
      </div>
    </>
  );
}

function ArtistSongs({ songs, library }: { songs: readonly SongListing[]; library: string }) {
  const t = useMessages();
  return (
    <ul aria-label={t.artist.songs} className="panel divided px-4">
      {songs.map((song) => (
        <li key={song.id}>
          <Link
            href={fromLibrary(`/songs/${song.id}`, library)}
            className="grid gap-0.5 py-3 no-underline"
          >
            <span className="font-semibold">{song.title}</span>
            {song.tags.moments.length > 0 && (
              <span className="rubric">
                {song.tags.moments.map((moment) => t.moments[moment]).join(' · ')}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

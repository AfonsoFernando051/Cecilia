import { isApiError } from '@missa/api-client';
import {
  changeFilters,
  isFiltered,
  NO_FILTERS,
  useArtistSongs,
  useMessages,
  type LibraryFilters,
} from '@missa/app-core';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button } from '../../ui/button';
import { ListRow } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Muted } from '../../ui/text';
import { LibrarySearch } from './library-search';
import { SongFilters } from './song-filters';

/**
 * As músicas publicadas de um artista (RF06), com a busca e os filtros da Biblioteca. Eles ficam
 * na tela: quem volta da música cai no mesmo ponto.
 */
export function ArtistScreen({ artistId }: { artistId: string }) {
  const t = useMessages();
  const router = useRouter();
  const [filters, setFilters] = useState<LibraryFilters>(NO_FILTERS);
  const { artist, results, totalPages, pastTheEnd } = useArtistSongs(artistId, filters);
  const { page } = filters;
  const change = useCallback(
    (next: Partial<LibraryFilters>) => setFilters((current) => changeFilters(current, next)),
    [],
  );
  const search = useCallback((query: string) => change({ query }), [change]);
  // O acervo diminuiu desde que a página foi aberta: fica na última que ainda existe.
  useEffect(() => {
    if (pastTheEnd) setFilters((current) => ({ ...current, page: totalPages }));
  }, [pastTheEnd, totalPages]);
  const filtered = isFiltered(filters);
  const notFound = artist.isError && isApiError(artist.error) && artist.error.kind === 'not_found';

  return (
    <Screen title={artist.data?.name ?? t.artist.title} eyebrow={t.artist.title} back>
      {(artist.isPending || (artist.isSuccess && results.isPending)) && (
        <LoadingState label={t.artist.loading} />
      )}
      {notFound && <EmptyState title={t.artist.notFoundTitle} message={t.artist.notFoundMessage} />}
      {artist.isError && !notFound && (
        <ErrorState error={artist.error} onRetry={() => void artist.refetch()} />
      )}
      {artist.data && <Muted>{t.artist.songCount(artist.data.songCount)}</Muted>}
      {/* Com uma música só, não há o que filtrar. */}
      {artist.data && artist.data.songCount > 1 && (
        <>
          <LibrarySearch label={t.artist.search} query={filters.query} onSearch={search} />
          <SongFilters filters={filters} change={change} />
        </>
      )}
      {filtered && (
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Muted accessibilityLiveRegion="polite">
            {results.data && !results.isPlaceholderData ? t.library.found(results.data.total) : ''}
          </Muted>
          <Button
            label={t.library.clearFilters}
            variant="ghost"
            onPress={() => setFilters(NO_FILTERS)}
          />
        </View>
      )}
      {results.isError && (
        <ErrorState error={results.error} onRetry={() => void results.refetch()} />
      )}
      {results.data?.total === 0 && (
        <EmptyState title={t.library.noneTitle} message={t.artist.noneMessage} />
      )}
      {results.data?.items.map((song) => (
        <ListRow
          key={song.id}
          title={song.title}
          subtitle={song.tags.moments.map((moment) => t.moments[moment]).join(', ')}
          onPress={() => router.push(`/songs/${song.id}`)}
        />
      ))}
      {totalPages > 1 && (
        <>
          <Muted>{t.library.pageOf(page, totalPages)}</Muted>
          <Button
            label={t.library.previousPage}
            variant="outline"
            disabled={page === 1}
            onPress={() => setFilters({ ...filters, page: page - 1 })}
          />
          <Button
            label={t.library.nextPage}
            variant="outline"
            disabled={page >= totalPages}
            onPress={() => setFilters({ ...filters, page: page + 1 })}
          />
        </>
      )}
    </Screen>
  );
}

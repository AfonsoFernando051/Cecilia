import { isApiError, queryKeys, type SongSearchInput } from '@missa/api-client';
import { useApi, useMessages } from '@missa/app-core';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { ListRow } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Muted } from '../../ui/text';

const PAGE_SIZE = 10;

/** As músicas publicadas de um artista (RF06). */
export function ArtistScreen({ artistId }: { artistId: string }) {
  const t = useMessages();
  const api = useApi();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const artist = useQuery({
    queryKey: queryKeys.artist(artistId),
    queryFn: () => api.songs.artist(artistId),
  });
  const input: SongSearchInput = { query: '', artistId, page, pageSize: PAGE_SIZE };
  const results = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    placeholderData: keepPreviousData,
    enabled: artist.isSuccess,
  });
  const total = results.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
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
      {results.isError && (
        <ErrorState error={results.error} onRetry={() => void results.refetch()} />
      )}
      {artist.data && <Muted>{t.artist.songCount(artist.data.songCount)}</Muted>}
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
            onPress={() => setPage(page - 1)}
          />
          <Button
            label={t.library.nextPage}
            variant="outline"
            disabled={page >= totalPages}
            onPress={() => setPage(page + 1)}
          />
        </>
      )}
    </Screen>
  );
}

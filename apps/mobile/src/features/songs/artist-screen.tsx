import { queryKeys, type SongSearchInput } from '@missa/api-client';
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
export function ArtistScreen({ name }: { name: string }) {
  const t = useMessages();
  const api = useApi();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const input: SongSearchInput = { query: '', artist: name, page, pageSize: PAGE_SIZE };
  const results = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    placeholderData: keepPreviousData,
  });
  const total = results.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <Screen title={name} eyebrow={t.artist.title} back>
      {results.isPending && <LoadingState label={t.artist.loading} />}
      {results.isError && (
        <ErrorState error={results.error} onRetry={() => void results.refetch()} />
      )}
      {results.data && total === 0 && (
        <EmptyState title={t.artist.notFoundTitle} message={t.artist.notFoundMessage} />
      )}
      {total > 0 && <Muted>{t.artist.songCount(total)}</Muted>}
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

'use client';

import { queryKeys, type SongSearchInput } from '@missa/api-client';
import { useApi, useMessages } from '@missa/app-core';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';

const PAGE_SIZE = 10;

/** As músicas publicadas de um artista (RF06). */
export function ArtistScreen({ name }: { name: string }) {
  const t = useMessages();
  const api = useApi();
  const [page, setPage] = useState(1);
  const input: SongSearchInput = { query: '', artist: name, page, pageSize: PAGE_SIZE };
  const results = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    placeholderData: keepPreviousData,
  });
  const total = results.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  if (results.isPending) return <LoadingState label={t.artist.loading} />;
  if (results.isError) {
    return <ErrorState error={results.error} onRetry={() => void results.refetch()} />;
  }
  if (total === 0) {
    return (
      <>
        <PageHeader eyebrow={t.artist.title} title={name} />
        <EmptyState title={t.artist.notFoundTitle} message={t.artist.notFoundMessage} />
        <ButtonLink variant="outline" href="/songs">
          {t.artist.backToLibrary}
        </ButtonLink>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow={t.artist.title}
        title={name}
        description={<p>{t.artist.songCount(total)}</p>}
        actions={
          <ButtonLink variant="outline" href="/songs">
            {t.artist.backToLibrary}
          </ButtonLink>
        }
      />
      <ul aria-label={t.artist.songs} className="panel divided px-4">
        {results.data.items.map((song) => (
          <li key={song.id}>
            <Link href={`/songs/${song.id}`} className="grid gap-0.5 py-3 no-underline">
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
        <Button variant="outline" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
          {t.library.nextPage}
        </Button>
      </nav>
    </>
  );
}

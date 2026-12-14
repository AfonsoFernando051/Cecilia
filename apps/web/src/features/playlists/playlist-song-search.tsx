'use client';

import { queryKeys } from '@missa/api-client';
import { useApi, useMessages } from '@missa/app-core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';

const PAGE_SIZE = 8;

interface PlaylistSongSearchProps {
  /** As músicas que a playlist já tem. */
  readonly present: ReadonlySet<string>;
  readonly disabled: boolean;
  readonly onAdd: (songId: string) => void;
}

/** Busca na Biblioteca para acrescentar músicas ao fim da playlist (BR31). */
export function PlaylistSongSearch({ present, disabled, onAdd }: PlaylistSongSearchProps) {
  const t = useMessages();
  const api = useApi();
  const [query, setQuery] = useState('');
  const active = query.trim() !== '';
  const input = { query, page: 1, pageSize: PAGE_SIZE };
  const results = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    enabled: active,
  });

  return (
    <section aria-labelledby="playlist-add" className="grid gap-3">
      <h2 id="playlist-add" className="text-2xl">
        {t.playlists.addHeading}
      </h2>
      <p className="text-muted-foreground">{t.playlists.addHint}</p>
      <TextField
        label={t.playlists.searchLabel}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      {active && results.isPending && <LoadingState label={t.playlists.searching} />}
      {results.isError && <ErrorState error={results.error} />}
      {results.data?.total === 0 && (
        <p className="text-muted-foreground">{t.playlists.nothingFound}</p>
      )}
      {results.data && results.data.items.length > 0 && (
        <ul className="divided">
          {results.data.items.map((song) => (
            <li key={song.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{song.title}</p>
                <p className="text-sm text-muted-foreground">{song.artist}</p>
              </div>
              {present.has(song.id) ? (
                <span className="badge">{t.playlists.alreadyIn}</span>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  aria-label={t.playlists.addSong(song.title)}
                  onClick={() => onAdd(song.id)}
                >
                  {t.playlists.add}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

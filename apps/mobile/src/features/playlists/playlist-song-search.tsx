import { queryKeys } from '@missa/api-client';
import { useApi, useMessages } from '@missa/app-core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted, Strong } from '../../ui/text';
import { TextField } from '../../ui/text-field';

const PAGE_SIZE = 8;

interface PlaylistSongSearchProps {
  /** As músicas que a playlist já tem. */
  readonly present: ReadonlySet<string>;
  readonly disabled: boolean;
  readonly onAdd: (songId: string) => void;
}

/** Busca na Biblioteca para acrescentar músicas ao fim da playlist (BR33). */
export function PlaylistSongSearch({ present, disabled, onAdd }: PlaylistSongSearchProps) {
  const t = useMessages();
  const api = useApi();
  const { spacing } = useTheme();
  const [query, setQuery] = useState('');
  const active = query.trim() !== '';
  const input = { query, page: 1, pageSize: PAGE_SIZE };
  const results = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    enabled: active,
  });

  return (
    <View style={{ gap: spacing[3] }}>
      <Heading>{t.playlists.addHeading}</Heading>
      <Muted>{t.playlists.addHint}</Muted>
      <TextField label={t.playlists.searchLabel} value={query} onChangeText={setQuery} />
      {active && results.isPending && <LoadingState label={t.playlists.searching} />}
      {results.isError && <ErrorState error={results.error} />}
      {results.data?.total === 0 && <Muted>{t.playlists.nothingFound}</Muted>}
      {results.data?.items.map((song) => (
        <View key={song.id} style={{ gap: spacing[2] }}>
          <View>
            <Strong>{song.title}</Strong>
            <Muted>{song.artist}</Muted>
          </View>
          {present.has(song.id) ? (
            <Badge label={t.playlists.alreadyIn} />
          ) : (
            <Button
              label={t.playlists.add}
              accessibilityLabel={t.playlists.addSong(song.title)}
              variant="outline"
              disabled={disabled}
              onPress={() => onAdd(song.id)}
            />
          )}
        </View>
      ))}
    </View>
  );
}

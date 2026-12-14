import { useCreatePlaylist, useMessages, usePlaylists } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { ListRow } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';

/** As playlists da conta e o formulário para criar uma nova (BR31). */
export function PlaylistsScreen() {
  const t = useMessages();
  const router = useRouter();
  const playlists = usePlaylists();
  const { create, failure, pending } = useCreatePlaylist();
  const [name, setName] = useState('');

  const submit = async () => {
    if (await create(name)) setName('');
  };

  return (
    <Screen title={t.playlists.title}>
      <Muted>{t.playlists.intro}</Muted>
      <TextField
        label={t.playlists.nameLabel}
        placeholder={t.playlists.namePlaceholder}
        value={name}
        onChangeText={setName}
      />
      {failure !== null && <ErrorState error={failure} />}
      <Button
        label={t.playlists.create}
        accessibilityLabel={t.playlists.create}
        disabled={pending}
        onPress={() => void submit()}
      />
      {playlists.isPending && <LoadingState label={t.playlists.loading} />}
      {playlists.isError && (
        <ErrorState error={playlists.error} onRetry={() => void playlists.refetch()} />
      )}
      {playlists.isSuccess && playlists.data.length === 0 && (
        <EmptyState title={t.playlists.emptyTitle} message={t.playlists.emptyMessage} />
      )}
      {playlists.data?.map((playlist) => (
        <ListRow
          key={playlist.id}
          title={playlist.name}
          subtitle={t.playlists.songCount(playlist.songCount)}
          onPress={() => router.push(`/playlists/${playlist.id}`)}
        />
      ))}
    </Screen>
  );
}

import type { Arrangement } from '@missa/domain';
import { shapeKey } from '@missa/chords';
import { useAddToPlaylist, useMessages } from '@missa/app-core';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { ErrorState, LoadingState } from '../../ui/states';
import { Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';

function Chooser({ songId, arrangement }: { songId: string; arrangement: Arrangement }) {
  const t = useMessages();
  const { spacing } = useTheme();
  const { playlists, addedTo, failure, pending, addTo, createAndAdd } = useAddToPlaylist(
    songId,
    arrangement,
  );
  const [name, setName] = useState('');
  return (
    <View style={{ gap: spacing[3] }}>
      <Muted>
        {t.playlists.chooseOrCreate}{' '}
        {arrangement.capo
          ? t.capo.summary(
              arrangement.key,
              arrangement.capo,
              shapeKey(arrangement.key, arrangement.capo),
            )
          : t.playlists.keyOf(arrangement.key) + ' · ' + t.capo.none}
        . {t.capo.notice}
      </Muted>
      {playlists.isPending && <LoadingState label={t.playlists.loading} />}
      {playlists.isError && <ErrorState error={playlists.error} />}
      {playlists.isSuccess && playlists.data.length === 0 && (
        <Muted>{t.playlists.noPlaylistsYet}</Muted>
      )}
      {playlists.data?.map((playlist) => (
        <Button
          key={playlist.id}
          label={`${playlist.name} · ${t.playlists.songCount(playlist.songCount)}`}
          accessibilityLabel={playlist.name}
          variant="outline"
          disabled={pending}
          onPress={() => void addTo(playlist.id)}
        />
      ))}
      <TextField
        label={t.playlists.nameLabel}
        placeholder={t.playlists.namePlaceholder}
        value={name}
        onChangeText={setName}
      />
      <Button
        label={t.playlists.createAndAdd}
        variant="outline"
        disabled={pending}
        onPress={() => void createAndAdd(name)}
      />
      {failure !== null && <ErrorState error={failure} />}
      {addedTo !== null && (
        <Muted accessibilityLiveRegion="polite">{t.playlists.addedTo(addedTo)}</Muted>
      )}
    </View>
  );
}

/** Escolhe uma playlist da conta, ou cria uma, para receber a música (BR33). */
export function AddToPlaylist({
  songId,
  arrangement,
}: {
  readonly songId: string;
  arrangement: Arrangement;
}) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button label={t.playlists.addToPlaylist} variant="outline" onPress={() => setOpen(true)} />
      {open && (
        <BottomSheet title={t.playlists.addToPlaylistTitle} onClose={() => setOpen(false)}>
          <Chooser songId={songId} arrangement={arrangement} />
        </BottomSheet>
      )}
    </>
  );
}

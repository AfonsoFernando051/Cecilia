import { useMessages, usePlaylists, type SetlistEditorController } from '@missa/app-core';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { ErrorState, LoadingState } from '../../ui/states';
import { Muted } from '../../ui/text';

/** As playlists com músicas; só é montado, e busca, com a folha aberta. */
function PlaylistOptions({ editor }: { editor: SetlistEditorController }) {
  const t = useMessages();
  const playlists = usePlaylists();
  const usable = playlists.data?.filter((playlist) => playlist.songCount > 0) ?? [];
  return (
    <>
      {playlists.isPending && <LoadingState label={t.playlists.useInEvent.loading} />}
      {playlists.isError && (
        <ErrorState error={playlists.error} onRetry={() => void playlists.refetch()} />
      )}
      {playlists.isSuccess && usable.length === 0 && <Muted>{t.playlists.useInEvent.none}</Muted>}
      {editor.failure !== null && <ErrorState error={editor.failure} />}
      {editor.pending && <LoadingState label={t.playlists.useInEvent.copying} />}
      {usable.map((playlist) => (
        <Button
          key={playlist.id}
          label={`${playlist.name} · ${t.playlists.songCount(playlist.songCount)}`}
          accessibilityLabel={playlist.name}
          variant="outline"
          disabled={editor.pending}
          onPress={() => void editor.reuseFromPlaylist(playlist.id)}
        />
      ))}
    </>
  );
}

/** Copia as músicas de uma playlist da conta para o rascunho de um repertório vazio (BR32). */
export function SetlistPlaylistReuse({ editor }: { editor: SetlistEditorController }) {
  const t = useMessages();
  const { spacing } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        label={t.playlists.useInEvent.action}
        variant="outline"
        disabled={editor.pending}
        onPress={() => setOpen(true)}
      />
      {open && (
        <BottomSheet
          title={t.playlists.useInEvent.action}
          onClose={() => setOpen(false)}
          closeDisabled={editor.pending}
        >
          <View style={{ gap: spacing[2] }}>
            <Muted>{t.playlists.useInEvent.hint}</Muted>
            <PlaylistOptions editor={editor} />
          </View>
        </BottomSheet>
      )}
    </>
  );
}

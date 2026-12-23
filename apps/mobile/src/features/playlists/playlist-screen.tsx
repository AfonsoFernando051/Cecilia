import { shapeKey } from '@missa/chords';
import { CapoControl } from '../../ui/capo-control';
import { KeyStepper } from '../../ui/key-stepper';
import {
  useArrangementEditor,
  type ArrangementEditorProps,
  useActiveMinistry,
  useMessages,
  usePlaylistEditor,
} from '@missa/app-core';
import { useRouter } from 'expo-router';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { ConfirmButton } from '../../ui/confirm-dialog';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted, Strong } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { DownloadControl } from '../downloads/download-control';
import { PlaylistSongSearch } from './playlist-song-search';

/** Uma playlist: músicas, ordem, modo músico, cópia offline e evento (BR33 a BR36). */
export function PlaylistScreen({ playlistId }: { readonly playlistId: string }) {
  const t = useMessages();
  const { can } = useActiveMinistry();
  const router = useRouter();
  const { spacing } = useTheme();
  const editor = usePlaylistEditor(playlistId);
  const { playlist } = editor;
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');

  const back = () => router.replace('/playlists');
  if (!playlist) {
    return (
      <Screen title={t.playlists.title} back onBack={back}>
        {editor.query.isPending ? (
          <LoadingState label={t.playlists.loading} />
        ) : (
          <ErrorState error={editor.query.error} onRetry={() => void editor.query.refetch()} />
        )}
      </Screen>
    );
  }

  const saveName = async () => {
    if (await editor.rename(name)) setRenaming(false);
  };
  const remove = async () => {
    if (await editor.delete()) back();
  };
  const hasSongs = playlist.songs.length > 0;

  return (
    <Screen
      title={playlist.name}
      eyebrow={t.playlists.songCount(playlist.songs.length)}
      back
      onBack={back}
    >
      {editor.stale && <Muted accessibilityRole="alert">{t.playlists.stale}</Muted>}
      {editor.failure !== null && <ErrorState error={editor.failure} />}
      {hasSongs && (
        <Button
          label={t.playlists.play}
          accessibilityLabel={t.playlists.play}
          onPress={() => router.push(`/play/playlist/${playlist.id}`)}
        />
      )}
      {/* Só quem cria eventos no ministério em uso: para os outros, era uma tela de "Sem permissão". */}
      {hasSongs && can('manage_events') && (
        <Button
          label={t.playlists.createEvent}
          accessibilityLabel={t.playlists.createEvent}
          variant="outline"
          onPress={() => router.push(`/events/new?playlist=${playlist.id}`)}
        />
      )}
      <DownloadControl
        eventId={playlist.id}
        publishedRevision={playlist.revision}
        kind="playlist"
      />
      {renaming ? (
        <View style={{ gap: spacing[2] }}>
          <TextField label={t.playlists.newNameLabel} value={name} onChangeText={setName} />
          <Button
            label={t.playlists.saveName}
            accessibilityLabel={t.playlists.saveName}
            disabled={editor.pending}
            onPress={() => void saveName()}
          />
          <Button label={t.playlists.cancel} variant="ghost" onPress={() => setRenaming(false)} />
        </View>
      ) : (
        <Button
          label={t.playlists.rename}
          accessibilityLabel={t.playlists.rename}
          variant="outline"
          onPress={() => {
            setName(playlist.name);
            setRenaming(true);
          }}
        />
      )}
      <ConfirmButton
        label={t.playlists.delete}
        accessibilityLabel={t.playlists.delete}
        variant="ghost"
        title={t.playlists.delete}
        message={t.playlists.deleteQuestion(playlist.name)}
        confirmLabel={t.playlists.confirmDelete}
        confirmVariant="destructive"
        onConfirm={() => void remove()}
      />

      <Heading>{t.playlists.songsHeading}</Heading>
      {!hasSongs && <Muted>{t.playlists.noSongs}</Muted>}
      {playlist.songs.map((song, index) => (
        <Panel key={song.songId}>
          <View testID="playlist-song" style={{ gap: spacing[2] }}>
            <Strong testID="playlist-song-title">{song.title}</Strong>
            <ArrangementEditor
              key={playlist.revision}
              song={song}
              pending={editor.pending}
              save={editor.arrange}
            />
            <Button
              label={t.playlists.playFrom(song.title)}
              accessibilityLabel={t.playlists.playFrom(song.title)}
              variant="outline"
              onPress={() => router.push(`/play/playlist/${playlist.id}?item=${index + 1}`)}
            />
            <View style={{ flexDirection: 'row', gap: spacing[2] }}>
              <Button
                label={t.playlists.moveUp(song.title)}
                accessibilityLabel={t.playlists.moveUp(song.title)}
                icon={ArrowUp}
                iconOnly
                variant="outline"
                disabled={index === 0 || editor.pending}
                onPress={() => void editor.moveSong(song.songId, -1)}
              />
              <Button
                label={t.playlists.moveDown(song.title)}
                accessibilityLabel={t.playlists.moveDown(song.title)}
                icon={ArrowDown}
                iconOnly
                variant="outline"
                disabled={index === playlist.songs.length - 1 || editor.pending}
                onPress={() => void editor.moveSong(song.songId, 1)}
              />
              <Button
                label={t.playlists.removeSong(song.title)}
                accessibilityLabel={t.playlists.removeSong(song.title)}
                icon={Trash2}
                iconOnly
                variant="outline"
                disabled={editor.pending}
                onPress={() => void editor.removeSong(song.songId)}
              />
            </View>
          </View>
        </Panel>
      ))}

      <PlaylistSongSearch
        present={new Set(playlist.songs.map((song) => song.songId))}
        disabled={editor.pending}
        onAdd={(songId) => void editor.addSong(songId)}
      />
    </Screen>
  );
}

function ArrangementEditor(props: ArrangementEditorProps) {
  const t = useMessages();
  const { song } = props;
  const { draft, start, cancel, changeKey, changeCapo, submit } = useArrangementEditor(props);
  const { spacing } = useTheme();
  if (!draft)
    return (
      <>
        <Muted>
          {song.artist} ·{' '}
          {song.arrangement?.capo
            ? t.capo.summary(
                song.arrangement.key,
                song.arrangement.capo,
                shapeKey(song.arrangement.key, song.arrangement.capo),
              )
            : t.playlists.keyOf(song.arrangement?.key ?? song.originalKey)}
        </Muted>
        <Button label={t.capo.edit} variant="ghost" onPress={start} />
      </>
    );
  return (
    <View style={{ gap: spacing[2] }}>
      <KeyStepper
        label={t.capo.sound}
        value={draft.key}
        originalKey={props.song.originalKey}
        onChange={changeKey}
      />
      <CapoControl soundKey={draft.key} value={draft.capo} onChange={changeCapo} />
      <Button label={t.capo.save} disabled={props.pending} onPress={() => void submit()} />
      <Button label={t.playlists.cancel} variant="ghost" onPress={cancel} />
    </View>
  );
}

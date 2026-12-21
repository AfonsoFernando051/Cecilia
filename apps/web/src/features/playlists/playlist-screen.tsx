'use client';

import { shapeKey } from '@missa/chords';
import { CapoControl } from '../../components/capo-control';
import { KeyStepper } from '../../components/key-stepper';
import {
  useArrangementEditor,
  type ArrangementEditorProps,
  usePlaylistEditor,
  useActiveMinistry,
  useMessages,
} from '@missa/app-core';
import { ArrowDown, ArrowUp, Play, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { TextField } from '../../components/ui/field';
import { DownloadControl } from '../downloads/download-control';
import { PlaylistSongSearch } from './playlist-song-search';

/** Uma playlist: músicas, ordem, modo músico, cópia offline e evento (BR33 a BR36). */
export function PlaylistScreen({ playlistId }: { readonly playlistId: string }) {
  const t = useMessages();
  const { can } = useActiveMinistry();
  const router = useRouter();
  const editor = usePlaylistEditor(playlistId);
  const { playlist } = editor;
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');

  if (editor.query.isPending) return <LoadingState label={t.playlists.loading} />;
  if (!playlist) {
    return <ErrorState error={editor.query.error} onRetry={() => void editor.query.refetch()} />;
  }

  const saveName = async (event: FormEvent) => {
    event.preventDefault();
    if (await editor.rename(name)) setRenaming(false);
  };
  const remove = async () => {
    if (await editor.delete()) router.push('/playlists');
  };
  const hasSongs = playlist.songs.length > 0;

  return (
    <>
      <PageHeader
        title={playlist.name}
        description={<p>{t.playlists.songCount(playlist.songs.length)}</p>}
        actions={
          <>
            {hasSongs && (
              <ButtonLink href={`/play/playlist/${playlist.id}`}>{t.playlists.play}</ButtonLink>
            )}
            {/* Só quem cria eventos no ministério em uso: para os outros, era uma tela de "Sem
                permissão". */}
            {hasSongs && can('manage_events') && (
              <ButtonLink variant="outline" href={`/events/new?playlist=${playlist.id}`}>
                {t.playlists.createEvent}
              </ButtonLink>
            )}
          </>
        }
      />
      {editor.stale && (
        <p role="status" className="notice notice-warning mb-4">
          {t.playlists.stale}
        </p>
      )}
      {editor.failure !== null && <ErrorState error={editor.failure} />}

      <div className="mb-6 flex flex-wrap items-start gap-4">
        {renaming ? (
          <form
            onSubmit={(event) => void saveName(event)}
            className="flex flex-wrap items-end gap-2"
          >
            <TextField
              label={t.playlists.newNameLabel}
              value={name}
              onChange={(event) => setName(event.currentTarget.value)}
            />
            <Button type="submit" disabled={editor.pending}>
              {t.playlists.saveName}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setRenaming(false)}>
              {t.playlists.cancel}
            </Button>
          </form>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setName(playlist.name);
              setRenaming(true);
            }}
          >
            {t.playlists.rename}
          </Button>
        )}
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="ghost" size="sm">
              <Trash2 aria-hidden size={16} /> {t.playlists.delete}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogTitle className="text-xl">{t.playlists.delete}</DialogTitle>
            <DialogDescription>{t.playlists.deleteQuestion(playlist.name)}</DialogDescription>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <DialogClose asChild>
                <Button variant="outline">{t.playlists.cancel}</Button>
              </DialogClose>
              <Button onClick={() => void remove()}>{t.playlists.confirmDelete}</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="mb-8">
        <DownloadControl
          eventId={playlist.id}
          publishedRevision={playlist.revision}
          kind="playlist"
        />
      </div>

      <section aria-labelledby="playlist-songs" className="mb-8 grid gap-3">
        <h2 id="playlist-songs" className="text-2xl">
          {t.playlists.songsHeading}
        </h2>
        {!hasSongs && <p className="text-muted-foreground">{t.playlists.noSongs}</p>}
        {hasSongs && (
          <ul aria-label={t.playlists.songsLabel} className="panel divided px-4">
            {playlist.songs.map((song, index) => (
              <li
                key={song.songId}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div className="min-w-0">
                  <h2 className="text-base">
                    <Link href={`/songs/${song.songId}`}>{song.title}</Link>
                  </h2>
                  <ArrangementEditor
                    key={playlist.revision}
                    song={song}
                    pending={editor.pending}
                    save={editor.arrange}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <ButtonLink
                    variant="ghost"
                    size="sm"
                    href={`/play/playlist/${playlist.id}?item=${index + 1}`}
                    aria-label={t.playlists.playFrom(song.title)}
                  >
                    <Play aria-hidden size={16} />
                  </ButtonLink>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t.playlists.moveUp(song.title)}
                    disabled={index === 0 || editor.pending}
                    onClick={() => void editor.moveSong(song.songId, -1)}
                  >
                    <ArrowUp aria-hidden size={16} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t.playlists.moveDown(song.title)}
                    disabled={index === playlist.songs.length - 1 || editor.pending}
                    onClick={() => void editor.moveSong(song.songId, 1)}
                  >
                    <ArrowDown aria-hidden size={16} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t.playlists.removeSong(song.title)}
                    disabled={editor.pending}
                    onClick={() => void editor.removeSong(song.songId)}
                  >
                    <Trash2 aria-hidden size={16} />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <PlaylistSongSearch
        present={new Set(playlist.songs.map((song) => song.songId))}
        disabled={editor.pending}
        onAdd={(songId) => void editor.addSong(songId)}
      />
    </>
  );
}

function ArrangementEditor(props: ArrangementEditorProps) {
  const t = useMessages();
  const { song } = props;
  const { draft, start, cancel, changeKey, changeCapo, submit } = useArrangementEditor(props);
  if (!draft)
    return (
      <>
        <p className="text-sm text-muted-foreground">
          {song.artist} ·{' '}
          {song.arrangement?.capo
            ? t.capo.summary(
                song.arrangement.key,
                song.arrangement.capo,
                shapeKey(song.arrangement.key, song.arrangement.capo),
              )
            : t.playlists.keyOf(song.arrangement?.key ?? song.originalKey)}
        </p>
        <Button size="sm" variant="ghost" onClick={start}>
          {t.capo.edit}
        </Button>
      </>
    );
  return (
    <div className="grid justify-items-start gap-2 py-2">
      <KeyStepper
        label={t.capo.sound}
        value={draft.key}
        originalKey={props.song.originalKey}
        onChange={changeKey}
      />
      <CapoControl soundKey={draft.key} value={draft.capo} onChange={changeCapo} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={props.pending} onClick={() => void submit()}>
          {t.capo.save}
        </Button>
        <Button size="sm" variant="ghost" onClick={cancel}>
          {t.playlists.cancel}
        </Button>
      </div>
    </div>
  );
}

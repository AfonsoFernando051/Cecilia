'use client';

import { useMessages, usePlaylists, type SetlistEditorController } from '@missa/app-core';
import { useState } from 'react';
import { ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';

/** As playlists com músicas; o conteúdo só é montado, e buscado, com o diálogo aberto. */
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
      {playlists.isSuccess && usable.length === 0 && <p>{t.playlists.useInEvent.none}</p>}
      {editor.failure !== null && <ErrorState error={editor.failure} />}
      {editor.pending && <LoadingState label={t.playlists.useInEvent.copying} />}
      {usable.map((playlist) => (
        <Button
          key={playlist.id}
          variant="outline"
          className="h-auto min-h-11 justify-between whitespace-normal text-left"
          disabled={editor.pending}
          onClick={() => void editor.reuseFromPlaylist(playlist.id)}
        >
          {playlist.name}
          <span className="text-sm text-muted-foreground">
            {t.playlists.songCount(playlist.songCount)}
          </span>
        </Button>
      ))}
    </>
  );
}

/** Copia as músicas de uma playlist da conta para o rascunho de um repertório vazio (BR34). */
export function SetlistPlaylistReuse({ editor }: { editor: SetlistEditorController }) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!editor.pending) setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="justify-self-start" disabled={editor.pending}>
          {t.playlists.useInEvent.action}
        </Button>
      </DialogTrigger>
      <DialogContent className="dialog-content dialog-scroll">
        <DialogTitle className="text-xl">{t.playlists.useInEvent.action}</DialogTitle>
        <DialogDescription>{t.playlists.useInEvent.hint}</DialogDescription>
        <PlaylistOptions editor={editor} />
        <DialogClose asChild>
          <Button variant="outline" disabled={editor.pending}>
            {t.common.cancel}
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}

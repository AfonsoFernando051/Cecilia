'use client';

import type { Arrangement } from '@missa/domain';
import { shapeKey } from '@missa/chords';
import { useAddToPlaylist, useMessages } from '@missa/app-core';
import { useState, type FormEvent } from 'react';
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
import { TextField } from '../../components/ui/field';

/** Escolhe uma playlist da conta, ou cria uma, para receber a música (BR33). */
export function AddToPlaylist({
  songId,
  arrangement,
}: {
  readonly songId: string;
  arrangement: Arrangement;
}) {
  const t = useMessages();
  const { playlists, addedTo, failure, pending, addTo, createAndAdd } = useAddToPlaylist(
    songId,
    arrangement,
  );
  const [name, setName] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void createAndAdd(name);
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">{t.playlists.addToPlaylist}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{t.playlists.addToPlaylistTitle}</DialogTitle>
        <DialogDescription>
          {t.playlists.chooseOrCreate}{' '}
          {arrangement.capo
            ? t.capo.summary(
                arrangement.key,
                arrangement.capo,
                shapeKey(arrangement.key, arrangement.capo),
              )
            : t.playlists.keyOf(arrangement.key) + ' · ' + t.capo.none}
          . {t.capo.notice}
        </DialogDescription>
        <div className="mt-4 grid gap-4">
          {playlists.isPending && <LoadingState label={t.playlists.loading} />}
          {playlists.isError && <ErrorState error={playlists.error} />}
          {playlists.isSuccess && playlists.data.length === 0 && (
            <p className="text-muted-foreground">{t.playlists.noPlaylistsYet}</p>
          )}
          {playlists.isSuccess && playlists.data.length > 0 && (
            <ul className="divided">
              {playlists.data.map((playlist) => (
                <li key={playlist.id} className="py-1">
                  <Button
                    variant="ghost"
                    className="w-full justify-between"
                    disabled={pending}
                    onClick={() => void addTo(playlist.id)}
                  >
                    {playlist.name}
                    <span className="text-sm text-muted-foreground">
                      {t.playlists.songCount(playlist.songCount)}
                    </span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={submit} className="grid gap-2">
            <TextField
              label={t.playlists.nameLabel}
              placeholder={t.playlists.namePlaceholder}
              value={name}
              onChange={(event) => setName(event.currentTarget.value)}
            />
            <Button
              type="submit"
              variant="outline"
              disabled={pending}
              className="justify-self-start"
            >
              {t.playlists.createAndAdd}
            </Button>
          </form>
          {failure !== null && <ErrorState error={failure} />}
          {addedTo !== null && <p role="status">{t.playlists.addedTo(addedTo)}</p>}
        </div>
        <div className="mt-4 flex justify-end">
          <DialogClose asChild>
            <Button variant="outline">{t.playlists.cancel}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

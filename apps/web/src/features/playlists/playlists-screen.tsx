'use client';

import { Play, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useCreatePlaylist, useMessages, usePlaylists } from '@missa/app-core';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../../components/ui/dialog';
import { TextField } from '../../components/ui/field';
import { PlaylistCover } from './playlist-cover';

/** As playlists da conta, cada uma com a capa e o atalho para tocar, e a criação de uma nova (BR33). */
export function PlaylistsScreen() {
  const t = useMessages();
  const playlists = usePlaylists();

  return (
    <>
      <PageHeader
        title={t.playlists.title}
        description={<p>{t.playlists.intro}</p>}
        actions={<NewPlaylist />}
      />
      {playlists.isPending && <LoadingState label={t.playlists.loading} />}
      {playlists.isError && (
        <ErrorState error={playlists.error} onRetry={() => void playlists.refetch()} />
      )}
      {playlists.isSuccess && playlists.data.length === 0 && (
        <EmptyState title={t.playlists.emptyTitle} message={t.playlists.emptyMessage} />
      )}
      {playlists.isSuccess && playlists.data.length > 0 && (
        <ul aria-label={t.playlists.listLabel} className="panel divided max-w-3xl px-4">
          {playlists.data.map((playlist) => (
            <li key={playlist.id} className="flex items-center gap-3 py-3">
              <Link
                href={`/playlists/${playlist.id}`}
                className="flex min-w-0 flex-1 items-center gap-3 no-underline"
              >
                <PlaylistCover id={playlist.id} />
                <span className="grid min-w-0">
                  <span className="truncate font-semibold text-foreground">{playlist.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {t.playlists.songCount(playlist.songCount)}
                  </span>
                </span>
              </Link>
              {playlist.songCount > 0 && (
                <Link
                  href={`/play/playlist/${playlist.id}`}
                  aria-label={t.playlists.playNamed(playlist.name)}
                  className="round-action"
                >
                  <Play aria-hidden size={18} strokeWidth={1.75} />
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** "Nova playlist" abre o nome num diálogo, em vez de um formulário fixo no topo da tela. */
function NewPlaylist() {
  const t = useMessages();
  const { create, failure, pending } = useCreatePlaylist();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await create(name)) {
      setName('');
      setOpen(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden size={18} strokeWidth={1.75} />
          {t.playlists.newPlaylist}
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle className="text-xl">{t.playlists.newPlaylist}</DialogTitle>
        <form onSubmit={(event) => void submit(event)} className="grid w-full gap-3">
          <TextField
            label={t.playlists.nameLabel}
            placeholder={t.playlists.namePlaceholder}
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
          />
          {failure !== null && <ErrorState error={failure} />}
          <Button type="submit" disabled={pending} className="justify-self-start">
            {pending ? t.playlists.creating : t.playlists.create}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

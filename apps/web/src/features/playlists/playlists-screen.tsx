'use client';

import { ListMusic } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useCreatePlaylist, useMessages, usePlaylists } from '@missa/app-core';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';

/** As playlists da conta e o formulário para criar uma nova (BR31). */
export function PlaylistsScreen() {
  const t = useMessages();
  const playlists = usePlaylists();
  const { create, failure, pending } = useCreatePlaylist();
  const [name, setName] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await create(name)) setName('');
  };

  return (
    <>
      <PageHeader title={t.playlists.title} description={<p>{t.playlists.intro}</p>} />
      <form onSubmit={(event) => void submit(event)} className="mb-6 grid max-w-xl gap-3">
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
      {playlists.isPending && <LoadingState label={t.playlists.loading} />}
      {playlists.isError && (
        <ErrorState error={playlists.error} onRetry={() => void playlists.refetch()} />
      )}
      {playlists.isSuccess && playlists.data.length === 0 && (
        <EmptyState title={t.playlists.emptyTitle} message={t.playlists.emptyMessage} />
      )}
      {playlists.isSuccess && playlists.data.length > 0 && (
        <ul aria-label={t.playlists.listLabel} className="panel divided px-4">
          {playlists.data.map((playlist) => (
            <li key={playlist.id}>
              <Link
                href={`/playlists/${playlist.id}`}
                className="flex items-center justify-between gap-3 py-4"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <ListMusic aria-hidden size={20} className="shrink-0 text-muted-foreground" />
                  <span className="truncate font-semibold">{playlist.name}</span>
                </span>
                <span className="shrink-0 text-sm text-muted-foreground">
                  {t.playlists.songCount(playlist.songCount)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

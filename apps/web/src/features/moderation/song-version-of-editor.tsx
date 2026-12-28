'use client';

import { useMessages, useVersionOfEditor } from '@missa/app-core';
import type { CatalogSong } from '@missa/domain';
import type { FormEvent } from 'react';
import { ErrorState, StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';
import { VersionOfField } from '../../components/version-of-field';

/** Só para moderadores: principal ou versão de outra vale para todos na Biblioteca (BR58). */
export function SongVersionOfEditor({ song }: { song: CatalogSong }) {
  const t = useMessages();
  const editor = useVersionOfEditor(song.id, song.versionOf);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void editor.save();
  };

  return (
    <section className="grid max-w-xl gap-3" aria-labelledby="version-of-title">
      <h2 id="version-of-title">{t.versions.editor.title}</h2>
      <form className="grid gap-3" onSubmit={submit} noValidate>
        <VersionOfField
          value={editor.draft}
          onChange={editor.change}
          title={song.title}
          songId={song.id}
          error={editor.error}
        />
        <Button
          type="submit"
          variant="outline"
          className="justify-self-start"
          disabled={editor.pending}
        >
          {t.versions.editor.save}
        </Button>
      </form>
      {editor.saved && <StatusMessage>{t.versions.editor.saved}</StatusMessage>}
      {editor.failure !== null && <ErrorState error={editor.failure} />}
    </section>
  );
}

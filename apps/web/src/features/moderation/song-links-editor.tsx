'use client';

import { useSongLinksEditor } from '@missa/app-core';
import { MEDIA_REFERENCE_MAX_LENGTH, type SongLinks } from '@missa/domain';
import type { FormEvent } from 'react';
import { ErrorState, StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';

/** Só para moderadores: o link vale para todos os ministérios (BR19). */
export function SongLinksEditor({ songId, links }: { songId: string; links: SongLinks }) {
  const editor = useSongLinksEditor(songId, links);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void editor.save();
  };

  return (
    <section className="grid max-w-xl gap-3" aria-labelledby="links-title">
      <h2 id="links-title">Links para ouvir</h2>
      <form className="grid gap-3" onSubmit={submit} noValidate>
        <TextField
          label="Link do YouTube"
          type="url"
          maxLength={MEDIA_REFERENCE_MAX_LENGTH}
          value={editor.fields.youtube}
          error={editor.errors.youtube}
          onChange={(e) => editor.change('youtube', e.currentTarget.value)}
        />
        <TextField
          label="Link do Spotify"
          type="url"
          maxLength={MEDIA_REFERENCE_MAX_LENGTH}
          value={editor.fields.spotify}
          error={editor.errors.spotify}
          onChange={(e) => editor.change('spotify', e.currentTarget.value)}
        />
        <Button
          type="submit"
          variant="outline"
          className="justify-self-start"
          disabled={editor.pending}
        >
          Salvar links
        </Button>
      </form>
      {editor.saved && <StatusMessage>Links salvos.</StatusMessage>}
      {editor.failure !== null && <ErrorState error={editor.failure} />}
    </section>
  );
}

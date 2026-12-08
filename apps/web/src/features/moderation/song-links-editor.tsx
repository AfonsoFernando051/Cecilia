'use client';

import { useSongLinksEditor, useMessages } from '@missa/app-core';
import { MEDIA_REFERENCE_MAX_LENGTH, type SongLinks } from '@missa/domain';
import { useEffect, useRef, type FormEvent } from 'react';
import { ErrorState, StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';

/** Só para moderadores: o link vale para todos os ministérios (BR19). */
export function SongLinksEditor({ songId, links }: { songId: string; links: SongLinks }) {
  const t = useMessages();
  const editor = useSongLinksEditor(songId, links);
  const confirmation = useRef<HTMLDivElement>(null);
  // Salvar faz surgir os botões de ouvir acima, o que empurraria o aviso para fora da tela.
  // Os links novos chegam depois do aviso, por isso a rolagem os acompanha.
  useEffect(() => {
    if (editor.saved) confirmation.current?.scrollIntoView?.({ block: 'nearest' });
  }, [editor.saved, links.youtube, links.spotify]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void editor.save();
  };

  return (
    <section className="grid max-w-xl gap-3" aria-labelledby="links-title">
      <h2 id="links-title">{t.moderation.links.title}</h2>
      <form className="grid gap-3" onSubmit={submit} noValidate>
        <TextField
          label={t.moderation.links.youtube}
          type="url"
          maxLength={MEDIA_REFERENCE_MAX_LENGTH}
          value={editor.fields.youtube}
          error={editor.errors.youtube}
          onChange={(e) => editor.change('youtube', e.currentTarget.value)}
        />
        <TextField
          label={t.moderation.links.spotify}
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
          {t.moderation.links.save}
        </Button>
      </form>
      {editor.saved && (
        <div ref={confirmation}>
          <StatusMessage>{t.moderation.links.saved}</StatusMessage>
        </div>
      )}
      {editor.failure !== null && <ErrorState error={editor.failure} />}
    </section>
  );
}

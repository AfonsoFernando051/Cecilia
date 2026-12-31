'use client';

import { useMessages, useSongTagsEditor } from '@missa/app-core';
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  SONG_GENRES,
  SONG_THEMES,
  type SongTags,
} from '@missa/domain';
import type { FormEvent } from 'react';
import { ErrorState, StatusMessage } from '../../components/states';
import { TagCheckboxes } from '../../components/tag-checkboxes';
import { Button } from '../../components/ui/button';

/** Só para moderadores: as marcas valem para a busca e as sugestões de todos (BR21). */
export function SongTagsEditor({ songId, tags }: { songId: string; tags: SongTags }) {
  const t = useMessages();
  const editor = useSongTagsEditor(songId, tags);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void editor.save();
  };

  return (
    <section className="grid max-w-xl gap-3" aria-labelledby="tags-title">
      <h2 id="tags-title">{t.moderation.tags.title}</h2>
      <form className="grid gap-3" onSubmit={submit}>
        <TagCheckboxes
          legend={t.editor.themes}
          hint={t.editor.themesHint}
          options={SONG_THEMES}
          labels={t.themes}
          selected={editor.tags.themes}
          onChange={(themes) => editor.change({ themes })}
        />
        {/* Momento e tempo litúrgico só existem na música da missa. */}
        {editor.tags.themes.includes('mass') && (
          <>
            <TagCheckboxes
              legend={t.editor.moments}
              options={LITURGICAL_MOMENTS}
              labels={t.moments}
              selected={editor.tags.moments}
              onChange={(moments) => editor.change({ moments })}
            />
            <TagCheckboxes
              legend={t.editor.seasons}
              hint={t.editor.seasonsHint}
              options={LITURGICAL_SEASONS}
              labels={t.seasons}
              selected={editor.tags.seasons}
              onChange={(seasons) => editor.change({ seasons })}
            />
          </>
        )}
        {/* Gênero só existe na música de Resenha/Fraternidade. */}
        {editor.tags.themes.includes('fellowship') && (
          <TagCheckboxes
            legend={t.editor.genres}
            hint={t.editor.genresHint}
            options={SONG_GENRES}
            labels={t.genres}
            selected={editor.tags.genres}
            onChange={(genres) => editor.change({ genres })}
          />
        )}
        <Button
          type="submit"
          variant="outline"
          className="justify-self-start"
          disabled={editor.pending}
        >
          {t.moderation.tags.save}
        </Button>
      </form>
      {editor.saved && <StatusMessage>{t.moderation.tags.saved}</StatusMessage>}
      {editor.failure !== null && <ErrorState error={editor.failure} />}
    </section>
  );
}

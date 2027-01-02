'use client';

import { formatKey, listKeys, parseChordPro } from '@missa/chords';
import { describeDiagnostic, useMessages, type SongDraft } from '@missa/app-core';
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  MEDIA_REFERENCE_MAX_LENGTH,
  SONG_GENRES,
  SONG_THEMES,
} from '@missa/domain';
import type { ReactNode } from 'react';
import { TagCheckboxes } from '../../components/tag-checkboxes';
import { SelectField, TextAreaField, TextField } from '../../components/ui/field';
import { VersionOfField } from '../../components/version-of-field';
import { ArtistFields } from './artist-fields';
import { MelodyFields } from './melody-fields';

const KEYS = [...listKeys('major'), ...listKeys('minor')].map(formatKey);

interface SongFieldsProps {
  /** Só a música nova tem título e pode ser versão de outra. */
  readonly isNew: boolean;
  readonly draft: SongDraft;
  readonly errors: Partial<Record<FieldWithError, string>>;
  readonly onChange: (next: Partial<SongDraft>) => void;
  /** O que aparece logo antes da cifra, como a importação de arquivo. */
  readonly beforeSheet?: ReactNode;
}

type FieldWithError =
  'title' | 'artists' | 'versionOf' | 'chordPro' | 'melody' | 'youtube' | 'spotify';

/** Os campos de uma cifra, iguais no editor e na importação em lote. */
export function SongFields({ isNew, draft, errors, onChange, beforeSheet }: SongFieldsProps) {
  const t = useMessages();
  const diagnostics = [...parseChordPro(draft.chordPro).diagnostics].sort(
    (a, b) => a.line - b.line,
  );
  return (
    <>
      {isNew && (
        <TextField
          label={t.editor.title}
          value={draft.title}
          onChange={(e) => onChange({ title: e.currentTarget.value })}
          error={errors.title}
        />
      )}
      <ArtistFields
        value={draft.artists}
        onChange={(artists) => onChange({ artists })}
        error={errors.artists}
      />
      {isNew && (
        <VersionOfField
          value={draft.versionOf ?? null}
          onChange={(versionOf) => onChange({ versionOf })}
          title={draft.title}
          error={errors.versionOf}
        />
      )}
      <SelectField
        label={t.editor.originalKey}
        value={draft.originalKey}
        onChange={(e) => onChange({ originalKey: e.currentTarget.value })}
      >
        {KEYS.map((key) => (
          <option key={key} value={key}>
            {key}
          </option>
        ))}
      </SelectField>
      {beforeSheet}
      <TextAreaField
        label={t.editor.chordPro}
        rows={12}
        className="font-mono"
        spellCheck={false}
        placeholder={t.editor.example}
        hint={t.editor.chordProHint}
        value={draft.chordPro}
        onChange={(e) => onChange({ chordPro: e.currentTarget.value })}
        error={errors.chordPro}
      />
      {diagnostics.length > 0 && (
        <ul aria-label={t.editor.problems} className="notice notice-warning grid gap-1 text-sm">
          {diagnostics.map((diagnostic, index) => (
            <li key={index}>{describeDiagnostic(diagnostic, t)}</li>
          ))}
        </ul>
      )}
      <MelodyFields
        lowest={draft.melodyLowest ?? null}
        highest={draft.melodyHighest ?? null}
        onChange={(lowest, highest) => onChange({ melodyLowest: lowest, melodyHighest: highest })}
        error={errors.melody}
      />
      <TagCheckboxes
        legend={t.editor.themes}
        hint={isNew ? t.editor.themesHint : `${t.editor.themesHint} ${t.editor.versionTagsHint}`}
        options={SONG_THEMES}
        labels={t.themes}
        selected={draft.themes}
        onChange={(themes) => onChange({ themes })}
      />
      {/* Momento e tempo litúrgico só existem na música da missa. */}
      {draft.themes.includes('mass') && (
        <>
          <TagCheckboxes
            legend={t.editor.moments}
            options={LITURGICAL_MOMENTS}
            labels={t.moments}
            selected={draft.moments}
            onChange={(moments) => onChange({ moments })}
          />
          <TagCheckboxes
            legend={t.editor.seasons}
            hint={t.editor.seasonsHint}
            options={LITURGICAL_SEASONS}
            labels={t.seasons}
            selected={draft.seasons}
            onChange={(seasons) => onChange({ seasons })}
          />
        </>
      )}
      {/* Gênero só existe na música de Resenha/Fraternidade. */}
      {draft.themes.includes('fellowship') && (
        <TagCheckboxes
          legend={t.editor.genres}
          hint={t.editor.genresHint}
          options={SONG_GENRES}
          labels={t.genres}
          selected={draft.genres}
          onChange={(genres) => onChange({ genres })}
        />
      )}
      <TextField
        label={t.editor.youtube}
        type="url"
        hint={isNew ? t.editor.linksHint : t.editor.versionLinksHint}
        maxLength={MEDIA_REFERENCE_MAX_LENGTH}
        value={draft.youtube}
        onChange={(e) => onChange({ youtube: e.currentTarget.value })}
        error={errors.youtube}
      />
      <TextField
        label={t.editor.spotify}
        type="url"
        maxLength={MEDIA_REFERENCE_MAX_LENGTH}
        value={draft.spotify}
        onChange={(e) => onChange({ spotify: e.currentTarget.value })}
        error={errors.spotify}
      />
    </>
  );
}

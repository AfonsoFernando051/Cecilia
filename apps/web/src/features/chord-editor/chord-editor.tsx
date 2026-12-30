'use client';

import { listKeys, formatKey, parseChordPro } from '@missa/chords';
import {
  editSongTags,
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  MEDIA_REFERENCE_MAX_LENGTH,
  SONG_GENRES,
  SONG_THEMES,
} from '@missa/domain';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { KeyStepper } from '../../components/key-stepper';
import { TagCheckboxes } from '../../components/tag-checkboxes';
import { VersionOfField } from '../../components/version-of-field';
import { ErrorState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { SelectField, TextAreaField, TextField } from '../../components/ui/field';
import {
  describeDiagnostic,
  useSongSubmission,
  useImportUndo,
  type SongDraft,
  type SongTarget,
  useMessages,
} from '@missa/app-core';
import { SheetImport } from '../sheet-import/sheet-import';
import { ArtistFields } from './artist-fields';
import { MelodyFields } from './melody-fields';

const KEYS = [...listKeys('major'), ...listKeys('minor')].map(formatKey);

export const EMPTY_DRAFT: SongDraft = {
  title: '',
  artists: [''],
  originalKey: 'G',
  chordPro: '',
  moments: [],
  seasons: [],
  themes: [],
  genres: [],
  youtube: '',
  spotify: '',
  authorized: false,
};

interface ChordEditorProps {
  readonly target: SongTarget;
  readonly initial: SongDraft;
}

/**
 * Editor ChordPro com prévia e envio para moderação (RF07, RF08, simulado). Numa nova
 * versão, o título fica fixo.
 */
export function ChordEditor({ target, initial }: ChordEditorProps) {
  const t = useMessages();
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const imported = useImportUndo(draft, setDraft);
  const { errors, failure, pending, submit } = useSongSubmission(target);
  const diagnostics = [...parseChordPro(draft.chordPro).diagnostics].sort(
    (a, b) => a.line - b.line,
  );

  const update = (next: Partial<SongDraft>) => {
    setSubmittedId(null);
    imported.forget();
    setDraft((current) => editSongTags(current, next));
  };

  const applyImport: typeof imported.apply = (sheet) => {
    setSubmittedId(null);
    setPreviewKey(null);
    imported.apply(sheet);
  };

  const undo = imported.undo;
  const undoImport =
    undo &&
    (() => {
      setSubmittedId(null);
      setPreviewKey(null);
      undo();
    });

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const id = await submit(draft);
    if (!id) return;
    if (target.kind === 'new') setSubmittedId(id);
    router.replace(`/songs/${id}`);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form className="grid content-start gap-4" onSubmit={onSubmit} noValidate>
        {target.kind === 'new' && (
          <TextField
            label={t.editor.title}
            value={draft.title}
            onChange={(e) => update({ title: e.currentTarget.value })}
            error={errors.title}
          />
        )}
        <ArtistFields
          value={draft.artists}
          onChange={(artists) => update({ artists })}
          error={errors.artists}
        />
        {target.kind === 'new' && (
          <VersionOfField
            value={draft.versionOf ?? null}
            onChange={(versionOf) => update({ versionOf })}
            title={draft.title}
            error={errors.versionOf}
          />
        )}
        <SelectField
          label={t.editor.originalKey}
          value={draft.originalKey}
          onChange={(e) => {
            update({ originalKey: e.currentTarget.value });
            setPreviewKey(null);
          }}
        >
          {KEYS.map((key) => (
            <option key={key} value={key}>
              {key}
            </option>
          ))}
        </SelectField>
        <SheetImport onImport={applyImport} onUndo={undoImport} />
        <TextAreaField
          label={t.editor.chordPro}
          rows={12}
          className="font-mono"
          spellCheck={false}
          placeholder={t.editor.example}
          hint={t.editor.chordProHint}
          value={draft.chordPro}
          onChange={(e) => update({ chordPro: e.currentTarget.value })}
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
          onChange={(lowest, highest) => update({ melodyLowest: lowest, melodyHighest: highest })}
          error={errors.melody}
        />
        <TagCheckboxes
          legend={t.editor.themes}
          hint={
            target.kind === 'new'
              ? t.editor.themesHint
              : `${t.editor.themesHint} ${t.editor.versionTagsHint}`
          }
          options={SONG_THEMES}
          labels={t.themes}
          selected={draft.themes}
          onChange={(themes) => update({ themes })}
        />
        {/* Momento e tempo litúrgico só existem na música da missa. */}
        {draft.themes.includes('mass') && (
          <>
            <TagCheckboxes
              legend={t.editor.moments}
              options={LITURGICAL_MOMENTS}
              labels={t.moments}
              selected={draft.moments}
              onChange={(moments) => update({ moments })}
            />
            <TagCheckboxes
              legend={t.editor.seasons}
              hint={t.editor.seasonsHint}
              options={LITURGICAL_SEASONS}
              labels={t.seasons}
              selected={draft.seasons}
              onChange={(seasons) => update({ seasons })}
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
            onChange={(genres) => update({ genres })}
          />
        )}
        <TextField
          label={t.editor.youtube}
          type="url"
          hint={target.kind === 'new' ? t.editor.linksHint : t.editor.versionLinksHint}
          maxLength={MEDIA_REFERENCE_MAX_LENGTH}
          value={draft.youtube}
          onChange={(e) => update({ youtube: e.currentTarget.value })}
          error={errors.youtube}
        />
        <TextField
          label={t.editor.spotify}
          type="url"
          maxLength={MEDIA_REFERENCE_MAX_LENGTH}
          value={draft.spotify}
          onChange={(e) => update({ spotify: e.currentTarget.value })}
          error={errors.spotify}
        />
        <div className="grid gap-1">
          <label className="flex min-h-11 items-start gap-3 font-normal">
            <input
              type="checkbox"
              checked={draft.authorized}
              onChange={(e) => update({ authorized: e.currentTarget.checked })}
            />
            {t.editor.declaration}
          </label>
          {errors.authorized && <p className="field-error">{errors.authorized}</p>}
        </div>
        {failure !== null && <ErrorState error={failure} />}
        {/* Enviada, a cifra só volta a ser enviável se algo mudar, para não duplicar. */}
        <Button
          type="submit"
          disabled={pending || submittedId !== null}
          className="justify-self-start"
        >
          {t.editor.submit}
        </Button>
        {submittedId && (
          <p role="status" className="font-semibold text-success">
            {t.editor.submitted}{' '}
            <Link href={`/songs/${submittedId}`}>{t.editor.viewSubmission}</Link>
          </p>
        )}
      </form>
      <section className="grid content-start gap-3" aria-labelledby="preview-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="preview-title">{t.editor.preview}</h2>
          <KeyStepper
            label={t.editor.previewKey}
            value={previewKey ?? draft.originalKey}
            originalKey={draft.originalKey}
            onChange={setPreviewKey}
          />
        </div>
        <div className="panel min-h-40 p-4">
          {draft.chordPro.trim() ? (
            <TransposedChordSheet
              source={draft.chordPro}
              originalKey={draft.originalKey}
              displayKey={previewKey ?? draft.originalKey}
            />
          ) : (
            <p className="text-muted-foreground">{t.editor.previewEmpty}</p>
          )}
        </div>
      </section>
    </div>
  );
}

'use client';

import { editSongTags } from '@missa/domain';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { KeyStepper } from '../../components/key-stepper';
import { ErrorState } from '../../components/states';
import { Button } from '../../components/ui/button';
import {
  useSongSubmission,
  useImportUndo,
  type SongDraft,
  type SongTarget,
  useMessages,
} from '@missa/app-core';
import { SheetImport } from '../sheet-import/sheet-import';
import { SongFields } from './song-fields';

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
  const update = (next: Partial<SongDraft>) => {
    setSubmittedId(null);
    imported.forget();
    setDraft((current) => editSongTags(current, next));
  };

  const change = (next: Partial<SongDraft>) => {
    update(next);
    if (next.originalKey !== undefined) setPreviewKey(null);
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
        <SongFields
          isNew={target.kind === 'new'}
          draft={draft}
          errors={errors}
          onChange={change}
          beforeSheet={<SheetImport onImport={applyImport} onUndo={undoImport} />}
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

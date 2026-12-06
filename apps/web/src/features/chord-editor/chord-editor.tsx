'use client';

import { listKeys, formatKey, parseChordPro } from '@missa/chords';
import { LITURGICAL_MOMENTS, momentLabels } from '@missa/domain';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { KeyStepper } from '../../components/key-stepper';
import { ErrorState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { SelectField, TextAreaField, TextField } from '../../components/ui/field';
import {
  describeDiagnostic,
  useSongSubmission,
  type ImportedChordSheet,
  type SongDraft,
  type SongTarget,
} from '@missa/app-core';
import { PdfImport } from '../pdf-import/pdf-import';

const KEYS = [...listKeys('major'), ...listKeys('minor')].map(formatKey);
const EXAMPLE = '{start_of_chorus: Refrão}\n[G]Escreva a sua [D]letra aqui\n{end_of_chorus}';

export const EMPTY_DRAFT: SongDraft = {
  title: '',
  artist: '',
  originalKey: 'G',
  chordPro: '',
  moments: [],
  authorized: false,
};

/** Cifra e tom de antes da importação, para desfazê-la. */
type BeforeImport = Pick<SongDraft, 'chordPro' | 'originalKey'>;

interface ChordEditorProps {
  readonly target: SongTarget;
  readonly initial: SongDraft;
}

/**
 * Editor ChordPro com prévia e envio para moderação (RF07, RF08, simulado). Numa nova
 * versão, título, artista e momentos são os da música e não aparecem para edição.
 */
export function ChordEditor({ target, initial }: ChordEditorProps) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [beforeImport, setBeforeImport] = useState<BeforeImport | null>(null);
  const { errors, failure, pending, submit } = useSongSubmission(target);
  const diagnostics = [...parseChordPro(draft.chordPro).diagnostics].sort(
    (a, b) => a.line - b.line,
  );

  const update = (next: Partial<SongDraft>) => {
    setSubmittedId(null);
    // Depois de editar, desfazer a importação apagaria a edição.
    setBeforeImport(null);
    setDraft((current) => ({ ...current, ...next }));
  };

  const applyImport = ({ chordPro, originalKey }: ImportedChordSheet) => {
    setSubmittedId(null);
    setPreviewKey(null);
    setBeforeImport({ chordPro: draft.chordPro, originalKey: draft.originalKey });
    setDraft((current) => ({
      ...current,
      chordPro,
      originalKey: originalKey ?? current.originalKey,
    }));
  };

  const undoImport = (previous: BeforeImport) => {
    setPreviewKey(null);
    setBeforeImport(null);
    setDraft((current) => ({ ...current, ...previous }));
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const id = await submit(draft);
    if (!id) return;
    // Uma nova versão volta à música, onde a proposta aparece em moderação.
    if (target.kind === 'new') setSubmittedId(id);
    else router.replace(`/songs/${id}`);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form className="grid content-start gap-4" onSubmit={onSubmit} noValidate>
        {target.kind === 'new' && (
          <>
            <TextField
              label="Título"
              value={draft.title}
              onChange={(e) => update({ title: e.currentTarget.value })}
              error={errors.title}
            />
            <TextField
              label="Artista ou autor"
              value={draft.artist}
              onChange={(e) => update({ artist: e.currentTarget.value })}
              error={errors.artist}
            />
          </>
        )}
        <SelectField
          label="Tom original"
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
        <PdfImport
          onImport={applyImport}
          onUndo={beforeImport && (() => undoImport(beforeImport))}
        />
        <TextAreaField
          label="Cifra em ChordPro"
          rows={12}
          className="font-mono"
          spellCheck={false}
          placeholder={EXAMPLE}
          hint="Acordes entre colchetes antes da sílaba, ex.: [G]palavra."
          value={draft.chordPro}
          onChange={(e) => update({ chordPro: e.currentTarget.value })}
          error={errors.chordPro}
        />
        {diagnostics.length > 0 && (
          <ul aria-label="Problemas na cifra" className="notice notice-warning grid gap-1 text-sm">
            {diagnostics.map((diagnostic, index) => (
              <li key={index}>{describeDiagnostic(diagnostic)}</li>
            ))}
          </ul>
        )}
        {target.kind === 'new' && (
          <fieldset className="grid gap-2">
            <legend className="text-sm font-semibold">Momentos indicados</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {LITURGICAL_MOMENTS.map((moment) => (
                <label key={moment} className="flex min-h-11 items-center gap-2 font-normal">
                  <input
                    type="checkbox"
                    checked={draft.moments.includes(moment)}
                    onChange={(e) =>
                      update({
                        moments: e.currentTarget.checked
                          ? [...draft.moments, moment]
                          : draft.moments.filter((m) => m !== moment),
                      })
                    }
                  />
                  {momentLabels[moment]}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="grid gap-1">
          <label className="flex min-h-11 items-start gap-3 font-normal">
            <input
              type="checkbox"
              checked={draft.authorized}
              onChange={(e) => update({ authorized: e.currentTarget.checked })}
            />
            Declaro que tenho autorização para compartilhar esta letra e cifra.
          </label>
          {errors.authorized && <p className="field-error">{errors.authorized}</p>}
        </div>
        {failure !== null && <ErrorState error={failure} />}
        <Button type="submit" disabled={pending} className="justify-self-start">
          Enviar para moderação
        </Button>
        {submittedId && (
          <p role="status" className="font-semibold text-success">
            Envio registrado: aguarda moderação.{' '}
            <Link href={`/songs/${submittedId}`}>Ver envio</Link>
          </p>
        )}
      </form>
      <section className="grid content-start gap-3" aria-labelledby="preview-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="preview-title">Prévia</h2>
          <KeyStepper
            label="Tom da prévia"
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
            <p className="text-muted-foreground">A prévia aparece enquanto você escreve.</p>
          )}
        </div>
      </section>
    </div>
  );
}

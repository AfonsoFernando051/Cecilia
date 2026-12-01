'use client';

import { listKeys, formatKey, parseChordPro } from '@missa/chords';
import { LITURGICAL_MOMENTS, momentLabels, type LiturgicalMoment } from '@missa/domain';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { KeyStepper } from '../../components/key-stepper';
import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { ErrorState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { SelectField, TextAreaField, TextField } from '../../components/ui/field';
import { useApi } from '../../providers/data-provider';
import { describeDiagnostic } from './describe-diagnostic';

const KEYS = [...listKeys('major'), ...listKeys('minor')].map(formatKey);
const EXAMPLE = '{start_of_chorus: Refrão}\n[G]Escreva a sua [D]letra aqui\n{end_of_chorus}';

interface Draft {
  title: string;
  artist: string;
  originalKey: string;
  chordPro: string;
  moments: readonly LiturgicalMoment[];
  authorized: boolean;
}

type FieldErrors = Partial<Record<'title' | 'artist' | 'chordPro' | 'authorized', string>>;

function validate(draft: Draft, hasErrors: boolean): FieldErrors {
  const errors: FieldErrors = {};
  if (!draft.title.trim()) errors.title = 'Informe o título.';
  if (!draft.artist.trim()) errors.artist = 'Informe o artista ou autor.';
  if (!draft.chordPro.trim()) errors.chordPro = 'Escreva a cifra.';
  else if (hasErrors) errors.chordPro = 'Corrija os erros da cifra antes de enviar.';
  if (!draft.authorized) errors.authorized = 'Confirme a autorização para enviar.';
  return errors;
}

/** Editor ChordPro com prévia e envio para moderação (RF07, RF08, simulado). */
export function ChordEditorScreen() {
  const api = useApi();
  const [draft, setDraft] = useState<Draft>({
    title: '',
    artist: '',
    originalKey: 'G',
    chordPro: '',
    moments: [],
    authorized: false,
  });
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const diagnostics = [...parseChordPro(draft.chordPro).diagnostics].sort(
    (a, b) => a.line - b.line,
  );

  const update = (next: Partial<Draft>) => {
    setSubmittedId(null);
    setDraft((current) => ({ ...current, ...next }));
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validate(
      draft,
      diagnostics.some((d) => d.severity === 'error'),
    );
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setPending(true);
    setFailure(null);
    try {
      const song = await api.songs.submit({
        title: draft.title,
        artist: draft.artist,
        chordPro: draft.chordPro,
        originalKey: draft.originalKey,
        moments: draft.moments,
      });
      setSubmittedId(song.id);
    } catch (caught) {
      setFailure(caught);
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Nova cifra"
        description={
          <p className="flex flex-wrap items-center gap-2">
            <MockBadge label="Envio simulado" />
            Envie somente conteúdo que você tem autorização para compartilhar.
          </p>
        }
      />
      <div className="grid gap-8 lg:grid-cols-2">
        <form className="grid content-start gap-4" onSubmit={onSubmit} noValidate>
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
            <ul
              aria-label="Problemas na cifra"
              className="notice notice-warning grid gap-1 text-sm"
            >
              {diagnostics.map((diagnostic, index) => (
                <li key={index}>{describeDiagnostic(diagnostic)}</li>
              ))}
            </ul>
          )}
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
    </>
  );
}

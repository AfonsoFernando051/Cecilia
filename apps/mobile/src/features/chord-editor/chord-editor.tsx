import { formatKey, listKeys, parseChordPro } from '@missa/chords';
import {
  describeDiagnostic,
  useImportUndo,
  useSongSubmission,
  type SongDraft,
  type SongTarget,
  useMessages,
} from '@missa/app-core';
import { LITURGICAL_MOMENTS, MEDIA_REFERENCE_MAX_LENGTH } from '@missa/domain';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { ChordSheet } from '../../ui/chord-sheet';
import { Panel } from '../../ui/panel';
import { SelectField } from '../../ui/select-field';
import { ErrorState, StatusMessage } from '../../ui/states';
import { SwitchRow } from '../../ui/switch-row';
import { Heading, Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { PdfImport } from '../pdf-import/pdf-import';

const KEYS = [...listKeys('major'), ...listKeys('minor')].map((key) => {
  const name = formatKey(key);
  return { value: name, label: name };
});

export const EMPTY_DRAFT: SongDraft = {
  title: '',
  artist: '',
  originalKey: 'G',
  chordPro: '',
  moments: [],
  youtube: '',
  spotify: '',
  authorized: false,
};

interface ChordEditorProps {
  readonly target: SongTarget;
  readonly initial: SongDraft;
}

/**
 * Editor ChordPro com prévia e envio simulado para moderação (RF07, RF08). Numa nova
 * versão, título, artista e momentos são os da música e não aparecem para edição.
 */
export function ChordEditor({ target, initial }: ChordEditorProps) {
  const t = useMessages();
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const imported = useImportUndo(draft, setDraft);
  const { errors, failure, pending, submit } = useSongSubmission(target);
  const diagnostics = [...parseChordPro(draft.chordPro).diagnostics].sort(
    (a, b) => a.line - b.line,
  );

  const update = (next: Partial<SongDraft>) => {
    setSubmittedId(null);
    imported.forget();
    setDraft((current) => ({ ...current, ...next }));
  };

  const applyImport: typeof imported.apply = (sheet) => {
    setSubmittedId(null);
    imported.apply(sheet);
  };

  const send = async () => {
    const id = await submit(draft);
    if (!id) return;
    // Uma nova versão volta à música, onde a proposta aparece em moderação.
    if (target.kind === 'new') setSubmittedId(id);
    else if (router.canGoBack()) router.back();
    else router.replace(`/songs/${id}`);
  };

  return (
    <>
      {target.kind === 'new' && (
        <>
          <TextField
            label="Título"
            value={draft.title}
            onChangeText={(title) => update({ title })}
            error={errors.title}
          />
          <TextField
            label="Artista ou autor"
            value={draft.artist}
            onChangeText={(artist) => update({ artist })}
            error={errors.artist}
          />
        </>
      )}
      <SelectField
        label="Tom original"
        value={draft.originalKey}
        options={KEYS}
        onChange={(originalKey) => update({ originalKey })}
      />
      <PdfImport onImport={applyImport} onUndo={imported.undo} />
      <TextField
        label="Cifra em ChordPro"
        value={draft.chordPro}
        onChangeText={(chordPro) => update({ chordPro })}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        hint="Acordes entre colchetes antes da sílaba, ex.: [G]palavra."
        error={errors.chordPro}
      />
      {diagnostics.map((diagnostic, index) => (
        <Muted key={index}>{describeDiagnostic(diagnostic, t)}</Muted>
      ))}
      <Heading>Prévia</Heading>
      <Panel>
        {draft.chordPro.trim() ? (
          <ChordSheet
            source={draft.chordPro}
            originalKey={draft.originalKey}
            displayKey={draft.originalKey}
          />
        ) : (
          <Muted>A prévia aparece enquanto você escreve.</Muted>
        )}
      </Panel>
      {target.kind === 'new' && (
        <>
          <Heading>Momentos indicados</Heading>
          {LITURGICAL_MOMENTS.map((moment) => (
            <SwitchRow
              key={moment}
              label={t.moments[moment]}
              value={draft.moments.includes(moment)}
              onChange={(selected) =>
                update({
                  moments: selected
                    ? [...draft.moments, moment]
                    : draft.moments.filter((m) => m !== moment),
                })
              }
            />
          ))}
        </>
      )}
      {target.kind === 'new' && (
        <>
          <TextField
            label="Link do YouTube (opcional)"
            hint="Onde ouvir a música. A moderação confere junto com a cifra."
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={MEDIA_REFERENCE_MAX_LENGTH}
            value={draft.youtube}
            onChangeText={(youtube) => update({ youtube })}
            error={errors.youtube}
          />
          <TextField
            label="Link do Spotify (opcional)"
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={MEDIA_REFERENCE_MAX_LENGTH}
            value={draft.spotify}
            onChangeText={(spotify) => update({ spotify })}
            error={errors.spotify}
          />
        </>
      )}
      <SwitchRow
        label="Declaro que tenho autorização para compartilhar esta letra e cifra."
        accessibilityLabel="Declaro que tenho autorização para compartilhar"
        value={draft.authorized}
        onChange={(authorized) => update({ authorized })}
      />
      {errors.authorized && <Muted>{errors.authorized}</Muted>}
      {failure !== null && <ErrorState error={failure} />}
      <Button label="Enviar para moderação" disabled={pending} onPress={() => void send()} />
      {submittedId && (
        <>
          <StatusMessage>Envio registrado: aguarda moderação.</StatusMessage>
          <Button
            label="Ver envio"
            variant="outline"
            onPress={() => router.push(`/songs/${submittedId}`)}
          />
        </>
      )}
    </>
  );
}

import { formatKey, listKeys, parseChordPro } from '@missa/chords';
import {
  describeDiagnostic,
  useApi,
  validateSongSubmission,
  type SongSubmissionErrors,
} from '@missa/app-core';
import { LITURGICAL_MOMENTS, momentLabels, type LiturgicalMoment } from '@missa/domain';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { ChordSheet } from '../../ui/chord-sheet';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { ErrorState, StatusMessage } from '../../ui/states';
import { SwitchRow } from '../../ui/switch-row';
import { Heading, Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';

const KEYS = [...listKeys('major'), ...listKeys('minor')].map((key) => {
  const name = formatKey(key);
  return { value: name, label: name };
});

interface Draft {
  title: string;
  artist: string;
  originalKey: string;
  chordPro: string;
  moments: readonly LiturgicalMoment[];
  authorized: boolean;
}

const EMPTY: Draft = {
  title: '',
  artist: '',
  originalKey: 'G',
  chordPro: '',
  moments: [],
  authorized: false,
};

/** Editor ChordPro com prévia e envio simulado para moderação (RF07, RF08). */
export function ChordEditorScreen() {
  const api = useApi();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<SongSubmissionErrors>({});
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

  const submit = async () => {
    const found = validateSongSubmission(draft);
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
    <Screen title="Nova cifra" back>
      <Badge label="Envio simulado" tone="mock" />
      <Muted>Envie somente conteúdo que você tem autorização para compartilhar.</Muted>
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
      <SelectField
        label="Tom original"
        value={draft.originalKey}
        options={KEYS}
        onChange={(originalKey) => update({ originalKey })}
      />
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
        <Muted key={index}>{describeDiagnostic(diagnostic)}</Muted>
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
      <Heading>Momentos indicados</Heading>
      {LITURGICAL_MOMENTS.map((moment) => (
        <SwitchRow
          key={moment}
          label={momentLabels[moment]}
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
      <SwitchRow
        label="Declaro que tenho autorização para compartilhar esta letra e cifra."
        accessibilityLabel="Declaro que tenho autorização para compartilhar"
        value={draft.authorized}
        onChange={(authorized) => update({ authorized })}
      />
      {errors.authorized && <Muted>{errors.authorized}</Muted>}
      {failure !== null && <ErrorState error={failure} />}
      <Button label="Enviar para moderação" disabled={pending} onPress={() => void submit()} />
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
    </Screen>
  );
}

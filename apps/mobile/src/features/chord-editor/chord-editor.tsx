import { formatKey, listKeys, parseChordPro } from '@missa/chords';
import {
  describeDiagnostic,
  useImportUndo,
  useSongSubmission,
  type SongDraft,
  type SongTarget,
  useMessages,
} from '@missa/app-core';
import { LITURGICAL_MOMENTS, LITURGICAL_SEASONS, MEDIA_REFERENCE_MAX_LENGTH } from '@missa/domain';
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
  seasons: [],
  youtube: '',
  spotify: '',
  authorized: false,
};

interface TagSwitchesProps<Tag extends string> {
  readonly options: readonly Tag[];
  readonly labels: Readonly<Record<Tag, string>>;
  readonly selected: readonly Tag[];
  readonly onChange: (selected: Tag[]) => void;
}

function TagSwitches<Tag extends string>(props: TagSwitchesProps<Tag>) {
  const { options, labels, selected, onChange } = props;
  return options.map((option) => (
    <SwitchRow
      key={option}
      label={labels[option]}
      value={selected.includes(option)}
      onChange={(on) =>
        onChange(on ? [...selected, option] : selected.filter((other) => other !== option))
      }
    />
  ));
}

interface ChordEditorProps {
  readonly target: SongTarget;
  readonly initial: SongDraft;
}

/**
 * Editor ChordPro com prévia e envio simulado para moderação (RF07, RF08). Numa nova
 * versão, título, artista, momentos e tempos são os da música e não aparecem para edição.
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
            label={t.editor.title}
            value={draft.title}
            onChangeText={(title) => update({ title })}
            error={errors.title}
          />
          <TextField
            label={t.editor.artist}
            value={draft.artist}
            onChangeText={(artist) => update({ artist })}
            error={errors.artist}
          />
        </>
      )}
      <SelectField
        label={t.editor.originalKey}
        value={draft.originalKey}
        options={KEYS}
        onChange={(originalKey) => update({ originalKey })}
      />
      <PdfImport onImport={applyImport} onUndo={imported.undo} />
      <TextField
        label={t.editor.chordPro}
        value={draft.chordPro}
        onChangeText={(chordPro) => update({ chordPro })}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        hint={t.editor.chordProHint}
        error={errors.chordPro}
      />
      {diagnostics.map((diagnostic, index) => (
        <Muted key={index}>{describeDiagnostic(diagnostic, t)}</Muted>
      ))}
      <Heading>{t.editor.preview}</Heading>
      <Panel>
        {draft.chordPro.trim() ? (
          <ChordSheet
            source={draft.chordPro}
            originalKey={draft.originalKey}
            displayKey={draft.originalKey}
          />
        ) : (
          <Muted>{t.editor.previewEmpty}</Muted>
        )}
      </Panel>
      {target.kind === 'new' && (
        <>
          <Heading>{t.editor.moments}</Heading>
          <TagSwitches
            options={LITURGICAL_MOMENTS}
            labels={t.moments}
            selected={draft.moments}
            onChange={(moments) => update({ moments })}
          />
          <Heading>{t.editor.seasons}</Heading>
          <Muted>{t.editor.seasonsHint}</Muted>
          <TagSwitches
            options={LITURGICAL_SEASONS}
            labels={t.seasons}
            selected={draft.seasons}
            onChange={(seasons) => update({ seasons })}
          />
        </>
      )}
      {target.kind === 'new' && (
        <>
          <TextField
            label={t.editor.youtube}
            hint={t.editor.linksHint}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={MEDIA_REFERENCE_MAX_LENGTH}
            value={draft.youtube}
            onChangeText={(youtube) => update({ youtube })}
            error={errors.youtube}
          />
          <TextField
            label={t.editor.spotify}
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
        label={t.editor.declaration}
        accessibilityLabel={t.editor.shortDeclaration}
        value={draft.authorized}
        onChange={(authorized) => update({ authorized })}
      />
      {errors.authorized && <Muted>{errors.authorized}</Muted>}
      {failure !== null && <ErrorState error={failure} />}
      <Button label={t.editor.submit} disabled={pending} onPress={() => void send()} />
      {submittedId && (
        <>
          <StatusMessage>{t.editor.submitted}</StatusMessage>
          <Button
            label={t.editor.viewSubmission}
            variant="outline"
            onPress={() => router.push(`/songs/${submittedId}`)}
          />
        </>
      )}
    </>
  );
}

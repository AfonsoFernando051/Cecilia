import { formatKey, listKeys, parseChordPro } from '@missa/chords';
import {
  describeDiagnostic,
  useImportUndo,
  useSongSubmission,
  type SongDraft,
  type SongTarget,
  useMessages,
} from '@missa/app-core';
import {
  editSongTags,
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  MEDIA_REFERENCE_MAX_LENGTH,
  SONG_GENRES,
  SONG_THEMES,
} from '@missa/domain';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { ChordSheet } from '../../ui/chord-sheet';
import { Panel } from '../../ui/panel';
import { SelectField } from '../../ui/select-field';
import { useScreenNotice } from '../../ui/screen';
import { ErrorState } from '../../ui/states';
import { SwitchRow } from '../../ui/switch-row';
import { TagSwitches } from '../../ui/tag-switches';
import { Heading, Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { VersionOfField } from '../../ui/version-of-field';
import { SheetImport } from '../sheet-import/sheet-import';
import { ArtistFields } from './artist-fields';
import { MelodyFields } from './melody-fields';

const KEYS = [...listKeys('major'), ...listKeys('minor')].map((key) => {
  const name = formatKey(key);
  return { value: name, label: name };
});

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
 * Editor ChordPro com prévia e envio simulado para moderação (RF07, RF08). Numa nova
 * versão, o título fica fixo.
 */
export function ChordEditor({ target, initial }: ChordEditorProps) {
  const t = useMessages();
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const imported = useImportUndo(draft, setDraft);
  const { errors, failure, pending, submit } = useSongSubmission(target);
  useScreenNotice(submittedId ? t.editor.submitted : null);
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
    imported.apply(sheet);
  };

  const undo = imported.undo;
  const undoImport =
    undo &&
    (() => {
      setSubmittedId(null);
      undo();
    });

  const send = async () => {
    const id = await submit(draft);
    if (!id) return;
    if (target.kind === 'new') setSubmittedId(id);
    if (target.kind === 'new-version' && router.canGoBack()) router.back();
    else router.replace(`/songs/${id}`);
  };

  return (
    <>
      {target.kind === 'new' && (
        <TextField
          label={t.editor.title}
          value={draft.title}
          onChangeText={(title) => update({ title })}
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
        options={KEYS}
        onChange={(originalKey) => update({ originalKey })}
      />
      <SheetImport onImport={applyImport} onUndo={undoImport} />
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
      <MelodyFields
        lowest={draft.melodyLowest ?? null}
        highest={draft.melodyHighest ?? null}
        onChange={(lowest, highest) => update({ melodyLowest: lowest, melodyHighest: highest })}
        error={errors.melody}
      />
      <Heading>{t.editor.themes}</Heading>
      <Muted>{t.editor.themesHint}</Muted>
      {target.kind === 'new-version' && <Muted>{t.editor.versionTagsHint}</Muted>}
      <TagSwitches
        options={SONG_THEMES}
        labels={t.themes}
        selected={draft.themes}
        onChange={(themes) => update({ themes })}
      />
      {/* Momento e tempo litúrgico só existem na música da missa. */}
      {draft.themes.includes('mass') && (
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
      {/* Gênero só existe na música de Resenha/Fraternidade. */}
      {draft.themes.includes('fellowship') && (
        <>
          <Heading>{t.editor.genres}</Heading>
          <Muted>{t.editor.genresHint}</Muted>
          <TagSwitches
            options={SONG_GENRES}
            labels={t.genres}
            selected={draft.genres}
            onChange={(genres) => update({ genres })}
          />
        </>
      )}
      <TextField
        label={t.editor.youtube}
        hint={target.kind === 'new' ? t.editor.linksHint : t.editor.versionLinksHint}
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
      <SwitchRow
        label={t.editor.declaration}
        accessibilityLabel={t.editor.shortDeclaration}
        value={draft.authorized}
        onChange={(authorized) => update({ authorized })}
      />
      {errors.authorized && <Muted>{errors.authorized}</Muted>}
      {failure !== null && <ErrorState error={failure} />}
      {/* Enviada, a cifra só volta a ser enviável se algo mudar, para não duplicar. */}
      <Button
        label={t.editor.submit}
        disabled={pending || submittedId !== null}
        onPress={() => void send()}
      />
      {submittedId && (
        <Button
          label={t.editor.viewSubmission}
          variant="outline"
          onPress={() => router.push(`/songs/${submittedId}`)}
        />
      )}
    </>
  );
}

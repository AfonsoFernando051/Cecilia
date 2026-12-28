import { useMainSongSearch, useMessages, type VersionDraft } from '@missa/app-core';
import { SHEET_KINDS, type MainSong } from '@missa/domain';
import { View } from 'react-native';
import { useTheme } from '../theme/theme';
import { Button } from './button';
import { ListRow } from './panel';
import { SelectField } from './select-field';
import { ErrorState } from './states';
import { Muted, Strong } from './text';
import { TextField } from './text-field';

interface VersionOfFieldProps {
  /** Ausente quando a música é a principal. */
  readonly value: VersionDraft | null;
  readonly onChange: (value: VersionDraft | null) => void;
  /** O título da música, por onde a busca da principal começa. */
  readonly title: string;
  /** A própria música, que não pode ser versão dela mesma. */
  readonly songId?: string;
  readonly error?: string | null | undefined;
}

/** Principal, ou versão de outra música da Biblioteca (BR58). */
export function VersionOfField({ value, onChange, title, songId, error }: VersionOfFieldProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const texts = t.versions.choice;
  return (
    <View style={{ gap: spacing[3] }}>
      <SelectField
        label={texts.label}
        value={value ? 'version' : 'principal'}
        options={[
          { value: 'principal', label: texts.principal },
          { value: 'version', label: texts.version },
        ]}
        onChange={(chosen) =>
          onChange(chosen === 'version' ? (value ?? { main: null, kind: 'complete' }) : null)
        }
      />
      <Muted>{texts.hint}</Muted>
      {value &&
        (value.main ? (
          <>
            <Strong>{texts.chosen(value.main.title, value.main.artist)}</Strong>
            <Button
              label={texts.change}
              variant="outline"
              onPress={() => onChange({ ...value, main: null })}
            />
          </>
        ) : (
          <MainSongSearch
            title={title}
            songId={songId}
            error={error}
            onChoose={(main) => onChange({ ...value, main })}
          />
        ))}
      {value && (
        <SelectField
          label={texts.kind}
          value={value.kind}
          options={SHEET_KINDS.map((kind) => ({ value: kind, label: t.versions.kinds[kind] }))}
          onChange={(kind) => onChange({ ...value, kind })}
        />
      )}
    </View>
  );
}

function MainSongSearch({
  title,
  songId,
  error,
  onChoose,
}: {
  readonly title: string;
  readonly songId: string | undefined;
  readonly error: string | null | undefined;
  readonly onChoose: (main: MainSong) => void;
}) {
  const t = useMessages();
  const { spacing } = useTheme();
  const texts = t.versions.choice;
  const { text, change, submit, songs, found } = useMainSongSearch(title, songId);
  return (
    <View style={{ gap: spacing[2] }}>
      <TextField
        label={texts.search}
        value={text}
        onChangeText={change}
        onSubmitEditing={submit}
        returnKeyType="search"
        autoCorrect={false}
        error={error}
      />
      {found.isError && <ErrorState error={found.error} onRetry={() => void found.refetch()} />}
      {found.isSuccess && songs.length === 0 && (
        <Muted accessibilityLiveRegion="polite">{texts.none}</Muted>
      )}
      {songs.map(({ id, title: name, artist }) => (
        <ListRow
          key={id}
          title={name}
          subtitle={artist}
          onPress={() => onChoose({ id, title: name, artist })}
        />
      ))}
    </View>
  );
}

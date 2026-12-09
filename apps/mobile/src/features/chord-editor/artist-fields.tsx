import { useArtistSuggestions, useMessages } from '@missa/app-core';
import { MAX_SONG_ARTISTS } from '@missa/domain';
import { View } from 'react-native';
import { Button } from '../../ui/button';
import { TextField } from '../../ui/text-field';

interface ArtistFieldsProps {
  readonly value: readonly string[];
  readonly onChange: (artists: readonly string[]) => void;
  readonly error?: string | undefined;
}

/** Um campo por artista, com sugestão dos já cadastrados (ADR-030). */
export function ArtistFields({ value, onChange, error }: ArtistFieldsProps) {
  const t = useMessages();
  const replace = (position: number, name: string) =>
    onChange(value.map((current, index) => (index === position ? name : current)));
  const remove = (position: number) => onChange(value.filter((_, index) => index !== position));

  return (
    <View style={{ gap: 12 }}>
      {value.map((name, position) => (
        <ArtistField
          // A posição é a identidade do campo: não há outra, e a ordem é o crédito.
          key={position}
          label={position === 0 ? t.editor.artist : t.editor.artistN(position + 1)}
          name={name}
          error={position === 0 ? error : undefined}
          onChange={(next) => replace(position, next)}
          onRemove={
            value.length > 1
              ? { label: t.editor.removeArtist(position + 1), run: () => remove(position) }
              : undefined
          }
        />
      ))}
      {value.length < MAX_SONG_ARTISTS && (
        <Button
          label={t.editor.addArtist}
          variant="outline"
          onPress={() => onChange([...value, ''])}
        />
      )}
    </View>
  );
}

interface ArtistFieldProps {
  readonly label: string;
  readonly name: string;
  readonly error: string | undefined;
  readonly onChange: (name: string) => void;
  readonly onRemove: { readonly label: string; readonly run: () => void } | undefined;
}

function ArtistField({ label, name, error, onChange, onRemove }: ArtistFieldProps) {
  const t = useMessages();
  const suggestions = useArtistSuggestions(name);
  return (
    <View style={{ gap: 8 }}>
      <TextField
        label={label}
        value={name}
        maxLength={200}
        autoCorrect={false}
        onChangeText={onChange}
        error={error}
      />
      {suggestions.map((suggestion) => (
        <Button
          key={suggestion}
          label={t.editor.useArtist(suggestion)}
          variant="ghost"
          onPress={() => onChange(suggestion)}
        />
      ))}
      {onRemove && <Button label={onRemove.label} variant="outline" onPress={onRemove.run} />}
    </View>
  );
}

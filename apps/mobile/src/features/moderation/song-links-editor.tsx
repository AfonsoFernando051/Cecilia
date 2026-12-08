import { useSongLinksEditor } from '@missa/app-core';
import { MEDIA_REFERENCE_MAX_LENGTH, type MediaProvider, type SongLinks } from '@missa/domain';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { useScreenNotice } from '../../ui/screen';
import { ErrorState } from '../../ui/states';
import { Heading } from '../../ui/text';
import { TextField } from '../../ui/text-field';

const FIELDS: readonly [MediaProvider, string][] = [
  ['youtube', 'Link do YouTube'],
  ['spotify', 'Link do Spotify'],
];

/** Só para moderadores: o link vale para todos os ministérios (BR19). */
export function SongLinksEditor({ songId, links }: { songId: string; links: SongLinks }) {
  const { spacing } = useTheme();
  const editor = useSongLinksEditor(songId, links);
  // No rodapé: os botões de ouvir surgem acima e empurrariam um aviso junto ao formulário.
  useScreenNotice(editor.saved ? 'Links salvos.' : null);

  return (
    <View style={{ gap: spacing[2] }}>
      <Heading>Links para ouvir</Heading>
      {FIELDS.map(([provider, label]) => (
        <TextField
          key={provider}
          label={label}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={MEDIA_REFERENCE_MAX_LENGTH}
          value={editor.fields[provider]}
          error={editor.errors[provider]}
          onChangeText={(text) => editor.change(provider, text)}
        />
      ))}
      <Button
        label="Salvar links"
        variant="outline"
        disabled={editor.pending}
        onPress={() => void editor.save()}
      />
      {editor.failure !== null && <ErrorState error={editor.failure} />}
    </View>
  );
}

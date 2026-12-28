import { useMessages, useVersionOfEditor } from '@missa/app-core';
import type { CatalogSong } from '@missa/domain';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { ErrorState, StatusMessage } from '../../ui/states';
import { Heading } from '../../ui/text';
import { VersionOfField } from '../../ui/version-of-field';

/** Só para moderadores: principal ou versão de outra vale para todos na Biblioteca (BR58). */
export function SongVersionOfEditor({ song }: { song: CatalogSong }) {
  const t = useMessages();
  const { spacing } = useTheme();
  const editor = useVersionOfEditor(song.id, song.versionOf);
  return (
    <View style={{ gap: spacing[2] }}>
      <Heading>{t.versions.editor.title}</Heading>
      <VersionOfField
        value={editor.draft}
        onChange={editor.change}
        title={song.title}
        songId={song.id}
        error={editor.error}
      />
      <Button
        label={t.versions.editor.save}
        variant="outline"
        disabled={editor.pending}
        onPress={() => void editor.save()}
      />
      {editor.saved && <StatusMessage>{t.versions.editor.saved}</StatusMessage>}
      {editor.failure !== null && <ErrorState error={editor.failure} />}
    </View>
  );
}

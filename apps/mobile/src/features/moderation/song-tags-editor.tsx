import { useMessages, useSongTagsEditor } from '@missa/app-core';
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  SONG_GENRES,
  SONG_THEMES,
  type SongTags,
} from '@missa/domain';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { ErrorState, StatusMessage } from '../../ui/states';
import { TagSwitches } from '../../ui/tag-switches';
import { Heading, Muted } from '../../ui/text';

/** Só para moderadores: as marcas valem para a busca e as sugestões de todos (BR21). */
export function SongTagsEditor({ songId, tags }: { songId: string; tags: SongTags }) {
  const t = useMessages();
  const { spacing } = useTheme();
  const editor = useSongTagsEditor(songId, tags);

  return (
    <View style={{ gap: spacing[2] }}>
      <Heading>{t.editor.themes}</Heading>
      <Muted>{t.editor.themesHint}</Muted>
      <TagSwitches
        options={SONG_THEMES}
        labels={t.themes}
        selected={editor.tags.themes}
        onChange={(themes) => editor.change({ themes })}
      />
      {/* Momento e tempo litúrgico só existem na música da missa. */}
      {editor.tags.themes.includes('mass') && (
        <>
          <Heading>{t.editor.moments}</Heading>
          <TagSwitches
            options={LITURGICAL_MOMENTS}
            labels={t.moments}
            selected={editor.tags.moments}
            onChange={(moments) => editor.change({ moments })}
          />
          <Heading>{t.editor.seasons}</Heading>
          <Muted>{t.editor.seasonsHint}</Muted>
          <TagSwitches
            options={LITURGICAL_SEASONS}
            labels={t.seasons}
            selected={editor.tags.seasons}
            onChange={(seasons) => editor.change({ seasons })}
          />
        </>
      )}
      {/* Gênero só existe na música de Resenha/Fraternidade. */}
      {editor.tags.themes.includes('fellowship') && (
        <>
          <Heading>{t.editor.genres}</Heading>
          <Muted>{t.editor.genresHint}</Muted>
          <TagSwitches
            options={SONG_GENRES}
            labels={t.genres}
            selected={editor.tags.genres}
            onChange={(genres) => editor.change({ genres })}
          />
        </>
      )}
      <Button
        label={t.moderation.tags.save}
        variant="outline"
        disabled={editor.pending}
        onPress={() => void editor.save()}
      />
      {editor.saved && <StatusMessage>{t.moderation.tags.saved}</StatusMessage>}
      {editor.failure !== null && <ErrorState error={editor.failure} />}
    </View>
  );
}

import type { Messages } from '@missa/i18n';
import { useMessages } from '@missa/app-core';
import type { SongLookup } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Muted, Strong } from '../../ui/text';

export const titleOf = (lookup: SongLookup, t: Messages) =>
  lookup.status === 'ready' ? lookup.detail.song.title : t.setlist.unnamedSong;

/** O título leva à música; o artista fica embaixo, como na web. */
export function SongTitle({ lookup, songId }: { lookup: SongLookup; songId: string }) {
  const t = useMessages();
  const { colors, touchTarget } = useTheme();
  const router = useRouter();
  if (lookup.status === 'loading') return <Strong>{t.setlist.loadingSong}</Strong>;
  if (lookup.status === 'unavailable') {
    return <Strong style={{ color: colors.destructive }}>{t.setlist.withdrawn}</Strong>;
  }
  const { title, artist } = lookup.detail.song;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={artist ? `${title}, ${artist}` : title}
      onPress={() => router.push(`/songs/${songId}`)}
      style={{ minHeight: touchTarget, justifyContent: 'center' }}
    >
      <Strong testID="setlist-title">{title}</Strong>
      {artist && <Muted numberOfLines={1}>{artist}</Muted>}
    </Pressable>
  );
}

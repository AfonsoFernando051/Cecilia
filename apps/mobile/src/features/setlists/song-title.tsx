import type { SetlistItem } from '@missa/domain';
import type { Messages } from '@missa/i18n';
import { useMessages } from '@missa/app-core';
import type { SongLookup } from '@missa/app-core';
import { Pressable } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Muted, Strong } from '../../ui/text';
import { useSongNavigation } from './song-navigation';

export const titleOf = (lookup: SongLookup, t: Messages) =>
  lookup.status === 'ready' ? lookup.detail.song.title : t.setlist.unnamedSong;

/** O título leva ao modo músico do evento, naquela música (RF46); o artista fica embaixo. */
export function SongTitle({ lookup, item }: { lookup: SongLookup; item: SetlistItem }) {
  const t = useMessages();
  const { colors, touchTarget } = useTheme();
  const { destinationOf } = useSongNavigation();
  if (lookup.status === 'loading') return <Strong>{t.setlist.loadingSong}</Strong>;
  if (lookup.status === 'unavailable') {
    return <Strong style={{ color: colors.destructive }}>{t.setlist.withdrawn}</Strong>;
  }
  const { title, artist } = lookup.detail.song;
  const destination = destinationOf(item);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={artist ? `${title}, ${artist}` : title}
      accessibilityHint={destination.hint}
      onPress={destination.open}
      style={{ minHeight: touchTarget, justifyContent: 'center' }}
    >
      <Strong testID="setlist-title">{title}</Strong>
      {artist && <Muted numberOfLines={1}>{artist}</Muted>}
    </Pressable>
  );
}

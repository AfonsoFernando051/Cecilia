import type { SongLookup } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Strong } from '../../ui/text';

export const titleOf = (lookup: SongLookup) =>
  lookup.status === 'ready' ? lookup.detail.song.title : 'música';

export function SongTitle({ lookup, songId }: { lookup: SongLookup; songId: string }) {
  const { colors, touchTarget } = useTheme();
  const router = useRouter();
  if (lookup.status === 'loading') return <Strong>Carregando…</Strong>;
  if (lookup.status === 'unavailable') {
    return <Strong style={{ color: colors.destructive }}>Conteúdo retirado</Strong>;
  }
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push(`/songs/${songId}`)}
      style={{ minHeight: touchTarget, justifyContent: 'center' }}
    >
      <Strong testID="setlist-title">{lookup.detail.song.title}</Strong>
    </Pressable>
  );
}

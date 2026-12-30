import type { SongListing } from '@missa/api-client';
import { useMessages } from '@missa/app-core';
import type { SongTheme } from '@missa/domain';
import { Pressable, Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';
import { Muted, Rubric, Strong } from '../../ui/text';
import { THEME_ICONS } from './theme-icons';

const KEY_TILE_WIDTH = 50;

interface SongListProps {
  readonly songs: readonly SongListing[];
  readonly onOpen: (song: SongListing) => void;
  readonly testID?: string;
}

/** Músicas num painel só, separadas por linhas finas, como na web. */
export function SongList({ songs, onOpen, testID }: SongListProps) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      testID={testID}
      style={{
        paddingHorizontal: spacing[4],
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.xxl,
        backgroundColor: colors.card,
      }}
    >
      {songs.map((song, index) => (
        <SongListingRow
          key={song.id}
          song={song}
          divided={index > 0}
          onPress={() => onOpen(song)}
        />
      ))}
    </View>
  );
}

interface SongListingRowProps {
  readonly song: SongListing;
  /** Linha fina acima, a partir da segunda música do painel. */
  readonly divided: boolean;
  readonly onPress: () => void;
}

/**
 * Linha compacta de uma cifra. Momento em rubrica e categoria em selo, por serem marcas
 * diferentes (BR23); o tom e a versão distinguem as de mesmo nome. O leitor de tela ouve tudo
 * numa linha só.
 */
export function SongListingRow({ song, divided, onPress }: SongListingRowProps) {
  const t = useMessages();
  const { colors, spacing, touchTarget, fontSize } = useTheme();
  const moments = song.tags.moments.map((moment) => t.moments[moment]);
  const genres = song.tags.genres.map((genre) => t.genres[genre]);
  const { current } = song;
  const label = [
    song.title,
    song.artist,
    song.versionOf && t.versions.badges[song.versionOf.kind],
    ...moments,
    ...song.tags.themes.map((theme) => t.themes[theme]),
    ...genres,
    current && t.library.originalKey(current.originalKey),
    current && current.revision > 1 && t.library.revision(current.revision),
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        minHeight: touchTarget,
        paddingVertical: spacing[3] + 2,
        borderTopWidth: divided ? 1 : 0,
        borderTopColor: colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Strong>{song.title}</Strong>
        <Muted>{song.artist}</Muted>
        {(song.versionOf || moments.length > 0 || song.tags.themes.length > 0) && (
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 6,
              marginTop: spacing[1],
            }}
          >
            {song.versionOf && <Badge label={t.versions.badges[song.versionOf.kind]} />}
            {moments.length > 0 && <Rubric>{moments.join(' · ')}</Rubric>}
            {song.tags.themes.map((theme) => (
              <ThemeSeal key={theme} theme={theme} />
            ))}
            {genres.length > 0 && (
              <Muted style={{ fontSize: fontSize.xs }}>{genres.join(' · ')}</Muted>
            )}
          </View>
        )}
      </View>
      {current && <KeyTile songKey={current.originalKey} revision={current.revision} />}
    </Pressable>
  );
}

function ThemeSeal({ theme }: { theme: SongTheme }) {
  const t = useMessages();
  const { colors, radius, fontSize } = useTheme();
  const Icon = THEME_ICONS[theme];
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        height: 24,
        paddingHorizontal: 9,
        borderRadius: radius.full,
        backgroundColor: colors.muted,
      }}
    >
      <Icon
        size={14}
        strokeWidth={1.75}
        // Resenha/Fraternidade fica em tom neutro, por ser de fora da liturgia.
        color={theme === 'fellowship' ? colors.mutedForeground : colors.primary}
      />
      <Text style={{ color: colors.foreground, fontFamily: fonts.bold, fontSize: fontSize.xs }}>
        {t.themes[theme]}
      </Text>
    </View>
  );
}

/** O tom grande, na fonte e na cor das cifras, e a versão a partir da segunda. */
function KeyTile({ songKey, revision }: { songKey: string; revision: number }) {
  const t = useMessages();
  const { colors, spacing, radius, fontSize } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: spacing[1] }}>
      <View
        style={{
          width: KEY_TILE_WIDTH,
          alignItems: 'center',
          paddingTop: spacing[1],
          paddingBottom: 6,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.lg,
          backgroundColor: colors.card,
        }}
      >
        <Text
          style={{
            color: colors.mutedForeground,
            fontFamily: fonts.bold,
            fontSize: 10,
            letterSpacing: 1.4,
            textTransform: 'uppercase',
          }}
        >
          {t.library.keyLabel}
        </Text>
        <Text style={{ color: colors.chord, fontFamily: fonts.monoBold, fontSize: 19 }}>
          {songKey}
        </Text>
      </View>
      {revision > 1 && (
        <Muted style={{ fontSize: fontSize.xs }}>{t.library.revision(revision)}</Muted>
      )}
    </View>
  );
}

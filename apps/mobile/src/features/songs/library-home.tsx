import type { SongListing } from '@missa/api-client';
import {
  LIBRARY_SELECTION_SIZE,
  NO_FILTERS,
  useLibraryDiscovery,
  useMessages,
  type LibraryFilters,
} from '@missa/app-core';
import { LITURGICAL_SEASONS, SONG_THEMES, type SongTheme } from '@missa/domain';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Heading } from '../../ui/text';
import { SongList } from './song-listing-row';
import { THEME_ICONS } from './theme-icons';

interface LibraryHomeProps {
  /** Abre os resultados já filtrados. */
  readonly onOpen: (filters: LibraryFilters) => void;
}

/**
 * A entrada de quem explora: categorias, momentos e tempos litúrgicos da missa e seleções do
 * acervo, como na web.
 */
export function LibraryHome({ onOpen }: LibraryHomeProps) {
  const t = useMessages();
  const router = useRouter();
  const { mass, adoration, total, moments, isPending, error, retry } = useLibraryDiscovery();
  const open = (change: Partial<LibraryFilters>) => onOpen({ ...NO_FILTERS, ...change });
  const openSong = (song: SongListing) => router.push(`/songs/${song.id}`);

  if (total === 0) {
    return <EmptyState title={t.library.noneTitle} message={t.library.noneMessage} />;
  }
  return (
    <>
      <CategoryGrid onOpen={(theme) => open({ theme })} />
      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : isPending ? (
        <LoadingState label={t.library.searching} />
      ) : (
        <>
          {moments.length > 0 && (
            <Shortcuts
              testID="library-moments"
              title={t.library.massMoments}
              shortcuts={moments.map((moment) => ({
                label: t.moments[moment],
                onPress: () => open({ theme: 'mass', moment }),
              }))}
            />
          )}
          {/* Os mesmos tempos que os resultados da Missa oferecem, e só quando há missa. */}
          {(mass?.total ?? 0) > 0 && (
            <Shortcuts
              testID="library-seasons"
              title={t.library.massSeasons}
              shortcuts={LITURGICAL_SEASONS.map((season) => ({
                label: t.seasons[season],
                onPress: () => open({ theme: 'mass', season }),
              }))}
            />
          )}
          <Selection
            theme="mass"
            songs={mass?.items ?? []}
            onSeeAll={() => open({ theme: 'mass' })}
            onOpen={openSong}
          />
          <Selection
            theme="adoration"
            songs={adoration?.items ?? []}
            onSeeAll={() => open({ theme: 'adoration' })}
            onOpen={openSong}
          />
          {total !== undefined && (
            <View style={{ alignSelf: 'flex-start' }}>
              <Button
                label={t.library.seeCatalog(total)}
                variant="outline"
                onPress={() => open({ all: true })}
              />
            </View>
          )}
        </>
      )}
    </>
  );
}

// "Resenha/Fraternidade" quebra na barra, e não no meio de uma palavra.
const breakable = (name: string) => name.replace('/', '/​');

/**
 * As categorias em cartões, duas por linha. As cores litúrgicas têm sentido próprio e não entram
 * aqui: a diferença vem do ícone, do destaque da Missa e do tom neutro de Resenha/Fraternidade.
 */
function CategoryGrid({ onOpen }: { onOpen: (theme: SongTheme) => void }) {
  const t = useMessages();
  const { colors, spacing, radius, fontSize } = useTheme();
  return (
    <View style={{ gap: spacing[3] }}>
      <Heading>{t.library.exploreByCategory}</Heading>
      <View
        testID="library-categories"
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[3] }}
      >
        {SONG_THEMES.map((theme) => {
          const Icon = THEME_ICONS[theme];
          const mass = theme === 'mass';
          const tile = mass
            ? { background: colors.primary, foreground: colors.primaryForeground }
            : theme === 'fellowship'
              ? { background: colors.muted, foreground: colors.foreground }
              : { background: colors.secondary, foreground: colors.secondaryForeground };
          return (
            <Pressable
              key={theme}
              accessibilityRole="button"
              accessibilityLabel={t.themes[theme]}
              onPress={() => onOpen(theme)}
              style={({ pressed }) => ({
                // A Missa ocupa a linha, com o nome ao lado do ícone. As outras dividem a sua em
                // duas, com o nome embaixo: ao lado, "Fraternidade" não cabia e quebrava no meio.
                flexBasis: mass ? '100%' : '40%',
                flexGrow: 1,
                flexDirection: mass ? 'row' : 'column',
                alignItems: mass ? 'center' : 'flex-start',
                gap: spacing[3],
                minHeight: 72,
                padding: spacing[3],
                // A Missa se destaca pelo contorno e pelo ícone: preenchida, parecia já escolhida.
                borderWidth: mass ? 2 : 1,
                borderColor: mass ? colors.primary : colors.border,
                borderRadius: radius.xxl,
                backgroundColor: pressed ? colors.accent : colors.card,
              })}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: radius.md,
                  backgroundColor: tile.background,
                }}
              >
                <Icon size={22} strokeWidth={1.75} color={tile.foreground} />
              </View>
              <Text
                style={{
                  flex: mass ? 1 : 0,
                  color: colors.foreground,
                  fontFamily: fonts.bold,
                  fontSize: mass ? fontSize.md : fontSize.sm,
                }}
              >
                {breakable(t.themes[theme])}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

interface ShortcutsProps {
  readonly title: string;
  readonly shortcuts: readonly { readonly label: string; readonly onPress: () => void }[];
  readonly testID: string;
}

/** Atalhos da Missa, por momento ou por tempo litúrgico, numa fileira que rola de lado. */
function Shortcuts({ title, shortcuts, testID }: ShortcutsProps) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing[3] }}>
      <Heading>{title}</Heading>
      <ScrollView
        horizontal
        testID={testID}
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -spacing[4] }}
        contentContainerStyle={{ gap: spacing[2], paddingHorizontal: spacing[4] }}
      >
        {shortcuts.map(({ label, onPress }) => (
          <Button key={label} label={label} variant="outline" onPress={onPress} />
        ))}
      </ScrollView>
    </View>
  );
}

interface SelectionProps {
  readonly theme: SongTheme;
  readonly songs: readonly SongListing[];
  readonly onSeeAll: () => void;
  readonly onOpen: (song: SongListing) => void;
}

/** As primeiras em ordem alfabética, que é a ordem da busca; some quando não há nenhuma. */
function Selection({ theme, songs, onSeeAll, onOpen }: SelectionProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  if (songs.length === 0) return null;
  const name = t.themes[theme];
  return (
    <View style={{ gap: spacing[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Heading>{name}</Heading>
        <Button
          label={t.library.seeAll}
          accessibilityLabel={t.library.seeAllOf(name)}
          variant="ghost"
          onPress={onSeeAll}
        />
      </View>
      <SongList
        testID={`library-selection-${theme}`}
        songs={songs.slice(0, LIBRARY_SELECTION_SIZE)}
        onOpen={onOpen}
      />
    </View>
  );
}

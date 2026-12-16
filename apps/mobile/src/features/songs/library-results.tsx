import type { ArtistSummary } from '@missa/domain';
import {
  changeFilters,
  isFiltered,
  NO_FILTERS,
  useLibraryResults,
  useMassMoments,
  useMessages,
  type LibraryFilters,
} from '@missa/app-core';
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  SONG_THEMES,
  type LiturgicalMoment,
  type LiturgicalSeason,
} from '@missa/domain';
import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted, Strong } from '../../ui/text';
import { FilterGroup } from './filter-group';
import { SongList } from './song-listing-row';
import { THEME_ICONS } from './theme-icons';

interface LibraryResultsProps {
  readonly filters: LibraryFilters;
  readonly onChange: (filters: LibraryFilters) => void;
}

/** A busca e os filtros da Biblioteca, com as músicas e os artistas que eles acham. */
export function LibraryResults({ filters, onChange }: LibraryResultsProps) {
  const t = useMessages();
  const router = useRouter();
  const { spacing } = useTheme();
  const { results, artists, totalPages, pastTheEnd } = useLibraryResults(filters);
  const { query, theme, page } = filters;

  // O acervo diminuiu desde que a página foi aberta: fica na última que ainda existe.
  useEffect(() => {
    if (pastTheEnd) onChange({ ...filters, page: totalPages });
  }, [pastTheEnd, totalPages, filters, onChange]);

  const change = (next: Partial<LibraryFilters>) => onChange(changeFilters(filters, next));

  return (
    <>
      <ResultFilters filters={filters} change={change} />
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing[2],
        }}
      >
        <Heading>{query.trim() || theme ? t.library.resultsTitle : t.library.allSongs}</Heading>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[1] }}>
          <Muted accessibilityLiveRegion="polite">
            {results.data && !results.isPlaceholderData ? t.library.found(results.data.total) : ''}
          </Muted>
          <Button
            label={isFiltered(filters) ? t.library.clearFilters : t.library.backToDiscovery}
            variant="ghost"
            onPress={() => onChange(NO_FILTERS)}
          />
        </View>
      </View>
      {query.trim() !== '' && (
        <SearchFilter query={query.trim()} onRemove={() => change({ query: '' })} />
      )}

      {results.isPending && <LoadingState label={t.library.searching} />}
      {results.isError && (
        <ErrorState error={results.error} onRetry={() => void results.refetch()} />
      )}
      {artists.length > 0 && (
        <ArtistList
          artists={artists}
          onOpen={(artist) => router.push(`/artists/${encodeURIComponent(artist.id)}`)}
        />
      )}
      {results.data?.total === 0 && artists.length === 0 && (
        <EmptyState title={t.library.noneTitle} message={t.library.noneMessage} />
      )}
      {results.data && results.data.items.length > 0 && (
        <>
          <SongList
            testID="library-songs"
            songs={results.data.items}
            onOpen={(song) => router.push(`/songs/${song.id}`)}
          />
          {totalPages > 1 && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: spacing[3],
              }}
            >
              <Button
                label={t.library.previousPageShort}
                accessibilityLabel={t.library.previousPage}
                variant="outline"
                disabled={page === 1}
                onPress={() => onChange({ ...filters, page: page - 1 })}
              />
              <Muted accessibilityLiveRegion="polite">{t.library.pageOf(page, totalPages)}</Muted>
              <Button
                label={t.library.nextPageShort}
                accessibilityLabel={t.library.nextPage}
                variant="outline"
                disabled={page >= totalPages}
                onPress={() => onChange({ ...filters, page: page + 1 })}
              />
            </View>
          )}
        </>
      )}
    </>
  );
}

interface ResultFiltersProps {
  readonly filters: LibraryFilters;
  readonly change: (next: Partial<LibraryFilters>) => void;
}

/**
 * A categoria com os mesmos ícones da descoberta e, na Missa, o momento e o tempo litúrgico
 * (BR23).
 */
function ResultFilters({ filters, change }: ResultFiltersProps) {
  const t = useMessages();
  const themes = SONG_THEMES.map((value) => ({
    value,
    label: t.themes[value],
    icon: THEME_ICONS[value],
    neutral: value === 'fellowship',
  }));
  return (
    <>
      <FilterGroup
        testID="library-filter-theme"
        label={t.library.theme}
        options={themes}
        selected={filters.theme}
        onSelect={(theme) => change({ theme })}
      />
      {filters.theme === 'mass' && (
        <MassFilters moment={filters.moment} season={filters.season} change={change} />
      )}
    </>
  );
}

interface MassFiltersProps {
  readonly moment: LiturgicalMoment | '';
  readonly season: LiturgicalSeason | '';
  readonly change: (next: Partial<LibraryFilters>) => void;
}

function MassFilters({ moment, season, change }: MassFiltersProps) {
  const t = useMessages();
  const { moments } = useMassMoments();
  // Como na descoberta, só os momentos com música; o escolhido aparece, para ser desfeito.
  const shown = LITURGICAL_MOMENTS.filter((value) => moments.includes(value) || value === moment);
  return (
    <>
      {shown.length > 0 && (
        <FilterGroup
          testID="library-filter-moment"
          label={t.library.moment}
          options={shown.map((value) => ({ value, label: t.moments[value] }))}
          selected={moment}
          onSelect={(next) => change({ moment: next })}
        />
      )}
      <FilterGroup
        testID="library-filter-season"
        label={t.library.season}
        options={LITURGICAL_SEASONS.map((value) => ({ value, label: t.seasons[value] }))}
        selected={season}
        onSelect={(next) => change({ season: next })}
      />
    </>
  );
}

/** A busca é o único filtro que não aparece num botão marcado. */
function SearchFilter({ query, onRemove }: { query: string; onRemove: () => void }) {
  const t = useMessages();
  const { colors, spacing, radius, fontSize, touchTarget } = useTheme();
  const label = t.library.searchFilter(query);
  return (
    <View style={{ alignSelf: 'flex-start' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.library.removeFilter(label)}
        onPress={onRemove}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing[2],
          minHeight: touchTarget,
          paddingHorizontal: spacing[4],
          borderRadius: radius.full,
          backgroundColor: colors.secondary,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Text
          style={{
            color: colors.secondaryForeground,
            fontFamily: fonts.bold,
            fontSize: fontSize.sm,
          }}
        >
          {label}
        </Text>
        <X size={16} strokeWidth={2} color={colors.secondaryForeground} />
      </Pressable>
    </View>
  );
}

interface ArtistListProps {
  readonly artists: readonly ArtistSummary[];
  readonly onOpen: (artist: ArtistSummary) => void;
}

/** Quem busca por um nome acha também o artista, com a página das suas músicas. */
function ArtistList({ artists, onOpen }: ArtistListProps) {
  const t = useMessages();
  const { colors, spacing, radius, touchTarget } = useTheme();
  return (
    <View style={{ gap: spacing[2] }}>
      <Heading>{t.library.artists}</Heading>
      <View
        style={{
          paddingHorizontal: spacing[4],
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.xxl,
          backgroundColor: colors.card,
        }}
      >
        {artists.map((artist, index) => {
          const count = t.artist.songCount(artist.songCount);
          return (
            <Pressable
              key={artist.id}
              accessibilityRole="button"
              accessibilityLabel={`${artist.name}, ${count}`}
              onPress={() => onOpen(artist)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: spacing[2],
                minHeight: touchTarget,
                paddingVertical: spacing[3],
                borderTopWidth: index > 0 ? 1 : 0,
                borderTopColor: colors.border,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Strong>{artist.name}</Strong>
              <Muted>{count}</Muted>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

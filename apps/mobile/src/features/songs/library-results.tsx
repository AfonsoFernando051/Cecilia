import type { ArtistSummary } from '@missa/domain';
import {
  changeFilters,
  isFiltered,
  NO_FILTERS,
  SEARCH_IN,
  useLibraryResults,
  useMassMoments,
  useMessages,
  type LibraryFilters,
  type SearchIn,
} from '@missa/app-core';
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  SONG_THEMES,
  type LiturgicalMoment,
  type LiturgicalSeason,
} from '@missa/domain';
import { useRouter } from 'expo-router';
import { MicVocal, X } from 'lucide-react-native';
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

/**
 * A busca e os filtros da Biblioteca, com as músicas e os artistas que eles acham. Com texto
 * buscado, a pessoa escolhe ver os dois juntos, só as músicas ou só os artistas.
 */
export function LibraryResults({ filters, onChange }: LibraryResultsProps) {
  const t = useMessages();
  const router = useRouter();
  const { spacing } = useTheme();
  const found = useLibraryResults(filters);
  const { results, artists, artistTotal, totalPages, pastTheEnd } = found;
  const { query, theme, page } = filters;
  const searching = query.trim() !== '';
  const scope: SearchIn = searching ? filters.searchIn : 'all';

  // O acervo diminuiu desde que a página foi aberta: fica na última que ainda existe.
  useEffect(() => {
    if (pastTheEnd) onChange({ ...filters, page: totalPages });
  }, [pastTheEnd, totalPages, filters, onChange]);

  const change = (next: Partial<LibraryFilters>) => onChange(changeFilters(filters, next));
  const songTotal = results.data && !results.isPlaceholderData ? results.data.total : null;
  const songs = results.data?.items ?? [];
  // Em "Tudo", os dois aparecem com títulos próprios, artistas primeiro.
  const bothShown = scope === 'all' && artists.length > 0;
  const openArtist = (artist: ArtistSummary) =>
    router.push(`/artists/${encodeURIComponent(artist.id)}`);

  return (
    <>
      {/* A categoria é das músicas: some enquanto só os artistas estão à vista. */}
      {scope !== 'artists' && <ResultFilters filters={filters} change={change} />}
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing[2],
        }}
      >
        <Heading>{searching || theme ? t.library.resultsTitle : t.library.allSongs}</Heading>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[1] }}>
          <Muted accessibilityLiveRegion="polite">
            {scope === 'artists'
              ? t.library.artistsFound(artistTotal)
              : songTotal !== null
                ? t.library.found(songTotal)
                : ''}
          </Muted>
          <Button
            label={isFiltered(filters) ? t.library.clearFilters : t.library.backToDiscovery}
            variant="ghost"
            onPress={() => onChange(NO_FILTERS)}
          />
        </View>
      </View>
      {searching && <SearchFilter query={query.trim()} onRemove={() => change({ query: '' })} />}
      {searching && (
        <SearchInChoice
          selected={scope}
          songTotal={songTotal}
          artistTotal={artistTotal}
          onSelect={(searchIn) => change({ searchIn })}
        />
      )}

      {scope === 'artists' ? (
        <>
          {found.artistsPending && <LoadingState label={t.library.searching} />}
          {found.artistsError !== null && (
            <ErrorState error={found.artistsError} onRetry={found.retryArtists} />
          )}
          {!found.artistsPending && found.artistsError === null && artistTotal === 0 && (
            <EmptyState title={t.library.noArtistsTitle} message={t.library.noArtistsMessage} />
          )}
          {artists.length > 0 && <ArtistList artists={artists} onOpen={openArtist} />}
        </>
      ) : (
        <>
          {results.isPending && <LoadingState label={t.library.searching} />}
          {results.isError && (
            <ErrorState error={results.error} onRetry={() => void results.refetch()} />
          )}
          {bothShown && (
            <View style={{ gap: spacing[2] }}>
              <Heading>{t.library.artists}</Heading>
              <ArtistList artists={artists} onOpen={openArtist} />
              {artistTotal > artists.length && (
                <View style={{ alignSelf: 'flex-start' }}>
                  <Button
                    label={t.library.seeAllArtists(artistTotal)}
                    variant="ghost"
                    onPress={() => change({ searchIn: 'artists' })}
                  />
                </View>
              )}
            </View>
          )}
          {results.data?.total === 0 && (scope === 'songs' || artists.length === 0) && (
            <EmptyState title={t.library.noneTitle} message={t.library.noneMessage} />
          )}
          {songs.length > 0 && (
            <View style={{ gap: spacing[2] }}>
              {bothShown && <Heading>{t.library.results}</Heading>}
              <SongList
                testID="library-songs"
                songs={songs}
                onOpen={(song) => router.push(`/songs/${song.id}`)}
              />
            </View>
          )}
        </>
      )}
      {totalPages > 1 && (scope === 'artists' ? artists.length > 0 : songs.length > 0) && (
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
  );
}

/**
 * O que a busca mostra: músicas e artistas juntos, ou só um dos dois, cada opção com o total.
 * Um controle segmentado, como na web.
 */
function SearchInChoice({
  selected,
  songTotal,
  artistTotal,
  onSelect,
}: {
  selected: SearchIn;
  songTotal: number | null;
  artistTotal: number;
  onSelect: (searchIn: SearchIn) => void;
}) {
  const t = useMessages().library.searchIn;
  const { colors, spacing, radius, fontSize, touchTarget } = useTheme();
  const counts: Record<SearchIn, number | null> = {
    all: null,
    songs: songTotal,
    artists: artistTotal,
  };
  return (
    <View
      accessibilityLabel={t.label}
      style={{
        flexDirection: 'row',
        alignSelf: 'flex-start',
        gap: spacing[1],
        padding: spacing[1],
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.xl,
        backgroundColor: colors.card,
      }}
    >
      {SEARCH_IN.map((option) => {
        const active = option === selected;
        const count = counts[option];
        const color = active ? colors.primaryForeground : colors.mutedForeground;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={count === null ? t[option] : `${t[option]}, ${count}`}
            onPress={() => onSelect(option)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing[2],
              minHeight: touchTarget,
              paddingHorizontal: spacing[3],
              borderRadius: radius.lg,
              backgroundColor: active ? colors.primary : 'transparent',
            }}
          >
            <Text style={{ color, fontFamily: fonts.bold, fontSize: fontSize.sm }}>
              {t[option]}
            </Text>
            {count !== null && (
              <Text style={{ color, fontFamily: fonts.regular, fontSize: fontSize.xs }}>
                {count.toLocaleString('pt-BR')}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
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

/** Os artistas achados, cada um com a página das suas músicas. */
function ArtistList({ artists, onOpen }: ArtistListProps) {
  const t = useMessages();
  const { colors, spacing, radius, touchTarget } = useTheme();
  return (
    <View style={{ gap: spacing[2] }}>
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
              {/* O microfone diferencia o artista da música, nas duas listas. */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
                <View
                  style={{
                    width: 32,
                    height: 32,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: radius.lg,
                    backgroundColor: colors.secondary,
                  }}
                >
                  <MicVocal size={18} strokeWidth={1.75} color={colors.primary} />
                </View>
                <Strong>{artist.name}</Strong>
              </View>
              <Muted>{count}</Muted>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

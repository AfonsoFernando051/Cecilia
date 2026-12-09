import { queryKeys, type SongSearchInput } from '@missa/api-client';
import { useApi, useApiMode, useMessages } from '@missa/app-core';
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  SONG_THEMES,
  type LiturgicalMoment,
  type LiturgicalSeason,
  type SongTheme,
} from '@missa/domain';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { ListRow } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';

const PAGE_SIZE = 10;
const ARTIST_LIMIT = 5;
const ALL = 'all';
type MomentFilter = LiturgicalMoment | typeof ALL;
type SeasonFilter = LiturgicalSeason | typeof ALL;
type ThemeFilter = SongTheme | typeof ALL;

/** Biblioteca pública de cifras publicadas (RF05, RF06). */
export function LibraryScreen() {
  const t = useMessages();
  const MOMENTS: ReadonlyArray<{ value: MomentFilter; label: string }> = [
    { value: ALL, label: t.library.all },
    ...LITURGICAL_MOMENTS.map((value) => ({ value, label: t.moments[value] })),
  ];
  const SEASONS: ReadonlyArray<{ value: SeasonFilter; label: string }> = [
    { value: ALL, label: t.library.all },
    ...LITURGICAL_SEASONS.map((value) => ({ value, label: t.seasons[value] })),
  ];
  const THEMES: ReadonlyArray<{ value: ThemeFilter; label: string }> = [
    { value: ALL, label: t.library.allThemes },
    ...SONG_THEMES.map((value) => ({ value, label: t.themes[value] })),
  ];
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [moment, setMoment] = useState<MomentFilter>(ALL);
  const [season, setSeason] = useState<SeasonFilter>(ALL);
  const [theme, setTheme] = useState<ThemeFilter>(ALL);
  const [page, setPage] = useState(1);
  const input: SongSearchInput = {
    query,
    page,
    pageSize: PAGE_SIZE,
    ...(moment === ALL ? {} : { moment }),
    ...(season === ALL ? {} : { season }),
    ...(theme === ALL ? {} : { theme }),
  };
  const results = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    placeholderData: keepPreviousData,
  });
  const totalPages = Math.max(1, Math.ceil((results.data?.total ?? 0) / PAGE_SIZE));
  // Quem busca por um nome acha também o artista, com a lista das suas músicas.
  const artistSearch = { query: query.trim(), page: 1, pageSize: ARTIST_LIMIT };
  const artists = useQuery({
    queryKey: queryKeys.artists(artistSearch),
    queryFn: () => api.songs.artists(artistSearch),
    enabled: artistSearch.query !== '',
    placeholderData: keepPreviousData,
  });
  const foundArtists = artistSearch.query === '' ? [] : (artists.data?.items ?? []);
  /** Todo filtro novo volta à primeira página. */
  const filter =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };
  // Momento e tempo litúrgico só existem na missa: ao sair dela, deixam de filtrar.
  const changeTheme = (next: ThemeFilter) => {
    setTheme(next);
    if (next !== 'mass') {
      setMoment(ALL);
      setSeason(ALL);
    }
    setPage(1);
  };

  return (
    <Screen title={t.navigation.library}>
      <Muted>{demo ? t.library.demoDescription : t.library.description}</Muted>
      <Button label={t.library.contribute} onPress={() => router.push('/songs/new')} />
      <TextField label={t.library.search} value={query} onChangeText={filter(setQuery)} />
      <SelectField label={t.library.theme} value={theme} options={THEMES} onChange={changeTheme} />
      {theme === 'mass' && (
        <>
          <SelectField
            label={t.library.moment}
            value={moment}
            options={MOMENTS}
            onChange={filter(setMoment)}
          />
          <SelectField
            label={t.library.season}
            value={season}
            options={SEASONS}
            onChange={filter(setSeason)}
          />
        </>
      )}
      {results.isPending && <LoadingState label={t.library.searching} />}
      {results.isError && (
        <ErrorState error={results.error} onRetry={() => void results.refetch()} />
      )}
      {foundArtists.length > 0 && <Heading>{t.library.artists}</Heading>}
      {foundArtists.map((artist) => (
        <ListRow
          key={artist.name}
          title={artist.name}
          subtitle={t.artist.songCount(artist.songCount)}
          onPress={() => router.push(`/artists/${encodeURIComponent(artist.name)}`)}
        />
      ))}
      {results.data?.total === 0 && foundArtists.length === 0 && (
        <EmptyState title={t.library.noneTitle} message={t.library.noneMessage} />
      )}
      {results.data?.items.map((song) => (
        <ListRow
          key={song.id}
          title={song.title}
          subtitle={[
            song.artist,
            [
              ...song.tags.moments.map((moment) => t.moments[moment]),
              ...song.tags.themes.map((each) => t.themes[each]),
            ].join(', '),
          ]
            .filter(Boolean)
            .join(' · ')}
          onPress={() => router.push(`/songs/${song.id}`)}
        />
      ))}
      {totalPages > 1 && (
        <>
          <Muted>{t.library.pageOf(page, totalPages)}</Muted>
          <Button
            label={t.library.previousPage}
            variant="outline"
            disabled={page === 1}
            onPress={() => setPage(page - 1)}
          />
          <Button
            label={t.library.nextPage}
            variant="outline"
            disabled={page >= totalPages}
            onPress={() => setPage(page + 1)}
          />
        </>
      )}
    </Screen>
  );
}

import {
  useFellowshipGenres,
  useMassMoments,
  useMessages,
  type LibraryFilters,
} from '@missa/app-core';
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  SONG_GENRES,
  SONG_THEMES,
  type LiturgicalMoment,
  type LiturgicalSeason,
  type SongGenre,
} from '@missa/domain';
import { FilterGroup } from './filter-group';
import { THEME_ICONS } from './theme-icons';

interface SongFiltersProps {
  readonly filters: LibraryFilters;
  readonly change: (next: Partial<LibraryFilters>) => void;
}

/**
 * A categoria com os mesmos ícones da descoberta e, na Missa, o momento e o tempo litúrgico (BR23); em Resenha/Fraternidade, o gênero (BR83).
 */
export function SongFilters({ filters, change }: SongFiltersProps) {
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
      {filters.theme === 'fellowship' && <GenreFilter genre={filters.genre} change={change} />}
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

interface GenreFilterProps {
  readonly genre: SongGenre | '';
  readonly change: (next: Partial<LibraryFilters>) => void;
}

/** Como os momentos da Missa: só os gêneros com música, e o escolhido, para ser desfeito. */
function GenreFilter({ genre, change }: GenreFilterProps) {
  const t = useMessages();
  const genres = useFellowshipGenres();
  const shown = SONG_GENRES.filter((value) => genres.includes(value) || value === genre);
  if (shown.length === 0) return null;
  return (
    <FilterGroup
      testID="library-filter-genre"
      label={t.library.genre}
      options={shown.map((value) => ({ value, label: t.genres[value] }))}
      selected={genre}
      onSelect={(next) => change({ genre: next })}
    />
  );
}

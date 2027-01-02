'use client';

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
import { FilterGroup } from '../../components/filter-group';
import { THEME_ICONS } from './theme-icons';

interface SongFiltersProps {
  readonly filters: LibraryFilters;
  readonly change: (next: Partial<LibraryFilters>) => void;
}

/**
 * Os filtros continuam como os botões do início da Biblioteca, e não viram lista de opções: a
 * categoria com os mesmos ícones e, na Missa, o momento e o tempo litúrgico (BR23); em Resenha/Fraternidade, o gênero (BR83).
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
    <div className="grid gap-5">
      <FilterGroup
        label={t.library.theme}
        options={themes}
        selected={filters.theme}
        onSelect={(theme) => change({ theme })}
      />
      {filters.theme === 'mass' && (
        <MassFilters moment={filters.moment} season={filters.season} change={change} />
      )}
      {filters.theme === 'fellowship' && <GenreFilter genre={filters.genre} change={change} />}
    </div>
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
  // Como no início, só os momentos com música; o que o endereço pede aparece, para ser desfeito.
  const shown = LITURGICAL_MOMENTS.filter((value) => moments.includes(value) || value === moment);
  return (
    <>
      {shown.length > 0 && (
        <FilterGroup
          label={t.library.moment}
          options={shown.map((value) => ({ value, label: t.moments[value] }))}
          selected={moment}
          onSelect={(next) => change({ moment: next })}
        />
      )}
      <FilterGroup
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
      label={t.library.genre}
      options={shown.map((value) => ({ value, label: t.genres[value] }))}
      selected={genre}
      onSelect={(next) => change({ genre: next })}
    />
  );
}

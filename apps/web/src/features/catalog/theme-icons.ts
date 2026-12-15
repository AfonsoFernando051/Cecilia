import type { SongTheme } from '@missa/domain';
import {
  Church,
  Drum,
  Flame,
  Flower2,
  Guitar,
  Hourglass,
  Sun,
  type LucideIcon,
} from 'lucide-react';

/** O ícone de cada categoria: o mesmo nos cartões, nos botões de filtro e nos selos das músicas. */
export const THEME_ICONS: Readonly<Record<SongTheme, LucideIcon>> = {
  mass: Church,
  animation: Drum,
  adoration: Sun,
  moments: Hourglass,
  holy_spirit: Flame,
  our_lady: Flower2,
  fellowship: Guitar,
};

import type { Messages } from '@missa/i18n';
import type { Features } from '@missa/app-core';
import {
  Church,
  CircleUser,
  House,
  ListMusic,
  ListPlus,
  Music,
  type LucideIcon,
} from 'lucide-react-native';

interface Tab {
  readonly name: string;
  readonly title: (t: Messages) => string;
  readonly icon: LucideIcon;
  /** Área que precisa estar ligada para a aba aparecer (ADR-013). */
  readonly area?: keyof Features;
}

const TABS: readonly Tab[] = [
  { name: 'index', title: (t) => t.navigation.home, icon: House },
  { name: 'events', title: (t) => t.navigation.events, icon: ListMusic },
  { name: 'songs', title: (t) => t.navigation.library, icon: Music, area: 'catalog' },
  { name: 'playlists', title: (t) => t.navigation.playlists, icon: ListPlus, area: 'catalog' },
  { name: 'ministry', title: (t) => t.navigation.ministry, icon: Church },
  { name: 'profile', title: (t) => t.navigation.profile, icon: CircleUser },
];

export const allTabs = TABS;

/**
 * As abas que a fonte de dados atual atende. O Expo Router não abre uma aba escondida: quem chega
 * a ela vai para o Início. Por isso, telas sem aba, como Usuários (BR24) e Uso (BR57), ficam fora
 * de `(tabs)`.
 */
export const visibleTabs = (features: Features): readonly Tab[] =>
  TABS.filter((tab) => !tab.area || features[tab.area]);

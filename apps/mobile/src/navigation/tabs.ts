import type { Messages } from '@missa/i18n';
import type { Features } from '@missa/app-core';
import {
  ChartNoAxesColumn,
  Church,
  CircleUser,
  House,
  ListMusic,
  ListPlus,
  Music,
  Users,
  type LucideIcon,
} from 'lucide-react-native';

interface Tab {
  readonly name: string;
  readonly title: (t: Messages) => string;
  readonly icon: LucideIcon;
  /** Área que precisa estar ligada para a aba aparecer (ADR-013). */
  readonly area?: keyof Features;
  /** Rota que existe sem aba: chega-se a ela pelo Perfil (a sétima aba apertava as outras). */
  readonly outOfTheBar?: boolean;
}

const TABS: readonly Tab[] = [
  { name: 'index', title: (t) => t.navigation.home, icon: House },
  { name: 'events', title: (t) => t.navigation.events, icon: ListMusic },
  { name: 'songs', title: (t) => t.navigation.library, icon: Music, area: 'catalog' },
  { name: 'playlists', title: (t) => t.navigation.playlists, icon: ListPlus, area: 'catalog' },
  { name: 'ministry', title: (t) => t.navigation.ministry, icon: Church },
  { name: 'profile', title: (t) => t.navigation.profile, icon: CircleUser },
  { name: 'users', title: (t) => t.navigation.users, icon: Users, outOfTheBar: true },
  {
    name: 'usage',
    title: (t) => t.navigation.usage,
    icon: ChartNoAxesColumn,
    outOfTheBar: true,
  },
];

export const allTabs = TABS;

/**
 * As abas que a fonte de dados atual atende. Usuários (BR24) e Uso (BR57) ficam fora da barra: quem administra
 * chega pelo Perfil, e a tela confere o papel.
 */
export const visibleTabs = (features: Features): readonly Tab[] =>
  TABS.filter((tab) => (!tab.area || features[tab.area]) && !tab.outOfTheBar);

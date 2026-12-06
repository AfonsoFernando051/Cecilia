import type { Features } from '@missa/app-core';
import { Church, CircleUser, House, ListMusic, Music, type LucideIcon } from 'lucide-react-native';

interface Tab {
  readonly name: string;
  readonly title: string;
  readonly icon: LucideIcon;
  /** Área que precisa estar ligada para a aba aparecer (ADR-013). */
  readonly area?: keyof Features;
}

const TABS: readonly Tab[] = [
  { name: 'index', title: 'Início', icon: House },
  { name: 'events', title: 'Eventos', icon: ListMusic },
  { name: 'songs', title: 'Biblioteca', icon: Music, area: 'catalog' },
  { name: 'ministry', title: 'Ministério', icon: Church },
  { name: 'profile', title: 'Perfil', icon: CircleUser },
];

export const allTabs = TABS;

/** As abas que a fonte de dados atual atende. */
export const visibleTabs = (features: Features): readonly Tab[] =>
  TABS.filter((tab) => !tab.area || features[tab.area]);

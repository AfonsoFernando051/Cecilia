import type { Features } from '@missa/app-core';
import {
  CalendarDays,
  Church,
  CircleUser,
  Download,
  Gem,
  House,
  ListMusic,
  Music,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
}

const ministryHref = (ministryId: string | undefined) =>
  ministryId ? `/ministries/${ministryId}` : '/ministries';

/** Barra inferior abaixo de 1024 px (design). */
export function bottomItems(ministryId: string | undefined): readonly NavItem[] {
  return [
    { href: '/', label: 'Início', icon: House },
    { href: '/events', label: 'Eventos', icon: ListMusic },
    { href: '/songs', label: 'Biblioteca', icon: Music },
    { href: ministryHref(ministryId), label: 'Ministério', icon: Church },
    { href: '/profile', label: 'Perfil', icon: CircleUser },
  ];
}

export function sidebarItems(ministryId: string | undefined): readonly NavItem[] {
  const [home, events, songs, ministry, profile] = bottomItems(ministryId) as [
    NavItem,
    NavItem,
    NavItem,
    NavItem,
    NavItem,
  ];
  return [
    home,
    events,
    { href: '/calendar', label: 'Calendário', icon: CalendarDays },
    songs,
    ministry,
    { href: '/downloads', label: 'Downloads', icon: Download },
    profile,
    { href: '/plans', label: 'Planos', icon: Gem },
  ];
}

/** Área de cada seção que nem toda fonte de dados atende. */
const AREA_OF: Readonly<Record<string, keyof Features>> = {
  '/songs': 'catalog',
  '/calendar': 'liturgy',
  '/downloads': 'downloads',
  '/plans': 'plans',
  '/moderation': 'moderation',
};

/** Tira da navegação o que ainda não está ligado (ADR-013). */
export function availableItems(items: readonly NavItem[], features: Features): readonly NavItem[] {
  return items.filter(({ href }) => {
    const area = AREA_OF[href];
    return !area || features[area];
  });
}

/** Acrescentado só para moderadores globais. */
export const moderationItem: NavItem = {
  href: '/moderation',
  label: 'Moderação',
  icon: ShieldCheck,
};

export const isCurrent = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

const DETAIL_ROUTES: ReadonlyArray<{ pattern: RegExp; href: string; label: string }> = [
  { pattern: /^\/events\/.+/, href: '/events', label: 'Eventos' },
  { pattern: /^\/songs\/.+/, href: '/songs', label: 'Biblioteca' },
  { pattern: /^\/moderation\/.+/, href: '/moderation', label: 'Moderação' },
  { pattern: /^\/ministries\/[^/]+\/.+/, href: '/ministries', label: 'Ministério' },
];

/** Em telas de detalhe a barra inferior dá lugar a um caminho de volta (design). */
export const detailParent = (pathname: string) =>
  DETAIL_ROUTES.find((route) => route.pattern.test(pathname)) ?? null;

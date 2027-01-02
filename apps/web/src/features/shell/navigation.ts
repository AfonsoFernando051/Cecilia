import type { Messages } from '@missa/i18n';
import { tunerEnabled } from '../tuner/tuner-enabled';
import type { Features } from '@missa/app-core';
import {
  AudioLines,
  BookOpen,
  ChartNoAxesColumn,
  CalendarDays,
  Church,
  CircleUser,
  Download,
  FileMusic,
  HeartHandshake,
  House,
  ListMusic,
  ListPlus,
  Metronome,
  Mic,
  Music,
  ShieldCheck,
  Smartphone,
  Users,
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
export function bottomItems(ministryId: string | undefined, t: Messages): readonly NavItem[] {
  return [
    { href: '/', label: t.navigation.home, icon: House },
    { href: '/events', label: t.navigation.events, icon: ListMusic },
    { href: '/songs', label: t.navigation.library, icon: Music },
    { href: '/playlists', label: t.navigation.playlists, icon: ListPlus },
    { href: ministryHref(ministryId), label: t.navigation.ministry, icon: Church },
    { href: '/profile', label: t.navigation.profile, icon: CircleUser },
  ];
}

export function sidebarItems(ministryId: string | undefined, t: Messages): readonly NavItem[] {
  const [home, events, songs, playlists, ministry, profile] = bottomItems(ministryId, t) as [
    NavItem,
    NavItem,
    NavItem,
    NavItem,
    NavItem,
    NavItem,
  ];
  return [
    home,
    events,
    { href: '/calendar', label: t.navigation.calendar, icon: CalendarDays },
    ministry,
    songs,
    playlists,
    { href: '/downloads', label: t.navigation.downloads, icon: Download },
    // Sem conta e sem servidor: aparece em qualquer modo (ADR-033).
    ...(tunerEnabled() ? [{ href: '/tuner', label: t.navigation.tuner, icon: AudioLines }] : []),
    { href: '/metronome', label: t.navigation.metronome, icon: Metronome },
    { href: '/vocal', label: t.navigation.warmup, icon: Mic },
    profile,
    // Público e sem servidor: aparece em qualquer modo (BR70).
    { href: '/manual', label: t.manual.open, icon: BookOpen },
    // Só na web: quem está no app já o tem (BR80).
    { href: '/android', label: t.navigation.androidApp, icon: Smartphone },
    // O Pix vem com o app: aparece em qualquer modo (BR79).
    { href: '/support', label: t.navigation.support, icon: HeartHandshake },
  ];
}

export type SidebarGroupName = 'ministry' | 'songs' | 'account' | 'admin';

const GROUP_ORDER: readonly SidebarGroupName[] = ['ministry', 'songs', 'account', 'admin'];

function groupOf(href: string): SidebarGroupName {
  if (['/songs', '/playlists', '/downloads', '/tuner', '/metronome', '/vocal'].includes(href))
    return 'songs';
  if (['/profile', '/manual', '/android', '/support'].includes(href)) return 'account';
  if (['/moderation', '/import-songs', '/admin', '/usage'].includes(href)) return 'admin';
  return 'ministry';
}

/**
 * A barra lateral em grupos: o ministério (início, eventos, calendário), as músicas, a conta e a
 * administração, que só aparece para quem a tem. Grupos vazios saem.
 */
export function sidebarGroups(
  items: readonly NavItem[],
): ReadonlyArray<{ name: SidebarGroupName; items: readonly NavItem[] }> {
  return GROUP_ORDER.map((name) => ({
    name,
    items: items.filter(({ href }) => groupOf(href) === name),
  })).filter((group) => group.items.length > 0);
}

/** Área de cada seção que nem toda fonte de dados atende. */
const AREA_OF: Readonly<Record<string, keyof Features>> = {
  '/songs': 'catalog',
  '/playlists': 'catalog',
  '/calendar': 'liturgy',
  '/downloads': 'downloads',
  '/moderation': 'moderation',
  '/import-songs': 'moderation',
};

/** Tira da navegação o que ainda não está ligado (ADR-013). */
export function availableItems(items: readonly NavItem[], features: Features): readonly NavItem[] {
  return items.filter(({ href }) => {
    const area = AREA_OF[href];
    return !area || features[area];
  });
}

/** Acrescentado só para moderadores globais. */
export const moderationItem = (t: Messages): NavItem => ({
  href: '/moderation',
  label: t.navigation.moderation,
  icon: ShieldCheck,
});

/** Importação em lote, de quem modera ou administra (BR89). */
export const importSongsItem = (t: Messages): NavItem => ({
  href: '/import-songs',
  label: t.songImport.title,
  icon: FileMusic,
});

/** Acrescentado só para administradores da plataforma, na barra lateral e no Perfil. */
export const usersItem = (t: Messages): NavItem => ({
  href: '/admin',
  label: t.navigation.users,
  icon: Users,
});

/** Quanto o Cecília é usado, também só para administradores (BR57). */
export const usageItem = (t: Messages): NavItem => ({
  href: '/usage',
  label: t.navigation.usage,
  icon: ChartNoAxesColumn,
});

/**
 * O que só a barra lateral traz: abaixo de 1024 px, chega-se a estas seções pelo Perfil. A
 * administração fica aqui também: na barra inferior, uma sétima aba apertava as outras.
 */
export function itemsBeyondTheBar(
  isModerator: boolean,
  t: Messages,
  isAdmin = false,
): readonly NavItem[] {
  const inTheBar = new Set(bottomItems(undefined, t).map(({ href }) => href));
  return [
    ...sidebarItems(undefined, t),
    ...(isModerator ? [moderationItem(t)] : []),
    ...(isModerator || isAdmin ? [importSongsItem(t)] : []),
    ...(isAdmin ? [usersItem(t), usageItem(t)] : []),
  ].filter(({ href }) => !inTheBar.has(href));
}

export const isCurrent = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

const DETAIL_ROUTES: ReadonlyArray<{
  pattern: RegExp;
  href: string;
  label: (t: Messages) => string;
}> = [
  { pattern: /^\/events\/.+/, href: '/events', label: (t) => t.navigation.events },
  { pattern: /^\/songs\/.+/, href: '/songs', label: (t) => t.navigation.library },
  { pattern: /^\/playlists\/.+/, href: '/playlists', label: (t) => t.navigation.playlists },
  {
    pattern: /^\/moment-templates\/.+/,
    href: '/moment-templates',
    label: (t) => t.momentTemplates.title,
  },
  { pattern: /^\/moment-templates$/, href: '/profile', label: (t) => t.navigation.profile },
  { pattern: /^\/vocal\/.+/, href: '/vocal', label: (t) => t.navigation.warmup },
  { pattern: /^\/profile\/.+/, href: '/profile', label: (t) => t.navigation.profile },
  { pattern: /^\/moderation\/.+/, href: '/moderation', label: (t) => t.navigation.moderation },
  { pattern: /^\/ministries\/[^/]+\/.+/, href: '/ministries', label: (t) => t.navigation.ministry },
];

/** Em telas de detalhe a barra inferior dá lugar a um caminho de volta (design). */
export const detailParent = (pathname: string) =>
  DETAIL_ROUTES.find((route) => route.pattern.test(pathname)) ?? null;

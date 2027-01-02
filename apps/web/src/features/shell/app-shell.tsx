'use client';

import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect, useId, type ReactNode } from 'react';
import { LogoMark } from '../../components/brand/logo-mark';
import { ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import {
  formatEventHours,
  useEventDateParts,
  useFormatEventDate,
  useActiveMinistry,
  useIsAdmin,
  useIsModerator,
  useMinistryEvents,
  useMockSettings,
  useSession,
  useSignOut,
  useEventsByPhase,
  useAccess,
  type Access,
  useApiMode,
  useErrorDescription,
  useFeatures,
  useMessages,
} from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { markOnboardingSeen } from '../../providers/onboarding-storage';
import { cn } from '../../lib/utils';
import { useLibraryBack } from '../catalog/library-location';
import { CalendarPage } from '../events/calendar-page';
import { DemoTools } from '../demo-tools/demo-tools';
import {
  availableItems,
  bottomItems,
  detailParent,
  isCurrent,
  importSongsItem,
  moderationItem,
  usageItem,
  usersItem,
  sidebarGroups,
  sidebarItems,
} from './navigation';

const SIDEBAR_EVENTS = 3;

function Wordmark() {
  const t = useMessages();
  return (
    <Link
      href="/"
      className="flex shrink-0 items-center gap-2 text-base font-bold whitespace-nowrap no-underline"
    >
      <LogoMark />
      {t.common.appName}
    </Link>
  );
}

function MinistrySwitcher() {
  const t = useMessages();
  const { ministries, active, select } = useActiveMinistry();
  const id = useId();
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={id} className="sr-only">
        {t.navigation.currentMinistry}
      </label>
      <select
        data-home-tour="space"
        id={id}
        value={active?.ministry.id ?? ''}
        onChange={(e) => select(e.currentTarget.value)}
        className="scroll-mt-5 text-sm font-semibold"
      >
        {ministries.map((m) => (
          <option key={m.ministry.id} value={m.ministry.id}>
            {m.ministry.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function SidebarEvents({ ministryId }: { ministryId: string | undefined }) {
  const t = useMessages();
  const events = useMinistryEvents(ministryId);
  const phases = useEventsByPhase(events.data);
  const upcoming = phases.upcoming
    .filter((event) => event.status === 'scheduled')
    .slice(0, SIDEBAR_EVENTS);
  return (
    <>
      <SidebarEventGroup title={t.events.inProgress} events={phases.inProgress} highlighted />
      <SidebarEventGroup title={t.events.upcomingList} events={upcoming} />
    </>
  );
}

function SidebarEventGroup({
  title,
  events,
  highlighted,
}: {
  title: string;
  events: readonly MinistryEvent[];
  highlighted?: boolean;
}) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const dateParts = useEventDateParts();
  if (events.length === 0) return null;
  return (
    <div className="grid gap-1.5">
      <p className="eyebrow px-3">{title}</p>
      <ul aria-label={highlighted ? title : undefined} className="grid gap-1">
        {events.map((event) => (
          <li key={event.id}>
            <Link
              href={`/events/${event.id}`}
              className={cn(
                'relative flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm no-underline',
                highlighted ? 'border-2 border-primary bg-secondary' : 'hover:bg-accent',
              )}
            >
              <CalendarPage
                date={dateParts(event.startsAt, event.timezone, event.endDate)}
                size="mini"
                tone={highlighted ? 'now' : 'next'}
              />
              <span className="grid min-w-0 gap-px">
                <span className="font-bold wrap-anywhere text-foreground">{event.title}</span>
                <span className="sr-only">
                  {formatDate(event.startsAt, event.timezone, event.endDate)}
                </span>
                <span
                  className={cn(
                    'text-xs',
                    highlighted ? 'text-secondary-foreground' : 'text-muted-foreground',
                  )}
                >
                  {formatEventHours(event.startsAt, event.timezone, event.endTime, t)} ·{' '}
                  {t.eventTypes[event.type]}
                </span>
              </span>
              {highlighted && <span aria-hidden className="ribbon ribbon-small right-3" />}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Sidebar() {
  const t = useMessages();
  const pathname = usePathname();
  const router = useRouter();
  const { active } = useActiveMinistry();
  const { user } = useSession();
  const { signOut, pending, error } = useSignOut();
  const isModerator = useIsModerator();
  const features = useFeatures();
  const sections = sidebarItems(active?.ministry.id, t);
  const isAdmin = useIsAdmin();
  const items = availableItems(
    [
      ...sections,
      ...(isModerator ? [moderationItem(t)] : []),
      ...(isModerator || isAdmin ? [importSongsItem(t)] : []),
      ...(isAdmin ? [usersItem(t), usageItem(t)] : []),
    ],
    features,
  );

  const leave = async () => {
    if (await signOut()) router.replace('/sign-in');
  };

  return (
    <aside
      aria-label={t.navigation.sidebar}
      className="sticky top-0 hidden max-h-dvh content-start gap-6 overflow-y-auto border-e px-3 py-5 lg:grid"
    >
      <div className="grid gap-4 px-1">
        <Wordmark />
        <MinistrySwitcher />
      </div>
      <nav aria-label={t.navigation.main} className="grid gap-4">
        {sidebarGroups(items).map((group, position) => (
          <div key={group.name} className="grid gap-1">
            {position > 0 && (
              <p aria-hidden className="eyebrow px-3 text-muted-foreground">
                {t.navigation.groups[group.name]}
              </p>
            )}
            <ul aria-label={t.navigation.groups[group.name]} className="grid gap-0.5">
              {group.items.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    data-home-tour={href}
                    className="nav-link"
                    aria-current={isCurrent(pathname, href) ? 'page' : undefined}
                  >
                    <Icon aria-hidden size={20} strokeWidth={1.75} />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      {/* O Início já mostra a agenda: repeti-la aqui duplicaria o destaque. */}
      {pathname !== '/' && <SidebarEvents ministryId={active?.ministry.id} />}
      <div className="grid gap-2 border-t px-1 pt-4 text-sm">
        <span className="text-muted-foreground">{user?.displayName}</span>
        <Button variant="outline" size="sm" disabled={pending} onClick={() => void leave()}>
          {t.navigation.signOut}{' '}
        </Button>
        {error && (
          <p role="alert" className="notice notice-danger">
            {error}
          </p>
        )}
      </div>
    </aside>
  );
}

function ParentLink({ href, label }: { href: string; label: string }) {
  const t = useMessages();
  return (
    <Link
      href={href}
      aria-label={t.navigation.backTo(label)}
      className="flex min-h-11 items-center gap-1 font-semibold text-primary no-underline"
    >
      <ChevronLeft aria-hidden size={20} strokeWidth={1.75} />
      {label}
    </Link>
  );
}

/** A música aberta da Biblioteca volta à busca, aos filtros e à página de onde saiu. */
function LibraryParentLink({ label }: { label: string }) {
  return <ParentLink href={useLibraryBack()} label={label} />;
}

/**
 * No computador, o caminho de volta das telas de detalhe fica acima do conteúdo; no celular ele
 * está no topo da tela. A música da Biblioteca traz o seu, que volta à busca de onde saiu.
 */
function DesktopParent() {
  const t = useMessages();
  const parent = detailParent(usePathname());
  if (!parent || parent.href === '/songs') return null;
  return (
    <div data-testid="desktop-parent" className="mb-2 hidden lg:flex">
      <ParentLink href={parent.href} label={parent.label(t)} />
    </div>
  );
}

function MobileHeader() {
  const t = useMessages();
  const parent = detailParent(usePathname());
  return (
    <header className="flex items-center justify-between gap-3 border-b px-4 py-2 lg:hidden">
      {parent?.href === '/songs' ? (
        // Só as telas da música leem o endereço; enquanto isso, o caminho é o início da Biblioteca.
        <Suspense fallback={<ParentLink href={parent.href} label={parent.label(t)} />}>
          <LibraryParentLink label={parent.label(t)} />
        </Suspense>
      ) : parent ? (
        <ParentLink href={parent.href} label={parent.label(t)} />
      ) : (
        <>
          <Wordmark />
          <MinistrySwitcher />
        </>
      )}
    </header>
  );
}

function BottomBar() {
  const t = useMessages();
  const pathname = usePathname();
  const { active } = useActiveMinistry();
  const features = useFeatures();
  if (detailParent(pathname)) return null;
  // A administração fica no Perfil, com as outras seções que não cabem aqui.
  const items = availableItems(bottomItems(active?.ministry.id, t), features);
  return (
    <nav
      aria-label={t.navigation.sections}
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-card lg:hidden"
    >
      <ul className="grid auto-cols-fr grid-flow-col">
        {items.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              data-home-tour={href}
              className="bottom-link"
              aria-current={isCurrent(pathname, href) ? 'page' : undefined}
            >
              <Icon aria-hidden size={20} strokeWidth={1.75} />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function DemoBanner() {
  const t = useMessages();
  const { offline } = useMockSettings();
  return (
    <div className="demo-banner">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1">
        <p>
          {t.demoTools.banner}
          {offline && <strong className="ms-2 text-warning">{t.demoTools.offlineSimulated}</strong>}
        </p>
        <DemoTools />
      </div>
    </div>
  );
}

/** Redireciona quem ainda não pode ver o conteúdo (UX; o servidor decide o acesso). */
function useAccessGuard(): Access {
  const router = useRouter();
  const access = useAccess();
  const target = access.state === 'signed-out' ? '/sign-in' : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);

  return access;
}

/**
 * Sem rede o shell não abre (ele precisa dos ministérios do servidor), mas as cópias do
 * aparelho não dependem dele: a pessoa chega a elas por uma tela própria (ADR-016).
 */
function ShellError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useMessages();
  const unreachable = useErrorDescription(error).kind === 'offline';
  const real = useApiMode() === 'real';
  const keepsCopies = useFeatures().downloads;
  return (
    <>
      <ErrorState error={error} onRetry={onRetry} />
      {unreachable && real && keepsCopies && (
        <p className="pt-4">
          <Link href="/offline" className="font-semibold">
            {t.navigation.openLocalCopies}
          </Link>
        </p>
      )}
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const t = useMessages();
  const access = useAccessGuard();
  // Quem entrou por cadastro direto ou convite também já passou do primeiro acesso (BR52).
  useEffect(() => {
    if (access.state === 'ready') markOnboardingSeen();
  }, [access.state]);

  // Os avisos e as ferramentas da demonstração só existem sobre dados fictícios.
  const demo = useApiMode() === 'demo';

  if (access.state !== 'ready') {
    return (
      <main className="frame py-10">
        {access.state === 'error' ? (
          <ShellError error={access.error} onRetry={access.retry} />
        ) : (
          <LoadingState label={t.navigation.openingApp} />
        )}
      </main>
    );
  }

  return (
    <div className="min-h-dvh">
      {demo && <DemoBanner />}
      <div className="mx-auto grid max-w-7xl lg:grid-cols-[17rem_minmax(0,1fr)]">
        <Sidebar />
        <div className="min-w-0">
          <MobileHeader />
          {/* Espaço inferior para a barra fixa no celular. */}
          <main id="content" className="min-w-0 px-4 pt-5 pb-24 md:px-8 md:pt-8 lg:pb-10">
            <DesktopParent />
            {children}
          </main>
        </div>
      </div>
      <BottomBar />
    </div>
  );
}

'use client';

import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, type ReactNode } from 'react';
import { LogoMark } from '../../components/brand/logo-mark';
import { ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { useDownloads } from '../downloads/downloads';
import { formatEventDate } from '../events/event-format';
import { useMinistryEvents, useUpcomingEvents } from '../events/queries';
import { useActiveMinistry } from '../ministries/active-ministry';
import { useMockSettings } from '../prototype-tools/mock-settings';
import { PrototypeTools } from '../prototype-tools/prototype-tools';
import { useSession } from '../session/session';
import { bottomItems, detailParent, isCurrent, sidebarItems } from './navigation';

const SIDEBAR_EVENTS = 3;

function Wordmark() {
  return (
    <Link
      href="/"
      className="flex shrink-0 items-center gap-2 text-base font-bold whitespace-nowrap no-underline"
    >
      <LogoMark />
      Missa Música
    </Link>
  );
}

function MinistrySwitcher() {
  const { ministries, active, select } = useActiveMinistry();
  const id = useId();
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={id} className="sr-only">
        Ministério em uso
      </label>
      <select
        id={id}
        value={active?.ministry.id ?? ''}
        onChange={(e) => select(e.currentTarget.value)}
        className="text-sm font-semibold"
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
  const events = useMinistryEvents(ministryId);
  const upcoming = useUpcomingEvents(events.data)
    .filter((event) => event.status === 'scheduled')
    .slice(0, SIDEBAR_EVENTS);
  if (upcoming.length === 0) return null;
  return (
    <div className="grid gap-1">
      <p className="eyebrow px-3">Próximos eventos</p>
      <ul>
        {upcoming.map((event) => (
          <li key={event.id}>
            <Link
              href={`/events/${event.id}`}
              className="nav-link flex-col items-start justify-center gap-0 text-sm"
            >
              <span className="text-foreground">{event.title}</span>
              <span className="text-xs font-normal">
                {formatEventDate(event.startsAt, event.timezone)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { active } = useActiveMinistry();
  const { user, signOut } = useSession();
  const downloads = useDownloads();

  const leave = async () => {
    await downloads.clearAll();
    await signOut();
    router.replace('/sign-in');
  };

  return (
    <aside
      aria-label="Barra lateral"
      className="sticky top-0 hidden max-h-dvh content-start gap-6 overflow-y-auto border-e px-3 py-5 lg:grid"
    >
      <div className="grid gap-4 px-1">
        <Wordmark />
        <MinistrySwitcher />
      </div>
      <nav aria-label="Principal">
        <ul className="grid gap-0.5">
          {sidebarItems(active?.ministry.id).map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="nav-link"
                aria-current={isCurrent(pathname, href) ? 'page' : undefined}
              >
                <Icon aria-hidden size={20} strokeWidth={1.75} />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <SidebarEvents ministryId={active?.ministry.id} />
      <div className="grid gap-2 border-t px-1 pt-4 text-sm">
        <span className="text-muted-foreground">{user?.displayName}</span>
        <Button variant="outline" size="sm" onClick={() => void leave()}>
          Sair
        </Button>
      </div>
    </aside>
  );
}

function MobileHeader() {
  const parent = detailParent(usePathname());
  return (
    <header className="flex items-center justify-between gap-3 border-b px-4 py-2 lg:hidden">
      {parent ? (
        <Link
          href={parent.href}
          aria-label={`Voltar para ${parent.label}`}
          className="flex min-h-11 items-center gap-1 font-semibold text-primary no-underline"
        >
          <ChevronLeft aria-hidden size={20} strokeWidth={1.75} />
          {parent.label}
        </Link>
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
  const pathname = usePathname();
  const { active } = useActiveMinistry();
  if (detailParent(pathname)) return null;
  return (
    <nav aria-label="Seções" className="fixed inset-x-0 bottom-0 z-20 border-t bg-card lg:hidden">
      <ul className="grid grid-cols-5">
        {bottomItems(active?.ministry.id).map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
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

function PrototypeBanner() {
  const { offline } = useMockSettings();
  return (
    <div className="prototype-banner">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1">
        <p>
          Protótipo com dados fictícios. Publicações e downloads são simulados e somem ao
          recarregar.
          {offline && <strong className="ms-2 text-warning">Sem conexão (simulado)</strong>}
        </p>
        <PrototypeTools />
      </div>
    </div>
  );
}

type Access =
  | { readonly state: 'loading' | 'ready' | 'redirecting' }
  | { readonly state: 'error'; readonly error: unknown; readonly retry: () => void };

/** Garante sessão e ministério antes de mostrar o conteúdo. */
function useAccessGuard(): Access {
  const router = useRouter();
  const session = useSession();
  const ministries = useActiveMinistry();
  const withoutMinistry =
    session.status === 'signed-in' && ministries.loaded && ministries.ministries.length === 0;
  const target =
    session.status === 'signed-out' ? '/sign-in' : withoutMinistry ? '/onboarding' : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);

  if (target) return { state: 'redirecting' };
  const failure =
    session.status === 'error'
      ? session.error
      : session.status === 'signed-in' && !ministries.loaded
        ? ministries.error
        : null;
  if (failure) {
    const retry = () => {
      session.retry();
      ministries.retry();
    };
    return { state: 'error', error: failure, retry };
  }
  if (session.status === 'loading' || !ministries.loaded) return { state: 'loading' };
  return { state: 'ready' };
}

export function AppShell({ children }: { children: ReactNode }) {
  const access = useAccessGuard();

  if (access.state !== 'ready') {
    return (
      <main className="frame py-10">
        {access.state === 'error' ? (
          <ErrorState error={access.error} onRetry={access.retry} />
        ) : (
          <LoadingState label="Abrindo o Missa Música" />
        )}
      </main>
    );
  }

  return (
    <div className="min-h-dvh">
      <PrototypeBanner />
      <div className="mx-auto grid max-w-7xl lg:grid-cols-[17rem_minmax(0,1fr)]">
        <Sidebar />
        <div className="min-w-0">
          <MobileHeader />
          {/* Espaço inferior para a barra fixa no celular. */}
          <main id="content" className="min-w-0 px-4 pt-5 pb-24 md:px-8 md:pt-8 lg:pb-10">
            {children}
          </main>
        </div>
      </div>
      <BottomBar />
    </div>
  );
}

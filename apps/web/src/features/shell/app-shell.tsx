'use client';

import {
  CalendarDays,
  Church,
  CircleUser,
  Download,
  Gem,
  House,
  ListMusic,
  Menu,
  Music,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../../components/ui/dialog';
import { useDownloads } from '../downloads/downloads';
import { useActiveMinistry } from '../ministries/active-ministry';
import { useMockSettings } from '../prototype-tools/mock-settings';
import { PrototypeTools } from '../prototype-tools/prototype-tools';
import { useSession } from '../session/session';

interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
}

function navItems(ministryId: string | undefined): readonly NavItem[] {
  return [
    { href: '/', label: 'Início', icon: House },
    { href: '/events', label: 'Eventos', icon: ListMusic },
    { href: '/calendar', label: 'Calendário', icon: CalendarDays },
    { href: '/songs', label: 'Músicas', icon: Music },
    {
      href: ministryId ? `/ministries/${ministryId}` : '/ministries',
      label: 'Ministério',
      icon: Church,
    },
    { href: '/downloads', label: 'Downloads', icon: Download },
    { href: '/profile', label: 'Perfil', icon: CircleUser },
    { href: '/plans', label: 'Planos', icon: Gem },
  ];
}

const isCurrent = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

function MinistrySwitcher() {
  const { ministries, active, select } = useActiveMinistry();
  return (
    <label className="grid gap-1 text-xs text-text-muted">
      Ministério em uso
      <select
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
    </label>
  );
}

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { active } = useActiveMinistry();
  const { user, signOut } = useSession();
  const router = useRouter();
  const downloads = useDownloads();

  const leave = async () => {
    await downloads.clearAll();
    await signOut();
    router.replace('/sign-in');
  };

  return (
    <div className="grid gap-6">
      <MinistrySwitcher />
      <nav aria-label="Principal">
        <ul className="grid gap-1">
          {navItems(active?.ministry.id).map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="nav-link"
                aria-current={isCurrent(pathname, href) ? 'page' : undefined}
                onClick={onNavigate}
              >
                <Icon aria-hidden size={18} />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="grid gap-2 border-t border-border pt-4 text-sm">
        <span className="text-text-muted">{user?.displayName}</span>
        <Button variant="secondary" compact onClick={() => void leave()}>
          Sair
        </Button>
      </div>
    </div>
  );
}

function Wordmark() {
  return (
    <Link
      href="/"
      className="border-s-[3px] border-gold ps-3 font-serif text-lg font-semibold no-underline"
    >
      Missa Música
    </Link>
  );
}

function PrototypeBanner() {
  const { offline } = useMockSettings();
  return (
    <div className="prototype-banner">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-1">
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

/** Garante sessão e ministério antes de mostrar o conteúdo. */
function useAccessGuard(): 'loading' | 'ready' | 'redirecting' {
  const router = useRouter();
  const session = useSession();
  const { ministries, isPending } = useActiveMinistry();
  const target =
    session.status === 'signed-out'
      ? '/sign-in'
      : session.status === 'signed-in' && !isPending && ministries.length === 0
        ? '/onboarding'
        : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);

  if (target) return 'redirecting';
  if (session.status === 'loading' || isPending) return 'loading';
  return 'ready';
}

export function AppShell({ children }: { children: ReactNode }) {
  const access = useAccessGuard();
  const { active } = useActiveMinistry();

  if (access !== 'ready') {
    return (
      <main className="frame py-10">
        <LoadingState label="Abrindo o Missa Música" />
      </main>
    );
  }

  return (
    <div className="min-h-screen">
      <PrototypeBanner />
      <div className="mx-auto grid max-w-7xl lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden max-h-screen overflow-y-auto border-e border-border px-4 py-6 lg:block">
          <div className="grid gap-8">
            <Wordmark />
            <Navigation />
          </div>
        </aside>
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-2 lg:hidden">
          <Wordmark />
          <span className="min-w-0 truncate text-sm text-text-muted">{active?.ministry.name}</span>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="ghost" className="icon-button" aria-label="Abrir menu">
                <Menu aria-hidden />
              </Button>
            </DialogTrigger>
            <DialogContent className="sheet-content" aria-describedby={undefined}>
              <DialogTitle className="mb-6 text-lg">Menu</DialogTitle>
              <Navigation />
            </DialogContent>
          </Dialog>
        </header>
        <main id="content" className="min-w-0 px-4 py-6 md:px-8 md:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}

import { useSyncExternalStore } from 'react';
import { vi } from 'vitest';

/** Substituto de `next/navigation` para testes em jsdom. */
export const router = {
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(),
};

let pathname = '/';
let searchParams = new URLSearchParams();

const listeners = new Set<() => void>();

export function setLocation(path: string, query = '') {
  pathname = path;
  searchParams = new URLSearchParams(query);
  listeners.forEach((listener) => listener());
}

/** Como o Next, o mock acompanha `history.pushState` e `history.replaceState`. */
export function followHistory() {
  for (const method of ['pushState', 'replaceState'] as const) {
    const original = window.history[method].bind(window.history);
    window.history[method] = (data, unused, url) => {
      original(data, unused, url);
      const next = new URL(window.location.href);
      setLocation(next.pathname, next.search);
    };
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const navigationMock = {
  useRouter: () => router,
  usePathname: () => pathname,
  useSearchParams: () =>
    useSyncExternalStore(
      subscribe,
      () => searchParams,
      () => searchParams,
    ),
  useParams: () => ({}),
  redirect: vi.fn(),
  notFound: vi.fn(),
};

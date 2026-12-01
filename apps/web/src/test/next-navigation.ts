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

export function setLocation(path: string, query = '') {
  pathname = path;
  searchParams = new URLSearchParams(query);
}

export const navigationMock = {
  useRouter: () => router,
  usePathname: () => pathname,
  useSearchParams: () => searchParams,
  useParams: () => ({}),
  redirect: vi.fn(),
  notFound: vi.fn(),
};

// jsdom não implementa matchMedia, usado pelo next-themes.
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { router, setLocation } from './next-navigation';

// Esperas assíncronas toleram máquinas carregadas; as asserções não mudam.
configure({ asyncUtilTimeout: 5_000 });

vi.mock('next/navigation', async () => (await import('./next-navigation')).navigationMock);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  Object.values(router).forEach((fn) => fn.mockReset());
  setLocation('/');
});

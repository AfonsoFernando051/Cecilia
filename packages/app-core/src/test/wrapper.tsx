import { mockHash, type MockApiClient } from '@missa/api-client/mock';
import type { ReactNode } from 'react';
import { AppCoreProvider } from '../platform/app-core-provider';
import type { PlatformServices } from '../platform/services';

export const TEST_NOW = '2026-11-30T12:00:00.000Z';

/** Provedores reais do pacote sobre um servidor simulado, para testar hooks. */
export function renderWrapper(mock: MockApiClient, overrides: Partial<PlatformServices> = {}) {
  let sequence = 0;
  const services = {
    api: mock.client,
    clock: () => new Date(TEST_NOW),
    createId: () => `id-${(sequence += 1)}`,
    hashContent: mockHash,
    apiMode: 'demo' as const,
    ...overrides,
  };
  return function Wrapper({ children }: { children: ReactNode }) {
    return <AppCoreProvider services={services}>{children}</AppCoreProvider>;
  };
}

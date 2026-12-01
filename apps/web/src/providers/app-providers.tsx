'use client';

import { AppCoreProvider, MockControlsProvider, type PlatformServices } from '@missa/app-core';
import { createMockApiClient, mockHash, type MockApiClient } from '@missa/api-client/mock';
import { ThemeProvider } from 'next-themes';
import { useState, type ReactNode } from 'react';

interface AppProvidersProps {
  readonly children: ReactNode;
  readonly mock?: MockApiClient;
  readonly clock?: () => Date;
}

const systemClock = () => new Date();

/**
 * Raiz de composição da web: único ponto que conhece o adaptador mock.
 * Em E2 troca-se por um cliente HTTP sem alterar telas.
 */
export function AppProviders({ children, mock, clock = systemClock }: AppProvidersProps) {
  const [composition] = useState(() => {
    const server = mock ?? createMockApiClient();
    const services: PlatformServices = {
      api: server.client,
      clock,
      createId: () => crypto.randomUUID(),
      hashContent: mockHash,
    };
    return { services, controls: server.controls };
  });

  return (
    <ThemeProvider attribute="class" enableSystem defaultTheme="system">
      <MockControlsProvider controls={composition.controls}>
        <AppCoreProvider services={composition.services}>{children}</AppCoreProvider>
      </MockControlsProvider>
    </ThemeProvider>
  );
}

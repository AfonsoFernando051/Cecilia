import { AppCoreProvider, MockControlsProvider, type PlatformServices } from '@missa/app-core';
import { createMockApiClient, mockHash, type MockApiClient } from '@missa/api-client/mock';
import { useState, type ReactNode } from 'react';
import { ThemeProvider } from '../theme/theme';
import { createLocalId } from './create-local-id';

interface MobileProvidersProps {
  readonly children: ReactNode;
  readonly mock?: MockApiClient;
  readonly clock?: () => Date;
}

const systemClock = () => new Date();

/**
 * Raiz de composição do app: único ponto que conhece o adaptador mock.
 * Em E2 troca-se por um cliente HTTP sem alterar telas.
 */
export function MobileProviders({ children, mock, clock = systemClock }: MobileProvidersProps) {
  const [composition] = useState(() => {
    const server = mock ?? createMockApiClient();
    const services: PlatformServices = {
      api: server.client,
      clock,
      createId: createLocalId,
      hashContent: mockHash,
    };
    return { services, controls: server.controls };
  });

  return (
    <ThemeProvider>
      <MockControlsProvider controls={composition.controls}>
        <AppCoreProvider services={composition.services}>{children}</AppCoreProvider>
      </MockControlsProvider>
    </ThemeProvider>
  );
}

'use client';

import type { MockApiClient } from '@missa/api-client/mock';
import { ThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';
import { DownloadsProvider } from '../features/downloads/downloads';
import { ActiveMinistryProvider } from '../features/ministries/active-ministry';
import { PreferencesProvider } from '../features/preferences/preferences';
import { ClockProvider, type Clock } from './clock';
import { DataProvider } from './data-provider';

interface AppProvidersProps {
  readonly children: ReactNode;
  readonly mock?: MockApiClient;
  readonly clock?: Clock;
}

export function AppProviders({ children, mock, clock }: AppProvidersProps) {
  return (
    <ThemeProvider attribute="class" enableSystem defaultTheme="system">
      <ClockProvider {...(clock ? { clock } : {})}>
        <DataProvider {...(mock ? { mock } : {})}>
          <ActiveMinistryProvider>
            <PreferencesProvider>
              <DownloadsProvider>{children}</DownloadsProvider>
            </PreferencesProvider>
          </ActiveMinistryProvider>
        </DataProvider>
      </ClockProvider>
    </ThemeProvider>
  );
}

'use client';

import type { MockApiClient } from '@missa/api-client/mock';
import { ThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';
import { DownloadsProvider } from '../features/downloads/downloads';
import { ActiveMinistryProvider } from '../features/ministries/active-ministry';
import { PreferencesProvider } from '../features/preferences/preferences';
import { DataProvider } from './data-provider';

export function AppProviders({ children, mock }: { children: ReactNode; mock?: MockApiClient }) {
  return (
    <ThemeProvider attribute="class" enableSystem defaultTheme="system">
      <DataProvider {...(mock ? { mock } : {})}>
        <ActiveMinistryProvider>
          <PreferencesProvider>
            <DownloadsProvider>{children}</DownloadsProvider>
          </PreferencesProvider>
        </ActiveMinistryProvider>
      </DataProvider>
    </ThemeProvider>
  );
}

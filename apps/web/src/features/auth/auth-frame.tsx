'use client';

import { useApiMode, useMessages } from '@missa/app-core';
import type { ReactNode } from 'react';
import { LogoMark } from '../../components/brand/logo-mark';
import { MockBadge } from '../../components/mock-badge';

/** Moldura das telas de acesso: marca, título e, na demonstração, o aviso de simulação. */
export function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  return (
    <main id="content" className="grid min-h-screen place-items-center px-4 py-10">
      <div className="grid w-full max-w-md gap-6">
        <p className="flex items-center gap-3 text-xl font-bold">
          <LogoMark size={36} />
          {t.common.appName}
        </p>
        <div className="grid gap-2">
          <h1 className="text-3xl">{title}</h1>
          {demo && (
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <MockBadge label={t.common.demo} />
              {t.auth.simulatedInBrowser}
            </p>
          )}
        </div>
        <div aria-hidden className="staff" />
        {children}
      </div>
    </main>
  );
}

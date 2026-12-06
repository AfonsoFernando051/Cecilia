'use client';

import { useApiMode } from '@missa/app-core';
import type { ReactNode } from 'react';
import { LogoMark } from '../../components/brand/logo-mark';
import { MockBadge } from '../../components/mock-badge';

/** Moldura das telas de acesso: marca, título e, na demonstração, o aviso de simulação. */
export function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  const demo = useApiMode() === 'demo';
  return (
    <main id="content" className="grid min-h-screen place-items-center px-4 py-10">
      <div className="grid w-full max-w-md gap-6">
        <p className="flex items-center gap-3 text-xl font-bold">
          <LogoMark size={36} />
          Missa Música
        </p>
        <div className="grid gap-2">
          <h1 className="text-3xl">{title}</h1>
          {demo && (
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <MockBadge label="Protótipo" />
              Login simulado: nenhuma conta real é criada e nada sai deste navegador.
            </p>
          )}
        </div>
        <hr className="gold-rule" />
        {children}
      </div>
    </main>
  );
}

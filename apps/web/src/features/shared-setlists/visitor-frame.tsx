'use client';

import { useMessages } from '@missa/app-core';
import type { ReactNode } from 'react';
import { LogoMark } from '../../components/brand/logo-mark';
import { Button } from '../../components/ui/button';
import { LegalLinks } from '../legal/legal-links';

/** Moldura de quem abriu um link sem conta: a marca e a entrada, sem o menu de quem entrou. */
export function VisitorFrame({
  onSignIn,
  children,
}: {
  readonly onSignIn: () => void;
  readonly children: ReactNode;
}) {
  const t = useMessages();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="frame flex items-center justify-between gap-4 py-3">
          <p className="flex items-center gap-3 text-lg font-bold">
            <LogoMark size={32} />
            {t.common.appName}
          </p>
          <Button variant="outline" size="sm" onClick={onSignIn}>
            {t.auth.enterTitle}
          </Button>
        </div>
      </header>
      <main id="content" className="frame grid gap-10 py-8">
        {children}
        <LegalLinks labels={t.legal} />
      </main>
    </div>
  );
}

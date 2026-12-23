'use client';

import Link from 'next/link';
import { createContext, use, type ReactNode } from 'react';

/**
 * Sem rede, o Treino vocal abre dentro da entrada offline, que o navegador guarda inteira
 * (ADR-021): os links dele ficam nela, em vez de pedir ao servidor uma página que não chega.
 */
const OfflineVocalContext = createContext(false);

export function OfflineVocal({ children }: { readonly children: ReactNode }) {
  return <OfflineVocalContext value={true}>{children}</OfflineVocalContext>;
}

/** O endereço de uma tela do Treino vocal na entrada offline; sem `screen`, a lista. */
export const offlineVocalPath = (screen = '') => `/offline?vocal=${encodeURIComponent(screen)}`;

interface VocalLinkProps {
  /** A rotina, o exercício, a trilha ou a extensão; sem isso, a lista. */
  readonly to?: string;
  readonly className?: string;
  readonly children: ReactNode;
}

/** Link entre as telas do Treino vocal, com rede ou sem ela. */
export function VocalLink({ to = '', className, children }: VocalLinkProps) {
  const offline = use(OfflineVocalContext);
  if (offline) {
    // Documento inteiro, não navegação do Next: sem rede, quem responde é o service worker.
    return (
      <a href={offlineVocalPath(to)} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={to ? `/vocal/${to}` : '/vocal'} className={className}>
      {children}
    </Link>
  );
}

'use client';

import { formatInstant, useClock, useDownloads } from '@missa/app-core';
import { isValidAt, type InstalledRevision } from '@missa/sync';
import { PageHeader } from '../../components/page-header';
import { EmptyState, LoadingState } from '../../components/states';
import { ButtonLink, buttonVariants } from '../../components/ui/button';

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

interface OfflineCopy {
  readonly eventId: string;
  readonly copy: InstalledRevision;
}

function CopyRow({ eventId, copy, now }: OfflineCopy & { readonly now: Date }) {
  const valid = isValidAt(copy.validUntil, now);
  return (
    <li className="grid justify-items-start gap-2 py-4">
      <p className="font-semibold">{copy.eventTitle}</p>
      <p className="text-sm text-muted-foreground">
        Revisão {copy.revision} ·{' '}
        {valid
          ? `Vale até ${formatInstant(copy.validUntil, LOCAL_TIMEZONE)}.`
          : `Cópia vencida em ${formatInstant(copy.validUntil, LOCAL_TIMEZONE)}.`}
      </p>
      {valid ? (
        <a className={buttonVariants()} href={`/offline?event=${encodeURIComponent(eventId)}`}>
          Abrir modo músico
        </a>
      ) : (
        <p className="text-sm text-muted-foreground">
          Conecte-se para renovar o download antes de tocar offline.
        </p>
      )}
    </li>
  );
}

/**
 * Entrada para as cópias do aparelho que não depende da API: o shell do app precisa dos
 * ministérios do servidor, e sem rede eles não chegam. Lê só o que ficou no aparelho (ADR-016).
 */
export function OfflineCopiesScreen() {
  const { states, ready } = useDownloads();
  const clock = useClock();

  const copies = Object.entries(states)
    .flatMap(([eventId, state]): OfflineCopy[] =>
      state.status === 'not_downloaded' || state.current === null
        ? []
        : [{ eventId, copy: state.current }],
    )
    .sort((a, b) => a.copy.eventTitle.localeCompare(b.copy.eventTitle, 'pt-BR'));

  return (
    <main id="content" className="frame py-10">
      <PageHeader
        title="Cópias neste aparelho"
        description="Repertórios baixados que abrem sem conexão, enquanto a cópia valer."
      />
      {!ready && <LoadingState />}
      {ready && copies.length === 0 && (
        <EmptyState
          title="Nenhuma cópia neste aparelho"
          message="Baixe um repertório com conexão para tocá-lo offline."
          action={<ButtonLink href="/">Tentar de novo</ButtonLink>}
        />
      )}
      {ready && copies.length > 0 && (
        <ul aria-label="Cópias do aparelho" className="panel divided px-4">
          {copies.map((entry) => (
            <CopyRow key={entry.eventId} {...entry} now={clock()} />
          ))}
        </ul>
      )}
    </main>
  );
}

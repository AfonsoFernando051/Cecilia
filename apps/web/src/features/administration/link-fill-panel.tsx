'use client';

import { formatPausedUntil, useLinkFill, useMessages } from '@missa/app-core';
import type { LinkFillStatus } from '@missa/api-client';
import { mediaProviderLabels, type MediaProvider } from '@missa/domain';
import { ErrorState, LoadingState, StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';

const PROVIDERS: readonly MediaProvider[] = ['youtube', 'spotify'];

/**
 * Preenchimento dos links do YouTube e do Spotify da Biblioteca, só para quem administra a
 * plataforma (BR25). `pollMs` existe para os testes não esperarem o intervalo real.
 */
export function LinkFillPanel({ pollMs }: { pollMs?: number }) {
  const t = useMessages();
  const fill = useLinkFill(pollMs === undefined ? {} : { pollMs });
  const { status } = fill;
  const request = status.data?.request ?? null;

  return (
    <section aria-labelledby="link-fill-title" className="panel grid gap-3 p-4">
      <h2 id="link-fill-title" className="text-xl">
        {t.linkFill.title}
      </h2>
      <p className="text-muted-foreground">{t.linkFill.description}</p>
      {status.isPending && <LoadingState label={t.linkFill.loading} />}
      {status.isError && <ErrorState error={status.error} onRetry={() => void status.refetch()} />}
      {status.data && (
        <>
          {!fill.anyAvailable && (
            <p role="alert" className="notice notice-warning">
              {t.linkFill.unavailable}
            </p>
          )}
          <ul className="divided">
            {PROVIDERS.map((provider) => (
              <ServiceRow key={provider} provider={provider} status={status.data} />
            ))}
          </ul>
          {request && request.failed > 0 && (
            <p className="text-sm">{`${t.linkFill.failed}: ${request.failed}`}</p>
          )}
          {fill.running && <StatusMessage>{t.linkFill.running}</StatusMessage>}
          {request?.state === 'completed' && <p>{t.linkFill.completed}</p>}
          {!request && <p className="text-muted-foreground">{t.linkFill.neverRequested}</p>}
        </>
      )}
      {fill.failure && (
        <p role="alert" className="notice notice-danger">
          {fill.failure}
        </p>
      )}
      {fill.notice && !fill.running && <StatusMessage>{fill.notice}</StatusMessage>}
      <div>
        <Button disabled={!fill.canRequest} onClick={() => void fill.request()}>
          {fill.pending ? t.linkFill.requesting : t.linkFill.request}
        </Button>
      </div>
    </section>
  );
}

function ServiceRow({ provider, status }: { provider: MediaProvider; status: LinkFillStatus }) {
  const t = useMessages();
  const { withoutLink, unsearched } = status.remaining[provider];
  const paused = status.request?.pausedUntil[provider] ?? null;
  const filled = status.request?.filled[provider];
  const details = status.available[provider]
    ? [
        `${t.linkFill.withoutLink}: ${withoutLink}`,
        `${t.linkFill.unsearched}: ${unsearched}`,
        ...(filled === undefined ? [] : [`${t.linkFill.filled}: ${filled}`]),
        ...(paused && status.request?.state === 'open'
          ? [t.linkFill.pausedUntil(formatPausedUntil(paused))]
          : []),
      ]
    : [t.linkFill.serviceUnavailable];
  return (
    <li className="grid gap-0.5 py-3">
      <p className="font-semibold">{mediaProviderLabels[provider]}</p>
      <p className="text-sm text-muted-foreground">{details.join(' · ')}</p>
    </li>
  );
}

import { formatPausedUntil, useLinkFill, useMessages } from '@missa/app-core';
import type { LinkFillStatus } from '@missa/api-client';
import { mediaProviderLabels, type MediaProvider } from '@missa/domain';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { AlertMessage, ErrorState, LoadingState, StatusMessage } from '../../ui/states';
import { Body, Heading, Muted, Strong } from '../../ui/text';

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
    <Panel>
      <Heading>{t.linkFill.title}</Heading>
      <Muted>{t.linkFill.description}</Muted>
      {status.isPending && <LoadingState label={t.linkFill.loading} />}
      {status.isError && <ErrorState error={status.error} onRetry={() => void status.refetch()} />}
      {status.data && (
        <>
          {!fill.anyAvailable && <AlertMessage>{t.linkFill.unavailable}</AlertMessage>}
          {PROVIDERS.map((provider) => (
            <ServiceRow key={provider} provider={provider} status={status.data} />
          ))}
          {request && request.failed > 0 && (
            <Body>{`${t.linkFill.failed}: ${request.failed}`}</Body>
          )}
          {fill.running && <StatusMessage>{t.linkFill.running}</StatusMessage>}
          {request?.state === 'completed' && <Body>{t.linkFill.completed}</Body>}
          {!request && <Muted>{t.linkFill.neverRequested}</Muted>}
        </>
      )}
      {fill.failure && <AlertMessage>{fill.failure}</AlertMessage>}
      {fill.notice && !fill.running && <StatusMessage>{fill.notice}</StatusMessage>}
      <Button
        label={fill.pending ? t.linkFill.requesting : t.linkFill.request}
        disabled={!fill.canRequest}
        onPress={() => void fill.request()}
      />
    </Panel>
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
    <>
      <Strong>{mediaProviderLabels[provider]}</Strong>
      <Muted>{details.join(' · ')}</Muted>
    </>
  );
}

'use client';

import { useEffect } from 'react';
import { MockBadge } from '../../components/mock-badge';
import { Button } from '../../components/ui/button';
import {
  describeDownloadFailure,
  formatEventTime,
  formatInstant,
  useApiMode,
  useClock,
  useDownloads,
  useMessages,
} from '@missa/app-core';
import { hasExpired } from '@missa/sync';

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

interface DownloadControlProps {
  readonly eventId: string;
  readonly publishedRevision: number;
}

/** Estado e ações do download simulado de um repertório (RF20, RF22). */
export function DownloadControl({ eventId, publishedRevision }: DownloadControlProps) {
  const t = useMessages();
  const downloads = useDownloads();
  const clock = useClock();
  const demo = useApiMode() === 'demo';
  const state = downloads.stateOf(eventId);
  const { notifyRemoteRevision } = downloads;

  useEffect(() => {
    notifyRemoteRevision(eventId, publishedRevision);
  }, [eventId, publishedRevision, notifyRemoteRevision]);

  const start = () => void downloads.download(eventId);
  const current = state.status === 'not_downloaded' ? null : state.current;
  // Vencida, a cópia não abre até ser renovada com conexão (DEM-006, BR12).
  const expired = hasExpired(state, clock());
  const updateAvailable = state.status === 'ready' && state.latestRevision > state.current.revision;

  return (
    <div className="grid justify-items-start gap-2" aria-live="polite">
      <p className="flex flex-wrap items-center gap-2 text-sm">
        {demo && <MockBadge label="Download simulado" />}
        {state.status === 'not_downloaded' && 'Ainda não baixado.'}
        {state.status === 'ready' && !expired && (
          <span className="badge badge-success">
            Baixado · revisão {state.current.revision} ·{' '}
            {formatEventTime(state.current.downloadedAt, LOCAL_TIMEZONE)}
          </span>
        )}
        {expired && current && (
          <span className="badge badge-warning">
            Cópia vencida em {formatInstant(current.validUntil, LOCAL_TIMEZONE)}
          </span>
        )}
        {updateAvailable && <span className="badge badge-warning">Nova revisão disponível</span>}
        {state.status === 'failed' && (
          <span className="text-destructive">{describeDownloadFailure(state.reason, t)}</span>
        )}
      </p>
      {current && !expired && (
        <p className="text-sm text-muted-foreground">
          Vale até {formatInstant(current.validUntil, LOCAL_TIMEZONE)}.
        </p>
      )}
      {expired && (
        <p className="text-sm text-muted-foreground">
          Conecte-se para renovar o download antes de tocar offline.
        </p>
      )}
      {state.status === 'failed' && current && !expired && (
        <p className="text-sm text-muted-foreground">
          A cópia anterior (revisão {current.revision}) continua disponível.
        </p>
      )}
      {state.status === 'downloading' && (
        <div
          className="progress w-64 max-w-full"
          role="progressbar"
          aria-label="Baixando repertório"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(state.progress * 100)}
        >
          <span style={{ width: `${state.progress * 100}%` }} />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {state.status === 'not_downloaded' && (
          <Button variant="outline" size="sm" onClick={start}>
            {demo ? 'Baixar repertório (simulado)' : 'Baixar repertório'}
          </Button>
        )}
        {updateAvailable && (
          <Button size="sm" onClick={start}>
            Atualizar download
          </Button>
        )}
        {state.status === 'ready' && !updateAvailable && (
          <Button variant={expired ? 'default' : 'outline'} size="sm" onClick={start}>
            {expired ? 'Renovar download' : 'Renovar validade'}
          </Button>
        )}
        {state.status === 'failed' && state.reason !== 'access_revoked' && (
          <Button variant="outline" size="sm" onClick={start}>
            Tentar baixar de novo
          </Button>
        )}
        {current && state.status !== 'downloading' && (
          <Button variant="ghost" size="sm" onClick={() => void downloads.remove(eventId)}>
            Remover download
          </Button>
        )}
      </div>
    </div>
  );
}

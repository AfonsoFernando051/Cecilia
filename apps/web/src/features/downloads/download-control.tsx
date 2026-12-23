'use client';

import { CloudDownload } from 'lucide-react';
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
import { hasExpired, type OfflineKind } from '@missa/sync';

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

interface DownloadControlProps {
  /** O ID do repertório do evento (`seriesIdOf`) ou, com `kind` igual a `playlist`, o da playlist. */
  readonly eventId: string;
  readonly publishedRevision: number;
  readonly kind?: OfflineKind;
  /** Na tela do evento: uma linha só, abaixo do cabeçalho. */
  readonly inline?: boolean;
}

/** Estado e ações do download simulado de um repertório ou de uma playlist (RF20, RF22, RF36). */
export function DownloadControl({
  eventId,
  publishedRevision,
  kind = 'event',
  inline = false,
}: DownloadControlProps) {
  const t = useMessages();
  const downloads = useDownloads();
  const clock = useClock();
  const demo = useApiMode() === 'demo';
  const state = downloads.stateOf(eventId);
  const { notifyRemoteRevision } = downloads;

  useEffect(() => {
    notifyRemoteRevision(eventId, publishedRevision);
  }, [eventId, publishedRevision, notifyRemoteRevision]);

  const start = () => void downloads.download(eventId, kind);
  const playlist = kind === 'playlist';
  const current = state.status === 'not_downloaded' ? null : state.current;
  // Vencida, a cópia não abre até ser renovada com conexão (DEM-006, BR12).
  const expired = hasExpired(state, clock());
  const updateAvailable = state.status === 'ready' && state.latestRevision > state.current.revision;

  const downloadLabel = inline
    ? demo
      ? t.downloads.downloadForOfflineSimulated
      : t.downloads.downloadForOffline
    : playlist
      ? demo
        ? t.playlists.downloadSimulated
        : t.playlists.download
      : demo
        ? t.downloads.downloadSimulated
        : t.downloads.download;

  return (
    <div
      className={
        inline
          ? 'flex flex-wrap items-center gap-x-3 gap-y-1 text-sm'
          : 'grid justify-items-start gap-2'
      }
      aria-live="polite"
    >
      <p className="flex flex-wrap items-center gap-2 text-sm">
        {inline && (
          <CloudDownload aria-hidden size={18} strokeWidth={1.75} className="text-primary" />
        )}
        {demo && <MockBadge label={t.downloads.simulated} />}
        {state.status === 'not_downloaded' &&
          (inline ? t.downloads.notYetHere : t.downloads.notYet)}
        {state.status === 'ready' && !expired && (
          <span className="badge badge-success">
            {t.downloads.downloaded(
              state.current.revision,
              formatEventTime(state.current.downloadedAt, LOCAL_TIMEZONE, t),
            )}
          </span>
        )}
        {expired && current && (
          <span className="badge badge-warning">
            {t.downloads.expiredAt(formatInstant(current.validUntil, LOCAL_TIMEZONE, t))}
          </span>
        )}
        {updateAvailable && <span className="badge badge-warning">{t.downloads.newRevision}</span>}
        {state.status === 'failed' && (
          <span className="text-destructive">{describeDownloadFailure(state.reason, t)}</span>
        )}
      </p>
      {current && !expired && (
        <p className="text-sm text-muted-foreground">
          {t.downloads.validUntil(formatInstant(current.validUntil, LOCAL_TIMEZONE, t))}
        </p>
      )}
      {expired && <p className="text-sm text-muted-foreground">{t.downloads.connectToRenew}</p>}
      {state.status === 'failed' && current && !expired && (
        <p className="text-sm text-muted-foreground">
          {t.downloads.previousStays(current.revision)}
        </p>
      )}
      {state.status === 'downloading' && (
        <div
          className="progress w-64 max-w-full"
          role="progressbar"
          aria-label={playlist ? t.playlists.progress : t.downloads.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(state.progress * 100)}
        >
          <span style={{ width: `${state.progress * 100}%` }} />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {state.status === 'not_downloaded' && (
          <Button
            variant={inline ? 'link' : 'outline'}
            size="sm"
            className={inline ? 'px-1' : undefined}
            onClick={start}
          >
            {downloadLabel}
          </Button>
        )}
        {updateAvailable && (
          <Button size="sm" onClick={start}>
            {t.downloads.update}
          </Button>
        )}
        {state.status === 'ready' && !updateAvailable && (
          <Button variant={expired ? 'default' : 'outline'} size="sm" onClick={start}>
            {expired ? t.downloads.renew : t.downloads.extend}
          </Button>
        )}
        {state.status === 'failed' && state.reason !== 'access_revoked' && (
          <Button variant="outline" size="sm" onClick={start}>
            {t.downloads.retry}
          </Button>
        )}
        {current && state.status !== 'downloading' && (
          <Button variant="ghost" size="sm" onClick={() => void downloads.remove(eventId)}>
            {t.downloads.remove}
          </Button>
        )}
      </div>
    </div>
  );
}

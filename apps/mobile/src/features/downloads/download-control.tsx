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
import { CloudDownload } from 'lucide-react-native';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Muted } from '../../ui/text';

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Estado e ações do download de um repertório ou de uma playlist (RF20, RF22, RF36). */
export function DownloadControl({
  eventId,
  publishedRevision,
  kind = 'event',
  inline = false,
}: {
  /** O ID do evento ou, com `kind` igual a `playlist`, o da playlist. */
  eventId: string;
  publishedRevision: number;
  kind?: OfflineKind;
  /** Na tela do evento: o estado numa linha, com a nuvem, e a ação logo depois. */
  inline?: boolean;
}) {
  const t = useMessages();
  const { colors, spacing, radius } = useTheme();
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
    <View style={{ gap: spacing[2] }} accessibilityLiveRegion="polite">
      <View
        testID="download-status"
        style={{
          flexDirection: 'row',
          // Na linha da tela do evento, o aviso encolhe ao lado da nuvem em vez de descer sozinho.
          flexWrap: inline ? 'nowrap' : 'wrap',
          alignItems: 'center',
          gap: spacing[2],
        }}
      >
        {inline && <CloudDownload size={18} strokeWidth={1.75} color={colors.primary} />}
        {demo && <Badge label={t.downloads.simulated} tone="mock" />}
        {state.status === 'not_downloaded' && (
          <Muted style={inline ? { flexShrink: 1 } : undefined}>
            {inline ? t.downloads.notYetHere : t.downloads.notYet}
          </Muted>
        )}
      </View>
      {state.status === 'ready' && !expired && (
        <Badge
          tone="success"
          label={t.downloads.downloaded(
            state.current.revision,
            formatEventTime(state.current.downloadedAt, LOCAL_TIMEZONE, t),
          )}
        />
      )}
      {expired && current && (
        <Badge
          tone="warning"
          label={t.downloads.expiredAt(formatInstant(current.validUntil, LOCAL_TIMEZONE, t))}
        />
      )}
      {updateAvailable && <Badge label={t.downloads.newRevision} tone="warning" />}
      {state.status === 'failed' && (
        <Muted style={{ color: colors.destructive }}>
          {describeDownloadFailure(state.reason, t)}
        </Muted>
      )}
      {current && !expired && (
        <Muted>
          {t.downloads.validUntil(formatInstant(current.validUntil, LOCAL_TIMEZONE, t))}
        </Muted>
      )}
      {expired && <Muted>{t.downloads.connectToRenew}</Muted>}
      {state.status === 'failed' && current && !expired && (
        <Muted>{t.downloads.previousStays(current.revision)}</Muted>
      )}
      {state.status === 'downloading' && (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={playlist ? t.playlists.progress : t.downloads.progress}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(state.progress * 100) }}
          style={{ height: 6, borderRadius: radius.full, backgroundColor: colors.muted }}
        >
          <View
            style={{
              width: `${state.progress * 100}%`,
              height: 6,
              borderRadius: radius.full,
              backgroundColor: colors.primary,
            }}
          />
        </View>
      )}
      {state.status === 'not_downloaded' && (
        <View style={inline ? { alignSelf: 'flex-start' } : undefined}>
          <Button label={downloadLabel} variant={inline ? 'ghost' : 'outline'} onPress={start} />
        </View>
      )}
      {updateAvailable && <Button label={t.downloads.update} onPress={start} />}
      {state.status === 'ready' && !updateAvailable && (
        <Button
          label={expired ? t.downloads.renew : t.downloads.extend}
          variant={expired ? 'primary' : 'outline'}
          onPress={start}
        />
      )}
      {state.status === 'failed' && state.reason !== 'access_revoked' && (
        <Button label={t.downloads.retry} variant="outline" onPress={start} />
      )}
      {current && state.status !== 'downloading' && (
        <Button
          label={t.downloads.remove}
          variant="ghost"
          onPress={() => void downloads.remove(eventId)}
        />
      )}
    </View>
  );
}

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
import { useEffect } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Muted } from '../../ui/text';

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Estado e ações do download de um repertório (RF20, RF22). */
export function DownloadControl({
  eventId,
  publishedRevision,
}: {
  eventId: string;
  publishedRevision: number;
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

  const start = () => void downloads.download(eventId);
  const current = state.status === 'not_downloaded' ? null : state.current;
  // Vencida, a cópia não abre até ser renovada com conexão (DEM-006, BR12).
  const expired = hasExpired(state, clock());
  const updateAvailable = state.status === 'ready' && state.latestRevision > state.current.revision;

  return (
    <View style={{ gap: spacing[2] }} accessibilityLiveRegion="polite">
      {demo && <Badge label="Download simulado" tone="mock" />}
      {state.status === 'not_downloaded' && <Muted>Ainda não baixado.</Muted>}
      {state.status === 'ready' && !expired && (
        <Badge
          tone="success"
          label={`Baixado · revisão ${state.current.revision} · ${formatEventTime(state.current.downloadedAt, LOCAL_TIMEZONE)}`}
        />
      )}
      {expired && current && (
        <Badge
          tone="warning"
          label={`Cópia vencida em ${formatInstant(current.validUntil, LOCAL_TIMEZONE)}`}
        />
      )}
      {updateAvailable && <Badge label="Nova revisão disponível" tone="warning" />}
      {state.status === 'failed' && (
        <Muted style={{ color: colors.destructive }}>
          {describeDownloadFailure(state.reason, t)}
        </Muted>
      )}
      {current && !expired && (
        <Muted>Vale até {formatInstant(current.validUntil, LOCAL_TIMEZONE)}.</Muted>
      )}
      {expired && <Muted>Conecte-se para renovar o download antes de tocar offline.</Muted>}
      {state.status === 'failed' && current && !expired && (
        <Muted>A cópia anterior (revisão {current.revision}) continua disponível.</Muted>
      )}
      {state.status === 'downloading' && (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Baixando repertório"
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
        <Button
          label={demo ? 'Baixar repertório (simulado)' : 'Baixar repertório'}
          variant="outline"
          onPress={start}
        />
      )}
      {updateAvailable && <Button label="Atualizar download" onPress={start} />}
      {state.status === 'ready' && !updateAvailable && (
        <Button
          label={expired ? 'Renovar download' : 'Renovar validade'}
          variant={expired ? 'primary' : 'outline'}
          onPress={start}
        />
      )}
      {state.status === 'failed' && state.reason !== 'access_revoked' && (
        <Button label="Tentar baixar de novo" variant="outline" onPress={start} />
      )}
      {current && state.status !== 'downloading' && (
        <Button
          label="Remover download"
          variant="ghost"
          onPress={() => void downloads.remove(eventId)}
        />
      )}
    </View>
  );
}

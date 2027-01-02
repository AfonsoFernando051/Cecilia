import type { ModerationQueue } from '@missa/api-client';
import { useApiMode, useModerationQueue, useMessages, formatShortDate } from '@missa/app-core';

import { useRouter } from 'expo-router';
import { Badge } from '../../ui/badge';
import { ListRow, Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';
import { Body, Heading, Muted, Strong } from '../../ui/text';
import { ModeratorOnly } from './moderator-only';
import { TemplateModerationSection } from './template-moderation';

/** Fila de moderação: envios, denúncias e o registro das decisões (RF08, RF09, RF25). */
export function ModerationScreen() {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  return (
    <Screen title={t.navigation.moderation} back>
      {demo && <Badge label={t.moderation.simulated} tone="mock" />}
      <ModeratorOnly>
        <Queue />
        <TemplateModerationSection />
      </ModeratorOnly>
    </Screen>
  );
}

function Queue() {
  const t = useMessages();
  const queue = useModerationQueue();
  if (queue.data) return <QueueSections queue={queue.data} />;
  return queue.isError ? (
    <ErrorState error={queue.error} onRetry={() => void queue.refetch()} />
  ) : (
    <LoadingState label={t.moderation.loadingQueue} />
  );
}

function QueueSections({ queue: { submissions, reports, history } }: { queue: ModerationQueue }) {
  const t = useMessages();
  const router = useRouter();
  const openCase = (songId: string) => router.push(`/moderation/${songId}`);
  return (
    <>
      <Heading>{t.moderation.waiting}</Heading>
      {submissions.length === 0 && <Muted>{t.moderation.nothingWaiting}</Muted>}
      {submissions.map(({ song, version, kind, authorName }) => (
        <ListRow
          key={version.id}
          title={song.title}
          subtitle={t.moderation.submittedBy(t.moderation.submissionKinds[kind], authorName)}
          onPress={() => openCase(song.id)}
        />
      ))}
      <Heading>{t.moderation.openReports}</Heading>
      {reports.length === 0 && <Muted>{t.moderation.noReports}</Muted>}
      {reports.map(({ report, song, reporterName }) => (
        <ListRow
          key={report.id}
          title={song.title}
          subtitle={t.moderation.reasonBy(report.reason, reporterName)}
          onPress={() => openCase(song.id)}
        />
      ))}
      <Heading>{t.moderation.history}</Heading>
      {history.length === 0 && <Muted>{t.moderation.noHistory}</Muted>}
      {history.map((entry) => (
        <Panel key={entry.id}>
          <Strong>
            {t.auditActions[entry.action]} · {entry.songTitle}
          </Strong>
          <Body>{entry.note}</Body>
          <Muted>
            {entry.actorName} · {formatShortDate(entry.at, t)}
          </Muted>
        </Panel>
      ))}
    </>
  );
}

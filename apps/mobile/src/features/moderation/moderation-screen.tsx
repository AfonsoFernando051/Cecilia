import type { ModerationQueue } from '@missa/api-client';
import { useApiMode, useModerationQueue } from '@missa/app-core';
import { auditActionLabels } from '@missa/domain';
import { useRouter } from 'expo-router';
import { Badge } from '../../ui/badge';
import { ListRow, Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';
import { Body, Heading, Muted, Strong } from '../../ui/text';
import { ModeratorOnly } from './moderator-only';

const SUBMISSION_LABELS = { 'new-song': 'Cifra nova', 'new-version': 'Nova versão' } as const;

/** Fila de moderação: envios, denúncias e o registro das decisões (RF08, RF09, RF25). */
export function ModerationScreen() {
  const demo = useApiMode() === 'demo';
  return (
    <Screen title="Moderação" back>
      {demo && <Badge label="Moderação simulada" tone="mock" />}
      <ModeratorOnly>
        <Queue />
      </ModeratorOnly>
    </Screen>
  );
}

function Queue() {
  const queue = useModerationQueue();
  if (queue.data) return <QueueSections queue={queue.data} />;
  return queue.isError ? (
    <ErrorState error={queue.error} onRetry={() => void queue.refetch()} />
  ) : (
    <LoadingState label="Carregando a fila" />
  );
}

function QueueSections({ queue: { submissions, reports, history } }: { queue: ModerationQueue }) {
  const router = useRouter();
  const openCase = (songId: string) => router.push(`/moderation/${songId}`);
  return (
    <>
      <Heading>Aguardando análise</Heading>
      {submissions.length === 0 && <Muted>Nada aguardando análise.</Muted>}
      {submissions.map(({ song, version, kind, authorName }) => (
        <ListRow
          key={version.id}
          title={song.title}
          subtitle={`${SUBMISSION_LABELS[kind]} · enviada por ${authorName}`}
          onPress={() => openCase(song.id)}
        />
      ))}
      <Heading>Denúncias abertas</Heading>
      {reports.length === 0 && <Muted>Nenhuma denúncia aberta.</Muted>}
      {reports.map(({ report, song, reporterName }) => (
        <ListRow
          key={report.id}
          title={song.title}
          subtitle={`${report.reason} · por ${reporterName}`}
          onPress={() => openCase(song.id)}
        />
      ))}
      <Heading>Histórico</Heading>
      {history.length === 0 && <Muted>Nenhuma decisão registrada.</Muted>}
      {history.map((entry) => (
        <Panel key={entry.id}>
          <Strong>
            {auditActionLabels[entry.action]} · {entry.songTitle}
          </Strong>
          <Body>{entry.note}</Body>
          <Muted>
            {entry.actorName} · {new Date(entry.at).toLocaleDateString('pt-BR')}
          </Muted>
        </Panel>
      ))}
    </>
  );
}

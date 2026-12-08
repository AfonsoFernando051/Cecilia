'use client';

import { useApiMode, useModerationQueue } from '@missa/app-core';
import type { ModerationQueue } from '@missa/api-client';
import { auditActionLabels } from '@missa/domain';
import Link from 'next/link';
import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { ModeratorOnly } from './moderator-only';

const SUBMISSION_LABELS = { 'new-song': 'Cifra nova', 'new-version': 'Nova versão' } as const;
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/** Fila de moderação: envios, denúncias e o registro das decisões (RF08, RF09, RF25). */
export function ModerationScreen() {
  const demo = useApiMode() === 'demo';
  return (
    <>
      <PageHeader
        title="Moderação"
        {...(demo ? { description: <MockBadge label="Moderação simulada" /> } : {})}
      />
      <ModeratorOnly>
        <Queue />
      </ModeratorOnly>
    </>
  );
}

function Queue() {
  const queue = useModerationQueue();
  if (queue.isPending) return <LoadingState label="Carregando a fila" />;
  if (queue.isError) {
    return <ErrorState error={queue.error} onRetry={() => void queue.refetch()} />;
  }
  return <QueueSections queue={queue.data} />;
}

function QueueSections({ queue: { submissions, reports, history } }: { queue: ModerationQueue }) {
  return (
    <div className="grid max-w-3xl gap-8">
      <section className="grid gap-3" aria-labelledby="waiting-title">
        <h2 id="waiting-title">Aguardando análise</h2>
        {submissions.length === 0 ? (
          <p className="text-muted-foreground">Nada aguardando análise.</p>
        ) : (
          <ul aria-labelledby="waiting-title" className="panel divided px-4">
            {submissions.map(({ song, version, kind, authorName }) => (
              <li key={version.id} className="grid gap-0.5 py-3">
                <Link href={`/moderation/${song.id}`} className="font-semibold">
                  {song.title}
                </Link>
                <span className="text-sm text-muted-foreground">
                  {SUBMISSION_LABELS[kind]} · enviada por {authorName}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="grid gap-3" aria-labelledby="reports-title">
        <h2 id="reports-title">Denúncias abertas</h2>
        {reports.length === 0 ? (
          <p className="text-muted-foreground">Nenhuma denúncia aberta.</p>
        ) : (
          <ul aria-labelledby="reports-title" className="panel divided px-4">
            {reports.map(({ report, song, reporterName }) => (
              <li key={report.id} className="grid gap-0.5 py-3">
                <Link href={`/moderation/${song.id}`} className="font-semibold">
                  {song.title}
                </Link>
                <span>{report.reason}</span>
                <span className="text-sm text-muted-foreground">Denunciada por {reporterName}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="grid gap-3" aria-labelledby="history-title">
        <h2 id="history-title">Histórico</h2>
        {history.length === 0 ? (
          <p className="text-muted-foreground">Nenhuma decisão registrada.</p>
        ) : (
          <ul aria-labelledby="history-title" className="panel divided px-4">
            {history.map((entry) => (
              <li key={entry.id} className="grid gap-0.5 py-3">
                <span className="font-semibold">
                  {auditActionLabels[entry.action]} · {entry.songTitle}
                </span>
                {/* A nota de troca de links traz endereços longos, sem onde quebrar. */}
                <span className="[overflow-wrap:anywhere]">{entry.note}</span>
                <span className="text-sm text-muted-foreground">
                  {entry.actorName} · {dateTime.format(new Date(entry.at))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

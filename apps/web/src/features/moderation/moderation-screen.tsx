'use client';

import { useApiMode, useModerationQueue, useMessages, formatShortDateTime } from '@missa/app-core';
import type { ModerationQueue } from '@missa/api-client';

import Link from 'next/link';
import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { ModeratorOnly } from './moderator-only';
import { TemplateModerationSection } from './template-moderation';

/** Fila de moderação: envios, denúncias e o registro das decisões (RF08, RF09, RF25). */
export function ModerationScreen() {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  return (
    <>
      <PageHeader
        title={t.navigation.moderation}
        {...(demo ? { description: <MockBadge label={t.moderation.simulated} /> } : {})}
      />
      <ModeratorOnly>
        <div className="grid gap-8">
          <Queue />
          <TemplateModerationSection />
        </div>
      </ModeratorOnly>
    </>
  );
}

function Queue() {
  const t = useMessages();
  const queue = useModerationQueue();
  if (queue.isPending) return <LoadingState label={t.moderation.loadingQueue} />;
  if (queue.isError) {
    return <ErrorState error={queue.error} onRetry={() => void queue.refetch()} />;
  }
  return <QueueSections queue={queue.data} />;
}

function QueueSections({ queue: { submissions, reports, history } }: { queue: ModerationQueue }) {
  const t = useMessages();
  return (
    <div className="grid max-w-3xl gap-8">
      <section className="grid gap-3" aria-labelledby="waiting-title">
        <h2 id="waiting-title">{t.moderation.waiting}</h2>
        {submissions.length === 0 ? (
          <p className="text-muted-foreground">{t.moderation.nothingWaiting}</p>
        ) : (
          <ul aria-labelledby="waiting-title" className="panel divided px-4">
            {submissions.map(({ song, version, kind, authorName }) => (
              <li key={version.id} className="grid gap-0.5 py-3">
                <Link href={`/moderation/${song.id}`} className="font-semibold">
                  {song.title}
                </Link>
                <span className="text-sm text-muted-foreground">
                  {t.moderation.submittedBy(t.moderation.submissionKinds[kind], authorName)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="grid gap-3" aria-labelledby="reports-title">
        <h2 id="reports-title">{t.moderation.openReports}</h2>
        {reports.length === 0 ? (
          <p className="text-muted-foreground">{t.moderation.noReports}</p>
        ) : (
          <ul aria-labelledby="reports-title" className="panel divided px-4">
            {reports.map(({ report, song, reporterName }) => (
              <li key={report.id} className="grid gap-0.5 py-3">
                <Link href={`/moderation/${song.id}`} className="font-semibold">
                  {song.title}
                </Link>
                <span>{report.reason}</span>
                <span className="text-sm text-muted-foreground">
                  {t.moderation.reportedBy(reporterName)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="grid gap-3" aria-labelledby="history-title">
        <h2 id="history-title">{t.moderation.history}</h2>
        {history.length === 0 ? (
          <p className="text-muted-foreground">{t.moderation.noHistory}</p>
        ) : (
          <ul aria-labelledby="history-title" className="panel divided px-4">
            {history.map((entry) => (
              <li key={entry.id} className="grid gap-0.5 py-3">
                <span className="font-semibold">
                  {t.auditActions[entry.action]} · {entry.songTitle}
                </span>
                {/* A nota de troca de links traz endereços longos, sem onde quebrar. */}
                <span className="[overflow-wrap:anywhere]">{entry.note}</span>
                <span className="text-sm text-muted-foreground">
                  {entry.actorName} · {formatShortDateTime(entry.at, t)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

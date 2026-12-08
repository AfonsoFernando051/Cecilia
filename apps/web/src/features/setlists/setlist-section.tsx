'use client';

import type { EventType } from '@missa/domain';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { useFeatures, useLiturgicalDay, useSetlistEditor, useMessages } from '@missa/app-core';
import { PublishedSetlist } from './published-setlist';
import { SetlistEditor } from './setlist-editor';

interface SetlistSectionProps {
  readonly eventId: string;
  readonly eventType: EventType;
  /** Data local do evento (AAAA-MM-DD). */
  readonly date: string;
  /** O evento é de um espaço pessoal (ADR-028). */
  readonly alone?: boolean;
}

/** Repertório do evento: edição para quem tem permissão, leitura da publicação para os demais. */
export function SetlistSection({ eventId, eventType, date, alone = false }: SetlistSectionProps) {
  const t = useMessages();
  const editor = useSetlistEditor(eventId);
  const day = useLiturgicalDay(useFeatures().liturgy ? date : null);
  const { query, server } = editor;

  return (
    <section className="grid gap-4" aria-labelledby="setlist-title">
      <h2 id="setlist-title">{t.setlist.title}</h2>
      {query.isPending && <LoadingState label={t.setlist.loading} />}
      {!server && query.isError && (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      )}
      {server?.canEdit && (
        <SetlistEditor
          editor={editor}
          eventType={eventType}
          date={date}
          day={day.data ?? null}
          alone={alone}
        />
      )}
      {server && !server.canEdit && server.published && (
        <>
          <span className="badge badge-success justify-self-start">
            {t.setlist.publishedRevision(server.published.number)}
          </span>
          <PublishedSetlist revision={server.published} />
        </>
      )}
      {server && !server.canEdit && !server.published && (
        <EmptyState title={t.setlist.awaitingTitle} message={t.setlist.awaitingMessage} />
      )}
    </section>
  );
}

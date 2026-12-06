'use client';

import type { EventType } from '@missa/domain';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { useFeatures, useLiturgicalDay, useSetlistEditor } from '@missa/app-core';
import { PublishedSetlist } from './published-setlist';
import { SetlistEditor } from './setlist-editor';

interface SetlistSectionProps {
  readonly eventId: string;
  readonly eventType: EventType;
  /** Data local do evento (AAAA-MM-DD). */
  readonly date: string;
}

/** Repertório do evento: edição para quem tem permissão, leitura da publicação para os demais. */
export function SetlistSection({ eventId, eventType, date }: SetlistSectionProps) {
  const editor = useSetlistEditor(eventId);
  const day = useLiturgicalDay(useFeatures().liturgy ? date : null);
  const { query, server } = editor;

  return (
    <section className="grid gap-4" aria-labelledby="setlist-title">
      <h2 id="setlist-title">Repertório</h2>
      {query.isPending && <LoadingState label="Carregando repertório" />}
      {!server && query.isError && (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      )}
      {server?.canEdit && (
        <SetlistEditor editor={editor} eventType={eventType} date={date} day={day.data ?? null} />
      )}
      {server && !server.canEdit && server.published && (
        <>
          <span className="badge badge-success justify-self-start">
            Publicado: revisão {server.published.number}
          </span>
          <PublishedSetlist revision={server.published} />
        </>
      )}
      {server && !server.canEdit && !server.published && (
        <EmptyState
          title="Repertório ainda não publicado"
          message="Quando a coordenação publicar, ele aparece aqui."
        />
      )}
    </section>
  );
}

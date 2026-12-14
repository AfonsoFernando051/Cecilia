'use client';

import { eventAcceptsPlaylist, followsLiturgicalCalendar, type EventType } from '@missa/domain';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import {
  useApplyPlaylist,
  useFeatures,
  useLiturgicalDay,
  useSetlistEditor,
  useMessages,
  useSetlistPdfExport,
} from '@missa/app-core';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { PublishedSetlist } from './published-setlist';
import { SetlistEditor } from './setlist-editor';
import { SetlistPlaylistReuse } from './setlist-playlist-reuse';
import { SetlistReuse } from './setlist-reuse';

interface SetlistSectionProps {
  readonly eventId: string;
  readonly eventType: EventType;
  readonly reuseMinistryId?: string;
  /** Data local do evento (AAAA-MM-DD). */
  readonly date: string;
  /** O evento é de um espaço pessoal (ADR-028). */
  readonly alone?: boolean;
  /** Playlist com que o evento foi criado; as músicas entram no rascunho uma vez (BR34). */
  readonly playlistId?: string;
}

/** Repertório do evento: edição para quem tem permissão, leitura da publicação para os demais. */
export function SetlistSection({
  eventId,
  eventType,
  date,
  reuseMinistryId,
  alone = false,
  playlistId,
}: SetlistSectionProps) {
  const t = useMessages();
  const editor = useSetlistEditor(eventId);
  // O dia só decide os momentos da missa; os outros eventos não o consultam (BR32).
  const day = useLiturgicalDay(
    useFeatures().liturgy && followsLiturgicalCalendar(eventType) ? date : null,
  );
  const { query, server } = editor;
  const pdf = useSetlistPdfExport(server);
  const applied = useApplyPlaylist(editor, eventType, playlistId);

  return (
    <section className="grid gap-4" aria-labelledby="setlist-title">
      <h2 id="setlist-title">{t.setlist.title}</h2>
      {pdf && (
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-2">
            {pdf.actions.map(({ source, label }) => (
              <Dialog key={source}>
                <DialogTrigger asChild>
                  <Button
                    variant="outline"
                    disabled={pdf.offline || pdf.pending !== null || editor.pending}
                  >
                    {pdf.pending === source ? t.setlist.exportingPdf : label}
                  </Button>
                </DialogTrigger>
                <DialogContent aria-describedby={undefined}>
                  <DialogTitle className="text-xl">{t.setlist.exportPdfFormat}</DialogTitle>
                  <div className="flex flex-wrap gap-2">
                    <DialogClose asChild>
                      <Button onClick={() => void pdf.run(source, 'chords')}>
                        {t.setlist.exportPdfWithChords}
                      </Button>
                    </DialogClose>
                    <DialogClose asChild>
                      <Button variant="outline" onClick={() => void pdf.run(source, 'lyrics')}>
                        {t.setlist.exportPdfLyricsOnly}
                      </Button>
                    </DialogClose>
                    <DialogClose asChild>
                      <Button variant="outline">{t.common.cancel}</Button>
                    </DialogClose>
                  </div>
                </DialogContent>
              </Dialog>
            ))}
          </div>
          {pdf.offline && <p>{t.setlist.exportPdfOffline}</p>}
          {pdf.error && <p role="alert">{pdf.error}</p>}
        </div>
      )}
      {query.isPending && <LoadingState label={t.setlist.loading} />}
      {!server && query.isError && (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      )}
      {reuseMinistryId && editor.canReuse && (
        <SetlistReuse
          ministryId={reuseMinistryId}
          eventId={eventId}
          eventType={eventType}
          editor={editor}
        />
      )}
      {editor.canReuse && eventAcceptsPlaylist(eventType) && (
        <SetlistPlaylistReuse editor={editor} />
      )}
      {applied.refused && editor.canReuse && (
        <p role="status" className="notice notice-warning">
          {t.playlists.eventForm.typeNotice}
        </p>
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

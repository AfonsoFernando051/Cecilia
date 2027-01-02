'use client';

import type {
  SetlistExportContent,
  SetlistExportFile,
  SetlistExportSource,
} from '@missa/api-client';
import { eventAcceptsPlaylist, followsLiturgicalCalendar, type EventType } from '@missa/domain';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import {
  type SetlistEditorController,
  useApplyEventSetlist,
  useApplyPlaylist,
  useApplySharedSetlist,
  useFeatures,
  useLiturgicalDay,
  useSetlistEditor,
  useMessages,
  useSetlistExport,
} from '@missa/app-core';
import { ChevronDown, CircleCheck, FileDown } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { ActionMenu, ActionMenuItem } from '../../components/action-menu';
import { Button } from '../../components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '../../components/ui/dialog';
import { PublishedSetlist } from './published-setlist';
import { SongNavigationProvider } from './song-navigation';
import { SetlistEditor } from './setlist-editor';
import { SetlistPlaylistReuse } from './setlist-playlist-reuse';
import { SetlistSharedReuse } from './setlist-shared-reuse';
import { SetlistReuse } from './setlist-reuse';

interface SetlistSectionProps {
  readonly eventId: string;
  /** O repertório é o de todas as datas do evento; sem outras, o id é o do próprio evento (BR39). */
  readonly setlistId?: string;
  /** Há outra data com este repertório: avisa que ele é um só. */
  readonly shared?: boolean;
  /** Avisa quando passa a haver, ou deixa de haver, edição não salva. */
  readonly onUnsavedChange?: (unsaved: boolean) => void;
  readonly eventType: EventType;
  readonly reuseMinistryId?: string;
  /** Data local do evento (AAAA-MM-DD). */
  readonly date: string;
  /** O evento é de um espaço pessoal (ADR-028). */
  readonly alone?: boolean;
  /** Playlist com que o evento foi criado; as músicas entram no rascunho uma vez (BR34). */
  readonly playlistId?: string;
  /** Link de repertório com que o evento foi criado; entra no rascunho uma vez (BR40). */
  readonly sharedCode?: string;
  /** Evento de que este é a cópia; o repertório dele entra no rascunho uma vez (BR61). */
  readonly sourceEventId?: string;
}

/** Publicado ou não, e se o rascunho já mudou depois da publicação. */
function PublicationStatus({ editor }: { editor: SetlistEditorController }) {
  const t = useMessages();
  const published = editor.server?.published;
  const outdated = editor.server?.canEdit && editor.publicationOutdated && published;
  return (
    <div className="flex flex-wrap gap-2">
      <span className={published ? 'badge badge-success gap-1' : 'badge'}>
        {published && <CircleCheck aria-hidden className="size-3.5" />}
        {published ? t.setlist.publishedRevision(published.number) : t.setlist.notPublished}
      </span>
      {outdated && <span className="badge badge-warning">{t.setlist.unpublishedChanges}</span>}
    </div>
  );
}

type SetlistExportController = NonNullable<ReturnType<typeof useSetlistExport>>;

/** Um só botão "Exportar": as fontes (rascunho, publicado) e depois o arquivo e o conteúdo. */
function SetlistFileExport({
  exporter,
  busy,
}: {
  exporter: SetlistExportController;
  busy: boolean;
}) {
  const t = useMessages();
  const [source, setSource] = useState<SetlistExportSource | null>(null);
  const run = (file: SetlistExportFile, content: SetlistExportContent) => {
    if (source) void exporter.run(file, source, content);
    setSource(null);
  };
  return (
    <>
      <ActionMenu
        label={t.setlist.export}
        variant="outline"
        disabled={exporter.offline || exporter.pending || busy}
        trigger={
          <>
            <FileDown aria-hidden className="size-4" />
            {exporter.pending ? t.setlist.exporting : t.setlist.exportShort}
            <ChevronDown aria-hidden className="size-4" />
          </>
        }
      >
        {exporter.actions.map(({ source: option, label }) => (
          <ActionMenuItem key={option} onSelect={() => setSource(option)}>
            {label}
          </ActionMenuItem>
        ))}
      </ActionMenu>
      <Dialog open={source !== null} onOpenChange={(open) => !open && setSource(null)}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle className="text-xl">{t.setlist.exportFile}</DialogTitle>
          <FileChoice
            name={t.setlist.exportPdf}
            hint={t.setlist.exportPdfHint}
            onChoose={(content) => run('pdf', content)}
          />
          <FileChoice
            name={t.setlist.exportSlides}
            hint={t.setlist.exportSlidesHint}
            onChoose={(content) => run('pptx', content)}
          />
          <div className="flex justify-end">
            <DialogClose asChild>
              <Button variant="outline">{t.common.cancel}</Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Um arquivo e os dois conteúdos dele; o grupo dá nome aos botões para o leitor de tela. */
function FileChoice({
  name,
  hint,
  onChoose,
}: {
  name: string;
  hint: string;
  onChoose: (content: SetlistExportContent) => void;
}) {
  const t = useMessages();
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="grid gap-2">
      <div>
        <h3 id={id} className="text-base font-semibold">
          {name}
        </h3>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => onChoose('chords')}>{t.setlist.exportWithChords}</Button>
        <Button variant="outline" onClick={() => onChoose('lyrics')}>
          {t.setlist.exportLyricsOnly}
        </Button>
      </div>
    </div>
  );
}

/** Repertório do evento: edição para quem tem permissão, leitura da publicação para os demais. */
export function SetlistSection({
  eventId,
  setlistId = eventId,
  shared = false,
  onUnsavedChange,
  eventType,
  date,
  reuseMinistryId,
  alone = false,
  playlistId,
  sharedCode,
  sourceEventId,
}: SetlistSectionProps) {
  const t = useMessages();
  const editor = useSetlistEditor(setlistId);
  const { isDirty } = editor;
  useEffect(() => onUnsavedChange?.(isDirty), [isDirty, onUnsavedChange]);
  // O dia só decide os momentos da missa; os outros eventos não o consultam (BR32).
  const day = useLiturgicalDay(
    useFeatures().liturgy && followsLiturgicalCalendar(eventType) ? date : null,
  );
  const { query, server } = editor;
  const exporter = useSetlistExport(eventId, server);
  const applied = useApplyPlaylist(editor, eventType, playlistId);
  useApplySharedSetlist(editor, eventType, sharedCode);
  useApplyEventSetlist(editor, eventType, sourceEventId);

  return (
    <SongNavigationProvider
      published={server?.published ?? null}
      setlistId={setlistId}
      eventId={eventId}
      unsaved={isDirty}
    >
      <section className="grid gap-4" aria-labelledby="setlist-title">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 id="setlist-title">{t.setlist.title}</h2>
          {server && <PublicationStatus editor={editor} />}
          {exporter && (
            <div className="ms-auto">
              <SetlistFileExport exporter={exporter} busy={editor.pending} />
            </div>
          )}
        </div>
        {shared && server && (
          <p className="text-sm text-muted-foreground">
            {t.events.dates.sharedSetlist}
            {server.canEdit && ` ${t.events.dates.sharedSetlistEditing}`}
          </p>
        )}
        {exporter?.offline && <p>{t.setlist.exportOffline}</p>}
        {exporter?.error && <p role="alert">{exporter.error}</p>}
        {query.isPending && <LoadingState label={t.setlist.loading} />}
        {!server && query.isError && (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        )}
        {reuseMinistryId && editor.canReuse && (
          <SetlistReuse
            ministryId={reuseMinistryId}
            setlistId={setlistId}
            eventType={eventType}
            editor={editor}
          />
        )}
        {editor.canReuse && eventAcceptsPlaylist(eventType) && (
          <SetlistPlaylistReuse editor={editor} />
        )}
        {editor.canReuse && <SetlistSharedReuse editor={editor} eventType={eventType} />}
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
          <PublishedSetlist revision={server.published} eventType={eventType} />
        )}
        {server && !server.canEdit && !server.published && (
          <EmptyState title={t.setlist.awaitingTitle} message={t.setlist.awaitingMessage} />
        )}
      </section>
    </SongNavigationProvider>
  );
}

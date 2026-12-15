import {
  useApplyPlaylist,
  useApplySharedSetlist,
  useFeatures,
  useLiturgicalDay,
  useSetlistEditor,
  useMessages,
  useSetlistPdfExport,
} from '@missa/app-core';
import { eventAcceptsPlaylist, followsLiturgicalCalendar, type EventType } from '@missa/domain';
import { useEffect } from 'react';
import { Alert, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Badge } from '../../ui/badge';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';
import { PublishedSetlist } from './published-setlist';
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
}

/** Repertório do evento: edição para quem tem permissão, publicação para os demais. */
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
}: SetlistSectionProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const editor = useSetlistEditor(setlistId);
  const { isDirty } = editor;
  useEffect(() => onUnsavedChange?.(isDirty), [isDirty, onUnsavedChange]);
  // O dia só decide os momentos da missa; os outros eventos não o consultam (BR32).
  const day = useLiturgicalDay(
    useFeatures().liturgy && followsLiturgicalCalendar(eventType) ? date : null,
  );
  const { query, server } = editor;
  const pdf = useSetlistPdfExport(eventId, server);
  const applied = useApplyPlaylist(editor, eventType, playlistId);
  useApplySharedSetlist(editor, eventType, sharedCode);

  return (
    <View style={{ gap: spacing[3] }}>
      <Heading>{t.setlist.title}</Heading>
      {shared && server && (
        <Muted>
          {t.events.dates.sharedSetlist}
          {server.canEdit && ` ${t.events.dates.sharedSetlistEditing}`}
        </Muted>
      )}
      {pdf && (
        <View style={{ gap: spacing[2] }}>
          {pdf.actions.map(({ source, label }) => (
            <Button
              key={source}
              variant="outline"
              label={pdf.pending === source ? t.setlist.exportingPdf : label}
              disabled={pdf.offline || pdf.pending !== null || editor.pending}
              onPress={() =>
                Alert.alert(t.setlist.exportPdfFormat, undefined, [
                  { text: t.common.cancel, style: 'cancel' },
                  {
                    text: t.setlist.exportPdfLyricsOnly,
                    onPress: () => void pdf.run(source, 'lyrics'),
                  },
                  {
                    text: t.setlist.exportPdfWithChords,
                    onPress: () => void pdf.run(source, 'chords'),
                  },
                ])
              }
            />
          ))}
          {pdf.offline && <Muted>{t.setlist.exportPdfOffline}</Muted>}
          {pdf.error && <Muted accessibilityRole="alert">{pdf.error}</Muted>}
        </View>
      )}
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
        <Muted accessibilityRole="alert">{t.playlists.eventForm.typeNotice}</Muted>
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
          <Badge label={t.setlist.publishedRevision(server.published.number)} tone="success" />
          <PublishedSetlist revision={server.published} />
        </>
      )}
      {server && !server.canEdit && !server.published && (
        <EmptyState title={t.setlist.awaitingTitle} message={t.setlist.awaitingMessage} />
      )}
    </View>
  );
}

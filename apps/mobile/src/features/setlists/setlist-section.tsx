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
import type { SetlistExportFile, SetlistExportSource } from '@missa/api-client';
import { eventAcceptsPlaylist, followsLiturgicalCalendar, type EventType } from '@missa/domain';
import { FileDown } from 'lucide-react-native';
import { useEffect } from 'react';
import { Alert, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { ActionSheetButton } from '../../ui/action-sheet';
import { Badge } from '../../ui/badge';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';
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
  const { spacing } = useTheme();
  const published = editor.server?.published;
  const outdated = editor.server?.canEdit && editor.publicationOutdated && published;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
      <Badge
        tone={published ? 'success' : 'neutral'}
        label={published ? t.setlist.publishedRevision(published.number) : t.setlist.notPublished}
      />
      {outdated && <Badge label={t.setlist.unpublishedChanges} tone="warning" />}
    </View>
  );
}

type SetlistExportController = NonNullable<ReturnType<typeof useSetlistExport>>;

/**
 * Um só botão "Exportar": a fonte na folha, depois o arquivo e o conteúdo. O alerta do Android
 * mostra no máximo três botões, por isso são duas perguntas (ADR-045).
 */
function SetlistFileExport({
  exporter,
  busy,
}: {
  exporter: SetlistExportController;
  busy: boolean;
}) {
  const t = useMessages();
  const { spacing } = useTheme();
  const files: { file: SetlistExportFile; name: string }[] = [
    { file: 'pptx', name: t.setlist.exportSlides },
    { file: 'pdf', name: t.setlist.exportPdf },
  ];
  const chooseContent = (source: SetlistExportSource, file: SetlistExportFile, name: string) =>
    Alert.alert(t.setlist.exportContent(name), undefined, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.setlist.exportLyricsOnly,
        onPress: () => void exporter.run(file, source, 'lyrics'),
      },
      {
        text: t.setlist.exportWithChords,
        onPress: () => void exporter.run(file, source, 'chords'),
      },
    ]);
  return (
    <View style={{ gap: spacing[1] }}>
      <View style={{ alignSelf: 'flex-start' }}>
        <ActionSheetButton
          label={t.setlist.export}
          shortLabel={exporter.pending ? t.setlist.exporting : t.setlist.exportShort}
          icon={FileDown}
          disabled={exporter.offline || exporter.pending || busy}
          actions={exporter.actions.map(({ source, label }) => ({
            label,
            icon: FileDown,
            onSelect: () =>
              Alert.alert(t.setlist.exportFile, undefined, [
                { text: t.common.cancel, style: 'cancel' },
                ...files.map(({ file, name }) => ({
                  text: name,
                  onPress: () => chooseContent(source, file, name),
                })),
              ]),
          }))}
        />
      </View>
      {exporter.offline && <Muted>{t.setlist.exportOffline}</Muted>}
      {exporter.error && <Muted accessibilityRole="alert">{exporter.error}</Muted>}
    </View>
  );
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
  sourceEventId,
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
  const exporter = useSetlistExport(eventId, server);
  const applied = useApplyPlaylist(editor, eventType, playlistId);
  useApplySharedSetlist(editor, eventType, sharedCode);
  useApplyEventSetlist(editor, eventType, sourceEventId);

  return (
    <SongNavigationProvider published={server?.published ?? null} setlistId={setlistId}>
      <View style={{ gap: spacing[3] }}>
        <View
          style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2] }}
        >
          <Heading>{t.setlist.title}</Heading>
          {server && <PublicationStatus editor={editor} />}
        </View>
        {exporter && <SetlistFileExport exporter={exporter} busy={editor.pending} />}
        {shared && server && (
          <Muted>
            {t.events.dates.sharedSetlist}
            {server.canEdit && ` ${t.events.dates.sharedSetlistEditing}`}
          </Muted>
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
          <PublishedSetlist revision={server.published} eventType={eventType} />
        )}
        {server && !server.canEdit && !server.published && (
          <EmptyState title={t.setlist.awaitingTitle} message={t.setlist.awaitingMessage} />
        )}
      </View>
    </SongNavigationProvider>
  );
}

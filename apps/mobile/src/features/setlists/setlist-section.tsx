import { useFeatures, useLiturgicalDay, useSetlistEditor, useMessages } from '@missa/app-core';
import type { EventType } from '@missa/domain';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Heading } from '../../ui/text';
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

/** Repertório do evento: edição para quem tem permissão, publicação para os demais. */
export function SetlistSection({ eventId, eventType, date, alone = false }: SetlistSectionProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const editor = useSetlistEditor(eventId);
  const day = useLiturgicalDay(useFeatures().liturgy ? date : null);
  const { query, server } = editor;

  return (
    <View style={{ gap: spacing[3] }}>
      <Heading>{t.setlist.title}</Heading>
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

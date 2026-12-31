'use client';

import {
  queryKeys,
  setlistFileTypes,
  type SetlistExportContent,
  type SetlistExportFile,
  type SetlistExportSource,
  type SetlistState,
} from '@missa/api-client';
import { hasSavedSetlistDraft } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useApi, useMessages, useSaveFile } from '../platform/services';
import { useIsOnline } from '../platform/use-is-online';
import { setlistFileName } from './setlist-file-name';

/**
 * O repertório em arquivo, PDF ou PowerPoint (ADR-045), com o dia da data aberta: `server` pode
 * ter sido lido por outra data do mesmo evento, que divide o repertório com ela (BR39).
 */
export function useSetlistExport(eventId: string, server: SetlistState | undefined) {
  const { events, setlists } = useApi();
  const queryClient = useQueryClient();
  const saveFile = useSaveFile();
  const t = useMessages();
  const online = useIsOnline();
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!server || !setlists.exportFile || !saveFile) return null;
  const actions: { source: SetlistExportSource; label: string }[] = [];
  if (server.canEdit && hasSavedSetlistDraft(server.draft, server.draftVersion)) {
    actions.push({ source: 'draft', label: t.setlist.exportDraft });
  }
  if (server.published) {
    actions.push({ source: 'published', label: t.setlist.exportPublished });
  }
  if (actions.length === 0) return null;

  return {
    actions,
    pending,
    offline: !online,
    error: failed && t.setlist.exportError,
    async run(file: SetlistExportFile, source: SetlistExportSource, content: SetlistExportContent) {
      if (!online || lock.current || !setlists.exportFile) return;
      lock.current = true;
      setPending(true);
      setFailed(false);
      try {
        const bytes = await setlists.exportFile(eventId, file, source, content);
        // A tela do evento já o leu; só busca de novo se ele não estiver guardado.
        const event = await queryClient.ensureQueryData({
          queryKey: queryKeys.event(eventId),
          queryFn: () => events.get(eventId),
        });
        const filename = setlistFileName(event, { file, source, content }, t);
        await saveFile(bytes, filename, setlistFileTypes[file]);
      } catch {
        setFailed(true);
      } finally {
        lock.current = false;
        setPending(false);
      }
    },
  };
}

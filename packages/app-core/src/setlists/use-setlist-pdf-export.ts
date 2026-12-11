'use client';

import type { SetlistPdfFormat, SetlistPdfSource, SetlistState } from '@missa/api-client';
import { hasSavedSetlistDraft } from '@missa/domain';
import { useRef, useState } from 'react';
import { useApi, useMessages, useSavePdf } from '../platform/services';
import { useIsOnline } from '../platform/use-is-online';

export function useSetlistPdfExport(server: SetlistState | undefined) {
  const { setlists } = useApi();
  const savePdf = useSavePdf();
  const t = useMessages();
  const online = useIsOnline();
  const lock = useRef(false);
  const [pending, setPending] = useState<SetlistPdfSource | null>(null);
  const [failed, setFailed] = useState(false);

  if (!server || !setlists.exportPdf || !savePdf) return null;
  const { eventId } = server;
  const actions: { source: SetlistPdfSource; label: string }[] = [];
  if (server.canEdit && hasSavedSetlistDraft(server.draft, server.draftVersion)) {
    actions.push({ source: 'draft', label: t.setlist.exportDraftPdf });
  }
  if (server.published) {
    actions.push({ source: 'published', label: t.setlist.exportPublishedPdf });
  }
  if (actions.length === 0) return null;

  return {
    actions,
    pending,
    offline: !online,
    error: failed && t.setlist.exportPdfError,
    async run(source: SetlistPdfSource, format: SetlistPdfFormat) {
      if (!online || lock.current || !setlists.exportPdf) return;
      lock.current = true;
      setPending(source);
      setFailed(false);
      try {
        const file = await setlists.exportPdf(eventId, source, format);
        const version = source === 'draft' ? 'rascunho' : 'publicado';
        const suffix = format === 'lyrics' ? '-letra' : '';
        await savePdf(file, `cecilia-repertorio-${eventId}-${version}${suffix}.pdf`);
      } catch {
        setFailed(true);
      } finally {
        lock.current = false;
        setPending(null);
      }
    },
  };
}

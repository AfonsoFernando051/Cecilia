'use client';

import { describeCopyNotice, useDownloads, useMessages } from '@missa/app-core';
import { TriangleAlert } from 'lucide-react';
import { Button } from '../../components/ui/button';

/**
 * Avisa de uma cópia que o servidor mandou apagar do aparelho (BR12): o acesso foi retirado ou
 * uma música saiu do repertório. Fica acima de qualquer tela, inclusive a das cópias sem rede.
 */
export function CopyNotices() {
  const t = useMessages();
  const { notices, dismissNotice } = useDownloads();
  if (notices.length === 0) return null;
  return (
    <section aria-label={t.downloads.noticesRegion} className="frame grid gap-3 pt-4">
      {notices.map((notice) => (
        <div key={notice.eventId} role="alert" className="notice notice-warning">
          <p className="flex items-start gap-2">
            <TriangleAlert aria-hidden size={18} className="mt-0.5 shrink-0" />
            {describeCopyNotice(notice, t)}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => dismissNotice(notice.eventId)}
          >
            {t.downloads.understood}
          </Button>
        </div>
      ))}
    </section>
  );
}

'use client';

import { useManualDownload, useMessages } from '@missa/app-core';
import { Download } from 'lucide-react';
import { Button } from '../../components/ui/button';

export function ManualDownload() {
  const t = useMessages().manual;
  const download = useManualDownload();
  if (!download) return null;
  const { pending, offline, failed, run } = download;
  return (
    <div className="grid justify-items-start gap-2">
      <Button disabled={pending || offline} onClick={() => void run()}>
        <Download aria-hidden="true" />
        {pending ? t.downloading : t.download}
      </Button>
      {offline && <p className="text-sm text-muted-foreground">{t.downloadOffline}</p>}
      {failed && (
        <p role="alert" className="notice notice-danger">
          {t.downloadFailed}
        </p>
      )}
    </div>
  );
}

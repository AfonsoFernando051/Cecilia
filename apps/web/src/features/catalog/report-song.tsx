'use client';

import { useSongReport, useMessages } from '@missa/app-core';
import { useState, type FormEvent } from 'react';
import { ErrorState, StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';

/** Denúncia de uma música publicada (RF09). */
export function ReportSong({ songId, reported }: { songId: string; reported: boolean }) {
  const t = useMessages();
  const report = useSongReport(songId);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');

  if (reported) {
    return <StatusMessage>{t.report.sent}</StatusMessage>;
  }
  if (!open) {
    return (
      <Button variant="ghost" className="justify-self-start" onClick={() => setOpen(true)}>
        {t.report.open}
      </Button>
    );
  }
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void report.send(reason);
  };
  return (
    <form className="grid max-w-xl gap-3" onSubmit={onSubmit} noValidate>
      <TextField
        label={t.report.reason}
        hint={t.report.reasonHint}
        value={reason}
        onChange={(e) => setReason(e.currentTarget.value)}
        error={report.error}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="outline" disabled={report.pending}>
          {t.report.send}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          {t.report.giveUp}
        </Button>
      </div>
      {report.failure !== null && <ErrorState error={report.failure} />}
    </form>
  );
}

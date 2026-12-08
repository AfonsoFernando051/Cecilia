import { useSongReport, useMessages } from '@missa/app-core';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { ErrorState, StatusMessage } from '../../ui/states';
import { TextField } from '../../ui/text-field';

/** Denúncia de uma música publicada (RF09). */
export function ReportSong({ songId, reported }: { songId: string; reported: boolean }) {
  const t = useMessages();
  const report = useSongReport(songId);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');

  if (reported) return <StatusMessage>{t.report.sent}</StatusMessage>;
  if (!open) {
    return <Button label={t.report.open} variant="ghost" onPress={() => setOpen(true)} />;
  }
  return (
    <>
      <TextField
        label={t.report.reason}
        hint={t.report.reasonHint}
        value={reason}
        onChangeText={setReason}
        error={report.error}
      />
      <Button
        label={t.report.send}
        variant="outline"
        disabled={report.pending}
        onPress={() => void report.send(reason)}
      />
      <Button label={t.report.giveUp} variant="ghost" onPress={() => setOpen(false)} />
      {report.failure !== null && <ErrorState error={report.failure} />}
    </>
  );
}

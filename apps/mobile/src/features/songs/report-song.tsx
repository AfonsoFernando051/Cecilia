import { useSongReport } from '@missa/app-core';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { ErrorState, StatusMessage } from '../../ui/states';
import { TextField } from '../../ui/text-field';

/** Denúncia de uma música publicada (RF09). */
export function ReportSong({ songId, reported }: { songId: string; reported: boolean }) {
  const report = useSongReport(songId);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');

  if (reported) return <StatusMessage>Denúncia enviada. A moderação vai analisar.</StatusMessage>;
  if (!open) {
    return <Button label="Denunciar música" variant="ghost" onPress={() => setOpen(true)} />;
  }
  return (
    <>
      <TextField
        label="Motivo da denúncia"
        hint="Ex.: falta de autorização ou conteúdo impróprio."
        value={reason}
        onChangeText={setReason}
        error={report.error}
      />
      <Button
        label="Enviar denúncia"
        variant="outline"
        disabled={report.pending}
        onPress={() => void report.send(reason)}
      />
      <Button label="Desistir" variant="ghost" onPress={() => setOpen(false)} />
      {report.failure !== null && <ErrorState error={report.failure} />}
    </>
  );
}

'use client';

import { useSongReport } from '@missa/app-core';
import { useState, type FormEvent } from 'react';
import { ErrorState, StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';

/** Denúncia de uma música publicada (RF09). */
export function ReportSong({ songId, reported }: { songId: string; reported: boolean }) {
  const report = useSongReport(songId);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');

  if (reported) {
    return <StatusMessage>Denúncia enviada. A moderação vai analisar.</StatusMessage>;
  }
  if (!open) {
    return (
      <Button variant="ghost" className="justify-self-start" onClick={() => setOpen(true)}>
        Denunciar música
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
        label="Motivo da denúncia"
        hint="Ex.: falta de autorização ou conteúdo impróprio."
        value={reason}
        onChange={(e) => setReason(e.currentTarget.value)}
        error={report.error}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="outline" disabled={report.pending}>
          Enviar denúncia
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Desistir
        </Button>
      </div>
      {report.failure !== null && <ErrorState error={report.failure} />}
    </form>
  );
}

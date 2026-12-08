'use client';

import { useChordSheetImport, type ImportedChordSheet, useMessages } from '@missa/app-core';
import { FileUp } from 'lucide-react';
import { useId, type ChangeEvent } from 'react';
import { Button, buttonVariants } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { readPdfText } from './read-pdf-text';

interface PdfImportProps {
  readonly onImport: (sheet: ImportedChordSheet) => void;
  /** Volta ao texto de antes da importação; `null` quando não há o que desfazer. */
  readonly onUndo: (() => void) | null;
}

/**
 * Importa para o editor a cifra de um PDF com texto. O arquivo é lido no navegador e
 * não é enviado: só a cifra convertida segue, depois de conferida, para moderação.
 */
export function PdfImport({ onImport, onUndo }: PdfImportProps) {
  const t = useMessages();
  const { state, importPdf, dismiss } = useChordSheetImport();
  const hintId = useId();
  const reading = state.status === 'reading';

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Limpa a escolha para o mesmo arquivo poder ser importado de novo.
    input.value = '';
    if (!file) return;
    const sheet = await importPdf(file, () => readPdfText(file));
    if (sheet) onImport(sheet);
  };

  const undo = (restore: () => void) => {
    restore();
    dismiss();
  };

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {/* O rótulo é o botão visível; o campo de arquivo continua focável pelo teclado. */}
        <label
          className={cn(
            buttonVariants({ variant: 'outline', size: 'sm' }),
            'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background',
            reading && 'pointer-events-none opacity-60',
          )}
        >
          <FileUp aria-hidden size={18} strokeWidth={1.75} />
          {t.sheetImport.button}
          <input
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            disabled={reading}
            aria-describedby={hintId}
            onChange={(event) => void choose(event)}
          />
        </label>
        <span id={hintId} className="field-hint">
          {t.sheetImport.hint}
        </span>
      </div>
      {reading && (
        <p role="status" aria-busy="true" className="field-hint">
          {t.sheetImport.reading}
        </p>
      )}
      {state.status === 'imported' && (
        <div
          role="status"
          className={cn('notice grid justify-items-start gap-2', state.warning && 'notice-warning')}
        >
          <p>{state.message}</p>
          {onUndo && (
            <Button variant="outline" size="sm" onClick={() => undo(onUndo)}>
              {t.sheetImport.undo}
            </Button>
          )}
        </div>
      )}
      {state.status === 'failed' && (
        <p role="alert" className="notice notice-danger">
          {state.message}
        </p>
      )}
    </div>
  );
}

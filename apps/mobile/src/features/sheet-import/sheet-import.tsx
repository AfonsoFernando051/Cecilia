import {
  PdfReadError,
  sheetFileKind,
  useChordSheetImport,
  type ImportedChordSheet,
  useMessages,
} from '@missa/app-core';
import type { PdfReadResult, TextRun } from '@missa/chords';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { memo, useState } from 'react';
import { View } from 'react-native';
import { Button } from '../../ui/button';
import { AlertMessage, StatusMessage } from '../../ui/states';
import { Muted } from '../../ui/text';
import PdfTextReader from './pdf-text-reader';

/** Se a WebView não responder, a importação falha em vez de ficar "lendo" para sempre. */
const READ_TIMEOUT_MS = 30_000;

/**
 * O Expo reenvia as props à WebView a cada renderização, e o arquivo vai nelas: sem isto,
 * cada tecla digitada durante a leitura o mandaria de novo.
 */
const HiddenReader = memo(PdfTextReader);
const HIDDEN_SIZE = { style: { width: 1, height: 1 } };

interface Reading {
  readonly base64: string;
  readonly finish: (result: PdfReadResult) => Promise<void>;
}

interface SheetImportProps {
  readonly onImport: (sheet: ImportedChordSheet) => void;
  /** Volta ao texto de antes da importação; `null` quando não há o que desfazer. */
  readonly onUndo: (() => void) | null;
}

/** O seletor copia o arquivo para o cache; a cópia não precisa ficar depois da leitura. */
function discard(file: File) {
  try {
    file.delete();
  } catch {
    // O sistema também limpa o cache; não há o que dizer à pessoa.
  }
}

/**
 * Importa para o editor a cifra de um PDF, de um ChordPro ou de um texto. O arquivo é lido no
 * aparelho e não é enviado: só a cifra convertida segue, depois de conferida, para moderação.
 */
export function SheetImport({ onImport, onUndo }: SheetImportProps) {
  const t = useMessages();
  const { state, importPdf, importText, refuse, dismiss } = useChordSheetImport();
  const [reading, setReading] = useState<Reading | null>(null);
  const [pickerFailed, setPickerFailed] = useState(false);

  const read = async (file: File): Promise<readonly TextRun[]> => {
    const base64 = await file.base64();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await new Promise<PdfReadResult>((resolve, reject) => {
        timer = setTimeout(() => reject(new Error('PDF reader timed out')), READ_TIMEOUT_MS);
        setReading({ base64, finish: async (answer) => resolve(answer) });
      });
      if ('failure' in result) throw new PdfReadError(result.failure);
      return result.runs;
    } finally {
      clearTimeout(timer);
      setReading(null);
    }
  };

  const pick = async () => {
    setPickerFailed(false);
    try {
      return await DocumentPicker.getDocumentAsync({
        // O Android não conhece o tipo de um .cho e o deixaria apagado: a extensão decide depois.
        type: '*/*',
        copyToCacheDirectory: true,
      });
    } catch {
      setPickerFailed(true);
      return null;
    }
  };

  const choose = async () => {
    const picked = await pick();
    const asset = picked?.assets?.[0];
    if (!asset) return;
    const file = new File(asset.uri);
    try {
      const kind = sheetFileKind(asset.name);
      if (!kind) return refuse(asset.name);
      const chosen = { name: asset.name, size: asset.size ?? file.size };
      const sheet =
        kind === 'pdf'
          ? await importPdf(chosen, () => read(file))
          : await importText(chosen, () => file.bytes());
      if (sheet) onImport(sheet);
    } finally {
      discard(file);
    }
  };

  const undo = (restore: () => void) => {
    restore();
    dismiss();
  };

  return (
    <>
      <Button
        label={t.sheetImport.button}
        variant="outline"
        disabled={state.status === 'reading'}
        onPress={() => void choose()}
      />
      <Muted>{t.sheetImport.hint}</Muted>
      {reading && (
        <View
          style={{ width: 1, height: 1, opacity: 0 }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <HiddenReader base64={reading.base64} onResult={reading.finish} dom={HIDDEN_SIZE} />
        </View>
      )}
      {state.status === 'reading' && <StatusMessage>{t.sheetImport.reading}</StatusMessage>}
      {state.status === 'imported' && (
        <>
          {state.warning ? (
            <AlertMessage>{state.message}</AlertMessage>
          ) : (
            <StatusMessage>{state.message}</StatusMessage>
          )}
          {onUndo && (
            <Button label={t.sheetImport.undo} variant="outline" onPress={() => undo(onUndo)} />
          )}
        </>
      )}
      {state.status === 'failed' && <AlertMessage>{state.message}</AlertMessage>}
      {pickerFailed && <AlertMessage>{t.sheetImport.pickerFailed}</AlertMessage>}
    </>
  );
}

import type { SetlistExportFile } from './ports';

/** O tipo de mídia de cada arquivo do repertório, o mesmo no servidor e nos apps (ADR-045). */
export const setlistFileTypes: Readonly<Record<SetlistExportFile, string>> = {
  pdf: 'application/pdf',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

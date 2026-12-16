import type { SetlistExportDocument } from '../application/setlist-export';
import { planSlides } from './plan-slides';
import { presentationFiles } from './slides-ooxml';
import { zipArchive } from './zip-archive';

/** O PowerPoint do repertório, para projetar ou tocar (ADR-045). */
export function renderSetlistSlides(document: SetlistExportDocument): Promise<Buffer> {
  return Promise.resolve(zipArchive(presentationFiles(planSlides(document), document.event.title)));
}

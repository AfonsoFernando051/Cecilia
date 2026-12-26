'use client';

import { sheetViews, useMessages, type SheetView } from '@missa/app-core';
import type { SongDetail } from '@missa/api-client';
import { FilterGroup } from './filter-group';

/** Completa, simplificada, riff e só a letra, como abas; some quando só há uma (BR58). */
export function SheetChoice({
  detail,
  selected,
  onSelect,
}: {
  detail: SongDetail;
  selected: SheetView;
  onSelect: (view: SheetView) => void;
}) {
  const t = useMessages();
  const views = sheetViews(detail);
  if (views.length < 2) return null;
  return (
    <FilterGroup
      label={t.sheets.label}
      options={views.map((value) => ({ value, label: t.sheets.views[value] }))}
      selected={selected}
      // Tocar na que já está aberta não a desmarca: sempre há uma na tela.
      onSelect={(view) => view && onSelect(view)}
    />
  );
}

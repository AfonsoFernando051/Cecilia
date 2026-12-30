'use client';

import { useMessages, usePreferences } from '@missa/app-core';
import { ChevronDown } from 'lucide-react';

/** A linha que abre e recolhe os desenhos acima da cifra (BR31), a mesma escolha dos ajustes. */
export function ChordDiagramsRow() {
  const t = useMessages().musician;
  const { showChordDiagrams, setShowChordDiagrams } = usePreferences();
  return (
    <button
      type="button"
      aria-expanded={showChordDiagrams}
      className="stage-fold"
      onClick={() => setShowChordDiagrams(!showChordDiagrams)}
    >
      {t.chordDiagrams}
      <ChevronDown aria-hidden size={18} strokeWidth={1.75} />
    </button>
  );
}

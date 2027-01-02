import { describeDiagnostic, useMessages } from '@missa/app-core';
import type { Diagnostic } from '@missa/chords';

/** O que a leitura da cifra estranhou, linha a linha. */
export function SheetProblems({ diagnostics }: { readonly diagnostics: readonly Diagnostic[] }) {
  const t = useMessages();
  if (diagnostics.length === 0) return null;
  return (
    <ul aria-label={t.editor.problems} className="notice notice-warning grid gap-1 text-sm">
      {diagnostics.map((diagnostic, index) => (
        <li key={index}>{describeDiagnostic(diagnostic, t)}</li>
      ))}
    </ul>
  );
}

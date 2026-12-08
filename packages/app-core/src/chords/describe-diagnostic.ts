import type { Messages } from '@missa/i18n';
import type { Diagnostic } from '@missa/chords';

export const describeDiagnostic = ({ line, code }: Diagnostic, t: Messages): string =>
  t.chords.diagnosticLine(line, t.chords.diagnostics[code]);

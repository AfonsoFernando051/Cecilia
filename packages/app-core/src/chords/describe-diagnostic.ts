import type { Diagnostic, DiagnosticCode } from '@missa/chords';

const MESSAGES: Readonly<Record<DiagnosticCode, string>> = {
  'unclosed-chord': 'colchete de acorde aberto sem fechamento',
  'unrecognized-chord': 'acorde não reconhecido; ele será mostrado como anotação',
  'malformed-directive': 'diretiva sem fechamento de chave',
  'unknown-directive': 'diretiva desconhecida, ignorada',
  'invalid-key': 'tom inválido em {key}',
  'unexpected-section-end': 'fim de seção sem início correspondente',
  'unclosed-section': 'seção aberta sem fechamento',
};

export const describeDiagnostic = ({ line, code }: Diagnostic): string =>
  `Linha ${line}: ${MESSAGES[code]}.`;

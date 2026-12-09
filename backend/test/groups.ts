import type { MinistrySummary } from '@missa/api-client';

/** Só os ministérios de grupo: o espaço pessoal, que toda conta tem, é testado à parte. */
export const groups = (listed: unknown): MinistrySummary[] =>
  (listed as MinistrySummary[]).filter(({ ministry }) => ministry.kind === 'group');

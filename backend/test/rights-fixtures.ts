import type { RightsGrant } from '@missa/domain';

/** Autorização fictícia completa, com os usos que os testes de repertório e offline precisam. */
export const rights = (change: Partial<RightsGrant> = {}): RightsGrant => ({
  grantor: 'Autor fictício, titular da obra',
  evidence: 'Autorização fictícia por escrito',
  attribution: 'Letra e música de Autor fictício, usadas com autorização.',
  territory: ['BR'],
  expiresOn: null,
  uses: { display: true, transposition: true, offline: true, pdfExport: false },
  ...change,
});

/** Corpo da decisão que aprova uma versão com o registro da autorização. */
export const approve = (change: Partial<RightsGrant> = {}) => ({
  kind: 'approve' as const,
  rights: rights(change),
});

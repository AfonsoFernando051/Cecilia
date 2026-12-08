import { ptBR } from '@missa/i18n';
import type { RecordedRights } from '@missa/api-client';
import { describe, expect, it } from 'vitest';
import { describeRights } from './describe-rights';

const complete: RecordedRights = {
  evidence: 'Carta no arquivo 12',
  grantor: 'Autora, titular da obra',
  attribution: 'Letra de Autora fictícia.',
  territory: ['BR', 'PT'],
  expiresOn: '2027-06-30',
  uses: { display: true, transposition: true, offline: false, pdfExport: true },
};
const old: RecordedRights = {
  evidence: 'Registro anterior',
  grantor: null,
  attribution: null,
  territory: null,
  expiresOn: null,
  uses: { display: true, transposition: false, offline: true, pdfExport: false },
};

describe('describeRights', () => {
  it('says who authorized, the attribution, the territory, the term and the uses', () => {
    expect(describeRights(complete, ptBR)).toEqual({
      grantor: 'Autora, titular da obra',
      evidence: 'Carta no arquivo 12',
      attribution: 'Letra de Autora fictícia.',
      territory: 'BR, PT',
      term: 'Até 30/06/2027',
      uses: ['Exibição da letra e da cifra', 'Transposição', 'Exportação em PDF'],
    });
  });

  it('names the whole world and an authorization with no term', () => {
    expect(
      describeRights({ ...complete, territory: ['world'], expiresOn: null }, ptBR),
    ).toMatchObject({
      territory: 'Mundo todo',
      term: 'Sem prazo definido',
    });
  });

  it('does not invent what a record from before the complete model never had', () => {
    expect(describeRights(old, ptBR)).toEqual({
      grantor: 'Não registrado',
      evidence: 'Registro anterior',
      attribution: 'Não registrado',
      territory: 'Não registrado',
      term: 'Não registrado',
      uses: ['Exibição da letra e da cifra', 'Cópia offline'],
    });
  });
});

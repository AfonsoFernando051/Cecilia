import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { approvalErrors, parseTerritory, toRightsGrant, type ApprovalFields } from './rights-form';

const TODAY = '2026-12-06';
const fields: ApprovalFields = {
  grantor: 'Autora, titular da obra',
  evidence: 'Carta no arquivo 12',
  attribution: 'Letra de Autora fictícia.',
  territory: 'BR, PT',
  expiresOn: '2027-06-30',
  noTerm: false,
  uses: { display: true, transposition: true, offline: false, pdfExport: false },
};

describe('parseTerritory', () => {
  it.each([
    ['BR', ['BR']],
    [' br, pt ', ['BR', 'PT']],
    ['br pt;ar', ['BR', 'PT', 'AR']],
    ['mundo', ['world']],
    [' Mundo ', ['world']],
    ['WORLD', ['world']],
    ['', []],
  ])('reads %j as %j', (text, territory) => {
    expect(parseTerritory(text)).toEqual(territory);
  });
});

describe('toRightsGrant', () => {
  it('turns the form into the authorization to record', () => {
    expect(toRightsGrant(fields)).toEqual({
      grantor: 'Autora, titular da obra',
      evidence: 'Carta no arquivo 12',
      attribution: 'Letra de Autora fictícia.',
      territory: ['BR', 'PT'],
      expiresOn: '2027-06-30',
      uses: { display: true, transposition: true, offline: false, pdfExport: false },
    });
  });

  it('has no term when that was chosen, whatever the date field holds', () => {
    expect(toRightsGrant({ ...fields, noTerm: true }).expiresOn).toBeNull();
  });
});

describe('approvalErrors', () => {
  it('finds nothing wrong with a complete form, or with no term chosen', () => {
    expect(approvalErrors(fields, TODAY, ptBR)).toEqual({});
    expect(approvalErrors({ ...fields, expiresOn: '', noTerm: true }, TODAY, ptBR)).toEqual({});
  });

  it('says what is missing, field by field', () => {
    expect(
      approvalErrors(
        {
          ...fields,
          grantor: ' ',
          evidence: '',
          attribution: '',
          territory: '',
          expiresOn: '',
          uses: { ...fields.uses, display: false },
        },
        TODAY,
        ptBR,
      ),
    ).toEqual({
      grantor: 'Informe quem autorizou.',
      evidence: 'Informe a evidência da autorização.',
      attribution: 'Informe a atribuição exigida.',
      territory: 'Informe o território: códigos de país, como BR, ou "mundo".',
      expiresOn: 'Informe a validade ou marque "Sem prazo definido".',
      display: 'Confirme que a autorização cobre a exibição da letra e da cifra.',
    });
  });

  it('refuses a territory that is not a country code', () => {
    expect(approvalErrors({ ...fields, territory: 'Brasil' }, TODAY, ptBR).territory).toBe(
      'Informe o território: códigos de país, como BR, ou "mundo".',
    );
  });

  it('refuses a date that does not exist and one that has passed, but not today', () => {
    expect(approvalErrors({ ...fields, expiresOn: '30/06/2027' }, TODAY, ptBR).expiresOn).toBe(
      'Use a data no formato AAAA-MM-DD.',
    );
    expect(approvalErrors({ ...fields, expiresOn: '2026-12-05' }, TODAY, ptBR).expiresOn).toBe(
      'A validade já passou.',
    );
    expect(approvalErrors({ ...fields, expiresOn: TODAY }, TODAY, ptBR)).toEqual({});
  });
});

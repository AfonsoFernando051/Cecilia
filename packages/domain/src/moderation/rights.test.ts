import { describe, expect, it } from 'vitest';
import { checkRights, permissionsOf, type RightsGrant } from './rights';

const grant: RightsGrant = {
  grantor: 'Autor fictício, titular da obra',
  evidence: 'Carta de autorização no arquivo 12',
  attribution: 'Letra e música de Autor fictício, usadas com autorização.',
  territory: ['BR'],
  expiresOn: '2027-06-30',
  uses: { display: true, transposition: true, offline: true, pdfExport: false },
};
const TODAY = '2026-12-06';

describe('checkRights', () => {
  it('accepts a complete grant', () => {
    expect(checkRights(grant, TODAY)).toBeNull();
  });

  it.each([
    ['who authorized', { grantor: '  ' }, 'missing-grantor'],
    ['the written evidence', { evidence: '' }, 'missing-evidence'],
    ['the attribution required', { attribution: ' ' }, 'missing-attribution'],
  ])('requires %s', (_, change, error) => {
    expect(checkRights({ ...grant, ...change }, TODAY)).toBe(error);
  });

  it('requires the authorization to cover the display of lyrics and chords', () => {
    expect(checkRights({ ...grant, uses: { ...grant.uses, display: false } }, TODAY)).toBe(
      'missing-coverage',
    );
  });

  it.each([
    ['worldwide', ['world']],
    ['one country', ['BR']],
    ['several countries', ['BR', 'PT']],
  ])('accepts a territory of %s', (_, territory) => {
    expect(checkRights({ ...grant, territory }, TODAY)).toBeNull();
  });

  it.each([
    ['empty', []],
    ['in lower case', ['br']],
    ['with more than two letters', ['BRA']],
    ['worldwide with a country', ['world', 'BR']],
    ['repeated', ['BR', 'BR']],
  ])('refuses a territory that is %s', (_, territory) => {
    expect(checkRights({ ...grant, territory }, TODAY)).toBe('invalid-territory');
  });

  it('accepts a grant with no term, but not a date that does not exist', () => {
    expect(checkRights({ ...grant, expiresOn: null }, TODAY)).toBeNull();
    for (const expiresOn of ['2027-02-30', '2027-13-01', 'amanhã', '30/06/2027']) {
      expect(checkRights({ ...grant, expiresOn }, TODAY)).toBe('invalid-expiry');
    }
  });

  it('refuses a term that already ended, but not one that ends today', () => {
    expect(checkRights({ ...grant, expiresOn: '2026-12-05' }, TODAY)).toBe('expired');
    expect(checkRights({ ...grant, expiresOn: TODAY }, TODAY)).toBeNull();
  });
});

describe('permissionsOf', () => {
  const stored = { transposition: true, offline: true, pdfExport: false, expiresOn: '2027-06-30' };

  it('says what the recorded grant allows', () => {
    expect(permissionsOf(stored, TODAY)).toEqual({
      transposition: true,
      offline: true,
      pdfExport: false,
    });
  });

  it('allows nothing beyond the display without a record', () => {
    expect(permissionsOf(null, TODAY)).toEqual({
      transposition: false,
      offline: false,
      pdfExport: false,
    });
  });

  it('allows nothing beyond the display once the term ended, and still on its last day', () => {
    expect(permissionsOf({ ...stored, expiresOn: '2026-12-05' }, TODAY)).toEqual({
      transposition: false,
      offline: false,
      pdfExport: false,
    });
    expect(permissionsOf({ ...stored, expiresOn: TODAY }, TODAY).offline).toBe(true);
  });

  it('has no end for a grant with no term', () => {
    expect(permissionsOf({ ...stored, expiresOn: null }, '2099-01-01').offline).toBe(true);
  });
});

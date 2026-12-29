import { describe, expect, it } from 'vitest';
import { sheetKey } from './sheet-key';

describe('sheetKey: o tom em que a cifra é escrita na tela', () => {
  it('mostra ao violão as formas do capotraste', () => {
    expect(sheetKey({ soundKey: 'D', capo: 2, instrument: 'guitar' })).toBe('C');
  });

  it('mostra ao baixo o tom que soa, qualquer que seja o capotraste', () => {
    expect(sheetKey({ soundKey: 'D', capo: 2, instrument: 'bass-4' })).toBe('D');
    expect(sheetKey({ soundKey: 'D', capo: 2, instrument: 'bass-5' })).toBe('D');
  });
});

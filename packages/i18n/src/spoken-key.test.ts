import { describe, expect, it } from 'vitest';
import { ptBR } from './locales/pt-BR';

describe('giveKeyOf', () => {
  it.each([
    ['G', 'Dar o tom de Sol maior'],
    ['Ab', 'Dar o tom de Lá bemol maior'],
    ['F#', 'Dar o tom de Fá sustenido maior'],
    ['Bbm', 'Dar o tom de Si bemol menor'],
    ['C#m', 'Dar o tom de Dó sustenido menor'],
  ])('reads %s with the accidental the screen shows', (key, spoken) => {
    expect(ptBR.musician.giveKeyOf(key)).toBe(spoken);
  });
});

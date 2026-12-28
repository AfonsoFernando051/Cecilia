import { describe, expect, it } from 'vitest';
import { transposeSheetText } from './transpose-sheet-text';

describe('transposeSheetText', () => {
  it('transposes slash chords and keeps the next column, section and line endings', () => {
    expect(transposeSheetText('[Intro] C/E     | (2x)\r\nTexto de teste\r\n', 1, 'sharps')).toEqual(
      { text: '[Intro] C#/F    | (2x)\r\nTexto de teste\r\n', chordCount: 1 },
    );
  });
  it('preserves suffixes, bracket labels, comments and lyrics', () => {
    expect(
      transposeSheetText('{key: Dm}\n[Verso]\nA [Dm7(b5)]palavra\n# [D]\nE a letra', -1, 'flats'),
    ).toEqual({
      text: '{key: Dbm}\n[Verso]\nA [Dbm7(b5)]palavra\n# [D]\nE a letra',
      chordCount: 1,
    });
  });
  it('restores exact input including enharmonics and tabs at zero', () => {
    const input = 'Tom: Eb\n  Eb\t|\nTeste';
    expect(transposeSheetText(input, 0, 'sharps')).toEqual({ text: input, chordCount: 1 });
    expect(transposeSheetText(input, 2, 'flats').text).toBe('Tom: F\n  F\t|\nTeste');
  });
  it('does not change free text, tablature or unknown markers', () => {
    const input = 'A frase de teste\n[texto]\nE|---2---|\n{title: [B]}';
    expect(transposeSheetText(input, 3, 'sharps')).toEqual({ text: input, chordCount: 0 });
  });
  it('keeps separate symbols when a chord grows and skips long invalid tokens', () => {
    expect(transposeSheetText('C/G |', 1, 'sharps').text).toBe('C#/G# |');
    const text = 'C' + '1'.repeat(100) + 'x';
    expect(transposeSheetText(text, 1, 'flats')).toEqual({ text, chordCount: 0 });
  });
});

it('preserves nonbreaking spaces on reset and leaves title lines alone', () => {
  const source = 'C\u00a0|\nTítulo: A';
  expect(transposeSheetText(source, 0, 'flats').text).toBe(source);
  expect(transposeSheetText(source, 1, 'flats').text).toContain('Título: A');
});

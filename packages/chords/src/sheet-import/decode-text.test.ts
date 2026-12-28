import { describe, expect, it } from 'vitest';
import { decodeText } from './decode-text';

describe('decodeText', () => {
  it('reads UTF-8, with or without a byte order mark', () => {
    expect(decodeText(new TextEncoder().encode('Canção'))).toBe('Canção');
    expect(decodeText(Uint8Array.of(0xef, 0xbb, 0xbf, 0x47))).toBe('G');
  });

  it('reads the accents of old Windows files', () => {
    // "Canção “luz”" em Windows-1252, que não é UTF-8 válido.
    const bytes = [0x43, 0x61, 0x6e, 0xe7, 0xe3, 0x6f, 0x20, 0x93, 0x6c, 0x75, 0x7a, 0x94];

    expect(decodeText(Uint8Array.from(bytes))).toBe('Canção “luz”');
  });

  it('refuses what is not text', () => {
    expect(decodeText(Uint8Array.of(0x50, 0x4b, 0x03, 0x04, 0x00, 0x00))).toBeNull();
  });
});

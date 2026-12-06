import { describe, expect, it } from 'vitest';
import { sha256Hex } from './sha256';

/** A referência: o SHA-256 da plataforma, que o servidor também usa. */
async function reference(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

describe('sha256Hex', () => {
  it.each([
    ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    [
      'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    ],
  ])('matches the published test vector for %j', (text, expected) => {
    expect(sha256Hex(text)).toBe(expected);
  });

  it('matches the platform around every padding boundary', async () => {
    for (const length of [1, 54, 55, 56, 57, 63, 64, 65, 119, 120, 121, 128, 1000]) {
      const text = 'x'.repeat(length);
      expect(sha256Hex(text), `${length} characters`).toBe(await reference(text));
    }
  });

  it('hashes the UTF-8 bytes of accents, symbols and emoji', async () => {
    for (const text of [
      'Aleluia, coração',
      '{title: Glória ♯}\n[C♯m]Ó Senhor',
      'Louvor 🎵 ao Rei',
    ]) {
      expect(sha256Hex(text), text).toBe(await reference(text));
    }
  });

  it('replaces a lone surrogate the way the platform does', async () => {
    for (const text of ['\ud800', 'a\udc00b', 'fim\ud83d']) {
      expect(sha256Hex(text), JSON.stringify(text)).toBe(await reference(text));
    }
  });

  it('matches the platform on varied text', async () => {
    let seed = 7;
    const next = () => (seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648);
    const alphabet = ['a', 'Z', ' ', '\n', '[', ']', '{', '}', 'ç', 'ã', 'é', '♯', '𝄞', '🎵'];
    for (let round = 0; round < 60; round += 1) {
      const text = Array.from(
        { length: next() % 300 },
        () => alphabet[next() % alphabet.length],
      ).join('');
      expect(sha256Hex(text), `round ${round}`).toBe(await reference(text));
    }
  });
});

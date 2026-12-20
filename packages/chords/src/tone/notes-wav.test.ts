import { describe, expect, it } from 'vitest';
import { notesWav } from './notes-wav';

const ascii = (bytes: Uint8Array, from: number, length: number) =>
  String.fromCharCode(...bytes.slice(from, from + length));
const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** Passagens por zero, subindo, num trecho de amostras de 16 bits. */
function risingZeroCrossings(bytes: Uint8Array, firstSample: number, samples: number): number {
  const data = view(bytes);
  let crossings = 0;
  for (let i = firstSample + 1; i < firstSample + samples; i += 1) {
    const before = data.getInt16(44 + (i - 1) * 2, true);
    const now = data.getInt16(44 + i * 2, true);
    if (before < 0 && now >= 0) crossings += 1;
  }
  return crossings;
}

describe('notesWav', () => {
  it('writes a mono 16-bit PCM WAV file', () => {
    const wav = notesWav([69], 0.5, 8000);

    expect(ascii(wav, 0, 4)).toBe('RIFF');
    expect(ascii(wav, 8, 4)).toBe('WAVE');
    expect(ascii(wav, 36, 4)).toBe('data');
    expect(view(wav).getUint16(22, true)).toBe(1);
    expect(view(wav).getUint32(24, true)).toBe(8000);
    expect(view(wav).getUint16(34, true)).toBe(16);
    expect(view(wav).getUint32(40, true)).toBe(4000 * 2);
    expect(wav.length).toBe(44 + 4000 * 2);
  });

  it('plays each note for its time, one after the other', () => {
    expect(notesWav([60, 62, 64], 0.25, 8000).length).toBe(44 + 3 * 2000 * 2);
  });

  it('sounds the pitch of each note: Lá 440 Hz, then the Lá above', () => {
    const wav = notesWav([69, 81], 1, 8000);

    // Um segundo de Lá 440: perto de 440 ciclos; depois, o dobro.
    expect(risingZeroCrossings(wav, 0, 8000)).toBeGreaterThan(430);
    expect(risingZeroCrossings(wav, 0, 8000)).toBeLessThan(450);
    expect(risingZeroCrossings(wav, 8000, 8000)).toBeGreaterThan(870);
  });

  it('fades each note in and out, without a click at the edges', () => {
    const wav = notesWav([69], 0.5, 8000);
    const data = view(wav);

    expect(data.getInt16(44, true)).toBe(0);
    expect(Math.abs(data.getInt16(44 + 3999 * 2, true))).toBeLessThan(200);
  });
});

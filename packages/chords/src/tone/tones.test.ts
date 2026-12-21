import { describe, expect, it } from 'vitest';
import { synthesizeTones, tonesFrom, tonesWav, type Tone } from './tones';

const note = (midi: number, seconds: number): Tone => ({ notes: [midi], seconds });
const peak = (samples: Float32Array) => Math.max(...samples.map(Math.abs));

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

describe('tonesWav', () => {
  it('writes a mono 16-bit PCM WAV file', () => {
    const wav = tonesWav([note(69, 0.5)], 8000);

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
    expect(tonesWav([note(60, 0.25), note(62, 0.25), note(64, 0.25)], 8000).length).toBe(
      44 + 3 * 2000 * 2,
    );
  });

  it('sounds the pitch of each note: Lá 440 Hz, then the Lá above', () => {
    const wav = tonesWav([note(69, 1), note(81, 1)], 8000);

    // Um segundo de Lá 440: perto de 440 ciclos; depois, o dobro.
    expect(risingZeroCrossings(wav, 0, 8000)).toBeGreaterThan(430);
    expect(risingZeroCrossings(wav, 0, 8000)).toBeLessThan(450);
    expect(risingZeroCrossings(wav, 8000, 8000)).toBeGreaterThan(870);
  });

  it('fades each note in and out, without a click at the edges', () => {
    const wav = tonesWav([note(69, 0.5)], 8000);
    const data = view(wav);

    expect(data.getInt16(44, true)).toBe(0);
    expect(Math.abs(data.getInt16(44 + 3999 * 2, true))).toBeLessThan(200);
  });
});

describe('synthesizeTones', () => {
  it('keeps silence for a tone without notes', () => {
    const samples = synthesizeTones([{ notes: [], seconds: 0.5 }, note(69, 0.5)], 8000);

    expect(samples).toHaveLength(8000);
    expect(peak(samples.slice(0, 4000))).toBe(0);
    expect(peak(samples.slice(4000))).toBeGreaterThan(0.1);
  });

  it('sounds the notes of a chord together, no louder than full scale', () => {
    const chord = synthesizeTones([{ notes: [60, 64, 67], seconds: 1 }], 22_050);

    expect(peak(chord)).toBeGreaterThan(0.1);
    expect(peak(chord)).toBeLessThan(0.5);
  });

  it('is richer than a pure tone: the octave above sounds under the note', () => {
    const samples = synthesizeTones([note(69, 1)], 22_050);
    const strengthAt = (frequency: number) => {
      let real = 0;
      let imaginary = 0;
      samples.forEach((sample, i) => {
        const phase = (2 * Math.PI * frequency * i) / 22_050;
        real += sample * Math.cos(phase);
        imaginary += sample * Math.sin(phase);
      });
      return Math.hypot(real, imaginary);
    };

    expect(strengthAt(880)).toBeGreaterThan(0.1 * strengthAt(440));
    expect(strengthAt(880)).toBeLessThan(strengthAt(440));
  });
});

describe('tonesFrom', () => {
  const tones = [note(60, 1), note(62, 1), note(64, 1)];

  it('gives everything from the start', () => {
    expect(tonesFrom(tones, 0)).toEqual(tones);
  });

  it('drops what has already sounded', () => {
    expect(tonesFrom(tones, 2)).toEqual([note(64, 1)]);
    expect(tonesFrom(tones, 9)).toEqual([]);
  });

  it('waits in silence for the next tone when resumed in the middle of one', () => {
    expect(tonesFrom(tones, 1.25)).toEqual([{ notes: [], seconds: 0.75 }, note(64, 1)]);
  });
});

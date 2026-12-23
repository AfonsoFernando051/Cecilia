import { describe, expect, it } from 'vitest';
import { syntheticVoice, vibratoAt, type SyntheticVoice } from '../test/synthetic-voice';
import { createVoiceReader, type VoiceReading } from './voice-reader';

function read(voice: SyntheticVoice): VoiceReading[] {
  const reader = createVoiceReader();
  return syntheticVoice(voice).flatMap((block) => reader.push(block));
}

const heardShare = (readings: readonly VoiceReading[]) =>
  readings.filter((reading) => reading.pitch !== null).length / readings.length;

/** Erros em cents, do menor ao maior. */
const errorsOf = (readings: readonly VoiceReading[], pitchAt: (second: number) => number) =>
  readings
    .flatMap(({ time, pitch }) => (pitch === null ? [] : [Math.abs(pitch - pitchAt(time)) * 100]))
    .sort((a, b) => a - b);

describe('createVoiceReader', () => {
  it.each([
    [40, 'a'],
    [45, 'u'],
    [57, 'i'],
    [69, 'a'],
    [84, 'u'],
  ] as const)(
    'reads a steady note, from a low bass to a high soprano (MIDI %d, /%s/)',
    (midi, vowel) => {
      const readings = read({ pitchAt: () => midi, seconds: 1, vowel, signalToNoise: 10 });

      expect(heardShare(readings)).toBe(1);
      expect(errorsOf(readings, () => midi).at(-1)).toBeLessThan(15);
    },
  );

  it.each([45, 48, 55, 62, 69, 75, 84])(
    'follows a vibrato in a noisy place, at 5 dB (MIDI %d)',
    (midi) => {
      const pitchAt = vibratoAt(midi, 60);
      const readings = read({ pitchAt, seconds: 1.5, signalToNoise: 5 });
      const errors = errorsOf(readings, pitchAt);

      expect(heardShare(readings)).toBeGreaterThanOrEqual(0.85);
      expect(errors[Math.floor(errors.length * 0.95)]).toBeLessThan(20);
    },
  );

  it('hears nothing in noise alone, nor in silence', () => {
    const noise = read({ pitchAt: () => null, seconds: 2, signalToNoise: 0 });
    const silence = read({ pitchAt: () => null, seconds: 0.5, signalToNoise: 200 });

    expect(heardShare(noise)).toBe(0);
    expect(heardShare(silence)).toBe(0);
  });

  it('tells when each reading happened, counting from the first sample', () => {
    const change = 0.5;
    const readings = read({ pitchAt: (second) => (second < change ? 60 : 64), seconds: 1 });
    const firstHigh = readings.find(({ pitch }) => pitch !== null && pitch > 63);

    expect(firstHigh?.time).toBeGreaterThan(change - 0.03);
    expect(firstHigh?.time).toBeLessThan(change + 0.05);
  });

  it('knows how much sound it received, to place the readings in time', () => {
    const reader = createVoiceReader();
    expect(reader.received).toBe(0);
    syntheticVoice({ pitchAt: () => 60, seconds: 0.5 }).forEach((block) => reader.push(block));
    expect(reader.received).toBeCloseTo(0.5, 6);
  });

  it('starts again when the sample rate changes', () => {
    const reader = createVoiceReader();
    const at = (sampleRate: number) =>
      syntheticVoice({ pitchAt: () => 60, seconds: 0.3, sampleRate }).flatMap((block) =>
        reader.push(block),
      );
    at(48_000);

    const [first] = at(44_100);

    expect(first?.time).toBeLessThan(0.05);
    expect(first?.pitch).toBeCloseTo(60, 1);
  });
});

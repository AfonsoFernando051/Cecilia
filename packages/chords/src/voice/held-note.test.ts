import { describe, expect, it } from 'vitest';
import { measureHeldNote } from './held-note';
import { syntheticVoice, vibratoAt } from '../test/synthetic-voice';
import { createVoiceReader } from './voice-reader';

function measure(pitchAt: (second: number) => number | null, { seconds = 3, snr = 15 } = {}) {
  const reader = createVoiceReader();
  const readings = syntheticVoice({ pitchAt, seconds, signalToNoise: snr }).flatMap((block) =>
    reader.push(block),
  );
  return measureHeldNote(readings, { start: 0, end: seconds });
}

describe('measureHeldNote', () => {
  it('finds a straight tone steady and without vibrato', () => {
    const held = measure(() => 60);

    expect(held?.wander).toBeLessThan(6);
    expect(held?.center).toBeCloseTo(60, 1);
    expect(held?.vibrato).toBeNull();
  });

  it('sees a note that sinks as unsteady, but not as vibrato', () => {
    const held = measure((second) => 60 - second * 0.3);

    expect(held?.wander).toBeGreaterThan(20);
    expect(held?.vibrato).toBeNull();
  });

  it.each([
    [55, 4.5, 40],
    [60, 5.5, 60],
    [69, 6.5, 100],
    [48, 5, 80],
  ])(
    'measures the rate and the width of the vibrato (MIDI %d, %d Hz, %d cents)',
    (midi, rate, extent) => {
      const vibrato = measure(vibratoAt(midi, extent, rate))?.vibrato;

      expect(Math.abs((vibrato?.rate ?? 0) - rate)).toBeLessThan(0.3);
      expect(Math.abs((vibrato?.extent ?? 0) - extent) / extent).toBeLessThan(0.2);
    },
  );

  it('still measures the vibrato in a noisy place', () => {
    const vibrato = measure(vibratoAt(62, 60, 5.5), { snr: 5 })?.vibrato;
    expect(Math.abs((vibrato?.rate ?? 0) - 5.5)).toBeLessThan(0.3);
  });

  it('does not take a slow sway for vibrato', () => {
    expect(measure(vibratoAt(60, 60, 1.5))?.vibrato).toBeNull();
  });

  it('measures nothing when the voice was barely heard or the note is short', () => {
    expect(measure((second) => (second < 0.4 ? 60 : null))).toBeNull();
    expect(measure(() => 60, { seconds: 0.6 })).toBeNull();
  });
});

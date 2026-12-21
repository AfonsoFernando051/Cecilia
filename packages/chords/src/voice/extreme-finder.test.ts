import { describe, expect, it } from 'vitest';
import { syntheticVoice, vibratoAt } from '../test/synthetic-voice';
import { createExtremeFinder, type Extreme } from './extreme-finder';
import { createVoiceReader } from './voice-reader';

function find(side: Extreme, pitchAt: (second: number) => number | null, seconds: number) {
  const reader = createVoiceReader();
  const finder = createExtremeFinder(side);
  return syntheticVoice({ pitchAt, seconds, signalToNoise: 12 }).reduce(
    (_, block) => finder.push(reader.push(block)),
    finder.push([]),
  );
}

/** Desce ou sobe as notas, segurando cada uma por um segundo. */
const holding = (notes: readonly number[]) => (second: number) =>
  notes[Math.min(notes.length - 1, Math.floor(second))] ?? null;

describe('createExtremeFinder', () => {
  it('finds the lowest note held, not the last one', () => {
    const { extreme, current } = find('lowest', holding([52, 48, 45, 50]), 4);
    expect(extreme).toBe(45);
    expect(current).toBe(50);
  });

  it('finds the highest note held, even with vibrato', () => {
    const { extreme } = find(
      'highest',
      (second) => vibratoAt(holding([64, 69])(second) ?? 0, 40)(second),
      2.4,
    );
    expect(extreme).toBe(69);
  });

  it('ignores a note only touched on the way', () => {
    const touching = (second: number) => (second > 1 && second < 1.25 ? 40 : 50);
    expect(find('lowest', touching, 2.5).extreme).toBe(50);
  });

  it('does not take a glide for a held note', () => {
    expect(find('lowest', (second) => 60 - 8 * second, 1.5).extreme).toBeNull();
  });

  it('hears nothing in silence', () => {
    expect(find('highest', () => null, 1)).toEqual({ current: null, extreme: null });
  });
});

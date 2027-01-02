import { describe, expect, it } from 'vitest';
import { estimateKey } from './estimate-key';
import { formatKey } from './key';
import { parseChordPro } from './parser';

const estimate = (chordPro: string) => {
  const found = estimateKey(parseChordPro(chordPro));
  return found && { ...found, key: formatKey(found.key) };
};

describe('estimateKey', () => {
  it('finds the major key whose scale holds every chord', () => {
    expect(estimate('[G]La [C]la [D7]la [Em]la [G]la')).toEqual({
      key: 'G',
      certain: true,
      outside: [],
    });
  });

  it('finds a minor key even with its major dominant', () => {
    expect(estimate('[Am]La [Dm]la [E7]la [Am]la')).toMatchObject({ key: 'Am', outside: [] });
  });

  it('never takes a dominant seventh for the tonic', () => {
    expect(estimate('[D7]La [G]la [C]la [D7]la')?.key).toBe('G');
  });

  it('lists once each chord whose root is outside the key', () => {
    expect(estimate('[C]La [F]la [G]la [Ab]la [Ab]la [C]la')).toMatchObject({
      key: 'C',
      outside: ['Ab'],
    });
  });

  it('is not certain when two keys fit almost as well', () => {
    expect(estimate('[C]La [G]la')?.certain).toBe(false);
  });

  it('spells the key as the app does', () => {
    expect(estimate('[C#]La [F#]la [G#7]la [C#]la')?.key).toBe('Db');
  });

  it('has nothing to say about a sheet without chords', () => {
    expect(estimate('Só letra')).toBeNull();
  });
});

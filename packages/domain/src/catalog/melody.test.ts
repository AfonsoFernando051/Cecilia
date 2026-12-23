import { describe, expect, it } from 'vitest';
import { checkMelody } from './melody';

describe('checkMelody', () => {
  it('is optional: without the two notes, there is no melody range', () => {
    expect(checkMelody(null, null)).toEqual({ ok: true, value: null });
    expect(checkMelody(undefined, undefined)).toEqual({ ok: true, value: null });
  });

  it('takes the lowest and the highest note, even the same one', () => {
    expect(checkMelody(55, 67)).toEqual({ ok: true, value: { lowest: 55, highest: 67 } });
    expect(checkMelody(60, 60)).toEqual({ ok: true, value: { lowest: 60, highest: 60 } });
  });

  it('refuses half an answer, inverted notes and a melody no voice sings', () => {
    expect(checkMelody(55, null)).toEqual({ ok: false, error: 'incomplete' });
    expect(checkMelody(67, 55)).toEqual({ ok: false, error: 'inverted' });
    expect(checkMelody(40, 77)).toEqual({ ok: false, error: 'too-wide' });
    expect(checkMelody(10, 20)).toEqual({ ok: false, error: 'out-of-range' });
    expect(checkMelody(55.5, 60)).toEqual({ ok: false, error: 'out-of-range' });
  });
});

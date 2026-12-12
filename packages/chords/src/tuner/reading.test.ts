import { describe, expect, it } from 'vitest';
import { frequencyOfNote } from './pitch';
import {
  initialTunerState,
  nextTunerReading,
  type TunerReading,
  type TunerSettings,
  type TunerState,
} from './reading';

/** Uma análise a cada 20 ms, como o salto do ADR-033. */
const FRAME_MS = 20;
const LOUD = -20;
const CLEAR = 0.99;
const A4 = 69;
const B_FLAT_4 = 70;
const C5 = 72;
const E2 = 40;
const A2 = 45;

const chromatic: TunerSettings = { mode: { kind: 'chromatic' }, referenceA4: 440 };
const guitar: TunerSettings = {
  mode: { kind: 'instrument', tuning: 'guitar', lockedString: null },
  referenceA4: 440,
};

function pitchOf(midi: number, cents = 0, referenceA4 = 440): number {
  return frequencyOfNote(midi, referenceA4) * 2 ** (cents / 1200);
}

interface Frame {
  readonly frames?: number;
  readonly level?: number;
  readonly clarity?: number;
}

/** Uma captura simulada: cada análise avança 20 ms. */
function session(settings: TunerSettings) {
  let state: TunerState = initialTunerState;
  let time = 0;
  const readings: TunerReading[] = [];
  const play = (
    frequency: number | null,
    { frames = 1, level = LOUD, clarity = CLEAR }: Frame = {},
  ): TunerReading => {
    for (let index = 0; index < frames; index += 1) {
      const pitch = frequency === null ? null : { frequency, clarity };
      state = nextTunerReading(state, { time, level, pitch }, settings);
      readings.push(state.reading);
      time += FRAME_MS;
    }
    return state.reading;
  };
  return {
    play,
    /** Toca até a leitura se acomodar: ataque, mediana e média exponencial. */
    sustain: (frequency: number, frame: Frame = {}) => play(frequency, { frames: 40, ...frame }),
    get readings() {
      return readings;
    },
    get time() {
      return time;
    },
  };
}

function deepFreeze<T extends object>(value: T): T {
  for (const child of Object.values(value)) {
    if (typeof child === 'object' && child !== null) deepFreeze(child);
  }
  return Object.freeze(value);
}

function noteOf(reading: TunerReading) {
  if (reading.kind !== 'note') throw new Error(`expected a note, got ${reading.kind}`);
  return reading;
}

describe('nextTunerReading: the first reading', () => {
  it('waits for a note', () => {
    expect(initialTunerState.reading).toEqual({ kind: 'waiting' });
  });

  it('names the nearest note and how far it is in the chromatic mode', () => {
    const reading = session(chromatic).sustain(445);

    expect(reading).toMatchObject({ kind: 'note', note: A4, string: null, sounding: true });
    expect(noteOf(reading).cents).toBeCloseTo(19.56, 2);
  });

  it('targets the nearest string in the instrument mode', () => {
    const reading = session(guitar).sustain(110);

    expect(reading).toEqual({
      kind: 'note',
      note: A2,
      string: 1,
      cents: 0,
      inTune: true,
      sounding: true,
    });
  });

  it('measures against the chosen reference A4', () => {
    const reading = session({ ...chromatic, referenceA4: 442 }).sustain(442);

    expect(reading).toMatchObject({ note: A4, cents: 0 });
  });

  it('skips the first 60 ms of a note and then needs three estimates', () => {
    const tuner = session(chromatic);

    tuner.play(440, { frames: 5 });
    const shown = tuner.play(440);

    // 0, 20 e 40 ms são o ataque; 60, 80 e 100 ms, as três primeiras estimativas.
    expect(tuner.readings.slice(0, 5).every((reading) => reading.kind === 'waiting')).toBe(true);
    expect(shown).toMatchObject({ kind: 'note', note: A4 });
  });

  it('does not change the previous state', () => {
    let state = initialTunerState;
    for (let time = 0; time <= 200; time += FRAME_MS) {
      state = nextTunerReading(
        state,
        { time, level: LOUD, pitch: { frequency: 440, clarity: CLEAR } },
        chromatic,
      );
    }
    const frozen = deepFreeze(state);

    const sounding = nextTunerReading(
      frozen,
      { time: 220, level: LOUD, pitch: { frequency: 441, clarity: CLEAR } },
      chromatic,
    );
    const silent = nextTunerReading(frozen, { time: 220, level: LOUD, pitch: null }, chromatic);

    expect(frozen.recent).toEqual([440, 440, 440, 440, 440]);
    expect(sounding.recent).not.toEqual(frozen.recent);
    expect(silent.reading).toMatchObject({ sounding: false });
  });
});

describe('nextTunerReading: the gate', () => {
  it('reads a note at -50 dBFS and ignores it below', () => {
    expect(session(chromatic).sustain(440, { level: -50 })).toMatchObject({ kind: 'note' });
    expect(session(chromatic).sustain(440, { level: -50.1 })).toEqual({ kind: 'waiting' });
  });

  it('reads an estimate with clarity 0.9 and ignores it below', () => {
    expect(session(chromatic).sustain(440, { clarity: 0.9 })).toMatchObject({ kind: 'note' });
    expect(session(chromatic).sustain(440, { clarity: 0.89 })).toEqual({ kind: 'waiting' });
  });

  it('shows nothing while there is no estimate', () => {
    expect(session(chromatic).play(null, { frames: 100 })).toEqual({ kind: 'waiting' });
  });
});

describe('nextTunerReading: the attack', () => {
  it('ignores the sharp start of a new pluck for 60 ms', () => {
    const tuner = session(guitar);
    tuner.sustain(110);

    tuner.play(pitchOf(A2, 30), { frames: 3, level: LOUD + 12 });
    expect(noteOf(tuner.play(110, { level: LOUD + 12 })).cents).toBeCloseTo(0, 9);
    expect(tuner.readings.slice(-4).every((reading) => noteOf(reading).cents === 0)).toBe(true);
  });

  it('keeps following when the level rises less than 6 dB', () => {
    const tuner = session(guitar);
    tuner.sustain(110);

    tuner.play(pitchOf(A2, 30), { frames: 3, level: LOUD + 5.9 });

    expect(noteOf(tuner.play(pitchOf(A2, 30), { level: LOUD + 5.9 })).cents).toBeGreaterThan(0);
  });
});

describe('nextTunerReading: smoothing', () => {
  it('never shows an isolated octave jump', () => {
    const tuner = session(guitar);
    tuner.sustain(110);

    tuner.play(220);
    tuner.play(110, { frames: 5 });

    expect(tuner.readings.every((r) => r.kind === 'waiting' || r.note === A2)).toBe(true);
  });

  it('never shows two octave jumps among five estimates', () => {
    const tuner = session(guitar);
    tuner.sustain(110);

    tuner.play(220, { frames: 2 });
    tuner.play(110, { frames: 5 });

    expect(tuner.readings.every((r) => r.kind === 'waiting' || r.note === A2)).toBe(true);
  });

  it('does not show a wrong first estimate', () => {
    const tuner = session(guitar);

    tuner.play(220, { frames: 4 });
    tuner.play(110, { frames: 2 });

    expect(tuner.readings.every((r) => r.kind === 'waiting' || r.note === A2)).toBe(true);
    expect(tuner.readings.at(-1)).toMatchObject({ kind: 'note', note: A2 });
  });

  it('moves 30% of the way at each new median', () => {
    const tuner = session(chromatic);
    tuner.sustain(440);

    tuner.play(pitchOf(A4, 10), { frames: 2 });
    const steps = [0, 1, 2].map(() => noteOf(tuner.play(pitchOf(A4, 10))).cents);

    // A mediana de cinco só muda na terceira estimativa nova.
    expect(noteOf(tuner.readings.at(-4) ?? { kind: 'waiting' }).cents).toBeCloseTo(0, 9);
    expect(steps[0]).toBeCloseTo(3, 9);
    expect(steps[1]).toBeCloseTo(5.1, 9);
    expect(steps[2]).toBeCloseTo(6.57, 9);
  });

  it('starts over at a new note instead of sliding from the old one', () => {
    const tuner = session(chromatic);
    tuner.sustain(pitchOf(A4, -20));

    tuner.play(pitchOf(C5, 10), { frames: 3 });

    expect(tuner.readings.at(-1)).toMatchObject({ note: C5 });
    expect(noteOf(tuner.readings.at(-1) ?? { kind: 'waiting' }).cents).toBeCloseTo(10, 9);
  });
});

describe('nextTunerReading: note hysteresis in the chromatic mode', () => {
  it.each([58, -58])('keeps the note at %s cents, past the 50-cent border', (offset) => {
    const tuner = session(chromatic);
    tuner.sustain(440);

    const reading = tuner.sustain(pitchOf(A4, offset));

    expect(reading).toMatchObject({ note: A4 });
    expect(noteOf(reading).cents).toBeCloseTo(offset, 1);
  });

  it.each([
    [62, B_FLAT_4, -38],
    [-62, 68, 38],
  ])('changes the note beyond 60 cents (%s)', (offset, note, cents) => {
    const tuner = session(chromatic);
    tuner.sustain(440);

    const reading = tuner.sustain(pitchOf(A4, offset));

    expect(reading).toMatchObject({ note });
    expect(noteOf(reading).cents).toBeCloseTo(cents, 1);
  });

  it('takes the nearest note when there is no previous one', () => {
    expect(session(chromatic).sustain(pitchOf(A4, 58))).toMatchObject({ note: B_FLAT_4 });
  });
});

describe('nextTunerReading: string hysteresis in the instrument mode', () => {
  // E2 e A2 estão a 500 cents: a fronteira é 250 acima de E2.
  it('keeps the string until another is at least 50 cents nearer', () => {
    const tuner = session(guitar);
    tuner.sustain(pitchOf(E2));

    expect(tuner.sustain(pitchOf(E2, 270))).toMatchObject({ note: E2, string: 0 });
    expect(tuner.sustain(pitchOf(E2, 276))).toMatchObject({ note: A2, string: 1 });
  });

  it('takes the nearest string when there is no previous one', () => {
    expect(session(guitar).sustain(pitchOf(E2, 270))).toMatchObject({ note: A2, string: 1 });
  });

  it('keeps the string the person locked, however far the note is', () => {
    const locked = { ...guitar, mode: { ...guitar.mode, lockedString: 0 } } as const;

    const reading = session(locked).sustain(110);

    expect(reading).toMatchObject({ note: E2, string: 0, inTune: false });
    expect(noteOf(reading).cents).toBeCloseTo(500, 1);
  });

  it('chooses the string itself when the locked one does not exist', () => {
    const missing = { ...guitar, mode: { ...guitar.mode, lockedString: 6 } } as const;

    expect(session(missing).sustain(110)).toMatchObject({ note: A2, string: 1 });
  });

  it('tells apart the two D strings of the cavaquinho', () => {
    const cavaquinho: TunerSettings = {
      mode: { kind: 'instrument', tuning: 'cavaquinho', lockedString: null },
      referenceA4: 440,
    };

    expect(session(cavaquinho).sustain(pitchOf(74))).toMatchObject({ note: 74, string: 3 });
    expect(session(cavaquinho).sustain(pitchOf(62))).toMatchObject({ note: 62, string: 0 });
  });
});

describe('nextTunerReading: in tune', () => {
  it.each([4.99, -4.99])('is in tune at %s cents', (offset) => {
    expect(session(chromatic).sustain(pitchOf(A4, offset))).toMatchObject({ inTune: true });
  });

  it.each([5.01, -5.01])('is not in tune at %s cents', (offset) => {
    expect(session(chromatic).sustain(pitchOf(A4, offset))).toMatchObject({ inTune: false });
  });

  it.each([7.99, -7.99])('stays in tune while within 8 cents (%s)', (offset) => {
    const tuner = session(chromatic);
    tuner.sustain(440);

    tuner.sustain(pitchOf(A4, offset));

    expect(tuner.readings.slice(-40).every((r) => noteOf(r).inTune)).toBe(true);
  });

  it.each([8.01, -8.01])('leaves beyond 8 cents (%s)', (offset) => {
    const tuner = session(chromatic);
    tuner.sustain(440);

    expect(tuner.sustain(pitchOf(A4, offset))).toMatchObject({ inTune: false });
  });

  it('needs 5 cents again to come back', () => {
    const tuner = session(chromatic);
    tuner.sustain(pitchOf(A4, 10));

    expect(tuner.sustain(pitchOf(A4, 6))).toMatchObject({ inTune: false });
    expect(tuner.sustain(pitchOf(A4, 4.9))).toMatchObject({ inTune: true });
  });
});

describe('nextTunerReading: silence', () => {
  it('keeps the last reading, marked as without sound', () => {
    const tuner = session(guitar);
    const playing = tuner.sustain(pitchOf(A2, -12));

    const silent = tuner.play(null);

    expect(silent).toEqual({ ...playing, sounding: false });
  });

  it('goes back to waiting 1.5 s after the last sound', () => {
    const tuner = session(guitar);
    tuner.sustain(110);
    const lastSound = tuner.time - FRAME_MS;

    tuner.play(null, { frames: 74 });
    expect(tuner.time - FRAME_MS - lastSound).toBe(1480);
    expect(tuner.readings.at(-1)).toMatchObject({ kind: 'note', sounding: false });

    expect(tuner.play(null)).toEqual({ kind: 'waiting' });
  });

  it('starts the next note over: no hysteresis or smoothing from before the silence', () => {
    const tuner = session(chromatic);
    tuner.sustain(440);
    tuner.sustain(pitchOf(A4, 58));

    tuner.play(null);
    const reading = tuner.sustain(pitchOf(A4, 58));

    expect(reading).toMatchObject({ note: B_FLAT_4, sounding: true });
  });

  it('does not mix the note played before the silence into the next one', () => {
    const tuner = session(guitar);
    tuner.sustain(110);
    tuner.play(null);
    const afterSilence = tuner.readings.length;

    tuner.play(pitchOf(E2), { frames: 5 });

    const shown = tuner.readings.slice(afterSilence).filter((r) => r.kind === 'note' && r.sounding);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((r) => r.kind === 'note' && r.note === E2)).toBe(true);
  });

  it('counts a quiet estimate as silence', () => {
    const tuner = session(guitar);
    tuner.sustain(110);

    expect(tuner.play(110, { level: -60 })).toMatchObject({ sounding: false });
  });
});

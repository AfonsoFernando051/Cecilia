import { describe, expect, it } from 'vitest';
import { guideStep, readGuide } from './progress';

describe('primeiros passos', () => {
  it('keeps a dismissed personal journey for later', () => {
    expect(readGuide('hidden:personal')).toEqual({ hidden: true, path: 'personal' });
    expect(readGuide('invalid')).toEqual({ hidden: false, path: null });
  });

  it('waits for successful event and setlist data before advancing', () => {
    expect(guideStep('group', false, undefined, undefined)).toBe('ministry');
    expect(guideStep('group', true, undefined, undefined)).toBe('waiting');
    expect(guideStep('group', true, null, undefined)).toBe('event');
    expect(guideStep('group', true, 'event-1', undefined)).toBe('waiting');
    expect(guideStep('group', true, 'event-1', false)).toBe('setlist');
    expect(guideStep('group', true, 'event-1', true)).toBe('done');
  });

  it('offers a choice first and skips ministry creation for personal events', () => {
    expect(guideStep(null, false, undefined, undefined)).toBe('choose');
    expect(guideStep('personal', false, null, undefined)).toBe('waiting');
    expect(guideStep('personal', true, null, undefined)).toBe('event');
  });
});

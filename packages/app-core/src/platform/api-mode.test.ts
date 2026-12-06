import { describe, expect, it } from 'vitest';
import { readApiMode } from './api-mode';

describe('readApiMode', () => {
  it('uses the demonstration when nothing is configured', () => {
    expect(readApiMode(undefined)).toBe('demo');
    expect(readApiMode('')).toBe('demo');
  });

  it('accepts the two modes', () => {
    expect(readApiMode('demo')).toBe('demo');
    expect(readApiMode('real')).toBe('real');
  });

  it('refuses anything else instead of falling back to the demonstration', () => {
    expect(() => readApiMode('Real')).toThrow(/demo.*real/);
  });
});
